"""Чат показывает дорогу (Астамур, 23.12.2026): «где…» — бот открывает страницу, чат стоит внизу «облачками», место обведено.

Весь путь нового раздела пальцем: вопрос, четыре шага, готово. Потом сворачивают и разворачивают чат за чёрточку, уходят
с дороги и возвращаются, просят «Настрой сам» и отменяют. Вопросы «где…» ничего не записывают. Записи придуманные.
Кольцо горит, только пока бот объясняет «вот тут», и не только на «где…» (Астамур, 24.12.2026): раздел готов — кольца нет,
«открой замок» — место показано."""
from common import *
from keyboard_host import *

out, errors, checks = {}, [], []


def check(title, ok):
    checks.append((title, bool(ok)))


STATE = """()=>{const r=document.querySelector('.dcg-ring'),q=r.getBoundingClientRect(),c=document.querySelector('#day-chat').getBoundingClientRect();
  return {low:DayChatLow.on()&&DayChatLow.state.rest==='low',page:document.querySelector('.app>.screen.on:not(#day-chat)')?.dataset.screen||'day-chat',
    ring:r.classList.contains('on')?[q.x+q.width/2,q.y+q.height/2,q.bottom]:null,top:c.top,step:document.querySelector('.dcl-step').textContent,
    last:[...document.querySelectorAll('#day-chat .dc-msg')].at(-1)?.innerText||''}}"""

# записи дней без времени в приложении: оно идёт само, пока открыт экран
MARKS = "()=>JSON.stringify(DB.days,(k,v)=>k==='mind'?undefined:v)"

