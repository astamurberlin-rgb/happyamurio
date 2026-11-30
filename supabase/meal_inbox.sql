-- Meal сам забирает диктовки шортката «Еда» (решение Астамура 18–19.11.2026).
-- Применено к проекту Supabase «happyday» (geqziziycpclhnucnsyx) 19.11.2026 миграцией «meal_inbox_take».
-- В таблицу ai_shared.food_inbox добавлены поля meal_taken_at, meal_taken_by, meal_done_at: отметка Meal отдельно от status,
-- который ведёт записная книжка. Функции public.meal_inbox_take(p_device) и public.meal_inbox_done(p_device, p_ids)
-- отдают диктовки только аккаунту из ai_shared.inbox_meal_owner и только созданные после его поля since.
-- Строки входящих не удаляются и не меняются, кроме этих трёх полей. Полный текст миграции — в истории миграций проекта.

-- 30.11.2026 (решение Астамура «да» на правку очереди). НЕ ПРИМЕНЕНО — применить при выпуске, по слову «выпускай»,
-- вместе с meal-inbox.js этой правки (старый Meal новое поле просто не читает).
-- Диктовка, которую взяло одно устройство и не закрыло за три дня (телефон сменился, данные браузера стёрлись), отдаётся
-- следующему устройству с пометкой from_other. Это устройство её заново не разбирает: понятное из неё, скорее всего, уже записано
-- там, где её взяли, — оно только называет её одной строкой и закрывает. Пример: id 116–117 от 20.11.2026 держало старое устройство.
drop function if exists public.meal_inbox_take(text);
create function public.meal_inbox_take(p_device text)
 returns table(id bigint, created_at timestamp with time zone, raw_text text, from_other boolean)
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_since timestamptz;
  v_device text := left(btrim(coalesce(p_device, '')), 64);
begin
  select o.since into v_since from ai_shared.inbox_meal_owner o where o.user_id = auth.uid();
  if v_since is null or v_device = '' then
    return;
  end if;
  update ai_shared.food_inbox f
     set meal_taken_at = now(), meal_taken_by = v_device
   where f.meal_taken_at is null and f.created_at >= v_since;
  return query
    with moved as (
      update ai_shared.food_inbox f
         set meal_taken_at = now(), meal_taken_by = v_device
       where f.created_at >= v_since and f.meal_done_at is null
         and f.meal_taken_by is distinct from v_device and f.meal_taken_at < now() - interval '3 days'
      returning f.id
    )
    select f.id, f.created_at, f.raw_text, (f.id in (select m.id from moved m)) as from_other
      from ai_shared.food_inbox f
     where (f.meal_taken_by = v_device or f.id in (select m.id from moved m))
       and f.meal_done_at is null and f.created_at >= v_since
     order by f.id;
end;
$function$;
revoke all on function public.meal_inbox_take(text) from public, anon;
grant execute on function public.meal_inbox_take(text) to authenticated, service_role;
