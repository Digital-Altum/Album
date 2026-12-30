begin;

create table public.time_capsules (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict default auth.uid(),
  author_name text not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  opens_at timestamptz not null,
  sealed_at timestamptz,
  author_opened_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique(space_id,id)
);
create index time_capsules_space_date_idx on public.time_capsules(space_id,opens_at,id) where archived_at is null;

create table public.capsule_messages (
  space_id uuid not null,
  capsule_id uuid primary key,
  message text not null check (char_length(btrim(message)) between 1 and 10000),
  foreign key(space_id,capsule_id) references public.time_capsules(space_id,id) on delete cascade
);

create table public.capsule_recipients (
  space_id uuid not null,
  capsule_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  opened_at timestamptz,
  primary key(capsule_id,user_id),
  foreign key(space_id,capsule_id) references public.time_capsules(space_id,id) on delete cascade
);
create index capsule_recipients_user_idx on public.capsule_recipients(space_id,user_id,capsule_id);

create table public.capsule_assets (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  capsule_id uuid not null,
  filename text not null check (char_length(btrim(filename)) between 1 and 180),
  mime_type text not null check (mime_type in (
    'image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif',
    'video/mp4','video/webm','video/quicktime','audio/mpeg','audio/mp4','audio/webm','audio/wav','audio/x-wav','audio/ogg'
  )),
  bytes bigint not null check (bytes between 1 and 52428800),
  path text generated always as (capsule_id::text || '/' || id::text || '/original') stored,
  preview_path text generated always as (case when mime_type in ('image/heic','image/heif') then capsule_id::text || '/' || id::text || '/preview.jpg' end) stored,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key(space_id,capsule_id) references public.time_capsules(space_id,id) on delete cascade
);
create unique index capsule_assets_path_idx on public.capsule_assets(path);
create unique index capsule_assets_preview_idx on public.capsule_assets(preview_path) where preview_path is not null;
create index capsule_assets_capsule_idx on public.capsule_assets(capsule_id,created_at) where removed_at is null;

