"""Чистит найденные строки, склеивает одинаковые, даёт ключи. python3 build_strings.py occ.json strings.json"""
import json, re, sys, collections

occ = json.load(open(sys.argv[1]))['occ']
CYR = re.compile(r'[А-Яа-яЁё]')

def drop(o):
    f, ctx, t = o['file'], o.get('ctx') or '', o['text']
    if o['kind'] in ('PARSE FAIL', 'SKIPPED json script'):
        return 'service'
    if f == 'meal-34/index.html' and re.match(r'var (BLS_SYN|BASE)\b', ctx):
        return 'product names / search words'
    if f == 'meal-34/catalog-preview.js' and '.foods' in ctx:
        return 'product names'
    if f == 'meal-34/catalog.js' and ctx.startswith('prop ru'):
        return 'product names'
    if 'missLog()' in ctx:
        return 'internal log'
    if re.match(r'^\^', t) or re.search(r'\(\?|\$$', t):
        return 'search pattern'
    if re.match(r'^>', t) or re.search(r'<$', t):
        return 'markup fragment'
    # окончания, которые код приклеивает к русскому слову (род, число): переводить нечего
    if t in ('а', 'о', 'ы', 'ся', 'сь', 'ась', 'ось', 'ая', 'ое', 'ые', 'ий', 'ой'):
        return 'Russian word ending'
    m = re.match(r'prop ([^,]+)', ctx)
    if m and CYR.search(m.group(1).split('.')[-1]):
        return 'measure word forms (keyed by Russian word)'
    return None

dropped = collections.Counter()
clean = []
ATTR = re.compile(r'([a-zA-Z][\w-]*)="([^"]*)"')
for o in occ:
    why = drop(o)
    if why:
        dropped[why] += 1
        continue
    t = o['text']
    # строка с HTML-атрибутами без тегов: placeholder="..."
    if '="' in t and o['kind'] == 'js':
        attrs = [(n, v) for n, v in ATTR.findall(t) if CYR.search(v)]
        rest = ATTR.sub('', t)
        if attrs and not CYR.search(rest):
            for n, v in attrs:
                clean.append({**o, 'kind': f'[{n}]', 'text': v.strip()})
            continue
    clean.append(o)

TR = dict(zip('абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
              ['a','b','v','g','d','e','e','zh','z','i','y','k','l','m','n','o','p','r','s','t','u','f','kh','ts','ch','sh','shch','','y','','e','yu','ya']))
def slug(text):
    t = re.sub(r'\{[^}]*\}', ' ', text)
    t = re.sub(r'<[^>]+>', ' ', t).lower()
    t = ''.join(TR.get(c, c) for c in t)
    words = re.findall(r'[a-z0-9]+', t)
    s = '_'.join(words[:5])[:40].strip('_')
    return s or 'text'

groups = collections.OrderedDict()
for o in clean:
    groups.setdefault(o['text'], []).append(o)

def scope(os_):
    apps = {o['app'] for o in os_}
    if len(apps) > 1 or all('/shared/' in o['file'] for o in os_):
        return 'common'
    return next(iter(apps))

def where(os_):
    # общие файлы трёх выпусков склеиваем: shared/x.js:12 (day, meal, sport)
    seen = collections.OrderedDict()
    for o in os_:
        f = o['file']
        f = re.sub(r'^(day-62|meal-34|sport-46)/shared/', 'shared/', f)
        k = (f, o['line'])
        seen.setdefault(k, set()).add(o['app'])
    parts = []
    for (f, line), apps in seen.items():
        loc = f + (f':{line}' if line else '')
        if f.startswith('shared/'):
            loc += ' (' + ', '.join(sorted(apps)) + ')'
        parts.append(loc)
    return parts

# ключи уже переведённых строк не меняются: третье слово — прежний strings.json
prev = {}
if len(sys.argv) > 3:
    try:
        prev = {x['ru']: x['key'] for x in json.load(open(sys.argv[3], encoding='utf-8'))}
    except FileNotFoundError:
        pass
used = set(prev.values())
out = []
for text, os_ in groups.items():
    if text in prev:
        key = prev[text]
    else:
        base = scope(os_) + '.' + slug(text)
        key, i = base, 2
        while key in used:
            key = f'{base}_{i}'; i += 1
        used.add(key)
    kinds, ctxs = [], []
    for o in os_:
        k = o['kind']
        if k not in kinds: kinds.append(k)
        c = o.get('ctx') or ''
        if c and c not in ctxs: ctxs.append(c)
    out.append({'key': key, 'ru': text, 'apps': sorted({o['app'] for o in os_}), 'where': where(os_),
                'kind': kinds[:4], 'ctx': ctxs[:3]})

json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print('strings', len(out), 'chars', sum(len(x['ru']) for x in out), 'dropped', dict(dropped))
print(collections.Counter(x['key'].split('.')[0] for x in out))
