"""Кавказская кухня 1.1 (05.12.2026): абхазская часть ZA дополнена по найденным рецептам (sources/kav/abkhaz-v2.html)
по правилу Астамура: «нет данных» — только если показателя нет ни у одного ингредиента, иначе сумма известных, ключ — в m[код].pt.
Готовые числа каталога не меняются; заполняются только пустые. Красная аджика — 30 % соли, как в каталоге (решение 05.12.2026).
Запуск: HAPPY_REPO=… HAPPY_OUT=out python3 -I kav_build.py"""
import os as _os, sys, re, json, subprocess
HERE=_os.path.dirname(_os.path.abspath(__file__)); sys.path.insert(0,HERE); sys.path.insert(0,_os.path.join(HERE,'..','sources','kav'))
REPO=_os.environ.get('HAPPY_REPO','.'); OUT=_os.environ.get('HAPPY_OUT','out'); _os.makedirs(OUT,exist_ok=True)
import blslib as B
from parse_page import parse
KAV=json.loads(subprocess.run(['git','-C',REPO,'show','origin/meal-libraries:data/kav.json'],capture_output=True,check=True).stdout)
KEYS=KAV['keys']; assert KEYS==B.BK
BYNAME={r[1]:r for r in KAV['f']}; BYCODE={r[0]:r for r in KAV['f']}
PAGE={BYNAME[p['name']][0]:p for p in parse(_os.path.join(HERE,'..','sources','kav','abkhaz-v2.html'))}
def krow(c): r=BYCODE[c]; return {k:r[4+i] for i,k in enumerate(KEYS)}
NEW={c:krow(c) for c in PAGE}
OWN_ROWS={'Сулугуни':'ZA10B','Сулугуни мягкий (свежий)':'ZA10A','Сулугуни твёрдый (выдержанный)':'ZA10C','Сулугуни копчёный':'ZA10D',
          'Мясо копчёное по-абхазски (сухое)':'ZA30','Лодочка — тесто и сыр — основа на 6 лодочек':'ZA08C'}
# своих трав, специй, говяжьих ног и ореховой пасты полного состава на странице нет — в суммах их не считаем (пусто — не ноль)
UNKNOWN={'Кинза','Укроп','Мята','Кориандр (семена, молотый)','Хмели-сунели','Пряные травы сушёные (уцхо-сунели, чабер, бархатцы)',
         'Ноги говяжьи (кожа, сухожилия, мясо без кости)','Ореховая паста для ачапы — на 3 вида'}
# способ готовки и сохранность витаминов — те, что каталог применил к готовым числам (сверено по самим блюдам; b7 при тушении — как при варке, оценка)
METHOD={'ZA01A':'boil','ZA02':'boil','ZA03':'bake','ZA04':'bake','ZA05':'bake','ZA09':'bake','ZA11A':'fry','ZA11B':'fry','ZA12':'boil','ZA13':'boil',
 'ZA14':'stew','ZA18':'fry','ZA19':'boil','ZA23':'boil','ZA24':'stew','ZA26B':'boil','ZA27':'stew','ZA28':'stew','ZA29':'stew','ZA31':'fry',
 'ZA34A':'stew','ZA38':'boil','ZA41':'boil','ZA43C':'boil','ZA43A':'boil','ZA43B':'boil','ZA44':'boil'}
RET={'bake':{'b1':.8,'b2':.9,'b3':.95,'b5':.85,'b6':.85,'b7':.85,'b9':.75,'b12':.9,'vC':.6,'vA':.9,'vE':.9,'bcar':.9},
     'fry': {'b1':.75,'b2':.9,'b3':.85,'b5':.8,'b6':.75,'b7':.85,'b9':.7,'b12':.85,'vC':.6,'vA':.85,'vE':.85,'bcar':.9},
     'boil':{'b1':.7,'b2':.85,'b3':.85,'b5':.8,'b6':.7,'b7':.8,'b9':.6,'b12':.85,'vC':.5,'vA':.9,'vE':.9,'bcar':.9},
     'stew':{'b1':.65,'b2':.85,'b3':.8,'b5':.75,'b6':.65,'b7':.8,'b9':.6,'b12':.8,'vC':.55,'vA':.85,'vE':.85,'bcar':.9}}
COOKED_BLS=re.compile(r'1[3-9]\d$'); NUTS_RAW={'ZA38','ZA43C','ZA43A','ZA43B'}
def nm(i): return i['as'].replace('блюдо ','').replace(' наш','').strip()
def ingredients(c):
    out=[]
    for i in PAGE[c]['ings']:
        n=nm(i); g=211.9 if (c=='ZA39' and i['code']=='R111000') else i['g']   # аджика каталога: ~212 г соли на 0,5 кг перца
        if i['kind']=='bls': kind,row='bls',B.row(i['code'])
        elif n in OWN_ROWS: kind,row='row',NEW[OWN_ROWS[n]]
        elif n in BYNAME: kind,row='row',NEW[BYNAME[n][0]]
        else: assert n in UNKNOWN,n; kind,row='unknown',None
        cooked=c in METHOD and 'после готовки' not in i['note'] and not (kind=='bls' and COOKED_BLS.search(i['code'])) and not (c in NUTS_RAW and i['code'] in ('H120100','H130100'))
        out.append((n,kind,row,g,cooked))
    return out
def yield_g(c):
    if c=='ZA39': return 666.6                      # выход аджики каталога (по её калориям)
    if c=='ZA12':                                   # акуд: выход каталога по калориям (влажность зависит от соли аджики)
        return (sum((r['kcal'] if r else 0)*g/100 for n,k,r,g,ck in ingredients(c))+7)/krow(c)['kcal']*100
    return PAGE[c]['cooked']
def sig4(v): return float('%.4g'%v)
PT={}; FILLED=0
for c in ['ZA39','ZA25','ZA41']+[c for c in PAGE if c not in ('ZA39','ZA25','ZA41')]:
    row=NEW[c]; ings=ingredients(c); y=yield_g(c); pt=[]
    for k in KEYS:
        if k=='water': continue
        if row[k] is not None:
            if any(kind!='unknown' and r.get(k) is None for n,kind,r,g,ck in ings): pt.append(k)   # прежний расчёт считал это нулём
            continue
        known=[(r[k],g,ck) for n,kind,r,g,ck in ings if kind!='unknown' and r.get(k) is not None]
        if not known: continue
        s=sum(v*g/100*(RET[METHOD[c]].get(k,1) if ck else 1) for v,g,ck in known)
        if s==0 and len(known)<len(ings): continue   # сумма известных = 0 (известна только нулевая часть: вода, соль) — «нет данных» (Астамур 05.12.2026)
        row[k]=sig4(s/y*100); FILLED+=1
        if len(known)<len(ings): pt.append(k)
    if pt: PT[c]=pt
out=json.loads(json.dumps(KAV)); out['v']='kav-1.1'; out['date']='2026-12-05'
out['src']=KAV['src']+'; абхазская часть дополнена 05.12.2026 по найденным рецептам: сумма известных ингредиентов, ключи в m[код].pt'
for r in out['f']:
    if r[0] in NEW: r[4:4+len(KEYS)]=[NEW[r[0]][k] for k in KEYS]
    if r[0] in PT: out['m'][r[0]]['pt']=PT[r[0]]
json.dump(out,open(_os.path.join(OUT,'kav-1.1.json'),'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print('заполнено',FILLED,'чисел; блюд с неполными суммами',len(PT),'; ключей с пометкой',sum(map(len,PT.values())))
