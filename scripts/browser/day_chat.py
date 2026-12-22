"""Чат дня: выбор сообщений и время свайпом на телефоне (Астамур, 23.12.2026).

Подержали сообщение, сняли все галочки — из выбора было не выйти, ничего не удаляя и не копируя. Теперь выбор закрывают
снятая последняя галочка, свайп слева направо и «Готово»; переписка при этом цела. Касания настоящие, записи придуманные."""
from common import *
from keyboard_host import *

out, errors, checks = {}, [], []


def check(title, ok):
    checks.append((title, bool(ok)))


with sync_playwright() as p:
    b = launch(p)
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + DAY_STORE + "index.html")
    check("вход придуманным аккаунтом", enter(page, "day"))
    page.wait_for_function("()=>window.DayScaleChat&&document.readyState==='complete'")
    page.evaluate("()=>{DayScaleChat.from({date:todayISO(),key:'am'});go('day-chat')}")
    page.wait_for_timeout(400)
    for text in ("настроение хорошее", "сколько воды сегодня", "что отмечено сегодня"):
        page.fill("#day-chat textarea", text)
        page.click("#day-chat [type=submit]")
        page.wait_for_timeout(600)
    page.evaluate("()=>document.activeElement.blur()")
    page.wait_for_timeout(400)
    cdp = ctx.new_cdp_session(page)

    def touch(kind, x=None, y=None):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if x is None else [{"x": x, "y": y}]})

    def at(i):
        return page.evaluate("i=>{const r=[...document.querySelectorAll('#day-chat .dc-msg')].at(i).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", i)

    def hold(i=-1):
        x, y = at(i)
        touch("touchStart", x, y)
        page.wait_for_timeout(600)
        touch("touchEnd")
        page.wait_for_timeout(200)

    def tap(i):
        page.touchscreen.tap(*at(i))
        page.wait_for_timeout(200)

    def drag(x, dx):
        y = at(-1)[1]
        touch("touchStart", x, y)
        for k in range(1, 9):
            touch("touchMove", x + dx * k / 8, y)
            page.wait_for_timeout(16)
        touch("touchEnd")
        page.wait_for_timeout(400)

    picking = lambda: page.evaluate("()=>document.querySelector('#day-chat .dc-thread').classList.contains('hcsSel')")
    typing = lambda: page.locator("#day-chat .dc-compose").is_visible()
    texts = lambda: page.evaluate("()=>[...document.querySelectorAll('#day-chat .dc-msg')].map(e=>e.textContent)")
    end = lambda: page.evaluate("()=>{const t=document.querySelector('#day-chat .dc-thread');return t.scrollHeight-t.scrollTop-t.clientHeight<4}")
    before = texts()

    check("время не видно, пока переписку не потянули", page.evaluate(
        "()=>[...document.querySelectorAll('#day-chat .dc-msg[data-at]')].every(e=>getComputedStyle(e,'::after').visibility==='hidden')"))
    drag(300, -90)
    check("свайп влево — время, а не выбор", not picking())
    hold()
    check("подержал сообщение — выбор, строка ввода спрятана", picking() and not typing())
    check("«Готово» и «Очистить переписку» — не под перепиской и не под строкой «Пишу в…»", page.evaluate(
        """()=>{const q=s=>document.querySelector('#day-chat '+s);return !q('.dc-home').hidden&&getComputedStyle(q('.dc-home')).visibility==='hidden'
          &&q('.dc-thread').getBoundingClientRect().top>=q('.hcsHead').getBoundingClientRect().bottom-1}"""))
    tap(-1)
    check("снял последнюю галочку — чат обычный", not picking() and typing() and end())
    hold()
    tap(-2)
    tap(-1)
    check("осталась галочка — выбор открыт", picking())
    drag(100, 160)
    check("свайп слева направо — чат обычный", not picking() and typing() and end())
    hold()
    drag(300, -150)
    check("свайп влево выбор не закрывает", picking())
    page.click("[data-hcs=done]")
    check("«Готово» — чат обычный", not picking() and typing() and end())
    hold()
    page.click("[data-hcs=all]")
    page.click("[data-hcs=all]")
    page.wait_for_timeout(200)
    check("«Снять выбор» — чат обычный", not picking() and typing())
    check("переписка цела", texts() == before)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("day_chat", out, checks))
