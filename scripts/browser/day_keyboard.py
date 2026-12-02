"""Нижнее меню Day и клавиатура телефона (Астамур, 01.12.2026: «меню должно всегда стоять на своём месте, клавиатура
его накрывает»; над клавиатурой оно не показывается и после ввода и закрытия раздела не пропадает).

Настоящей клавиатуры iPhone в облаке нет, поэтому сценарий повторяет то, что телефон делает со страницей, — четыре случая:
  1. Окно просмотра Claude (лаборатория). По снимкам Астамура с iPhone: страница Day стоит в окне высотой 739 под панелью
     приложения 113; клавиатура 327 накрывает низ, а приложение само поднимает ВСЮ страницу, чтобы поле было видно,
     и странице об этом не сообщает (высота окна и видимая часть прежние). Именно здесь меню вылезало над клавиатурой.
  2. Safari: клавиатура накрывает страницу, сжимается только видимая часть (visualViewport); если поле низко, телефон
     ещё и сдвигает видимую часть. Клавиатуру могут закрыть, не убирая курсор из поля.
  3. Встроенное окно другого приложения: клавиатура сжимает само окно.
  4. Компьютер: клавиатуры на экране нет, меню не двигается.
Во всех случаях смотрим, где меню ВИДНО на экране, а не где оно стоит внутри страницы. Только придуманные записи.

02.12.2026 (Астамур: «диск, половина, и за ним футер обратно въезжает… сперва футер и диск потом, иначе иллюзия его
круга теряется»): меню, диск «Сохранить» и колесо не ездят. Пока открыта клавиатура, они скрыты (в проверках место
скрытого меню — AWAY, «нигде»); потом появляются на своём месте: сначала меню, за ним диск.

Поле заметки (Астамур, 02.12.2026: «когда текста много, он прячется за границы окна… было бы неплохо, если бы окно вниз
раскрывалось»): заметка раздела и «Заметка дня» растут вниз вместе с текстом, строка с курсором остаётся над
клавиатурой; выше 28% экрана поле не растёт — дальше текст прокручивается внутри."""
from common import *

out, errors, checks = {}, [], []
PANEL, WINDOW, KEYBOARD, SCREEN = 113, 739, 327, 852   # панель Claude, окно страницы, клавиатура, экран iPhone
HOST = BASE + "__keyboard-host.html"
HOST_HTML = """<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{margin:0;height:100%;overflow:hidden;background:#123}
#bar{position:fixed;left:0;right:0;top:0;height:113px;background:rgba(120,180,240,.8);z-index:5}
#wrap{position:absolute;left:0;right:0;top:113px;height:739px;transition:transform .25s ease}
iframe{border:0;width:100%;height:100%;display:block}
#kb{position:fixed;left:0;right:0;bottom:0;height:327px;background:#1d2f44;z-index:6;transform:translateY(100%);transition:transform .25s ease}
#kb.on{transform:none}</style></head><body>
<div id="bar"></div><div id="wrap"><iframe id="f"></iframe></div><div id="kb"></div>
<script>
// Хозяин окна ведёт себя как WebKit на iPhone: поле видно над клавиатурой целиком — страницу не трогает; иначе ставит
// поле по центру видимой части, но не дальше высоты клавиатуры. Странице ничего не сообщает.
const f=document.getElementById('f'),wrap=document.getElementById('wrap'),kb=document.getElementById('kb');
const TOP=113,KB=327,SCREEN=852;let pan=0,timer=0;
function editable(el){return el&&(el.tagName==='TEXTAREA'||(el.tagName==='INPUT'&&!['button','checkbox','radio','range','file','submit'].includes(el.type))||el.isContentEditable)}
function reveal(){const el=f.contentDocument.activeElement;
 if(!editable(el)){pan=0;kb.classList.remove('on');wrap.style.transform='';return}
 kb.classList.add('on');const r=el.getBoundingClientRect(),top=TOP-pan+r.top,bottom=TOP-pan+r.bottom;
 if(top>=TOP&&bottom<=SCREEN-KB)return;
 pan=Math.max(0,Math.min(KB,Math.round(r.top+r.height/2-(SCREEN-KB-TOP)/2)));wrap.style.transform='translateY('+(-pan)+'px)'}
window.hostState=()=>({wrapTop:wrap.getBoundingClientRect().top,keyboardTop:kb.getBoundingClientRect().top,pan});
f.addEventListener('load',()=>{const d=f.contentDocument;
 for(const name of ['focusin','focusout'])d.addEventListener(name,()=>{clearTimeout(timer);timer=setTimeout(reveal,60)})});
f.src=new URLSearchParams(location.search).get('src');
</script></body></html>"""
# Safari: настоящий visualViewport в облаке клавиатуру не знает — подменяем его управляемым.
FAKE_VIEWPORT = """(()=>{const fake=new EventTarget(),st={cut:0,top:0};
 Object.defineProperties(fake,{height:{get:()=>innerHeight-st.cut},width:{get:()=>innerWidth},offsetTop:{get:()=>st.top},
  offsetLeft:{get:()=>0},pageTop:{get:()=>st.top},pageLeft:{get:()=>0},scale:{get:()=>1}});
 Object.defineProperty(window,'visualViewport',{get:()=>fake});
 window.__keyboard=(cut,top)=>{st.cut=cut;st.top=top||0;fake.dispatchEvent(new Event('resize'));fake.dispatchEvent(new Event('scroll'))};})()"""
