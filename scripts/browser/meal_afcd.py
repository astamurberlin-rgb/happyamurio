"""AFCD Release 3. Проверка на телефоне с двумя манифестами и тестовыми аккаунтами."""
from pathlib import Path
from common import *
from common import _lib_file

FOOD = "afcd:F004787"
PAGE = "https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd"
LICENCE = "https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement"
CREDIT = "© Food Standards Australia New Zealand. Australian Food Composition Database – Release 3 (2025). 1 588 продуктов."
results, errors = [], []
shots = Path(__file__).resolve().parents[2] / "bot-review" / "misha" / "afcd"
search = "q=>searchLib(q).map(f=>f.id)"


def launch_page(browser, account, legacy):
    context = browser.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=2,
                                  locale="ru-RU", timezone_id="Europe/Moscow", is_mobile=True, has_touch=True)
    context.route(BACKEND + "/**", lambda route, request: handle(route, request, account))
    libraries(context)
    if legacy:
        def old_manifest(route):
            manifest = json.loads(_lib_file("manifest.json"))
            manifest["libraries"].pop("afcd", None)
            route.fulfill(status=200, headers={"access-control-allow-origin": "*"}, json=manifest)
        context.route("**/meal-libraries/manifest.json*", old_manifest)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE + MEAL + "index.html")
    assert enter(page)
    assert wait_for(page, lambda: page.evaluate("""()=>window.MealAfcd&&MealAfcd.status()!=='loading'
      &&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'&&!!FOODS.ban"""), 60)
    return page


def common_choices(page):
    assert wait_for(page, lambda: page.evaluate("()=>window.MealUSDA&&!!FOODS['usda:174476']&&!!FOODS['cofid:19-132']"), 60)
    return page.evaluate("""()=>['говядина 150 г','яблоко 100 г','молоко 3,5% 100 г','рыба 180 г','эму 100 г'].map(q=>{
      const line=parseText(q).lines[0];return [q,line.st,line.fid||null,line.alts.slice(0,3)];
    })""")


def photo(page, name):
    shots.mkdir(parents=True, exist_ok=True)
    page.locator("#toast.on").wait_for(state="detached")
    page.screenshot(path=str(shots / (name + ".png")), animations="disabled")


