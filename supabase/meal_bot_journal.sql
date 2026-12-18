-- Журнал разговоров с ботом Meal (18.12.2026, «да» Астамура): каждая фраза человека и ответ бота — кто ответил
-- (правила, Haiku, поиск), что бот показал и что записал в дневник, на какой вопрос бота человек отвечал.
-- Пишется только с переключателем «Журнал разговоров» в «Для разработчика» и после согласия (meal_journal_consent).
-- Аккаунт должен быть в списке функции meal-bot-model (сейчас только Астамур). Хранение 30 дней.
-- Текст открытый (не ключом дневника): журнал разбирает Claude из облака. Читает только сервер (service_role), RLS без политик.
-- Смотреть: select * from ai_shared.meal_bot_dialog where day = current_date order by id;
-- Копия перед правкой (AGENTS.md): ai_shared.meal_haiku_turns_copy_20261218.

create table if not exists ai_shared.meal_bot_turns(
  id bigserial primary key,
  created_at timestamptz not null default now(),
  uid uuid not null,
  local_time text,
  via text,            -- chat · voice · tap (кнопка бота)
  route text,          -- rules · haiku · web · other
  phrase text not null,
  prev_bot text,       -- что бот сказал перед фразой (вопрос, на который человек отвечал)
  reply text,          -- что бот показал (без разметки)
  written jsonb,       -- что появилось в дневнике после фразы: [{name,q,u,t,date}]
  haiku_turn_id bigint,
  app_version text
);
alter table ai_shared.meal_bot_turns enable row level security;
revoke all on ai_shared.meal_bot_turns from public, anon, authenticated;
create index if not exists meal_bot_turns_uid_time on ai_shared.meal_bot_turns(uid, created_at);

create table if not exists ai_shared.meal_journal_consent(
  uid uuid primary key,
  agreed_at timestamptz not null default now(),
  text_version text
);
alter table ai_shared.meal_journal_consent enable row level security;
revoke all on ai_shared.meal_journal_consent from public, anon, authenticated;

-- что Haiku получил целиком (фраза, записи дня, прошлая фраза, вопрос): раньше не хранилось
alter table ai_shared.meal_haiku_turns add column if not exists sent text;

create or replace function public.meal_haiku_log(p jsonb) returns bigint
language plpgsql security definer set search_path to '' as $function$
declare new_id bigint;
begin
  delete from ai_shared.meal_haiku_turns where created_at < now() - interval '30 days';
  insert into ai_shared.meal_haiku_turns(uid, via, phrase, local_time, pending, kind, commands, reply, guarded, cost_usd, ms, sent)
  values ((p->>'uid')::uuid, left(p->>'via',10), left(p->>'phrase',600), left(p->>'local_time',19), left(p->>'pending',300), left(p->>'kind',30),
          p->'commands', left(p->>'reply',600), coalesce((p->>'guarded')::int,0), coalesce((p->>'cost_usd')::numeric,0), (p->>'ms')::int,
          left(p->>'sent',6000))
  returning id into new_id;
  return new_id;
end $function$;
revoke execute on function public.meal_haiku_log(jsonb) from public, anon, authenticated;
grant execute on function public.meal_haiku_log(jsonb) to service_role;

-- согласие: есть ли, поставить
create or replace function public.meal_journal_consent(u uuid, agree boolean, ver text) returns boolean
language plpgsql security definer set search_path to '' as $function$
begin
  if agree then
    insert into ai_shared.meal_journal_consent(uid, text_version) values (u, left(ver, 40))
    on conflict (uid) do update set agreed_at = now(), text_version = excluded.text_version;
  end if;
  return exists(select 1 from ai_shared.meal_journal_consent where uid = u);
end $function$;
revoke execute on function public.meal_journal_consent(uuid, boolean, text) from public, anon, authenticated;
grant execute on function public.meal_journal_consent(uuid, boolean, text) to service_role;

-- одна строка журнала; без согласия не пишет
create or replace function public.meal_bot_log(p jsonb) returns bigint
language plpgsql security definer set search_path to '' as $function$
declare new_id bigint; u uuid := (p->>'uid')::uuid;
begin
  if not exists(select 1 from ai_shared.meal_journal_consent where uid = u) then return null; end if;
  delete from ai_shared.meal_bot_turns where created_at < now() - interval '30 days';
  insert into ai_shared.meal_bot_turns(uid, local_time, via, route, phrase, prev_bot, reply, written, haiku_turn_id, app_version)
  values (u, left(p->>'local_time',19), left(p->>'via',10), left(p->>'route',10), left(p->>'phrase',600), left(p->>'prev_bot',600),
          left(p->>'reply',2000), case when jsonb_typeof(p->'written') = 'array' then p->'written' else null end,
          nullif(p->>'haiku_turn_id','')::bigint, left(p->>'app_version',20))
  returning id into new_id;
  return new_id;
end $function$;
revoke execute on function public.meal_bot_log(jsonb) from public, anon, authenticated;
grant execute on function public.meal_bot_log(jsonb) to service_role;

-- для чтения: журнал вместе с разбором Haiku (что получил, что вернул, сколько стоило)
create or replace view ai_shared.meal_bot_dialog with (security_invoker = true) as
select t.id, (t.created_at at time zone 'Europe/Moscow')::date as day, t.local_time, t.uid, t.via, t.route,
  t.prev_bot, t.phrase, t.reply, t.written, t.app_version,
  h.kind as haiku_kind, h.commands as haiku_commands, h.reply as haiku_reply, h.guarded as haiku_guarded,
  h.sent as haiku_sent, h.cost_usd as haiku_usd
from ai_shared.meal_bot_turns t left join ai_shared.meal_haiku_turns h on h.id = t.haiku_turn_id;
revoke all on ai_shared.meal_bot_dialog from public, anon, authenticated;