NOTE = 'textarea[placeholder="Заметка к этому разделу"]'
AWAY = 9999   # меню скрыто: на экране его нет нигде
DOCK = """()=>{const d=document.querySelector('.dock'),c=getComputedStyle(d),r=d.getBoundingClientRect();
 return c.visibility==='hidden'||+c.opacity<0.02?[9999,9999]:[r.top,r.bottom]}"""
HOME = "()=>document.querySelector('.dock').getBoundingClientRect().top"   # своё место меню; сразу после загрузки оно ещё проявляется
# как возвращаются меню и диск «Сохранить»: насколько каждый виден и где стоит меню, каждые 16 мс
RETURN_LOG = """()=>{window.__back=[];const d=document.querySelector('.dock'),n=document.getElementById('nowSave'),t0=performance.now();
 const seen=e=>{if(!e)return -1;const c=getComputedStyle(e);return c.visibility==='hidden'||c.display==='none'?0:+c.opacity};
 const id=setInterval(()=>{window.__back.push([seen(d),seen(n),d.getBoundingClientRect().top]);if(performance.now()-t0>1600)clearInterval(id)},16)}"""
CLEAR = "()=>{const f=document.activeElement;f.value='';f.dispatchEvent(new Event('input',{bubbles:true}))}"
LINES = lambda first, last: "".join("строка %d придуманной заметки\n" % i for i in range(first, last + 1))
FIELD = """()=>{const f=document.activeElement,r=f.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height,
 inner:f.scrollTop,end:f.scrollHeight-f.clientHeight-f.scrollTop,cap:Math.round(Math.max(innerHeight,screen.height)*0.28)}}"""
STATE = """()=>{const a=document.activeElement;return {field:a?a.tagName:null,pinned:document.body.classList.contains('day-kb-pinned'),
 ih:innerHeight,vh:visualViewport.height,vt:visualViewport.offsetTop}}"""


def check(title, ok):
    checks.append((title, bool(ok)))


def touch_phone(browser, touch=True):
    ctx = browser.new_context(viewport={"width": 393, "height": SCREEN}, device_scale_factor=1, locale="ru-RU",
                              timezone_id="Europe/Moscow", has_touch=touch, is_mobile=touch)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    ctx.add_init_script(GUEST)
    return ctx


def open_day(page):
    page.goto(BASE + DAY_STORE + "index.html")
    return enter(page, "day")


def open_section(view, page):
    view.evaluate("()=>{curDate=todayISO();SelfCare.openSection('am')}")
    page.wait_for_timeout(900)


