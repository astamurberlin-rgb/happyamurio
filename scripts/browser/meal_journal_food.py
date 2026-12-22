"""Журнал Meal считает из еды вещества, которые каталоги отдают «своим» свойством (решение Астамура 02.12.2026):
кофеин, теобромин, холин, селен, трансжиры, ликопин, лютеин, фитостерины, ниациновый эквивалент. Один телефон,
придуманный аккаунт, каталоги — из ветки каталогов этого репозитория (HAPPY_LIBRARIES_REF).
В дневнике: эспрессо, тёмный шоколад и бразильский орех USDA, чай сэнтя MEXT, хлеб BLS. Проверяется: строки журнала
«Кофеин», «Теобромин», «Селен» — числа базы на порцию; внизу, в «Пользовательских свойствах», тех же веществ нет
по-английски; карточка шоколада показывает «Кофеин» строкой в своей группе; калории и БЖУ продукта BLS — числа базы
без округления. Американо («Домашние блюда» 1.2) проверяется, только если он есть в каталоге. Свой продукт: поле
«Кофеин» из редактора идёт в строку журнала.
Порция 2 (02.12.2026): вещества баз без своей строки — цистин в «Метионин + цистеин», отдельные жирные кислоты. Новое не стоит
вперемешку с основными строками (слова Астамура 02.12.2026): в конце группы — свёрнутые списки «Отдельные жирные кислоты»,
«Другие каротиноиды и стерины», одиночные вещества — в «Прочем». Формы витаминов (22.12.2026) идут в число своего витамина и открываются
под ним с коротким пояснением: K1, альфа-токоферол и витамин A в счёте нормы — это сами строки «Витамин K», «Витамин E», «Витамин A». Строка видна, только
если вещество было в съеденном; служебные показатели (зола, кДж, МЕ) в журнал не идут и остаются в карточке продукта. Без ошибок
на странице."""
from common import *

