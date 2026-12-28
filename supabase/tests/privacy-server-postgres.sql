-- Test for supabase/privacy_server.sql in an EMPTY disposable PostgreSQL database (never on the live project).
-- psql "$HAPPY_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/privacy-server-postgres.sql
-- Mocks the Supabase pieces (auth, cron, roles) and the live ai_shared/app_sync shapes of 21.12.2026.
\set ON_ERROR_STOP 1
do $$ begin
  if to_regnamespace('auth') is not null then raise exception 'Not an empty test database'; end if;
end $$;
do $$ begin
  if not exists(select from pg_roles where rolname='anon') then create role anon; end if;
  if not exists(select from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists(select from pg_roles where rolname='service_role') then create role service_role; end if;
end $$;
create schema auth; create schema ai_shared; create schema happy_private; create schema cron;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid primary key, user_id uuid references auth.users on delete cascade, not_after timestamptz);
create table auth.flow_state(id uuid primary key default gen_random_uuid(), user_id uuid);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select jsonb_build_object('session_id',nullif(current_setting('test.sid',true),'')) $$;
create table cron.job(jobid bigserial primary key, jobname text unique, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job(jobname,schedule,command) values(n,s,c) returning jobid $$;
create function cron.unschedule(id bigint) returns boolean language sql as $$ delete from cron.job where jobid=id returning true $$;
create table public.app_sync(user_id uuid not null references auth.users(id) on delete cascade, app text not null, kind text not null,
  v smallint not null default 1, iv text not null, data text not null, at bigint not null, updated_at timestamptz not null default now(),
  primary key(user_id,app,kind));
create table happy_private.account_keys(user_id uuid primary key references auth.users(id) on delete cascade, k text);
create table ai_shared.meal_web_questions(id bigserial, created_at timestamptz default now(), uid uuid, question text);
create table ai_shared.meal_haiku_turns(id bigserial, created_at timestamptz default now(), uid uuid, phrase text);
create table ai_shared.meal_haiku_turns_copy_20261218(id bigserial, created_at timestamptz default now(), uid uuid, phrase text);
create table ai_shared.meal_bot_turns(id bigserial, created_at timestamptz default now(), uid uuid, phrase text);
create table ai_shared.meal_voice_user_usage(day date, uid uuid, stt_seconds int);
create table ai_shared.meal_journal_consent(uid uuid primary key, agreed_at timestamptz);
create table ai_shared.inbox_meal_owner(user_id uuid primary key references auth.users(id) on delete cascade, since timestamptz);
create table ai_shared.food_inbox(id bigserial, created_at timestamptz default now(), raw_text text);
create view ai_shared.meal_bot_dialog as select uid, phrase from ai_shared.meal_bot_turns;
-- Original delete function (as live before the change) so the migration replaces it.
create function happy_private.delete_my_account(p_expected_uid uuid) returns jsonb language sql as $$ select '{}'::jsonb $$;

\ir ../privacy_server.sql
\ir ../privacy_server.sql

-- Fixture: Alice (deletes her account), Bob (stays), Ghost (already gone: orphan rows).
insert into auth.users values ('a0000000-0000-0000-0000-000000000001'),('b0000000-0000-0000-0000-000000000002');
insert into auth.sessions values ('5a000000-0000-0000-0000-000000000001','a0000000-0000-0000-0000-000000000001',null);
insert into happy_private.account_keys values ('a0000000-0000-0000-0000-000000000001','ka'),('b0000000-0000-0000-0000-000000000002','kb');
insert into ai_shared.inbox_meal_owner values ('a0000000-0000-0000-0000-000000000001',now());
insert into ai_shared.food_inbox(raw_text) values ('shortcut phrase');
do $$ declare u uuid; begin
  foreach u in array array['a0000000-0000-0000-0000-000000000001','b0000000-0000-0000-0000-000000000002','c0000000-0000-0000-0000-000000000003']::uuid[] loop
    insert into ai_shared.meal_web_questions(uid,question) values (u,'q');
    insert into ai_shared.meal_web_questions(uid,question,created_at) values (u,'old',now()-interval '31 days');
    insert into ai_shared.meal_haiku_turns(uid,phrase) values (u,'p');
    insert into ai_shared.meal_haiku_turns_copy_20261218(uid,phrase) values (u,'p');
    insert into ai_shared.meal_bot_turns(uid,phrase) values (u,'p');
    insert into ai_shared.meal_voice_user_usage values (current_date,u,5),((now()-interval '14 months')::date,u,5);
    insert into ai_shared.meal_journal_consent values (u,now());
  end loop;
end $$;
insert into public.app_sync(user_id,app,kind,iv,data,at) values
 ('a0000000-0000-0000-0000-000000000001','meal','days','iviviviviviviviv','A1',1),
 ('b0000000-0000-0000-0000-000000000002','meal','days','iviviviviviviviv','B1',1);

-- History: first change keeps the old version, second change the same day does not, unchanged write keeps nothing.
update public.app_sync set data='B2',at=2 where user_id='b0000000-0000-0000-0000-000000000002';
update public.app_sync set data='B3',at=3 where user_id='b0000000-0000-0000-0000-000000000002';
update public.app_sync set at=4 where user_id='b0000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select count(*) from happy_private.app_sync_history where user_id='b0000000-0000-0000-0000-000000000002')=1, 'one version per day';
  assert (select data from happy_private.app_sync_history where user_id='b0000000-0000-0000-0000-000000000002')='B1', 'kept the previous version';
end $$;
update happy_private.app_sync_history set saved_at=now()-interval '2 days';
update public.app_sync set data='B4',at=5 where user_id='b0000000-0000-0000-0000-000000000002';
update public.app_sync set data='A2',at=2 where user_id='a0000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from happy_private.app_sync_history where user_id='b0000000-0000-0000-0000-000000000002')=2, 'next day keeps another version';
  assert (select data from happy_private.app_sync_history where user_id='b0000000-0000-0000-0000-000000000002' order by saved_at desc limit 1)='B3', 'next day keeps B3';
end $$;
-- Clients cannot read history.
do $$ begin
  assert not has_table_privilege('authenticated','happy_private.app_sync_history','select'), 'history closed';
  assert not has_table_privilege('anon','happy_private.app_sync_history','select'), 'history closed to anon';
  assert not has_function_privilege('authenticated','happy_private.purge_ai_rows(uuid)','execute'), 'purge closed';
  assert not has_function_privilege('authenticated','happy_private.privacy_sweep()','execute'), 'sweep closed';
  assert has_function_privilege('authenticated','happy_private.delete_my_account(uuid)','execute'), 'delete open to signed-in';
end $$;

-- A stranger cannot delete Alice.
set test.uid='b0000000-0000-0000-0000-000000000002'; set test.sid='5a000000-0000-0000-0000-000000000001';
do $$ begin
  begin perform happy_private.delete_my_account('a0000000-0000-0000-0000-000000000001'); raise exception 'stranger deleted';
  exception when insufficient_privilege then null; end;
end $$;
-- Alice deletes her account.
set test.uid='a0000000-0000-0000-0000-000000000001';
select happy_private.delete_my_account('a0000000-0000-0000-0000-000000000001');
do $$ declare r record; n bigint; begin
  for r in select table_name t, column_name c from information_schema.columns where table_schema='ai_shared' and column_name in ('uid','user_id') and data_type='uuid'
           and table_name in (select table_name from information_schema.tables where table_schema='ai_shared' and table_type='BASE TABLE') loop
    execute format('select count(*) from ai_shared.%I where %I=%L', r.t, r.c, 'a0000000-0000-0000-0000-000000000001') into n;
    assert n=0, 'left in '||r.t;
  end loop;
  assert not exists(select 1 from public.app_sync where user_id='a0000000-0000-0000-0000-000000000001'), 'app_sync gone';
  assert not exists(select 1 from happy_private.app_sync_history where user_id='a0000000-0000-0000-0000-000000000001'), 'history gone';
  assert not exists(select 1 from happy_private.account_keys where user_id='a0000000-0000-0000-0000-000000000001'), 'key gone';
  assert (select count(*) from ai_shared.meal_web_questions where uid='b0000000-0000-0000-0000-000000000002')=2, 'Bob untouched';
  assert (select count(*) from ai_shared.food_inbox)=1, 'food_inbox untouched';
end $$;
-- Repeat of the same confirmation after the account is gone succeeds and changes nothing.
select happy_private.delete_my_account('a0000000-0000-0000-0000-000000000001');

-- Nightly sweep: Ghost orphans gone, old rows gone, Bob's fresh rows stay.
update happy_private.app_sync_history set saved_at=now()-interval '31 days';
select happy_private.privacy_sweep();
do $$ begin
  assert not exists(select 1 from ai_shared.meal_web_questions where uid='c0000000-0000-0000-0000-000000000003'), 'orphans removed';
  assert not exists(select 1 from ai_shared.meal_haiku_turns_copy_20261218 where uid='c0000000-0000-0000-0000-000000000003'), 'orphans removed in copy';
  assert (select count(*) from ai_shared.meal_web_questions where uid='b0000000-0000-0000-0000-000000000002')=1, 'Bob: old question removed, fresh stays';
  assert (select count(*) from ai_shared.meal_voice_user_usage where uid='b0000000-0000-0000-0000-000000000002')=1, 'voice: 13 months';
  assert (select count(*) from ai_shared.meal_haiku_turns where uid='b0000000-0000-0000-0000-000000000002')=1, 'Bob haiku stays';
  assert not exists(select 1 from happy_private.app_sync_history), 'history older than 30 days removed';
  assert (select data from public.app_sync where user_id='b0000000-0000-0000-0000-000000000002')='B4', 'live document untouched';
  assert (select count(*) from cron.job where jobname='happy-privacy-sweep')=1, 'one nightly job';
end $$;
\echo 'privacy-server: all checks passed'
