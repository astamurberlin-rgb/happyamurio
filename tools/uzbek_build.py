import os as _os
REPO=_os.environ.get('HAPPY_REPO','.')   # клон happyamurio; каталоги читаются из ветки meal-libraries
OUT=_os.environ.get('HAPPY_OUT','out')   # куда писать собранные файлы
_os.makedirs(OUT,exist_ok=True)
"""Узбекская кухня 1.10.5: пустые числа блюд по рецепту → сумма известных ингредиентов с пометкой partial (правило Астамура 05.12.2026).
Значения ингредиентов — те же, что в самом файле (ingredientCatalog; углеводы USDA — разностью 1005−1079, как в расчёте файла).
Сначала воспроизводим каждое уже известное число блюда; блюдо, где хоть одно не сошлось, не трогаем."""
import json,subprocess,gzip,re,collections,sys,copy
SRC='data/uzbek-recipes-1.10.4-meal23.2.json.gz'
b=subprocess.run(['git','-C',REPO,'show','origin/meal-libraries:'+SRC],capture_output=True,check=True).stdout
u=json.loads(gzip.decompress(b)); orig=copy.deepcopy(u)
ING={x['id']:x for x in u['ingredientCatalog']['foods']}
def ingval(i,k):
    src=ING.get(i['sourceId'])
    if src is None: return None
    v=src['nutrients'].get(k)
    if v is None and k=='carb':
        s=src.get('sourceNutrients') or {}
        if s.get('1005') is not None and s.get('1079') is not None: v=s['1005']-s['1079']
    return v
def known_sum(f,k,denom):
    # какие ингредиенты «без данных» — как решил сам расчёт файла (calculated.fields[].missingIngredients):
    # там учтена и несопоставимость показателя (например, витамин A USDA и BLS), а не только пустая ячейка
    calc=f['recipe'].get('calculated') if isinstance(f['recipe'].get('calculated'),dict) else {}
    cf={x['key']:x for x in calc.get('fields') or []}
    told=set(cf[k]['missingIngredients']) if k in cf else None
    tot=0;known=0;miss=[]
    for i in f['recipe']['ingredients']:
        v=ingval(i,k)
        if v is None or (told is not None and i['sourceId'] in told): miss.append(i['name'])
        else: tot+=v*i['grams']/100; known+=1
    return (tot/denom*100 if known else None), miss
close=lambda a,b:abs(a-b)<=1e-7*max(1,abs(a),abs(b))
report=collections.Counter(); skipped=[]; changed={}
for f in u['foods']:
    r=f['recipe']; ings=r['ingredients']
    if len(ings)<2: report['одна строка — не рецепт']+=1; continue
    calc=r.get('calculated') if isinstance(r.get('calculated'),dict) else {}
    denom=calc.get('finishedMassGrams') or r.get('yieldGrams')
    sodium_salt=bool(calc.get('saltEquivalentMethod'))
    F={x['key']:x for x in f['composition']['fields'] if x['kind']=='standard'}
    # 1. воспроизвести известные числа
    bad=[]
    for k,x in F.items():
        if x['status']!='value': continue
        if k=='salt' and sodium_salt:
            na,m=known_sum(f,'na',denom); v=None if (na is None or m) else na*2.5/1000
        else: v,m=known_sum(f,k,denom)
        if f['id'].startswith('hmuz:nishalda') and m: continue   # нишалда: эти 4 числа уже суммы известных (1.10.2)
        if v is None or m or not close(v,x['value']): bad.append((k,x['value'],v,m[:2]))
    if bad: skipped.append((f['id'],bad[:3])); report['не воспроизвелось — не трогаю']+=1; continue
    # 2. пустые → сумма известных, если хоть один ингредиент известен и хоть одного не хватает
    nch=0
    for k,x in F.items():
        partial_existing = f['id'].startswith('hmuz:nishalda') and x['status']=='value'
        if x['status']!='missing' and not partial_existing: continue
        if k=='salt' and sodium_salt:
            na,m=known_sum(f,'na',denom); v=None if na is None else na*2.5/1000
        else: v,m=known_sum(f,k,denom)
        if v is None or not m or (v==0 and not partial_existing): continue   # сумма 0 при неполных — «нет данных» (Астамур 05.12.2026); нет ни у одного — «нет данных»; ничего не пропало — пусто по методике (вода после варки)
        if k=='water' and not (calc.get('fields') or []): continue   # готовая влажность горячей модели неизвестна по методике файла, сумма сырой воды её не даёт
        if partial_existing and not close(v,x['value']): skipped.append((f['id'],'nishalda',k,x['value'],v)); continue
        lack=sorted(set(m))
        x.update({'value':v,'status':'value','partial':True,'origin':'calculated','estimated':True,'sourceQualifier':{'estimated':True},
                  'notes':'Неполные данные: сумма известных ингредиентов на выход блюда. Нет данных: '+'; '.join(lack)+'.'})
        nch+=1
    if nch:
        f['revision']=f.get('revision',1)+1; r['revision']=r.get('revision',1)+1 if 'revision' in r else r.get('revision')
        changed[f['id']]=nch; report['блюд изменено']+=1; report['чисел стало суммой известных']+=nch
    else: report['рецепт, менять нечего']+=1
print(dict(report)); print('не тронуты:',skipped)
json.dump({'changed':changed,'skipped':[s[0] for s in skipped]},open(_os.path.join(OUT,'uzbek_report.json'),'w'),ensure_ascii=False,indent=1)
# 3. описание методики и история
u['methodology']['unknowns']=('null is unknown, never zero. Dish by recipe (owner\'s rule 2026-12-05): a nutrient is unknown only if no ingredient has it; '
  'if at least one has it, the value is the sum of the known ingredient contributions and the field is marked partial:true («неполные данные»), never presented as a complete total. '
  'Final water of hot raw-input models stays unknown by method (evaporation not measured), not because of a missing ingredient.')
u['libraryVersion']='1.10.5'; u['releasedOn']='2026-12-05'
u['releaseNotes'].append({'version':'1.10.5','date':'2026-12-05','author':'Claude (по правилу Астамура 05.12.2026)','changes':[
 'Блюда по рецепту: показатель «нет данных» только если его нет ни у одного ингредиента. Если есть хотя бы у одного — сумма известных ингредиентов на выход блюда с пометкой partial («неполные данные»). Затронуто '+str(report['блюд изменено'])+' блюд, '+str(report['чисел стало суммой известных'])+' чисел.',
 'Значения ингредиентов и выходы — те же, что в расчёте файла (ingredientCatalog, calculated, knownRawSubtotals); какие ингредиенты без данных — по спискам missingIngredients самого расчёта. Прежние числа не изменились; каждое из них воспроизведено заново.',
 'Готовая влажность горячих моделей и показатели готовых продуктов из одной строки (этикетки, справочные блюда) — как были.',
 'У изменённых карточек revision + 1: записи дневника хранят свой прежний снимок.']})
json.dump(u,open(_os.path.join(OUT,'uzbek-recipes-1.10.5-meal23.2.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