with sync_playwright() as p:
    b = launch(p)
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + DAY_STORE + "index.html")
    check("вход придуманным аккаунтом", enter(page, "day"))
    page.wait_for_function("()=>window.DayGuide&&document.readyState==='complete'")
    page.evaluate("()=>go('day-chat')")
    page.wait_for_timeout(400)
    cdp = ctx.new_cdp_session(page)
    days = page.evaluate(MARKS)

    state = lambda: page.evaluate(STATE)
    own = lambda: page.evaluate("()=>DayPeriods.rows().filter(r=>!r.lock).map(r=>[r.s.t,r.a/60,r.b/60].join(' '))")

    def until(ok, ms=4000):
        """ждём, пока экран придёт в нужный вид: чат доехал, шаг сменился"""
        for _ in range(ms // 100):
            s = state()
            if ok(s):
                return s
            page.wait_for_timeout(100)
        return state()

    def say(text):
        page.fill("#day-chat textarea", text)
        page.click("#day-chat [type=submit]")
        page.evaluate("()=>document.activeElement.blur()")
        page.wait_for_timeout(500)

    def pill(name):
        page.locator("#day-chat .dc-options:not([hidden]) button", has_text=name).last.tap()
        page.wait_for_timeout(300)

    def press_ring():
        s = until(lambda s: s["ring"] and s["low"])
        page.wait_for_timeout(500)
        s = state()
        page.touchscreen.tap(*s["ring"][:2])

    def grip(dy=0):
        x, y = page.evaluate("()=>{const r=document.querySelector('#day-chat>.grip i').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}")
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]})
        for k in range(1, 13 if dy else 1):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": y + dy * k / 12}]})
            page.wait_for_timeout(16)
        page.wait_for_timeout(120)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        page.wait_for_timeout(700)

    first = own()
    say("Как добавить новый раздел?")
    check("«как добавить раздел» — показать или настроить самому, чат пока на весь экран",
          page.locator("#day-chat .dc-options:not([hidden]) button").all_inner_texts()[-2:] == ["Покажи", "Настрой сам"] and not state()["low"])
    pill("Покажи")
    s = until(lambda s: s["ring"] and s["low"])
    check("шаг 1: настройки открыты, чат внизу, место обведено и не под чатом",
          s["low"] and s["page"] == "settings" and s["step"] == "Шаг 1 из 4" and s["ring"] and s["ring"][2] <= s["top"])
    press_ring()
    s = until(lambda s: s["step"] == "Шаг 2 из 4" and s["ring"])
    check("шаг 2: страница разделов, обведено «Добавить период»", s["page"] == "marks" and s["step"] == "Шаг 2 из 4" and s["ring"])
    grip(-420)
    check("потянул чёрточку вверх — чат во весь экран, кольца нет", state()["page"] == "day-chat" and not state()["ring"])
    grip()
    s = until(lambda s: s["ring"] and s["low"])
    check("нажал чёрточку — чат снова внизу, кольцо на том же месте", s["low"] and s["page"] == "marks" and s["ring"])
    press_ring()
    s = until(lambda s: s["step"] == "Шаг 3 из 4")
    check("шаг 3: раздел появился, бот ждёт название", s["step"] == "Шаг 3 из 4" and len(own()) == len(first) + 1)
    page.wait_for_timeout(900)
    say("Учёба")
    s = until(lambda s: s["step"] == "Шаг 4 из 4")
    check("шаг 4: название словами", s["step"] == "Шаг 4 из 4" and any(x.startswith("Учёба ") for x in own()))
    say("с 10 до 18")
    s = until(lambda s: "готов" in s["last"])
    check("время словами — раздел готов, дорога кончилась", "Раздел «Учёба» готов: 10:00–18:00" in s["last"] and "Учёба 10 18" in own() and s["step"] == "")
    page.wait_for_timeout(600)
    check("раздел готов — кольца нет", not state()["ring"])
    say("не вижу")
    check("«не вижу» — место обведено снова", until(lambda s: s["ring"])["ring"])
    say("готово")
    page.wait_for_timeout(900)
    check("«готово» — чат закрылся, страница осталась", page.evaluate("()=>!DayChatLow.on()&&document.querySelector('.screen.on').dataset.screen==='marks'"))

    page.evaluate("()=>go('day-chat')")
    page.wait_for_timeout(400)
    say("где сменить язык")
    pill("Покажи")
    until(lambda s: s["ring"] and s["low"])
    say("как добавить раздел")
    pill("Покажи")
    until(lambda s: s["ring"] and s["low"])
    page.locator(".tab[data-go=links]").tap()
    s = until(lambda s: "Вернуться" in s["last"])
    check("ушёл на другую страницу — бот предлагает вернуться, кольца нет", s["page"] == "links" and "Вернуться" in s["last"] and not s["ring"])
    pill("Вернуться")
    s = until(lambda s: s["ring"] and s["low"])
    check("«Вернуться» — тот же шаг", s["page"] == "settings" and s["step"] == "Шаг 1 из 4")
    grip(260)
    check("потянул чёрточку вниз — чат закрылся", page.evaluate("()=>!DayChatLow.on()"))

    page.evaluate("()=>go('day-chat')")
    page.wait_for_timeout(400)
    was = own()
    say("хочу новый раздел")
    pill("Настрой сам")
    say("Прогулка")
    say("с 18 до 20")
    check("«Настрой сам»: название, время — раздел есть", "Прогулка 18 20" in own())
    pill("Отменить")
    page.wait_for_timeout(400)
    check("«Отменить» — разделы как были", own() == was)
    check("вопросы «где…» отметок не записали", page.evaluate(MARKS) == days)

    say("где настройки")
    s = until(lambda s: s["ring"])
    check("вкладка внизу обведена сразу, чат во весь экран", s["ring"] and not s["low"] and "вкладка внизу" in s["last"])
    s = until(lambda s: not s["ring"], 7000)
    check("просто показал — кольцо погасло само", not s["ring"])
    page.evaluate("()=>{day(curDate).locked=true;paintLock()}")
    say("энергия бодро")
    pill("Покажи")
    s = until(lambda s: s["ring"] and s["low"])
    check("«открой замок» — «Покажи» под ответом, замок обведён", s["ring"] and s["page"] == "day" and "замок" in s["last"])
    page.locator("#lockBtn").tap()
    page.wait_for_timeout(400)
    check("нажал замок — кольцо погасло", not state()["ring"] and not page.evaluate("()=>isLocked()"))
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("day_guide", out, checks))
