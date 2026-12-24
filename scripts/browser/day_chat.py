"""Чат дня: выбор сообщений и время свайпом на телефоне (Астамур, 23.12.2026).

С 24.12.2026 (Астамур: «либо ответить, либо выбрать несколько») подержанное сообщение открывает меню, выбор — его вторая
строка; «Ответить» и свайп вправо ставят цитату над полем, и ответ идёт к тому сообщению.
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

    def still():
        """Сняли цитату — переписка ещё пару кадров едет к концу. Место сообщения мерить, когда она встала."""
        page.evaluate("""()=>new Promise(done=>{const t=document.querySelector('#day-chat .dc-thread');let y=-1,n=0;
          const look=()=>{n=t.scrollTop===y?n+1:0;y=t.scrollTop;n>7?done():requestAnimationFrame(look)};look()})""")

    def menu(i=-1):
        page.evaluate("i=>[...document.querySelectorAll('#day-chat .dc-msg')].at(i).scrollIntoView({block:'center'})", i)
        still()
        x, y = at(i)
        touch("touchStart", x, y)
        page.locator("#day-chat .hcsMenu").wait_for(state="visible")
        touch("touchEnd")
        page.wait_for_timeout(250)

    def hold(i=-1):
        menu(i)
        page.touchscreen.tap(*page.evaluate("()=>{const r=document.querySelector('#day-chat .hcsMenu button:last-child').getBoundingClientRect();return [r.x+60,r.y+r.height/2]}"))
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

    # ответ на сообщение (24.12.2026)
    count = lambda: page.locator("#day-chat .dc-msg").count()
    quoted = lambda: page.evaluate("()=>{const q=document.querySelector('#day-chat .hcsQuote');return q.hidden?null:q.querySelector('.hcsQuoteGo').textContent}")
    index = lambda text: page.evaluate("t=>[...document.querySelectorAll('#day-chat .dc-msg')].findLastIndex(e=>e.textContent.includes(t))", text)

    def say(text):
        page.fill("#day-chat textarea", text)
        page.click("#day-chat [type=submit]")
        page.wait_for_timeout(500)
        page.evaluate("()=>document.activeElement.blur()")
        page.wait_for_timeout(250)

    menu()
    place = page.evaluate("""()=>{const q=s=>document.querySelector('#day-chat '+s).getBoundingClientRect(),m=q('.hcsMenu'),t=[...document.querySelectorAll('#day-chat .dc-thread>*')],s=document.querySelector('#day-chat .hcsSrc');
      return {in:m.left>=0&&m.right<=innerWidth&&m.top>=0&&m.bottom<=q('.dc-compose').top,rows:[...document.querySelectorAll('#day-chat .hcsMenu button')].map(b=>b.textContent),
        bright:getComputedStyle(s).opacity,faded:t.filter(e=>e!==s).every(e=>+getComputedStyle(e).opacity<.3)}}""")
    check("подержал — меню из двух строк над строкой ввода", place["in"] and place["rows"] == ["Ответить", "Выбрать несколько"])
    check("остальные сообщения побледнели, подержанное яркое", place["bright"] == "1" and place["faded"])
    page.touchscreen.tap(200, 60)
    page.wait_for_timeout(250)
    check("нажал мимо — меню закрыто, выбора и цитаты нет", not page.locator("#day-chat .hcsMenu").is_visible() and not picking() and quoted() is None)
    say("энергия")
    say("тревожность")
    page.evaluate("i=>[...document.querySelectorAll('#day-chat .dc-msg')].at(i).scrollIntoView({block:'center'})", index("шкалу «Энергия»"))
    x, y = at(index("шкалу «Энергия»"))
    touch("touchStart", x, y)
    for k in range(1, 9):
        touch("touchMove", x + 90 * k / 8, y)
        page.wait_for_timeout(16)
    touch("touchEnd")
    page.wait_for_timeout(400)
    check("потянул вправо — цитата вопроса над полем", (quoted() or "").startswith("Ответ на вопрос") and typing())
    check("под цитатой — ответы этого вопроса", page.locator("#day-chat .hcsQuoteOpt").all_inner_texts()[:2] == ["нет сил", "вяло"])
    say("бодро")
    check("ответ ушёл в вопрос из цитаты, цитата снята", index("Энергия → бодро") > 0 and quoted() is None)
    check("в своём сообщении — цитата", page.locator("#day-chat .dc-mine .hcsRef").last.inner_text().startswith("Amurio Day"))
    page.locator("#day-chat .dc-options button:visible", has_text="слегка").last.click()
    page.wait_for_timeout(400)
    check("другой вопрос дождался ответа", index("Тревожность → слегка") > 0)
    menu(index("Энергия → бодро"))
    page.locator("#day-chat .hcsMenu .hcsReply").tap()
    page.wait_for_timeout(300)
    check("«Ответить» — цитата записи и курсор в поле", (quoted() or "").startswith("Про эту запись") and page.evaluate("()=>document.activeElement.tagName") == "TEXTAREA")
    say("нет, вяло")
    check("поправлена запись из цитаты, не последняя", index("Энергия: бодро → вяло") > 0)
    menu(-1)
    page.locator("#day-chat .hcsMenu .hcsReply").tap()
    page.wait_for_timeout(200)
    page.click("#day-chat .hcsQuoteX")
    check("крестик снимает цитату", quoted() is None)
    shot = count()
    menu(-1)
    page.locator("#day-chat .hcsMenu .hcsReply").tap()
    page.evaluate("()=>document.activeElement.blur()")
    page.evaluate("()=>DayScaleChat.clear()")
    page.wait_for_timeout(200)
    check("очистил переписку — цитаты нет", shot > 1 and quoted() is None)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("day_chat", out, checks))
