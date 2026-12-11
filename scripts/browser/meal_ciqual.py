"""Проверка Ciqual через каталог, карточку и дневник Meal."""
from common import *

food = "ciqual:8501"
checks, errors = [], []
with sync_playwright() as p:
    browser = launch(p)
    ctx = browser.new_context(locale="ru-RU", viewport={"width": 393, "height": 852})
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    page = ctx.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.goto(BASE + MEAL + "index.html")
    checks.append(("Вход", enter(page)))
    assert wait_for(page, lambda: page.evaluate("()=>typeof MealCiqual!=='undefined' && MealCiqual.status()==='ok' && !!FOODS['ciqual:8501']"), 45)
    for query in ["Андуй из Гемене", "Andouille de Guéméné", "andouille de guemene", "Chitterling sausage from Guéméné"]:
        checks.append((query, food in page.evaluate("q=>searchLib(q).map(f=>f.id)", query)))
    page.evaluate("id=>MealControls.product({fid:id,g:100,catalogBrowse:true})", food)
    page.locator('.mc-basis [data-basis="100"]').click()
    body = page.locator("body").inner_text()
    for s in ("Ciqual 2025", "Андуй из Гемене", "Andouille de Guéméné", "Chitterling sausage"):
        checks.append((s, s in body))
    page.screenshot(path=SHOTS + "meal-ciqual-card.png")
    page.keyboard.press("Escape")
    page.evaluate("id=>{FIND={where:'s',mode:'add',q:''};applyFind(id);const it=day(curDate).items.at(-1);it.q=50;it.u='г';it.g=50;save();renderAll()}", food)
    checks.append(("Запись 50 г", page.evaluate("()=>{const it=day(curDate).items.at(-1);return it.fid==='ciqual:8501' && MealProducts.forItem(it,FOODS,DB).k*it.g/100===117}")))
    page.evaluate("()=>{DB.foodSources.CIQUAL=false;rebuildLib();renderAll()}")
    checks.append(("Выключение сохраняет дневник", page.evaluate("()=>!searchLib('Андуй из Гемене').some(f=>f.id.startsWith('ciqual:')) && day(curDate).items.at(-1).fid==='ciqual:8501'")))
    checks.append(("Без ошибок страницы", not errors))
    browser.close()
sys.exit(finish("meal_ciqual", {"errors": errors}, checks))
