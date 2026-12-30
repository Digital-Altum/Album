begin;

create schema universo_private;
revoke all on schema universo_private from public, anon, authenticated;
grant usage on schema universo_private to authenticated;

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  kind text not null check (kind in ('personal', 'constellation')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  avatar text not null default 'stars' check (avatar in ('stars', 'moon', 'sun', 'heart')),
  created_at timestamptz not null default now(),
  archived_at timestamptz,
  check (kind <> 'personal' or (id = owner_id and archived_at is null))
);
create index spaces_owner_idx on public.spaces (owner_id);

create table public.space_members (
  space_id uuid not null references public.spaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  joined_at timestamptz not null default now(),
  revoked_at timestamptz,
  primary key (space_id, user_id)
);
create index space_members_active_user_idx on public.space_members (user_id, space_id) where revoked_at is null;

create table public.space_invitations (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  created_by uuid not null references auth.users (id) on delete cascade,
  token_hash bytea not null unique check (octet_length(token_hash) = 32),
  email text check (char_length(email) <= 254 and email = lower(btrim(email))),
  role text not null check (role in ('editor', 'viewer')),
  max_uses integer not null check (max_uses between 1 and 20),
  uses integer not null default 0 check (uses between 0 and max_uses),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  declined_at timestamptz,
  check (email is null or max_uses = 1)
);
create index space_invitations_space_idx on public.space_invitations (space_id, created_at desc);

create table public.space_invitation_responses (
  invitation_id uuid not null references public.space_invitations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  accepted boolean not null,
  responded_at timestamptz not null default now(),
  primary key (invitation_id, user_id)
);

alter table public.spaces enable row level security;
alter table public.space_members enable row level security;
alter table public.space_invitations enable row level security;
alter table public.space_invitation_responses enable row level security;
revoke all on public.spaces, public.space_members, public.space_invitations,
  public.space_invitation_responses from public, anon, authenticated;

insert into public.spaces (id, owner_id, kind, name)
select id, id, 'personal', 'Mi espacio' from auth.users;

create function universo_private.create_personal_space() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.spaces (id, owner_id, kind, name)
  values (new.id, new.id, 'personal', 'Mi espacio') on conflict (id) do nothing;
  return new;
end;
$$;
create trigger universo_create_personal_space after insert on auth.users
for each row execute function universo_private.create_personal_space();

