"""Журнал Meal считает из еды вещества, которые каталоги отдают «своим» свойством (решение Астамура 02.12.2026):
кофеин, теобромин, холин, селен, трансжиры, ликопин, лютеин, фитостерины, ниациновый эквивалент. Один телефон,
придуманный аккаунт, каталоги — из ветки каталогов этого репозитория (HAPPY_LIBRARIES_REF).
В дневнике: эспрессо, тёмный шоколад и бразильский орех USDA, чай сэнтя MEXT, хлеб BLS. Проверяется: строки журнала
«Кофеин», «Теобромин», «Селен» — числа базы на порцию; внизу, в «Пользовательских свойствах», тех же веществ нет
по-английски; карточка шоколада показывает «Кофеин» строкой в своей группе; калории и БЖУ продукта BLS — числа базы
без округления. Американо («Домашние блюда» 1.2) проверяется, только если он есть в каталоге. Без ошибок на странице.
Кофеин напитков немецкой базы («Домашние блюда» 1.3, блок more: кофе 40 мг, чёрный чай 20 мг и 2 мг теобромина на 100 г,
травяной чай 0, у кофе по-турецки числа нет) проверяется, только если блок есть в каталоге."""
from common import *

out, errors, checks = {}, [], []
ESPRESSO, CHOCOLATE, BRAZIL, SENCHA, BREAD = "usda:171891", "usda:170273", "usda:170569", "mext:16037", "bls:B121000"
ITEMS = [[ESPRESSO, 60], [CHOCOLATE, 30], [BRAZIL, 10], [SENCHA, 200], [BREAD, 60]]


def check(title, ok):
    checks.append((title, bool(ok)))


def near(a, b, tol=0.05):
    return a is not None and abs(a - b) <= tol


