begin;

create table public.whiteboards (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict default auth.uid(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  background text not null default 'paper' check (background in ('paper','white','grid','dots')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique(space_id,id)
);
create index whiteboards_space_date_idx on public.whiteboards(space_id,updated_at desc,id) where archived_at is null;

create table public.whiteboard_items (
  board_id uuid not null,
  space_id uuid not null,
  id uuid not null,
  created_by uuid not null references auth.users(id) on delete restrict,
  author_name text not null,
  version integer not null default 1 check (version > 0),
  rank integer not null check (rank between -1000000 and 1000000),
  body jsonb,
  memory_id uuid,
  primary key(board_id,id),
  foreign key(space_id,board_id) references public.whiteboards(space_id,id) on delete cascade,
  foreign key(space_id,memory_id) references public.memories(space_id,id) on delete set null (memory_id),
  check (body is null or (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 100000))
);
create index whiteboard_items_rank_idx on public.whiteboard_items(board_id,rank,id);
create index whiteboard_items_memory_idx on public.whiteboard_items(space_id,memory_id) where memory_id is not null;

create table public.whiteboard_changes (
  board_id uuid not null,
  space_id uuid not null,
  operation_id uuid not null,
  item_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  actor_name text not null,
  changed_at timestamptz not null default now(),
  primary key(board_id,operation_id),
  foreign key(space_id,board_id) references public.whiteboards(space_id,id) on delete cascade
);
create index whiteboard_changes_actors_idx on public.whiteboard_changes(board_id,actor_id,changed_at desc);

create function universo_private.read_whiteboard(p_space uuid,p_board uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select universo_private.space_role(p_space) is not null and exists (
    select 1 from public.whiteboards where id = p_board and space_id = p_space and archived_at is null
  );
$$;

alter table public.whiteboards enable row level security;
alter table public.whiteboard_items enable row level security;
alter table public.whiteboard_changes enable row level security;
revoke all on public.whiteboards,public.whiteboard_items,public.whiteboard_changes from public,anon,authenticated;
grant select on public.whiteboards,public.whiteboard_items,public.whiteboard_changes to authenticated;
create policy "Read boards in constellation" on public.whiteboards for select to authenticated using (archived_at is null and universo_private.space_role(space_id) is not null);
create policy "Read authorized board items" on public.whiteboard_items for select to authenticated using (universo_private.read_whiteboard(space_id,board_id));
create policy "Read authorized board history" on public.whiteboard_changes for select to authenticated using (universo_private.read_whiteboard(space_id,board_id));

create function public.save_whiteboard(p_space uuid,p_board uuid,p_title text,p_background text,p_copy uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_author uuid;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes guardar pizarras.' using errcode = '42501'; end if;
  if p_board is not null then
    select user_id into v_author from public.whiteboards where space_id = p_space and id = p_board and archived_at is null for update;
    if not found or not universo_private.can_manage_space_item(p_space,v_author) then raise exception 'No puedes administrar esta pizarra.' using errcode = '42501'; end if;
    update public.whiteboards set title = btrim(p_title),background = p_background,updated_at = clock_timestamp() where id = p_board;
    return p_board;
  end if;
  if p_copy is not null and not universo_private.read_whiteboard(p_space,p_copy) then
    raise exception 'No puedes duplicar esa pizarra.' using errcode = '42501';
  end if;
  insert into public.whiteboards (space_id,title,background) values(p_space,btrim(p_title),p_background) returning id into v_id;
  if p_copy is not null then
    insert into public.whiteboard_items(board_id,space_id,id,created_by,author_name,rank,body,memory_id)
      select v_id,p_space,gen_random_uuid(),created_by,author_name,rank,body,memory_id from public.whiteboard_items where board_id = p_copy and body is not null;
  end if;
  return v_id;
end;
$$;

create function public.archive_whiteboard(p_space uuid,p_board uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.whiteboards set archived_at = clock_timestamp() where space_id = p_space and id = p_board
    and archived_at is null and universo_private.can_manage_space_item(p_space,user_id);
  if not found then raise exception 'No puedes eliminar esta pizarra.' using errcode = '42501'; end if;
end;
$$;

create function public.whiteboard_collaborators(p_space uuid,p_board uuid)
returns table (actor_id uuid, actor_name text, changed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select distinct on (c.actor_id) c.actor_id,c.actor_name,c.changed_at from public.whiteboard_changes c
    where c.space_id = p_space and c.board_id = p_board and universo_private.read_whiteboard(p_space,p_board)
    order by c.actor_id,c.changed_at desc;
$$;

create function public.edit_whiteboard_item(p_space uuid,p_board uuid,p_item uuid,p_op uuid,p_version integer,p_rank integer,p_body jsonb)
returns setof public.whiteboard_items language plpgsql security definer set search_path = '' as $$
declare v_item public.whiteboard_items%rowtype; v_memory uuid; v_name text;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes dibujar en este espacio.' using errcode = '42501'; end if;
  perform 1 from public.whiteboards where space_id = p_space and id = p_board and archived_at is null for update;
  if not found then raise exception 'La pizarra ya no está disponible.' using errcode = '42501'; end if;
  if exists(select 1 from public.whiteboard_changes where board_id = p_board and operation_id = p_op and actor_id = auth.uid() and item_id = p_item) then
    return query select * from public.whiteboard_items where board_id = p_board and id = p_item;
    return;
  end if;
  if p_body is not null then
    if jsonb_typeof(p_body) <> 'object' or coalesce(p_body->>'kind','') not in ('stroke','rectangle','ellipse','line','text','image') then
      raise exception 'El elemento no es válido.' using errcode = '22023';
    end if;
    if p_body->>'kind' = 'image' then
      v_memory := (p_body->>'memoryId')::uuid;
      if not exists (select 1 from public.memories where id = v_memory and space_id = p_space and media_type = 'photo') then
        raise exception 'Elige una imagen de esta constelación.' using errcode = '22023';
      end if;
    end if;
  end if;
  v_name := universo_private.display_name(auth.uid());
  select * into v_item from public.whiteboard_items where board_id = p_board and id = p_item;
  if not found then
    if p_version is distinct from 0 or p_body is null then raise exception 'El elemento cambió.' using errcode = '40001'; end if;
    insert into public.whiteboard_items(board_id,space_id,id,created_by,author_name,rank,body,memory_id)
      values(p_board,p_space,p_item,auth.uid(),v_name,p_rank,p_body,v_memory) returning * into v_item;
  else
    if v_item.version is distinct from p_version then raise exception 'Otra persona cambió este elemento.' using errcode = '40001'; end if;
    update public.whiteboard_items set version = version+1,rank = p_rank,body = p_body,memory_id = v_memory
      where board_id = p_board and id = p_item returning * into v_item;
  end if;
  insert into public.whiteboard_changes(board_id,space_id,operation_id,item_id,actor_id,actor_name) values(p_board,p_space,p_op,p_item,auth.uid(),v_name);
  update public.whiteboards set updated_at = clock_timestamp() where id = p_board;
  return next v_item;
end;
$$;

revoke execute on function universo_private.read_whiteboard(uuid,uuid),public.save_whiteboard(uuid,uuid,text,text,uuid),public.archive_whiteboard(uuid,uuid),
  public.edit_whiteboard_item(uuid,uuid,uuid,uuid,integer,integer,jsonb),public.whiteboard_collaborators(uuid,uuid) from public,anon,authenticated;
grant execute on function universo_private.read_whiteboard(uuid,uuid),public.save_whiteboard(uuid,uuid,text,text,uuid),public.archive_whiteboard(uuid,uuid),
  public.edit_whiteboard_item(uuid,uuid,uuid,uuid,integer,integer,jsonb),public.whiteboard_collaborators(uuid,uuid) to authenticated;

do $$ begin
  if exists(select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.whiteboard_items,public.whiteboard_changes;
  end if;
end $$;

commit;
