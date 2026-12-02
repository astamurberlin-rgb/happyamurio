"""Клавиатура телефона в Meal — эталон общего кода happy-keyboard.js (Астамур, 02.12.2026: «как в обычных чатах…
всё на своём месте»): курсор в поле — нижнее меню и круглая кнопка скрыты и не ездят; строка ввода чата стоит прямо над
клавиатурой, переписка занимает всё место над ней и прокручена к последнему сообщению, верх экрана не обрезан; строка
ввода растёт с текстом и после отправки снова в одну строку; клавиатура ушла — меню на месте, за ним кнопка.

Настоящей клавиатуры iPhone в облаке нет, поэтому сценарий повторяет то, что телефон делает со страницей, — четыре случая:
  1. Окно просмотра Claude (лаборатория): страница стоит в окне высотой 739 под панелью приложения 113; клавиатура 327
     накрывает низ, приложение само поднимает ВСЮ страницу, чтобы поле было видно, и странице об этом не сообщает.
  2. Safari и значок «Домой»: клавиатура накрывает страницу, сжимается только видимая часть (visualViewport); телефон
     ещё и сдвигает видимую часть к полю. Клавиатуру могут закрыть, не убирая курсор из поля.
  3. Встроенное окно другого приложения: клавиатура сжимает само окно.
  4. Компьютер: клавиатуры на экране нет, меню не двигается.
Во всех случаях смотрим, где меню и строка ввода ВИДНЫ на экране, а не где они стоят внутри страницы.
Только придуманные записи. Последнее слово — за пробой на iPhone."""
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
FAKE_VIEWPORT = """(()=>{const fake=new EventTarget(),st={cut:0,top:0,win:0},layout=()=>document.documentElement.clientHeight;
 Object.defineProperties(fake,{height:{get:()=>layout()-st.cut},width:{get:()=>innerWidth},offsetTop:{get:()=>st.top},
  offsetLeft:{get:()=>0},pageTop:{get:()=>st.top},pageLeft:{get:()=>0},scale:{get:()=>1}});
 Object.defineProperty(window,'visualViewport',{get:()=>fake});
 window.__keyboard=(cut,top)=>{st.cut=cut;st.top=top||0;fake.dispatchEvent(new Event('resize'));fake.dispatchEvent(new Event('scroll'))};
 // iOS 26: клавиатура сжимает ещё и само окно (innerHeight), а страница остаётся прежней высоты
 const real=Object.getOwnPropertyDescriptor(window,'innerHeight');
 Object.defineProperty(window,'innerHeight',{configurable:true,get:()=>st.win||real.get.call(window)});
 window.__window=(height)=>{st.win=height||0;window.dispatchEvent(new Event('resize'))};})()"""
AWAY = 9999   # скрыто: на экране нет нигде
TEXT = "#mlText"
# где что стоит внутри страницы; у скрытого — AWAY
PLACES = """()=>{const seen=e=>{const c=getComputedStyle(e);return c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>0.02};
 const box=(e)=>{if(!e||!seen(e))return [9999,9999];const r=e.getBoundingClientRect();return r.width||r.height?[r.top,r.bottom]:[9999,9999]};   // спрятано вместе с родителем — тоже «нигде»
 const q=s=>document.querySelector(s),log=q('#mlChat'),last=log.querySelector('.mlMsg:last-of-type'),lr=log.getBoundingClientRect();
 return {dock:box(q('.dock')),fab:box(q('#fab')),comp:box(q('#mlComp')),row:box(q('.mlCompRow')),app:box(q('.app')),title:box(q('#chatTitle')),meals:box(q('#chatMeals')),
  log:[lr.top,lr.bottom],last:last?box(last):null,end:log.scrollHeight-log.clientHeight-log.scrollTop,
  field:q('#mlText').getBoundingClientRect().height,inner:q('#mlText').scrollTop,
  hidden:q('#mlText').scrollHeight-q('#mlText').clientHeight-q('#mlText').scrollTop,
  focus:document.activeElement&&document.activeElement.id,kb:document.documentElement.className,state:HappyKeyboard.state()}}"""
HOME = "()=>document.querySelector('.dock').getBoundingClientRect().top"
# как возвращаются меню и круглая кнопка: насколько каждый виден и где стоит меню, каждые 16 мс
RETURN_LOG = """()=>{window.__back=[];const d=document.querySelector('.dock'),n=document.getElementById('fab'),t0=performance.now();
 const seen=e=>{const c=getComputedStyle(e);return c.visibility==='hidden'||c.display==='none'?0:+c.opacity};
 const id=setInterval(()=>{window.__back.push([seen(d),seen(d)*seen(n),d.getBoundingClientRect().top]);if(performance.now()-t0>1600)clearInterval(id)},16)}"""
