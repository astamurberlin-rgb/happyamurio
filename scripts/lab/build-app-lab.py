#!/usr/bin/env python3
"""Лаборатория одного приложения: из собранной лаборатории (scripts/build-lab.py) берёт только Day, Meal или Sport
и сразу открывает его уже со входом — вымышленным аккаунтом лаборатории.

    python3 -I scripts/build-lab.py /home/claude/lab-all
    python3 -I scripts/lab/build-app-lab.py day /home/claude/lab-all /home/claude/lab-day

Четвёртое слово --sample-measurements добавляет в лабораторию пример замеров тела (scripts/lab/sample-measurements.js):
таблица замеров открывается сразу с историей. Тоже только в лабораторной копии.

Слово --sample-journal добавляет пример записей двух других приложений (scripts/lab/sample-journal.js): отметки и сон Day,
еда и добавки Meal, тренировка Sport за сегодня и вчера — для ленты журнала и ответов бота. Тоже только в лабораторной копии.

Лаборатория открывается по-русски, пока язык не выбран (scripts/lab/lang-ru.js), и отдаёт вопросы, которых бот не знает,
модели страницы claude.ai с журналом bot_questions (scripts/lab/lab-ask.js; не в пробной копии для сайта). 21.12.2026.

Слово --keyboard-badge добавляет плашку с цифрами клавиатуры (scripts/lab/keyboard-badge.js) — для пробы на iPhone.

Слово --site-trial делает из лаборатории пробную копию для сайта amurio.app (scripts/lab/site-trial.js): её кладут
отдельной папкой на сайт, когда нужно проверить то, что видно только настоящей странице в Safari и со значка «Домой».
Памятью браузера такая копия не пользуется совсем — вход и записи придуманного аккаунта живут до закрытия страницы,
настоящие приложения на том же сайте она не задевает. Скрипт вставляется в саму страницу, первым. На сайт — по слову
Астамура; после приёмки папку убрать.

Слово --haiku (только вместе с --site-trial, только Meal) отправляет фразы чата к языковой модели (scripts/lab/haiku-chat.js):
модель возвращает разбор, записывает бот приложения в придуманный дневник. Для вызова модели копия берёт временный пропуск
настоящего входа Meal на этом устройстве — до отделения памяти, только его и только для чтения (просьба Астамура 05.12.2026).

Лаборатория Day (не --site-trial) сама пишет фразы чата дня, ответы бота и нажатые кнопки в базу своей страницы
на claude.ai (scripts/lab/day-turns-cloud.js, коллекция day_turns, 30 дней): Claude читает их оттуда, как журнал Meal.
Без базы (не claude.ai) скрипт молчит. «Да» Астамура 16.12.2026.

Слово --guide (только Day) добавляет макет «чат показывает дорогу» (scripts/lab/day-guide/, Астамур 23.12.2026): свёрнутый чат
поверх страницы, подсказки «нажми сюда» и показ сценария. Публикуется отдельной страницей, а не по постоянной ссылке Day.

Решение Астамура 17.11.2026: в лаборатории — одно приложение, без выбора из трёх и без входа руками.

ВАЖНО. Вход сам по себе делает только лабораторная копия: скрипт lab/app-autologin.js вставляется в страницу
при сборке этой папки. В файлах приложений (day-NN/, meal-NN/, sport-NN/) его нет — на сайте вход обычный.
Не переносить app-autologin.js и вставку его тега в выпуск.

— Claude · 17.11.2026
"""
import datetime, hashlib, json, os, re, shutil, subprocess, sys

NAMES = {'day': 'Day', 'meal': 'Meal', 'sport': 'Sport'}
app, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
sample = '--sample-measurements' in sys.argv[4:]
journal = '--sample-journal' in sys.argv[4:]
badge = '--keyboard-badge' in sys.argv[4:]
trial = '--site-trial' in sys.argv[4:]
haiku = '--haiku' in sys.argv[4:]
guide = '--guide' in sys.argv[4:]
assert not guide or (sys.argv[1] == 'day' and not trial), '--guide — только для лаборатории Day'
assert not haiku or (trial and app == 'meal'), '--haiku — только для Meal и вместе с --site-trial'
LABEL = ' Amurio' if haiku else ' проба'
assert app in NAMES, 'приложение: day, meal или sport'
repo = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
folder = json.load(open(os.path.join(src, 'shared', 'apps.json'), encoding='utf-8'))[app]['entry'].split('/')[0]
parts = [folder, 'lab', 'shared'] + (['assets'] if app == 'sport' else [])
if os.path.exists(out):
    shutil.rmtree(out)
