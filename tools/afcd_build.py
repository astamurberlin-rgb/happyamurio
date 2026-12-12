"""Build FSANZ AFCD Release 3 from original workbooks. Python 3.10+, stdlib only."""
import argparse
import gzip
import hashlib
import json
import math
import re
import xml.etree.ElementTree as ET
import zipfile
from collections import Counter
from pathlib import Path
from urllib.parse import quote

TABLES = Path(__file__).resolve().parents[1] / 'sources' / 'afcd'
VERSION = 'AFCD Release 3 · декабрь 2025 · русские названия 2026-12-13'
PAGE = 'https://www.foodstandards.gov.au/science-data/food-nutrient-databases/afcd'
LICENSE = 'https://www.foodstandards.gov.au/science-data/monitoringnutrients/afcd/datauserlicenceagreement'
CREDIT = ('© Food Standards Australia New Zealand. Australian Food Composition Database – Release 3 (2025), '
          + PAGE + '. Лицензия: FSANZ Data User Licence Agreement. Русские названия, порции и сопоставление '
          'показателей — Amurio Meal; FSANZ их не проверял и не одобрял. Данные австралийские и могут не подходить для других стран.')
LIMIT = ('Данные могут отражать средний состав конкретных образцов на момент исследования. '
         'Состав разных партий и марок может существенно различаться в зависимости от сезона, '
         'обработки, происхождения ингредиентов и способа расчёта. FSANZ не гарантирует точность '
         'и пригодность данных для конкретной цели. См. Limitation of Data Statement и разделы 7–8 лицензии.')
HASHES = {
    'Food Details': '69aa096c45cb0699db60a9c544442312e9ff09af587b99c42dc78bc26f689629',
    'Food group information': 'e2d0507394ce5c2abe1f186d36058affa6d532c0d50ea18cf98908e368e17e90',
    'Nutrient details': '7c455129a90e65d29840ecd188fa223cca8bdf0729b21efebc286884d69fafaa',
    'Nutrient profiles': '14cb3e73dbf58987b440e6299624c0fefd7a4e61591fc1f753995d9534e0efc9',
    'Recipes': '81925cd790b4d914e9016fe71e273e4b5823cbcea7d6aafc277ebbc160e762ef',
    'Reference List': '970bd41a4a85f172ca152c61561027c7970c70ed179e757a7b3c541e02497160',
    'About': '4bab2ee27256e0f4976038c912697a35e55edd0387759c05d551baf621e1a78a',
}
GROUPS = ('Безалкогольные напитки|Зерновые и продукты из зерна|Мучные изделия и блюда из злаков|'
          'Жиры и масла|Рыба и морепродукты|Фрукты и ягоды|Яйца|Мясо, птица и дичь|Молочные продукты|'
          'Заменители молока и мяса|Супы|Семена и орехи|Соусы и приправы|Овощи|Бобовые|Закуски|'
          'Сахар и сладкие продукты|Кондитерские изделия и батончики|Алкогольные напитки|Специальное питание|'
          'Прочие продукты|Детское питание|Рептилии, земноводные и насекомые').split('|')
NZ = re.compile(r'(?:New Zealand|\bNZ)\s*(?:Food|FC|20\d\d)|FOODfiles|tables from NZ|Athar|foodcomposition\.co\.nz', re.I)
# Nutrients carried from a named donor in Sampling Details, without a recipe key.
CARRY = {'F009115': 'F009125', 'F006165': 'F006163', 'F009880': 'F007619',
         'F002514': 'F002522', 'F004815': 'F004816'}


def require(test, message):
    if not test:
        raise ValueError(message)


def column(n):
    result = ''
    while n:
        n, j = divmod(n - 1, 26)
        result = chr(j + 65) + result
    return result


