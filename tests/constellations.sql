-- Run only in a local test database after migration 005. The fixtures are rolled back.
begin;
insert into auth.users(id,email,raw_user_meta_data) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','uno@example.test','{"display_name":"Ada"}'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','dos@example.test','{"display_name":"Berta"}'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','tres@example.test','{}'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','cuatro@example.test','{}'),
  ('ffffffff-ffff-4fff-8fff-ffffffffffff','cinco@example.test','{}'),
  ('99999999-9999-4999-8999-999999999999','seis@example.test','{}');

set local role authenticated;
select set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);

do $$
declare
  v_space uuid;
  v_cover text;
  v_media text;
  v_memory uuid := gen_random_uuid();
begin
  assert (select count(*) from public.list_my_spaces()) = 0;
  begin
    perform public.reserve_memory_upload(auth.uid(),gen_random_uuid(),'image/jpeg',10);
    raise exception 'Se permitió subir sin crear una constelación';
  exception when insufficient_privilege then null;
  end;
  v_space := public.save_constellation(null,'Constelación de prueba','Privada','stars');
  assert (select count(*) from public.list_my_spaces()) = 1;
  perform set_config('universo.test.space',v_space::text,true);
  perform set_config('universo.test.token2',public.create_space_invitation(v_space,'dos@example.test'),true);
  perform set_config('universo.test.token3',public.create_space_invitation(v_space,null),true);
  perform set_config('universo.test.token4',public.create_space_invitation(v_space,null),true);
  perform set_config('universo.test.token5',public.create_space_invitation(v_space,null),true);
  perform set_config('universo.test.token6',public.create_space_invitation(v_space,null),true);
  perform set_config('universo.test.revoked',public.create_space_invitation(v_space,null),true);
  perform public.revoke_space_invitation(v_space,id) from public.preview_space_invitation(current_setting('universo.test.revoked'));
  v_cover := v_space || '/' || gen_random_uuid() || '.jpg';
  insert into storage.objects(bucket_id,name,metadata) values ('constellation-covers',v_cover,'{"size":8,"mimetype":"image/jpeg"}');
  perform public.set_constellation_cover(v_space,v_cover);
  assert (select cover_path = v_cover from public.list_my_spaces() where id = v_space);
  assert (select count(*) from storage.objects where name = v_cover) = 1;

  v_media := public.reserve_memory_upload(v_space,v_memory,'image/jpeg',10);
  insert into storage.objects(bucket_id,name,metadata) values ('memories',v_media,'{"size":10,"mimetype":"image/jpeg"}');
  perform public.finish_memory_upload(v_space,v_memory,'Un recuerdo','','Cusco','2026-12-30',null);
  insert into public.space_favorites(space_id,memory_id) values (v_space,v_memory);
end;
$$;

reset role;
update public.space_invitations set created_at = now() - interval '2 years'
  where token_hash = sha256(convert_to(current_setting('universo.test.token2'),'UTF8'));
set local role authenticated;
select set_config('request.jwt.claim.sub','cccccccc-cccc-4ccc-8ccc-cccccccccccc',true);
do $$
begin
  assert (select count(*) from public.list_my_spaces()) = 0;
  assert (select count(*) from public.memories) = 0;
  assert (select count(*) from storage.objects where bucket_id in ('constellation-covers','memories')) = 0;
  assert (select count(*) from public.preview_space_invitation(current_setting('universo.test.token2'))) = 0;
  assert (select count(*) from public.preview_space_invitation(current_setting('universo.test.revoked'))) = 0;
end;
$$;

select set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
do $$
declare v_space uuid := current_setting('universo.test.space')::uuid;
  v_token text := current_setting('universo.test.token2');
  v_id uuid;
begin
  select id into v_id from public.preview_space_invitation(v_token);
  assert v_id is not null;
  assert public.answer_space_invitation(v_id,v_token,true) = v_space;
  assert (select count(*) from public.preview_space_invitation(v_token)) = 0;
  assert (select author_name = 'Ada' from public.memories where space_id = v_space);
  assert (select count(*) from public.space_favorites) = 0;
  assert (select count(*) from storage.objects where bucket_id = 'constellation-covers') = 1;
  assert (select count(*) from storage.objects where bucket_id = 'memories') = 1;
  insert into public.memory_groups(space_id,kind,title) values (v_space,'album','Creado por Berta');
  begin
    perform public.set_constellation_cover(v_space,null);
    raise exception 'Una cuenta invitada pudo modificar la portada';
  exception when insufficient_privilege then null;
  end;
end;
$$;

do $$
declare
  v_space uuid := current_setting('universo.test.space')::uuid;
  v_person record;
  v_token text;
  v_id uuid;
begin
  for v_person in select * from (values
    ('cccccccc-cccc-4ccc-8ccc-cccccccccccc',3),
    ('dddddddd-dddd-4ddd-8ddd-dddddddddddd',4),
    ('ffffffff-ffff-4fff-8fff-ffffffffffff',5)
  ) as person(user_id,number) loop
    perform set_config('request.jwt.claim.sub',v_person.user_id,true);
    v_token := current_setting('universo.test.token' || v_person.number);
    select id into v_id from public.preview_space_invitation(v_token);
    assert public.answer_space_invitation(v_id,v_token,true) = v_space;
  end loop;
  assert (select count(*) from public.constellation_members(v_space)) = 5;
  perform set_config('request.jwt.claim.sub','99999999-9999-4999-8999-999999999999',true);
  v_token := current_setting('universo.test.token6');
  select id into v_id from public.preview_space_invitation(v_token);
  begin
    perform public.answer_space_invitation(v_id,v_token,true);
    raise exception 'La sexta persona obtuvo acceso' using errcode = '22023';
  exception when raise_exception then null;
  end;
  assert (select count(*) from public.list_my_spaces()) = 0;
  perform set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
  perform public.change_constellation_member(v_space,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','revoke');
  assert (select count(*) from public.memory_groups where title = 'Creado por Berta') = 1;
  perform set_config('request.jwt.claim.sub','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',true);
  assert (select count(*) from public.memories where space_id = v_space) = 0;
  assert (select count(*) from storage.objects where bucket_id in ('constellation-covers','memories')) = 0;
  perform set_config('request.jwt.claim.sub','99999999-9999-4999-8999-999999999999',true);
  assert public.answer_space_invitation(v_id,v_token,true) = v_space;
  perform set_config('request.jwt.claim.sub','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
  perform public.archive_constellation(v_space);
  assert (select count(*) from public.list_my_spaces()) = 0;
  assert (select count(*) from storage.objects where bucket_id in ('constellation-covers','memories')) = 0;
end;
$$;

reset role;
rollback;
