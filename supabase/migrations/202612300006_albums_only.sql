begin;

-- Keep each group ID so links, favorites, authors and media are preserved.
alter table public.memory_groups add constraint memory_groups_album_only check (kind = 'album') not valid;
update public.memory_groups set kind = 'album' where kind = 'collection';
alter table public.memory_groups validate constraint memory_groups_album_only;

commit;
