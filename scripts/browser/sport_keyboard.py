"""Клавиатура телефона в Sport — общий код shared/happy-keyboard.js (с Sport 46.5).

Астамур, 02.12.2026: «там всё хорошо, пока текст наверху, а когда клавиатуре нужно подтолкнуть, вылезает футер». Sport —
страница с обычной прокруткой: к полю её подводит сам телефон, и вместе со страницей вверх ехало закреплённое нижнее
меню. Теперь, пока курсор в поле, меню скрыто; клавиатура ушла — проявляется на своём месте вместе с микрофоном.
Листы и саму страницу код не сжимает и не прокручивает, цвет под страницей не трогает.

Настоящей клавиатуры iPhone в облаке нет — сценарий повторяет то, что телефон делает со страницей (keyboard_host.py):
Safari и значок на iOS 26, окно просмотра Claude, компьютер. Только придуманные записи. Последнее слово — за iPhone."""
from common import *
from keyboard_host import *

out, errors, checks = {}, [], []
VOICE = "#voice-text"
PLACES = """()=>{const seen=e=>{const c=getComputedStyle(e);return c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>0.02};
 const box=(e)=>{if(!e||!seen(e))return [9999,9999];const r=e.getBoundingClientRect();return r.width||r.height?[r.top,r.bottom]:[9999,9999]};
 const q=s=>document.querySelector(s),a=document.activeElement;
 return {dock:box(q('.dock')),sheet:box(q('.sheet')),focus:a?(a.id||a.className||a.tagName):'',scroll:scrollY,
  kb:document.documentElement.className,frames:document.querySelectorAll('.happy-kb-frame').length,state:HappyKeyboard.state()}}"""
RETURN_LOG = """()=>{window.__back=[];const d=document.querySelector('.dock'),t0=performance.now();
 const seen=e=>{const c=getComputedStyle(e);return c.visibility==='hidden'||c.display==='none'?0:+c.opacity};
 const id=setInterval(()=>{window.__back.push([seen(d),d.getBoundingClientRect().top]);if(performance.now()-t0>1200)clearInterval(id)},16)}"""


def check(title, ok):
    checks.append((title, bool(ok)))


def open_sport(page):
    page.goto(BASE + SPORT_STORE + "index.html")
    ok = enter(page, "sport")
    wait_for(page, lambda: page.evaluate("()=>+getComputedStyle(document.querySelector('.dock')).opacity>0.99"), 10, 100)
    return ok


