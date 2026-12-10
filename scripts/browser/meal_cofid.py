"""CoFID on a phone, using the selected manifest and an isolated test account."""
from common import *

food = "cofid:19-132"
results, errors = [], []
search = "q=>searchLib(q).map(f=>f.id)"
with sync_playwright() as p:
    browser = launch(p)
    context = browser.new_context(viewport={"width": 393, "height": 852}, locale="ru-RU", timezone_id="Europe/Moscow", is_mobile=True, has_touch=True)
    context.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(context)
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(BASE + MEAL + "index.html")
    assert enter(page)
    assert wait_for(page, lambda: page.evaluate("()=>window.MealCofid&&MealCofid.status()==='ok'"), 60)
    for q in ("хаггис", "haggis"):
        results.append(("Поиск " + q, food in page.evaluate(search, q)))
    source = page.evaluate("()=>HappyFoodLibraries.getJson('cofid')")
    by_id = {row["id"]: row for row in source["foods"]}
    results.append(("Загрузились все 2 887 уникальных позиций", len(by_id) == 2887 and page.evaluate("()=>MealCofid.count()") == 2887))
    audit = """(row)=>{
      const f=FOODS[row.id], P=MealProducts, units={'г':1,'мг':0.001,'мкг':0.000001};
      const labels=new Map([...MealReport.fields(),...HappySubstances.fields,...HappySubstances.journal].map(x=>[x.title,x.key]));
      for(const field of f.composition.fields)if(field.kind==='custom'&&!P.aliasOf(field.key,f))labels.set(field.name,field.key);
      const errors=[], pairs=[...document.querySelectorAll('#mcFacts section:not(.mc-catalog-info) dl>div')];
      for(const pair of pairs){
       const label=pair.querySelector('dt').textContent,amount=pair.querySelector('dd').textContent;
       const key=labels.get(label), field=P.fieldFor(f,key)||f.composition.fields.find(x=>x.key===key);
       if(!field||!field.sourceIdentifier){if(amount!=='—')errors.push([label,amount,'—']);continue}
       const code=field.sourceIdentifier,d=row.defs[code],raw=row.nutrients[code];
       const value=raw==null?null:raw*(d.standard?d.factor:(units[d.unit]&&units[field.unit]?units[d.unit]/units[field.unit]:1));
       const want=MealCatalog.amount(value,field.unit,{status:raw==null?'missing':'value',sourceQualifier:row.marks[code]});
       if(want!==amount)errors.push([label,amount,want]);
      }
      return {errors,count:pairs.length}
    }"""
    for code in ("13-669","13-653","18-377","11-1146","19-132"):
        fid = "cofid:"+code
        row = by_id[fid]
        page.evaluate("(id)=>MealControls.product({fid:id,g:100,catalogBrowse:true})", fid)
        result = page.evaluate(audit, {"id":fid,"defs":source["nutrientDefinitions"],"nutrients":row["sourceNutrients"],"marks":row["sourceMarks"]})
        results.append(("Каждая строка карточки "+code, result["count"]>40 and not result["errors"]))
        if result["errors"]: errors.append(str(result["errors"]))
        page.keyboard.press("Escape")
    page.evaluate("(id)=>MealControls.product({fid:id,g:100,catalogBrowse:true})", food)
    page.locator('.mc-basis [data-basis="100"]').tap()
    page.wait_for_timeout(400)
    card = page.locator("#mcFacts").inner_text()
    from pathlib import Path
    Path(SHOTS+"meal_cofid-card.txt").write_text(card)
    results.append(("Названия и источник", all(t in card for t in ("Хаггис", "Haggis", "CoFID 2021"))))
    results.append(("Состав", "следы" in card and "310" in card))
    page.screenshot(path=SHOTS + "meal_cofid-composition.png")
    page.screenshot(path=SHOTS + "meal_cofid-metric.png")
    page.evaluate("()=>HappyPerson.update({units:{food:'oz'}})")
    assert wait_for(page, lambda: page.evaluate("()=>MealUSDA.units()==='oz'"), 10)
    page.screenshot(path=SHOTS + "meal_cofid-oz.png")
    results.append(("Унции сохраняют состав", "310" in page.locator("#mcFacts").inner_text()))
    page.evaluate("()=>HappyPerson.update({units:{food:'metric'}})")
    page.keyboard.press("Escape")
    page.evaluate("""id=>{FIND={where:'s',mode:'add',q:''};applyFind(id);
      const it=day(curDate).items.at(-1);it.q=100;it.u='г';it.g=100;save();renderAll()}""", food)
    page.evaluate("""()=>{const it=day(curDate).items.at(-1);it.q=150;it.g=150;save();renderAll()}""")
    facts = page.evaluate("""()=>{const it=day(curDate).items.at(-1),f=MealProducts.forItem(it,FOODS,DB);
      return [f.k*it.g/100,MealProducts.value(f,'fib'),MealProducts.value(f,'vC')]}""")
    results.append(("150 г хаггиса, неизвестная клетчатка и следы витамина C", facts == [465,None,None]))
    page.wait_for_timeout(1500)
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
    older = browser.new_context(locale="ru-RU")
    older.route(BACKEND + "/**", lambda route, request: handle(route, request, "B"))
    libraries(older)
    def old_manifest(route):
        from common import _lib_file
        manifest = json.loads(_lib_file("manifest.json"))
        manifest["libraries"].pop("cofid", None)
        route.fulfill(status=200, headers={"access-control-allow-origin":"*"}, json=manifest)
    older.route("**/meal-libraries/manifest.json*", old_manifest)
    oldpage = older.new_page()
    old_errors = []
    oldpage.on("pageerror", lambda error: old_errors.append(str(error)))
    oldpage.goto(BASE + MEAL + "index.html")
    assert enter(oldpage)
    assert wait_for(oldpage, lambda: oldpage.evaluate("()=>window.MealCofid&&MealCofid.status()!=='loading'"), 60)
    results.append(("Прежний манифест", oldpage.evaluate("()=>MealCofid.count()===0&&!!FOODS.ban") and not old_errors))
    browser.close()
sys.exit(finish("meal_cofid", {"errors": errors}, results))
