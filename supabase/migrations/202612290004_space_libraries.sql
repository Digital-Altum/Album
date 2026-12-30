begin;

alter table public.memories add column space_id uuid references public.spaces (id) on delete restrict;
alter table public.memories add column author_name text;
alter table public.memory_groups add column space_id uuid references public.spaces (id) on delete restrict;
alter table public.group_members add column space_id uuid references public.spaces (id) on delete restrict;
alter table public.places add column space_id uuid references public.spaces (id) on delete restrict;

update public.memories set space_id = user_id, author_name = universo_private.display_name(user_id);
update public.memory_groups set space_id = user_id;
update public.group_members set space_id = user_id;
update public.places set space_id = user_id;

alter table public.memories alter column space_id set not null, alter column author_name set not null;
alter table public.memory_groups alter column space_id set not null;
alter table public.group_members alter column space_id set not null;
alter table public.places alter column space_id set not null;
alter table public.memories add unique (space_id, id);
alter table public.memory_groups add unique (space_id, id);
alter table public.places add unique (space_id, id);

alter table public.memories drop constraint memories_owner_place_fkey;
alter table public.memories add foreign key (space_id, place_id) references public.places (space_id, id);
alter table public.group_members drop constraint group_members_user_id_group_id_fkey;
alter table public.group_members drop constraint group_members_user_id_memory_id_fkey;
alter table public.group_members add foreign key (space_id, group_id) references public.memory_groups (space_id, id) on delete cascade;
alter table public.group_members add foreign key (space_id, memory_id) references public.memories (space_id, id) on delete cascade;
alter table public.group_members add foreign key (user_id) references auth.users (id) on delete cascade;

create index memories_space_date_idx on public.memories (space_id, captured_on desc, id);
create index memories_space_place_idx on public.memories (space_id, place_id) where place_id is not null;
create index memory_groups_space_kind_idx on public.memory_groups (space_id, kind, created_at desc, id);
create index group_members_space_memory_idx on public.group_members (space_id, memory_id);
create unique index places_space_name_idx on public.places (space_id, lower(name));
drop index public.places_owner_name_idx;

create table public.space_favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  space_id uuid not null references public.spaces(id) on delete restrict,
  memory_id uuid,
  group_id uuid,
  place_id uuid,
  check (num_nonnulls(memory_id, group_id, place_id) = 1),
  unique nulls not distinct (user_id, space_id, memory_id, group_id, place_id),
  foreign key (space_id, memory_id) references public.memories(space_id, id) on delete cascade,
  foreign key (space_id, group_id) references public.memory_groups(space_id, id) on delete cascade,
  foreign key (space_id, place_id) references public.places(space_id, id) on delete cascade
);
create index space_favorites_memory_idx on public.space_favorites (space_id, memory_id) where memory_id is not null;
create index space_favorites_group_idx on public.space_favorites (space_id, group_id) where group_id is not null;
create index space_favorites_place_idx on public.space_favorites (space_id, place_id) where place_id is not null;

insert into public.space_favorites (user_id, space_id, memory_id) select user_id, space_id, id from public.memories where is_favorite;
insert into public.space_favorites (user_id, space_id, group_id) select user_id, space_id, id from public.memory_groups where is_favorite;
insert into public.space_favorites (user_id, space_id, place_id) select user_id, space_id, id from public.places where is_favorite;
alter table public.space_favorites enable row level security;
revoke all on public.space_favorites from public, anon, authenticated;
grant select, insert, delete on public.space_favorites to authenticated;
create policy "Own favorites in readable spaces" on public.space_favorites for all to authenticated
  using (user_id = (select auth.uid()) and universo_private.space_role(space_id) is not null)
  with check (user_id = (select auth.uid()) and universo_private.space_role(space_id) is not null);

create table public.memory_assets (
  id uuid primary key,
  uploaded_by uuid not null,
  origin_space_id uuid not null references public.spaces(id) on delete restrict,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/webm','video/quicktime')),
  size_bytes bigint not null check (size_bytes between 1 and 52428800),
  status text not null check (status in ('pending', 'ready', 'cancelled')),
  created_at timestamptz not null default now(),
  check (storage_path = uploaded_by::text || '/' || id::text || '/original')
);
insert into public.memory_assets (id, uploaded_by, origin_space_id, storage_path, mime_type, size_bytes, status, created_at)
select id, user_id, space_id, storage_path, mime_type, size_bytes, 'ready', created_at from public.memories;
alter table public.memories drop constraint memories_storage_path_key, drop constraint memories_check;
alter table public.memories add foreign key (storage_path) references public.memory_assets (storage_path);
create index memories_storage_reference_idx on public.memories (storage_path, space_id);
alter table public.memory_assets enable row level security;
revoke all on public.memory_assets from public, anon, authenticated;