def sheet(path, n):
    with zipfile.ZipFile(path) as z:
        strings = [''.join(t.text or '' for t in s.findall('.//{*}t'))
                   for s in ET.fromstring(z.read('xl/sharedStrings.xml'))]
        with z.open(f'xl/worksheets/sheet{n}.xml') as stream:
            for _, row in ET.iterparse(stream):
                if not row.tag.endswith('}row'):
                    continue
                cells = []
                for c in row.findall('{*}c'):
                    v = c.findtext('{*}v')
                    if v is None or v == '':
                        continue
                    i = 0
                    for ch in re.match('[A-Z]+', c.get('r'))[0]:
                        i = 26 * i + ord(ch) - 64
                    cells.extend([None] * (i - len(cells)))
                    cells[i-1] = strings[int(v)] if c.get('t') == 's' else v
                if cells:
                    yield cells
                row.clear()


def exclude(details, recipes):
    rejected = {k: 'NZ' for k, r in details.items() if NZ.search(r[5])}
    require(len(rejected) == 100 and set(CARRY.values()) <= rejected.keys(), 'Check NZ sources')
    rejected.update(CARRY)
    for r in recipes:
        require(r[0] in details and r[3] in details, f'Unknown recipe key {r[:4]}')
    while True:
        n = len(rejected)
        for r in recipes:
            if r[3] in rejected:
                rejected.setdefault(r[0], r[3])
        if len(rejected) == n:
            break
    require(len(rejected) == 154, 'NZ dependencies changed')
    return rejected


def load(name):
    return json.loads((TABLES / (name + '.json')).read_text(encoding='utf-8'))


def by_code(rows):
    result = {}
    for r in rows:
        require(re.fullmatch(r'F\d{6}', r[0]) and r[0] not in result, f'Invalid or duplicate key {r[0]}')
        result[r[0]] = r
    return result


def number(x):
    if x is None:
        return None
    value = float(x)
    require(math.isfinite(value) and value >= 0, 'Invalid value ' + x)
    return int(value) if value.is_integer() else value


def verify(foods, profiles, definitions, expected):
    counts = Counter()
    ids, titles = set(), set()
    for f in foods:
        k = f['foodCode']
        row = profiles[k]
        ru = f['names']['ru']
        require(f['id'] == 'afcd:' + k and k not in ids and ru.strip() and ru.casefold() not in titles, k)
        ids.add(k)
        titles.add(ru.casefold())
        source, normalized = {}, {}
        for i, (code, d) in enumerate(definitions.items(), 4):
            raw = number(row[i]) if i < len(row) else None
            if raw is None:
                counts['blank'] += 1
                continue
            counts['numeric'] += 1
            counts['zero'] += raw == 0
            source[code] = raw
            if d['standard']:
                normalized[d['key']] = raw * d['factor']
                counts['mapped'] += 1
        require(source == f['sourceNutrients'] and normalized == f['nut'] and 'salt' not in normalized, k)
        require(all(p['source'] == 'AFCD' and p['g'] > 0 and p['ru'] and p['en'] for p in f['portions']), k)
        counts['no_energy'] += 'kcal' not in normalized
        counts['new'] += f['newToMeal']
        counts['borrowed'] += f['metadata']['Derivation'] == 'Borrowed'
        counts['with_portion'] += bool(f['portions'])
    require(ids == expected, 'Unexpected coverage')
    return dict(counts)


