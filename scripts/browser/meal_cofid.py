"""CoFID on a phone, using the selected manifest and an isolated test account."""
from common import *

food = "cofid:19-132"
results, errors = [], []
search = "q=>searchLib(q).map(f=>f.id)"
with sync_playwright() as p:
    browser = launch(p)
    context = browser.new_context(viewport={"width": 393, "height": 852}, is_mobile=True, has_touch=True)
    context.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(context)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE + MEAL + "index.html")
    assert enter(page)
    assert wait_for(page, lambda: page.evaluate("()=>window.MealCofid&&MealCofid.status()==='ok'"), 60)
    for q in ("хаггис", "haggis"):
        results.append(("Поиск " + q, food in page.evaluate(search, q)))
    page.evaluate("(id)=>MealControls.product({fid:id,g:100,catalogBrowse:true})", food)
    page.locator('.mc-basis [data-basis="100"]').tap()
    card = page.locator("body").inner_text()
    results.append(("Названия и источник", all(t in card for t in ("Хаггис", "Haggis", "CoFID 2021"))))
    results.append(("Состав", "следы" in card and "310" in card))
    page.screenshot(path=SHOTS + "meal_cofid-composition.png")
    page.keyboard.press("Escape")
    page.evaluate("""id=>{FIND={where:'s',mode:'add',q:''};applyFind(id);
      const it=day(curDate).items.at(-1);it.q=100;it.u='г';it.g=100;save();renderAll()}""", food)
    page.evaluate("""()=>{const it=day(curDate).items.at(-1);it.q=150;it.g=150;save();renderAll()}""")
    page.reload()
    assert opened(page)
    results.append(("Правка сохранилась", page.evaluate("id=>day(curDate).items.some(it=>it.fid===id&&it.g===150)", food)))
    page.evaluate("()=>go('journal')")
    page.wait_for_timeout(500)
    page.screenshot(path=SHOTS + "meal_cofid-journal.png")
    page.evaluate("()=>go('settings')")
    page.locator('#mealSource-COFID').click()
    results.append(("Выключенный источник", food not in page.evaluate(search, "хаггис")))
    results.append(("Загрузка и удаление", page.evaluate("""async()=>{
      const off=HappyFoodLibraries.offline;await off.download('COFID');const a=await off.status('COFID');
      await off.remove('COFID');const b=await off.status('COFID');return a.state==='saved'&&b.state==='none'}""")))
    results.append(("Ошибки страницы", not errors))
    browser.close()
sys.exit(finish("meal_cofid", {"errors": errors}, results))
