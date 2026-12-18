"""Платный каталог «Дичь»: один телефон, придуманный аккаунт, каталоги — из ветки каталогов этого репозитория
(HAPPY_LIBRARIES_REF). Без покупки каталог не ищется и в настройках его нет: «вальдшнеп» не находится, карточка BLS
без отметки. «Сборники»: карточка с обложкой, «141 позиция», страница со списком из 141 строки и «Купить · 2 €».
После тестовой покупки: «вальдшнеп» находится (каталог «Дичь», зола своей строкой, источник — статья),
оленина BLS не двоится и получает строку «Входит в «Дичь»», у конины — «Домашнее животное, не дичь», пометок про
трихинеллёз и печень на экране нет; бот пишет копчёную дичь (1.1.0, 16.12.2026): «кабанина сырокопчёная», «оленина и косуля горячего
копчения», «копчёный фазан»; выключение каталога убирает его карточки. Без ошибок."""
from common import *

out, errors, checks = {}, [], []


def check(title, ok):
    checks.append((title, bool(ok)))


FIND = "(q)=>searchLib(q).slice(0,8).map(f=>f.id+' '+f.n)"
with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2, locale="ru-RU", timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    meal = ctx.new_page()
    meal.on("pageerror", lambda e: errors.append("meal: " + str(e)[:300]))
    meal.goto(BASE + MEAL + "index.html")
    check("вход придуманным аккаунтом", enter(meal))
    wait_for(meal, lambda: meal.evaluate("()=>typeof MealGame!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'&&typeof MealUSDA!=='undefined'&&MealUSDA.status()==='ok'"), 60)
    meal.wait_for_timeout(1500)
    out["before"] = meal.evaluate("()=>({on:MealSources.enabled(DB,'GAME'),w:searchLib('вальдшнеп').length,slide:!!document.querySelector('[data-source-slide=\"GAME\"]')})")
    check("без покупки каталог выключен, вальдшнеп не находится", out["before"]["on"] is False and out["before"]["w"] == 0)
    meal.evaluate("()=>go('recipes')"); meal.wait_for_timeout(700)
    shop = meal.evaluate("()=>{const c=document.querySelector('#ccShopGrid [data-cc-card=\"GAME\"]');if(!c)return null;const i=c.querySelector('img');return {text:c.innerText.replace(/\\s+/g,' '),src:i&&i.getAttribute('src')}}")
    out["shop"] = shop
    check("«Сборники»: карточка «Дичь» с обложкой, 141 позиция, 2 евро", bool(shop) and "Дичь" in shop["text"] and "141 позиция" in shop["text"] and "2 евро" in shop["text"] and shop["src"] == "images/game.jpg")
    meal.evaluate("()=>document.querySelector('#ccShopGrid [data-cc-card=\"GAME\"]').scrollIntoView({block:'center'})"); meal.wait_for_timeout(600)
    meal.screenshot(path=SHOTS + "meal_game-1-shop.png")
    meal.locator('#ccShopGrid [data-cc-open="GAME"]').tap(); meal.wait_for_timeout(600)
    page = meal.evaluate("()=>{const d=document.querySelector('.cc-detail-inline');return {n:d.querySelectorAll('.cc-food').length,buy:d.querySelector('[data-cc-buy]').innerText,text:d.innerText.slice(0,400)}}")
    out["page"] = page
    check("страница каталога: 141 строка и «Купить · 2 €»", page["n"] == 141 and page["buy"] == "Купить · 2 €")
    meal.screenshot(path=SHOTS + "meal_game-2-page.png")
    meal.locator('.cc-detail-heading [data-cc-buy="GAME"]').tap()
    wait_for(meal, lambda: meal.evaluate("()=>MealGame.status()==='ok'&&MealSources.enabled(DB,'GAME')&&searchLib('вальдшнеп').length>0"), 30)
    meal.wait_for_timeout(800)
    out["counts"] = meal.evaluate("()=>MealGame.counts()")
    check("после покупки каталог прочитан: 141 позиция", out["counts"]["total"] == 141 and out["counts"]["own"] == 40)
    out["find"] = {q: meal.evaluate(FIND, q) for q in ["вальдшнеп", "белая куропатка", "оленина сырая", "чахохбили из фазана"]}
    check("вальдшнеп и белая куропатка находятся", out["find"]["вальдшнеп"][0].startswith("hmgame:107 ") and any(x.startswith("hmgame:") for x in out["find"]["белая куропатка"]))
    check("оленина BLS не двоится", sum("Оленина, сырая" in x for x in out["find"]["оленина сырая"]) == 1 and out["find"]["оленина сырая"][0].startswith("bls:V212100"))
    SAY = """(text)=>{DB.days={};DB.favs=[];curDate=todayISO();CH.meal=newChat('meal');D=CH.meal;const m={id:'m'+(++D.seq),who:'me',kind:'text',text,eaten:true};D.msgs.push(m);let h='';try{h=respond(m)}catch(e){h='ERR '+e.message};
 const S=D.bot||{pend:[]};const pend=(S.pend||[]).map(q=>{const l=q.line||{};return FOODS[l.fid]?FOODS[l.fid].n:null});
 const recs=[];Object.keys(DB.days).forEach(d=>(DB.days[d].items||[]).forEach(x=>{const f=FOODS[x.fid];recs.push((f?f.n:String(x.fid))+' '+x.g)}));return {recs,pend,html:h.replace(/<[^>]+>/g,' ').replace(/\\s+/g,' ').slice(0,200)}}"""
    SMOKED = {"оленина горячего копчения 80 г": "Оленина горячего копчения", "копчёный фазан 120 г": "Фазан горячего копчения",
              "кабанина сырокопчёная 100 г": "Кабанина сырокопчёная", "косуля горячего копчения 70 г": "Косуля горячего копчения"}
    out["smoked"] = {q: meal.evaluate(SAY, q) for q in SMOKED}
    for q, want in SMOKED.items():
        r = out["smoked"][q]
        check("бот: «" + q + "» → " + want, any(x.startswith(want + " ") for x in r["recs"]))
    meal.evaluate("()=>{const f=searchLib('вальдшнеп')[0];FOODS[f.id]=f;MealControls.product({fid:f.id,g:100})}"); meal.wait_for_timeout(900)
    card = meal.evaluate("()=>document.querySelector('.meal-modal.mc-product').innerText")
    out["card"] = card[:300]
    check("карточка вальдшнепа: 105 ккал, зола, источник — статья", "105 ккал" in card and "Зола" in card and "Tarricone" in card)
    meal.evaluate("()=>{const s=document.querySelector('.meal-modal.mc-product .mc-catalog-info');s&&s.scrollIntoView({block:'center'})}"); meal.wait_for_timeout(400)
    meal.screenshot(path=SHOTS + "meal_game-3-woodcock.png")
    notes = meal.evaluate("()=>['bls:V212100','bls:V112100','usda:175297','usda:167609'].map(id=>MealCatalog.infoHTML(FOODS[id]||{id:id,n:'x'}))")
    out["notes"] = notes
    check("отметки: «Входит в «Дичь»», у конины — «Домашнее животное, не дичь»", "Входит в «Дичь»" in notes[0] and "Домашнее животное, не дичь" in notes[1])
    check("пометок про трихинеллёз и печень на экране нет", not any("трихинел" in n.lower() or "витамин" in n.lower() for n in notes))
    meal.evaluate("()=>{const m=document.querySelector('.meal-modal.mc-product');m&&m.remove();document.querySelectorAll('.meal-modal-backdrop,.happy-backdrop').forEach(x=>x.remove())}")
    meal.evaluate("()=>{MealSources.setEnabled(DB,'GAME',false);rebuildLib()}"); meal.wait_for_timeout(500)
    off = meal.evaluate("()=>({w:searchLib('вальдшнеп').length,o:searchLib('оленина сырая').length})")
    check("выключение убирает карточки каталога, оленина BLS остаётся", off["w"] == 0 and off["o"] > 0)
    meal.evaluate("()=>{MealSources.setEnabled(DB,'GAME',true);rebuildLib()}")
    check("на странице нет ошибок", not errors)
    out["errors"] = errors
    b.close()
sys.exit(finish("meal_game", out, checks))
