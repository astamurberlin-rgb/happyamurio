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
from keyboard_host import *

out, errors, checks = {}, [], []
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
 const id=setInterval(()=>{window.__back.push([seen(d),seen(n),d.getBoundingClientRect().top]);if(performance.now()-t0>1600)clearInterval(id)},16)}"""   # меню, сам микрофон в нём, место меню
FILL = """(n)=>{for(let i=1;i<=n;i++){D.msgs.push({id:'m'+(++D.seq),who:'me',kind:'text',text:'придуманное сообщение '+i});
 D.msgs.push({id:'b'+(++D.seq),who:'bot',kind:'reply',html:'<p>придуманный ответ '+i+'</p>'})}renderChat()}"""


def check(title, ok):
    checks.append((title, bool(ok)))


def meal_phone(browser, touch=True):
    return touch_phone(browser, touch, with_libraries=True)


def open_meal(page):
    page.goto(BASE + MEAL + "index.html")
    return enter(page, "meal")


def open_chat(view, page, messages=12):
    view.evaluate("()=>{setChat('meal');go('chat')}")
    view.evaluate(FILL, messages)
    page.wait_for_timeout(900)
    # страница после загрузки ещё проявляется: своё место меню снимаем, когда оно видно целиком
    wait_for(page, lambda: view.evaluate("()=>+getComputedStyle(document.querySelector('.dock')).opacity>0.99"), 10, 100)


def type_lines(page, first, last):
    """Несколько коротких строк в строке ввода: Enter отправляет, перенос — Shift+Enter."""
    for i in range(first, last + 1):
        page.keyboard.type("строка %d" % i, delay=2)
        if i < last:
            page.keyboard.press("Shift+Enter")


with sync_playwright() as p:
    b = launch(p)

    # ── 1. Окно просмотра Claude: страницу поднимает само приложение ──
    ctx = meal_phone(b)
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
    # Астамур, 02.12.2026: «микрофончик позже сильно появляется… сперва меню и микрофон, потом диски»
    check("окно Claude: возврат — микрофон проявляется вместе с меню, без своей задержки",
          back[-1][0] >= 0.99 and all(fab >= 0.99 for dock, fab, _ in back if dock > 0.02))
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
    ctx = meal_phone(b)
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
    # Астамур, 03.12.2026 («Оставляем как есть», проба на iPhone): в чате экран не сжимается — переписка уходит под строку
    # ввода и клавиатуру, цвета под страницей нет.
    check("Safari: экран остаётся под клавиатурой целиком — заголовок скрыт, ряд приёмов у самого верха, полосы цвета нет",
          abs(covered["app"][0]) < 1 and abs(covered["app"][1] - home["app"][1]) < 1 and covered["title"][0] >= AWAY and 0 <= covered["meals"][0] < 40
          and abs(covered["log"][1] - home["app"][1]) < 40 and page.evaluate("()=>!document.querySelector('.happy-kb-frame,.happy-kb-floor')"))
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
    check("Safari: клавиатура уехала — меню на месте, микрофон вместе с ним",
          abs(visible()["dock"][0] - home["dock"][0]) < 1 and back[-1][1] >= 0.99 and all(fab >= 0.99 for dock, fab, _ in back if dock > 0.02)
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
    ctx = meal_phone(b)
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
    #       наверх поднимаются»): под клавиатуру они не сжимаются, скрыто только меню. С 04.12.2026 правило одно на все
    #       экраны и страницы: поле поднимает прокрутка внутри страницы (проверка 2д) ──
    ctx = meal_phone(b)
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
    check("страница целей: при клавиатуре слой не сжимается — кнопки у низа наверх не поднимаются",
          abs(typing_goal["top"] - still["top"]) < 1 and abs(typing_goal["bottom"] - still["bottom"]) < 1 and not typing_goal["fitted"])
    check("страница целей: меню при клавиатуре скрыто", typing_goal["dock"] == "hidden")
    ctx.close()

    # ── 2б. Значок на экране «Домой»: страница идёт под полосу с часами (безопасная зона сверху 59). При клавиатуре
    #       телефон сдвигает видимую часть, и безопасная зона у страницы обнуляется, хотя часы на месте (проба Астамура
    #       02.12.2026: окно 456, сдвиг 337, заголовок чата заехал под часы) ──
    ctx = meal_phone(b)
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
        ctx = meal_phone(b)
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
        check("цвет под страницей: без темы и на каждой из %d тем полоса и основной цвет страницы — цвета низа фона; полоса у нижнего края поверх экрана; после клавиатуры всё как было (телефон сдвинул страницу до упора, вернуть не вышло — прежний порядок)%s"
              % (len(themes) - 1, "" if not off else " — не так: " + ", ".join(off)), not off and len(themes) > 5)
        # Поверх главного экрана открыт слой со своим цветом (диалог с полем) — полосу не кладём и цвет страницы не
        # трогаем (Астамур, 02.12.2026, лист замеров в Sport: «странный синий зазор» — полоса цвета фона поперёк листа).
        page.evaluate("()=>{HappyAppearance.skin('');go('day');ask('Название','проба')}")
        page.wait_for_timeout(500)
        page.locator("#askInput").tap()
        page.wait_for_timeout(200)
        page.evaluate("()=>__keyboard(327,327)")
        page.wait_for_timeout(400)
        layer = page.evaluate("""()=>({strip:!!document.querySelector('.happy-kb-floor'),page:document.documentElement.style.backgroundColor,
          body:document.body.style.backgroundColor,kb:document.documentElement.className,dock:getComputedStyle(document.querySelector('.dock')).visibility})""")
        out["floor_layer"] = layer
        check("цвет под страницей: курсор в поле диалога поверх экрана — полосы нет, цвет страницы не тронут, меню скрыто",
              not layer["strip"] and not layer["page"] and not layer["body"] and "happy-kb" in layer["kb"] and layer["dock"] == "hidden")
        page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
        page.wait_for_timeout(400)
        ctx.close()

    # ── 2г. Экраны Meal остаются под клавиатурой целиком, как в Sport и Day (Астамур, 04.12.2026, снимок замеров тела:
    #       «На фото Meal как не должно быть… Важно привести все к единому виду»). Экраны помечены data-happy-kb-under:
    #       курсор ставит код с просьбой к телефону не подъезжать, строку с полем поднимает прокрутка внутри экрана;
    #       экран не обрезан по краю клавиатуры и полосы цвета под ним нет ──
    ctx = meal_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    page.add_init_script("""(()=>{const f=HTMLElement.prototype.focus;window.__focus=[];
     HTMLElement.prototype.focus=function(o){window.__focus.push(!!(o&&o.preventScroll));return f.apply(this,arguments)}})()""")
    open_meal(page)
    page.evaluate("()=>go('journal')")
    page.wait_for_timeout(400)
    page.locator(".happy-measurement-tabs button").nth(1).tap()
    page.wait_for_timeout(600)
    page.locator('.meal-measurements [data-hm="add"]').tap()
    page.wait_for_timeout(600)
    UNDER = """()=>{const a=document.activeElement,r=a&&a!==document.body?a.getBoundingClientRect():null,q=document.querySelector('.app').getBoundingClientRect(),s=document.querySelector('.screen.on');
     return {focus:a?(a.name||a.id||a.tagName):'',field:r?[r.top,r.bottom]:null,app:[Math.round(q.top),Math.round(q.bottom)],frames:document.querySelectorAll('.happy-kb-frame').length,
      scroll:Math.round(s.scrollTop),room:parseFloat(getComputedStyle(s).paddingBottom),strip:!!document.querySelector('.happy-kb-floor'),
      painted:!!document.documentElement.style.backgroundColor,asked:window.__focus.slice(),
      dock:getComputedStyle(document.querySelector('.dock')).visibility}}"""
    rest = page.evaluate(UNDER)
    # поле, которое без клавиатуры стоит ниже её края: его телефон толкнул бы вверх
    pick = page.evaluate("""()=>{const all=[...document.querySelectorAll('.hm-add .hm-in')];
      const i=all.findIndex(e=>e.getBoundingClientRect().top>560&&e.getBoundingClientRect().bottom<840);return i}""")
    field = page.locator(".hm-add .hm-in").nth(max(pick, 0))
    page.evaluate("()=>{window.__focus.length=0}")
    field.tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>__keyboard(330,0)")
    page.wait_for_timeout(900)
    typing = page.evaluate(UNDER)
    out["measure_under"] = {"поле": pick, "до": rest, "с клавиатурой": typing}
    check("замеры тела: экран остаётся под клавиатурой целиком — не обрезан по её краю, полосы цвета под ним нет",
          pick >= 0 and typing["app"] == rest["app"] and typing["frames"] == 0 and not typing["strip"] and not typing["painted"])
    check("замеры тела: курсор ставит код, строка с полем поднята над клавиатурой прокруткой внутри экрана, меню скрыто",
          typing["asked"] == [True] and typing["field"] and typing["field"][0] >= 0 and typing["field"][1] <= 522 - 15
          and typing["scroll"] > rest["scroll"] and typing["dock"] == "hidden")
    # Астамур, 04.12.2026, с iPhone: «когда прокручиваешь таблицу, когда открыта клавиатура… часть её пропадает, потом
    # появляется». Палец сдвигает видимую часть уже после того, как клавиатура встала: порядок на ходу не меняется —
    # экран не сжимается, место снизу то же. И когда курсор ушёл, а клавиатура ещё уезжает, экран по её краю не обрезан.
    WRAP = "()=>{const w=document.querySelector('.hm-grid-wrap');return [w.style.paddingBottom,w.scrollHeight]}"
    room = page.evaluate(WRAP)
    page.wait_for_timeout(1700)                                   # клавиатура давно встала
    moved = []
    for top in (60, 200, 330, 120, 0):
        page.evaluate("t=>__keyboard(330,t)", top)
        page.wait_for_timeout(150)
        moved.append([page.evaluate(UNDER), page.evaluate(WRAP)])
    out["measure_pan"] = [[m[0]["app"], m[0]["frames"], m[1]] for m in moved]
    check("замеры тела: видимую часть сдвигают пальцем — экран не сжимается, таблица не обрезается, место снизу то же",
          all(m[0]["app"] == rest["app"] and m[0]["frames"] == 0 and not m[0]["strip"] and m[1] == room for m in moved))
    page.evaluate("()=>{document.activeElement.blur()}")          # курсор ушёл, клавиатура ещё на экране
    leaving = []
    for _ in range(4):
        page.wait_for_timeout(120)
        leaving.append(page.evaluate(UNDER))
    check("замеры тела: курсор ушёл, клавиатура ещё уезжает — экран не обрезан по её краю",
          all(s["app"] == rest["app"] and s["frames"] == 0 for s in leaving))
    page.evaluate("()=>__keyboard(0,0)")
    page.wait_for_timeout(1500)
    after = page.evaluate(UNDER)
    check("замеры тела: клавиатура ушла — место снизу как было, меню на месте", after["room"] == rest["room"] and after["dock"] == "visible")
    ctx.close()

    # ── 2д. Страницы на весь экран (цели, профиль, вход) — тот же порядок, что у экранов (Астамур, 04.12.2026, снимок
    #       целей в Meal, обрезанных по краю клавиатуры: «Кое где нормально а кое где нет»): страницу телефон не толкает,
    #       курсор ставит код, поле поднято над клавиатурой прокруткой внутри страницы ──
    ctx = meal_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    page.add_init_script("""(()=>{const f=HTMLElement.prototype.focus;window.__focus=[];
     HTMLElement.prototype.focus=function(o){window.__focus.push(!!(o&&o.preventScroll));return f.apply(this,arguments)}})()""")
    open_meal(page)
    page.evaluate("()=>{go('settings');MealAccount.openGoals()}")
    page.wait_for_timeout(900)
    GOALS = """()=>{const s=document.querySelector('.hs-page[data-page="goals"] .hs-scroll'),a=document.activeElement,r=a&&a!==document.body?a.getBoundingClientRect():null,q=s.getBoundingClientRect();
     return {focus:a?(a.name||a.id||a.tagName):'',field:r?[r.top,r.bottom]:null,page:[Math.round(q.top),Math.round(q.bottom)],scroll:Math.round(s.scrollTop),
      room:parseFloat(getComputedStyle(s).paddingBottom),y:scrollY,asked:window.__focus.slice()}}"""
    rest = page.evaluate(GOALS)
    page.evaluate("()=>{window.__focus.length=0}")
    page.locator('.hs-page[data-page="goals"] input[name="calories"]').tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>__keyboard(330,0)")
    page.wait_for_timeout(900)
    typing = page.evaluate(GOALS)
    out["goals_under"] = {"до": rest, "с клавиатурой": typing}
    check("цели: страница остаётся под клавиатурой целиком, курсор ставит код, поле «Калории» видно над клавиатурой",
          typing["page"] == rest["page"] and typing["asked"][:1] == [True] and typing["focus"] == "calories"
          and typing["field"] and typing["field"][0] >= 0 and typing["field"][1] <= 522 - 15 and typing["room"] > rest["room"])
    page.evaluate("()=>{document.activeElement.blur();__keyboard(0,0)}")
    page.wait_for_timeout(1500)
    check("цели: клавиатура ушла — место снизу как было", page.evaluate(GOALS)["room"] == rest["room"])
    ctx.close()

    # ── 3. Встроенное окно другого приложения: клавиатура сжимает само окно ──
    ctx = meal_phone(b)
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
    ctx = meal_phone(b, touch=False)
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
