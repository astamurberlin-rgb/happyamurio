"""Amurio (Haiku) в основном Meal под переключателем «Для разработчика» (meal-NN/amurio.js, решение Астамура 11.12.2026).
Настоящую модель из облака не позвать, поэтому функция meal-bot-model подменена: сценарий смотрит, кто отвечает и что уходит
на сервер. Проверяем: выключен — amurio.js не грузится и к функции не ходим; включён — грузится; понятное записывают правила
без Haiku; непонятное уходит к функции с пропуском входа Meal, строку разбора записывает бот; сервер не пустил — понятный
отказ; выключили снова — опять только правила. Только придуманный аккаунт."""
from common import *
import json as _json

out, errors, checks, calls = {}, [], [], []
FN = BACKEND + "/functions/v1/meal-bot-model"
state = {"status": 200}


def check(title, ok, detail=""):
    checks.append((title + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def fn(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
    body = _json.loads(request.post_data or "{}")
    calls.append({"auth": request.headers.get("authorization", ""), "copy": request.headers.get("x-copy-key"), "mode": body.get("mode"), "text": body.get("text")})
    h = {"access-control-allow-origin": "*", "content-type": "application/json"}
    if body.get("mode") == "spend":
        return route.fulfill(status=200, headers=h, body=_json.dumps({"today": 0.0013, "month": 0.0174, "phrases_month": 66}))
    if body.get("mode") in ("tts", "stt", "outcome"):
        return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True}))
    if state["status"] != 200:
        return route.fulfill(status=state["status"], headers=h, body=_json.dumps({"error": "forbidden"}))
    res = {"kind": "food", "commands": [{"op": "add", "product": "гречка варёная", "amount": 150, "unit": "г"}]}
    return route.fulfill(status=200, headers=h, body=_json.dumps({"result": res, "cost_usd": 0.0003, "ms_model": 900, "turn_id": 1}))


ITEMS = "()=>Object.keys(DB.days).reduce((o,d)=>o.concat((DB.days[d].items||[]).map(x=>({n:(FOODS[x.fid]||{}).n||'',g:x.g}))),[])"
LAST = "()=>{const a=D.msgs.filter(m=>m.who==='bot');const m=a[a.length-1];return m?(m.html||m.text||''):''}"


def say(page, text):
    page.evaluate("t=>{TA.value=t;sendText()}", text)
    wait_for(page, lambda: page.evaluate("()=>!D.busy&&!D.msgs.some(m=>m.kind==='typing')"), 15, 150)
    page.wait_for_timeout(300)


def dev_switch(page, on):
    page.evaluate("v=>{const s=document.getElementById('mealAmurioSwitch');if(s.checked!==v){s.checked=v;s.dispatchEvent(new Event('change'))}}", on)
    page.wait_for_timeout(800)


def fresh(page):
    """новая переписка: вопрос правил из прошлой фразы не ждёт ответа"""
    page.evaluate("()=>{const q=CH.meal.seq;CH.meal=newChat('meal');CH.meal.seq=q;D=CH.meal;renderChat()}")


with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=1, locale="ru-RU",
                        timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    ctx.route(FN, fn)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + MEAL + "index.html")
    check("вход", enter(page, "meal"))
    wait_for(page, lambda: page.evaluate("()=>typeof MealBot!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'"), 40, 300)
    page.evaluate("()=>{setChat('meal');go('chat')}")
    page.wait_for_timeout(600)

    # выключен
    check("переключатель есть и по умолчанию выключен", page.evaluate("()=>{const s=document.getElementById('mealAmurioSwitch');return !!s&&!s.checked}"))
    check("выключен: amurio.js не загружен", page.evaluate("()=>typeof HaikuChat==='undefined'&&!document.getElementById('amurioJs')"))
    say(page, "ел у бабушки что-то вкусное")
    check("выключен: к Haiku не ходим", not calls, calls)
    check("выключен: подписи Amurio нет", "Amurio" not in page.evaluate(LAST), page.evaluate(LAST)[:200])

    # включён
    dev_switch(page, True)
    wait_for(page, lambda: page.evaluate("()=>typeof HaikuChat!=='undefined'"), 10, 200)
    check("включён: amurio.js загружен, отметка на устройстве", page.evaluate("()=>typeof HaikuChat!=='undefined'&&localStorage.getItem('meal-amurio')==='1'"))
    page.wait_for_timeout(1800)
    spend = page.evaluate("()=>{const e=document.getElementById('amurioSpend');return e&&!e.hidden?e.textContent:''}")
    check("строка расхода в «Для разработчика»", spend == "Расход Amurio: сегодня $0,0013, за месяц $0,0174 (66 фраз).", spend)
    n0 = len(page.evaluate(ITEMS))
    say(page, "творог 200 г")
    check("понятное записывают правила, без Haiku", not [c for c in calls if not c["mode"]] and "без Haiku" in page.evaluate(LAST), page.evaluate(LAST)[:200])
    check("правила записали творог", len(page.evaluate(ITEMS)) == n0 + 1)
    fresh(page)
    say(page, "ел у бабушки что-то вкусное")
    parse = [c for c in calls if not c["mode"]]
    out["calls"] = calls
    check("непонятное уходит к Haiku", len(parse) == 1 and parse[0]["text"] == "ел у бабушки что-то вкусное", calls)
    check("пропуск — вход Meal, ключа копии нет", parse and parse[0]["auth"].startswith("Bearer ") and not parse[0]["copy"], parse)
    items = page.evaluate(ITEMS)
    out["items"] = items
    check("строку разбора записал бот: гречка 150 г", any("реч" in i["n"].lower() and abs(i["g"] - 150) < 1 for i in items), items)
    check("подпись Amurio · Haiku", "Amurio · Haiku" in page.evaluate(LAST), page.evaluate(LAST)[:200])

    # сервер не пустил
    state["status"] = 403
    fresh(page)
    say(page, "ещё что-то непонятное съел")
    check("нет доступа: понятный отказ", "только для аккаунта владельца" in page.evaluate(LAST), page.evaluate(LAST)[:200])

    # выключили снова
    state["status"] = 200
    k = len([c for c in calls if not c["mode"]])
    dev_switch(page, False)
    check("выключили: строки расхода нет", page.evaluate("()=>document.getElementById('amurioSpend').hidden"))
    say(page, "ел у бабушки что-то вкусное")
    check("выключили снова: к Haiku не ходим", len([c for c in calls if not c["mode"]]) == k, calls)

    # после перезагрузки включённый остаётся включённым
    dev_switch(page, True)
    page.reload()
    wait_for(page, lambda: page.evaluate("()=>typeof HaikuChat!=='undefined'"), 20, 300)
    check("после перезагрузки включён и загружен", page.evaluate("()=>document.getElementById('mealAmurioSwitch').checked&&typeof HaikuChat!=='undefined'"))
    check("ошибок на странице нет", not errors, errors)
    out["errors"] = errors
    b.close()

sys.exit(finish("meal_amurio", out, checks))
