"""Кавказская кухня 1.2 (22.12.2026): грузинская, армянская, дагестанская и адыгейская части дополнены по рецептам,
восстановленным из чисел самих блюд (kav12-recipes.json рядом); абхазская часть пересчитана с травами и основой лодочки.

Правило Астамура 05.12.2026: «нет данных» — только если показателя нет ни у одного ингредиента, иначе сумма известных,
ключ — в m[код].pt. Числа каталога 1.0 не меняются ни в одном блюде. Рецепт берётся, только если повторяет прежние числа блюда.

Каталог 1.0, 1.1, BLS 4.0 и абхазские рецепты читаются из ветки meal-libraries.
Запуск: python3 -I scripts/kav/build_kav12.py [куда.json]   (по умолчанию data/kav-1.2.json)"""
import io, json, os, re, subprocess, sys, tarfile, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.environ.get('HAPPY_REPO', os.path.join(HERE, '..', '..'))
REF = os.environ.get('HAPPY_LIBRARIES_REF', 'origin/meal-libraries')
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REPO, 'data', 'kav-1.2.json')


def git(*args):
    return subprocess.run(['git', '-C', REPO, *args], capture_output=True, check=True).stdout


def load(path):
    return json.loads(git('show', REF + ':' + path))


def abkhaz_page():
    """Страница «Абхазская кухня в граммах» и её разбор лежат в meal-libraries: sources/kav."""
    with tempfile.TemporaryDirectory() as tmp:
        tarfile.open(fileobj=io.BytesIO(git('archive', REF, 'sources/kav'))).extractall(tmp, filter='data')
        folder = os.path.join(tmp, 'sources', 'kav')
        sys.path.insert(0, folder)
        from parse_page import parse
        return parse(os.path.join(folder, 'abkhaz-v2.html'))


OLD, V11, BLS = load('data/kav.json'), load('data/kav-1.1.json'), load('data/bls40.json')
KEYS = OLD['keys']
assert KEYS == V11['keys'] == BLS['keys']
FOUND = json.load(open(os.path.join(HERE, 'kav12-recipes.json'), encoding='utf-8'))


def row(r):
    return {k: (r[4 + i] if 4 + i < len(r) else None) for i, k in enumerate(KEYS)}


BASE = {r[0]: row(r) for r in OLD['f']}            # 1.0: эти числа не трогаем
NEW = {r[0]: row(r) for r in OLD['f']}
TABLE = {r[0]: row(r) for r in BLS['f']}
NAME = {r[0]: r[1] for r in OLD['f']}
CODE = {r[1]: r[0] for r in OLD['f']}

# Свои строки каталога: травы, хмели-сунели, сода
OWN = dict(FOUND['строки'])
dry = TABLE['R231000']                               # базилик сушёный: им каталог 1.0 считал сушёные травы
OWN['сушёные травы'] = dry
OWN['хмели-сунели'] = {k: None if OWN['кориандр'][k] is None or dry[k] is None else .4 * OWN['кориандр'][k] + .6 * dry[k] for k in KEYS}
OWN['сода'] = {k: 0 for k in KEYS} | {'na': 27370, 'salt': 68.4}

# Сохранность витаминов при готовке — та же, что в каталоге 1.0 и 1.1; спирт при варке и тушении — 0,15
# (так вышло у хашламы и кололака, где спирт в каталоге посчитан, и по калориям чакапули)
KEEP = {'bake': {'b1': .8, 'b2': .9, 'b3': .95, 'b5': .85, 'b6': .85, 'b7': .85, 'b9': .75, 'b12': .9, 'vC': .6, 'vA': .9, 'vE': .9, 'bcar': .9},
        'fry': {'b1': .75, 'b2': .9, 'b3': .85, 'b5': .8, 'b6': .75, 'b7': .85, 'b9': .7, 'b12': .85, 'vC': .6, 'vA': .85, 'vE': .85, 'bcar': .9},
        'boil': {'b1': .7, 'b2': .85, 'b3': .85, 'b5': .8, 'b6': .7, 'b7': .8, 'b9': .6, 'b12': .85, 'vC': .5, 'vA': .9, 'vE': .9, 'bcar': .9},
        'stew': {'b1': .65, 'b2': .85, 'b3': .8, 'b5': .75, 'b6': .65, 'b7': .8, 'b9': .6, 'b12': .8, 'vC': .55, 'vA': .85, 'vE': .85, 'bcar': .9},
        'raw': {}}
SPIRIT = .15
COOKED = re.compile(r'1[3-9]\d$')                    # строка BLS уже готового продукта: потери в ней учтены


