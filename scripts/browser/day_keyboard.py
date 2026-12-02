"""Клавиатура телефона в Day — общий код shared/happy-keyboard.js (с Day 62.10 вместо прежнего day-keyboard.js).

Астамур, 02.12.2026, снимок Day со значка на iOS 26: коснулся «Свой тег» — теги уехали к низу, сверху пусто, под страницей
системная полоса. Прежний код сжимал и прокручивал экран по числам, которые iOS 26 сообщает иначе. Теперь: курсор в поле —
меню, микрофон, диск «Сохранить» и колесо разделов скрыты и не ездят; экран занимает ровно видимую часть; поле подтянуто
ровно настолько, чтобы его было видно; клавиатура ушла — всё на своих местах, сначала меню, за ним диск.

Настоящей клавиатуры iPhone в облаке нет — сценарий повторяет то, что телефон делает со страницей (keyboard_host.py):
Safari и значок на iOS 26, окно просмотра Claude, компьютер. Только придуманные записи. Последнее слово — за iPhone."""
from common import *
from keyboard_host import *

out, errors, checks = {}, [], []
NOTE = "#wheelNote"
PLACES = """()=>{const seen=e=>{const c=getComputedStyle(e);return c.visibility!=='hidden'&&c.display!=='none'&&+c.opacity>0.02};
 const box=(e)=>{if(!e||!seen(e))return [9999,9999];const r=e.getBoundingClientRect();return r.width||r.height?[r.top,r.bottom]:[9999,9999]};
 const q=s=>document.querySelector(s),a=document.activeElement,ar=a&&a!==document.body?a.getBoundingClientRect():null;
 const scroller=q('.screen.on');
 return {dock:box(q('.dock')),fab:box(q('#fab')),disc:box(q('#nowSave')),app:box(q('.app')),
  field:ar?[ar.top,ar.bottom]:null,focus:a?(a.id||a.className||a.tagName):'',scroll:scroller?scroller.scrollTop:0,
  kb:document.documentElement.className,state:HappyKeyboard.state()}}"""
RETURN_LOG = """()=>{window.__back=[];const d=document.querySelector('.dock'),n=document.getElementById('nowSave'),t0=performance.now();
 const seen=e=>{if(!e)return -1;const c=getComputedStyle(e);return c.visibility==='hidden'||c.display==='none'?0:+c.opacity};
 const rising=()=>!!n&&n.getAnimations().some(a=>a.animationName==='saveDiskRise'&&a.playState==='running');
 window.__disc={dirty:!!n&&n.dataset.dirty==='true',rise:!!n&&getComputedStyle(n).animationName.includes('saveDiskRise'),moves:[]};
 const id=setInterval(()=>{window.__back.push([seen(d),seen(n),d.getBoundingClientRect().top]);
  if(n)window.__disc.moves.push([n.getBoundingClientRect().top,rising()]);if(performance.now()-t0>1600)clearInterval(id)},16)}"""


def check(title, ok):
    checks.append((title, bool(ok)))


def open_day(page):
    page.goto(BASE + DAY_STORE + "index.html")
    return enter(page, "day")


def open_section(view, page):
    view.evaluate("()=>{curDate=todayISO();SelfCare.openSection('am')}")
    page.wait_for_timeout(900)
    wait_for(page, lambda: view.evaluate("()=>+getComputedStyle(document.querySelector('.dock')).opacity>0.99"), 10, 100)


