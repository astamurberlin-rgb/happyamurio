#!/usr/bin/env python3
"""«Словарь Happy» закрытой страницей: термин по-русски, EN/DE/ES, где встречается (приложения, число строк, примеры).
python3 i18n/tools/glossary_page.py <папка страницы>   — Claude · 07.12.2026"""
import html, json, os, re, sys

out = sys.argv[1]
g = json.load(open("i18n/glossary.json", encoding="utf-8"))
strings = json.load(open("i18n/work/strings.json", encoding="utf-8"))
APPS = {"day": "Day", "meal": "Meal", "sport": "Sport"}


def apps_of(s):
    found = set()
    for w in s.get("where", []):
        m = re.match(r"(day|meal|sport)-\d+", w)
        if m:
            found.add(m.group(1))
        elif w.startswith("shared/"):
            found.update(("day", "meal", "sport"))
        elif w.startswith("assets/exercise"):
            found.add("sport")
    if not found:
        scope = s["key"].split(".")[0]
        found = {"day", "meal", "sport"} if scope == "common" else {scope}
    return found


rows = []
for t in g:
    ru = t["ru"].strip()
    # термин как отдельное слово или начало слова (падежи): «Цель» находит «Цели», «Целью»
    stem = ru if len(ru) < 5 or " " in ru else ru[:-1]
    pat = re.compile(r"(?<![А-Яа-яЁё])" + re.escape(stem), re.I)
    hits = [s for s in strings if pat.search(s["ru"])]
    apps = set()
    for s in hits:
        apps |= apps_of(s)
    ex = sorted((s["ru"] for s in hits if len(s["ru"]) < 90 and s["ru"].strip() != ru), key=len)[:3]
    rows.append({"ru": ru, "en": t["en"], "de": t["de"], "es": t["es"], "note": t.get("note", ""),
                 "n": len(hits), "apps": [APPS[a] for a in ("day", "meal", "sport") if a in apps], "ex": ex})

data = json.dumps(rows, ensure_ascii=False).replace("</", "<\\/")
n_used = sum(1 for r in rows if r["n"])
page = """<!DOCTYPE html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Словарь Happy</title>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;800&display=swap" rel="stylesheet">
<style>
/* VOICE: рабочий справочник. IDEA: карточка термина — русское слово крупно, под ним три языка строками, ниже «где».
   COLOUR: белый, чернила, сине-зелёный акцент Happy. TYPE: Manrope. LAYOUT: одна колонка до 760px, поиск и чипы сверху. */
:root{color-scheme:light dark;--bg:light-dark(#f4f6f6,#0f1416);--card:light-dark(#fff,#182024);--ink:light-dark(#14191c,#e8eef0);--mute:light-dark(#5f6b70,#93a1a7);--line:light-dark(#e3e8ea,#26323a);--acc:light-dark(#0f7c80,#5cc8c9);--chip:light-dark(#e8f2f2,#1d2a2e)}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 Manrope,system-ui,sans-serif;overflow-x:clip}
.wrap{max-width:760px;margin:0 auto;padding:clamp(20px,4vw,40px) max(4vw,14px) 48px}
h1{font-size:clamp(28px,6vw,40px);line-height:1.08;margin:0 0 8px;font-weight:800}.lead{color:var(--mute);margin:0 0 14px}
.bar{position:sticky;top:0;background:var(--bg);padding:8px 0 10px;z-index:2}
input{width:100%;font:inherit;padding:12px 14px;border-radius:14px;border:1px solid var(--line);background:var(--card);color:var(--ink)}
.chips{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.chips button{font:600 14px Manrope,system-ui;padding:8px 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--ink);min-height:40px}
.chips button[aria-pressed=true]{background:var(--acc);color:#fff;border-color:var(--acc)}
.count{color:var(--mute);font-size:14px;margin:6px 0 0}
.t{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin:10px 0}
.t h2{font-size:20px;margin:0 0 8px;overflow-wrap:anywhere}.l{display:grid;grid-template-columns:34px 1fr;gap:2px 8px;margin:0}
.l dt{font-size:12px;font-weight:800;color:var(--acc);padding-top:3px}.l dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.w{margin-top:10px;font-size:14px;color:var(--mute)}.w b{color:var(--ink)}.ex{margin:6px 0 0;padding-left:18px;font-size:14px;color:var(--mute)}
.note{margin-top:8px;font-size:13px;color:var(--mute);border-left:3px solid var(--line);padding-left:8px;overflow-wrap:anywhere}
.none{color:var(--mute);text-align:center;padding:30px 0}footer{margin-top:26px;font-size:13px;color:var(--mute)}
</style></head><body><div class="wrap">
<h1>Словарь Happy</h1>
<p class="lead">""" + f"{len(rows)} терминов, общих для Day, Meal и Sport. Встречаются в интерфейсе: {n_used}. Любой перевод интерфейса обязан брать слово отсюда." + """</p>
<div class="bar"><input id="q" type="search" placeholder="Найти слово на любом языке" autocomplete="off">
<div class="chips" id="chips"><button aria-pressed="true" data-a="">Все</button><button aria-pressed="false" data-a="Day">Day</button><button aria-pressed="false" data-a="Meal">Meal</button><button aria-pressed="false" data-a="Sport">Sport</button><button aria-pressed="false" data-a="note">С пояснением</button></div>
<p class="count" id="count"></p></div>
<div id="list"></div>
<footer>Источник: ветка i18n-translations, i18n/glossary.json. «Где встречается» — строки интерфейса, где есть это слово в любом падеже. Claude · 07.12.2026</footer>
</div>
<script>
const D=""" + data + """;
const esc=s=>s.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let app='';const q=document.getElementById('q'),list=document.getElementById('list'),count=document.getElementById('count');
function word(n){const a=n%10,b=n%100;return a===1&&b!==11?'строка':a>=2&&a<=4&&(b<12||b>14)?'строки':'строк'}
function draw(){const s=q.value.trim().toLowerCase();
 const r=D.filter(t=>(!app||(app==='note'?t.note:t.apps.includes(app)))&&(!s||[t.ru,t.en,t.de,t.es].some(x=>x.toLowerCase().includes(s))));
 count.textContent=r.length+' из '+D.length;
 list.innerHTML=r.length?r.map(t=>'<article class="t"><h2>'+esc(t.ru)+'</h2><dl class="l"><dt>EN</dt><dd>'+esc(t.en)+'</dd><dt>DE</dt><dd>'+esc(t.de)+'</dd><dt>ES</dt><dd>'+esc(t.es)+'</dd></dl>'
  +'<div class="w">'+(t.n?'Где: <b>'+t.apps.join(' · ')+'</b> — '+t.n+' '+word(t.n):'Пока не встречается в интерфейсе')+'</div>'
  +(t.ex.length?'<ul class="ex">'+t.ex.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>':'')
  +(t.note?'<div class="note">'+esc(t.note)+'</div>':'')+'</article>').join(''):'<p class="none">Ничего не нашлось</p>'}
q.addEventListener('input',draw);
document.getElementById('chips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;app=b.dataset.a;
 for(const x of document.querySelectorAll('#chips button'))x.setAttribute('aria-pressed',x===b);draw()});
draw();
</script></body></html>"""
os.makedirs(out, exist_ok=True)
open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(page)
print(len(rows), n_used, len(page))