def sig(v, n):
    return float('%.*g' % (n, v))


def total(items, key, method, spirit=False):
    """items: [(строка | None, граммы на 100 г готового, готовится ли)] → сумма известных, всё ли известно"""
    known = [(r[key], g, c) for r, g, c in items if r is not None and r.get(key) is not None]
    if not known:
        return None, False
    keep = SPIRIT if key == 'alc' and spirit else KEEP[method].get(key, 1)
    return sum(v * g / 100 * (keep if c else 1) for v, g, c in known), len(known) == len(items)


PART, REPORT = {}, {}


def fill(code, items, method, digits, spirit=False):
    """Пустые числа 1.0 → сумма известных ингредиентов. Сумма 0 при неполных данных — «нет данных», а не 0 (05.12.2026)."""
    r, part, done = NEW[code], [], 0
    for k in KEYS:
        if k == 'water':
            continue
        if BASE[code][k] is not None:
            if any(x is not None and x.get(k) is None for x, g, c in items):
                part.append(k)                       # прежний расчёт считал это нулём
            continue
        s, full = total(items, k, method, spirit)
        if s is None or (s == 0 and not full):
            continue
        r[k] = sig(s, digits)
        done += 1
        if not full:
            part.append(k)
    if part:
        PART[code] = part
    REPORT[code] = done


def verify(code, items, method, spirit):
    """Рецепт обязан повторять прежние числа блюда: в среднем до 0,5 %, каждое основное — до 3 %."""
    errs = {}
    for k in KEYS:
        if k == 'water' or BASE[code][k] is None:
            continue
        s = total(items, k, method, spirit)[0] or 0
        if k == 'kcal' and spirit:
            s -= 7 * (1 - SPIRIT) * (sum((r.get('alc') or 0) * g / 100 for r, g, c in items if c))
        errs[k] = abs(s - BASE[code][k]) / max(abs(BASE[code][k]), 2e-3)
    main = [e for k, e in errs.items() if k not in KEEP['bake'] and k not in ('vD', 'vK', 'carx', 'alc')]
    assert sum(main) / len(main) < .005 and max(main) < .03, (code, NAME[code], sorted(errs.items(), key=lambda t: -t[1])[:4])
    return sum(main) / len(main), max(main), sum(errs.values()) / len(errs)


def found(code):
    p = FOUND['рецепты'][code]
    assert p['название'] == NAME[code]

    def items(dishes):                               # свои блюда-ингредиенты (сулугуни, аджика) — строками 1.0 или уже дополненными
        return [(OWN.get(n) or dishes.get(n) or TABLE[n], g, not (n in p['после готовки'] or (n in TABLE and COOKED.search(n))))
                for n, g in p['граммы на 100 г готового'].items()]
    CHECK[code] = verify(code, items(BASE), p['способ'], p['спирт выпаривается'])   # прежние числа считались по строкам 1.0
    fill(code, items(NEW), p['способ'], 3, p['спирт выпаривается'])


CHECK = {}
found('ZA08C')                                       # основа лодочки нужна абхазским лодочкам

# ── Абхазская часть: граммы — со страницы, травы теперь считаются
PAGE = {CODE[p['name']]: p for p in abkhaz_page()}
ROWS = {'Сулугуни': 'ZA10B', 'Сулугуни мягкий (свежий)': 'ZA10A', 'Сулугуни твёрдый (выдержанный)': 'ZA10C', 'Сулугуни копчёный': 'ZA10D',
        'Мясо копчёное по-абхазски (сухое)': 'ZA30', 'Лодочка — тесто и сыр — основа на 6 лодочек': 'ZA08C'}
HERBS = {'Кинза': 'кинза', 'Укроп': 'укроп', 'Мята': 'мята', 'Кориандр (семена, молотый)': 'кориандр', 'Хмели-сунели': 'хмели-сунели',
         'Пряные травы сушёные (уцхо-сунели, чабер, бархатцы)': 'сушёные травы'}
UNKNOWN = {'Ноги говяжьи (кожа, сухожилия, мясо без кости)', 'Ореховая паста для ачапы — на 3 вида'}
METHOD = {'ZA01A': 'boil', 'ZA02': 'boil', 'ZA03': 'bake', 'ZA04': 'bake', 'ZA05': 'bake', 'ZA09': 'bake', 'ZA11A': 'fry', 'ZA11B': 'fry', 'ZA12': 'boil',
          'ZA13': 'boil', 'ZA14': 'stew', 'ZA18': 'fry', 'ZA19': 'boil', 'ZA23': 'boil', 'ZA24': 'stew', 'ZA26B': 'boil', 'ZA27': 'stew', 'ZA28': 'stew',
          'ZA29': 'stew', 'ZA31': 'fry', 'ZA34A': 'stew', 'ZA38': 'boil', 'ZA41': 'boil', 'ZA43C': 'boil', 'ZA43A': 'boil', 'ZA43B': 'boil', 'ZA44': 'boil'}
