#!/usr/bin/env python3
"""Закрытая страница с итогами второго пакета: api-batch/page/index.html (для публикации в claude.ai).
Claude · 05.12.2026"""
import csv, html, json, os, random, re

OUT = "api-batch"
S = json.load(open(f"{OUT}/summary.json", encoding="utf-8"))
REPO = "https://github.com/astamurberlin-rgb/happyamurio/blob/i18n-translations/"
e = html.escape
random.seed(20261205)


def num(x):
    return f"{x:,}".replace(",", "\u202f")


def money(x):
    return f"${x:.2f}"


cost = S["cost"]
groups = {
    "Аудит русских текстов": ["ru-audit", "ru-terms"],
    "Редактура перевода (Fable 5.2)": ["tr-review"],
    "Проба бота Meal": ["bot-cases", "bot-run", "bot-judge"],
    "Политика и App Store": ["store"],
    "Техника упражнений Sport": ["technique", "technique-2"],
    "Названия продуктов в базах": ["db-names-1", "db-names-2", "db-names-3"],
    "«Как готовить»": ["cooking", "cooking-2"],
    "Перевод строк после правки русских текстов": ["gap2"],
}
first = sum(cost.get(k, 0) for k in ("ping", "glossary", "glossary2", "pilot", "translate", "fix1", "gap1"))
rows = [(g, sum(cost.get(k, 0) for k in ks)) for g, ks in groups.items()]
second = sum(v for _, v in rows)
total = first + second

RULE = {"term": "Разнобой и неудачные слова", "service": "Служебное на обычном экране", "typo": "Опечатки и кривые обороты",
        "gender": "Род у человека", "other": "Другое", "obvious": "Лишние «капитанские» подписи", "data_mark": "Пометки качества данных",
        "hedge": "Перестраховка", "judging": "Оценки и советы человеку", "ty": "Обращение не на «ты»"}
audit = S.get("audit") or {}
findings = list(csv.DictReader(open(f"{OUT}/ru-audit/findings.csv", encoding="utf-8"))) if os.path.exists(f"{OUT}/ru-audit/findings.csv") else []


def ex_rows(rule, n):
    rs = [r for r in findings if r["rule"] == rule and len(r["ru"]) < 140]
    return random.sample(rs, min(n, len(rs)))


audit_html = "".join(f'<tr><td>{e(RULE.get(r, r))}</td><td class="num">{num(n)}</td></tr>' for r, n in audit.get("by_rule", []))
examples = ""
for rule in ("judging", "ty", "gender", "service", "data_mark", "obvious", "term", "typo"):
    for r in ex_rows(rule, 2):
        examples += (f'<div class="ex"><span class="tag">{e(RULE[rule])}</span><p class="was">{e(r["ru"])}</p>'
                     f'<p class="now">{e(r["fix"]) if r["fix"] else "<i>убрать</i>"}</p><p class="why">{e(r["problem"])}</p></div>')
terms = json.load(open(f"{OUT}/ru-audit/terms.json", encoding="utf-8")) if os.path.exists(f"{OUT}/ru-audit/terms.json") else []
terms_html = "".join(f'<li><b>{e(" / ".join(t["words"][:4]))}</b> → {e(t["fix"])}</li>' for t in terms[:8])

# редактура перевода
rev = S.get("review") or {}
rev_ex = ""
for c in rev.get("examples", [])[:8]:
    rev_ex += (f'<div class="ex"><span class="tag">{e(c["lang"].upper())}</span><p class="ru">{e(c["ru"])}</p>'
               f'<p class="was">{e(c["before"])}</p><p class="now">{e(c["after"])}</p><p class="why">{e(c["why"])}</p></div>')

