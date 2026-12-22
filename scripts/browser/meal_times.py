"""Meal 27.4 (проверяется на актуальном выпуске Meal — common.MEAL): время продукта и время приёма. Один телефон, придуманный аккаунт, касания как на телефоне.
В «Корректировке» нажал на поле времени и набрал новое поверх старого — время принято; продукт стал раньше всех —
время всего приёма сдвинулось на него (раздел, главный экран, сводка для Day, Day); продукт позже — время приёма не
меняется; напиток раньше еды приём не открывает; время всего приёма набирается так же и проставляется всем продуктам; кнопка «Выбрать»: отмеченные записи переносятся в другой приём с новым временем, удаляются разом и возвращаются. Meal не закрывали с вечера — утром экран и счётчик сами в новом дне; выбранная руками дата и открытый приём новый день ждут.
Только придуманные записи."""
from common import *

out, errors, requests, checks = {}, [], [], []


def check(title, ok):
    checks.append((title, bool(ok)))


with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, locale="ru-RU", timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    meal = ctx.new_page()
    meal.on("pageerror", lambda e: errors.append("meal: " + str(e)[:300]))
    meal.goto(BASE + MEAL + "index.html")
    check("вход придуманным аккаунтом", enter(meal))
    meal.wait_for_timeout(1500)
    meal.evaluate("""()=>{const fid=Object.keys(FOODS).find(k=>FOODS[k]&&FOODS[k].k>50&&!isDrink(k));const drink=Object.keys(FOODS).find(k=>isDrink(k));
      const e=day(curDate);e.items.push({id:'tA',sec:'pm',fid,q:100,u:'г',g:100,t:'13:00'},{id:'tB',sec:'pm',fid,q:50,u:'г',g:50,t:'13:30'});
      if(drink)e.items.push({id:'tC',sec:'pm',fid:drink,q:1,u:'г',g:200,t:'13:10'});save();openSec('pm')}""")
    meal.wait_for_timeout(600)
    SEC = "()=>document.getElementById('secTimeText').textContent"
    ITEMS = "()=>JSON.parse(JSON.stringify(day(curDate).items.filter(x=>x.sec==='pm').map(x=>({id:x.id,t:x.t,tm:x.tm||0}))))"
    SUMMARY = "()=>{const d=MealData.store.doc('summary').get(todayISO());return d&&d.sec&&d.sec.pm?{t:d.sec.pm.t,t0:d.sec.pm.t0}:null}"
    check("время приёма — первый продукт (13:00, не последний 13:30)", meal.evaluate(SEC) == "13:00")

    def correct(item, digits):
        meal.locator('[data-id="%s"] [data-act="open"]' % item).click()
        meal.wait_for_timeout(400)
        meal.locator('[data-id="%s"] [data-act="info"]' % item).click()
        meal.wait_for_timeout(600)
        field = meal.locator('#mcCorrectionTime')
        before = field.input_value()
        field.tap()
        meal.keyboard.type(digits, delay=60)
        typed = field.input_value()
        meal.click('#mcCorrectionSave')
        meal.wait_for_timeout(700)
        return before, typed, meal.evaluate("()=>document.getElementById('mcCorrectionError')?.textContent||''")

    # ── 1. Продукт раньше всех: 13:30 → 12:15, набираем поверх, не стирая ──
    before, typed, err = correct("tB", "1215")
    out["correction_1"] = {"before": before, "typed": typed, "error": err}
    check("поле принимает набор поверх старого времени", before == "13:30" and typed == "12:15" and not err)
    items = meal.evaluate(ITEMS)
    out["items_1"] = items
    check("у продукта 12:15, отмечено как ручное", any(x["id"] == "tB" and x["t"] == "12:15" and x["tm"] for x in items))
    check("время всего приёма сдвинулось на 12:15", meal.evaluate(SEC) == "12:15")
    meal.wait_for_timeout(600)
    out["summary_1"] = meal.evaluate(SUMMARY)
    check("в сводке для Day время приёма 12:15", out["summary_1"] and out["summary_1"]["t"] == "12:15" and out["summary_1"]["t0"] == "12:15")

    # ── 2. Продукт позже — время приёма не меняется ──
    before, typed, err = correct("tA", "1400")
    check("продукт позже (14:00) — время приёма остаётся 12:15", typed == "14:00" and not err and meal.evaluate(SEC) == "12:15")

    # ── 3. Напиток раньше еды приём не открывает ──
    has_drink = any(x["id"] == "tC" for x in meal.evaluate(ITEMS))
    if has_drink:
        before, typed, err = correct("tC", "1100")
        check("напиток в 11:00 — время приёма по еде, 12:15", typed == "11:00" and not err and meal.evaluate(SEC) == "12:15")

    # ── 4. Время всего приёма: набор поверх и проставление всем продуктам ──
    meal.click('#secTimeButton')
    meal.wait_for_timeout(500)
    field = meal.locator('#mealTimeInput')
    out["dialog_before"] = field.input_value()
    meal.evaluate("()=>{const i=document.getElementById('mealTimeInput');i.setSelectionRange(i.value.length,i.value.length)}")
    meal.keyboard.type("1205", delay=60)
    out["dialog_typed"] = field.input_value()
    meal.click('#mealTimeSave')
    meal.wait_for_timeout(700)
    items = meal.evaluate(ITEMS)
    check("время приёма в окне — первый продукт, 12:15", out["dialog_before"] == "12:15")
    check("время всего приёма набирается поверх и ставится всем: 12:05", out["dialog_typed"] == "12:05" and all(x["t"] == "12:05" for x in items) and meal.evaluate(SEC) == "12:05")
    meal.evaluate("()=>{go('day');renderDay()}")
    meal.wait_for_timeout(400)
    out["day_row"] = meal.evaluate("()=>document.querySelector('[data-sec=\"pm\"] small')?.textContent||''")
    check("на главном экране Meal у обеда 12:05", out["day_row"].endswith("12:05"))

    # ── 4б. Меню «⋯»: перенести записи приёма в другой приём и поставить им время (07.12.2026) ──
    meal.evaluate("()=>{const e=day(curDate),fid=e.items.find(x=>x.sec==='pm').fid;e.items.push({id:'tD',sec:'dn',fid,q:80,u:'г',g:80,t:'18:40'},{id:'tE',sec:'dn',fid,q:60,u:'г',g:60,t:'18:41'},{id:'tF',sec:'dn',fid,q:40,u:'г',g:40,t:'18:42'});save();openSec('dn')}")
    meal.wait_for_timeout(500)
    check("у приёма текстовая кнопка «Выбрать», «⋯» нет", meal.evaluate("()=>document.getElementById('secSelect').textContent==='Выбрать'&&!document.getElementById('secMenu')"))
    meal.click('#secSelect')
    meal.wait_for_timeout(300)
    check("в режиме выбора ничего не отмечено, кнопки панели не нажать", meal.evaluate("()=>[...document.querySelectorAll('#secSelBar button')].every(b=>b.disabled)"))
    meal.locator('.mlItem[data-id="tD"]').click()
    meal.locator('.mlItem[data-id="tE"]').click()
    meal.wait_for_timeout(200)
    meal.click('[data-sel-act="move"]')
    meal.wait_for_timeout(500)
    SAVE = "()=>document.querySelector('.mc-move-sheet [data-hs=save]').disabled"
    WHEEL = """([i,label])=>{const w=document.querySelectorAll('.mc-move-wheels .hs-wheel')[i];const cur=()=>w.querySelector('.hs-on').textContent;
      const opts=[...w.querySelectorAll('.hs-wheel-option')].map(n=>n.textContent);const k=e=>w.dispatchEvent(new KeyboardEvent('keydown',{key:e,bubbles:true}));
      for(let n=0;n<80&&cur()!==label;n++)k(opts.indexOf(label)>opts.indexOf(cur())?'ArrowDown':'ArrowUp');return cur()}"""
    check("окно «Перенести» с тремя барабанами: приём, часы, минуты", meal.evaluate("()=>document.querySelector('.mc-move-sheet .hs-sheet-title').textContent==='Перенести'&&document.querySelectorAll('.mc-move-wheels .hs-wheel').length===3"))
    check("пока ничего не поменял, «Перенести» не нажать", meal.evaluate(SAVE))
    meal.evaluate("()=>{const e=day(curDate);e.items.push({id:'tG',sec:'am',fid:e.items[0].fid,q:50,u:'г',g:50,t:'09:10'});save()}")
    meal.evaluate(WHEEL, [0, "Обед"]); meal.evaluate(WHEEL, [1, "08"]); meal.evaluate(WHEEL, [2, "00"])
    check("обед раньше завтрака (08:00 < 09:10) — перенос запрещён, предложен завтрак", meal.evaluate(SAVE) and meal.evaluate("()=>/не раньше 09:10/.test(document.querySelector('.mc-move-error').textContent)&&document.querySelector('[data-tip]')?.textContent==='Записать в «Завтрак»'"))
    meal.evaluate(WHEEL, [1, "13"]); meal.evaluate(WHEEL, [2, "30"])
    meal.click('.mc-move-sheet [data-hs="save"]')
    meal.wait_for_timeout(700)
    moved = meal.evaluate("()=>day(curDate).items.filter(x=>['tD','tE','tF'].includes(x.id)).map(x=>[x.id,x.sec,x.t])")
    out["moved"] = moved
    check("отмеченные ушли в обед с 13:30, снятая осталась в ужине", sorted(moved) == [["tD", "pm", "13:30"], ["tE", "pm", "13:30"], ["tF", "dn", "18:42"]])
    check("после переноса открыт обед", meal.evaluate("()=>SECK") == "pm" and meal.evaluate("()=>document.getElementById('secName').textContent") == "Обед")
    # удалить несколько сразу и вернуть
    meal.evaluate("()=>openSec('pm')")
    meal.click('#secSelect'); meal.wait_for_timeout(300)
    meal.locator('.mlItem[data-id="tD"]').click(); meal.locator('.mlItem[data-id="tE"]').click(); meal.wait_for_timeout(200)
    meal.click('[data-sel-act="delete"]'); meal.wait_for_timeout(500)
    check("«Удалить» убирает обе отмеченные записи сразу", meal.evaluate("()=>day(curDate).items.filter(x=>['tD','tE'].includes(x.id)).length") == 0)
    meal.evaluate("()=>document.querySelector('#toast button')?.click()"); meal.wait_for_timeout(400)
    check("«Вернуть» возвращает обе", meal.evaluate("()=>day(curDate).items.filter(x=>['tD','tE'].includes(x.id)).length") == 2)
    meal.evaluate("()=>{day(curDate).items=day(curDate).items.filter(x=>!['tD','tE','tF','tG'].includes(x.id));save();renderSec()}")

    # ── 5. Day видит то же время ──
    dayp = ctx.new_page()
    dayp.on("pageerror", lambda e: errors.append("day: " + str(e)[:300]))
    dayp.goto(BASE + DAY + "index.html")
    enter(dayp, "day")
    dayp.wait_for_timeout(1500)
    out["day_start"] = dayp.evaluate("()=>secTime(todayISO(),'pm')")
    check("в Day начало обеда 12:05 из Meal", out["day_start"] and out["day_start"]["t"] == "12:05" and out["day_start"]["src"] == "meal")

    # ── 6. Новый день сам (Астамур 22.12.2026): Meal не закрывали с вечера — утром запись идёт в новый день ──
    import datetime
    ctx2 = b.new_context(viewport={"width": 393, "height": 852}, locale="ru-RU", timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx2.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx2)
    nd = ctx2.new_page()
    nd.on("pageerror", lambda e: errors.append("meal-new-day: " + str(e)[:300]))
    nd.clock.install(time=datetime.datetime.fromisoformat("2026-12-21T22:30:00+03:00"))
    nd.goto(BASE + MEAL + "index.html")
    enter(nd)
    nd.wait_for_timeout(1500)
    DATE = "()=>[curDate,document.getElementById('dateText').textContent]"
    def morning(iso):
        nd.clock.set_system_time(datetime.datetime.fromisoformat(iso + "T08:10:00+03:00")); nd.clock.run_for(31000)
        nd.evaluate("()=>document.dispatchEvent(new Event('visibilitychange'))"); nd.wait_for_timeout(300)
    morning("2026-12-22")
    out["new_day"] = nd.evaluate(DATE)
    check("утром экран сам перешёл на новый день", out["new_day"] == ["2026-12-22", "22 декабря"])
    out["new_day_tap"] = nd.evaluate("()=>{const k=DB.taps[0].k;tapAdd(k);const x=day('2026-12-22').items.filter(i=>i.tap===k);return {n:x.length,t:x[0]&&x[0].t,old:day('2026-12-21').items.length}}")
    check("счётчик пишет в новый день со временем 08:10", out["new_day_tap"]["n"] == 1 and out["new_day_tap"]["t"] == "08:10" and out["new_day_tap"]["old"] == 0)
    nd.evaluate("()=>{const i=document.getElementById('dateBtn');i.value='2026-12-20';i.dispatchEvent(new Event('change'))}")
    morning("2026-12-23")
    check("выбранную руками дату новый день не трогает", nd.evaluate(DATE)[0] == "2026-12-20")
    nd.evaluate("()=>{const i=document.getElementById('dateBtn');i.value='2026-12-23';i.dispatchEvent(new Event('change'));openSec('dn')}")
    morning("2026-12-24")
    check("пока открыт приём, день не меняется", nd.evaluate(DATE)[0] == "2026-12-23")
    nd.evaluate("()=>closeSheet()"); nd.clock.run_for(31000); nd.wait_for_timeout(300)
    check("закрыл приём — перешёл на новый день", nd.evaluate(DATE)[0] == "2026-12-24")
    ctx2.close()

    out["errors"] = errors
    check("ошибок на страницах нет", not errors)
    b.close()

sys.exit(finish("meal_times", out, checks))