with sync_playwright() as p:
    b = launch(p)

    # ── 1. Safari и значок на iOS 26: лист «Записать словами», поле у низа — телефон сам поднимает страницу ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    check("вход придуманным аккаунтом", open_sport(page))
    home = page.evaluate(PLACES)
    page.evaluate("()=>voiceSheet()")
    page.wait_for_timeout(900)
    opened = page.evaluate(PLACES)
    page.locator(VOICE).tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>{__window(522);__keyboard(330,330)}")
    track = samples(page, lambda: page.evaluate(PLACES), 900)
    typing = page.evaluate(PLACES)
    out["voice_sheet"] = {"до": opened, "с клавиатурой": typing}
    check("лист «Записать словами»: курсор в поле — нижнее меню не видно ни на миг", "voice-text" in typing["focus"] and all(s["dock"][0] >= AWAY for s in track))
    check("лист и страницу код не сжимает и не прокручивает: их показывает сам телефон",
          typing["frames"] == 0 and abs(typing["sheet"][0] - opened["sheet"][0]) < 1 and abs(typing["sheet"][1] - opened["sheet"][1]) < 1 and typing["scroll"] == opened["scroll"])
    paint = page.evaluate("()=>[!!document.querySelector('.happy-kb-floor'),document.documentElement.style.backgroundColor,document.body.style.backgroundColor]")
    check("цвет под страницей в Sport код не трогает: полосы цвета фона поперёк листа нет", paint == [False, "", ""])
    page.keyboard.type("жим лёжа 3 по 10")
    page.evaluate(RETURN_LOG)
    page.evaluate("()=>{document.activeElement.blur();__window(0);__keyboard(330,12)}")   # окно вернулось раньше видимой части
    page.wait_for_timeout(300)
    page.evaluate("()=>__keyboard(0,0)")
    page.wait_for_timeout(1100)
    back = page.evaluate("()=>window.__back")
    after = page.evaluate(PLACES)
    first = next((i for i, (dock, _) in enumerate(back) if dock > 0.02), None)
    check("клавиатура ушла: меню проявляется на своём месте, начиная не позже чем через 0,3 с",
          abs(after["dock"][0] - home["dock"][0]) < 1 and first is not None and first * 16 <= 300 and back[-1][0] >= 0.99
          and max(top for _, top in back) - min(top for _, top in back) < 1 and "happy-kb" not in after["kb"])
    # без курсора в поле сжатие видимой части ничего не трогает
    page.evaluate("()=>__keyboard(327,200)")
    page.wait_for_timeout(400)
    idle = page.evaluate(PLACES)
    check("без курсора в поле: видимая часть сжалась — меню на месте", abs(idle["dock"][0] - home["dock"][0]) < 1 and "happy-kb" not in idle["kb"])
    ctx.close()

    # ── 2. Окно просмотра Claude: страницу поднимает само приложение и ей не сообщает ──
    ctx = touch_phone(b)
    ctx.route(lambda url: url.startswith(HOST), lambda route, request: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=HOST_HTML))
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_sport(page)
    page.goto(HOST + "?src=" + BASE + SPORT_STORE + "index.html")
    frame = wait_for(page, lambda: next((f for f in page.frames if f != page.main_frame and SPORT_STORE in f.url), None), 10, 200)
    def ready():
        try:
            return frame.evaluate(APP_READY["sport"])
        except Exception:   # окно как раз открывается
            return False
    wait_for(page, ready, 20, 200)
    wait_for(page, lambda: frame.evaluate("()=>+getComputedStyle(document.querySelector('.dock')).opacity>0.99"), 10, 100)
    home = frame.evaluate(PLACES)
    frame.evaluate("()=>voiceSheet()")
    page.wait_for_timeout(900)
    frame.locator(VOICE).tap()
    def on_screen():
        host, at = page.evaluate("()=>hostState()"), frame.evaluate(PLACES)
        return {"dock": at["dock"][0] if at["dock"][0] >= AWAY else host["wrapTop"] + at["dock"][0], "keyboard": host["keyboardTop"], "pan": host["pan"]}
    track = samples(page, on_screen, 1200)
    page.keyboard.type("проверка")
    page.wait_for_timeout(2500)   # дольше любых ожиданий: меню не должно вернуться само, пока курсор в поле
    typed = on_screen()
    out["claude"] = typed
    check("окно Claude: приложение подняло страницу, меню над клавиатурой не видно ни на миг и не возвращается, пока курсор в поле",
          typed["pan"] > 0 and all(s["dock"] >= AWAY for s in track) and typed["dock"] >= AWAY)
    frame.evaluate("()=>document.activeElement.blur()")
    page.wait_for_timeout(1400)
    check("окно Claude: курсор ушёл — меню на своём месте", abs(frame.evaluate(PLACES)["dock"][0] - home["dock"][0]) < 1)
    ctx.close()

    # ── 3. Компьютер: экранной клавиатуры нет ──
    ctx = touch_phone(b, touch=False)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_sport(page)
    home = page.evaluate(PLACES)
    page.evaluate("()=>voiceSheet()")
    page.wait_for_timeout(900)
    page.locator(VOICE).click()
    track = samples(page, lambda: page.evaluate(PLACES), 600)
    check("компьютер: курсор в поле — меню не двигается и не пропадает", all(abs(s["dock"][0] - home["dock"][0]) < 1 for s in track))
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("sport_keyboard", out, checks))