def build(src, out):
    paths, links = {}, {}
    for key, sha in HASHES.items():
        name = ('About the Australian Food Composition Database - Release 3.pdf' if key == 'About'
                else 'AFCD Release 3 - ' + key + '.xlsx')
        f = src / name
        if not f.exists():
            f = src / quote(name)
        require(hashlib.sha256(f.read_bytes()).hexdigest() == sha, 'SHA-256 mismatch: ' + name)
        paths[key] = f
        links[key] = dict(url='https://www.foodstandards.gov.au/sites/default/files/2025-12/' + quote(name), sha256=sha)
    info = list(sheet(paths['Food Details'], 2))
    details = by_code(info[2:])
    table = list(sheet(paths['Nutrient profiles'], 2))
    profiles = by_code(table[2:])
    liquids = by_code(list(sheet(paths['Nutrient profiles'], 3))[2:])
    require(details.keys() == profiles.keys() and len(details) == 1588, 'Key mismatch')
    require(liquids.keys() == {k for k, r in details.items() if number(r[8])}, 'Density mismatch')
    recipes = list(sheet(paths['Recipes'], 2))[2:]
    rejected = exclude(details, recipes)
    names = load('names-ru')
    translations = {r['code']: r for r in names}
    comparisons = load('matches')
    expected = details.keys() - rejected.keys()
    require(len(names) == len(translations) and translations.keys() == expected == comparisons.keys(), 'Translation keys')
    definitions = load('nutrients')
    require(len(definitions) == len(table[1]) - 4 == 268, 'Column count')
    for i, (code, d) in enumerate(definitions.items(), 4):
        label, unit = re.fullmatch(r'(.+?)\s*\(([^()]+)\)', ' '.join(table[1][i].split())).groups()
        require(code == d['id'] == column(i+1) and d['name'] == label, 'Header ' + code)
        require(d['unit'] == {'mg':'мг','g':'г','ug':'мкг','kJ':'кДж','%T':'%','mg/gN':'мг/г азота'}[unit], code)
        require(d['factor'] in (1, .001, 1/4.184), code)
    groups = {r[0]: dict(en=r[1].strip(), ru=GROUPS[int(r[0])-11])
              for r in list(sheet(paths['Food group information'], 2))[3:] if r[0]}
    foods = []
    for k in sorted(expected):
        r, profile, t = details[k], profiles[k], translations[k]
        require(r[3] == profile[3] == t['en'] and r[3] in t['aliases'], 'Name mismatch ' + k)
        raw, nut = {}, {}
        for code, cell in zip(definitions, profile[4:]):
            if cell is None:
                continue
            d = definitions[code]
            raw[code] = number(cell)
            if d['standard']:
                nut[d['key']] = raw[code] * d['factor']
        sg = number(r[8])
        portions = [dict(ru='мл', en='mL', g=sg, source='AFCD')] if sg else []
        meta = dict(zip(info[1], r))
        for key in info[1][6:9]:
            meta[key] = number(meta[key])
        f = dict(id='afcd:'+k, foodCode=k, metadata=meta, basis=dict(value=100, unit='g'),
                 names=dict(en=r[3], ru=t['ru']), aliases=t['aliases'],
                 nameOrigins={'ru':'перевод Михалыча · 2026-12-13'}, group=r[1][:2],
                 nut=nut, sourceNutrients=raw, sourceMarks={}, portions=portions,
                 ediblePortion=number(re.match(r'(\d+(?:\.\d+)?)\s*%', r[9])[1]),
                 newToMeal=comparisons[k]['newToMeal'])
        require(f['group'] in groups and type(f['newToMeal']) is bool, k)
        if sg:
            f['specificGravity'] = sg
        if 'kcal' in nut:
            f['sourceMarks']['E'] = dict(derived='unit', unit='кДж', targetUnit='ккал')
        foods.append(f)
    stats = verify(foods, profiles, definitions, expected)
    source = dict(id='AFCD', revision=20251223, url=PAGE, files=links,
                  license='FSANZ Data User Licence Agreement (based on CC BY-SA 3.0 Australia)',
                  licenseUrl=LICENSE, attribution=CREDIT, limitations=LIMIT,
                  notice='Australian data may not be appropriate for use in other countries.',
                  excluded=sorted(rejected))
    payload = dict(version=VERSION, source=source, nutrientDefinitions=definitions, groups=groups, foods=foods)
    raw = json.dumps(payload, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode()
    out.mkdir(parents=True, exist_ok=True)
    target = out / 'afcd-3.json.gz'
    with target.open('wb') as fp, gzip.GzipFile(filename='', mode='wb', fileobj=fp, mtime=0, compresslevel=9) as z:
        z.write(raw)
    require(gzip.decompress(target.read_bytes()) == raw, 'gzip')
    print(dict(foods=len(foods), excluded=len(rejected), **stats))
    print(len(raw), hashlib.sha256(raw).hexdigest())


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--src', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    build(args.src, args.out)

