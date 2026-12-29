begin;

alter table public.memory_groups
  add column is_favorite boolean not null default false;

create table public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (name = btrim(name) and char_length(name) between 1 and 160),
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create unique index places_owner_name_idx on public.places (user_id, lower(name));
alter table public.places enable row level security;
revoke all on public.places from public, anon, authenticated;
grant select, insert on public.places to authenticated;
grant update (is_favorite) on public.places to authenticated;

create policy "Read own places" on public.places for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Create own places" on public.places for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Update own places" on public.places for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter table public.memories add column place_id uuid;
alter table public.memories add constraint memories_owner_place_fkey
  foreign key (user_id, place_id) references public.places (user_id, id);
create index memories_owner_place_idx on public.memories (user_id, place_id)
  where place_id is not null;

insert into public.places (user_id, name)
select distinct on (user_id, lower(btrim(location))) user_id, btrim(location)
from public.memories
where btrim(location) <> ''
order by user_id, lower(btrim(location)), captured_on desc, id;

update public.memories as memory
set place_id = place.id
from public.places as place
where place.user_id = memory.user_id and lower(place.name) = lower(btrim(memory.location));

create function public.sync_memory_place() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare
  place_name text := btrim(new.location);
begin
  new.place_id := null;
  if place_name <> '' then
    insert into public.places (user_id, name) values (new.user_id, place_name)
    on conflict (user_id, lower(name)) do nothing;

    select id into new.place_id from public.places
    where user_id = new.user_id and lower(name) = lower(place_name);
  end if;
  return new;
end;
$$;

create trigger sync_memory_place before insert or update of location, user_id, place_id
on public.memories for each row execute function public.sync_memory_place();
revoke execute on function public.sync_memory_place() from public, anon, authenticated;

commit;
