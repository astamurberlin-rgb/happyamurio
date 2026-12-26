"""Чат Meal: выход из выбора сообщений на телефоне (Астамур, 23.12.2026, как в Day — scripts/browser/day_chat.py).

Подержали сообщение, сняли все галочки — выбор не закрывался, свайп слева направо тоже; оставалось только «Готово».
Теперь выбор закрывают снятая последняя галочка, свайп слева направо, «Снять выбор» и «Готово»; переписка цела.
Касания настоящие, сообщения придуманные."""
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

    picking = lambda: page.evaluate("()=>document.getElementById('mlChat').classList.contains('mlSel')")
    typing = lambda: page.locator("#mlComp .mlCompRow").is_visible()
    texts = lambda: page.evaluate("()=>[...document.querySelectorAll('#mlChat .mlMsg')].map(e=>e.textContent)")
    end = lambda: page.evaluate("()=>{const t=document.getElementById('mlChat');return t.scrollHeight-t.scrollTop-t.clientHeight<4}")
    before = texts()

    drag(300, -90)
    check("свайп влево — время, а не выбор", not picking())
    hold()
    check("подержал сообщение — выбор, строка ввода спрятана", picking() and not typing())
    check("«Готово» и «Очистить переписку» — не под перепиской, чёрточки под ними нет", page.evaluate(
        """()=>{const q=s=>document.querySelector(s),h=q('#chatSelHead').getBoundingClientRect(),g=q('.screen[data-screen="chat"]>.grip');return h.height>0
          &&q('#mlChat').getBoundingClientRect().top>=h.bottom-1&&(getComputedStyle(g).visibility==='hidden'||getComputedStyle(g).display==='none')}"""))
    page.screenshot(path=os.path.join(OUT, "meal_chat-1-vybor.png"))
    tap(-1)
    check("снял последнюю галочку — чат обычный", not picking() and typing() and end())
    page.screenshot(path=os.path.join(OUT, "meal_chat-2-snyal.png"))
    hold()
    tap(-2)
    tap(-1)
    check("осталась галочка — выбор открыт", picking())
    drag(100, 160)
    check("свайп слева направо — чат обычный", not picking() and typing() and end())
    hold()
    drag(300, -150)
    check("свайп влево выбор не закрывает", picking())
    page.click("#chatSelDone")
    check("«Готово» — чат обычный", not picking() and typing() and end())
    hold()
    page.click("#chatSelAll")
    page.click("#chatSelAll")
    page.wait_for_timeout(200)
    check("«Снять выбор» — чат обычный", not picking() and typing())
    check("чат не закрылся", page.evaluate("()=>document.body.classList.contains('chatOn')"))
    after = texts()
    out["before"], out["after"] = before, after
    check("переписка цела", after == before)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("meal_chat", out, checks))
