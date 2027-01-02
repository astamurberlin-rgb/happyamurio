"""Чат Meal: выход из выбора сообщений на телефоне (Астамур, 23.12.2026, как в Day — scripts/browser/day_chat.py).

Подержал сообщение — меню «Ответить» и «Выбрать несколько» (01.01.2027). Выбор закрывают снятая последняя галочка, свайп слева направо,
«Снять выбор» и «Готово»; переписка цела. Потянул вправо — сразу ответ: цитата над полем, в сообщении, после перерисовки на месте.
Касания настоящие, сообщения придуманные. Что делает ответ с записью — meal_reply.py."""
from common import *
from keyboard_host import *

out, errors, checks = {}, [], []
FILL = """(n)=>{for(let i=1;i<=n;i++){D.msgs.push({id:'m'+(++D.seq),who:'me',kind:'text',text:'придуманное сообщение '+i});
 D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p>придуманный ответ '+i+'</p>'})}renderChat()}"""


def check(title, ok):
    checks.append((title, bool(ok)))


with sync_playwright() as p:
    b = launch(p)
    ctx = touch_phone(b, True, with_libraries=True)
    page = ctx.new_page()
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + MEAL + "index.html")
    check("вход придуманным аккаунтом", enter(page, "meal"))
    page.evaluate("()=>{setChat('meal');go('chat')}")
    page.evaluate(FILL, 4)
    page.wait_for_timeout(3000)   # ответы бота допечатываются
    cdp = ctx.new_cdp_session(page)

    def touch(kind, x=None, y=None):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if x is None else [{"x": x, "y": y}]})

    def at(i):
        return page.evaluate("i=>{const r=[...document.querySelectorAll('#mlChat .mlMsg[data-mid] .mlB')].at(i).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", i)

    def hold(i=-1):
        x, y = at(i)
        touch("touchStart", x, y)
        page.wait_for_timeout(600)
        touch("touchEnd")
        page.wait_for_timeout(200)

    def choose(i=-1):
        hold(i)
        page.click(".hcsMenu button:not(.hcsReply)")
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

    picking = lambda: page.evaluate("()=>document.getElementById('mlChat').classList.contains('hcsSel')")
    typing = lambda: page.locator("#mlComp .mlCompRow").is_visible()
    texts = lambda: page.evaluate("()=>[...document.querySelectorAll('#mlChat .mlMsg')].map(e=>e.textContent)")
    end = lambda: page.evaluate("()=>{const t=document.getElementById('mlChat');return t.scrollHeight-t.scrollTop-t.clientHeight<4}")
    before = texts()

    drag(300, -90)
    check("свайп влево — время, а не выбор", not picking())
    hold()
    check("подержал сообщение — меню из двух строк, ещё не выбор", not picking() and page.locator(".hcsMenu button").all_inner_texts() == ["Ответить", "Выбрать несколько"])
    check("меню на экране целиком и не на сообщении", page.evaluate("""()=>{const m=document.querySelector('.hcsMenu').getBoundingClientRect(),r=document.querySelector('.hcsSrc .mlB').getBoundingClientRect(),f=document.querySelector('.mlCompRow').getBoundingClientRect();
      return m.left>=0&&m.right<=innerWidth&&m.top>=0&&m.bottom<=f.top&&(m.top>=r.bottom||m.bottom<=r.top)}"""))
    page.screenshot(path=os.path.join(OUT, "meal_chat-0-menu.png"))
    page.touchscreen.tap(200, 90)
    page.wait_for_timeout(200)
    check("нажал мимо — меню закрыто", not page.locator(".hcsMenu").is_visible())
    choose()
    check("подержал сообщение — выбор, строка ввода спрятана", picking() and not typing())
    check("«Готово» и «Очистить переписку» — не под перепиской, чёрточки под ними нет", page.evaluate(
        """()=>{const q=s=>document.querySelector(s),h=q('.hcsHead').getBoundingClientRect(),g=q('.screen[data-screen="chat"]>.grip');return h.height>0
          &&q('#mlChat').getBoundingClientRect().top>=h.bottom-1&&(getComputedStyle(g).visibility==='hidden'||getComputedStyle(g).display==='none')}"""))
    page.screenshot(path=os.path.join(OUT, "meal_chat-1-vybor.png"))
    tap(-1)
    check("снял последнюю галочку — чат обычный", not picking() and typing() and end())
    page.screenshot(path=os.path.join(OUT, "meal_chat-2-snyal.png"))
    choose()
    tap(-2)
    tap(-1)
    check("осталась галочка — выбор открыт", picking())
    drag(100, 160)
    check("свайп слева направо — чат обычный", not picking() and typing() and end())
    choose()
    drag(300, -150)
    check("свайп влево выбор не закрывает", picking())
    page.click("[data-hcs=done]")
    check("«Готово» — чат обычный", not picking() and typing() and end())
    choose()
    page.click("[data-hcs=all]")
    page.click("[data-hcs=all]")
    page.wait_for_timeout(200)
    check("«Снять выбор» — чат обычный", not picking() and typing())
    check("чат не закрылся", page.evaluate("()=>document.body.classList.contains('chatOn')"))
    after = texts()
    quote = page.locator(".hcsQuote")
    drag(100, 160)
    check("потянул вправо — цитата над полем", quote.is_visible() and "придуманный ответ 4" in quote.inner_text())
    page.screenshot(path=os.path.join(OUT, "meal_chat-3-citata.png"))
    page.evaluate("()=>{D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p>ещё ответ</p>'});renderChat({keepScroll:true})}")
    check("переписку нарисовали заново — цитата на месте", quote.is_visible() and "придуманный ответ 4" in quote.inner_text())
    page.click(".hcsQuoteX")
    check("крестик снял цитату", not quote.is_visible())
    page.evaluate("()=>{D.msgs.pop();renderChat()}")
    page.wait_for_timeout(600)
    drag(100, 160)
    page.fill("#mlText", "спасибо")
    page.press("#mlText", "Enter")
    page.wait_for_timeout(2000)
    check("цитата ушла вместе с сообщением", not quote.is_visible() and "придуманный ответ 4" in page.locator("#mlChat .mlMsg.me .hcsRef").inner_text())
    page.click("#mlChat .hcsRef")
    page.wait_for_timeout(200)
    check("нажал на цитату — исходное сообщение обведено", page.locator("#mlChat .hcsFlash").count() == 1)
    out["before"], out["after"] = before, after
    check("переписка цела", after == before)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("meal_chat", out, checks))