with sync_playwright() as p:
    browser = launch(p)
    older = launch_page(browser, "B", True)
    results.append(("Манифест без AFCD", older.evaluate("()=>MealAfcd.count()===0&&MealAfcd.status()==='idle'&&!!FOODS.ban")))
    before = common_choices(older)
    older.context.close()
    if "afcd" in json.loads(_lib_file("manifest.json"))["libraries"]:
        page = launch_page(browser, "A", False)
        assert wait_for(page, lambda: page.evaluate("()=>MealAfcd.status()==='ok'&&MealAfcd.count()===1588"), 60)
        results.append(("Прежние продукты и порядок вариантов", common_choices(page) == before))
        for q in ("кенгурятина", "kangaroo", "кенгурятины"):
            results.append(("Поиск " + q, FOOD in page.evaluate(search, q)))
        assert page.evaluate("()=>FOODS['afcd:F000086'].por['шт']===182")
        page.evaluate("()=>{DB.days={};openSec('am')}")
        page.evaluate("id=>MealControls.product({fid:id,g:100,catalogBrowse:true})", FOOD)
        page.locator('.mc-basis [data-basis="100"]').tap()
        facts = page.locator("#mcFacts")
        results.append(("Строка источника", facts.locator(".mc-source-attribution").inner_text().strip() == "AFCD Release 3 · FSANZ (Австралия)"))
        names = facts.locator(".mc-catalog-info")
        results.append(("Два названия", all(s in names.inner_text() for s in ("Кенгурятина, филе поясничной части, сырое", "Kangaroo, loin fillet, raw"))))
        results.append(("Ссылка на FSANZ", names.locator("a").get_attribute("href") == PAGE))
        results.append(("Белок и исходные кДж", "21,4" in facts.inner_text() and "Энергия с клетчаткой" in facts.inner_text()))
        assert page.evaluate("id=>MealProducts.value(FOODS[id],'salt')==null", FOOD)
        photo(page, "card-metric")
        facts.locator("section").first.scroll_into_view_if_needed()
        photo(page, "composition")
        facts.locator(".mc-source-attribution").scroll_into_view_if_needed()
        photo(page, "source")
        page.keyboard.press("Escape")
        page.evaluate("()=>HappyPerson.update({units:{food:'oz'}})")
        assert wait_for(page, lambda: page.evaluate("()=>MealUSDA.units()==='oz'"), 10)
        page.evaluate("id=>MealControls.product({fid:id,g:100,catalogBrowse:true})", FOOD)
        page.locator('.mc-basis [data-basis="100"]').tap()
        results.append(("Состав в режиме унций", "21,4" in facts.inner_text()))
        photo(page, "card-oz")
        page.keyboard.press("Escape")
        page.evaluate("()=>HappyPerson.update({units:{food:'metric'}})")
        page.evaluate("""id=>{FIND={where:'s',mode:'add',q:''};applyFind(id);
          const it=day(curDate).items.at(-1);it.q=100;it.u='г';it.g=100;save();renderAll()}""", FOOD)
        assert page.evaluate("id=>day(curDate).items.some(it=>it.fid===id&&it.g===100)", FOOD)
        page.evaluate("""()=>{const it=day(curDate).items.at(-1);it.q=150;it.g=150;save();renderAll()}""")
        page.wait_for_timeout(1500)
        page.reload()
        assert opened(page)
        assert wait_for(page, lambda: page.evaluate("()=>window.MealAfcd&&MealAfcd.status()==='ok'"), 60)
        results.append(("Правка сохранилась", page.evaluate("""id=>{const it=day(curDate).items.find(x=>x.fid===id);
          if(!it||it.g!==150)return false;
          const f=MealProducts.forItem(it,FOODS,DB);
          return Math.abs(MealProducts.value(f,'prot')*it.g/100-32.1)<1e-8&&MealProducts.value(f,'salt')==null}""", FOOD)))
        page.evaluate("()=>go('settings')")
        slide = page.locator('[data-source-slide="AFCD"]')
        slide.scroll_into_view_if_needed()
        more = slide.locator('[data-source-more="AFCD"]')
        if more.is_visible() and more.get_attribute("aria-expanded") == "false":
            more.click()
        credit = slide.locator("#sourceFull-AFCD")
        results.append(("Точная атрибуция", credit.locator("p").first.text_content() == CREDIT))
        full = credit.text_content()
        results.append(("Изменения, страна и оговорка FSANZ", all(s in full for s in ("Данные изменены", "могут не подходить для других стран", "Оговорка FSANZ о данных", "Limitation of Data Statement: There are limitations"))))
        results.append(("Порции: FSANZ, AUSNUT 2023", "Порции: FSANZ, AUSNUT 2023 – Food measures" in full))
        results.append(("Без логотипа", credit.locator("img").count() == 0))
        results.append(("Ссылка на соглашение", credit.locator('a[href="' + LICENCE + '"]').count() == 1))
        credit.scroll_into_view_if_needed()
        photo(page, "settings")
        slide.locator("#mealSource-AFCD").click()
        results.append(("Выключенный каталог", not any(i.startswith("afcd:") for i in page.evaluate(search, "кенгуру"))))
        results.append(("Другие продукты остались", page.evaluate("()=>!!FOODS.app&&!!FOODS['usda:174476']")))
        results.append(("Дневник сохранился", page.evaluate("id=>day(curDate).items.some(it=>it.fid===id&&it.g===150)", FOOD)))
    browser.close()
results.append(("Ошибки страницы отсутствуют", not errors))
sys.exit(finish("meal_afcd", {"errors": errors, "before": before}, results))
