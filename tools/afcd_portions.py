#!/usr/bin/env python3
"""Порции AFCD из FSANZ «AUSNUT 2023 – Food measures» (тот же Public Food Key).

python3 -I tools/afcd_portions.py --measures "AUSNUT 2023 - Food measures.xlsx" --data data/afcd-3.json.gz

Берутся только меры без марки (Descriptor 4 пуст). Плотность и миллилитры не берутся (мл уже есть из AFCD).
Австралийская столовая ложка 20 мл пересчитывается на 15 мл (только перевод единиц). Из нескольких вариантов
одной меры — средний по граммам. Числа граммов — как у FSANZ, без округления.
Запуск повторяемый: порции AUSNUT каждый раз собираются заново, байты gzip одинаковые (mtime 0).
"""
import argparse, collections, gzip, hashlib, json, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from afcd_build import sheet, require

SOURCE = 'AUSNUT 2023'
FILE_URL = 'https://www.foodstandards.gov.au/sites/default/files/2025-08/AUSNUT%202023%20-%20Food%20measures.xlsx?v=20250903'


def num(x):
    return None if x in (None, '') else float(x)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--measures', required=True)
    ap.add_argument('--data', required=True)
    a = ap.parse_args()
    raw_rows = list(sheet(a.measures, 2))
    h = [i for i, r in enumerate(raw_rows) if r[:3] == ['Survey ID', 'Public food key', 'Food name']]
    require(len(h) == 1, 'AUSNUT header')
    rows = []
    for r in raw_rows[h[0]+1:]:
        r = (r + [None] * 12)[:11]
        if r[1]:
            rows.append((r[0], r[1], r[2], int(r[3]), r[4], r[5], r[6], r[7], r[8], num(r[9]), num(r[10])))
    target = pathlib.Path(a.data)
    d = json.loads(gzip.decompress(target.read_bytes()))
    foods = {x['foodCode']: x for x in d['foods']}
    SHT='шт'
    # d1 -> (ru key, en key, kind) ; kind 'item' gets size variants
    ITEM=set('''apple apricot artichoke avocado bagel banana beetroot biscuit biscuit/cracker bocconcini bun or roll bun or scroll burger capsicum carrot cherry chilli choko churros cronut croissant crumpet cupcake custard apple danish date doughnut egg eggplant feijoa fig fish finger frankfurt fruit gherkin grape grapefruit guava hot cross bun hot dog kiwifruit lamington lemon lime loquat lychee mandarin mango meatball meringue muffin mushroom naan nectarine nugget nut olive onion pancake parsnip passionfruit pastry patty or rissole peach pear persimmon pie pikelet pita bread plum pomegranate potato prawn/shrimp prickly pear prune quail quandong quince radish rambutan rice cake corn cake sausage sausage roll scallop scone spring roll swede sweet potato tamarillo tangelo tangerine tart taro tomato tortilla turnip wrap yam zucchini mussel oyster cumquat berry calamari ring cevap babybel shallot brussel sprout okra snow pea bean pea baby corn cobbette crab claw anchovy currant raisin sultana caper seed taco shell'''.split(' '))
    # multiword handled by explicit list below
    MULTI={'bun or roll','bun or scroll','fish finger','hot cross bun','hot dog','patty or rissole','pita bread','prickly pear','rice cake','corn cake','sausage roll','spring roll','sweet potato','custard apple','calamari ring','brussel sprout','snow pea','baby corn','crab claw','taco shell','biscuit/cracker'}
    UNIT={'slice':('ломтик','slice'),'rasher':('ломтик','rasher'),'piece':('кусок','piece'),'fillet':('филе','fillet'),'fillet or steak':('филе','fillet or steak'),
    'steak':('стейк','steak'),'breast':('грудка','breast'),'thigh':('бедро','thigh'),'drumstick':('голень','drumstick'),'wing':('крылышко','wing'),
    'cup':('стакан','cup (250 mL)'),'tablespoon':('ст. л.','tablespoon'),'teaspoon':('ч. л.','teaspoon'),'handful':('горсть','handful'),
    'leaf':('лист','leaf'),'bunch':('пучок','bunch'),'clove':('зубчик','clove'),'stalk':('стебель','stalk'),'can':('банка','can'),
    'bottle':('бутылка','bottle'),'drink bottle':('бутылка','drink bottle'),'packet':('пачка','packet'),'bar':('батончик','bar'),'block':('плитка','block'),'square':('долька','square'),
    'sheet':('лист','sheet'),'scoop':('шарик','scoop'),'chop':('отбивная на кости','chop'),'cutlet':('котлета на косточке','cutlet'),'spear':('побег','spear'),
    'carton':('пакет','carton'),'stick':('палочка','stick'),'cube':('кубик','cube'),'cube or lump':('кусочек','cube or lump'),'segment':('долька','segment'),'slice or segment':('долька','slice or segment'),
    'wedge':('долька','wedge'),'tub':('стаканчик','tub'),'tub or container':('упаковка','tub or container'),'container':('упаковка','container'),'pouch':('пакетик','pouch'),'sachet':('пакетик','sachet'),
    'jar':('банка','jar'),'chip':('шт','chip'),'lolly':('шт','lolly'),'chocolate':('конфета','chocolate'),'leg':('ножка','leg'),'shank':('голяшка','shank'),'tenderloin':('малое филе','tenderloin'),
    'schnitzel':('шницель','schnitzel'),'pizza':('пицца','pizza'),'pizza base':('основа для пиццы','pizza base'),'cob':('початок','cob'),'heart':('шт','heart'),'pod':('стручок','pod'),
    'spring onion':('стебель','spring onion'),'lettuce':('кочан','lettuce'),'cabbage':('кочан','cabbage'),'melon':('шт','melon'),'pineapple':('шт','pineapple'),'coconut':('шт','coconut'),'pawpaw':('шт','pawpaw'),
    'fish':('шт','fish'),'lobster':('шт','lobster'),'crayfish':('шт','crayfish'),'crab':('шт','crab'),'octopus':('шт','octopus'),'abalone':('шт','abalone'),'whole duck':('тушка','whole duck'),'whole chicken':('тушка','whole chicken'),
    'leek':('шт','leek'),'fennel':('шт','fennel'),'celeriac':('шт','celeriac'),'bok choy':('кочан','bok choy'),'cassava':('шт','cassava'),'squash':('шт','squash'),'endive':('кочан','endive'),'bamboo shoot':('шт','bamboo shoot'),
    'mushroom':('шт','mushroom'),'egg yolk':('шт','egg yolk'),'cupcake':('капкейк','cupcake'),'muffin':('маффин','muffin'),'rib':('ребро','rib'),'strip':('полоска','strip'),'strip or tender':('полоска','strip or tender'),'tail':('хвост','tail'),'jackfruit':('долька','jackfruit'),
    'bowl':('миска','bowl'),'serve':('порция','serve'),'box':('коробка','box'),'loaf':('буханка','loaf'),'roll':('булочка','roll'),'baguette':('багет','baguette'),'ciabatta':('чиабатта','ciabatta'),'sourdough':('хлеб на закваске','sourdough'),'turkish bread':('турецкий хлеб','turkish bread'),'sandwich thin':('шт','sandwich thin'),
    'drop':('капля','drop'),'spray':('пшик','spray'),'espresso cup':('чашка эспрессо','espresso cup'),'cone':('рожок','cone'),'ball':('шарик','ball'),'bite':('кусочек','bite'),'nut':('шт','nut'),'berry':('ягода','berry')}
    SIZE_SMALL={'small','small/mini','mini','small/baby','baby','very small','small/dinner sized','chat/baby','small/medium'}
    SIZE_LARGE={'large','extra large','large/extra large','king','jumbo','medium/large','extra large/giant','king or twin'}
    SIZE_MID={None,'medium','regular','regular sized','whole','individual','single serve','not further defined','regular size'}
    def norm(s): return (s or '').strip().lower() or None
    out={};skipped=collections.Counter();skipped_food=collections.Counter()
    for r in rows:
        k=r[1]
        if k not in foods: continue
        d1,d2,d3,d4=norm(r[5]),norm(r[6]),norm(r[7]),norm(r[8]);g=r[9];vol=r[10]
        if d1 in ('density','millilitres') or not g: continue
        if d4: skipped['brand']+=1;continue
        if d1 in UNIT: ru,en=UNIT[d1]; kind='item' if ru=='шт' else 'unit'
        elif d1 in ITEM or d1 in MULTI: ru,en,kind=SHT,d1,'item'
        else: skipped[d1]+=1;skipped_food[k]+=1;continue
        if d1=='cob' and ru=='початок' and (d2 or str(foods[k]['group'])[:2] not in ('24',)):
            if d2 in ('slice',): ru,en,kind='ломтик','cob loaf slice','unit'
            else: skipped['cob-bread']+=1;continue
        if d1 in('baguette','ciabatta','sourdough','turkish bread','cob') and d2=='slice' and d3 in(None,'regular'):
            ru,en,kind,d2='ломтик',d1+' slice','unit',None
        if d1=='slice' and d2=='sandwich size': d2=None
        if d1=='drink bottle': d1='bottle'; ru,en,kind='бутылка','drink bottle','unit'
        if d1=='bottle' and d2=='full': d2=None
        size=d2
        if kind=='item' or d1 in('mushroom','melon'):
            if d2 in SIZE_SMALL and d2!='small/medium': slot='маленький'
            elif d2 in SIZE_LARGE and d2!='medium/large': slot='большой'
            elif d2 in SIZE_MID or d2 in('small/medium','medium/large'): slot=ru
            else: slot=None
            if slot is None: skipped['item-odd:'+d1+'/'+str(d2)]+=1;continue
            key=slot if ru=='шт' else ru
            if ru!='шт' and slot!=ru: continue
        else:
            if d2 not in SIZE_MID and not (d1=='packet' and d2 in('single serve',)) : 
                if d2 in('medium','regular'): pass
                else: skipped['unit-size:'+d1+'/'+str(d2)]+=1; continue
            key=ru
        grams=g
        note=''
        if d1=='tablespoon' and vol==20: grams=g*15/20; note='20 мл → 15 мл'
        out.setdefault(k,collections.defaultdict(list))[key].append((grams,d1,d2,d3,vol,note,r[3],en))
    # resolve duplicates: prefer d2 medium/regular/None; else median
    res={}
    amb=0
    for k,m in out.items():
        rr={}
        for key,lst in m.items():
            pref=[x for x in lst if x[2] in ('medium','regular',None)] or lst
            pref=sorted(pref,key=lambda x:x[0])
            pick=pref[(len(pref)-1)//2]
            if len(pref)>1: amb+=1
            rr[key]=dict(g=pick[0],d1=pick[1],d2=pick[2],vol=pick[4],note=pick[5],mid=pick[6],en=pick[7],alts=len(pref))
        # шт only if no маленький/большой orphan
        if ('маленький' in rr or 'большой' in rr) and 'шт' not in rr:
            rr.pop('маленький',None);rr.pop('большой',None)
        PRODUCE={'apple','banana','pear','peach','plum','apricot','mandarin','grape','nectarine','carrot','kiwifruit','fruit','cherry','berry'}
        if 'пачка' in rr and 'шт' in rr and rr['шт']['d1'] in PRODUCE: rr.pop('пачка')
        if rr: res[k]=rr

    ORDER = ['маленький', 'шт', 'большой']
    EN = {'маленький': 'small', 'большой': 'large'}
    n = 0
    for k, f in foods.items():
        keep = [p for p in f['portions'] if p['source'] == 'AFCD']
        m = res.get(k, {})
        for key in sorted(m, key=lambda x: (ORDER.index(x) if x in ORDER else 3, x)):
            v = m[key]
            en = v['en'] if key not in EN else EN[key] + ' ' + v['en']
            p = dict(ru=key, en=en, g=round(v['g'], 4), source=SOURCE, measureId=v['mid'])
            if v['note']:
                p['note'] = v['note']
            require(p['g'] > 0, k)
            keep.append(p)
        if m:
            n += 1
        f['portions'] = keep
    d['source']['portionsSource'] = dict(name='AUSNUT 2023 – Food measures', publisher='Food Standards Australia New Zealand',
        url=FILE_URL, sha256=hashlib.sha256(pathlib.Path(a.measures).read_bytes()).hexdigest(),
        license='CC BY 4.0 (FSANZ copyright page)', note='Меры без марки; ложка 20 мл → 15 мл; из нескольких вариантов — средний.')
    raw = json.dumps(d, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
    with target.open('wb') as fp, gzip.GzipFile(filename='', mode='wb', fileobj=fp, mtime=0, compresslevel=9) as z:
        z.write(raw)
    print('foods with AUSNUT portions', n, 'of', len(foods), 'bytes', len(raw), 'sha256', hashlib.sha256(raw).hexdigest())


if __name__ == '__main__':
    main()
