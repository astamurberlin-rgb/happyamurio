"""CoFID on a phone, using the selected manifest and an isolated test account."""
from pathlib import Path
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
    # чего в CoFID нет своим числом, Meal считает из частей (22.12.2026): соль — из натрия, ALA — 18:3 без разделения, омега-3 и
    # лютеин + зеаксантин — сумма известных частей. v — число таблицы в единице показателя
    derived = """const derived=(key,v)=>{const own=v(key);if(own!=null&&key!=='salt')return own;
      const sum=o=>{let t=0,any=false;for(const k in o){const x=k==='ala3'?derived('ala3',v):v(k);if(x!=null){t+=x*o[k];any=true}}return any?t:null};
      if(key==='salt'){const na=v('na');return na==null?own:na*2.5/1000}
      if(key==='ala3')return v('fa18_3');
      if(key==='n3')return sum({ala3:1,epa:.001,dpa:.001,dha:.001});
      if(key==='lut')return sum({lutein:.001,zeaxanthin:.001});
      return null};"""
    audit = """(row)=>{"""+derived+"""
      const f=FOODS[row.id], P=MealProducts, units={'г':1,'мг':0.001,'мкг':0.000001};
      const labels=new Map([...MealReport.fields(),...HappySubstances.fields,...HappySubstances.journal].map(x=>[x.title,x.key]));
      for(const field of f.composition.fields)if(field.kind==='custom'&&!P.aliasOf(field.key,f))labels.set(field.name,field.key);
      const errors=[], pairs=[...document.querySelectorAll('#mcFacts section:not(.mc-catalog-info) dl>div')];
      for(const pair of pairs){
       const label=pair.querySelector('dt').firstChild.textContent,amount=pair.querySelector('dd').textContent;
       const key=labels.get(label), field=P.fieldFor(f,key)||f.composition.fields.find(x=>x.key===key);
       if(!field||!field.sourceIdentifier||['salt','ala3','n3','lut'].includes(key)){
        const v=k=>{const x=P.fieldFor(f,k);if(!x||!x.sourceIdentifier)return null;const c=x.sourceIdentifier,d=row.defs[c],raw=row.nutrients[c];
         return raw==null?null:raw*(d.standard?d.factor:(units[d.unit]&&units[x.unit]?units[d.unit]/units[x.unit]:1))};
        const x=derived(key,v),unit=(MealReport.fields().concat(HappySubstances.fields).find(y=>y.key===key)||{}).unit;
        const want=x==null?'—':MealCatalog.amount(x,unit,{status:'value'});
        if(want!==amount)errors.push([label,amount,want]);continue}
       const code=field.sourceIdentifier,d=row.defs[code],raw=row.nutrients[code];
       const value=raw==null?null:raw*(d.standard?d.factor:(units[d.unit]&&units[field.unit]?units[d.unit]/units[field.unit]:1));
       const want=MealCatalog.amount(value,field.unit,{status:raw==null?'missing':'value',sourceQualifier:row.marks[code]});
       if(want!==amount)errors.push([label,amount,want]);
      }
      return {errors,count:pairs.length}
    }"""
    audit_journal = """(row)=>{"""+derived+"""
      DB.days={};openSec('am');FIND={where:'s',mode:'add',q:''};applyFind(row.id);
      const item=day(curDate).items.at(-1);item.q=100;item.u='г';item.g=100;
      const food=MealProducts.forItem(item,FOODS,DB);
      const units={'г':1,'мг':.001,'мкг':.000001};
      const value=key=>{
        const field=MealProducts.fieldFor(food,key);
        if(!field)return null;
        const code=field.sourceIdentifier, d=row.defs[code], raw=row.nutrients[code];
        if(raw==null)return null;
        const factor=d.standard?d.factor:(units[d.unit]&&units[field.unit]?units[d.unit]/units[field.unit]:1);
        return raw*factor;
      };
      go('journal');
      JR_SORT='grp';JR_GROUPS.forEach(group=>JR_OPEN[group.k]=true);
      Object.keys(JR_SUB).forEach(key=>JR_SUB_OPEN[key]=true);renderJournal();
      const errors=[], labels=new Set();
      let count=0;
      document.querySelectorAll('#jrGroups .jrSw[data-sw]').forEach(el=>{
        if(el.hidden||el.closest('[hidden]'))return;
        const rowId=el.dataset.sw,n=rowId.slice(rowId.indexOf(':')+1);
        const key=JR_BLS[n], shown=el.querySelector('.jrV').textContent, label=el.querySelector('.jrN').textContent;
        if(labels.has(label))errors.push(['duplicate',label]);
        labels.add(label);
        const values=(Array.isArray(key)?key:[key]).map(k=>derived(k,value));
        const expected=values.every(x=>x!=null)?values.reduce((a,b)=>a+b,0):null;
        const fact=jrV(JR_N[n],n);
        if(expected==null){if(shown!=='—')errors.push([label,shown,'—']);return}
        const formatted=(n==='n3'||n==='ala3'?new Intl.NumberFormat('ru-RU',{maximumFractionDigits:3}).format(expected):JR_N[n].opt?jrFine(expected):jrNum(expected))+'\u00a0'+JR_N[n].u;
        if(fact==null||Math.abs(fact-expected)>1e-8||shown!==formatted)errors.push([label,shown,formatted]);
        count++;
      });
      return {errors,count};
    }"""
    for code in ("13-669", "14-299", "18-377", "11-1146", "19-132"):
        fid = "cofid:"+code
        row = by_id[fid]
        page.evaluate("(id)=>MealControls.product({fid:id,g:100,catalogBrowse:true})", fid)
        reference = {"id": fid, "defs": source["nutrientDefinitions"], "nutrients": row["sourceNutrients"], "marks": row["sourceMarks"]}
        result = page.evaluate(audit, reference)
        results.append(("Каждая строка карточки "+code, result["count"]>40 and not result["errors"]))
        if result["errors"]: errors.append(str(result["errors"]))
        page.keyboard.press("Escape")
        result = page.evaluate(audit_journal, reference)
        results.append(("Числа и уникальные строки журнала "+code, result["count"]>15 and not result["errors"]))
        if result["errors"]: errors.append(str(result["errors"]))
    page.evaluate("()=>{DB.days={};openSec('am')}")
    page.locator('#mlFindQ').fill("курд")
    assert page.locator("#mlRes").get_by_text("Лимонный курд", exact=True).is_visible()
    page.locator('#mlFindQ').blur()
    page.locator('#toast.on').wait_for(state="detached")
    page.screenshot(path=SHOTS + "search-kurd.png")
    page.evaluate("()=>MealControls.product({fid:'cofid:19-058',g:100,catalogBrowse:true})")
    assert "Пирог с дичью" in page.locator("#mcFacts").inner_text()
    page.screenshot(path=SHOTS + "game-pie.png")
    page.keyboard.press("Escape")
    page.evaluate("(id)=>MealControls.product({fid:id,g:100,catalogBrowse:true})", food)
    page.locator('.mc-basis [data-basis="100"]').tap()
    page.wait_for_timeout(400)
    card = page.locator("#mcFacts").inner_text()
    Path(SHOTS+"meal_cofid-card.txt").write_text(card, encoding="utf-8")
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
    reference = by_id["cofid:14-299"]
    result = page.evaluate(audit_journal, {"id": reference["id"], "defs": source["nutrientDefinitions"],
                                          "nutrients": reference["sourceNutrients"]})
    assert not result["errors"]
    page.locator('#toast.on').wait_for(state="detached")
    page.locator('#jrGroups .jrSw').filter(has_text="Лимонная кислота").locator(".jrV").scroll_into_view_if_needed()
    page.screenshot(path=SHOTS + "journal.png")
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