FILL = """(n)=>{for(let i=1;i<=n;i++){D.msgs.push({id:'m'+(++D.seq),who:'me',kind:'text',text:'придуманное сообщение '+i});
 D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p>придуманный ответ '+i+'</p>'})}renderChat()}"""


def check(title, ok):
    checks.append((title, bool(ok)))


def touch_phone(browser, touch=True):
    ctx = browser.new_context(viewport={"width": 393, "height": SCREEN}, device_scale_factor=1, locale="ru-RU",
                              timezone_id="Europe/Moscow", has_touch=touch, is_mobile=touch)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    ctx.add_init_script(GUEST)
    libraries(ctx)
    return ctx


def open_meal(page):
    page.goto(BASE + MEAL + "index.html")
    return enter(page, "meal")


def open_chat(view, page, messages=12):
    view.evaluate("()=>{setChat('meal');go('chat')}")
    view.evaluate(FILL, messages)
    page.wait_for_timeout(900)
    # страница после загрузки ещё проявляется: своё место меню снимаем, когда оно видно целиком
    wait_for(page, lambda: view.evaluate("()=>+getComputedStyle(document.querySelector('.dock')).opacity>0.99"), 10, 100)


def samples(page, read, ms, step=40):
    """Что видно на экране каждые step мс: клавиатура выезжает около четверти секунды."""
    got = []
    for _ in range(ms // step):
        got.append(read())
        page.wait_for_timeout(step)
    return got


def type_lines(page, first, last):
    """Несколько коротких строк в строке ввода: Enter отправляет, перенос — Shift+Enter."""
    for i in range(first, last + 1):
        page.keyboard.type("строка %d" % i, delay=2)
        if i < last:
            page.keyboard.press("Shift+Enter")


with sync_playwright() as p:
    b = launch(p)

    # ── 1. Окно просмотра Claude: страницу поднимает само приложение ──
    ctx = touch_phone(b)
    ctx.route(lambda url: url.startswith(HOST), lambda route, request: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=HOST_HTML))
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    check("вход придуманным аккаунтом", open_meal(page))
    page.goto(HOST + "?src=" + BASE + MEAL + "index.html")
    frame = wait_for(page, lambda: next((f for f in page.frames if f != page.main_frame and MEAL in f.url), None), 10, 200)
    def ready():
        try:
            return frame.evaluate(APP_READY["meal"])
        except Exception:   # окно как раз открывается
            return False
    wait_for(page, ready, 20, 200)

    def on_screen():
        """Те же места, но на экране телефона: страницу двигает хозяин окна."""
        host, at = page.evaluate("()=>hostState()"), frame.evaluate(PLACES)
        lift = lambda pair: pair if pair is None or pair[0] >= AWAY else [host["wrapTop"] + pair[0], host["wrapTop"] + pair[1]]
        return {**at, **{k: lift(at[k]) for k in ("dock", "fab", "comp", "row", "app", "title", "meals", "log", "last")}, "keyboard": host["keyboardTop"], "pan": host["pan"]}

    open_chat(frame, page)
    home = on_screen()
    out["claude_home"] = home
    check("окно Claude: без клавиатуры меню внизу экрана, строка ввода над ним",
          abs(home["dock"][1] - (SCREEN - 8)) < 1 and home["row"][1] <= home["dock"][0] and home["keyboard"] >= SCREEN)
    frame.locator(TEXT).tap()
    track = samples(page, on_screen, 1200)
    opened_kb = on_screen()
    out["claude_keyboard"] = opened_kb
    check("окно Claude: приложение подняло страницу на высоту клавиатуры, а странице не сообщило",
          opened_kb["pan"] == KEYBOARD and opened_kb["state"]["window"] == WINDOW and opened_kb["state"]["visible"] == WINDOW)
    check("окно Claude: пока выезжает клавиатура, меню и круглая кнопка не видны ни на миг",
          all(s["dock"][0] >= AWAY and s["fab"][0] >= AWAY for s in track))
    check("окно Claude: строка ввода прямо над клавиатурой, зазор небольшой",
          0 <= opened_kb["keyboard"] - opened_kb["row"][1] <= 12 and abs(opened_kb["keyboard"] - (SCREEN - KEYBOARD)) < 1)
    check("окно Claude: переписка прокручена к последнему сообщению, оно над строкой ввода",
          opened_kb["end"] <= 2 and opened_kb["last"][1] <= opened_kb["comp"][0] + 1)
    page.screenshot(path=SHOTS + "meal_keyboard_claude.png")
    frame.evaluate("()=>toast('придуманная подсказка')")
    page.wait_for_timeout(400)
    tip = frame.evaluate("()=>{const r=document.querySelector('.toast').getBoundingClientRect(),c=document.querySelector('.mlCompRow').getBoundingClientRect();return [r.bottom,c.top]}")
    check("окно Claude: подсказка при клавиатуре встаёт над строкой ввода, а не поверх неё", tip[0] <= tip[1])
    page.keyboard.type("проверка")
    page.wait_for_timeout(2500)   # дольше любых ожиданий: меню не должно вернуться само, пока курсор в поле
    typed = on_screen()
    check("окно Claude: печатаем три секунды — меню всё так же скрыто", typed["dock"][0] >= AWAY and typed["pan"] == KEYBOARD)
    check("окно Claude: короткий текст — строка ввода в одну строку", abs(typed["field"] - home["field"]) < 1)
    frame.evaluate("()=>{const t=document.getElementById('mlText');t.value='';t.dispatchEvent(new Event('input',{bubbles:true}))}")
    type_lines(page, 1, 3)
    page.wait_for_timeout(500)
    grown = on_screen()
    out["claude_grow"] = {"one": home["field"], "three": grown["field"], "rowBottom": grown["row"][1], "keyboard": grown["keyboard"]}
    check("окно Claude: три строки — поле выросло, без прокрутки внутри", grown["field"] >= home["field"] + 30 and grown["hidden"] <= 2 and grown["inner"] == 0)
    check("окно Claude: выросшая строка ввода всё так же над клавиатурой, переписка — у последнего сообщения",
          0 <= grown["keyboard"] - grown["row"][1] <= 12 and grown["end"] <= 2 and grown["last"][1] <= grown["comp"][0] + 1)
    page.keyboard.press("Shift+Enter")
    type_lines(page, 4, 12)
    page.wait_for_timeout(500)
    full = on_screen()
    out["claude_grow_full"] = {"field": full["field"], "inner": full["inner"], "hidden": full["hidden"]}
    check("окно Claude: длинный текст — поле не выше 126, дальше прокрутка внутри, конец текста виден",
          full["field"] <= 126.5 and full["inner"] > 0 and full["hidden"] <= 12 and 0 <= full["keyboard"] - full["row"][1] <= 12)
    page.screenshot(path=SHOTS + "meal_keyboard_claude_long.png")
    page.keyboard.press("Enter")
    page.wait_for_timeout(900)
    sent = on_screen()
    out["claude_sent"] = {"field": sent["field"], "focus": sent["focus"], "end": sent["end"]}
    check("окно Claude: отправили — строка ввода снова в одну строку, курсор в поле, меню скрыто",
          abs(sent["field"] - home["field"]) < 1 and sent["focus"] == "mlText" and sent["dock"][0] >= AWAY)
    check("окно Claude: отправили — переписка у последнего сообщения", sent["end"] <= 2 and sent["last"][1] <= sent["comp"][0] + 1)
    page.keyboard.type("ещё одно")
    frame.locator("#mlMic").tap()   # кнопка «Отправить» курсор из поля не забирает
    page.wait_for_timeout(700)
    tapped = on_screen()
    check("окно Claude: отправили кнопкой — клавиатура остаётся, меню скрыто",
          tapped["focus"] == "mlText" and tapped["dock"][0] >= AWAY and tapped["pan"] == KEYBOARD)
    frame.evaluate(RETURN_LOG)
    frame.evaluate("()=>document.activeElement.blur()")
    track = samples(page, on_screen, 1400)
    after = on_screen()
    page.wait_for_timeout(400)
    back = frame.evaluate("()=>window.__back")
    out["claude_return"] = {"samples": len(back), "fab": back[-1][1], "dock": back[-1][0]}
    check("окно Claude: возврат — сначала проявляется меню, круглая кнопка только за ним",
          back[-1][0] >= 0.99 and back[-1][1] >= 0.99 and all(fab <= 0.02 or dock >= 0.99 for dock, fab, _ in back))
    check("окно Claude: возврат — меню не едет: внутри страницы оно всё время на одном месте",
          max(top for _, _, top in back) - min(top for _, _, top in back) < 1)
    # Астамур, 02.12.2026: «на какой-то момент его просто нет, и это смущает… чтобы уже начинался возврат футера» —
    # меню начинает проявляться, не дожидаясь, пока уедет клавиатура
    first = next((i for i, (dock, _, _) in enumerate(back) if dock > 0.02), None)
    out["claude_return"]["starts_ms"] = None if first is None else first * 16
    check("окно Claude: курсор ушёл — меню начинает проявляться не позже чем через 0,3 с", first is not None and first * 16 <= 300)
    check("окно Claude: клавиатура закрыта — меню и строка ввода на своих местах",
          abs(after["dock"][0] - home["dock"][0]) < 1 and abs(after["row"][1] - home["row"][1]) < 1 and after["pan"] == 0
          and "happy-kb" not in after["kb"])
    # ушли из приложения с открытой клавиатурой: по возвращении меню на месте, даже если телефон клавиатуру не вернул
    frame.locator(TEXT).tap()
    page.wait_for_timeout(700)
    frame.evaluate("()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))}")
    page.wait_for_timeout(300)
    frame.evaluate("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}")
    page.wait_for_timeout(1200)
    away = on_screen()
    check("окно Claude: ушли из приложения и вернулись — курсор убран, меню на месте",
          away["focus"] != "mlText" and abs(away["dock"][0] - home["dock"][0]) < 1)
    # чат закрыли, а курсор остался в поле: на iPhone кнопка курсор не забирает
    frame.locator(TEXT).tap()
    page.wait_for_timeout(700)
    frame.evaluate("()=>{document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.dataset.screen==='day'));document.body.classList.remove('chatOn','sheet')}")
    page.wait_for_timeout(2000)
    left = on_screen()
    check("окно Claude: экран закрыт с курсором в спрятанном поле — курсор убран, меню на месте",
          left["focus"] != "mlText" and abs(left["dock"][0] - home["dock"][0]) < 1 and left["pan"] == 0)
    ctx.close()

    # ── 2. Safari и значок «Домой»: клавиатура накрывает страницу, сжимается только видимая часть ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    open_meal(page)
    open_chat(page, page)
    home = page.evaluate(PLACES)
    edge = SCREEN - KEYBOARD
    def visible():
        """Места на экране: видимая часть сдвинута на visualViewport.offsetTop."""
        at, top = page.evaluate(PLACES), page.evaluate("()=>visualViewport.offsetTop")
        drop = lambda pair: pair if pair is None or pair[0] >= AWAY else [pair[0] - top, pair[1] - top]
        return {**at, **{k: drop(at[k]) for k in ("dock", "fab", "comp", "row", "app", "title", "meals", "log", "last")}}
    # Видимая часть сжимается и без курсора в поле: системный лист паролей, панели браузера, клавиатура, которая ещё
    # уходит, пока страница открывается заново. Экран при этом стоит как стоял (Астамур, 02.12.2026: «пляшет даже
    # смайлик загрузки»)
    page.evaluate("k=>__keyboard(k,200)", KEYBOARD)
    page.wait_for_timeout(400)
    idle = page.evaluate(PLACES)
    check("без курсора в поле: видимая часть сжалась — экран, меню и строка ввода стоят как стояли",
          abs(idle["app"][0] - home["app"][0]) < 1 and abs(idle["app"][1] - home["app"][1]) < 1 and abs(idle["dock"][0] - home["dock"][0]) < 1
          and abs(idle["row"][1] - home["row"][1]) < 1 and "happy-kb" not in idle["kb"]
          and page.evaluate("()=>!document.querySelector('.happy-kb-frame,.happy-kb-floor')"))
    page.evaluate("()=>__keyboard(0,0)")
    page.wait_for_timeout(300)
    page.locator(TEXT).tap()
    track = samples(page, visible, 250)            # клавиатура ещё выезжает, страница о ней не знает
    page.evaluate("k=>__keyboard(k,0)", KEYBOARD)
    track += samples(page, visible, 500)
    covered = visible()
    out["safari_cover"] = covered
    check("Safari: клавиатура выезжает — меню и круглая кнопка не видны ни на миг", all(s["dock"][0] >= AWAY and s["fab"][0] >= AWAY for s in track))
    check("Safari: экран занимает ровно видимую часть — заголовок скрыт, ряд приёмов у самого верха, низ у края клавиатуры",
          abs(covered["app"][0]) < 1 and abs(covered["app"][1] - edge) < 1 and covered["title"][0] >= AWAY and 0 <= covered["meals"][0] < 40)
    check("Safari: строка ввода прямо над клавиатурой, зазор 8", abs(edge - covered["row"][1] - 8) < 1.5)
    check("Safari: переписка занимает всё место до строки ввода и прокручена к последнему сообщению",
          covered["end"] <= 2 and covered["last"][1] <= covered["comp"][0] + 1 and covered["comp"][0] - covered["log"][1] <= 24)
    page.screenshot(path=SHOTS + "meal_keyboard_safari.png")
    page.evaluate("()=>toast('придуманная подсказка')")
    page.wait_for_timeout(400)
    tip = page.evaluate("()=>{const r=document.querySelector('.toast').getBoundingClientRect();return [r.top,r.bottom]}")
    check("Safari: подсказка при клавиатуре встаёт над строкой ввода, а не поверх неё", 0 <= tip[0] and tip[1] <= covered["row"][0])
    page.evaluate("k=>__keyboard(k,250)", KEYBOARD)   # телефон сдвинул видимую часть на 250
    page.wait_for_timeout(400)
    panned = visible()
    out["safari_pan"] = panned
    check("Safari: видимая часть сдвинута — экран снова ровно в ней: ряд приёмов сверху, строка ввода над клавиатурой",
          abs(panned["app"][0]) < 1 and abs(panned["app"][1] - edge) < 1 and panned["title"][0] >= AWAY and 0 <= panned["meals"][0] < 40
          and abs(edge - panned["row"][1] - 8) < 1.5 and panned["dock"][0] >= AWAY and panned["end"] <= 2)
    type_lines(page, 1, 8)
    page.wait_for_timeout(500)
    long = visible()
    check("Safari: длинный текст — поле не выше 126, строка ввода над клавиатурой, переписка у последнего сообщения",
          long["field"] <= 126.5 and long["inner"] > 0 and abs(edge - long["row"][1] - 8) < 1.5 and long["end"] <= 2
          and long["last"][1] <= long["comp"][0] + 1)
    page.keyboard.press("Enter")
    page.wait_for_timeout(900)
    sent = visible()
    check("Safari: отправили — одна строка, курсор в поле, переписка у последнего сообщения",
          abs(sent["field"] - home["field"]) < 1 and sent["focus"] == "mlText" and sent["end"] <= 2 and sent["last"][1] <= sent["comp"][0] + 1)
    page.evaluate("()=>{const l=document.getElementById('mlChat');l.scrollTop=40}")   # листаем старое — и печатаем: переписка не прыгает
    page.wait_for_timeout(200)
    page.keyboard.type("первая")
    page.keyboard.press("Shift+Enter")
    page.keyboard.type("вторая")
    page.wait_for_timeout(400)
    check("Safari: листаем старые сообщения и печатаем — переписка остаётся там, где читали",
          abs(page.evaluate("()=>document.getElementById('mlChat').scrollTop") - 40) < 2)
    page.evaluate("()=>{const t=document.getElementById('mlText');t.value='';t.dispatchEvent(new Event('input',{bubbles:true}))}")
    page.evaluate("()=>__keyboard(0,0)")              # клавиатуру закрыли, курсор остался в поле
    page.wait_for_timeout(1500)
    idle = visible()
    out["safari_keyboard_gone"] = idle
    check("Safari: клавиатуры нет — заголовок «Что съел» снова на своём месте", abs(idle["title"][0] - home["title"][0]) < 1)
    check("Safari: клавиатуры нет, курсор ещё в поле — меню и строка ввода на своих местах",
          idle["focus"] == "mlText" and abs(idle["dock"][0] - home["dock"][0]) < 1 and abs(idle["row"][1] - home["row"][1]) < 1
          and abs(idle["app"][1] - SCREEN) < 1)
    page.locator(TEXT).tap()                          # снова коснулись поля — клавиатура выезжает опять
    page.wait_for_timeout(200)
    page.evaluate("k=>__keyboard(k,250)", KEYBOARD)
    track = samples(page, visible, 600)
    check("Safari: снова коснулись поля — меню опять скрыто, строка ввода над клавиатурой",
          track[-1]["dock"][0] >= AWAY and abs(edge - track[-1]["row"][1] - 8) < 1.5)
    page.evaluate(RETURN_LOG)
    page.evaluate("()=>document.activeElement.blur()")   # курсор ушёл; о том, что клавиатура уехала, телефон сообщает позже
    track = samples(page, visible, 600)
    check("Safari: курсор ушёл — меню возвращается сразу, не дожидаясь, пока телефон сообщит, что клавиатура уехала",
          track[-1]["dock"][0] < AWAY and "happy-kb " not in track[-1]["kb"] + " ")
    page.evaluate("()=>__keyboard(0,0)")
    track = samples(page, visible, 900)
    back = page.evaluate("()=>window.__back")
    check("Safari: клавиатура уехала — меню на месте, круглая кнопка за ним",
          abs(visible()["dock"][0] - home["dock"][0]) < 1 and back[-1][1] >= 0.99 and all(fab <= 0.02 or dock >= 0.99 for dock, fab, _ in back)
          and all(s["dock"][0] >= AWAY or abs(s["dock"][0] - home["dock"][0]) < 1 for s in track))
    page.locator(TEXT).tap()                          # внешняя клавиатура: экранная не выезжает
    page.wait_for_timeout(1600)
    hard = visible()
    check("Safari: экранная клавиатура не выехала — меню на месте, хотя курсор в поле",
          hard["focus"] == "mlText" and abs(hard["dock"][0] - home["dock"][0]) < 1)
    ctx.close()

    # ── 2-26. Safari и значок на iOS 26 (пробы Астамура 02.12.2026): клавиатура сжимает и само окно («окно 365 · видно 365 ·
    #        сдвиг 330»), а когда уходит, окно возвращается сразу, видимая же часть ещё сообщает старые числа («окно 695 ·
    #        видно 365 · сдвиг 12»). В этот миг экран уже не должен быть сжат, а меню — пропадать ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    open_meal(page)
    open_chat(page, page)
    home = page.evaluate(PLACES)
    page.locator(TEXT).tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>{__window(522);__keyboard(330,330)}")
    page.wait_for_timeout(1100)
    up = visible()
    check("iOS 26: клавиатура сжала окно и видимую часть — экран ровно в видимой части, строка ввода над клавиатурой",
          abs(up["app"][0]) < 1 and abs(up["app"][1] - 522) < 1 and abs(522 - up["row"][1] - 8) < 1.5 and up["dock"][0] >= AWAY)
    page.evaluate("()=>{__window(0);__keyboard(330,12)}")   # клавиатура ушла: окно вернулось, видимая часть ещё «сжата»; курсор в поле
    page.wait_for_timeout(120)
    late = page.evaluate(PLACES)
    out["ios26_late_viewport"] = late
    check("iOS 26: окно вернулось раньше видимой части — экран сразу во всю высоту, полосы посреди экрана нет",
          abs(late["app"][0]) < 1 and abs(late["app"][1] - SCREEN) < 1
          and page.evaluate("()=>{const s=document.querySelector('.happy-kb-floor');return !s||innerHeight-s.getBoundingClientRect().bottom<1}"))
    page.wait_for_timeout(500)
    soon = page.evaluate(PLACES)
    check("iOS 26: клавиатура ушла, курсор ещё в поле — меню и строка ввода вернулись, не дожидаясь видимой части",
          abs(soon["dock"][0] - home["dock"][0]) < 1 and abs(soon["row"][1] - home["row"][1]) < 1 and "happy-kb " not in soon["kb"] + " ")
    page.evaluate("()=>__keyboard(0,0)")
    page.wait_for_timeout(400)
    done = page.evaluate(PLACES)
    check("iOS 26: видимая часть догнала — всё на своих местах", abs(done["app"][1] - SCREEN) < 1 and abs(done["dock"][0] - home["dock"][0]) < 1)
    # Значок на iOS 26: закреплённые слои телефон считает от другой высоты, чем сообщает странице, — экран встаёт выше
    # видимой части на высоту полосы с часами (проба Астамура 02.12.2026). Повторяем сдвигом слоя на 59 вверх.
    page.evaluate("()=>{const st=document.createElement('style');st.textContent='.app.happy-kb-frame{margin-top:-59px}';document.head.append(st)}")
    page.locator(TEXT).tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>{__window(522);__keyboard(330,330)}")
    page.wait_for_timeout(700)
    moved = visible()
    out["ios26_offset_layer"] = {"app": moved["app"], "meals": moved["meals"], "nudge": moved["state"]["nudge"]}
    check("iOS 26: слой встал мимо видимой части — модуль замечает и ставит его ровно в неё",
          abs(moved["app"][0]) < 1.5 and abs(moved["app"][1] - 522) < 1.5 and 0 <= moved["meals"][0] < 40 and abs(522 - moved["row"][1] - 8) < 1.5)
    page.evaluate("()=>{document.activeElement.blur();__window(0);__keyboard(0,0)}")
    page.wait_for_timeout(700)
    ctx.close()

    # ── 2а. Страницы с кнопками у низа — вход, профиль, цели (Астамур, 02.12.2026: «было ровно, а сейчас все кнопки
    #       наверх поднимаются»): под клавиатуру они не сжимаются и сами не прокручиваются, скрыто только меню ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    open_meal(page)
    page.evaluate("()=>{go('settings');document.querySelector('[data-hp=goals]').click()}")
    page.wait_for_timeout(900)
    SHEET = """()=>{const p=document.querySelector('#happy-screens .hs-page'),r=p.getBoundingClientRect();
     const sc=[...p.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+1&&/auto|scroll/.test(getComputedStyle(e).overflowY)).map(e=>e.scrollTop);
     return {top:r.top,bottom:r.bottom,scroll:sc,dock:getComputedStyle(document.querySelector('.dock')).visibility,fitted:p.classList.contains('happy-kb-frame')}}"""
    still = page.evaluate(SHEET)
    page.locator("#happy-screens input >> nth=1").tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>__keyboard(327,262)")          # телефон сам сдвинул видимую часть к полю
    page.wait_for_timeout(900)
    typing_goal = page.evaluate(SHEET)
    out["goals_page"] = {"до": still, "с клавиатурой": typing_goal}
    check("страница целей: при клавиатуре слой не сжимается и сам не прокручивается — кнопки у низа остаются на месте",
          abs(typing_goal["top"] - still["top"]) < 1 and abs(typing_goal["bottom"] - still["bottom"]) < 1
          and typing_goal["scroll"] == still["scroll"] and not typing_goal["fitted"])
    check("страница целей: меню при клавиатуре скрыто", typing_goal["dock"] == "hidden")
    ctx.close()

    # ── 2б. Значок на экране «Домой»: страница идёт под полосу с часами (безопасная зона сверху 59). При клавиатуре
    #       телефон сдвигает видимую часть, и безопасная зона у страницы обнуляется, хотя часы на месте (проба Астамура
    #       02.12.2026: окно 456, сдвиг 337, заголовок чата заехал под часы) ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    cdp = ctx.new_cdp_session(page)
    open_meal(page)
    cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": 59, "bottom": 34}})
    open_chat(page, page)
    rest = page.evaluate(PLACES)
    if rest["state"]["safeTop"] == 59:   # этот Chromium умеет подменять безопасную зону
        page.locator(TEXT).tap()
        page.wait_for_timeout(250)
        cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": 0, "bottom": 0}})
        page.evaluate("()=>__keyboard(396,396)")      # видно 456 внизу окна, сдвиг 396
        page.wait_for_timeout(600)
        icon = visible()
        out["home_icon"] = icon
        check("значок «Домой»: при клавиатуре экран начинается под полосой с часами: заголовок скрыт, ряд приёмов сразу под ней",
              abs(icon["app"][0] - 59) < 1 and icon["title"][0] >= AWAY and 59 <= icon["meals"][0] < 100 and abs(icon["app"][1] - 456) < 1)
        check("значок «Домой»: строка ввода над клавиатурой, переписка у последнего сообщения, меню скрыто",
              abs(456 - icon["row"][1] - 8) < 1.5 and icon["end"] <= 2 and icon["dock"][0] >= AWAY)
        page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
        cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": 59, "bottom": 34}})
        page.wait_for_timeout(1300)
        back_home = page.evaluate(PLACES)
        check("значок «Домой»: клавиатура ушла — экран и меню на своих местах",
              abs(back_home["app"][0]) < 1 and abs(back_home["dock"][0] - rest["dock"][0]) < 1 and abs(back_home["title"][0] - rest["title"][0]) < 1)
    else:
        out["home_icon"] = "безопасная зона в этом Chromium не подменяется — случай не проверен"
    ctx.close()

    # ── 2в. Цвет под страницей (Астамур, 02.12.2026: «бледно-бордовый фон, который сам Safari дорисовывает… выглядит
    #       ужасно»; «да, если при разных цветовых темах будет правильно работать»). Пока курсор в поле, у нижнего края
    #       видимой части лежит полоса цвета низа фона: по ней iPhone красит зону под страницей. Здесь сверяем цвет полосы
    #       с тем, что на самом деле нарисовано внизу страницы, — без темы и на каждой теме. Берёт ли телефон этот цвет,
    #       видно только на iPhone ──
    try:
        import io
        from PIL import Image
    except ImportError:
        Image = None
    if Image:
        ctx = touch_phone(b)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        page.add_init_script(FAKE_VIEWPORT)
        open_meal(page)
        themes = [["", "без темы"]] + page.evaluate("()=>HappyAppearance.themes.map(t=>[t.id,t.name])")
        off, floors = [], {}
        for theme, name in themes:
            page.evaluate("id=>{HappyAppearance.skin(id);setChat('meal');go('chat')}", theme)
            page.wait_for_timeout(300)
            page.locator(TEXT).tap()
            page.wait_for_timeout(200)
            page.evaluate("()=>__keyboard(327,327)")
            page.wait_for_timeout(300)
            strip = page.evaluate("""()=>{const s=document.querySelector('.happy-kb-floor'),r=s&&s.getBoundingClientRect();
             return s?{color:s.style.backgroundColor,bottom:r.bottom,width:r.width,height:r.height,
              page:document.documentElement.style.backgroundColor,
              top:document.elementFromPoint(196,innerHeight-2)===s}:null}""")
            # что нарисовано внизу страницы: всё, что лежит поверх фона, на миг прячем
            page.evaluate("()=>{const st=document.createElement('style');st.id='kbBare';st.textContent='body>*:not(.bg){visibility:hidden!important}';document.head.append(st)}")
            page.wait_for_timeout(60)
            shot = Image.open(io.BytesIO(page.screenshot())).convert("RGB")
            page.evaluate("()=>{document.getElementById('kbBare').remove();document.activeElement.blur();__keyboard(0,0)}")
            page.wait_for_timeout(650)
            drawn = [shot.getpixel((int(393 * x), SCREEN - 1)) for x in (0.1, 0.3, 0.5, 0.7, 0.9)]
            drawn = [round(sum(p[i] for p in drawn) / 5) for i in range(3)]
            said = [int(v) for v in __import__("re").findall(r"\d+", strip["color"])][:3] if strip else []
            gone = page.evaluate("()=>!document.querySelector('.happy-kb-floor')&&!document.documentElement.style.backgroundColor&&!document.body.style.backgroundColor")
            floors[name] = {"полоса": said, "нарисовано": drawn}
            if not (strip and len(said) == 3 and max(abs(a - c) for a, c in zip(said, drawn)) <= 3 and abs(strip["bottom"] - SCREEN) < 1
                    and strip["width"] == 393 and strip["height"] >= 11 and strip["top"] and strip["page"] == strip["color"] and gone):
                off.append(name)
        out["floor"] = floors
        check("цвет под страницей: без темы и на каждой из %d тем полоса и основной цвет страницы — цвета низа фона; полоса у нижнего края поверх экрана; после клавиатуры всё как было%s"
              % (len(themes) - 1, "" if not off else " — не так: " + ", ".join(off)), not off and len(themes) > 5)
        ctx.close()

    # ── 3. Встроенное окно другого приложения: клавиатура сжимает само окно ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_meal(page)
    open_chat(page, page)
    home = page.evaluate(PLACES)
    page.locator(TEXT).tap()
    page.wait_for_timeout(250)
    page.set_viewport_size({"width": 393, "height": SCREEN - KEYBOARD})
    track = samples(page, lambda: page.evaluate(PLACES), 700)
    shrunk = page.evaluate(PLACES)
    out["shrink"] = shrunk
    check("окно сжалось под клавиатуру — меню скрыто, строка ввода у нижнего края окна, переписка у последнего сообщения",
          all(s["dock"][0] >= AWAY for s in track) and abs(SCREEN - KEYBOARD - shrunk["row"][1] - 8) < 1.5 and shrunk["end"] <= 2)
    page.evaluate("()=>document.activeElement.blur()")
    page.set_viewport_size({"width": 393, "height": SCREEN})
    page.wait_for_timeout(1200)
    check("окно вернулось — меню и строка ввода на своих местах",
          abs(page.evaluate(HOME) - home["dock"][0]) < 1 and abs(page.evaluate(PLACES)["row"][1] - home["row"][1]) < 1)
    ctx.close()

    # ── 4. Компьютер: экранной клавиатуры нет ──
    ctx = touch_phone(b, touch=False)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_meal(page)
    open_chat(page, page)
    home = page.evaluate(PLACES)
    page.locator(TEXT).click()
    track = samples(page, lambda: page.evaluate(PLACES), 600)
    out["desktop"] = {"home": home["dock"], "now": track[-1]["dock"]}
    check("компьютер: курсор в поле — меню и строка ввода не двигаются",
          all(abs(s["dock"][0] - home["dock"][0]) < 1 and abs(s["row"][1] - home["row"][1]) < 1 for s in track))
    type_lines(page, 1, 3)
    page.wait_for_timeout(300)
    check("компьютер: строка ввода растёт с текстом", page.evaluate(PLACES)["field"] >= home["field"] + 30)
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("meal_keyboard", out, checks))
