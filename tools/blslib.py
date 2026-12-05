import os as _os
REPO=_os.environ.get('HAPPY_REPO','.')   # клон happyamurio; каталоги читаются из ветки meal-libraries
OUT=_os.environ.get('HAPPY_OUT','out')   # куда писать собранные файлы
_os.makedirs(OUT,exist_ok=True)
import json,subprocess
def show(p,ref='origin/meal-libraries'): return json.loads(subprocess.run(['git','-C',REPO,'show',ref+':'+p],capture_output=True,check=True).stdout)
BLS=show('data/bls40.json'); BK=BLS['keys']; BY={r[0]:r for r in BLS['f']}
def row(code): r=BY[code]; return {k:(r[4+i] if 4+i<len(r) else None) for i,k in enumerate(BK)}
def name(code): return BY[code][1]
def mix(parts, yield_g=None, keys=None, water_loss=True):
    """parts: [(code, grams)]; итог на 100 г готового. Потери до выхода — вода. Возвращает {key:(value|None, known_value, missing_codes)}"""
    raw=sum(g for _,g in parts); y=yield_g or raw; out={}
    for k in (keys or BK):
        s=0; miss=[]; known=0
        for c,g in parts:
            v=row(c).get(k)
            if v is None: miss.append(c)
            else: s+=v*g/100; known+=1
        if k=='water' and water_loss: s-= (raw-y)
        val=s/y*100 if known else None
        out[k]=(None if miss else val, val, miss)
    return out
def compare(target_row, keys, calc, tol=5e-4):
    """target_row: значения файла по keys; сверка полных: возвращает (ok, bad[])"""
    bad=[]; ok=0
    for i,k in enumerate(keys):
        t=target_row[4+i]
        if k not in calc: continue
        full,val,miss=calc[k]
        if t is None:
            if full is not None: bad.append((k,'в файле пусто, у нас полное',full))
            continue
        if full is None: bad.append((k,t,'у нас неполное',miss)); continue
        if abs(full-t)>tol*max(1,abs(t)): bad.append((k,t,round(full,6)))
        else: ok+=1
    return ok,bad
def comp(parts, yield_g=None, keys=None):
    """готовый компонент: {key: (value or None if any missing, known_sum, missing)} на 100 г"""
    return mix(parts, yield_g, keys)
def combine(components, keys=None):
    """components: [(compdict, grams)] — смесь готовых компонентов без потерь"""
    tot=sum(g for _,g in components); out={}
    for k in (keys or BK):
        s=0; miss=[]; known=0
        for c,g in components:
            full,val,m=c[k]
            if val is None: miss+=m
            else:
                s+=val*g/100; known+=1
                if m: miss+=m
        val=s/tot*100 if known else None
        out[k]=(None if miss else val, val, sorted(set(miss)))
    return out
def combine_y(components, yield_g, keys=None):
    """смесь готовых компонентов с потерей массы до выхода; потери — вода"""
    raw=sum(g for _,g in components); out={}
    for k in (keys or BK):
        s=0; miss=[]; known=0
        for c,g in components:
            full,val,m=c[k]
            if val is None: miss+=m
            else:
                s+=val*g/100; known+=1
                if m: miss+=m
        if k=='water' and known: s-=(raw-yield_g)
        val=s/yield_g*100 if known else None
        out[k]=(None if miss else val, val, sorted(set(miss)))
    return out