# бот
bot = S.get("bot") or {}
VERD = {"ok": "верно", "partly": "частично", "wrong": "ошибка"}
bot_v = " · ".join(f'{VERD.get(v, v)} {n}' for v, n in bot.get("verdicts", []))
bot_p = "".join(f'<tr><td>{e(p)}</td><td class="num">{num(n)}</td></tr>' for p, n in bot.get("patterns", [])[:10])
bot_ex = ""
if os.path.exists(f"{OUT}/bot-test/verdicts.csv"):
    wrong = [r for r in csv.DictReader(open(f"{OUT}/bot-test/verdicts.csv", encoding="utf-8")) if r["verdict"] == "wrong"]
    for r in random.sample(wrong, min(5, len(wrong))):
        bot_ex += f'<div class="ex"><p class="ru">«{e(r["phrase"])}»</p><p class="why"><b>Нужно:</b> {e(r["expected"])}</p><p class="why"><b>Не так:</b> {e(r["problem"])}</p></div>'

# техника
tech = S.get("technique") or {}
tech_ex = ""
if os.path.exists(f"{OUT}/technique/technique.en.json"):
    src = json.load(open("assets/exercise-library/v2/technique.json", encoding="utf-8"))["items"]
    tl = {l: json.load(open(f"{OUT}/technique/technique.{l}.json", encoding="utf-8"))["items"] for l in ("en", "de", "es")}
    for ex_id in ("pull-up", "barbell-back-squat"):
        if ex_id in src and src[ex_id].get("start"):
            i = 1 if len(src[ex_id]["start"]) > 1 else 0
            ru = src[ex_id]["start"][i]["text"]
            tech_ex += (f'<div class="ex"><span class="tag">{e(ex_id)}</span><p class="ru">{e(ru)}</p>' +
                        "".join(f'<p class="tr"><b>{l.upper()}</b> {e(tl[l][ex_id]["start"][i]["text"])}</p>' for l in ("en", "de", "es")) + "</div>")

# базы
db = S.get("db_names") or {}
CAT = {"bls": "BLS (Германия)", "usda": "USDA (США)", "mext": "MEXT (Япония)", "kfct": "KFCT (Корея)", "kav": "Кавказская кухня",
       "home": "Домашние блюда", "desserts": "Десерты", "preserves": "Варенья", "supplements": "БАДы", "recipes": "Рецепты",
       "uzbek": "Узбекская кухня", "uzbek-ingredients": "Узбекская: ингредиенты"}
db_rows, db_ex = "", ""
for cat, n in sorted((db.get("by_catalog") or {}).items(), key=lambda x: -x[1]):
    p = f"{OUT}/db-names/{cat}.names.json"
    names = json.load(open(p, encoding="utf-8"))["names"] if os.path.exists(p) else {}
    langs = sorted({l for v in names.values() for l in v})
    db_rows += f'<tr><td>{e(CAT.get(cat, cat))}</td><td>{e(", ".join(l.upper() for l in langs))}</td><td class="num">{num(n)}</td></tr>'
    if cat in ("bls", "usda", "mext", "kfct", "kav") and names:
        fid, v = random.choice(list(names.items()))
        db_ex += f'<div class="ex"><span class="tag">{e(CAT[cat])}</span>' + "".join(f'<p class="tr"><b>{l.upper()}</b> {e(t)}</p>' for l, t in v.items()) + "</div>"

# App Store и политика
st = S.get("store") or {}
store_html = ""
if os.path.exists(f"{OUT}/store/app-store.json"):
    apps = json.load(open(f"{OUT}/store/app-store.json", encoding="utf-8"))["apps"]
    for app in ("day", "meal", "sport"):
        store_html += f'<h3>Happy {app.capitalize()}</h3>'
        for a in [x for x in apps if x["app"] == app]:
            store_html += (f'<div class="ex"><span class="tag">{a["lang"].upper()}</span><p class="ru"><b>{e(a["name"])}</b> — {e(a["subtitle"])}</p>'
                           f'<p class="why">{e(a["promo"])}</p></div>')
gaps = "".join(f"<li>{e(x)}</li>" for x in st.get("policy_gaps", []))
pnotes = "".join(f"<li>{e(x)}</li>" for x in st.get("privacy_notes", []))
check = json.load(open("i18n/work/check.json", encoding="utf-8"))["report"]
long_n = dict(check["issue_kinds"]).get("too long", 0)
vd = dict(bot.get("verdicts", []))
pct = lambda k: round(100 * vd.get(k, 0) / max(1, bot.get("cases", 1)))
risks = "".join(f"<li>{e(x)}</li>" for x in st.get("store_risks", []))
cost_rows = "".join(f'<tr><td>{e(g)}</td><td class="num">{money(v)}</td></tr>' for g, v in rows)
link = lambda p, t: f'<a href="{REPO}{p}">{e(t)}</a>'