create function universo_private.capsule_access(p_space uuid,p_capsule uuid,p_content boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select universo_private.space_role(p_space) is not null and exists (
    select 1 from public.time_capsules c
    left join public.capsule_recipients r on r.capsule_id = c.id and r.user_id = auth.uid()
    where c.id = p_capsule and c.space_id = p_space and c.archived_at is null and (
      c.user_id = auth.uid() or (c.sealed_at is not null and r.user_id is not null
        and (not p_content or (r.opened_at is not null and now() >= c.opens_at)))
    )
  );
$$;

create function universo_private.capsule_file_allowed(p_name text,p_operation text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.capsule_assets a join public.time_capsules c on c.id = a.capsule_id
    where (a.path = p_name or a.preview_path = p_name) and (
      (p_operation = 'read' and a.removed_at is null and universo_private.capsule_access(a.space_id,a.capsule_id,true))
      or (c.user_id = auth.uid() and c.archived_at is null and c.sealed_at is null and universo_private.can_edit_space(a.space_id) and (
        (p_operation = 'upload' and a.removed_at is null) or (p_operation in ('read','delete') and a.removed_at is not null)
      ))
    )
  );
$$;

alter table public.time_capsules enable row level security;
alter table public.capsule_messages enable row level security;
alter table public.capsule_recipients enable row level security;
alter table public.capsule_assets enable row level security;
revoke all on public.time_capsules,public.capsule_messages,public.capsule_recipients,public.capsule_assets from public,anon,authenticated;
grant select on public.time_capsules,public.capsule_messages,public.capsule_recipients,public.capsule_assets to authenticated;
create policy "Read capsule envelopes" on public.time_capsules for select to authenticated using (universo_private.capsule_access(space_id,id,false));
create policy "Read opened capsule messages" on public.capsule_messages for select to authenticated using (universo_private.capsule_access(space_id,capsule_id,true));
create policy "Read capsule recipients" on public.capsule_recipients for select to authenticated using (
  universo_private.capsule_access(space_id,capsule_id,false) and (user_id = auth.uid() or exists (select 1 from public.time_capsules c where c.id = capsule_id and c.user_id = auth.uid()))
);
create policy "Read opened capsule assets" on public.capsule_assets for select to authenticated using (removed_at is null and universo_private.capsule_access(space_id,capsule_id,true));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('capsule-files','capsule-files',false,52428800,array[
  'image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/webm','video/quicktime',
  'audio/mpeg','audio/mp4','audio/webm','audio/wav','audio/x-wav','audio/ogg'
]);
create policy "Read opened capsule files" on storage.objects for select to authenticated using (bucket_id = 'capsule-files' and universo_private.capsule_file_allowed(name,'read'));
create policy "Upload draft capsule files" on storage.objects for insert to authenticated with check (bucket_id = 'capsule-files' and universo_private.capsule_file_allowed(name,'upload'));
create policy "Clean removed draft capsule files" on storage.objects for delete to authenticated using (bucket_id = 'capsule-files' and universo_private.capsule_file_allowed(name,'delete'));

create function public.list_time_capsules(p_space uuid)
returns table (id uuid,space_id uuid,user_id uuid,author_name text,title text,opens_at timestamptz,created_at timestamptz,state text)
language sql stable security definer set search_path = '' as $$
  select c.id,c.space_id,c.user_id,c.author_name,c.title,c.opens_at,c.created_at,
    case when c.sealed_at is null then 'draft' when now() < c.opens_at then 'sealed'
      when (case when c.user_id = auth.uid() then c.author_opened_at else r.opened_at end) is not null then 'opened' else 'available' end
  from public.time_capsules c left join public.capsule_recipients r on r.capsule_id = c.id and r.user_id = auth.uid()
  where c.space_id = p_space and universo_private.capsule_access(c.space_id,c.id,false)
  order by c.opens_at,c.id;
$$;

create function universo_private.lock_capsule_draft(p_space uuid,p_capsule uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare v_opens timestamptz;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes editar esta cápsula.' using errcode = '42501'; end if;
  select opens_at into v_opens from public.time_capsules where id = p_capsule and space_id = p_space and user_id = auth.uid() and sealed_at is null and archived_at is null for update;
  if not found then raise exception 'La cápsula no es un borrador tuyo.' using errcode = '42501'; end if;
  return v_opens;
end;
$$;

create function public.save_capsule_draft(p_space uuid,p_capsule uuid,p_title text,p_message text,p_opens timestamptz,p_recipients uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes crear cápsulas.' using errcode = '42501'; end if;
  if p_recipients is null or (select count(*) from public.constellation_members(p_space) where user_id <> auth.uid() and user_id = any(p_recipients)) <> cardinality(p_recipients) then
    raise exception 'Elige destinatarios de la constelación.' using errcode = '22023';
  end if;
  if p_capsule is null then
    insert into public.time_capsules(space_id,author_name,title,opens_at) values(p_space,universo_private.display_name(auth.uid()),btrim(p_title),p_opens) returning id into v_id;
  else
    perform universo_private.lock_capsule_draft(p_space,p_capsule);
    update public.time_capsules set title = btrim(p_title),opens_at = p_opens where id = p_capsule;
    v_id := p_capsule;
  end if;
  insert into public.capsule_messages(space_id,capsule_id,message) values(p_space,v_id,btrim(p_message))
    on conflict(capsule_id) do update set message = excluded.message;
  delete from public.capsule_recipients where capsule_id = v_id and user_id <> all(p_recipients);
  insert into public.capsule_recipients(space_id,capsule_id,user_id) select p_space,v_id,id from unnest(p_recipients) as ids(id)
    on conflict(capsule_id,user_id) do nothing;
  return v_id;
end;
$$;

create function public.reserve_capsule_file(p_space uuid,p_capsule uuid,p_filename text,p_mime text,p_bytes bigint)
returns setof public.capsule_assets language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_capsule_draft(p_space,p_capsule);
  if (select count(*) from public.capsule_assets where capsule_id = p_capsule and removed_at is null) >= 12 then
    raise exception 'Una cápsula admite hasta 12 archivos.' using errcode = '22023';
  end if;
  return query insert into public.capsule_assets(space_id,capsule_id,filename,mime_type,bytes)
    values(p_space,p_capsule,left(btrim(p_filename),180),p_mime,p_bytes) returning *;
end;
$$;

create function public.remove_capsule_file(p_space uuid,p_capsule uuid,p_file uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_capsule_draft(p_space,p_capsule);
  update public.capsule_assets set removed_at = clock_timestamp() where capsule_id = p_capsule and id = p_file and removed_at is null;
end;
$$;

create function public.seal_time_capsule(p_space uuid,p_capsule uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_opens timestamptz;
begin
  v_opens := universo_private.lock_capsule_draft(p_space,p_capsule);
  if v_opens <= clock_timestamp() then raise exception 'Elige una fecha de apertura futura.' using errcode = '22023'; end if;
  if exists (
    select 1 from public.capsule_recipients r where r.capsule_id = p_capsule and not exists (
      select 1 from public.constellation_members(p_space) m where m.user_id = r.user_id
    )
  ) then raise exception 'Algún destinatario ya no tiene acceso.' using errcode = '22023'; end if;
  if exists (select 1 from public.capsule_assets a where a.capsule_id = p_capsule and a.removed_at is null and (
    not exists(select 1 from storage.objects o where o.bucket_id = 'capsule-files' and o.name = a.path and o.metadata->>'mimetype' = a.mime_type and o.metadata->>'size' = a.bytes::text)
    or (a.preview_path is not null and not exists(select 1 from storage.objects o where o.bucket_id = 'capsule-files' and o.name = a.preview_path and o.metadata->>'mimetype' = 'image/jpeg'))
  )) then raise exception 'Hay archivos que todavía no se guardaron.' using errcode = '22023'; end if;
  update public.time_capsules set sealed_at = clock_timestamp() where id = p_capsule;
end;
$$;

create function public.open_time_capsule(p_space uuid,p_capsule uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_capsule public.time_capsules%rowtype;
begin
  if not universo_private.capsule_access(p_space,p_capsule,false) then raise exception 'La cápsula no está disponible.' using errcode = '42501'; end if;
  select * into v_capsule from public.time_capsules where id = p_capsule and space_id = p_space and archived_at is null for update;
  if not found or v_capsule.sealed_at is null or v_capsule.opens_at > clock_timestamp() then
    raise exception 'Todavía no ha llegado el momento de abrirla.' using errcode = '22023';
  end if;
  if v_capsule.user_id = auth.uid() then
    update public.time_capsules set author_opened_at = coalesce(author_opened_at,clock_timestamp()) where id = p_capsule;
  else
    update public.capsule_recipients set opened_at = coalesce(opened_at,clock_timestamp()) where capsule_id = p_capsule and user_id = auth.uid();
  end if;
end;
$$;

create function public.archive_capsule_draft(p_space uuid,p_capsule uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform universo_private.lock_capsule_draft(p_space,p_capsule);
  update public.time_capsules set archived_at = clock_timestamp() where id = p_capsule;
end;
$$;

revoke execute on function universo_private.capsule_access(uuid,uuid,boolean),universo_private.capsule_file_allowed(text,text),universo_private.lock_capsule_draft(uuid,uuid),
  public.list_time_capsules(uuid),public.save_capsule_draft(uuid,uuid,text,text,timestamptz,uuid[]),public.reserve_capsule_file(uuid,uuid,text,text,bigint),
  public.remove_capsule_file(uuid,uuid,uuid),public.seal_time_capsule(uuid,uuid),public.open_time_capsule(uuid,uuid),public.archive_capsule_draft(uuid,uuid) from public,anon,authenticated;
grant execute on function universo_private.capsule_access(uuid,uuid,boolean),universo_private.capsule_file_allowed(text,text),
  public.list_time_capsules(uuid),public.save_capsule_draft(uuid,uuid,text,text,timestamptz,uuid[]),public.reserve_capsule_file(uuid,uuid,text,text,bigint),
  public.remove_capsule_file(uuid,uuid,uuid),public.seal_time_capsule(uuid,uuid),public.open_time_capsule(uuid,uuid),public.archive_capsule_draft(uuid,uuid) to authenticated;

commit;
