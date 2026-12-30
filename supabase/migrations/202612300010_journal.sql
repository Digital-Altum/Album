begin;

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces(id) on delete restrict,
  user_id uuid not null references auth.users(id) on delete restrict default auth.uid(),
  author_name text not null,
  entry_on date not null,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  story text not null check (char_length(btrim(story)) between 1 and 10000),
  mood text check (mood in ('happy','calm','grateful','nostalgic','difficult')),
  board_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(space_id,id),
  foreign key(space_id,board_id) references public.whiteboards(space_id,id) on delete set null (board_id)
);
create index journal_entries_space_date_idx on public.journal_entries(space_id,entry_on desc,id);
create index journal_entries_board_idx on public.journal_entries(space_id,board_id) where board_id is not null;

create table public.journal_memories (
  space_id uuid not null,
  entry_id uuid not null,
  memory_id uuid not null,
  primary key(entry_id,memory_id),
  foreign key(space_id,entry_id) references public.journal_entries(space_id,id) on delete cascade,
  foreign key(space_id,memory_id) references public.memories(space_id,id) on delete cascade
);
create index journal_memories_memory_idx on public.journal_memories(space_id,memory_id);

create table public.journal_comments (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  entry_id uuid not null,
  user_id uuid not null references auth.users(id) on delete restrict default auth.uid(),
  author_name text not null,
  body text not null check (char_length(btrim(body)) between 1 and 1500),
  created_at timestamptz not null default now(),
  foreign key(space_id,entry_id) references public.journal_entries(space_id,id) on delete cascade
);
create index journal_comments_entry_idx on public.journal_comments(space_id,entry_id,created_at,id);

alter table public.journal_entries enable row level security;
alter table public.journal_memories enable row level security;
alter table public.journal_comments enable row level security;
revoke all on public.journal_entries,public.journal_memories,public.journal_comments from public,anon,authenticated;
grant select,delete on public.journal_entries,public.journal_comments to authenticated;
grant select on public.journal_memories to authenticated;
create policy "Read entries in constellation" on public.journal_entries for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Delete authorized entries" on public.journal_entries for delete to authenticated using (universo_private.can_manage_space_item(space_id,user_id));
create policy "Read journal memories in constellation" on public.journal_memories for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Read comments in constellation" on public.journal_comments for select to authenticated using (universo_private.space_role(space_id) is not null);
create policy "Delete authorized comments" on public.journal_comments for delete to authenticated using (universo_private.can_manage_space_item(space_id,user_id));

create function public.save_journal_entry(p_space uuid,p_entry uuid,p_title text,p_story text,p_on date,p_mood text,p_board uuid,p_memories uuid[])
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes escribir en este diario.' using errcode = '42501'; end if;
  if cardinality(p_memories) > 30 then raise exception 'Vincula hasta 30 recuerdos.' using errcode = '22023'; end if;
  if p_board is not null and not universo_private.read_whiteboard(p_space,p_board) then raise exception 'La pizarra no pertenece a esta constelación.' using errcode = '42501'; end if;
  if p_entry is null then
    insert into public.journal_entries(space_id,author_name,title,story,entry_on,mood,board_id)
      values(p_space,universo_private.display_name(auth.uid()),btrim(p_title),btrim(p_story),p_on,p_mood,p_board) returning id into v_id;
  else
    update public.journal_entries set title = btrim(p_title),story = btrim(p_story),entry_on = p_on,mood = p_mood,board_id = p_board,updated_at = clock_timestamp()
      where space_id = p_space and id = p_entry and universo_private.can_manage_space_item(space_id,user_id) returning id into v_id;
    if not found then raise exception 'No puedes editar esta entrada.' using errcode = '42501'; end if;
  end if;
  delete from public.journal_memories where entry_id = v_id and not (memory_id = any(coalesce(p_memories,'{}'::uuid[])));
  insert into public.journal_memories(space_id,entry_id,memory_id)
    select distinct p_space,v_id,id from unnest(p_memories) as ids(id) on conflict(entry_id,memory_id) do nothing;
  return v_id;
end;
$$;

create function public.add_journal_comment(p_space uuid,p_entry uuid,p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not universo_private.can_edit_space(p_space) then raise exception 'No puedes comentar en este diario.' using errcode = '42501'; end if;
  insert into public.journal_comments(space_id,entry_id,author_name,body)
    values (p_space,p_entry,universo_private.display_name(auth.uid()),btrim(p_body)) returning id into v_id;
  return v_id;
end;
$$;

revoke execute on function public.save_journal_entry(uuid,uuid,text,text,date,text,uuid,uuid[]),public.add_journal_comment(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.save_journal_entry(uuid,uuid,text,text,date,text,uuid,uuid[]),public.add_journal_comment(uuid,uuid,text) to authenticated;

commit;
