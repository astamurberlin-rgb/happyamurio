#!/usr/bin/env python3
"""Страница итогов «перевод заново по словарю»: отметки строк, 20 изменённых строк, расход. Claude · 07.12.2026
python3 i18n/tools/retr_page.py <папка страницы>"""
import csv, html, json, os, random, sys

out = sys.argv[1]
e = html.escape
LANGS = ("en", "de", "es")
PRICE = {"claude-opus-5-5": (2, 10), "claude-fable-5-2": (4, 20)}


def cost(path, model):
    pi, po = PRICE[model]
    usd = 0
    for line in open(path, encoding="utf-8"):
        u = json.loads(line).get("usage") or {}
        usd += (u.get("input_tokens", 0) * pi + u.get("cache_creation_input_tokens", 0) * pi * 2
                + u.get("cache_read_input_tokens", 0) * pi * 0.1 + u.get("output_tokens", 0) * po) / 1e6
    return usd


spent_retr = cost("i18n/work/retr1.results.jsonl", "claude-opus-5-5")
spent_rev = cost("api-batch/tr-review-2/tr-review-2.results.jsonl", "claude-fable-5-2")
spent = spent_retr + spent_rev
before_all = 50.72
left = 100 - before_all - spent

strings = {s["key"]: s for s in json.load(open("i18n/work/strings.json", encoding="utf-8"))}
old_keys = {s["key"] for s in json.load(open("api-batch/retr/strings.before.json", encoding="utf-8"))}
before = {l: json.load(open(f"api-batch/retr/before.{l}.json", encoding="utf-8")) for l in LANGS}
after = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in LANGS}
status = json.load(open("i18n/status.json", encoding="utf-8"))
counts = {}
for v in status.values():
    counts[v["status"]] = counts.get(v["status"], 0) + 1
stale_before = sum(1 for k in strings if k not in before["en"])

# причины: заметка перевода заново (retr1) и замечание проверяющей модели (tr-review-2)
mp = json.load(open("i18n/work/retr1.map.json", encoding="utf-8"))
res = {}
for line in open("i18n/work/retr1.results.jsonl", encoding="utf-8"):
    r = json.loads(line)
    try:
        res[r["custom_id"]] = {it["id"]: it for it in json.loads(r["text"]).get("items", [])}
    except Exception:
        pass
note = {k: (res.get(req, {}).get(kid) or {}).get("note", "") for k, (req, kid) in mp.items()}
why = {}
for r in csv.DictReader(open("api-batch/tr-review-2/changes.csv", encoding="utf-8")):
    if r["status"] == "принято":
        why.setdefault(r["key"], []).append(f'{r["lang"].upper()}: {r["why"]}')

changed = [k for k in strings if k in before["en"] and any(before[l].get(k) != after[l].get(k) for l in LANGS)]
by_lang = {l: sum(1 for k in changed if before[l].get(k) != after[l].get(k)) for l in LANGS}
random.seed(712)
pick = [k for k in changed if len(strings[k]["ru"]) < 110]
pick = random.sample(pick, min(20, len(pick)))
NAMES = {"approved": "проверено", "ai": "посмотреть", "stale": "устарело", "missing": "нет перевода"}

cards = ""
for k in pick:
    rows = ""
    for l in LANGS:
        b, a = before[l].get(k, ""), after[l].get(k, "")
        if b != a:
            rows += f'<div class="lg"><b>{l.upper()}</b><p class="was">{e(b)}</p><p class="now">{e(a)}</p></div>'
        else:
            rows += f'<div class="lg same"><b>{l.upper()}</b><p>{e(a)}</p></div>'
    reason = " · ".join(x for x in [note.get(k, "")] + why.get(k, []) if x)
    st = status[k]["status"]
    cards += (f'<article class="c"><div class="top"><p class="ru">{e(strings[k]["ru"])}</p><span class="st {st}">{NAMES[st]}</span></div>{rows}'
              + (f'<p class="why">{e(reason)}</p>' if reason else "") + "</article>")