for part in parts:
    if os.path.exists(os.path.join(src, part)):
        shutil.copytree(os.path.join(src, part), os.path.join(out, part))
shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'app-autologin.js'), os.path.join(out, 'lab', 'app-autologin.js'))
# Лаборатории Day, Meal и Sport по-русски, пока язык не выбран (Астамур, 21.12.2026). Вопросы вне знаний бота — к модели
# страницы и в журнал bot_questions (scripts/lab/lab-ask.js, Астамур 21.12.2026). Обе вещи — не в пробной копии для сайта.
shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'lang-ru.js'), os.path.join(out, 'lab', 'lang-ru.js'))
if not trial:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'lab-ask.js'), os.path.join(out, 'lab', 'lab-ask.js'))
if sample:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'sample-measurements.js'), os.path.join(out, 'lab', 'sample-measurements.js'))
if journal:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'sample-journal.js'), os.path.join(out, 'lab', 'sample-journal.js'))
if haiku:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'haiku-chat.js'), os.path.join(out, 'lab', 'haiku-chat.js'))
    # в копии с Haiku придуманных диктовок шортката нет: в чате они мешали (Астамур 06.12.2026)
    srv = os.path.join(out, 'lab', 'happy-lab-server.js')
    t = open(srv, encoding='utf-8').read()
    a, b = "(function(){var n=box.rows.length?1:4,", "if(!mi.lab){mi.on=1;"
    assert t.count(a) == 1 and t.count(b) == 1, 'в поддельном сервере нет придуманных диктовок'
    t = t.replace(a, "(function(){var n=0,").replace(b, "if(!mi.lab){mi.on=0;")
    open(srv, 'w', encoding='utf-8').write(t)
# Day: фразы чата дня — в облако страницы лаборатории на claude.ai (scripts/lab/day-turns-cloud.js, «Да» Астамура 16.12.2026).
turns = app == 'day' and not trial and not guide
if guide:
    shutil.copytree(os.path.join(repo, 'scripts', 'lab', 'day-guide'), os.path.join(out, 'lab', 'day-guide'))
if turns:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'day-turns-cloud.js'), os.path.join(out, 'lab', 'day-turns-cloud.js'))
if badge:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'keyboard-badge.js'), os.path.join(out, 'lab', 'keyboard-badge.js'))

# Каталоги Meal из невыпущенной ветки (09.12.2026): файл scripts/lab/meal-libraries.ref в общей ветке lab-meal называет ветку
# или изменение каталогов. Только в копии лаборатории: в приложении и на сайте остаётся meal-libraries.
ref_file = os.path.join(repo, 'scripts', 'lab', 'meal-libraries.ref')
if app == 'meal' and os.path.exists(ref_file):
    ref = [x.strip() for x in open(ref_file, encoding='utf-8') if x.strip() and not x.startswith('#')][0]
    assert re.fullmatch(r'[\w./-]+', ref), 'в meal-libraries.ref не ветка и не изменение'
    lib = os.path.join(out, folder, 'food-libraries.js')
    t = open(lib, encoding='utf-8').read()
    old = '/happyamurio/meal-libraries/manifest.json'
    assert t.count(old) == 1, 'в food-libraries.js нет адреса каталогов'
    open(lib, 'w', encoding='utf-8').write(t.replace(old, '/happyamurio/' + ref + '/manifest.json'))
    print('meal: каталоги из', ref)

# Каталоги Meal, файл которых уже лежит в meal-libraries, а записи в manifest.json ещё нет — она появится с выпуском (11.12.2026,
# каталог «Дичь»). Файл scripts/lab/meal-libraries.extra.json: имя библиотеки → запись манифеста. Только в копии лаборатории.
extra_file = os.path.join(repo, 'scripts', 'lab', 'meal-libraries.extra.json')
if app == 'meal' and os.path.exists(extra_file):
    extra = json.load(open(extra_file, encoding='utf-8'))
    assert extra and all(re.fullmatch(r'[a-z0-9-]+', k) and re.fullmatch(r'https://raw\.githubusercontent\.com/astamurberlin-rgb/happyamurio/[a-f0-9]{40}/data/[a-z0-9.-]+', v['url']) for k, v in extra.items()), 'в meal-libraries.extra.json не записи манифеста'
    lib = os.path.join(out, folder, 'food-libraries.js')
    t = open(lib, encoding='utf-8').read()
    # в проверке списка, а не в загрузке: через неё идёт и свежий список, и запомненный на устройстве с прошлого раза
    old = ' return m;\n}\nfunction validEntry('
    assert t.count(old) == 1, 'в food-libraries.js нет проверки списка каталогов'
    open(lib, 'w', encoding='utf-8').write(t.replace(old, ' Object.assign(m.libraries,' + json.dumps(extra, ensure_ascii=False) + ');   // лаборатория: каталоги до выпуска\n' + old))
    print('meal: каталоги до выпуска —', ', '.join(extra))

