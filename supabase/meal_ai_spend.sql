-- Расходы Amurio по аккаунтам (11.12.2026, вопрос Астамура «будем знать, сколько тратится, когда друзья пользуются»).
-- Haiku и поиск уже пишутся с uid (meal_haiku_turns, meal_web_questions). Голос Google раньше считался только общей суммой
-- за день (meal_stt_usage, meal_tts_usage — по ним месячный предел), теперь ещё и по аккаунту: meal_voice_user_usage.
-- Сводка ai_shared.meal_ai_spend — день × аккаунт, в долларах. Голос — по прейскуранту Google (10.2026: распознавание V1
-- $0,024/мин, Chirp 3 HD $30 за 1 млн знаков); бесплатная часть (60 мин и 1 млн знаков в месяц) общая на ключ, поэтому
-- «реально оплачено» за месяц — в meal_ai_spend_month (всего, сверх бесплатного). Читает только сервер (service_role).
-- Смотреть: select * from ai_shared.meal_ai_spend order by day desc;  и  select * from ai_shared.meal_ai_spend_month;
create table if not exists ai_shared.meal_voice_user_usage(
  day date not null, uid uuid not null,
  stt_seconds integer not null default 0, stt_requests integer not null default 0,
  tts_chars integer not null default 0, tts_requests integer not null default 0,
  primary key(day, uid));
alter table ai_shared.meal_voice_user_usage enable row level security;
revoke all on ai_shared.meal_voice_user_usage from public, anon, authenticated;

create or replace function public.meal_voice_user_add(u uuid, sec integer, chars integer) returns void
language sql security definer set search_path to '' as $$
  insert into ai_shared.meal_voice_user_usage(day, uid, stt_seconds, stt_requests, tts_chars, tts_requests)
  values ((now() at time zone 'Europe/Moscow')::date, u, greatest(sec,0), case when sec>0 then 1 else 0 end, greatest(chars,0), case when chars>0 then 1 else 0 end)
  on conflict (day, uid) do update set
    stt_seconds = ai_shared.meal_voice_user_usage.stt_seconds + excluded.stt_seconds,
    stt_requests = ai_shared.meal_voice_user_usage.stt_requests + excluded.stt_requests,
    tts_chars = ai_shared.meal_voice_user_usage.tts_chars + excluded.tts_chars,
    tts_requests = ai_shared.meal_voice_user_usage.tts_requests + excluded.tts_requests;
$$;
revoke execute on function public.meal_voice_user_add(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.meal_voice_user_add(uuid, integer, integer) to service_role;

create or replace view ai_shared.meal_ai_spend with (security_invoker = true) as
with h as (select (created_at at time zone 'Europe/Moscow')::date as day, uid, count(*) n, sum(cost_usd) usd from ai_shared.meal_haiku_turns group by 1, 2),
     w as (select (created_at at time zone 'Europe/Moscow')::date as day, uid, count(*) n, sum(cost_usd) usd from ai_shared.meal_web_questions group by 1, 2),
     v as (select day, uid, stt_seconds, tts_chars from ai_shared.meal_voice_user_usage),
     k as (select day, uid from h union select day, uid from w union select day, uid from v)
select k.day, k.uid, u.email,
  coalesce(h.n, 0) haiku_phrases, round(coalesce(h.usd, 0), 5) haiku_usd,
  coalesce(w.n, 0) web_questions, round(coalesce(w.usd, 0), 5) web_usd,
  coalesce(v.stt_seconds, 0) stt_seconds, coalesce(v.tts_chars, 0) tts_chars,
  round(coalesce(v.stt_seconds, 0) * 0.024 / 60 + coalesce(v.tts_chars, 0) * 30.0 / 1000000, 5) voice_list_usd,
  round(coalesce(h.usd, 0) + coalesce(w.usd, 0) + coalesce(v.stt_seconds, 0) * 0.024 / 60 + coalesce(v.tts_chars, 0) * 30.0 / 1000000, 5) total_list_usd
from k left join h using (day, uid) left join w using (day, uid) left join v using (day, uid)
left join auth.users u on u.id = k.uid;
revoke all on ai_shared.meal_ai_spend from public, anon, authenticated;

create or replace view ai_shared.meal_ai_spend_month with (security_invoker = true) as
with s as (select date_trunc('month', day)::date as month, sum(haiku_usd) haiku_usd, sum(web_usd) web_usd from ai_shared.meal_ai_spend group by 1),
     st as (select date_trunc('month', day)::date as month, sum(seconds) sec from ai_shared.meal_stt_usage group by 1),
     tt as (select date_trunc('month', day)::date as month, sum(chars) chars from ai_shared.meal_tts_usage group by 1),
     m as (select month from s union select month from st union select month from tt)
select m.month, round(coalesce(s.haiku_usd, 0), 4) haiku_usd, round(coalesce(s.web_usd, 0), 4) web_usd,
  coalesce(st.sec, 0) stt_seconds, coalesce(tt.chars, 0) tts_chars,
  round(greatest(coalesce(st.sec, 0) - 3600, 0) * 0.024 / 60 + greatest(coalesce(tt.chars, 0) - 1000000, 0) * 30.0 / 1000000, 4) voice_paid_usd,
  round(coalesce(s.haiku_usd, 0) + coalesce(s.web_usd, 0) + greatest(coalesce(st.sec, 0) - 3600, 0) * 0.024 / 60 + greatest(coalesce(tt.chars, 0) - 1000000, 0) * 30.0 / 1000000, 4) total_paid_usd
from m left join s using (month) left join st using (month) left join tt using (month);
revoke all on ai_shared.meal_ai_spend_month from public, anon, authenticated;

-- своё: сегодня и за месяц (по прейскуранту), для строки в «Для разработчика» (функция, mode "spend")
create or replace function public.meal_ai_spend_me(u uuid) returns jsonb
language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'today', coalesce(sum(total_list_usd) filter (where day = (now() at time zone 'Europe/Moscow')::date), 0),
    'month', coalesce(sum(total_list_usd), 0),
    'phrases_month', coalesce(sum(haiku_phrases), 0))
  from ai_shared.meal_ai_spend
  where uid = u and day >= date_trunc('month', now() at time zone 'Europe/Moscow')::date;
$$;
revoke execute on function public.meal_ai_spend_me(uuid) from public, anon, authenticated;
grant execute on function public.meal_ai_spend_me(uuid) to service_role;
