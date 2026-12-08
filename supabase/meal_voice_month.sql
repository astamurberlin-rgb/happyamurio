-- Голос копии Amurio: сколько ушло за текущий месяц (по Москве) — для месячного предела в функции meal-bot-model.
-- Только чтение журналов ai_shared.meal_stt_usage / meal_tts_usage; вызывает только сервер (service_role). 08.12.2026, Астамур: «чтобы не превысили».
create or replace function public.meal_stt_month() returns integer language sql security definer set search_path to '' as $$
  select coalesce(sum(seconds), 0)::int from ai_shared.meal_stt_usage
  where day >= date_trunc('month', (now() at time zone 'Europe/Moscow'))::date;
$$;
create or replace function public.meal_tts_month() returns integer language sql security definer set search_path to '' as $$
  select coalesce(sum(chars), 0)::int from ai_shared.meal_tts_usage
  where day >= date_trunc('month', (now() at time zone 'Europe/Moscow'))::date;
$$;
revoke all on function public.meal_stt_month() from public, anon, authenticated;
revoke all on function public.meal_tts_month() from public, anon, authenticated;
grant execute on function public.meal_stt_month() to service_role;
grant execute on function public.meal_tts_month() to service_role;