page = f'''<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Happy — итоги пакета</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap" rel="stylesheet">
<style>
/* VOICE: рабочий отчёт. IDEA: папка с результатами — шесть вкладышей по задачам, сверху сумма. PICTURE: шкала расхода.
   COLOUR: белый, чернила, сине-зелёный акцент Happy, красноватый для «было». TYPE: Manrope. LAYOUT: одна колонка до 760px. */
:root{{color-scheme:light dark;--bg:light-dark(#f4f6f6,#0f1416);--card:light-dark(#fff,#182024);--ink:light-dark(#14191c,#e8eef0);--mute:light-dark(#5f6b70,#93a1a7);--line:light-dark(#e3e8ea,#26323a);--acc:light-dark(#0f7c80,#5cc8c9);--was:light-dark(#9a3b3b,#e39a9a)}}
:root[data-theme=light]{{color-scheme:light}}:root[data-theme=dark]{{color-scheme:dark}}
*{{box-sizing:border-box;min-width:0}}body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Manrope,system-ui,sans-serif;overflow-x:clip}}
.wrap{{max-width:760px;margin:0 auto;padding:clamp(20px,4vw,40px) max(4vw,14px) 48px}}
h1{{font-size:clamp(28px,6vw,40px);line-height:1.08;margin:0 0 8px;font-weight:800;text-wrap:balance}}h2{{font-size:22px;margin:34px 0 8px}}h3{{font-size:16px;margin:18px 0 6px}}
.lead,.why{{color:var(--mute)}}.card{{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:16px 18px;margin:10px 0}}
.big{{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}}.big b{{font-size:clamp(34px,8vw,48px);line-height:1;color:var(--acc)}}
.bar{{height:10px;border-radius:99px;background:var(--line);margin:12px 0;overflow:hidden}}.bar i{{display:block;height:100%;background:var(--acc);border-radius:99px}}
table{{width:100%;border-collapse:collapse;font-size:15px}}td{{padding:7px 0;border-top:1px solid var(--line);vertical-align:top}}td.num{{text-align:right;white-space:nowrap;padding-left:12px;font-weight:600}}
.ex{{border-top:1px solid var(--line);padding:10px 0}}.ex p{{margin:3px 0;overflow-wrap:anywhere}}.tag{{font-size:12px;font-weight:800;color:var(--acc)}}
.was{{color:var(--was);text-decoration:line-through;text-decoration-thickness:1px}}.now{{font-weight:600}}.ru{{font-weight:600}}.tr b{{color:var(--acc);font-size:12px;margin-right:6px}}
ul{{padding-left:20px;margin:6px 0}}summary{{cursor:pointer;font-weight:600;margin-top:10px}}li{{margin:3px 0}}a{{color:var(--acc)}}footer{{margin-top:26px;font-size:13px;color:var(--mute)}}
@media (prefers-reduced-motion:reduce){{*,*::before,*::after{{animation:none!important;transition:none!important}}}}
</style></head><body><div class="wrap">
<h1>Итоги пакета</h1>
<p class="lead">Всё сделано через кредиты API пакетом. В приложения ничего не подключено и не выпущено, файлы лежат в ветке i18n-translations.</p>
<section class="card"><div class="big"><b>{money(total)}</b><span class="lead">потрачено всего: перевод {money(first)} + этот пакет {money(second)}</span></div>
<div class="bar"><i style="width:{min(100, total):.0f}%"></i></div><p class="lead">Шкала — из $100 кредитов, которые сгорают 9.12 в 3:00. Посчитано по счётчикам токенов в ответах API.</p>
<table>{cost_rows}</table></section>

<h2>1. Аудит русских текстов</h2>
<div class="card"><p><b>{audit.get("findings", 0)}</b> замечаний на 5\u202f676 строк. Ниже — по правилам Happy и примеры: было → как предлагается.</p><table>{audit_html}</table></div>
<div class="card">{examples}</div>
<div class="card"><h3>Разнобой названий — {len(terms)} групп, первые 8</h3><ul>{terms_html}</ul>
<p class="why">Полный список: {link("api-batch/ru-audit/findings.csv", "findings.csv")} · {link("api-batch/ru-audit/terms.json", "terms.json")}</p></div>

<h2>2. Редактура перевода</h2>
<div class="card"><p>Fable 5.2 перечитала все строки EN, DE, ES. Правок: <b>{rev.get("accepted", 0)}</b> (EN {rev.get("by_lang", {}).get("en", 0)}, DE {rev.get("by_lang", {}).get("de", 0)}, ES {rev.get("by_lang", {}).get("es", 0)}), не прошли сверку и отброшены: {rev.get("rejected", 0)}. Файлы перевода уже исправлены. Почти все правки — про смысл: потерянное слово, разнобой с глоссарием, неестественный оборот.</p>
<p class="why">Из-за правок {long_n} строк стали заметно длиннее русских (было 21). Их стоит посмотреть на экране, когда подключим язык: кнопка может не влезть.</p>{rev_ex}
<p class="why">Все правки: {link("api-batch/tr-review/changes.csv", "changes.csv")}</p></div>

<h2>3. Проба бота Meal</h2>
<div class="card"><p>{bot.get("cases", 0)} придуманных диктовок с ошибками распознавания, поправками, «из них», временем словами. Бот — та же модель и тот же промпт, что в пробе этапа 2. Итог: <b>верно {pct("ok")}%</b>, частично {pct("partly")}%, ошибка {pct("wrong")}% ({e(bot_v)}).</p>
<h3>Где ошибается чаще всего</h3><table>{bot_p}</table>{bot_ex}
<p class="why">Это сводка для потока, где учат бота: сам бот я не менял. Все случаи: {link("api-batch/bot-test/verdicts.csv", "verdicts.csv")}</p></div>

<h2>4. Техника упражнений Sport</h2>
<div class="card"><p>Переведены все {num(tech.get("translated", 0))} пунктов для 128 упражнений. Статус пунктов как в русском: черновик, ждёт тренера — после его правок перевод нужно обновить.</p>{tech_ex}
<p class="why">Файлы: {link("api-batch/technique/technique.en.json", "EN")} · {link("api-batch/technique/technique.de.json", "DE")} · {link("api-batch/technique/technique.es.json", "ES")}</p></div>

<h2>5. Названия продуктов в базах</h2>
<div class="card"><p>Добавлено <b>{num(db.get("translated", 0))}</b> названий — все, которых не хватало. Каталоги в ветке meal-libraries не менялись — переводы лежат отдельными файлами.</p>
<table><tr><td><b>Каталог</b></td><td><b>Добавлены языки</b></td><td class="num"><b>Продуктов</b></td></tr>{db_rows}</table>{db_ex}
<p class="why">Файлы: {link("api-batch/db-names", "api-batch/db-names")}</p></div>

<h2>6. App Store и политика конфиденциальности</h2>
<div class="card"><p>Тексты App Store для трёх приложений на четырёх языках и перевод политики на EN, DE, ES. Все тексты влезли в лимиты Apple. Ниже — название, подзаголовок и короткий текст.</p>
<p class="why">Для Meal модель сама поставила временное имя Happy Plate, потому что Happy Meal — знак McDonald's. Это заглушка: имя выбираешь ты.</p>{store_html}</div>
<div class="card"><h3>Чего не хватает в политике для Apple</h3><ul>{gaps}</ul><h3>Что может помешать выпуску</h3><p class="why">Это мнение модели, не юриста. Перед подачей сверить с правилами Apple: например, при входе через Google Apple сейчас просит не обязательно вход через Apple, а любой равноценный приватный способ входа.</p><ul>{risks}</ul>
<details><summary>Замечания модели к самой политике ({len(st.get("privacy_notes", []))})</summary><ul>{pnotes}</ul></details>
<p class="why">Файлы: {link("api-batch/store/app-store.json", "app-store.json")} · {link("api-batch/store/privacy.en.html", "политика EN")} · {link("api-batch/store/privacy.de.html", "DE")} · {link("api-batch/store/privacy.es.html", "ES")}</p></div>
<footer>Ветка i18n-translations · Claude · 05.12.2026</footer>
</div></body></html>'''
applied = json.load(open(f"{OUT}/ru-audit/applied.json", encoding="utf-8"))
RULE_SHORT = {"gender": "род", "typo": "опечатки", "service": "служебное", "judging": "оценки", "ty": "на «ты»"}
import collections
by = collections.Counter(RULE_SHORT.get(a["rule"], "род") for a in applied)
fix_ex = ""
for a in random.sample([a for a in applied if len(a["old"]) < 110 and a["rule"] in RULE_SHORT], 10):
    fix_ex += f'<div class="ex"><span class="tag">{e(RULE_SHORT[a["rule"]])}</span><p class="was">{e(a["old"])}</p><p class="now">{e(a["new"])}</p></div>'
