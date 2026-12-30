begin;

-- Preserve legacy content in private constellations. Empty automatic spaces stay inaccessible.
drop trigger universo_create_personal_space on auth.users;
update public.spaces s set kind = 'constellation', name = 'Mis recuerdos'
where s.kind = 'personal' and (
  exists (select 1 from public.memories m where m.space_id = s.id)
  or exists (select 1 from public.memory_groups g where g.space_id = s.id)
  or exists (select 1 from public.places p where p.space_id = s.id)
  or exists (select 1 from public.memory_assets a where a.origin_space_id = s.id)
);

do $$ begin
  if exists (
    select 1 from public.spaces s join public.space_members m on m.space_id = s.id
    where s.archived_at is null and m.revoked_at is null and m.user_id <> s.owner_id
    group by s.id having count(*) > 4
  ) then raise exception 'Hay una constelación activa con más de cinco personas. Revisa sus accesos antes de migrar.'; end if;
end $$;

alter table public.spaces add column cover_path text;
alter table public.spaces add constraint constellation_cover_path check (
  cover_path is null or (
    split_part(cover_path, '/', 1) = id::text and
    cover_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  )
);

create or replace function universo_private.space_role(p_space uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when s.owner_id = auth.uid() then 'owner' else m.role end
  from public.spaces s
  left join public.space_members m on m.space_id = s.id and m.user_id = auth.uid() and m.revoked_at is null
  where s.id = p_space and s.kind = 'constellation' and s.archived_at is null;
$$;

drop function public.list_my_spaces();
create function public.list_my_spaces()
returns table (id uuid, name text, description text, avatar text, role text, cover_path text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.description, s.avatar, case when s.owner_id = auth.uid() then 'owner' else m.role end, s.cover_path
  from public.spaces s left join public.space_members m on m.space_id = s.id
    and m.user_id = auth.uid() and m.revoked_at is null
  where s.kind = 'constellation' and s.archived_at is null and (s.owner_id = auth.uid() or m.role is not null)
  order by s.created_at desc, s.id;
$$;

create or replace function public.change_constellation_member(p_space uuid, p_member uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_owned_constellation(p_space);
  if p_member is null or p_member = auth.uid() or p_role is distinct from 'revoke' then
    raise exception 'Elige una persona invitada para retirar su acceso.' using errcode = '22023';
  end if;
  update public.space_members set revoked_at = clock_timestamp()
    where space_id = p_space and user_id = p_member and revoked_at is null;
end;
$$;

create or replace function public.leave_constellation(p_space uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.spaces where id = p_space and kind = 'constellation' and archived_at is null for update;
  if not found or universo_private.space_role(p_space) is null then raise exception 'La constelación no está disponible.' using errcode = '42501'; end if;
  if universo_private.space_role(p_space) = 'owner' then raise exception 'El creador puede eliminar la constelación desde su configuración.' using errcode = '42501'; end if;
  update public.space_members set revoked_at = clock_timestamp() where space_id = p_space and user_id = auth.uid() and revoked_at is null;
end;
$$;

alter table public.space_invitations alter column expires_at drop not null;
-- Do not reopen links that had already expired or been used.
update public.space_invitations set revoked_at = now()
where expires_at <= now() and revoked_at is null and uses = 0;
update public.space_invitations set expires_at = null, max_uses = greatest(uses, 1);

drop function public.create_space_invitation(uuid,text,text,integer,integer);
create function public.create_space_invitation(p_space uuid,p_email text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_token text; v_email text := nullif(lower(btrim(p_email)), '');
begin
  perform universo_private.lock_owned_constellation(p_space);
  if (select count(*) from public.space_members where space_id = p_space and user_id <> auth.uid() and revoked_at is null) >= 4 then
    raise exception 'La constelación ya tiene cinco personas.' using errcode = '22023';
  end if;
  if v_email is not null then
    if char_length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'Indica un correo válido.' using errcode = '22023';
    end if;
    if exists (
      select 1 from auth.users u where lower(u.email) = v_email and
      (u.id = auth.uid() or exists (select 1 from public.space_members m where m.space_id = p_space and m.user_id = u.id and m.revoked_at is null))
    ) then raise exception 'Esa persona ya tiene acceso.' using errcode = '22023'; end if;
    update public.space_invitations set revoked_at = clock_timestamp()
      where space_id = p_space and email = v_email and revoked_at is null and declined_at is null and uses = 0;
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.space_invitations (space_id, created_by, token_hash, email, role, max_uses, created_at)
    values (p_space, auth.uid(), sha256(convert_to(v_token, 'UTF8')), v_email, 'editor', 1, clock_timestamp());
  return v_token;
end;
$$;

drop function public.list_space_invitations(uuid);
create function public.list_space_invitations(p_space uuid)
returns table(id uuid,email text,state text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.email, case when i.uses > 0 then 'accepted' when i.declined_at is not null then 'declined'
    when i.revoked_at is not null then 'revoked' else 'pending' end
  from public.space_invitations i where i.space_id = p_space and universo_private.space_role(p_space) = 'owner'
  order by i.created_at desc, i.id;
$$;

drop function public.preview_space_invitation(text);
create function public.preview_space_invitation(p_token text)
returns table(id uuid,space_name text,inviter_name text)
language sql stable security definer set search_path = '' as $$
  select i.id,s.name,universo_private.display_name(i.created_by)
  from public.space_invitations i join public.spaces s on s.id = i.space_id
  where p_token ~ '^[0-9a-f]{64}$' and i.token_hash = sha256(convert_to(p_token, 'UTF8'))
    and s.kind = 'constellation' and s.archived_at is null and i.created_by = s.owner_id
    and i.revoked_at is null and i.declined_at is null and i.uses = 0
    and universo_private.invitation_recipient(i.email)
    and not exists (select 1 from public.space_invitation_responses r where r.invitation_id = i.id and r.user_id = auth.uid())
    and not exists (select 1 from public.space_members m where m.space_id = s.id and m.user_id = auth.uid()
      and m.revoked_at >= i.created_at);
$$;

create or replace function public.answer_space_invitation(p_invitation uuid,p_token text,p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_space public.spaces%rowtype; v_inv public.space_invitations%rowtype; v_hash bytea;
begin
  if auth.uid() is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_accept is null then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  v_hash := sha256(convert_to(p_token, 'UTF8'));
  -- One lock for every access change in the same constellation, including concurrent acceptances.
  select s.* into v_space from public.spaces s join public.space_invitations i on i.space_id = s.id
    where i.id = p_invitation and i.token_hash = v_hash for update of s;
  if not found or v_space.kind <> 'constellation' or v_space.archived_at is not null then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  select * into v_inv from public.space_invitations where id = p_invitation and token_hash = v_hash for update;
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

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('constellation-covers', 'constellation-covers', false, 5242880, array['image/jpeg','image/png','image/webp']);

create function universo_private.constellation_cover_allowed(p_name text, p_write boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.spaces s
    where s.id = case when p_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f-]{36}\.(jpg|png|webp)$'
      then split_part(p_name, '/', 1)::uuid end
    and case when p_write then universo_private.space_role(s.id) = 'owner'
      else s.cover_path = p_name and universo_private.space_role(s.id) is not null end
  );
$$;

create policy "Read constellation covers" on storage.objects for select to authenticated
  using (bucket_id = 'constellation-covers' and universo_private.constellation_cover_allowed(name, false));
create policy "Upload constellation covers" on storage.objects for insert to authenticated
  with check (bucket_id = 'constellation-covers' and universo_private.constellation_cover_allowed(name, true));

create function public.set_constellation_cover(p_space uuid,p_path text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_owned_constellation(p_space);
  if p_path is not null and (split_part(p_path, '/', 1) <> p_space::text
    or not universo_private.constellation_cover_allowed(p_path,true)
    or not exists (select 1 from storage.objects where bucket_id = 'constellation-covers' and name = p_path)) then
    raise exception 'La foto de portada no está disponible.' using errcode = '22023';
  end if;
  update public.spaces set cover_path = p_path where id = p_space;
end;
$$;

revoke execute on function public.list_my_spaces(),public.create_space_invitation(uuid,text),
  public.list_space_invitations(uuid),public.preview_space_invitation(text),public.set_constellation_cover(uuid,text),
  universo_private.constellation_cover_allowed(text,boolean) from public, anon, authenticated;
grant execute on function public.list_my_spaces(),public.create_space_invitation(uuid,text),
  public.list_space_invitations(uuid),public.preview_space_invitation(text),public.set_constellation_cover(uuid,text),
  universo_private.constellation_cover_allowed(text,boolean) to authenticated;

commit;
