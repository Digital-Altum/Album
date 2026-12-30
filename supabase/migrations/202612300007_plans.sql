begin;

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict default auth.uid(),
  author_name text not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  category text not null check (char_length(btrim(category)) between 1 and 40),
  place_id uuid,
  budget numeric(12,2) check (budget >= 0),
  currency text check (currency ~ '^[A-Z]{3}$'),
  target_on date,
  priority text not null default 'normal' check (priority in ('low','normal','high')),
  status text not null default 'pending' check (status in ('pending','planned','done','cancelled')),
  reference_url text check (reference_url ~ '^https?://[^[:space:]]+$' and char_length(reference_url) <= 2048),
  notes text not null default '' check (char_length(notes) <= 2000),
  cover_memory_id uuid,
  album_id uuid,
  visited_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (space_id,id),
  check ((budget is null) = (currency is null)),
  check (visited_on is null or (status = 'done' and place_id is not null)),
  foreign key (space_id,place_id) references public.places(space_id,id),
  foreign key (space_id,cover_memory_id) references public.memories(space_id,id) on delete set null (cover_memory_id),
  foreign key (space_id,album_id) references public.memory_groups(space_id,id) on delete set null (album_id)
);
create index plans_space_status_date_idx on public.plans(space_id,status,target_on,id);
create index plans_space_created_idx on public.plans(space_id,created_at desc,id);
create index plans_place_idx on public.plans(space_id,place_id) where place_id is not null;
create index plans_cover_idx on public.plans(space_id,cover_memory_id) where cover_memory_id is not null;
create index plans_album_idx on public.plans(space_id,album_id) where album_id is not null;

create table public.plan_memories (
  space_id uuid not null,
  plan_id uuid not null,
  memory_id uuid not null,
  primary key (plan_id,memory_id),
  foreign key (space_id,plan_id) references public.plans(space_id,id) on delete cascade,
  foreign key (space_id,memory_id) references public.memories(space_id,id) on delete cascade
);
create index plan_memories_memory_idx on public.plan_memories(space_id,memory_id);

create table public.plan_draws (
  id uuid primary key,
  space_id uuid not null references public.spaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict default auth.uid(),
  plan_id uuid,
  result text not null check (char_length(btrim(result)) between 1 and 120),
  participants text[] not null check (cardinality(participants) between 1 and 5),
  accepted_at timestamptz not null default now(),
  foreign key (space_id,plan_id) references public.plans(space_id,id) on delete set null (plan_id)
);
create index plan_draws_space_date_idx on public.plan_draws(space_id,accepted_at desc,id);
create index plan_draws_plan_idx on public.plan_draws(space_id,plan_id) where plan_id is not null;

alter table public.plans enable row level security;
alter table public.plan_memories enable row level security;
alter table public.plan_draws enable row level security;
revoke all on public.plans,public.plan_memories,public.plan_draws from public,anon,authenticated;
grant select,delete on public.plans to authenticated;
grant select on public.plan_memories,public.plan_draws to authenticated;
create policy "Read plans in space" on public.plans for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Delete owned plans" on public.plans for delete to authenticated using (universo_private.can_manage_space_item(space_id,user_id));
create policy "Read plan links in space" on public.plan_memories for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Read draws in space" on public.plan_draws for select to authenticated using (universo_private.space_role(space_id) is not null);