# Каталоги Meal — файлами самой лаборатории (17.12.2026). claude.ai не пускает страницу лаборатории к другим сайтам
# (fetch к raw.githubusercontent.com запрещён правилами страницы), и все базы в лаборатории стояли «Не удалось загрузить».
# Копии файлов из meal-libraries кладутся в lab/libs/ под теми же адресами манифеста; загрузчик лаборатории берёт их
# отсюда, проверки размера и SHA-256 прежние. Файл больше 30 МиБ (полная MEXT) делится на части — у артефакта предел 32 МиБ
# на файл. Только в лабораторной копии и не в пробной копии для сайта: на сайте и в приложении каталоги грузятся с GitHub.
if app == 'meal' and not trial:
    lib = os.path.join(out, folder, 'food-libraries.js')
    t = open(lib, encoding='utf-8').read()
    ref = 'origin/meal-libraries'
    if os.path.exists(ref_file):
        ref = open(ref_file, encoding='utf-8').read().strip()
    man = json.loads(subprocess.run(['git', '-C', repo, 'show', ref + ':manifest.json'], check=True, capture_output=True).stdout)
    if os.path.exists(extra_file):
        man['libraries'].update(json.load(open(extra_file, encoding='utf-8')))
    NEXT = {'sweet-preserves': 'sweet-preserves2', 'uzbek': 'uzbek2', 'home': 'home2', 'desserts2': 'desserts3', 'kav': 'kav3', 'kav2': 'kav3'}
    if 'kav3' not in man['libraries']:
        NEXT['kav'] = 'kav2'
    libs = os.path.join(out, 'lab', 'libs')
    os.makedirs(libs, exist_ok=True)
    LIMIT = 30 * 1024 * 1024
    where = {}
    for lid, e in sorted(man['libraries'].items()):
        if NEXT.get(lid) in man['libraries'] or lid == 'desserts':
            continue   # прежние издания: загрузчик берёт новое
        m = re.fullmatch(r'https://raw\.githubusercontent\.com/astamurberlin-rgb/happyamurio/([a-f0-9]{40})/(data/[a-z0-9.-]+)', e['url'])
        assert m, 'адрес каталога не из meal-libraries: ' + e['url']
        raw = subprocess.run(['git', '-C', repo, 'show', m.group(1) + ':' + m.group(2)], check=True, capture_output=True).stdout
        name = m.group(1)[:8] + '-' + os.path.basename(m.group(2))
        if name.endswith('.gz'):   # артефакт не отдаёт .gz: сжатый файл — текстом base64, загрузчик раскодирует
            import base64
            raw, name = base64.b64encode(raw), name + '.b64.txt'
        chunks = [raw[i:i + LIMIT] for i in range(0, len(raw), LIMIT)] or [b'']
        names = [name] if len(chunks) == 1 else [name + '.' + str(i) for i in range(len(chunks))]
        for n, c in zip(names, chunks):
            open(os.path.join(libs, n), 'wb').write(c)
        where[e['url']] = ['../lab/libs/' + n for n in names]
    json.dump(man, open(os.path.join(libs, 'manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    head = "(function(root){\n'use strict';\n"
    assert t.count(head) == 1 and t.count('root.fetch(') >= 3, 'в food-libraries.js нет загрузки каталогов'
    shim = ("const LAB_LIBS=" + json.dumps(where) + ";   // лаборатория: каталоги — файлы самой лаборатории (17.12.2026)\n"
            "async function labFetch(url,opts){const u=String(url).split('?')[0];"
            "if(u===manifestURL)return root.fetch('../lab/libs/manifest.json',{cache:'no-store'});"
            "const parts=LAB_LIBS[u];if(!parts)return root.fetch(url,opts);"
            "const bufs=await Promise.all(parts.map(async p=>{const r=await root.fetch(p);if(!r.ok)throw Error('Библиотека недоступна');"
            "if(!/\\.b64\\.txt$/.test(p))return r.arrayBuffer();const b=atob((await r.text()).trim()),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}));"
            "return new Response(new Blob(bufs),{status:200})}\n")
    t = t.replace(head, head + shim).replace('root.fetch(', 'labFetch(').replace('async function labFetch(url,opts){const u=String(url).split(\'?\')[0];if(u===manifestURL)return labFetch(', 'async function labFetch(url,opts){const u=String(url).split(\'?\')[0];if(u===manifestURL)return root.fetch(')
    t = t.replace("if(!parts)return labFetch(url,opts);", "if(!parts)return root.fetch(url,opts);").replace("const r=await labFetch(p);if(!r.ok)throw Error('Библиотека недоступна');", "const r=await root.fetch(p);if(!r.ok)throw Error('Библиотека недоступна');")
    assert t.count('root.fetch(') == 3, 'лаборатория: подмена загрузки каталогов'
    open(lib, 'w', encoding='utf-8').write(t)
    print('meal: каталоги в лаборатории —', len(where), 'файлов,', round(sum(os.path.getsize(os.path.join(libs, f)) for f in os.listdir(libs)) / 1048576, 1), 'МиБ')

title = 'Макет: чат показывает дорогу · Amurio Day' if guide else 'Лаборатория · Happy ' + NAMES[app]
page = os.path.join(out, folder, 'index.html')
s = open(page, encoding='utf-8').read()
tag = '<script src="../lab/happy-lab-server.js"></script>'
assert s.count(tag) == 1, 'в странице нет поддельного сервера лаборатории'
s = s.replace(tag, tag + '\n<script src="../lab/lang-ru.js"></script>'
              + ('\n<script src="../lab/lab-ask.js"></script>' if not trial else '')
              + '\n<script src="../lab/app-autologin.js" defer></script>'
              + ('\n<script src="../lab/sample-measurements.js" defer></script>' if sample else '')
              + ('\n<script src="../lab/sample-journal.js" defer></script>' if journal else '')
              + ('\n<script src="../lab/keyboard-badge.js" defer></script>' if badge else '')
              + ('\n<script src="../lab/haiku-chat.js" defer></script>' if haiku else '')
              + ('\n<script src="../lab/day-turns-cloud.js" defer></script>' if turns else '')
              + (''.join('\n<link rel="stylesheet" href="../lab/day-guide/' + f + '.css">\n<script src="../lab/day-guide/' + f + '.js" defer></script>' for f in ('guide', 'demo')) if guide else ''))
if haiku:
    # У кода чата и истории лаборатории свой выпуск, поэтому и адрес зависит от содержимого.
    for asset in ('../lab/haiku-chat.js', 'release-notes.js'):
        with open(os.path.join(out, folder, asset), 'rb') as asset_file:
            revision = hashlib.sha256(asset_file.read()).hexdigest()[:12]
        pattern = r'src="' + re.escape(asset) + r'(?:\?[^"\s]*)?"'
        s, count = re.subn(pattern, 'src="' + asset + '?v=' + revision + '"', s)
        assert count == 1, 'в странице лаборатории нужна одна ссылка на ' + asset
    hook = '  botSay(respond(m),420);\n}'
    assert s.count(hook) == 1, 'в чате Meal нет места для Haiku'
    s = s.replace(hook, "  if(window.HaikuChat&&HaikuChat.take(D,m,{render:renderChat,respond:respond}))return;   // пробная копия: фраза идёт к Haiku (lab/haiku-chat.js)\n" + hook)
if trial:
    # Значок на экране «Домой» у пробной копии создаётся так же, как у настоящего приложения: с описанием приложения
    # (manifest) и иконками — лаборатория для claude.ai их не берёт. Название своё, чтобы значки не путались.
    shutil.copy2(os.path.join(repo, folder, 'manifest.webmanifest'), os.path.join(out, folder, 'manifest.webmanifest'))
    card = os.path.join(out, folder, 'manifest.webmanifest')
    used = set(re.findall(r'app-icons/([\w.-]+\.png)', s + open(card, encoding='utf-8').read()))
    os.makedirs(os.path.join(out, folder, 'app-icons'), exist_ok=True)
    for name in sorted(used):
        shutil.copy2(os.path.join(repo, folder, 'app-icons', name), os.path.join(out, folder, 'app-icons', name))
    data = json.load(open(card, encoding='utf-8'))
    data['name'] = data['short_name'] = NAMES[app] + LABEL
    json.dump(data, open(card, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    s, n = re.subn(r'(<meta name="apple-mobile-web-app-title" content=")[^"]*(")', r'\g<1>' + NAMES[app] + LABEL + r'\g<2>', s, count=1)
    assert n == 1, 'в странице нет названия для значка'
    # Вход без экрана «Войти» (lab/app-autologin.js): почта и пароль придуманного аккаунта — те же, что у поддельного сервера.
    server = open(os.path.join(out, 'lab', 'happy-lab-server.js'), encoding='utf-8').read()
    demo = re.search(r"var DEMO=\{email:'([^']+)',password:'([^']+)'", server)
    assert demo, 'в поддельном сервере нет придуманного аккаунта'
    s = s.replace(tag, '<script>window.HAPPY_TRIAL_LOGIN=' + json.dumps({'email': demo.group(1), 'password': demo.group(2)}) + '</script>\n' + tag, 1)
    # Первым в странице и прямо в ней: файл рядом мог бы не загрузиться, и тогда копия работала бы с памятью настоящего сайта.
    guard = open(os.path.join(repo, 'scripts', 'lab', 'site-trial.js'), encoding='utf-8').read()
    assert '</script' not in guard
    head = re.search(r'<head[^>]*>', s)
    assert head, 'в странице нет <head>'
    # Haiku: временный пропуск настоящего входа Meal читается до отделения памяти — только он (не ключ дневника и не пропуск
    # для продления), только чтение; и настоящий fetch — до поддельного сервера лаборатории.
    grab = ("<script>(function(){var at=null,exp=0;try{var a=JSON.parse(window.localStorage.getItem('happy-account:meal')||'null');"
            "if(a&&a.s&&typeof a.s.at==='string'){at=a.s.at;exp=+a.s.exp||0}}catch(e){}var f=window.fetch.bind(window);"
            "Object.defineProperty(window,'HaikuPass',{value:Object.freeze({token:function(){return at&&Date.now()<exp-60000?at:null},fetch:f}),"
            "configurable:false,writable:false})})();</script>") if haiku else ''
    s = s[:head.end()] + '\n<meta name="robots" content="noindex,nofollow">\n' + grab + '<script>' + guard + '</script>' + s[head.end():]
# Метка сборки (09.12.2026): из какой ветки и какого изменения собрана лаборатория. Чат сверяет её с общей веткой
# приложения (lab-day, lab-meal, lab-sport) перед проверкой: отстала — лабораторию пересобирают.
def git(*args):
    try:
        return subprocess.run(('git', '-C', repo) + args, capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        return ''
stamp = ' · '.join(x for x in (git('rev-parse', '--abbrev-ref', 'HEAD'), git('rev-parse', '--short', 'HEAD') + ('+правки' if git('status', '--porcelain') else ''),
                               datetime.datetime.now(datetime.timezone.utc).strftime('%d.%m.%Y %H:%M UTC')) if x)
head = re.search(r'<head[^>]*>', s)
assert head, 'в странице нет <head>'
s = s[:head.end()] + '\n<meta name="amurio-lab-build" content="' + stamp.replace('"', '') + '">' + s[head.end():]
s = re.sub(r'<title>[^<]*</title>', '<title>' + title + '</title>', s, count=1)
open(page, 'w', encoding='utf-8').write(s)

about = ('<meta name="claude:search" content="Интерактивный макет приложения Amurio Day на вымышленных записях. На вопрос «Где настроить новый раздел?» '
         'приложение само открывает нужную страницу, а чат опускается вниз, становится полупрозрачным и ведёт по шагам: нажми сюда. '
         'Три вида свёрнутого чата: лист, карточка, облачка. Чат-проводник, подсказки по экрану, прототип.">') if guide else ''
with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as fh:
    fh.write('<!DOCTYPE html>\n<html lang="ru"><head><meta charset="utf-8"><title>' + title + '</title>' + about +
             '<meta http-equiv="refresh" content="0;url=' + folder + '/index.html"></head>'
             '<body><script>location.replace("' + folder + '/index.html")</script>'
             '<p><a href="' + folder + '/index.html">Открыть Happy ' + NAMES[app] + '</a></p></body></html>\n')
files = [os.path.join(b, x) for b, _, fs in os.walk(out) for x in fs]
print(app + ':', out, len(files), 'files,', round(sum(map(os.path.getsize, files)) / 1048576, 1), 'MB')
