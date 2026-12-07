#!/usr/bin/env python3
"""Лаборатория одного приложения: из собранной лаборатории (scripts/build-lab.py) берёт только Day, Meal или Sport
и сразу открывает его уже со входом — вымышленным аккаунтом лаборатории.

    python3 -I scripts/build-lab.py /home/claude/lab-all
    python3 -I scripts/lab/build-app-lab.py day /home/claude/lab-all /home/claude/lab-day

Четвёртое слово --sample-measurements добавляет в лабораторию пример замеров тела (scripts/lab/sample-measurements.js):
таблица замеров открывается сразу с историей. Тоже только в лабораторной копии.

Слово --keyboard-badge добавляет плашку с цифрами клавиатуры (scripts/lab/keyboard-badge.js) — для пробы на iPhone.

Слово --site-trial делает из лаборатории пробную копию для сайта amurio.app (scripts/lab/site-trial.js): её кладут
отдельной папкой на сайт, когда нужно проверить то, что видно только настоящей странице в Safari и со значка «Домой».
Памятью браузера такая копия не пользуется совсем — вход и записи придуманного аккаунта живут до закрытия страницы,
настоящие приложения на том же сайте она не задевает. Скрипт вставляется в саму страницу, первым. На сайт — по слову
Астамура; после приёмки папку убрать.

Слово --haiku (только вместе с --site-trial, только Meal) отправляет фразы чата к языковой модели (scripts/lab/haiku-chat.js):
модель возвращает разбор, записывает бот приложения в придуманный дневник. Для вызова модели копия берёт временный пропуск
настоящего входа Meal на этом устройстве — до отделения памяти, только его и только для чтения (просьба Астамура 05.12.2026).

Решение Астамура 17.11.2026: в лаборатории — одно приложение, без выбора из трёх и без входа руками.

ВАЖНО. Вход сам по себе делает только лабораторная копия: скрипт lab/app-autologin.js вставляется в страницу
при сборке этой папки. В файлах приложений (day-NN/, meal-NN/, sport-NN/) его нет — на сайте вход обычный.
Не переносить app-autologin.js и вставку его тега в выпуск.

— Claude · 17.11.2026
"""
import hashlib, json, os, re, shutil, sys

NAMES = {'day': 'Day', 'meal': 'Meal', 'sport': 'Sport'}
app, src, out = sys.argv[1], sys.argv[2], sys.argv[3]
sample = '--sample-measurements' in sys.argv[4:]
badge = '--keyboard-badge' in sys.argv[4:]
trial = '--site-trial' in sys.argv[4:]
haiku = '--haiku' in sys.argv[4:]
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
if sample:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'sample-measurements.js'), os.path.join(out, 'lab', 'sample-measurements.js'))
if haiku:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'haiku-chat.js'), os.path.join(out, 'lab', 'haiku-chat.js'))
    # в копии с Haiku придуманных диктовок шортката нет: в чате они мешали (Астамур 06.12.2026)
    srv = os.path.join(out, 'lab', 'happy-lab-server.js')
    t = open(srv, encoding='utf-8').read()
    a, b = "(function(){var n=box.rows.length?1:4,", "if(!mi.lab){mi.on=1;"
    assert t.count(a) == 1 and t.count(b) == 1, 'в поддельном сервере нет придуманных диктовок'
    t = t.replace(a, "(function(){var n=0,").replace(b, "if(!mi.lab){mi.on=0;")
    open(srv, 'w', encoding='utf-8').write(t)
if badge:
    shutil.copy2(os.path.join(repo, 'scripts', 'lab', 'keyboard-badge.js'), os.path.join(out, 'lab', 'keyboard-badge.js'))

def hide_haiku_meal_chips(s):
    """В пробном чате Amurio приём называют в сообщении, а не в шапке."""
    def remove_once(pattern, page):
        page, count = re.subn(pattern, '', page, flags=re.M)
        assert count == 1, 'не найдено место ряда приёмов пищи в чате Meal: ' + pattern
        return page

    s = remove_once(r'^    <div class="mlMeals" id="chatMeals"[^\n]*</div>\n', s)
    s = remove_once(r"^document\.getElementById\('chatMeals'\)\.addEventListener\('click',function\(event\)\{[\s\S]*?^\}\);\n", s)
    s = remove_once(r"^  var meals=document\.getElementById\('chatMeals'\);\n  meals\.hidden=rec;\n", s)
    s = remove_once(r"^    meals\.innerHTML=mealChips\(D\.section\);\n", s)
    s = remove_once(r'^      <li>Нажал кнопку приёма вверху диалога[^\n]*</li>\n', s)
    return s.replace('// кнопку не нажимали — подсветка идёт за временем', '// текущий приём по времени, если не выбран явно')


title = 'Лаборатория · Happy ' + NAMES[app]
page = os.path.join(out, folder, 'index.html')
s = open(page, encoding='utf-8').read()
tag = '<script src="../lab/happy-lab-server.js"></script>'
assert s.count(tag) == 1, 'в странице нет поддельного сервера лаборатории'
s = s.replace(tag, tag + '\n<script src="../lab/app-autologin.js" defer></script>'
              + ('\n<script src="../lab/sample-measurements.js" defer></script>' if sample else '')
              + ('\n<script src="../lab/keyboard-badge.js" defer></script>' if badge else '')
              + ('\n<script src="../lab/haiku-chat.js" defer></script>' if haiku else ''))
if haiku:
    s = hide_haiku_meal_chips(s)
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
s = re.sub(r'<title>[^<]*</title>', '<title>' + title + '</title>', s, count=1)
open(page, 'w', encoding='utf-8').write(s)

with open(os.path.join(out, 'index.html'), 'w', encoding='utf-8') as fh:
    fh.write('<!DOCTYPE html>\n<html lang="ru"><head><meta charset="utf-8"><title>' + title + '</title>'
             '<meta http-equiv="refresh" content="0;url=' + folder + '/index.html"></head>'
             '<body><script>location.replace("' + folder + '/index.html")</script>'
             '<p><a href="' + folder + '/index.html">Открыть Happy ' + NAMES[app] + '</a></p></body></html>\n')
files = [os.path.join(b, x) for b, _, fs in os.walk(out) for x in fs]
print(app + ':', out, len(files), 'files,', round(sum(map(os.path.getsize, files)) / 1048576, 1), 'MB')
