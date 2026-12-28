-- Хранение и приватность, шаги 2–4 разбора Fable max (21.12.2026, по слову Астамура «Делай по плану»).
-- 1) «Удалить аккаунт» стирает и журналы ИИ (ai_shared), а не только app_sync и ключ.
-- 2) Ночная чистка: строки журналов без живого аккаунта и сроки хранения.
-- 3) История версий app_sync: прошлая версия документа не чаще раза в сутки, 30 дней, только для сервера.
-- Не трогает: вход, ключи, app_sync и его проверку ключа (guard_sync_key), weekly snapshot, food_inbox,
-- таблицу meal_haiku_turns_copy_20261218 (о них решает Астамур).
begin;

-- Все строки журналов одного uid: каждая таблица ai_shared со столбцом uid/user_id типа uuid.
-- Новая таблица журнала попадает сюда сама, если хранит uid в таком столбце.
create or replace function happy_private.purge_ai_rows(p_uid uuid)
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0; k integer;
begin
  if p_uid is null then return 0; end if;
  for r in
    select c.table_name, c.column_name from information_schema.columns c
    join information_schema.tables t on t.table_schema=c.table_schema and t.table_name=c.table_name and t.table_type='BASE TABLE'
    where c.table_schema='ai_shared' and c.column_name in ('uid','user_id') and c.data_type='uuid'
    order by c.table_name
  loop
    execute format('delete from ai_shared.%I where %I = $1', r.table_name, r.column_name) using p_uid;
    get diagnostics k = row_count; n := n + k;
  end loop;
  return n;
end $$;
revoke all on function happy_private.purge_ai_rows(uuid) from public, anon, authenticated, service_role;

create or replace function happy_private.delete_my_account(p_expected_uid uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  session_id uuid := nullif(auth.jwt()->>'session_id','')::uuid;
begin
  if owner_id is null or session_id is null or owner_id is distinct from p_expected_uid then
    raise exception using errcode='42501', message='Confirmed account does not match the session';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text,497299));
  -- A retry with the same signed token can confirm a committed deletion after
  -- the initial HTTP response is lost. It cannot act on a newly registered UID.
  perform 1 from auth.users u where u.id=owner_id for update;
  if found then
    perform 1 from auth.sessions s where s.id=session_id and s.user_id=owner_id
      and (s.not_after is null or s.not_after>clock_timestamp()) for share;
    if not found then
      raise exception using errcode='42501', message='Active session required';
    end if;
    -- AI logs (ai_shared) have no foreign key to auth.users: remove them explicitly.
    perform happy_private.purge_ai_rows(owner_id);
    -- Supabase keeps pending PKCE flows outside the user foreign-key cascade.
    delete from auth.flow_state f where f.user_id=owner_id;
    delete from auth.users u where u.id=owner_id;
  end if;
  -- FK cascades removed the owner's app_sync documents of every version,
  -- their history, wrapped data key, identities and sessions in this same transaction.
  return jsonb_build_object('deleted',true,'uid',owner_id);
end;
$$;
revoke all on function happy_private.delete_my_account(uuid) from public, anon, authenticated, service_role;
grant execute on function happy_private.delete_my_account(uuid) to authenticated;

-- История версий: до изменения или удаления документа сохраняем прошлую версию,
-- если за последние сутки этот документ ещё не сохранялся. Шифртекст как есть.
create table if not exists happy_private.app_sync_history(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  app text not null, kind text not null, v smallint not null,
  iv text not null, data text not null, at bigint not null,
  updated_at timestamptz, saved_at timestamptz not null default now()
);
create index if not exists app_sync_history_doc on happy_private.app_sync_history(user_id, app, kind, saved_at desc);
alter table happy_private.app_sync_history enable row level security;
revoke all on happy_private.app_sync_history from public, anon, authenticated;

create or replace function happy_private.keep_app_sync_version()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Account deletion cascades here after auth.users is gone: keep nothing.
  if tg_op='DELETE' and not exists(select 1 from auth.users u where u.id=old.user_id) then
    return old;
  end if;
  if tg_op='UPDATE' and old.data is not distinct from new.data and old.iv is not distinct from new.iv then
    return new;
  end if;
  if not exists(select 1 from happy_private.app_sync_history h
                where h.user_id=old.user_id and h.app=old.app and h.kind=old.kind
                  and h.saved_at > now() - interval '1 day') then
    insert into happy_private.app_sync_history(user_id,app,kind,v,iv,data,at,updated_at)
    values (old.user_id,old.app,old.kind,old.v,old.iv,old.data,old.at,old.updated_at);
  end if;
  return case when tg_op='DELETE' then old else new end;
end $$;
revoke all on function happy_private.keep_app_sync_version() from public, anon, authenticated, service_role;
drop trigger if exists happy_keep_version on public.app_sync;
create trigger happy_keep_version before update or delete on public.app_sync
  for each row execute function happy_private.keep_app_sync_version();

-- Ночная чистка: журналы без живого аккаунта и сроки хранения.
create or replace function happy_private.privacy_sweep()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r record; k integer; orphans integer := 0; aged integer := 0; hist integer;
begin
  for r in
    select c.table_name, c.column_name from information_schema.columns c
    join information_schema.tables t on t.table_schema=c.table_schema and t.table_name=c.table_name and t.table_type='BASE TABLE'
    where c.table_schema='ai_shared' and c.column_name in ('uid','user_id') and c.data_type='uuid'
  loop
    execute format('delete from ai_shared.%I x where x.%I is not null and not exists(select 1 from auth.users u where u.id=x.%I)',
                   r.table_name, r.column_name, r.column_name);
    get diagnostics k = row_count; orphans := orphans + k;
  end loop;
  delete from ai_shared.meal_web_questions where created_at < now() - interval '30 days'; get diagnostics k = row_count; aged := aged + k;
  delete from ai_shared.meal_haiku_turns where created_at < now() - interval '30 days'; get diagnostics k = row_count; aged := aged + k;
  delete from ai_shared.meal_bot_turns where created_at < now() - interval '30 days'; get diagnostics k = row_count; aged := aged + k;
  delete from ai_shared.meal_voice_user_usage where day < (now() - interval '13 months')::date; get diagnostics k = row_count; aged := aged + k;
  delete from happy_private.app_sync_history where saved_at < now() - interval '30 days'; get diagnostics hist = row_count;
  return jsonb_build_object('orphans',orphans,'aged',aged,'history',hist);
end $$;
revoke all on function happy_private.privacy_sweep() from public, anon, authenticated, service_role;

select cron.unschedule(jobid) from cron.job where jobname='happy-privacy-sweep';
select cron.schedule('happy-privacy-sweep','30 0 * * *','select happy_private.privacy_sweep()');
commit;
