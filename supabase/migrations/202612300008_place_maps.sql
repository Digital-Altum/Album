begin;

alter table public.places
  add column latitude double precision check (latitude between -90 and 90),
  add column longitude double precision check (longitude between -180 and 180),
  add column address text not null default '' check (char_length(address) <= 240),
  add column description text not null default '' check (char_length(description) <= 1500),
  add column visited_on date,
  add column status text not null default 'unvisited' check (status in ('unvisited','pending','visited')),
  add constraint places_paired_coordinates check ((latitude is null) = (longitude is null)),
  add constraint places_visit_status check (visited_on is null or status = 'visited');

grant insert (latitude,longitude,address,description,visited_on,status) on public.places to authenticated;
grant update (latitude,longitude,address,description,visited_on,status) on public.places to authenticated;
create policy "Edit authorized places" on public.places for update to authenticated
  using (universo_private.can_manage_space_item(space_id,user_id))
  with check (universo_private.can_manage_space_item(space_id,user_id));

create table public.place_territories (
  space_id uuid not null references public.spaces(id) on delete restrict,
  country_code text not null check (country_code ~ '^[A-Z0-9]{3}$'),
  level text not null check (level in ('ADM0','ADM1','ADM2')),
  code text not null check (char_length(code) between 1 and 120),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  status text not null check (status in ('unvisited','pending','visited')),
  updated_by uuid not null references auth.users(id) on delete restrict,
  updated_at timestamptz not null default now(),
  primary key (space_id,country_code,level,code)
);

create table public.territory_favorites (
  space_id uuid not null references public.spaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  country_code text not null check (country_code ~ '^[A-Z0-9]{3}$'),
  level text not null check (level in ('ADM0','ADM1','ADM2')),
  code text not null check (char_length(code) between 1 and 120),
  primary key (user_id,space_id,country_code,level,code)
);

alter table public.place_territories enable row level security;
alter table public.territory_favorites enable row level security;
revoke all on public.place_territories,public.territory_favorites from public,anon,authenticated;
grant select on public.place_territories to authenticated;
grant select,insert,delete on public.territory_favorites to authenticated;
create policy "Read territories in space" on public.place_territories for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Own territory favorites" on public.territory_favorites for all to authenticated
  using (user_id = (select auth.uid()) and universo_private.space_role(space_id) is not null)
  with check (user_id = (select auth.uid()) and universo_private.space_role(space_id) is not null);

create function public.save_territory_status(p_space uuid,p_country text,p_level text,p_code text,p_name text,p_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes editar el mapa.' using errcode = '42501'; end if;
  insert into public.place_territories (space_id,country_code,level,code,name,status,updated_by)
  values (p_space,p_country,p_level,p_code,btrim(p_name),p_status,auth.uid())
  on conflict (space_id,country_code,level,code) do update set name = excluded.name,status = excluded.status,
    updated_by = excluded.updated_by, updated_at = clock_timestamp();
end;
$$;
revoke execute on function public.save_territory_status(uuid,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.save_territory_status(uuid,text,text,text,text,text) to authenticated;

commit;
