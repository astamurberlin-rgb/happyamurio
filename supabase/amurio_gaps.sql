-- Журнал пробелов Amurio (23.12.2026): вопросы, на которые не ответили ни правила, ни база знаний, и каждый выход в поиск.
-- По нему решаем, что сделать: дополнить базу, поправить скилл, поправить интерфейс или ничего не менять.
-- Аккаунта, точного времени и слов человека здесь нет: Haiku пересказывает вопрос без личных подробностей (know.ts). Срока хранения поэтому нет;
-- если личное всё же попало — строку удалить.
-- Пишет функция meal-bot-model: mode "know" (всё, кроме карточки и ответа правил) и mode "web" (что нашёл поиск). Читает только сервер
-- (service_role), RLS без политик.
-- Смотреть: select id, day, way, question, why, found, sources from ai_shared.amurio_gaps where decision is null order by id;
-- Решение:  update ai_shared.amurio_gaps set decision = 'дополнить базу', decided_on = current_date, note = 'что именно' where id = 0;

create table if not exists ai_shared.amurio_gaps(
  id bigserial primary key,
  day date not null default (now() at time zone 'Europe/Moscow')::date,
  app text not null,       -- meal · day · sport
  base text,               -- версия базы знаний на телефоне
  question text not null,
  why text not null,       -- почему не ответила база
  way text not null check (way in ('fact', 'doctor', 'search', 'off')),
  found text,              -- справка Haiku или что нашёл поиск
  sources jsonb not null default '[]',
  decision text check (decision in ('дополнить базу', 'поправить скилл', 'поправить интерфейс', 'ничего не менять')),
  decided_on date,
  note text
);
alter table ai_shared.amurio_gaps enable row level security;
revoke all on ai_shared.amurio_gaps from public, anon, authenticated;

create or replace function public.amurio_gap_add(p jsonb) returns bigint
language sql security definer set search_path to '' as $function$
  insert into ai_shared.amurio_gaps(app, base, question, why, way, found)
  values (left(p->>'app', 10), left(p->>'base', 40), left(p->>'question', 200), left(p->>'why', 300), p->>'way', nullif(left(p->>'found', 1200), ''))
  returning id;
$function$;
revoke execute on function public.amurio_gap_add(jsonb) from public, anon, authenticated;
grant execute on function public.amurio_gap_add(jsonb) to service_role;

-- поиск дописывает найденное в свою строку: один раз и только в свежую
create or replace function public.amurio_gap_found(p jsonb) returns boolean
language sql security definer set search_path to '' as $function$
  with w as (
    update ai_shared.amurio_gaps
    set found = nullif(left(p->>'found', 1200), ''), sources = coalesce(p->'sources', '[]')
    where id = (p->>'id')::bigint and way = 'search' and found is null and day >= (now() at time zone 'Europe/Moscow')::date - 1
    returning 1)
  select exists(select 1 from w);
$function$;
revoke execute on function public.amurio_gap_found(jsonb) from public, anon, authenticated;
grant execute on function public.amurio_gap_found(jsonb) to service_role;