WAIT = [("«Что съел» — название диалога в Meal, в мужском роде", "Модель предлагает «Еда». Название меняет вид, решаешь ты."),
        ("«Сжечь» на кольце энергии", "Звучит как совет. Модель предлагает «Расход до цели»."),
        ("«Закрыть углеводное окно» — плитка в БАДах", "Тоже совет. Модель предлагает «После тренировки»."),
        ("Демо пульса и энергии в Sport с пометками «демо», «прототип»", "Убрать их в «Для разработчика» — это изменение вида."),
        ("20 служебных строк на обычных экранах: «API недоступен», «Тестовый доступ», «Включить Pro без оплаты», «Подробности в разработке»", "Их надо убрать с экранов, а не переписать. Это правка вида."),
        ("Сообщения модуля хранения и входа: «Неизвестная версия шифрования» и подобные", "Понятные формулировки готовы. Но любая правка модуля хранения требует полного набора проверок с двумя устройствами — сделаю отдельно."),
        ("Разнобой названий (117) и «другое» (39)", "Тут выбор слов: по каждой группе нужно твоё слово.")]
wait_html = "".join(f"<li><b>{e(a)}</b><br><span class=\"why\">{e(b)}</span></li>" for a, b in WAIT)
ck = S.get("cooking") or {}
cook_ex = ""
if ck.get("example"):
    x = ck["example"]
    cook_ex = f'<div class="ex"><p class="ru">{e(x["ru"])}</p>' + "".join(f'<p class="tr"><b>{l.upper()}</b> {e(x[l])}</p>' for l in ("en", "de", "es")) + "</div>"