NUTS_RAW = {'ZA38', 'ZA43C', 'ZA43A', 'ZA43B'}


def page_items(code):
    out = []
    for i in PAGE[code]['ings']:
        n = i['as'].replace('блюдо ', '').replace(' наш', '').strip()
        g = 211.9 if code == 'ZA39' and i['code'] == 'R111000' else i['g']   # красная аджика — 30 % соли (решение 05.12.2026)
        if i['kind'] == 'bls':
            r = TABLE[i['code']]
        elif n in ROWS:
            r = NEW[ROWS[n]]
        elif n in HERBS:
            r = OWN[HERBS[n]]
        elif n in UNKNOWN:
            r = None
        else:
            r = NEW[CODE[n]]
        cooked = code in METHOD and 'после готовки' not in i['note'] and not (i['kind'] == 'bls' and COOKED.search(i['code'])) and not (code in NUTS_RAW and i['code'] in ('H120100', 'H130100'))
        out.append((r, g, cooked))
    return out


def page_yield(code, items):
    if code == 'ZA39':
        return 666.6                                 # выход аджики каталога (по её калориям)
    if code == 'ZA12':
        return (sum((r['kcal'] if r else 0) * g / 100 for r, g, c in items) - 6.9 + 7) / BASE[code]['kcal'] * 100
    return PAGE[code]['cooked']


first = ['ZA39', 'ZA25', 'ZA41']
for code in first + [c for c in PAGE if c not in first and c != 'ZA08C']:
    items = page_items(code)
    y = page_yield(code, items)
    fill(code, [(r, g / y * 100, c) for r, g, c in items], METHOD.get(code, 'raw'), 4)

# ── Остальные кухни: восстановленные рецепты
for code in FOUND['рецепты']:
    if code != 'ZA08C':
        found(code)

# Жингялов хац: состав зелени не восстановлен, но в тесте и зелени нет ретинола, поэтому весь витамин A блюда — из каротина:
# A = бета-каротин / 12 + прочие каротиноиды / 24 (так считает BLS). Сохранность на сковороде: A 0,85, каротин 0,9; прочие каротиноиды зелени ≈ 0,1 мг.
NEW['ZMAM05']['bcar'] = sig(12 * (BASE['ZMAM05']['vA'] / .85 * .9) / 1000 - .1 / 2, 2)
PART.setdefault('ZMAM05', []).append('bcar')
REPORT['ZMAM05'] = 1

out = json.loads(json.dumps(OLD))
out['v'], out['date'] = 'kav-1.2', '2026-12-22'
out['src'] = V11['src'] + '; 22.12.2026: остальные кухни — по рецептам, восстановленным из чисел блюд, абхазская часть — с травами'
for r in out['f']:
    r[4:4 + len(KEYS)] = [NEW[r[0]][k] for k in KEYS]
    if r[0] in PART:
        out['m'][r[0]]['pt'] = PART[r[0]]

# Сверка: ни одно число 1.0 не изменилось, ни одно заполненное в 1.1 не пропало
changed = {}
for r, o, v in zip(out['f'], OLD['f'], V11['f']):
    for i, k in enumerate(KEYS):
        a, b, c = r[4 + i], o[4 + i], v[4 + i]
        assert b is None or a == b, (r[0], k)
        assert c is None or a is not None, ('пропало', r[0], k)
        if b is None and c is not None and a != c:
            changed[r[0], k] = (c, a)
with open(OUT, 'w', encoding='utf-8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
empty = sum(r[4 + i] is None for r in out['f'] for i in range(len(KEYS)))
was = sum(r[4 + i] is None for r in V11['f'] for i in range(len(KEYS)))
print('пусто было', was, '→ стало', empty, '; уточнено чисел 1.1 (травы):', len(changed))
if os.environ.get('HAPPY_VERBOSE'):
    for c, e in CHECK.items():
        print(c, NAME[c], 'основные: в среднем %.2f %%, хуже всего %.1f %%; все с витаминами %.2f %%' % tuple(100 * x for x in e), 'заполнено', REPORT[c])
    for k, v in changed.items():
        if abs(v[1] - v[0]) > .1 * abs(v[0]):
            print(k, v)
