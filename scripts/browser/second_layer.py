"""Второй слой Day и Sport (Астамур, «Только непонятые», 28.12.2026): фразу, которую правила не поняли, читает Haiku.

Настоящую модель из облака не позвать, функция meal-bot-model подменена. Проверяем: выключен — к функции не ходим; понятое, помощь и
ответ на вопрос бота к ней не уходят; помощь, карточка, ясная фраза и «ничего» показаны верно; без связи, без доступа и если человек пишет
дальше — на месте прежний ответ; помощь показана, даже если человек уже пишет дальше. Записи придуманные."""
from common import *
from keyboard_host import *
import json as _json
import time

out, errors, checks, calls = {}, [], [], []
FN = BACKEND + "/functions/v1/meal-bot-model"
state = {"status": 200, "result": None, "wait": 0}


def check(title, ok, detail=""):
    checks.append((title + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def fn(route, request):
    head = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=head)
    calls.append(_json.loads(request.post_data))
    if state["wait"]:
        time.sleep(state["wait"])
    if state["status"] == 0:
        return route.abort()
    r = {"help": "", "card": 0, "say": "", "ask": "", **(state["result"] or {})}
    if isinstance(r["card"], str):
        r["card"] = calls[-1]["titles"].index(r["card"]) + 1
    route.fulfill(status=state["status"], headers={**head, "content-type": "application/json"}, body=_json.dumps({"ok": True, "result": r}))


APPS = {
    "day": dict(store=DAY_STORE, field="#day-chat textarea", send="#day-chat [type=submit]", msgs="#day-chat .dc-thread>*", mine="dc-mine", plain="Записать это в дневник?",
                fuzzy="ну короче там эта штука с балконом опять и всё такое", say="сколько кофе было сегодня?", heard="кофе", clear="выпил кофе"),
    "sport": dict(store=SPORT_STORE, field=".sc-compose textarea", send=".sc-compose [type=submit]", msgs="#sport-chat .sc-thread>*", mine="sc-mine", plain="Я записываю подходы в тренировку.",
                  fuzzy="ну короче там эта штука с балконом опять и всё такое", say="сколько подходов сегодня", heard="подход", clear="присед 60 на 10"),
}

with sync_playwright() as p:
    b = launch(p)
    for app, a in APPS.items():
        ctx = touch_phone(b)
        page = ctx.new_page()
        page.set_default_timeout(5000)
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        page.route(FN, fn)
        page.goto(BASE + a["store"] + "index.html")
        check(app + ": вход", enter(page, app))
        if app == "day":
            page.wait_for_function("()=>window.DayScaleChat&&document.readyState==='complete'")
            page.evaluate("()=>{DayScaleChat.from({date:todayISO(),key:'am'});go('day-chat')}")
        else:
            page.evaluate("()=>SportBotChat.open()")
        page.wait_for_timeout(400)

        def send(text, wait=700):
            calls.clear()
            page.fill(a["field"], text)
            page.click(a["send"])
            page.wait_for_timeout(wait)

        def after():
            """Что видно под последней фразой человека."""
            return page.evaluate("""([all,mine])=>{const n=[...document.querySelectorAll(all)],i=n.findLastIndex(x=>x.classList.contains(mine));
              return n.slice(i+1).filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim()).filter(Boolean)}""", [a["msgs"], a["mine"]])

        def set_(status=200, wait=0, **result):
            state.update(status=status, wait=wait, result=result)

        check(app + ": включён без настройки", page.evaluate("app=>HappySecond.on(app)", app))
        page.evaluate("app=>HappySecond.set(app,false)", app)
        set_(help="now")
        send(a["fuzzy"])
        check(app + ": выключен — к функции не ходим, ответ прежний", not calls and a["plain"] in " ".join(after()), (len(calls), after()))
        page.evaluate("app=>HappySecond.set(app,true)", app)
        send(a["clear"])
        check(app + ": понятое телефон не покидает", not calls, calls[:1])
        send("мне давит в груди и отнялась рука")
        check(app + ": беду, которую узнал словарь, не отправляем", not calls and "112" in " ".join(after()), after())

        set_()
        send(a["fuzzy"])
        got = after()
        check(app + ": ничего не подошло — прежний ответ", len(calls) == 1 and a["plain"] in " ".join(got) and "Разбираюсь" not in " ".join(got), got)
        body = calls[0] if calls else {}
        check(app + ": уходят фраза и названия, записей нет", set(body) <= {"mode", "app", "text", "now", "v", "names", "titles", "cards", "found"} and body.get("app") == app and len(body.get("titles", [])) > 700 and len(body.get("cards", [])) == 5, list(body))

        set_(help="doctor")
        send(a["fuzzy"])
        got = after()
        check(app + ": помощь вместо прежнего ответа", "врач" in " ".join(got) and a["plain"] not in " ".join(got), got)

        set_(card="Как недосып влияет на настроение?")
        send(a["fuzzy"])
        got = after()
        check(app + ": карточка базы с источником", "Источник" in " ".join(got) and a["plain"] not in " ".join(got), got)
        page.screenshot(path=f"{OUT}/second-{app}-card.png")

        set_(say=a["say"])
        send(a["fuzzy"])
        got = after()
        check(app + ": ясная фраза — ответил бот", got and got[0].startswith("Понял так: «" + a["say"]) and len(got) > 1 and a["heard"] in got[1].lower() and a["plain"] not in " ".join(got), got)
        page.screenshot(path=f"{OUT}/second-{app}-say.png")

        set_(say="кракозябра бормотуха")
        send(a["fuzzy"])
        got = after()
        check(app + ": бот не понял и ясную — прежний ответ один раз", " ".join(got).count(a["plain"]) == 1 and "Понял так" not in " ".join(got), got)
        if app == "day":
            page.locator("#day-chat .dc-options button:visible", has_text="Да").last.click()
            page.wait_for_timeout(400)
            check("day: кнопка «Да» прежнего ответа жива", "дневник" in " ".join(after()).lower(), after())

        for status in (0, 500, 401):
            set_(status=status, help="now")
            send(a["fuzzy"])
            check(f"{app}: сбой {status} — прежний ответ", a["plain"] in " ".join(after()), after())

        set_(help="now")
        send(a["fuzzy"])
        check(app + ": после отказа сервера больше не посылаем", not calls and a["plain"] in " ".join(after()), (len(calls), after()))
        page.evaluate("app=>HappySecond.set(app,true)", app)

        page.evaluate("()=>{const f=window.fetch;window.__hold=null;window.fetch=(u,o)=>String(u).includes('meal-bot-model')?new Promise(r=>window.__hold=()=>r(f(u,o))):f(u,o)}")
        set_(help="life")
        send(a["fuzzy"], 400)
        check(app + ": пока читает — «Разбираюсь…» вместо прежнего ответа", after() == ["Разбираюсь…"], after())
        page.screenshot(path=f"{OUT}/second-{app}-wait.png")
        late = page.evaluate_handle("()=>window.__hold")
        send(a["clear"], 400)
        text = page.evaluate("s=>[...document.querySelectorAll(s)].filter(x=>x.offsetParent!==null).map(x=>x.innerText).join('\\n')", a["msgs"])
        check(app + ": человек пишет дальше — прежний ответ на месте", "Разбираюсь" not in text and a["plain"] in text)
        late.evaluate("f=>f()")
        page.wait_for_timeout(600)
        check(app + ": помощь показана и после этого", "Мне жаль, что тебе так тяжело" in " ".join(after()), after())
        ctx.close()
    b.close()

finish = [t for t, ok in checks if not ok]
for t in finish:
    print("FAIL", t)
for e in errors:
    print("FAIL ошибка страницы", e)
print(f"second_layer: {len(checks) - len(finish)} из {len(checks)}")
raise SystemExit(1 if finish or errors else 0)
