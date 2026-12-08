"""Foundation Foods on a phone-sized Chromium viewport with a synthetic account."""
import common
from common import *

FOUNDATION = "usdaf:746766"     # рикотта, 258 г на чашку
FOUNDATION_ACID = "fa20_5c"     # исходное 20:5 c, отдельная строка
HIDDEN_SR = "usda:168067"       # свиное тамале
REPLACEMENT = "usdaf:334628"
SALMON_SR = "usda:173686"
SEARCH = "q=>searchLib(q).map(f=>f.id)"
WAIT = "fid=>typeof FOODS!=='undefined'&&!!FOODS[fid]"
CHECK_DATE = "29.10.2026"
out, errors, checks = {}, [], []
manifest = json.loads(common._lib_file("manifest.json"))
found = manifest["libraries"].get("usdaf")
mode = {"value": "base"}

def check(title, ok):
    checks.append((title, bool(ok)))

def route_manifest(route):
    its = dict(manifest["libraries"])
    if mode["value"] == "base":
        its.pop("usdaf", None)
    route.fulfill(status=200, headers=HDR, json={**manifest, "libraries": its})

def route_foundation(route):
    if mode["value"] == "failed":
        return route.abort("failed")
    return route.fallback()

with sync_playwright() as p:
    b = launch(p)
    ctx = phone(b, "Foundation")
    state = libraries(ctx)
    ctx.route(common.LIBS + "meal-libraries/manifest.json**", route_manifest)
    if found:
        ctx.route(found["url"] + "**", route_foundation)
    meal = ctx.new_page()
    meal.on("pageerror", lambda error: errors.append(str(error)))
    url = BASE + MEAL + "index.html"
    meal.goto(url)
    check("вход придуманным аккаунтом", enter(meal))
    check("манифест без usdaf: SR загружен", wait_for(meal, lambda: meal.evaluate(WAIT, HIDDEN_SR), 45))
    check("манифест без usdaf: Foundation не запрашивается",
          not any("usda-foundation-" in req for req in state["log"]))
    check("манифест без usdaf: прежняя запись есть в поиске", HIDDEN_SR in meal.evaluate(SEARCH, "тамале свиное"))
    check("манифест без usdaf: скачивание и удаление USDA",
          meal.evaluate("""async ()=>{const o=HappyFoodLibraries.offline;
            return (await o.download('USDA')).state==='saved' &&
              (await o.remove('USDA'),(await o.status('USDA')).state==='none');
          }"""))
    meal.evaluate("fid=>MealControls.product({fid,g:100,catalogBrowse:true})", SALMON_SR)
    salmon = meal.locator("#mcFacts")
    salmon_extra = salmon.locator("section").filter(has_text="Дополнительные показатели источника").inner_text()
    check("SR: зола в «Дополнительных», пальмитиновая кислота в своей группе",
          "Зола" in salmon_extra and "Ash" not in salmon_extra and "Пальмитиновая 16:0" in salmon.inner_text()
          and "Пальмитиновая 16:0" not in salmon_extra)
    meal.keyboard.press("Escape")
    if not found:
        check("нет ошибок страницы", not errors)
        out["errors"] = errors
        b.close()
        sys.exit(finish("meal_usda_foundation", out, checks))

    add = """([fid,unit])=>{
         go('day');openSec('am');FIND={where:'s',mode:'add',q:''};applyFind(fid);
         const row=day(curDate).items.at(-1);row.q=1;row.u=unit;row.g=gramsFor(fid,1,unit);
         save();return {id:row.id,g:row.g};
    }"""
    original = meal.evaluate(add, [HIDDEN_SR, "piece"])
    capture = """id=>{
      const row=day(curDate).items.find(row=>row.id===id);if(!row)return null;
      return {row,snapshot:DB.productSnapshots[row.productRevision]};
    }"""
    check("снимок старой записи записан на устройство",
          meal.evaluate("async ()=>{saveNow();return await MealData.written()}"))
    before = meal.evaluate(capture, original["id"])

    mode["value"] = "new"
    meal.reload()
    check("вход сохранён, Foundation загружена",
          enter(meal) and wait_for(meal, lambda: meal.evaluate(WAIT, FOUNDATION), 40))
    check("старый SR открывается по ID, запись и состав совпадают",
          before is not None and meal.evaluate(capture, original["id"]) == before and meal.evaluate(WAIT, HIDDEN_SR))
    check("скрытый SR отсутствует в поиске на обоих языках, найдена его пара",
          all(HIDDEN_SR not in results and REPLACEMENT in results for results in
              [meal.evaluate(SEARCH, text) for text in ("тамале свиное", "Restaurant, Latino, tamale, pork")]))
    check("поиск Foundation на обоих языках",
          all(FOUNDATION in meal.evaluate(SEARCH, text) for text in ("рикотта из цельного молока", "Cheese, ricotta, whole milk")))
    check("в настройках USDA указан выпуск Foundation",
          meal.evaluate("()=>MealUSDA.settingsHTML()").find(CHECK_DATE) >= 0)

    meal.evaluate("fid=>MealControls.product({fid,g:100,catalogBrowse:true})", FOUNDATION)
    card = meal.locator("#mcFacts")
    facts = card.inner_text()
    check("состав Foundation, исходное название и адрес FDC",
          "USDA FoodData Central · Foundation Foods (2026)" in facts and "Оригинал" in facts
          and "Cheese, ricotta, whole milk" in facts
          and card.get_by_role("link", name="Запись USDA ↗").get_attribute("href").endswith("/746766/nutrients"))
    check("аминокислоты и отдельные жирные кислоты в составе",
          all(title in facts for title in ("Аминокислоты", "Цистеин", "Цис 20:5")))
    additional = card.locator("section").filter(has_text="Дополнительные показатели источника").inner_text()
    check("в «Дополнительных» служебные названия по-русски",
          "Зола" in additional and "Азот" in additional and "Ash" not in additional and "Цис 20:5" not in additional)
    meal.keyboard.press("Escape")

    portion = meal.evaluate(add, [FOUNDATION, "cup"])
    check("в дневнике порция Foundation с весом 258 г из USDA", portion["g"] == 258)
    for units, label in (("metric", "чашка США (237 мл)"), ("oz", "чашка США (8 fl oz)")):
        meal.evaluate("mode=>HappyPerson.update({units:{food:mode}})", units)
        check("мера в правке, " + units,
              wait_for(meal, lambda: meal.evaluate("u=>MealUSDA.units()===u", units), 12)
              and meal.evaluate("fid=>unitName(FOODS[fid],'cup')", FOUNDATION) == label)
    meal.evaluate("id=>{SOPEN=id;renderSec()}", portion["id"])
    qty = meal.locator('.mlItem[data-id="' + portion["id"] + '"] [data-act="qty"]')
    qty.fill("2")
    qty.dispatch_event("change")
    saved = meal.evaluate(capture, portion["id"])
    check("правка сохранила код меры и снимок Foundation",
          saved["row"]["g"] == 516 and saved["row"]["u"] == "cup" and saved["row"]["fid"] == FOUNDATION
          and saved["snapshot"]["catalogDataset"] == "foundation")

    meal.evaluate("()=>{go('journal');JR_OPEN={fat:true};JR_SUB_OPEN={};jrRefresh();renderJournal()}")
    sub = meal.locator("#jrSubBody-fat")
    check("отдельные жирные кислоты сначала свёрнуты", sub.count() == 1 and not sub.is_visible())
    meal.locator('[data-jr-sub="fat"]').click()
    check("новая строка журнала с фактически съеденным веществом",
          sub.is_visible() and sub.locator('[data-sw="fat:' + FOUNDATION_ACID + '"]').is_visible()
          and meal.evaluate("key=>JR_DATA.v[key]", FOUNDATION_ACID) > 0
          and meal.evaluate("()=>JR_DATA.v.fa20_4n3") is None)

    check("скачиваются обе библиотеки USDA и обе удаляются",
          meal.evaluate("""async (url)=>{
            const o=HappyFoodLibraries.offline, state=await o.download('USDA');
            const cache=await caches.open(o.store), have=await cache.match(url);
            await o.remove('USDA');
            return state.state==='saved' && !!have && !(await cache.match(url)) &&
              (await o.status('USDA')).state==='none';
          }""", found["url"]))
    meal.evaluate("()=>{go('settings');document.getElementById('mealSource-USDA').click()}")
    check("один выключатель скрывает и Foundation, и SR",
          not meal.evaluate("()=>MealSources.enabled(DB,'USDA')")
          and FOUNDATION not in meal.evaluate(SEARCH, "рикотта из цельного молока")
          and "usda:170851" not in meal.evaluate(SEARCH, "рикотта из цельного молока"))
    meal.evaluate("()=>document.getElementById('mealSource-USDA').click()")
    meal.evaluate("async ()=>{saveNow();await MealData.written()}")
    mode["value"] = "failed"
    meal.reload()
    check("сбой Foundation оставляет SR в новом поиске", enter(meal)
          and wait_for(meal, lambda: meal.evaluate(WAIT, HIDDEN_SR), 45)
          and HIDDEN_SR in meal.evaluate(SEARCH, "тамале свиное"))
    check("сбой Foundation отмечен в настройках как недоступность",
          wait_for(meal, lambda: "Foundation Foods сейчас недоступен" in meal.evaluate("()=>MealUSDA.settingsHTML()"), 15))
    check("нет ошибок страницы", not errors)
    out["errors"] = errors
    b.close()

sys.exit(finish("meal_usda_foundation", out, checks))