def samples(page, read, ms, step=40):
    """Положение меню на экране каждые step мс: клавиатура выезжает около четверти секунды."""
    got = []
    for _ in range(ms // step):
        got.append(read())
        page.wait_for_timeout(step)
    return got


with sync_playwright() as p:
    b = launch(p)

    # ── 1. Окно просмотра Claude: страницу поднимает само приложение ──
    ctx = touch_phone(b)
    ctx.route(lambda url: url.startswith(HOST), lambda route, request: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=HOST_HTML))
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    check("вход придуманным аккаунтом", open_day(page))
    page.goto(HOST + "?src=" + BASE + DAY_STORE + "index.html")
    frame = wait_for(page, lambda: next((f for f in page.frames if f != page.main_frame and DAY_STORE in f.url), None), 10, 200)
    def ready():
        try:
            return frame.evaluate(APP_READY["day"])
        except Exception:   # окно как раз открывается
            return False
    wait_for(page, ready, 20, 200)

    def on_screen():
        host, dock = page.evaluate("()=>hostState()"), frame.evaluate(DOCK)
        if dock[0] >= AWAY:
            return {"top": AWAY, "bottom": AWAY, "keyboard": host["keyboardTop"], "pan": host["pan"]}
        return {"top": host["wrapTop"] + dock[0], "bottom": host["wrapTop"] + dock[1], "keyboard": host["keyboardTop"], "pan": host["pan"]}

    # окно просмотра бывает во весь экран и обратно: это не клавиатура, верить такому сжатию нельзя
    for height in (SCREEN, WINDOW):
        page.evaluate("h=>{document.getElementById('wrap').style.height=h+'px'}", height)
        page.wait_for_timeout(300)
    open_section(frame, page)
    home = on_screen()
    out["claude_home"] = home
    check("окно Claude: без клавиатуры меню внизу экрана", abs(home["bottom"] - (SCREEN - 8)) < 1 and home["keyboard"] >= SCREEN)
    frame.locator(NOTE).first.tap()
    track = samples(page, on_screen, 1200)
    opened_kb = on_screen()
    out["claude_keyboard"] = {**opened_kb, **frame.evaluate(STATE), "highest": min(s["top"] for s in track)}
    check("окно Claude: приложение подняло страницу на высоту клавиатуры, а странице не сообщило",
          opened_kb["pan"] == KEYBOARD and out["claude_keyboard"]["ih"] == WINDOW and out["claude_keyboard"]["vh"] == WINDOW)
    check("окно Claude: пока выезжает клавиатура, меню ни разу не поднялось выше своего места",
          min(s["top"] for s in track) >= home["top"] - 1)
    check("окно Claude: с клавиатурой меню целиком под ней", opened_kb["top"] >= opened_kb["keyboard"] and abs(opened_kb["keyboard"] - (SCREEN - KEYBOARD)) < 1)
    page.keyboard.type("проверка")
    page.wait_for_timeout(2500)   # дольше любых ожиданий: меню не должно вернуться само, пока курсор в поле
    typed = on_screen()
    hidden = frame.evaluate("()=>getComputedStyle(document.querySelector('.dock')).visibility")
    out["claude_typed"] = {**typed, "dock": hidden}
    check("окно Claude: печатаем три секунды — меню всё так же под клавиатурой", typed["top"] >= SCREEN - KEYBOARD and typed["pan"] == KEYBOARD)
    check("окно Claude: под клавиатурой меню ещё и невидимо (страховка)", hidden == "hidden")
    frame.evaluate(RETURN_LOG)
    frame.evaluate("()=>document.activeElement.blur()")
    track = samples(page, on_screen, 1400)
    after = on_screen()
    page.wait_for_timeout(400)
    back = frame.evaluate("()=>window.__back")
    out["claude_return"] = {"samples": len(back), "disc": back[-1][1], "dock": back[-1][0]}
    check("окно Claude: возврат — сначала проявляется меню, диск «Сохранить» только за ним",
          back[-1][0] >= 0.99 and back[-1][1] > 0.5 and all(disc <= 0.02 or dock >= 0.99 for dock, disc, _ in back))
    check("окно Claude: возврат — меню не едет: внутри страницы оно всё время на одном месте",
          max(top for _, _, top in back) - min(top for _, _, top in back) < 1)
    for shift in (70, 140):    # меню следит за полем пять раз в секунду: уходим из поля в разные моменты между проверками
        frame.locator(NOTE).first.tap()
        page.wait_for_timeout(1200 + shift)
        frame.evaluate("()=>document.activeElement.blur()")
        track += samples(page, on_screen, 1400, 20)
    out["claude_after"] = {**after, "highest": min(s["top"] for s in track)}
    check("окно Claude: пока клавиатура уезжает, меню видно только на своём месте — ни выше, ни ниже",
          all(s["top"] >= AWAY or abs(s["top"] - home["top"]) < 1 for s in track))
    check("окно Claude: клавиатура закрыта — меню на своём месте и видно", abs(after["top"] - home["top"]) < 1 and after["pan"] == 0
          and frame.evaluate("()=>getComputedStyle(document.querySelector('.dock')).visibility") == "visible")
    # ушли из приложения с открытой клавиатурой: по возвращении меню на месте, даже если телефон клавиатуру не вернул
    frame.locator(NOTE).first.tap()
    page.wait_for_timeout(700)
    frame.evaluate("()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}")
    page.wait_for_timeout(300)
    frame.evaluate("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}")
    page.wait_for_timeout(1200)
    away = {**on_screen(), **frame.evaluate(STATE)}
    out["claude_away"] = away
    check("окно Claude: ушли из приложения и вернулись — курсор убран, меню на месте",
          away["field"] != "TEXTAREA" and not away["pinned"] and abs(away["top"] - home["top"]) < 1)
    # раздел закрыли кнопкой, а курсор остался в заметке: на iPhone кнопка курсор не забирает
    frame.locator(NOTE).first.tap()
    page.wait_for_timeout(700)
    frame.evaluate("()=>go('day')")
    page.wait_for_timeout(2000)   # раздел уезжает, потом уезжает клавиатура, и только за ней поднимается меню
    left = {**on_screen(), **frame.evaluate(STATE)}
    out["claude_left_section"] = left
    check("окно Claude: раздел закрыт с курсором в заметке — курсор убран, меню на месте",
          left["field"] != "TEXTAREA" and not left["pinned"] and abs(left["top"] - home["top"]) < 1)
    open_section(frame, page)
    back = {**on_screen(), **frame.evaluate(STATE)}
    out["claude_back_in_section"] = back
    check("окно Claude: вернулись в раздел — меню на месте и видно",
          abs(back["top"] - home["top"]) < 1 and frame.evaluate("()=>getComputedStyle(document.querySelector('.dock')).visibility") == "visible")
    page.screenshot(path=SHOTS + "day_keyboard_claude.png")
    # поле заметки растёт: низ окна здесь и есть край клавиатуры, поле целиком остаётся над ней
    frame.locator(NOTE).first.tap()
    page.wait_for_timeout(1200)
    host = page.evaluate("()=>hostState()")
    small = frame.evaluate(FIELD)
    page.keyboard.type(LINES(1, 7), delay=5)
    page.wait_for_timeout(900)
    host, grown = page.evaluate("()=>hostState()"), frame.evaluate(FIELD)
    out["claude_grow"] = {"small": small["height"], "grown": grown["height"], "bottom": host["wrapTop"] + grown["bottom"], "keyboard": host["keyboardTop"]}
    check("окно Claude: поле заметки выросло вместе с текстом", grown["height"] >= small["height"] + 100)
    check("окно Claude: выросшее поле целиком над клавиатурой, меню под ней",
          host["wrapTop"] + grown["bottom"] <= host["keyboardTop"] and host["wrapTop"] + grown["top"] >= PANEL
          and on_screen()["top"] >= host["keyboardTop"])
    page.keyboard.type(LINES(8, 20), delay=5)
    page.wait_for_timeout(900)
    host, full = page.evaluate("()=>hostState()"), frame.evaluate(FIELD)
    out["claude_grow_full"] = {**full, "bottom": host["wrapTop"] + full["bottom"]}
    check("окно Claude: длинный текст — поле не выше 28% экрана, дальше прокрутка внутри, конец текста виден",
          full["height"] <= full["cap"] + 1 and full["inner"] > 0 and full["end"] <= 12
          and host["wrapTop"] + full["bottom"] <= host["keyboardTop"] and host["wrapTop"] + full["top"] >= PANEL)
    page.screenshot(path=SHOTS + "day_keyboard_claude_note.png")
    frame.evaluate(CLEAR)
    frame.evaluate("()=>document.activeElement.blur()")
    page.wait_for_timeout(1300)
    check("окно Claude: после длинной заметки меню на своём месте", abs(on_screen()["top"] - home["top"]) < 1)
    # чат бота: меню под клавиатурой, строка ввода — прямо над ней, без пустого места под меню
    frame.evaluate("()=>go('day-chat')")
    page.wait_for_timeout(800)
    frame.locator(".dc-compose input").tap()
    page.wait_for_timeout(1300)
    host, box = page.evaluate("()=>hostState()"), frame.evaluate("()=>{const r=document.querySelector('.dc-compose').getBoundingClientRect();return [r.top,r.bottom]}")
    chat = {"composeBottom": host["wrapTop"] + box[1], "keyboard": host["keyboardTop"], "dockTop": on_screen()["top"]}
    out["claude_chat"] = chat
    check("окно Claude, чат бота: строка ввода видна прямо над клавиатурой, меню под ней",
          0 <= chat["keyboard"] - chat["composeBottom"] <= 24 and chat["dockTop"] >= chat["keyboard"])
    page.screenshot(path=SHOTS + "day_keyboard_claude_chat.png")
    ctx.close()

    # ── 2. Safari: клавиатура накрывает страницу, сжимается только видимая часть ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    open_day(page)
    screen_top = lambda: (lambda top: top if top >= AWAY else top - page.evaluate("()=>visualViewport.offsetTop"))(page.evaluate(DOCK)[0])
    open_section(page, page)
    home_top = page.evaluate(HOME)
    page.locator(NOTE).first.tap()
    page.wait_for_timeout(250)
    page.evaluate("k=>__keyboard(k,0)", KEYBOARD)
    track = samples(page, screen_top, 700)
    out["safari_cover"] = {"home": home_top, "highest": min(track), **page.evaluate(STATE)}
    check("Safari: клавиатура накрыла страницу — меню не выше своего места", min(track) >= home_top - 1)
    page.evaluate("k=>__keyboard(k,200)", KEYBOARD)   # телефон сдвинул видимую часть на 200
    track = samples(page, screen_top, 500)
    out["safari_pan"] = {"highest": min(track), "keyboardTop": SCREEN - KEYBOARD}
    check("Safari: видимая часть сдвинута — меню на экране под клавиатурой", min(track) >= SCREEN - KEYBOARD)
    page.evaluate("()=>__keyboard(0,0)")              # клавиатуру закрыли, курсор остался в поле
    page.wait_for_timeout(1500)
    idle = {"top": screen_top(), **page.evaluate(STATE)}
    out["safari_keyboard_gone"] = idle
    check("Safari: клавиатуры нет, курсор ещё в поле — меню вернулось на место",
          idle["field"] == "TEXTAREA" and not idle["pinned"] and abs(idle["top"] - home_top) < 1)
    page.locator(NOTE).first.tap()                    # снова коснулись поля — клавиатура выезжает опять
    page.wait_for_timeout(200)
    page.evaluate("k=>__keyboard(k,200)", KEYBOARD)
    track = samples(page, screen_top, 600)
    check("Safari: снова коснулись поля — меню опять под клавиатурой", track[-1] >= SCREEN - KEYBOARD and min(track) >= home_top - 1)
    page.evaluate("()=>document.activeElement.blur()")   # курсор ушёл; о том, что клавиатура уехала, телефон сообщает позже
    track = samples(page, screen_top, 600)
    page.evaluate("()=>__keyboard(0,0)")
    track += samples(page, screen_top, 900)
    out["safari_leave"] = {"highest": min(track)}
    check("Safari: курсор ушёл из поля — пока клавиатура уезжает, меню не выше своего места", min(track) >= home_top - 1)
    check("Safari: курсор ушёл из поля — меню на месте", abs(screen_top() - home_top) < 1)
    page.locator(NOTE).first.tap()                    # внешняя клавиатура: экранная не выезжает
    page.wait_for_timeout(1600)
    hard = {"top": screen_top(), **page.evaluate(STATE)}
    out["safari_hardware_keyboard"] = hard
    check("Safari: экранная клавиатура не выехала — меню на месте, хотя курсор в поле",
          hard["field"] == "TEXTAREA" and abs(hard["top"] - home_top) < 1)
    ctx.close()

    # ── 3. Встроенное окно другого приложения: клавиатура сжимает само окно ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_day(page)
    dock_top = lambda: page.evaluate(DOCK)[0]
    open_section(page, page)
    home_top = page.evaluate(HOME)
    page.locator(NOTE).first.tap()
    page.wait_for_timeout(250)
    page.set_viewport_size({"width": 393, "height": SCREEN - KEYBOARD})
    track = samples(page, dock_top, 700)
    out["shrink"] = {"home": home_top, "highest": min(track), "window": SCREEN - KEYBOARD}
    check("окно сжалось под клавиатуру — меню за нижним краем окна, над клавиатурой его нет", min(track) >= SCREEN - KEYBOARD)
    page.evaluate("()=>document.activeElement.blur()")
    page.set_viewport_size({"width": 393, "height": SCREEN})
    page.wait_for_timeout(1200)
    check("окно вернулось — меню на своём месте", abs(dock_top() - home_top) < 1)
    ctx.close()

    # ── 4. Компьютер: экранной клавиатуры нет ──
    ctx = touch_phone(b, touch=False)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_day(page)
    open_section(page, page)
    home_top = page.evaluate(HOME)
    page.locator(NOTE).first.click()
    track = samples(page, lambda: page.evaluate(DOCK)[0], 600)
    out["desktop"] = {"home": home_top, "lowest": max(track)}
    check("компьютер: курсор в поле — меню не двигается", max(track) - home_top < 1 and home_top - min(track) < 1)
    ctx.close()

    # ── 5. Поле заметки растёт вниз вместе с текстом (Safari: страница видит клавиатуру) ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    open_day(page)
    open_section(page, page)
    home_top = page.evaluate(HOME)
    page.locator(NOTE).first.tap()
    page.wait_for_timeout(250)
    page.evaluate("k=>__keyboard(k,0)", KEYBOARD)
    page.evaluate(CLEAR)
    page.wait_for_timeout(1200)
    small = page.evaluate(FIELD)
    edge = SCREEN - KEYBOARD
    check("заметка: пустое поле видно над клавиатурой", small["bottom"] <= edge and small["top"] >= 0)
    page.keyboard.type(LINES(1, 6), delay=5)
    page.wait_for_timeout(900)
    grown = page.evaluate(FIELD)
    out["note_grow"] = {"small": small, "grown": grown, "keyboardTop": edge}
    check("заметка: поле выросло вместе с текстом, без прокрутки внутри", grown["height"] >= small["height"] + 80 and grown["inner"] == 0 and grown["end"] <= 2)
    check("заметка: выросшее поле целиком над клавиатурой, его низ — у её края",
          grown["top"] >= 0 and 0 <= edge - grown["bottom"] <= 24)
    page.keyboard.type(LINES(7, 22), delay=5)
    page.wait_for_timeout(900)
    full = page.evaluate(FIELD)
    out["note_full"] = full
    check("заметка: длинный текст — поле не выше 28% экрана, дальше прокрутка внутри, конец текста виден",
          full["height"] <= full["cap"] + 1 and full["inner"] > 0 and full["end"] <= 12 and full["top"] >= 0 and 0 <= edge - full["bottom"] <= 24)
    check("заметка: пока поле росло, меню оставалось под клавиатурой", page.evaluate(DOCK)[0] >= edge)
    page.screenshot(path=SHOTS + "day_keyboard_note.png")
    page.evaluate("()=>{const f=document.activeElement;f.value='коротко';f.dispatchEvent(new Event('input',{bubbles:true}))}")
    page.wait_for_timeout(700)
    short = page.evaluate(FIELD)
    check("заметка: текст стёрли — поле снова маленькое и видно над клавиатурой",
          abs(short["height"] - small["height"]) < 1 and short["top"] >= 0 and short["bottom"] <= edge)
    page.keyboard.type("\n" + LINES(1, 7), delay=5)
    page.wait_for_timeout(500)
    page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
    page.wait_for_timeout(1300)
    check("заметка: клавиатура закрыта — меню на своём месте", abs(page.evaluate(DOCK)[0] - home_top) < 1)
    page.evaluate("()=>go('day')")                    # раздел закрыли и открыли снова: текст виден сразу, без касания
    page.wait_for_timeout(900)
    open_section(page, page)
    again = page.evaluate("s=>{const f=document.querySelector(s);return {height:f.getBoundingClientRect().height,hidden:f.scrollHeight-f.clientHeight}}", NOTE)
    out["note_reopened"] = again
    check("заметка: раздел открыли снова — поле сразу по высоте текста", again["height"] >= small["height"] + 100 and again["hidden"] <= 2)
    page.evaluate("()=>{go('day');day(curDate).note='"+LINES(1, 8).replace("\n", "\\n")+"';renderDay()}")
    page.wait_for_timeout(700)
    daynote = page.evaluate("()=>{const f=document.getElementById('note');return {height:f.getBoundingClientRect().height,hidden:f.scrollHeight-f.clientHeight}}")
    out["day_note"] = daynote
    check("«Заметка дня»: поле по высоте текста, текст не спрятан", daynote["height"] >= 160 and daynote["hidden"] <= 2)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("day_keyboard", out, checks))