create function public.save_constellation_plan(p_space uuid,p_plan uuid,p_fields jsonb,p_memories uuid[],p_create_album boolean)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_plan public.plans%rowtype; v_fields public.plans%rowtype; v_album uuid; v_id uuid;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No tienes permiso para guardar planes.' using errcode = '42501'; end if;
  if p_memories is null or cardinality(p_memories) > 100 or array_position(p_memories,null) is not null then
    raise exception 'Selecciona hasta 100 recuerdos.' using errcode = '22023';
  end if;
  if p_plan is not null then
    select * into v_plan from public.plans where id = p_plan and space_id = p_space for update;
    if not found or not universo_private.can_manage_space_item(p_space,v_plan.user_id) then
      raise exception 'No puedes editar este plan.' using errcode = '42501';
    end if;
  end if;
  select * into v_fields from jsonb_populate_record(null::public.plans,p_fields);
  if v_fields.cover_memory_id is not null and not exists (
    select 1 from public.memories where space_id = p_space and id = v_fields.cover_memory_id and media_type = 'photo'
  ) then raise exception 'Elige una foto de la constelación.' using errcode = '22023'; end if;
  v_album := v_fields.album_id;
  if p_create_album and v_album is null then
    insert into public.memory_groups (space_id,kind,title) values (p_space,'album',left(btrim(v_fields.title),100)) returning id into v_album;
    insert into public.group_members (space_id,group_id,memory_id)
    select distinct p_space,v_album,id from unnest(p_memories) as ids(id);
  end if;
  if p_plan is null then
    insert into public.plans (space_id,author_name,title,description,category,place_id,budget,currency,target_on,priority,status,reference_url,notes,cover_memory_id,album_id,visited_on)
    values (p_space,universo_private.display_name(auth.uid()),btrim(v_fields.title),v_fields.description,btrim(v_fields.category),v_fields.place_id,v_fields.budget,v_fields.currency,
      v_fields.target_on,v_fields.priority,v_fields.status,v_fields.reference_url,v_fields.notes,v_fields.cover_memory_id,v_album,v_fields.visited_on)
    returning id into v_id;
  else
    update public.plans set title = btrim(v_fields.title), description = v_fields.description, category = btrim(v_fields.category),
      place_id = v_fields.place_id, budget = v_fields.budget, currency = v_fields.currency, target_on = v_fields.target_on,
      priority = v_fields.priority, status = v_fields.status, reference_url = v_fields.reference_url, notes = v_fields.notes,
      cover_memory_id = v_fields.cover_memory_id, album_id = v_album, visited_on = v_fields.visited_on, updated_at = clock_timestamp()
    where id = p_plan returning id into v_id;
  end if;
  delete from public.plan_memories where plan_id = v_id and memory_id <> all(p_memories);
  insert into public.plan_memories(space_id,plan_id,memory_id)
  select distinct p_space,v_id,id from unnest(p_memories) as ids(id) on conflict (plan_id,memory_id) do nothing;
  return v_id;
end;
$$;

create function public.accept_plan_draw(p_space uuid,p_draw uuid,p_plan uuid,p_temporary text,p_people uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare v_result text; v_people text[];
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No tienes permiso para guardar el resultado.' using errcode = '42501'; end if;
  select array_agg(m.display_name order by m.user_id) into v_people from public.constellation_members(p_space) m where m.user_id = any(p_people);
  if v_people is null or cardinality(v_people) <> cardinality(p_people) then
    raise exception 'Elige personas de la constelación.' using errcode = '22023';
  end if;
  if p_plan is null then
    v_result := btrim(p_temporary);
  else
    select title into v_result from public.plans where space_id = p_space and id = p_plan and status = 'pending' for share;
    if not found then raise exception 'Ese plan ya no está pendiente.' using errcode = '22023'; end if;
  end if;
  insert into public.plan_draws(id,space_id,plan_id,result,participants)
  values (p_draw,p_space,p_plan,v_result,v_people) on conflict (id) do nothing;
end;
$$;

revoke execute on function public.save_constellation_plan(uuid,uuid,jsonb,uuid[],boolean),public.accept_plan_draw(uuid,uuid,uuid,text,uuid[]) from public,anon,authenticated;
grant execute on function public.save_constellation_plan(uuid,uuid,jsonb,uuid[],boolean),public.accept_plan_draw(uuid,uuid,uuid,text,uuid[]) to authenticated;

commit;
