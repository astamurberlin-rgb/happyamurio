import os as _os
REPO=_os.environ.get('HAPPY_REPO','.')   # клон happyamurio; каталоги читаются из ветки meal-libraries
OUT=_os.environ.get('HAPPY_OUT','out')   # куда писать собранные файлы
_os.makedirs(OUT,exist_ok=True)
"""Домашние блюда 1.3: пустые числа → сумма известных ингредиентов, ключи таких чисел — в m[код].pt (правило Астамура 05.12.2026).
Расчёт восстановлен по рецептам и сверен: каждое непустое число 1.2 воспроизводится до 4 значащих цифр, пустые — там же, где у строгого правила."""
import sys,json,copy; sys.path.insert(0,_os.path.dirname(_os.path.abspath(__file__)))
from home_model import *
from math import log10,floor
def r4(x):
    if x==0: return 0
    return round(x, 3-int(floor(log10(abs(x)))))
h=show('data/home-1.2.json'); K=h['keys']; R={r[0]:r for r in h['f']}
soup=lambda: comp([('K110100',300),('G620100',50),('G480100',40),('R161200',10),('Q611000',10),('R111000',6),('N110000',800)],1000)
calc=pies({'kap_marg':'new','kar_onion':'new'})
calc['ZRU51']=combine([(soup(),250),(comp([('U201000',1140),('G480100',100),('E111100',80),('R111000',8),('N110000',100)],1000),50)])
calc['ZRU52']=combine([(soup(),250),(comp([('T204100',940),('G480100',200),('E111100',50),('R111000',8),('N110000',90)],1000),50)])
calc['ZDE01']=mix([('X411243',235),('X436343',35),('X431242',20),('G450132',10)])
calc['ZDE02']=mix([('Y183013',250),('X436343',50)])
calc['ZCF01']=mix([('N411100',60),('N110000',290)])
# 1. сверка
for c,cv in calc.items():
    ok,bad=compare(R[c],K,cv)
    assert not bad,(c,bad[:3])
# 2. заполнение
new=copy.deepcopy(h); filled={}; lack_names={}
for r in new['f']:
    c=r[0]; cv=calc[c]; pt=[]
    for i,k in enumerate(K):
        if r[4+i] is not None or k not in cv: continue
        full,val,miss=cv[k]
        if val is None: continue          # нет ни у одного ингредиента
        if val==0 and miss: continue   # сумма известных = 0 (известна только нулевая часть: вода, соль) — «нет данных» (Астамур 05.12.2026)
        r[4+i]=r4(val); pt.append(k)
        for m in miss: lack_names.setdefault(c,set()).add(m)
    if pt: new['m'][c]['pt']=pt; filled[c]=len(pt)
new['v']='1.3'; new['date']='2026-12-05'
new['src']=h['src']+'. Пустые числа блюд — сумма известных ингредиентов, такие ключи перечислены в m[код].pt («неполные данные», правило Астамура 05.12.2026)'
print('заполнено:',filled,'всего',sum(filled.values()))
print('нет данных у ингредиентов:',{c:sorted(name(x)[:30] for x in v) for c,v in lack_names.items()})
left=sum(1 for r in new['f'] for v in r[4:] if v is None); print('осталось пустых:',left,'было',sum(1 for r in h['f'] for v in r[4:] if v is None))
json.dump(new,open(_os.path.join(OUT,'home-1.3.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
