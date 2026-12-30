begin;

alter table public.space_invitations add column if not exists recipient_user_id uuid references auth.users(id) on delete cascade;

create index if not exists space_invitations_pending_recipient_idx on public.space_invitations (recipient_user_id, created_at desc, id)
  where recipient_user_id is not null and revoked_at is null and declined_at is null and uses = 0;

create or replace function public.send_space_invitation(p_space uuid,p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_email text := nullif(lower(btrim(p_email)), ''); v_recipient uuid; v_token text; v_invitation uuid;
begin
  perform universo_private.lock_owned_constellation(p_space);
  if v_email is null or char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Indica un correo válido.' using errcode = '22023';
  end if;
  select u.id into v_recipient from auth.users u where lower(u.email) = v_email and u.deleted_at is null;
  if not found then
    raise exception 'No encontramos una cuenta con ese correo.' using errcode = 'P0002';
  end if;
  v_token := public.create_space_invitation(p_space, v_email);
  update public.space_invitations set recipient_user_id = v_recipient
    where token_hash = sha256(convert_to(v_token, 'UTF8')) returning id into v_invitation;
  return v_invitation;
end;
$$;

create or replace function public.list_incoming_space_invitations()
returns table(id uuid,space_name text,inviter_name text)
language sql stable security definer set search_path = '' as $$
  select i.id, s.name, universo_private.display_name(i.created_by)
  from auth.users u
  join public.space_invitations i on i.recipient_user_id = u.id and i.email = lower(u.email)
  join public.spaces s on s.id = i.space_id
  where u.id = auth.uid()
    and s.kind = 'constellation' and s.archived_at is null and i.created_by = s.owner_id
    and i.email is not null and i.revoked_at is null and i.declined_at is null and i.uses = 0
    and not exists (select 1 from public.space_members m where m.space_id = s.id and m.user_id = u.id
      and (m.revoked_at is null or m.revoked_at >= i.created_at))
    and not exists (select 1 from public.space_invitation_responses r where r.invitation_id = i.id and r.user_id = u.id)
  order by i.created_at desc, i.id;
$$;

create or replace function universo_private.answer_constellation_invitation(p_invitation uuid,p_hash bytea,p_accept boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_space public.spaces%rowtype; v_inv public.space_invitations%rowtype;
begin
  if auth.uid() is null or p_accept is null then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  -- Both entry points use the same locks as revocation and other membership changes.
  select s.* into v_space from public.spaces s join public.space_invitations i on i.space_id = s.id
    where i.id = p_invitation
      and (i.token_hash = p_hash or (p_hash is null and i.recipient_user_id = auth.uid()))
      and (i.recipient_user_id is null or i.recipient_user_id = auth.uid())
      and universo_private.invitation_recipient(i.email) for update of s;
  if not found or v_space.kind <> 'constellation' or v_space.archived_at is not null then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  select * into v_inv from public.space_invitations where id = p_invitation for update;
  if not found or v_inv.created_by <> v_space.owner_id or v_inv.revoked_at is not null
    or v_inv.declined_at is not null or v_inv.uses > 0 or not universo_private.invitation_recipient(v_inv.email)
    or exists (select 1 from public.space_members where space_id = v_space.id and user_id = auth.uid() and revoked_at >= v_inv.created_at)
    or exists (select 1 from public.space_invitation_responses where invitation_id = v_inv.id and user_id = auth.uid()) then
    raise exception 'La invitación no está disponible para esta cuenta.' using errcode = '42501';
  end if;
  if p_accept and universo_private.space_role(v_space.id) is not null then return v_space.id; end if;
  if p_accept and (select count(*) from public.space_members where space_id = v_space.id and user_id <> v_space.owner_id and revoked_at is null) >= 4 then
    raise exception 'La constelación ya tiene cinco personas.' using errcode = 'P0001';
  end if;
  insert into public.space_invitation_responses (invitation_id, user_id, accepted) values (v_inv.id, auth.uid(), p_accept);
  if not p_accept then
    if v_inv.email is not null then update public.space_invitations set declined_at = clock_timestamp() where id = v_inv.id; end if;
    return null;
  end if;
  insert into public.space_members (space_id, user_id, role, revoked_at)
    values (v_space.id, auth.uid(), v_inv.role, null)
    on conflict (space_id, user_id) do update set role = excluded.role, joined_at = clock_timestamp(), revoked_at = null;
  update public.space_invitations set uses = 1 where id = v_inv.id;
  return v_space.id;
end;
$$;

create or replace function public.answer_space_invitation(p_invitation uuid,p_token text,p_accept boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  return universo_private.answer_constellation_invitation(p_invitation, sha256(convert_to(p_token, 'UTF8')), p_accept);
end;
$$;

create or replace function public.answer_incoming_space_invitation(p_invitation uuid,p_accept boolean)
returns uuid language sql security definer set search_path = '' as $$
  select universo_private.answer_constellation_invitation(p_invitation, null, p_accept);
$$;

revoke all on function universo_private.answer_constellation_invitation(uuid,bytea,boolean),
  public.send_space_invitation(uuid,text), public.list_incoming_space_invitations(), public.answer_incoming_space_invitation(uuid,boolean) from public, anon, authenticated;
grant execute on function public.send_space_invitation(uuid,text), public.list_incoming_space_invitations(),
  public.answer_incoming_space_invitation(uuid,boolean) to authenticated;

commit;