with sync_playwright() as p:
    b = launch(p)

    # ── 1. Safari и значок на iOS 26: клавиатура сжимает и окно, и видимую часть; «Свой тег» со снимка Астамура ──
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.add_init_script(FAKE_VIEWPORT)
    check("вход придуманным аккаунтом", open_day(page))
    open_section(page, page)
    home = page.evaluate(PLACES)
    def visible():
        at, top = page.evaluate(PLACES), page.evaluate("()=>visualViewport.offsetTop")
        drop = lambda pair: pair if pair is None or pair[0] >= AWAY else [pair[0] - top, pair[1] - top]
        return {**at, **{k: drop(at[k]) for k in ("dock", "fab", "disc", "app", "field")}}
    # видимая часть сжалась без курсора в поле (системный лист, панели браузера) — экран стоит как стоял
    page.evaluate("()=>__keyboard(327,200)")
    page.wait_for_timeout(400)
    idle = page.evaluate(PLACES)
    check("без курсора в поле: видимая часть сжалась — экран, меню и диск стоят как стояли",
          abs(idle["app"][0] - home["app"][0]) < 1 and abs(idle["app"][1] - home["app"][1]) < 1 and abs(idle["dock"][0] - home["dock"][0]) < 1
          and idle["scroll"] == home["scroll"] and "happy-kb" not in idle["kb"])
    page.evaluate("()=>__keyboard(0,0)")
    page.wait_for_timeout(300)
    tag = page.evaluate("()=>{const r=document.querySelector('.screen.on [data-newtag]').getBoundingClientRect();return [r.top,r.bottom]}")
    page.locator(".screen.on [data-newtag]").tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>{__window(522);__keyboard(330,330)}")      # окно 522, видно 522 внизу страницы
    track = samples(page, visible, 900)
    typing = visible()
    out["tag_field"] = {"до": home, "кнопка": tag, "с клавиатурой": typing}
    check("«Свой тег»: появилось поле, курсор в нём", "dp-tagin" in typing["focus"])
    check("«Свой тег»: меню, микрофон и диск «Сохранить» при клавиатуре не видны ни на миг",
          all(s["dock"][0] >= AWAY and s["fab"][0] >= AWAY and s["disc"][0] >= AWAY for s in track))
    check("«Свой тег»: экран занимает ровно видимую часть — сверху не пусто, снизу не обрезано",
          abs(typing["app"][0]) < 1 and abs(typing["app"][1] - 522) < 1)
    need = max(0, tag[1] - (522 - 16))    # на сколько поле было ниже видимой части (с отступом 16)
    check("«Свой тег»: поле видно над клавиатурой, экран подтянут ровно настолько, насколько нужно",
          typing["field"] and typing["field"][0] >= 0 and typing["field"][1] <= 522 and abs((typing["scroll"] - home["scroll"]) - need) <= 12)
    page.screenshot(path=SHOTS + "day_keyboard_tag.png")
    page.keyboard.type("придуманный")
    page.evaluate(RETURN_LOG)
    page.evaluate("()=>{document.activeElement.blur();__window(0);__keyboard(330,12)}")   # окно вернулось раньше видимой части
    page.wait_for_timeout(250)
    late = page.evaluate(PLACES)
    check("клавиатура уходит: окно вернулось раньше видимой части — экран сразу во всю высоту",
          abs(late["app"][0]) < 1 and abs(late["app"][1] - SCREEN) < 1)
    page.evaluate("()=>__keyboard(0,0)")
    page.wait_for_timeout(1300)
    back = page.evaluate("()=>window.__back")
    after = page.evaluate(PLACES)
    check("клавиатура ушла: меню на своём месте, диск «Сохранить» проявляется только за ним",
          abs(after["dock"][0] - home["dock"][0]) < 1 and back[-1][0] >= 0.99 and all(disc <= 0.02 or dock >= 0.99 for dock, disc, _ in back)
          and max(top for _, _, top in back) - min(top for _, _, top in back) < 1)
    first = next((i for i, (dock, _, _) in enumerate(back) if dock > 0.02), None)
    check("клавиатура ушла: меню начинает проявляться не позже чем через 0,3 с", first is not None and first * 16 <= 300)
    # поле в верхней части экран не двигает
    page.evaluate("()=>{document.querySelector('.screen.on').scrollTop=0}")
    top_field = page.evaluate("s=>{const f=document.querySelector(s),r=f&&f.getBoundingClientRect();return r?[r.top,r.bottom]:null}", NOTE)
    if top_field and top_field[1] < 480:
        before = page.evaluate(PLACES)["scroll"]
        page.locator(NOTE).tap()
        page.wait_for_timeout(250)
        page.evaluate("()=>{__window(522);__keyboard(330,330)}")
        page.wait_for_timeout(700)
        check("поле выше клавиатуры: экран не прокручивается", abs(page.evaluate(PLACES)["scroll"] - before) < 2)
        page.evaluate("()=>{document.activeElement.blur();__window(0);__keyboard(0,0)}")
        page.wait_for_timeout(700)
    # Астамур, 02.12.2026: «диск в Day выезжает дважды». Диск уже на экране (после своего тега есть несохранённое), у него
    # своё появление выездом; возврат после клавиатуры его заменял, и по окончании возврата выезд запускался заново.
    page.locator(".screen.on [data-newtag]").tap()
    page.wait_for_timeout(250)
    page.evaluate("()=>{__window(522);__keyboard(330,330)}")
    page.wait_for_timeout(700)
    page.evaluate(RETURN_LOG)
    page.evaluate("()=>{document.activeElement.blur();__window(0);__keyboard(0,0)}")
    page.wait_for_timeout(1800)
    disc, back = page.evaluate("()=>window.__disc"), page.evaluate("()=>window.__back")
    tops = [t for t, _ in disc["moves"]]
    out["disc_return"] = {"dirty": disc["dirty"], "rise": disc["rise"], "top": [min(tops), max(tops)], "opacity": [back[0][1], back[-1][1]]}
    check("клавиатура ушла: диск «Сохранить» проявляется на месте один раз — свой выезд заново не запускается",
          disc["dirty"] and disc["rise"] and not any(r for _, r in disc["moves"]) and max(tops) - min(tops) < 1
          and back[0][1] <= 0.02 and back[-1][1] >= 0.99 and all(b[1] >= a[1] - 0.01 for a, b in zip(back, back[1:])))
    ctx.close()

    # ── 2. Окно просмотра Claude: страницу поднимает само приложение и ей не сообщает ──
    ctx = touch_phone(b)
    ctx.route(lambda url: url.startswith(HOST), lambda route, request: route.fulfill(status=200, content_type="text/html; charset=utf-8", body=HOST_HTML))
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_day(page)
    page.goto(HOST + "?src=" + BASE + DAY_STORE + "index.html")
    frame = wait_for(page, lambda: next((f for f in page.frames if f != page.main_frame and DAY_STORE in f.url), None), 10, 200)
    def ready():
        try:
            return frame.evaluate(APP_READY["day"])
        except Exception:   # окно как раз открывается
            return False
    wait_for(page, ready, 20, 200)
    open_section(frame, page)
    home = frame.evaluate(PLACES)
    frame.locator(NOTE).tap()
    track = samples(page, lambda: frame.evaluate(PLACES), 1200)
    page.keyboard.type("проверка")
    page.wait_for_timeout(2500)   # дольше любых ожиданий: меню не должно вернуться само, пока курсор в поле
    typed = frame.evaluate(PLACES)
    check("окно Claude: курсор в заметке — меню и диск «Сохранить» не видны ни на миг и не возвращаются, пока курсор в поле",
          all(s["dock"][0] >= AWAY and s["disc"][0] >= AWAY for s in track) and typed["dock"][0] >= AWAY and typed["disc"][0] >= AWAY)
    frame.evaluate("()=>document.activeElement.blur()")
    page.wait_for_timeout(1400)
    after = frame.evaluate(PLACES)
    check("окно Claude: курсор ушёл — меню и диск на своих местах",
          abs(after["dock"][0] - home["dock"][0]) < 1 and abs(after["disc"][0] - home["disc"][0]) < 1 and "happy-kb" not in after["kb"])
    ctx.close()

    # ── 3. Компьютер: экранной клавиатуры нет ──
    ctx = touch_phone(b, touch=False)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    open_day(page)
    open_section(page, page)
    home = page.evaluate(PLACES)
    page.locator(NOTE).click()
    track = samples(page, lambda: page.evaluate(PLACES), 600)
    check("компьютер: курсор в поле — меню и диск не двигаются и не пропадают",
          all(abs(s["dock"][0] - home["dock"][0]) < 1 and abs(s["disc"][0] - home["disc"][0]) < 1 for s in track))
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("day_keyboard", out, checks))
