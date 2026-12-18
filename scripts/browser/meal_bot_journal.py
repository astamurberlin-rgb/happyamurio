"""Журнал разговоров с ботом Meal (meal-NN/bot-journal.js, решение Астамура 18.12.2026). Функция meal-bot-model подменена:
сценарий смотрит, что уходит на сервер. Проверяем: выключен — журнал на сервер не ходит; включение спрашивает согласие,
«Не сейчас» оставляет выключенным; после согласия каждая фраза уходит одной строкой — кто ответил (правила или Haiku),
ответ бота, на какой вопрос человек отвечал и что появилось в дневнике; строка Haiku связана с его разбором; сервер не пустил
аккаунт — журнал не включается; после перезагрузки старые фразы второй раз не уходят. Только придуманный аккаунт."""
from common import *
import json as _json

out, errors, checks, calls = {}, [], [], []
FN = BACKEND + "/functions/v1/meal-bot-model"
state = {"status": 200, "consent": False}


def check(title, ok, detail=""):
    checks.append((title + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def fn(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
    body = _json.loads(request.post_data or "{}")
    calls.append(body)
    h = {"access-control-allow-origin": "*", "content-type": "application/json"}
    if body.get("mode") == "journal":
        if state["status"] != 200:
            return route.fulfill(status=state["status"], headers=h, body=_json.dumps({"error": "unauthorized"}))
        if body.get("text") == "consent":
            state["consent"] = True
        if body.get("text") in ("status", "consent"):
            return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True, "consent": state["consent"]}))
        return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True, "id": len(calls)}))
    if body.get("mode") == "spend":
        return route.fulfill(status=200, headers=h, body=_json.dumps({"today": 0, "month": 0, "phrases_month": 0}))
    if body.get("mode") in ("tts", "stt", "outcome"):
        return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True}))
    res = {"kind": "food", "commands": [{"op": "add", "product": "гречка варёная", "amount": 150, "unit": "г"}]}
    return route.fulfill(status=200, headers=h, body=_json.dumps({"result": res, "cost_usd": 0.0003, "ms_model": 900, "turn_id": 7}))


def logs():
    return [c["entry"] for c in calls if c.get("mode") == "journal" and c.get("text") == "log"]


def say(page, text):
    page.evaluate("t=>{TA.value=t;sendText()}", text)
    wait_for(page, lambda: page.evaluate("()=>!D.busy&&!D.msgs.some(m=>m.kind==='typing')"), 15, 150)
    page.wait_for_timeout(2200)   # журнал смотрит чат раз в 1,5 с


def switch(page, sid, on):
    page.evaluate("([id,v])=>{const s=document.getElementById(id);if(s.checked!==v){s.checked=v;s.dispatchEvent(new Event('change'))}}", [sid, on])
    page.wait_for_timeout(800)


def fresh(page):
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

    check("переключатель есть и выключен", page.evaluate("()=>{const s=document.getElementById('mealJournalSwitch');return !!s&&!s.checked}"))
    say(page, "творог 200 г")
    check("выключен: на сервер не ходим", not calls, calls)

    # согласие: «Не сейчас»
    switch(page, "mealJournalSwitch", True)
    check("спрашивает согласие", page.evaluate("()=>!!document.getElementById('journalConsent')"))
    page.screenshot(path=os.path.join(OUT, "meal_bot_journal_consent.png"))
    page.click("#journalConsent .happy-button:not(.primary)")
    page.wait_for_timeout(300)
    check("«Не сейчас» — выключен, согласия нет", page.evaluate("()=>!document.getElementById('mealJournalSwitch').checked&&localStorage.getItem('meal-journal')!=='1'") and not state["consent"])

    # согласие: «Согласиться»
    switch(page, "mealJournalSwitch", True)
    page.click("#journalConsent .happy-button.primary")
    page.wait_for_timeout(800)
    check("«Согласиться» — включён, согласие на сервере", page.evaluate("()=>document.getElementById('mealJournalSwitch').checked&&localStorage.getItem('meal-journal')==='1'") and state["consent"])
    check("старые фразы не уходят", not logs(), logs())

    # правила
    fresh(page)
    say(page, "сырники 2 штуки")
    say(page, "банан")
    L = logs()
    out["rules"] = L
    check("две фразы — две строки", len(L) == 2, L)
    if len(L) == 2:
        check("кто ответил: правила", all(e["route"] == "rules" for e in L), L)
        check("фраза и ответ бота", L[0]["phrase"] == "сырники 2 штуки" and L[0]["reply"], L[0])
        check("вопрос перед фразой — ответ на прошлую фразу", L[1]["prev_bot"] and L[1]["prev_bot"][:30] == L[0]["reply"][:30], L)
        w = (L[0].get("written") or []) + (L[1].get("written") or [])
        check("что записалось в дневник", any(x["op"] == "add" for x in w), w)

    # Haiku
    switch(page, "mealAmurioSwitch", True)
    wait_for(page, lambda: page.evaluate("()=>typeof HaikuChat!=='undefined'"), 10, 200)
    fresh(page)
    say(page, "ел у бабушки что-то вкусное")
    L = logs()[2:]
    out["haiku"] = L
    check("фраза Haiku — одна строка", len(L) == 1, L)
    if L:
        check("кто ответил: Haiku, связано с разбором", L[0]["route"] == "haiku" and L[0]["haiku_turn_id"] == 7, L[0])
        check("Haiku записал гречку", any(x["op"] == "add" and "реч" in x["name"].lower() for x in (L[0].get("written") or [])), L[0])
    switch(page, "mealAmurioSwitch", False)

    # после перезагрузки
    n = len(logs())
    page.reload()
    wait_for(page, lambda: page.evaluate("()=>typeof MealBot!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'"), 40, 300)
    page.evaluate("()=>{setChat('meal');go('chat')}")
    page.wait_for_timeout(3500)
    check("после перезагрузки включён, старое не уходит снова", page.evaluate("()=>document.getElementById('mealJournalSwitch').checked") and len(logs()) == n, logs()[n:])

    # выключили
    switch(page, "mealJournalSwitch", False)
    say(page, "яблоко")
    check("выключили: строк больше нет", len(logs()) == n, logs()[n:])

    # аккаунт не в списке сервера
    state["status"] = 401
    page.evaluate("()=>localStorage.removeItem('meal-journal')")
    switch(page, "mealJournalSwitch", True)
    check("сервер не пустил — не включается", page.evaluate("()=>!document.getElementById('mealJournalSwitch').checked&&!document.getElementById('journalConsent')"))

    check("ошибок на странице нет", not errors, errors)
    out["errors"] = errors
    b.close()

sys.exit(finish("meal_bot_journal", out, checks))