out, errors, checks = {}, [], []
ESPRESSO, CHOCOLATE, BRAZIL, SENCHA, BREAD = "usda:171891", "usda:170273", "usda:170569", "mext:16037", "bls:B121000"
SALMON, SPINACH = "usda:173686", "usda:168462"   # лосось и шпинат USDA: жирные кислоты, цистин, витамин K1 (порция 2)
ITEMS = [[ESPRESSO, 60], [CHOCOLATE, 30], [BRAZIL, 10], [SENCHA, 200], [BREAD, 60], [SALMON, 150], [SPINACH, 100]]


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
    check("каталоги USDA и MEXT открылись", wait_for(meal, lambda: meal.evaluate("(ids)=>ids.every(id=>!!FOODS[id])", [ESPRESSO, CHOCOLATE, BRAZIL, SENCHA, SALMON, SPINACH]), 60))
    wait_for(meal, lambda: meal.evaluate("()=>typeof HOME!=='undefined'&&HOME&&HOME.done"), 20, 300)
    meal.wait_for_timeout(800)
    americano = meal.evaluate("()=>!!BLS_BY['ZCF01']")
    items = ITEMS + ([["bls:ZCF01", 350]] if americano else [])
    out["foods"] = meal.evaluate("""(items)=>{const o=[];items.forEach(([fid,g])=>{if(String(fid).indexOf('bls:')===0)blsUse(fid);const f=FOODS[fid];o.push([fid,f?f.n:null]);if(!f)return;
      day(curDate).items.push({id:'i'+MealData.id(),sec:'am',fid:fid,q:g,u:'г',g:g,t:'09:00'})});save();return o}""", items)
    check("все продукты записаны в дневник", all(x[1] for x in out["foods"]))
    meal.evaluate("()=>go('journal')"); meal.wait_for_timeout(800)
    v = meal.evaluate("()=>{jrRefresh();const o={};['caf','theo','cho','se','trans','lyc','lut','phst','b3ne'].forEach(k=>o[k]=JR_DATA.v[k]);return o}")
    out["journal"] = v
    caf = 60 * 2.12 + 30 * 0.8 + (350 * 0.363 if americano else 0)   # эспрессо 212, шоколад 80, американо 36,3 мг на 100 г
    check("кофеин из еды: эспрессо 60 г + шоколад 30 г%s = %s мг" % (" + американо 350 г" if americano else "", round(caf, 2)), near(v["caf"], caf))
    check("теобромин из шоколада: 30 г × 802 мг = 240,6 мг", near(v["theo"], 240.6))
    check("селен: бразильский орех, шоколад и чай — из трёх каталогов в одной строке", v["se"] is not None and v["se"] > 190)
    check("холин и трансжиры из еды — числа, а не прочерк", v["cho"] is not None and v["trans"] is not None)
    check("ниациновый эквивалент чая MEXT попал в свою строку", v["b3ne"] is not None)
    meal.evaluate("()=>{JR_OPEN={etc:true};renderJournal()}"); meal.wait_for_timeout(500)
    etc = meal.locator(".jrGroup.open").first.inner_text().replace("\xa0", " ")
    out["etc"] = etc.replace("\n", " | ")
    check("в группе «Прочее» — «Кофеин %s мг» и «Теобромин 241 мг»" % round(caf), ("Кофеин\n%s мг" % round(caf)) in etc and "Теобромин\n241 мг" in etc)
    custom = meal.evaluate("()=>{const n=document.getElementById('jrCustomProperties');return n&&!n.hidden?n.innerText:''}")
    out["custom_len"] = len(custom)
    check("внизу нет тех же веществ по-английски (Caffeine, Theobromine, Selenium, Choline, Lycopene, Phytosterols)",
          not any(w in custom for w in ["Caffeine", "Theobromine", "Selenium", "Choline", "Lycopene", "Lutein", "Phytosterols", "Селен\n", "Ниациновые эквиваленты"]))
    # порция 2: вещества баз без своей строки журнала
    src = meal.evaluate("""(a)=>{const raw=(id,k)=>{const f=FOODS[id].composition.fields.find(x=>x.key===k);return f&&f.status==='value'?f.value:null};
      const sum=(key)=>a.items.reduce((s,[id,g])=>{const v=MealProducts.value(FOODS[id],key,blsVal);return v==null?s:s+v*g/100},0);
      return {k1:raw(a.sp,'prop:usda:1185'),cys:raw(a.sa,'prop:usda:1216'),cysV:MealProducts.value(FOODS[a.sa],'cys_',blsVal),pal:raw(a.sa,'prop:usda:1265'),
        sumK1:sum('vK1'),breadK:blsVal('B121000','vK')*.6,sumE:sum('vE'),sumRae:sum('vA'),sumPal:sum('fa16_0'),v:{vK1:JR_DATA.v.vK1,pal:JR_DATA.v.fa16_0,vK:JR_DATA.v.vK,vE:JR_DATA.v.vE,vA:JR_DATA.v.vA,ret:JR_DATA.v.ret,met:JR_DATA.v.met,fola:JR_DATA.v.fola,taur:JR_DATA.v.taur,bet:JR_DATA.v.bet}}}""",
      {"items": items, "sp": SPINACH, "sa": SALMON})
    out["p2"] = src
    check("витамин K: у шпината USDA 483 мкг K1 на 100 г; строка витамина — K1 из еды плюс одно число хлеба BLS", src["k1"] == 483 and near(src["v"]["vK1"], src["sumK1"]) and near(src["v"]["vK"], src["sumK1"] + src["breadK"]) and src["v"]["vK"] >= 483)
    check("цистин лосося USDA (0,213 г) читается как цистеин, и «Метионин + цистеин» из еды USDA — число", src["cys"] == 0.213 and src["cysV"] == 0.213 and src["v"]["met"] is not None and src["v"]["met"] > 1)
    check("витамин E — альфа-токоферол еды, витамин A — в счёте нормы EFSA: вдвое больше RAE таблицы минус готовый ретинол",
          near(src["v"]["vE"], src["sumE"]) and src["v"]["vE"] > 0 and near(src["v"]["vA"], 2 * src["sumRae"] - src["v"]["ret"], 2))
    check("пальмитиновая кислота: строка равна сумме по продуктам", src["pal"] is not None and near(src["v"]["pal"], src["sumPal"]) and src["v"]["pal"] > 0)
    meal.evaluate("()=>{JR_OPEN={vit:true};JR_SUB_OPEN={};renderJournal()}"); meal.wait_for_timeout(400)
    vit = meal.locator(".jrGroup.open").first.inner_text().replace("\xa0", " ")
    check("формы свёрнуты под своими витаминами: отдельного списка нет, среди основных строк их не видно",
          meal.locator('[data-jr-sub="vit"]').count() == 0 and "Витамин K\n" in vit and not any(w in vit for w in ["Формы витаминов", "Витамин K1", "токоферол", "Витамин A (RAE)", "ретинол", "Бета-каротин"]))
    kin = {}
    for k in ("vA", "vE", "vK"):
        meal.locator('[data-jr="vit:%s"]' % k).click(); meal.wait_for_timeout(300)
        kin[k] = meal.locator('.jrKin:has([data-sw="vit:%s"])' % k).inner_text().replace("\xa0", " ")
    out["forms"] = {k: x.replace("\n", " | ")[:700] for k, x in kin.items()}
    check("витамин A открывается: готовый ретинол и бета-каротин, коротко — что организм делает из каротина витамин A", all(w in kin["vA"].lower() for w in ["ретинол", "бета-каротин", "организм"]))
    check("витамин E: норма для альфа-токоферола, гамма-токоферол — «в норму не идёт»", "альфа-токоферола" in kin["vE"] and "Гамма-токоферол" in kin["vE"] and "в норму не идут" in kin["vE"])
    check("витамин K: K1 с числом и слова, что норма дана для него", "K1" in kin["vK"] and "485" in kin["vK"] and "орма" in kin["vK"])
    meal.locator('[data-jr="vit:b9"]').click(); meal.wait_for_timeout(300)
    check("вещества с нулём в съеденном нет строкой: «Фолиевая кислота» скрыта", src["v"]["fola"] == 0 and meal.locator('[data-sw="kin-b9:fola"]').count() == 0)
    check("вещества, которого в съеденном не было, нет строкой: «Таурин» в «Прочем» скрыт", src["v"]["taur"] is None and "Таурин" not in etc)
    check("одиночное вещество стоит строкой в «Прочем»: «Бетаин» с числом", (src["v"]["bet"] or 0) > 0 and "Бетаин" in etc)
    meal.evaluate("()=>{JR_OPEN={fat:true};renderJournal()}"); meal.wait_for_timeout(400)
    fat = meal.locator(".jrGroup.open").first.inner_text().replace("\xa0", " ")
    check("«Отдельные жирные кислоты» свёрнуты: заголовок есть, кислот не видно", "Отдельные жирные кислоты" in fat and meal.locator("#jrSubBody-fat").count() == 1 and not meal.locator("#jrSubBody-fat").is_visible())
    meal.locator('[data-jr-sub="fat"]').click(); meal.wait_for_timeout(400)
    fa = meal.locator("#jrSubBody-fat").inner_text().replace("\xa0", " ") if meal.locator("#jrSubBody-fat").is_visible() else ""
    out["fa"] = fa.replace("\n", " | ")[:600]
    check("по нажатию список открывается: «Пальмитиновая 16:0» и «Олеиновая 18:1» с числами", "Пальмитиновая 16:0" in fa and "Олеиновая 18:1" in fa)
    meal.evaluate("()=>{JR_OPEN={phy:true};renderJournal()}"); meal.wait_for_timeout(400)
    phy = meal.locator(".jrGroup.open").first.inner_text().replace("\xa0", " ")
    out["phy"] = phy.replace("\n", " | ")[:600]
    check("«Другие каротиноиды и стерины» свёрнуты в конце «Фитонутриентов»: стеринов среди основных строк нет",
          "Другие каротиноиды и стерины" in phy and not meal.locator("#jrSubBody-phy").is_visible() and "ситостерин" not in phy and "Альфа-каротин" not in phy)
    custom2 = meal.evaluate("()=>{const n=document.getElementById('jrCustomProperties');return n&&!n.hidden?n.innerText:''}")
    check("внизу журнала нет служебных показателей и жирных кислот по-английски (Ash, Energy, Vitamin A, IU, SFA 16:0, Retinol)",
          not any(w in custom2 for w in ["Ash", "Energy", "Carbohydrate, by difference", "Vitamin A, IU", "SFA 16:0", "Retinol", "Cystine", "Зола"]))
    meal.evaluate("(fid)=>MealControls.product({fid:fid,g:100})", SALMON); meal.wait_for_timeout(800)
    cards2 = meal.evaluate("()=>[...document.querySelectorAll('.happy-card')].map(x=>x.innerText.replace(/\\u00a0/g,' '))")
    extra2 = [c for c in cards2 if c.startswith("Дополнительные показатели источника")]
    check("карточка лосося: «Пальмитиновая 16:0» в своей группе, зола осталась в «Дополнительных показателях источника»",
          any("Пальмитиновая 16:0" in c for c in cards2 if not c.startswith("Дополнительные")) and bool(extra2) and ("Ash" in extra2[0] or "Зола" in extra2[0]) and "SFA 16:0" not in extra2[0])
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
    # свой продукт: «Кофеин» добавляется полем в редакторе, и число идёт в строку журнала (решение Астамура 02.12.2026:
    # кофеин не присваиваем — показываем там, где он есть в источнике; у своего продукта источник — сам человек)
    meal.evaluate("()=>MealProductEditor.create('Мой энергетик')"); meal.wait_for_timeout(800)
    meal.locator('[data-up="library"]').click(); meal.wait_for_timeout(500)
    meal.fill('#upLibraryQ', 'кофеин'); meal.wait_for_timeout(500)
    found = meal.locator('#upLibraryResults').inner_text().replace("\xa0", " ")
    check("редактор своего продукта: в свойствах находится «Кофеин», мг", "Кофеин" in found and "мг" in found)
    meal.locator('#upLibraryResults [data-up="add-property"]').first.click(); meal.wait_for_timeout(600)
    meal.evaluate("""()=>{const n=[...document.querySelectorAll('[data-field]')].find(x=>/Кофеин/.test(x.innerText));const i=n.querySelector('input[data-row="value"]');
      i.value='32';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))}""")
    meal.wait_for_timeout(300); meal.locator('[data-up="save"]').last.click(); meal.wait_for_timeout(1500)
    own = meal.evaluate("""()=>{const f=(DB.foods||[]).find(x=>x.n==='Мой энергетик');if(!f)return null;
      day(curDate).items.push({id:'i'+MealData.id(),sec:'am',fid:f.id,q:250,u:'г',g:250,t:'09:30'});save();jrRefresh();
      return {per100:MealProducts.value(f,'caf',blsVal),journal:JR_DATA.v.caf}}""")
    out["own"] = own
    check("свой продукт с кофеином 32 мг на 100 г: 250 г прибавляют к строке журнала 80 мг", bool(own) and own["per100"] == 32 and near(own["journal"], caf + 80))
    custom = meal.evaluate("()=>{const n=document.getElementById('jrCustomProperties');return n&&!n.hidden?n.innerText:''}")
    check("кофеин своего продукта не повторяется внизу, в «Пользовательских свойствах»", "Кофеин" not in custom and "Caffeine" not in custom)
    check("на странице нет ошибок", not errors)
    out["errors"] = errors
    b.close()
sys.exit(finish("meal_journal_food", out, checks))