create function universo_private.space_role(p_space uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when s.owner_id = auth.uid() then 'owner' else m.role end
  from public.spaces s
  left join public.space_members m on m.space_id = s.id and m.user_id = auth.uid()
    and m.revoked_at is null and s.kind = 'constellation'
  where s.id = p_space and s.archived_at is null;
$$;

create function universo_private.display_name(p_user uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(left(btrim(raw_user_meta_data ->> 'display_name'), 80), ''), 'Una persona de Universo')
  from auth.users where id = p_user;
$$;

create function universo_private.lock_owned_constellation(p_space uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.spaces where id = p_space and owner_id = auth.uid()
    and kind = 'constellation' and archived_at is null for update;
  if not found then raise exception 'Solo el propietario puede hacer ese cambio.' using errcode = '42501'; end if;
end;
$$;

create function public.list_my_spaces()
returns table (id uuid, kind text, name text, description text, avatar text, role text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.kind, s.name, s.description, s.avatar,
         case when s.owner_id = auth.uid() then 'owner' else m.role end
  from public.spaces s left join public.space_members m on m.space_id = s.id
    and m.user_id = auth.uid() and m.revoked_at is null and s.kind = 'constellation'
  where s.archived_at is null and (s.owner_id = auth.uid() or m.role is not null)
  order by (s.kind = 'personal') desc, s.name, s.id;
$$;

create function public.save_constellation(p_space uuid, p_name text, p_description text, p_avatar text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Inicia sesión nuevamente.' using errcode = '42501'; end if;
  if p_space is null then
    insert into public.spaces (owner_id, kind, name, description, avatar)
    values (auth.uid(), 'constellation', btrim(p_name), btrim(p_description), p_avatar) returning id into v_id;
    return v_id;
  end if;
  perform universo_private.lock_owned_constellation(p_space);
  update public.spaces set name = btrim(p_name), description = btrim(p_description), avatar = p_avatar where id = p_space;
  return p_space;
end;
$$;

create function public.constellation_members(p_space uuid)
returns table (user_id uuid, display_name text, role text)
language sql stable security definer set search_path = '' as $$
  select s.owner_id, universo_private.display_name(s.owner_id), 'owner'::text
  from public.spaces s where s.id = p_space and s.kind = 'constellation' and universo_private.space_role(p_space) is not null
  union all
  select m.user_id, universo_private.display_name(m.user_id), m.role
  from public.space_members m join public.spaces s on s.id = m.space_id
  where m.space_id = p_space and m.user_id <> s.owner_id and m.revoked_at is null and universo_private.space_role(p_space) is not null;
$$;

create function public.change_constellation_member(p_space uuid, p_member uuid, p_role text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_owned_constellation(p_space);
  if p_member = auth.uid() or p_role is null or p_role not in ('editor', 'viewer', 'revoke', 'owner') then
    raise exception 'Elige un participante y un permiso válidos.' using errcode = '22023';
  end if;
  perform 1 from public.space_members where space_id = p_space and user_id = p_member and revoked_at is null;
  if not found then raise exception 'Esa persona ya no pertenece a la constelación.' using errcode = '22023'; end if;
  if p_role = 'owner' then
    insert into public.space_members (space_id, user_id, role, revoked_at)
    values (p_space, auth.uid(), 'editor', null)
    on conflict (space_id, user_id) do update set role = 'editor', revoked_at = null;
    update public.spaces set owner_id = p_member where id = p_space;
    update public.space_invitations set revoked_at = now() where space_id = p_space and revoked_at is null;
  elsif p_role = 'revoke' then
    update public.space_members set revoked_at = now() where space_id = p_space and user_id = p_member;
  else
    update public.space_members set role = p_role where space_id = p_space and user_id = p_member;
  end if;
end;
$$;

create function public.leave_constellation(p_space uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.spaces where id = p_space and kind = 'constellation' and archived_at is null for update;
  if not found or universo_private.space_role(p_space) is null then raise exception 'La constelación no está disponible.' using errcode = '42501'; end if;
  if universo_private.space_role(p_space) = 'owner' then raise exception 'Transfiere la propiedad antes de salir.' using errcode = '42501'; end if;
  update public.space_members set revoked_at = now() where space_id = p_space and user_id = auth.uid() and revoked_at is null;
end;
$$;

create function public.archive_constellation(p_space uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_owned_constellation(p_space);
  update public.spaces set archived_at = now() where id = p_space;
  update public.space_invitations set revoked_at = now() where space_id = p_space and revoked_at is null;
end;
$$;

create function public.create_space_invitation(p_space uuid, p_email text, p_role text, p_hours integer, p_uses integer)
returns text language plpgsql security definer set search_path = '' as $$
declare v_token text; v_email text := nullif(lower(btrim(p_email)), '');
begin
  perform universo_private.lock_owned_constellation(p_space);
  if p_hours is null or p_hours not between 1 and 168
    or p_uses is null or p_uses not between 1 and 20 or p_role is null or p_role not in ('editor','viewer')
    or (v_email is not null and (p_uses <> 1 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')) then
    raise exception 'Revisa el correo, el permiso, el límite y la vigencia.' using errcode = '22023';
  end if;
  if v_email is not null and exists (
    select 1 from auth.users u where lower(u.email) = v_email and
    (u.id = auth.uid() or exists (select 1 from public.space_members m where m.space_id = p_space and m.user_id = u.id and m.revoked_at is null))
  ) then raise exception 'Esa cuenta ya pertenece a la constelación.' using errcode = '22023'; end if;
  if v_email is not null then
    update public.space_invitations set revoked_at = now() where space_id = p_space and email = v_email
      and revoked_at is null and declined_at is null and uses < max_uses and expires_at > now();
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.space_invitations (space_id, created_by, token_hash, email, role, expires_at, max_uses)
  values (p_space, auth.uid(), sha256(convert_to(v_token, 'UTF8')), v_email, p_role, now() + make_interval(hours => p_hours), p_uses);
  return v_token;
end;
$$;

create function public.list_space_invitations(p_space uuid)
returns table(id uuid, email text, role text, expires_at timestamptz, uses integer, max_uses integer, state text)
language sql stable security definer set search_path = '' as $$
  select i.id, i.email, i.role, i.expires_at, i.uses, i.max_uses,
    case when i.uses >= i.max_uses then 'accepted' when i.declined_at is not null then 'declined'
      when i.revoked_at is not null then 'revoked' when i.expires_at <= now() then 'expired' else 'pending' end
  from public.space_invitations i where i.space_id = p_space and universo_private.space_role(p_space) = 'owner'
  order by i.created_at desc, i.id;
$$;

create function public.revoke_space_invitation(p_space uuid, p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_owned_constellation(p_space);
  update public.space_invitations set revoked_at = now() where id = p_invitation and space_id = p_space and revoked_at is null;
end;
$$;

create function universo_private.invitation_recipient(p_email text) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and (p_email is null or exists (
    select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = p_email));
$$;

create function public.preview_space_invitation(p_token text)
returns table(id uuid, space_name text, inviter_name text, role text, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, s.name, universo_private.display_name(i.created_by), i.role, i.expires_at
  from public.space_invitations i join public.spaces s on s.id = i.space_id
  where p_token ~ '^[0-9a-f]{64}$' and i.token_hash = sha256(convert_to(p_token, 'UTF8'))
    and s.kind = 'constellation' and s.archived_at is null and i.created_by = s.owner_id
    and i.revoked_at is null and i.declined_at is null and i.expires_at > now() and i.uses < i.max_uses
    and universo_private.invitation_recipient(i.email)
    and not exists (select 1 from public.space_invitation_responses r where r.invitation_id = i.id and r.user_id = auth.uid())
    and not exists (select 1 from public.space_members m where m.space_id = s.id and m.user_id = auth.uid()
      and m.revoked_at >= i.created_at);
$$;

create function public.answer_space_invitation(p_invitation uuid, p_token text, p_accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_space public.spaces%rowtype; v_inv public.space_invitations%rowtype; v_hash bytea;
begin
  if auth.uid() is null or p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_accept is null then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  v_hash := sha256(convert_to(p_token, 'UTF8'));
  select s.* into v_space from public.spaces s join public.space_invitations i on i.space_id = s.id
    where i.id = p_invitation and i.token_hash = v_hash for update of s;
  if not found or v_space.kind <> 'constellation' or v_space.archived_at is not null then
    raise exception 'La invitación no está disponible.' using errcode = '42501';
  end if;
  select * into v_inv from public.space_invitations where id = p_invitation and token_hash = v_hash for update;
  if not found then raise exception 'La invitación no está disponible.' using errcode = '42501'; end if;
  if v_inv.created_by <> v_space.owner_id or v_inv.expires_at <= now() or v_inv.revoked_at is not null
    or v_inv.declined_at is not null or v_inv.uses >= v_inv.max_uses or not universo_private.invitation_recipient(v_inv.email)
    or exists (select 1 from public.space_members where space_id = v_space.id and user_id = auth.uid() and revoked_at >= v_inv.created_at)
    or exists (select 1 from public.space_invitation_responses where invitation_id = v_inv.id and user_id = auth.uid()) then
    raise exception 'La invitación no está disponible para esta cuenta.' using errcode = '42501';
  end if;
  if p_accept and universo_private.space_role(v_space.id) is not null then return v_space.id; end if;
  insert into public.space_invitation_responses (invitation_id, user_id, accepted) values (v_inv.id, auth.uid(), p_accept);
  if not p_accept then
    if v_inv.email is not null then update public.space_invitations set declined_at = now() where id = v_inv.id; end if;
    return null;
  end if;
  insert into public.space_members (space_id, user_id, role, revoked_at)
  values (v_space.id, auth.uid(), v_inv.role, null)
  on conflict (space_id, user_id) do update set role = excluded.role, joined_at = now(), revoked_at = null;
  update public.space_invitations set uses = uses + 1 where id = v_inv.id;
  return v_space.id;
end;
$$;

revoke execute on function universo_private.create_personal_space(), universo_private.space_role(uuid), universo_private.display_name(uuid),
  universo_private.lock_owned_constellation(uuid), universo_private.invitation_recipient(text) from public, anon, authenticated;
grant execute on function universo_private.space_role(uuid) to authenticated;
revoke execute on function public.list_my_spaces(), public.save_constellation(uuid,text,text,text),
  public.constellation_members(uuid), public.change_constellation_member(uuid,uuid,text), public.leave_constellation(uuid),
  public.archive_constellation(uuid), public.create_space_invitation(uuid,text,text,integer,integer),
  public.list_space_invitations(uuid), public.revoke_space_invitation(uuid,uuid), public.preview_space_invitation(text),
  public.answer_space_invitation(uuid,text,boolean) from public, anon, authenticated;
grant execute on function public.list_my_spaces(), public.save_constellation(uuid,text,text,text),
  public.constellation_members(uuid), public.change_constellation_member(uuid,uuid,text), public.leave_constellation(uuid),
  public.archive_constellation(uuid), public.create_space_invitation(uuid,text,text,integer,integer),
  public.list_space_invitations(uuid), public.revoke_space_invitation(uuid,uuid), public.preview_space_invitation(text),
  public.answer_space_invitation(uuid,text,boolean) to authenticated;

commit;
