begin;

create function public.constellation_album_cards(p_space uuid, p_limit integer default null, p_favorites_only boolean default false)
returns table (id uuid,user_id uuid,space_id uuid,kind text,title text,description text,
  created_at timestamptz,is_favorite boolean,memory_count bigint,cover public.memories)
language sql stable security invoker set search_path = '' as $$
  select g.id, g.user_id, g.space_id, g.kind, g.title, g.description, g.created_at,
    g.favorite_id is not null, totals.amount, preview.memory
  from (
    select a.*, favorite.group_id as favorite_id
    from public.memory_groups a
    left join public.space_favorites favorite on favorite.space_id = a.space_id
      and favorite.group_id = a.id and favorite.user_id = auth.uid()
    where a.space_id = p_space and (not p_favorites_only or favorite.group_id is not null)
    order by a.created_at desc, a.id
    limit p_limit
  ) g
  cross join lateral (
    select count(*) amount from public.group_members member
    where member.space_id = g.space_id and member.group_id = g.id
  ) totals
  left join lateral (
    select m as memory from public.group_members member
    join public.memories m on m.space_id = member.space_id and m.id = member.memory_id
    where member.space_id = g.space_id and member.group_id = g.id
    order by m.captured_on desc, m.id limit 1
  ) preview on true
  order by g.created_at desc, g.id;
$$;

create function public.constellation_favorite_memories(p_space uuid)
returns setof public.memories
language sql stable security invoker set search_path = '' as $$
  select m.* from public.space_favorites f
  join public.memories m on m.space_id = f.space_id and m.id = f.memory_id
  where f.space_id = p_space and f.user_id = auth.uid();
$$;

create function public.constellation_memory_anniversaries(p_space uuid, p_on date)
returns setof public.memories
language sql stable security invoker set search_path = '' as $$
  select m.* from public.memories m
  where m.space_id = p_space and m.captured_on < p_on
    and extract(month from m.captured_on) = extract(month from p_on)
    and extract(day from m.captured_on) = extract(day from p_on)
  order by m.captured_on desc, m.id
  limit 2;
$$;

revoke all on function public.constellation_album_cards(uuid,integer,boolean),
  public.constellation_favorite_memories(uuid), public.constellation_memory_anniversaries(uuid,date) from public, anon;
grant execute on function public.constellation_album_cards(uuid,integer,boolean),
  public.constellation_favorite_memories(uuid), public.constellation_memory_anniversaries(uuid,date) to authenticated;

commit;