page = page.replace("<footer>", f'''<h2>7. Правки русских текстов</h2>
<div class="card"><p>Внесено <b>{len(applied)}</b> правок в Day, Meal и Sport: {e(" · ".join(f"{k} {v}" for k, v in by.most_common()))}. Ветка ru-texts-audit, на сайт не выпущено.</p>
<p class="why">Слова шкал Day («собран», «рассеян», «полон сил») оставил: по ним бот Day узнаёт, что ты сказал. Тексты бота поменял вместе с ожиданиями его проверок.</p>{fix_ex}</div>
<div class="card"><h3>Ждут твоего решения</h3><ul>{wait_html}</ul></div>
<h2>8. «Как готовить»</h2>
<div class="card"><p>{ck.get("cards", 0)} ответов бота и {ck.get("sources", 0)} подписи источников на EN, DE, ES. Все ответы не длиннее 400 знаков — столько вмещает карточка. Каталог в ветке meal-libraries не трогал, переводы лежат отдельными файлами.</p>{cook_ex}
<p class="why">Файлы: {link("api-batch/cooking/cooking.en.json", "EN")} · {link("api-batch/cooking/cooking.de.json", "DE")} · {link("api-batch/cooking/cooking.es.json", "ES")}</p></div>
<footer>''')
os.makedirs(f"{OUT}/page", exist_ok=True)
open(f"{OUT}/page/index.html", "w", encoding="utf-8").write(page)
print(len(page))