page = f"""<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Перевод заново по словарю</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap" rel="stylesheet">
<style>
/* VOICE: рабочий отчёт. IDEA: сверху итог и деньги, ниже три отметки строк, потом 20 карточек «было → стало» по языкам.
   COLOUR: белый, чернила, сине-зелёный акцент Happy, красноватый «было». TYPE: Manrope. LAYOUT: одна колонка до 760px. */
:root{{color-scheme:light dark;--bg:light-dark(#f4f6f6,#0f1416);--card:light-dark(#fff,#182024);--ink:light-dark(#14191c,#e8eef0);--mute:light-dark(#5f6b70,#93a1a7);--line:light-dark(#e3e8ea,#26323a);--acc:light-dark(#0f7c80,#5cc8c9);--was:light-dark(#9a3b3b,#e39a9a);--ok:light-dark(#e3f3ec,#163126);--ai:light-dark(#fff3dc,#3a2f15);--old:light-dark(#fde8e8,#3a1d1d)}}
*{{box-sizing:border-box;min-width:0}}html{{overflow-x:clip}}body{{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 Manrope,system-ui,sans-serif;overflow-x:clip}}
.wrap{{max-width:760px;margin:0 auto;padding:clamp(20px,4vw,40px) max(4vw,14px) 48px}}
h1{{font-size:clamp(28px,6vw,40px);line-height:1.08;margin:0 0 8px;font-weight:800}}h2{{font-size:22px;margin:30px 0 8px}}
.lead,.why,.mute{{color:var(--mute)}}.card,.c{{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin:10px 0}}
.big{{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}}.big b{{font-size:clamp(34px,8vw,46px);line-height:1;color:var(--acc)}}
.grid{{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}}.n{{border-radius:14px;padding:10px 12px}}.n b{{display:block;font-size:26px}}.n span{{font-size:13px}}
.n.approved,.st.approved{{background:var(--ok)}}.n.ai,.st.ai{{background:var(--ai)}}.n.stale,.st.stale{{background:var(--old)}}
.top{{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}}.ru{{font-weight:800;margin:0 0 6px;overflow-wrap:anywhere}}
.st{{font-size:12px;font-weight:800;padding:4px 9px;border-radius:99px;white-space:nowrap}}
.lg{{display:grid;grid-template-columns:30px 1fr;gap:0 8px;border-top:1px solid var(--line);padding:6px 0}}.lg b{{font-size:12px;color:var(--acc);padding-top:2px;grid-row:span 2}}
.lg p{{margin:0;overflow-wrap:anywhere}}.was{{color:var(--was);text-decoration:line-through;text-decoration-thickness:1px}}.now{{font-weight:600}}.same p{{color:var(--mute)}}
.why{{font-size:14px;margin:8px 0 0}}table{{width:100%;border-collapse:collapse}}td{{padding:6px 0;border-top:1px solid var(--line)}}td.r{{text-align:right;font-weight:600;white-space:nowrap;padding-left:10px}}
footer{{margin-top:24px;font-size:13px;color:var(--mute)}}
</style></head><body><div class="wrap">
<h1>Перевод заново по словарю</h1>
<p class="lead">Все {len(strings):,} строк интерфейса переведены заново по «Словарю Happy» и проверены другой моделью. В приложения не подключено, ничего не выпущено.</p>
<section class="card"><div class="big"><b>${spent:.2f}</b><span class="lead">потрачено сегодня</span></div>
<table><tr><td>Перевод заново (Opus 5.5)</td><td class="r">${spent_retr:.2f}</td></tr><tr><td>Проверка другой моделью (Fable 5.2)</td><td class="r">${spent_rev:.2f}</td></tr>
<tr><td>Остаток сгорающих $100, по нашему счёту</td><td class="r">≈ ${left:.2f}</td></tr></table>
<p class="why">Счёт по счётчикам токенов в ответах API. Точная сумма — в Console → Billing.</p></section>

<h2>Отметки строк</h2>
<div class="grid"><div class="n approved"><b>{counts.get("approved", 0)}</b><span>проверено</span></div><div class="n ai"><b>{counts.get("ai", 0)}</b><span>посмотреть</span></div><div class="n stale"><b>{counts.get("stale", 0)}</b><span>устарело</span></div></div>
<div class="card"><p><b>Проверено</b> — перевела одна модель, другая перечитала на трёх языках и согласилась. Две модели сошлись.</p>
<p><b>Посмотреть</b> — модели не сошлись: вторая поправила, или строка длиннее русской и может не влезть в кнопку. Нужен взгляд человека — твой или носителя языка перед выпуском.</p>
<p><b>Устарело</b> — русскую фразу поменяли после перевода. Сейчас таких нет: перед переводом было {stale_before} строк с новым или изменённым русским текстом из свежего main, их перевели заново. Если завтра поменяют русскую надпись, строка сама станет «устарело».</p></div>

<h2>Что изменилось</h2>
<div class="card"><p>Изменено {len(changed)} строк из {len(strings):,}: EN {by_lang["en"]}, DE {by_lang["de"]}, ES {by_lang["es"]}. Остальные совпали с прежним переводом — модель оставляла его, если он уже шёл по словарю.</p></div>
<p class="mute">20 случайных изменённых строк. Зачёркнуто — было, жирным — стало, серым — язык без изменений.</p>
{cards}
<footer>Ветка i18n-translations: i18n/status.csv — все строки с отметками; api-batch/tr-review-2/changes.csv — все замечания второй модели. Claude · 07.12.2026</footer>
</div></body></html>"""
page = page.replace(f"{len(strings):,}", f"{len(strings):,}".replace(",", "\u202f"))
os.makedirs(out, exist_ok=True)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page)
print("стоимость", round(spent, 2), "изменено", len(changed), counts)
