import os as _os
REPO=_os.environ.get('HAPPY_REPO','.')   # клон happyamurio; каталоги читаются из ветки meal-libraries
OUT=_os.environ.get('HAPPY_OUT','out')   # куда писать собранные файлы
_os.makedirs(OUT,exist_ok=True)
"""Десерты 1.3: две сборки из готовых компонентов USDA (чизкейк 90+10, брауни 60+40) — пустые числа → сумма известных компонентов
с пометкой partial (правило Астамура 05.12.2026). Сначала воспроизводим каждое заполненное число модели."""
import json,subprocess,gzip,copy
def show(p):
    b=subprocess.run(['git','-C',REPO,'show','origin/meal-libraries:'+p],capture_output=True,check=True).stdout
    return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
d=show('data/desserts-1.2.json.gz'); U={f['id']:f for f in show('data/usda-sr-legacy.json.gz')['foods']}
new=copy.deepcopy(d); total=0
for r in new['foods']:
    if r['recordKind']!='assembled_model': continue
    ings=r['sourceContext']['ingredients']; y=r['sourceContext']['yieldGrams']
    def part(num):
        s=0;known=[];miss=[]
        for i in ings:
            v=U[i['sourceId']]['sourceNutrients'].get(num)
            if v is None: miss.append(i['sourceId'])
            else: s+=v*i['grams']/y; known.append(i['sourceId'])
        return (s if known else None), miss
    bad=[]
    for n in r['nutrients']:
        if not n['key'].startswith('usda:'): continue
        v,miss=part(n['key'][5:])
        if n['status']=='value':
            if miss or v is None or abs(v-n['value'])>1e-6*max(1,abs(n['value'])): bad.append((n['key'],n['value'],v,miss))
    assert not bad,(r['id'],bad[:4])
    ch=0
    for n in r['nutrients']:
        if not n['key'].startswith('usda:') or n['status']=='value': continue
        v,miss=part(n['key'][5:])
        if v is None or not miss: continue
        if v==0: continue   # сумма известных = 0 (известна только нулевая часть: вода, соль) — «нет данных» (Астамур 05.12.2026)
        names=[U[m]['names'].get('ru') or U[m]['names']['en'] for m in miss]
        n.update({'value':v,'status':'value','partial':True,'note':'Неполные данные: сумма известных компонентов. Нет данных: '+'; '.join(names)+'.'})
        ch+=1
    r['revision']=20261205; total+=ch
    print(r['id'],'чисел стало суммой известных:',ch,'осталось пустых:',sum(1 for n in r['nutrients'] if n['status']!='value'))
new['version']='1.3.0'; new['date']='2026-12-05'
new['readerRequirements']['partialSums']='С 1.3: у сборок из готовых компонентов показатель без данных у части компонентов — сумма известных (nutrients[].partial=true, nutrients[].note). Читает Meal 34.61 и новее (запись манифеста desserts3); прежняя запись desserts2 — для старых Meal без пометки.'
json.dump(new,open(_os.path.join(OUT,'desserts-1.3.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('всего',total)
