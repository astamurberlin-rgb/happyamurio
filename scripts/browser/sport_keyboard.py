"""Клавиатура телефона в Sport — общий код shared/happy-keyboard.js (с Sport 46.5).

Астамур, 02.12.2026: «там всё хорошо, пока текст наверху, а когда клавиатуре нужно подтолкнуть, вылезает футер». Sport —
страница с обычной прокруткой: к полю её подводит сам телефон, и вместе со страницей вверх ехало закреплённое нижнее
меню. Теперь, пока курсор в поле, меню скрыто; клавиатура ушла — проявляется на своём месте вместе с микрофоном.
Листы и саму страницу код не сжимает и не прокручивает, цвет под страницей не трогает.
Открытый раздел (часть 4: экран тренировки и карточка тренировки): главная под ним не рисуется; телефон то сжимает окно,
то нет — меню при клавиатуре не возвращается; числа видимой части в Sport на страницу не пишутся; поле внизу раздела
поднимает сам код прокруткой внутри, телефон страницу не толкает, раздел остаётся под клавиатурой.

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


# Что из главной страницы сейчас рисуется: всего и в полосе под нижним краем окна; где стоит открытый раздел.
HOME_SEEN = """()=>{const seen=[...document.querySelectorAll('#page *')].filter(e=>{const r=e.getBoundingClientRect();
  return e.children.length===0&&e.textContent.trim()&&r.height>0&&getComputedStyle(e).visibility!=='hidden'});
 const p=document.querySelector('.panel-screen'),r=p&&p.getBoundingClientRect();
 return {seen:seen.length,below:seen.filter(e=>{const y=e.getBoundingClientRect().top;return y>=innerHeight&&y<innerHeight+120}).length,
  panel:r?[Math.round(r.top),Math.round(r.bottom)]:null,scroll:Math.round(scrollY)}}"""
WORKOUT = {"id": "t-check", "title": "Проверка тренировки", "kind": "gym", "description": "",
           "items": [["barbell-bench-press", "main", 7], ["forearm-plank", "main", 1]]}
# Кто и как ставил курсор: страница сама (focus) и просила ли телефон не подъезжать к полю (preventScroll).
FOCUS_SPY = """(()=>{const f=HTMLElement.prototype.focus;window.__focus=[];
 HTMLElement.prototype.focus=function(o){window.__focus.push(!!(o&&o.preventScroll));return f.apply(this,arguments)}})()"""
# Поле с курсором и раздел: где стоят; сколько места снизу у области прокрутки.
FIELD_SEEN = """()=>{const a=document.activeElement,r=a.getBoundingClientRect(),p=document.querySelector('.panel-screen'),b=p.querySelector('.panel-body'),q=p.getBoundingClientRect();
 return {field:[r.top,r.bottom],panel:[Math.round(q.top),Math.round(q.bottom)],room:parseFloat(getComputedStyle(b).paddingBottom),input:a.tagName==='INPUT',
  asked:window.__focus.slice(),shift:Math.round(scrollY)}}"""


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

    # ── 4. Открытый раздел: экран тренировки и карточка тренировки, поле подхода (снимки Астамура из Safari 03.12.2026) ──
    # Safari на iOS 26 рисует под своими панелями и клавиатурой обычную страницу, а закреплённые слои туда не продлевает:
    # под краем раздела проступали карточки главной. Пока раздел открыт, главная под ним не рисуется.
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    page.add_init_script(FOCUS_SPY)
    open_sport(page)
    cdp = ctx.new_cdp_session(page)
    page.evaluate("()=>scrollTo(0,140)")
    page.wait_for_timeout(200)
    page.evaluate("t=>{storeSportTemplate(t);persist();startWorkout(t.id)}", WORKOUT)
    wait_for(page, lambda: page.evaluate("()=>!!document.querySelector('.panel-screen input[type=number]')"), 8, 200)
    page.wait_for_timeout(700)
    full = page.evaluate(HOME_SEEN)
    check("тренировка во весь экран: главная под ней не рисуется, под краем окна ничего не проступает", full["seen"] == 0 and full["below"] == 0 and full["panel"] == [0, SCREEN])
    grip = page.evaluate("()=>{const r=document.querySelector('.panel-screen .grip').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": grip[0], "y": grip[1], "id": 1}]})
    for i in range(1, 6):
        page.wait_for_timeout(16)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": grip[0], "y": grip[1] + 10 * i, "id": 1}]})
    page.wait_for_timeout(80)
    pulled = page.evaluate(HOME_SEEN)
    cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    page.wait_for_timeout(700)
    released = page.evaluate(HOME_SEEN)
    check("раздел тянут за ручку — главная за ним видна, как раньше; отпустили — снова не рисуется",
          pulled["seen"] > 0 and pulled["panel"][0] > 30 and released["seen"] == 0 and released["panel"][0] == 0)
    field = page.locator(".panel-screen input[type=number]").nth(1)
    field.tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>{__window(365);__keyboard(330,330)}")      # клавиатура сжала само окно
    page.wait_for_timeout(1300)
    shrunk = page.evaluate(PLACES)
    numbers = page.evaluate("()=>document.documentElement.getAttribute('style')||''")
    page.evaluate("()=>{document.activeElement.blur();__window(0);__keyboard(0,0)}")
    page.wait_for_timeout(1300)
    field.tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>__keyboard(304,304)")                      # окно прежнее (695 на снимке), сжалась только видимая часть
    track = samples(page, lambda: page.evaluate(PLACES), 2400, 200)
    typing = page.evaluate(PLACES)
    out["workout_field"] = {"окно сжалось": shrunk["state"], "окно прежнее": typing["state"]}
    check("телефон сначала сжал окно, потом только видимую часть: клавиатуру страница видит, меню при ней не возвращается",
          shrunk["dock"][0] >= AWAY and typing["state"]["seen"] and all(s["dock"][0] >= AWAY for s in track))
    numbers += page.evaluate("()=>document.documentElement.getAttribute('style')||''")
    check("числа видимой части в Sport на страницу не пишутся: главного экрана с пометкой нет, читать их некому", "--happy-kb" not in numbers)
    check("курсор в поле подхода: под краем окна главная не проступает", page.evaluate(HOME_SEEN)["below"] == 0)
    page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
    page.wait_for_timeout(900)
    page.evaluate("()=>closePanel()")
    page.wait_for_timeout(100)
    closed = page.evaluate(HOME_SEEN)
    check("тренировку закрыли: главная сразу на месте, там же, где была", closed["seen"] > 0 and closed["scroll"] == 140 and closed["panel"] is None)
    # Карточка тренировки из «Моих тренировок» открывается не во весь экран; отпечаток на снимках Астамура был именно под ней
    # («отпечаток даже от страницы главной»). Пока карточка выезжает, главная за ней видна; встала — не рисуется.
    page.evaluate("id=>openPanel({type:'template',id})", WORKOUT["id"])
    page.wait_for_timeout(80)
    arriving = page.evaluate(HOME_SEEN)
    page.wait_for_timeout(900)
    card = page.evaluate(HOME_SEEN)
    check("карточка тренировки: пока выезжает — главная за ней видна; встала — главная не рисуется, под краем окна ничего не проступает",
          arriving["seen"] > 0 and card["seen"] == 0 and card["below"] == 0 and card["panel"][0] > 0)
    # Поле внизу карточки (Астамур, 03.12.2026: «если поле ввода внизу — некрасиво… если вверху, то всё норм»). Телефон
    # страницу не толкает: курсор ставит сам код и просит телефон к полю не подъезжать, а строку с полем поднимает над
    # клавиатурой прокруткой внутри карточки. Карточка остаётся под клавиатурой целиком.
    # С Sport 46.8 лист тренировки открывается для чтения: все упражнения раскрыты, поля — после «Редактировать».
    page.locator('.panel-screen [data-action="edit-template"]').first.tap()
    page.wait_for_timeout(700)
    fields = page.locator(".panel-screen input[type=number]")
    low = fields.nth(fields.count() - 1)
    before = low.bounding_box()
    rest_room = page.evaluate("()=>parseFloat(getComputedStyle(document.querySelector('.panel-screen .panel-body')).paddingBottom)")
    page.evaluate("()=>{window.__focus.length=0}")
    low.tap()
    page.wait_for_timeout(900)
    early = page.evaluate(FIELD_SEEN)                             # клавиатура ещё не сообщила о себе
    page.evaluate("()=>__keyboard(330,0)")                        # телефон страницу не толкнул: видно 522 сверху, сдвига нет
    page.wait_for_timeout(900)
    typing = page.evaluate(FIELD_SEEN)
    out["low_field"] = {"до": [before["y"], before["y"] + before["height"]], "сразу": early, "с клавиатурой": typing}
    check("поле внизу карточки: курсор ставит сам код и просит телефон не подъезжать к полю",
          typing["input"] and typing["asked"] == [True])
    # до сообщения клавиатуры — по её прошлой высоте (выше в этой части она закрывала 304), потом — по настоящей (330)
    check("поле внизу карточки: строка едет вверх сразу, по прошлой высоте клавиатуры, и встаёт над настоящей",
          before["y"] + before["height"] > 522 and early["field"][1] <= SCREEN - 304 - 15 and 0 <= typing["field"][0] and typing["field"][1] <= 522 - 15)
    check("карточка остаётся под клавиатурой целиком: её не сжимают и не двигают, страница не прокручена",
          typing["panel"] == card["panel"] and typing["panel"][1] == SCREEN and typing["shift"] == card["scroll"])
    check("на время клавиатуры у области прокрутки есть место снизу — на высоту клавиатуры", abs(typing["room"] - rest_room - 330) < 2)
    page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
    page.wait_for_timeout(900)
    after = page.evaluate("()=>[parseFloat(getComputedStyle(document.querySelector('.panel-screen .panel-body')).paddingBottom),document.querySelector('.panel-screen .panel-body').style.paddingBottom]")
    check("клавиатура ушла: место снизу у области прокрутки как было", after == [rest_room, ""])
    page.evaluate("()=>closePanel()")
    page.wait_for_timeout(100)
    check("карточку закрыли: главная сразу на месте", page.evaluate(HOME_SEEN)["seen"] > 0)
    # Замеры тела в журнале — без всяких пометок (Астамур, 04.12.2026, снимок замеров Sport, поднятых телефоном:
    # «Чинили в meal а тут нет… логичнее сделать все, а если надо какую-то по другому то исключения»): любое поле в области
    # с прокруткой остаётся под клавиатурой вместе с ней, курсор ставит код, поле поднимает прокрутка.
    page.evaluate("()=>{journalTab='measurements';goto('journal')}")
    page.wait_for_timeout(700)
    page.locator('#happy-measurements [data-hm="add"]').tap()
    page.wait_for_timeout(600)
    pick = page.evaluate("""()=>[...document.querySelectorAll('.hm-add .hm-in')].findIndex(e=>e.getBoundingClientRect().top>560&&e.getBoundingClientRect().bottom<840)""")
    page.evaluate("()=>{window.__focus.length=0}")
    page.locator(".hm-add .hm-in").nth(max(pick, 0)).tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>__keyboard(330,0)")
    page.wait_for_timeout(900)
    seen = page.evaluate("""()=>{const a=document.activeElement,r=a.getBoundingClientRect();return {field:[r.top,r.bottom],asked:window.__focus.slice(),y:scrollY,hm:!!a.closest('.hm-add')}}""")
    out["measurements"] = {"поле": pick, "с клавиатурой": seen}
    check("замеры тела: курсор ставит код, страницу телефон не толкает, поле видно над клавиатурой",
          pick >= 0 and seen["hm"] and seen["asked"] == [True] and seen["field"][0] >= 0 and seen["field"][1] <= 522 - 15)
    page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
    page.wait_for_timeout(700)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("sport_keyboard", out, checks))
