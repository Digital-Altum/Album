-- Ejecutar en un proyecto Supabase nuevo (SQL Editor o supabase db push).
begin;
create table public.memories (
 id uuid primary key,
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 title text not null check (char_length(title) between 1 and 160),
 story text not null default '' check (char_length(story) <= 5000),
 location text not null default '' check (char_length(location) <= 160),
 captured_on date not null,
 media_type text not null check (media_type in ('photo','video')),
 mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/webm','video/quicktime')),
 storage_path text not null unique,
 size_bytes bigint not null check (size_bytes between 1 and 52428800),
 is_favorite boolean not null default false,
 created_at timestamptz not null default now(),
 unique (user_id,id),
 check (storage_path = user_id::text || '/' || id::text || '/original'),
 check ((media_type='photo' and mime_type like 'image/%') or (media_type='video' and mime_type like 'video/%'))
);
create table public.memory_groups (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
 kind text not null check (kind in ('album','collection')),
 title text not null check (char_length(title) between 1 and 100),
 description text not null default '' check (char_length(description) <= 2000),
 created_at timestamptz not null default now(),
 unique (user_id,id)
);
create table public.group_members (
 user_id uuid not null default auth.uid(),
 group_id uuid not null,
 memory_id uuid not null,
 created_at timestamptz not null default now(),
 primary key (group_id,memory_id),
 foreign key (user_id,group_id) references public.memory_groups(user_id,id) on delete cascade,
 foreign key (user_id,memory_id) references public.memories(user_id,id) on delete cascade
);
create index memories_owner_date_idx on public.memories(user_id,captured_on desc,id);
create index memories_favorite_idx on public.memories(user_id,captured_on desc) where is_favorite;
create index groups_owner_kind_idx on public.memory_groups(user_id,kind,created_at desc);
create index memberships_owner_idx on public.group_members(user_id,memory_id);
alter table public.memories enable row level security;
alter table public.memory_groups enable row level security;
alter table public.group_members enable row level security;
revoke all on public.memories,public.memory_groups,public.group_members from anon;
grant select,insert,update,delete on public.memories,public.memory_groups,public.group_members to authenticated;
create policy "Own memories" on public.memories for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own groups" on public.memory_groups for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own memberships" on public.group_members for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('memories','memories',false,52428800,array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','video/mp4','video/webm','video/quicktime']);
create policy "Read own media" on storage.objects for select to authenticated using (bucket_id='memories' and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy "Upload own media" on storage.objects for insert to authenticated with check (
 bucket_id='memories'
 and (storage.foldername(name))[1]=(select auth.uid()::text)
 and array_length(storage.foldername(name),1)=2
 and storage.filename(name) in ('original','preview.jpg')
);
create policy "Delete own media" on storage.objects for delete to authenticated using (bucket_id='memories' and (storage.foldername(name))[1]=(select auth.uid()::text));
commit;