create function universo_private.can_edit_space(p_space uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(universo_private.space_role(p_space) in ('owner','editor'), false);
$$;

create function universo_private.can_manage_space_item(p_space uuid, p_author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(universo_private.space_role(p_space) = 'owner' or
    (universo_private.space_role(p_space) = 'editor' and p_author = auth.uid()), false);
$$;

drop policy "Own memories" on public.memories;
drop policy "Own groups" on public.memory_groups;
drop policy "Own memberships" on public.group_members;
drop policy "Read own places" on public.places;
drop policy "Create own places" on public.places;
drop policy "Update own places" on public.places;
revoke all on public.memories, public.memory_groups, public.group_members, public.places from public, anon, authenticated;
revoke update (is_favorite) on public.places from authenticated;
grant select on public.memories, public.memory_groups, public.group_members, public.places to authenticated;
grant update (title, story, location, captured_on) on public.memories to authenticated;
grant delete on public.memories, public.memory_groups, public.group_members to authenticated;
grant insert (user_id, space_id, kind, title, description) on public.memory_groups to authenticated;
grant update (title, description) on public.memory_groups to authenticated;
grant insert (user_id, space_id, group_id, memory_id) on public.group_members to authenticated;
grant insert (user_id, space_id, name) on public.places to authenticated;

create policy "Read memories in space" on public.memories for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Edit authorized memories" on public.memories for update to authenticated
  using (universo_private.can_manage_space_item(space_id, user_id)) with check (universo_private.can_manage_space_item(space_id, user_id));
create policy "Delete authorized memories" on public.memories for delete to authenticated using (universo_private.can_manage_space_item(space_id, user_id));
create policy "Read groups in space" on public.memory_groups for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Add groups to writable space" on public.memory_groups for insert to authenticated
  with check (universo_private.can_edit_space(space_id) and user_id = (select auth.uid()));
create policy "Edit authorized groups" on public.memory_groups for update to authenticated
  using (universo_private.can_manage_space_item(space_id, user_id)) with check (universo_private.can_manage_space_item(space_id, user_id));
create policy "Delete authorized groups" on public.memory_groups for delete to authenticated using (universo_private.can_manage_space_item(space_id, user_id));
create policy "Read group links in space" on public.group_members for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Add group links in writable space" on public.group_members for insert to authenticated
  with check (
    universo_private.can_edit_space(space_id) and user_id = (select auth.uid())
    and exists (select 1 from public.memory_groups g where g.space_id = group_members.space_id and g.id = group_members.group_id)
    and exists (select 1 from public.memories m where m.space_id = group_members.space_id and m.id = group_members.memory_id)
  );
create policy "Delete authorized group links" on public.group_members for delete to authenticated using (universo_private.can_manage_space_item(space_id, user_id));
create policy "Read places in space" on public.places for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Add places in writable space" on public.places for insert to authenticated
  with check (universo_private.can_edit_space(space_id) and user_id = (select auth.uid()));

create or replace function public.sync_memory_place() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := btrim(new.location);
begin
  new.place_id := null;
  if v_name <> '' then
    insert into public.places (user_id, space_id, name) values (coalesce(auth.uid(), new.user_id), new.space_id, v_name)
    on conflict (space_id, lower(name)) do nothing;
    select id into new.place_id from public.places where space_id = new.space_id and lower(name) = lower(v_name);
  end if;
  return new;
end;
$$;
drop trigger sync_memory_place on public.memories;
create trigger sync_memory_place before insert or update of location, space_id on public.memories
for each row execute function public.sync_memory_place();

create function public.reserve_memory_upload(p_space uuid, p_id uuid, p_mime text, p_size bigint)
returns text language plpgsql security definer set search_path = '' as $$
declare v_path text := auth.uid()::text || '/' || p_id::text || '/original';
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No tienes permiso para añadir a este espacio.' using errcode = '42501'; end if;
  insert into public.memory_assets (id, uploaded_by, origin_space_id, storage_path, mime_type, size_bytes, status)
  values (p_id, auth.uid(), p_space, v_path, p_mime, p_size, 'pending');
  return v_path;
end;
$$;

create function public.finish_memory_upload(p_space uuid, p_id uuid, p_title text, p_story text, p_location text, p_captured_on date, p_group uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_asset public.memory_assets%rowtype;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No tienes permiso para añadir a este espacio.' using errcode = '42501'; end if;
  select * into v_asset from public.memory_assets where id = p_id and uploaded_by = auth.uid()
    and origin_space_id = p_space for update;
  if not found or v_asset.status = 'cancelled' then raise exception 'La carga no está disponible.' using errcode = '42501'; end if;
  if v_asset.status = 'ready' and exists (select 1 from public.memories where id = p_id and space_id = p_space) then return p_id; end if;
  if v_asset.status <> 'pending' or v_asset.created_at <= now() - interval '1 hour' then
    raise exception 'La carga ha caducado.' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'memories' and name = v_asset.storage_path
      and metadata ->> 'mimetype' = v_asset.mime_type and metadata ->> 'size' = v_asset.size_bytes::text)
    or (v_asset.mime_type in ('image/heic','image/heif') and not exists (select 1 from storage.objects
      where bucket_id = 'memories' and name = regexp_replace(v_asset.storage_path,'/original$','/preview.jpg')
        and metadata ->> 'mimetype' = 'image/jpeg')) then
    raise exception 'La carga de los archivos no se completó.' using errcode = '22023';
  end if;
  insert into public.memories (id, user_id, author_name, space_id, title, story, location, captured_on, media_type, mime_type, storage_path, size_bytes)
  values (p_id, auth.uid(), universo_private.display_name(auth.uid()), p_space, btrim(p_title), btrim(p_story), btrim(p_location), p_captured_on,
    case when v_asset.mime_type like 'video/%' then 'video' else 'photo' end, v_asset.mime_type, v_asset.storage_path, v_asset.size_bytes);
  if p_group is not null then
    insert into public.group_members (user_id, space_id, group_id, memory_id) values (auth.uid(), p_space, p_group, p_id);
  end if;
  update public.memory_assets set status = 'ready' where id = p_id;
  return p_id;
end;
$$;

create function public.cancel_memory_upload(p_space uuid, p_id uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not universo_private.can_edit_space(p_space) then return false; end if;
  update public.memory_assets set status = 'cancelled' where id = p_id and uploaded_by = auth.uid()
    and origin_space_id = p_space and status in ('pending','cancelled');
  return found;
end;
$$;

create function public.transfer_memory(p_from uuid, p_memory uuid, p_to uuid, p_move boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_memory public.memories%rowtype; v_id uuid;
begin
  if p_move is null or p_from = p_to or not universo_private.can_edit_space(p_from) or not universo_private.can_edit_space(p_to) then
    raise exception 'Necesitas permiso de edición en ambos espacios.' using errcode = '42501';
  end if;
  select * into v_memory from public.memories where id = p_memory and space_id = p_from and user_id = auth.uid() for update;
  if not found then raise exception 'Solo el autor puede copiar o trasladar este recuerdo.' using errcode = '42501'; end if;
  if p_move then
    if exists (select 1 from public.group_members where space_id = p_from and memory_id = p_memory) then
      raise exception 'Quita el recuerdo de sus álbumes o colecciones antes de trasladarlo.' using errcode = '22023';
    end if;
    delete from public.space_favorites where space_id = p_from and memory_id = p_memory;
    update public.memories set space_id = p_to, is_favorite = false where id = p_memory;
    return p_memory;
  end if;
  v_id := gen_random_uuid();
  insert into public.memories (id, user_id, author_name, space_id, title, story, location, captured_on, media_type, mime_type, storage_path, size_bytes, created_at)
  values (v_id, v_memory.user_id, v_memory.author_name, p_to, v_memory.title, v_memory.story, v_memory.location, v_memory.captured_on,
    v_memory.media_type, v_memory.mime_type, v_memory.storage_path, v_memory.size_bytes, v_memory.created_at);
  return v_id;
end;
$$;

create function universo_private.memory_object_allowed(p_name text, p_operation text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memory_assets a
    where a.storage_path = regexp_replace(p_name, '/preview\.jpg$', '/original')
      and (p_name = a.storage_path or a.mime_type in ('image/heic','image/heif'))
      and (
        (p_operation = 'read' and a.status = 'ready' and exists (
          select 1 from public.memories m where m.storage_path = a.storage_path and universo_private.space_role(m.space_id) is not null
        ))
        or (a.uploaded_by = auth.uid() and universo_private.can_edit_space(a.origin_space_id) and (
          (p_operation = 'upload' and a.status = 'pending' and a.created_at > now() - interval '1 hour')
          or (p_operation in ('read','delete') and a.status = 'cancelled')
        ))
      )
  );
$$;

drop policy "Read own media" on storage.objects;
drop policy "Upload own media" on storage.objects;
drop policy "Delete own media" on storage.objects;
create policy "Read authorized memory objects" on storage.objects for select to authenticated
  using (bucket_id = 'memories' and universo_private.memory_object_allowed(name, 'read'));
create policy "Write reserved memory objects" on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and universo_private.memory_object_allowed(name, 'upload'));
create policy "Clean cancelled memory objects" on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and universo_private.memory_object_allowed(name, 'delete'));

revoke execute on function universo_private.can_edit_space(uuid), universo_private.can_manage_space_item(uuid,uuid),
  universo_private.memory_object_allowed(text,text), public.sync_memory_place(), public.reserve_memory_upload(uuid,uuid,text,bigint),
  public.finish_memory_upload(uuid,uuid,text,text,text,date,uuid), public.cancel_memory_upload(uuid,uuid),
  public.transfer_memory(uuid,uuid,uuid,boolean) from public, anon, authenticated;
grant execute on function universo_private.can_edit_space(uuid), universo_private.can_manage_space_item(uuid,uuid),
  universo_private.memory_object_allowed(text,text), public.reserve_memory_upload(uuid,uuid,text,bigint),
  public.finish_memory_upload(uuid,uuid,text,text,text,date,uuid), public.cancel_memory_upload(uuid,uuid),
  public.transfer_memory(uuid,uuid,uuid,boolean) to authenticated;

commit;