with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, locale="ru-RU", timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    meal = ctx.new_page()
    meal.on("pageerror", lambda e: errors.append("meal: " + str(e)[:300]))
    meal.goto(BASE + MEAL + "index.html")
    check("вход придуманным аккаунтом", enter(meal))
    wait_for(meal, lambda: meal.evaluate("()=>typeof MealUSDA!=='undefined'&&typeof MealSources!=='undefined'&&BLS_ST==='ok'"), 40)
    if not meal.evaluate("()=>MealSources.enabled(DB,'USDA')"):
        meal.evaluate("()=>go('settings')"); meal.wait_for_timeout(500)
        meal.evaluate("()=>document.getElementById('mealSource-USDA').click()"); meal.wait_for_timeout(700)
    check("каталоги USDA и MEXT открылись", wait_for(meal, lambda: meal.evaluate("(ids)=>ids.every(id=>!!FOODS[id])", [ESPRESSO, CHOCOLATE, BRAZIL, SENCHA]), 60))
    wait_for(meal, lambda: meal.evaluate("()=>typeof HOME!=='undefined'&&HOME&&HOME.done"), 20, 300)
    meal.wait_for_timeout(800)
    americano = meal.evaluate("()=>!!BLS_BY['ZCF01']")
    more = meal.evaluate("()=>!!(HOME&&HOME.more&&HOME.more.rows&&HOME.more.rows.N410100)")   # «Домашние блюда» 1.3: кофеин напитков BLS
    items = ITEMS + ([["bls:ZCF01", 350]] if americano else []) + ([["bls:N410100", 200], ["bls:N630000", 200], ["bls:N720100", 200]] if more else [])
    out["foods"] = meal.evaluate("""(items)=>{const o=[];items.forEach(([fid,g])=>{if(String(fid).indexOf('bls:')===0)blsUse(fid);const f=FOODS[fid];o.push([fid,f?f.n:null]);if(!f)return;
      day(curDate).items.push({id:'i'+MealData.id(),sec:'am',fid:fid,q:g,u:'г',g:g,t:'09:00'})});save();return o}""", items)
    check("все продукты записаны в дневник", all(x[1] for x in out["foods"]))
    meal.evaluate("()=>go('journal')"); meal.wait_for_timeout(800)
    v = meal.evaluate("()=>{jrRefresh();const o={};['caf','theo','cho','se','trans','lyc','lut','phst','b3ne'].forEach(k=>o[k]=JR_DATA.v[k]);return o}")
    out["journal"] = v
    caf = 60 * 2.12 + 30 * 0.8 + (350 * 0.363 if americano else 0) + (200 * 0.4 + 200 * 0.2 if more else 0)   # эспрессо 212, шоколад 80, американо 36,3, кофе BLS 40, чёрный чай BLS 20 мг на 100 г
    theo = 240.6 + (200 * 0.02 if more else 0)   # шоколад 802 мг на 100 г, чёрный чай BLS 2
    check("кофеин из еды: эспрессо 60 г + шоколад 30 г%s%s = %s мг" % (" + американо 350 г" if americano else "", " + кофе и чёрный чай BLS по 200 г" if more else "", round(caf, 2)), near(v["caf"], caf))
    check("теобромин: шоколад 30 г × 802 мг%s = %s мг" % (" + чёрный чай BLS 200 г × 2 мг" if more else "", round(theo, 1)), near(v["theo"], theo))
    check("селен: бразильский орех, шоколад и чай — из трёх каталогов в одной строке", v["se"] is not None and v["se"] > 190)
    check("холин и трансжиры из еды — числа, а не прочерк", v["cho"] is not None and v["trans"] is not None)
    check("ниациновый эквивалент чая MEXT попал в свою строку", v["b3ne"] is not None)
    meal.evaluate("()=>{JR_OPEN={etc:true};renderJournal()}"); meal.wait_for_timeout(500)
    etc = meal.locator(".jrGroup.open").first.inner_text().replace("\xa0", " ")
    out["etc"] = etc.replace("\n", " | ")
    check("в группе «Прочее» — «Кофеин %s мг» и «Теобромин %s мг»" % (round(caf), round(theo)), ("Кофеин\n%s мг" % round(caf)) in etc and ("Теобромин\n%s мг" % round(theo)) in etc)
    custom = meal.evaluate("()=>{const n=document.getElementById('jrCustomProperties');return n&&!n.hidden?n.innerText:''}")
    out["custom_len"] = len(custom)
    check("внизу нет тех же веществ по-английски (Caffeine, Theobromine, Selenium, Choline, Lycopene, Phytosterols)",
          not any(w in custom for w in ["Caffeine", "Theobromine", "Selenium", "Choline", "Lycopene", "Lutein", "Phytosterols", "Селен\n", "Ниациновые эквиваленты"]))
    # карточка продукта: кофеин — строкой в «Других веществах», а не в «Дополнительных показателях источника»
    meal.evaluate("(fid)=>MealControls.product({fid:fid,g:100})", CHOCOLATE); meal.wait_for_timeout(800)
    cards = meal.evaluate("()=>[...document.querySelectorAll('.happy-card')].map(x=>x.innerText.replace(/\\u00a0/g,' '))")
    other = [c for c in cards if c.startswith("Другие вещества")]
    extra = [c for c in cards if c.startswith("Дополнительные показатели источника")]
    out["card_other"] = other[0].replace("\n", " | ") if other else None
    check("карточка шоколада: «Кофеин 80 мг» и «Теобромин 802 мг» в «Других веществах»", bool(other) and "Кофеин\n80 мг" in other[0] and "Теобромин\n802 мг" in other[0])
    check("карточка шоколада: в «Дополнительных показателях источника» кофеина и селена уже нет", bool(extra) and "Caffeine" not in extra[0] and "Selenium" not in extra[0])
    # точный расчёт: калории и БЖУ продукта BLS — числа базы, без округления до умножения на порцию
    mac = meal.evaluate("(fid)=>{const f=FOODS[fid],c=f.b;return {food:[f.k,f.p,f.f,f.c],base:[blsVal(c,'kcal'),blsVal(c,'prot'),blsVal(c,'fat'),blsVal(c,'carb')].map(x=>x==null?0:x)}}", BREAD)
    out["bread"] = mac
    check("хлеб BLS: калории и БЖУ продукта равны числам базы", mac["food"] == mac["base"])
    if americano:
        am = meal.evaluate("()=>({k:FOODS['bls:ZCF01'].k,caf:blsVal('ZCF01','caf'),theo:blsVal('ZCF01','theo')})")
        out["americano"] = am
        check("американо: 0,34 ккал и 36,3 мг кофеина на 100 г — стакан 350 г даёт 1 ккал, а не 0", near(am["k"], 0.3429, 0.001) and am["caf"] == 36.3 and am["theo"] == 0)
    if more:
        bm = meal.evaluate("()=>({cof:blsVal('N410100','caf'),tea:[blsVal('N630000','caf'),blsVal('N630000','theo')],herb:blsVal('N720100','caf'),turk:blsVal('N419000','caf'),kcal:blsVal('N410100','kcal')})")
        out["bls_more"] = bm
        check("напитки BLS: кофе 40 мг кофеина, чёрный чай 20 мг и 2 мг теобромина, травяной чай 0; у кофе по-турецки числа нет; калории базы не тронуты",
              bm["cof"] == 40 and bm["tea"] == [20, 2] and bm["herb"] == 0 and bm["turk"] is None and bm["kcal"] == 1)
        meal.evaluate("()=>MealControls.product({fid:'bls:N410100',g:100})"); meal.wait_for_timeout(800)
        cards = meal.evaluate("()=>[...document.querySelectorAll('.happy-card')].map(x=>x.innerText.replace(/\\u00a0/g,' '))")
        other = [c for c in cards if c.startswith("Другие вещества")]
        note = meal.evaluate("()=>{const n=[...document.querySelectorAll('.mc-source-attribution')].pop();return n?n.innerText.replace(/\\u00a0/g,' '):''}")
        out["coffee_card"] = [other[0].replace("\n", " | ") if other else None, note]
        check("карточка «Кофе (напиток)»: «Кофеин 40 мг», в подписи источника — BLS и «кофеин и теобромин — USDA SR Legacy»",
              bool(other) and "Кофеин\n40 мг" in other[0] and "BLS 4.0" in note and "кофеин и теобромин — USDA SR Legacy" in note)
    check("на странице нет ошибок", not errors)
    out["errors"] = errors
    b.close()
sys.exit(finish("meal_journal_food", out, checks))
