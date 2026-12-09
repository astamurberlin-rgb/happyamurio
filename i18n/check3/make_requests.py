#!/usr/bin/env python3
"""Третья проверка строк «посмотреть» (status = ai) из ветки i18n-translations.
Только читает переводы и пишет предложения в i18n/check3/results.json — сами переводы не меняет.
Собирает пакет запросов для функции Supabase i18n-batch (ключ там). Запуск: python3 -I i18n/check3/make_requests.py
Claude, 09.12.2026"""
import json, os, subprocess, sys, time, urllib.request, pathlib

BR = "origin/i18n-translations"
MODEL = "claude-fable-5-2"
OUT = pathlib.Path(__file__).with_name("results.json")
CHUNK = 20

def show(path):
    subprocess.run(["git", "fetch", "-q", "origin", "i18n-translations:refs/remotes/origin/i18n-translations"], check=False)
    return json.loads(subprocess.check_output(["git", "show", f"{BR}:{path}"]))

status = show("i18n/status.json")
tr = {l: show(f"i18n/{l}.json") for l in ("en", "de", "es")}
gloss = show("i18n/glossary.json")
over = show("i18n/work/overrides.json")
strings = {s["key"]: s for s in show("i18n/work/strings.json")} if True else {}

keys = [k for k, v in status.items() if v["status"] == "ai"]
print(f"строк «посмотреть»: {len(keys)}", flush=True)

def ru_of(k):
    s = strings.get(k)
    return s["ru"] if s else None

def gloss_for(ru):
    low = (ru or "").lower()
    return [g for g in gloss if g["ru"] and g["ru"].lower() in low][:12]

SYSTEM = """You are the third reviewer of UI translations for three mobile health apps (Day = mood/habits diary, Meal = food diary with a chat bot, Sport = workouts).
Russian is the source. Targets: en (US), de (Germany, informal du), es (Spain, informal tú).
Rules: follow the given glossary terms exactly; keep placeholders, numbers, emoji, punctuation style and leading/trailing spaces; UI strings must stay short (iPhone width) — never make a translation noticeably longer; strings marked "fits the tab bar" must not be changed at all. Russian «стакан» = glass (250 ml), not cup.
For each item return verdict "ok" if all three are fine, otherwise "fix" with corrected values only for the languages that need it and a short reason in Russian.
Answer ONLY with JSON: {"items":[{"key":..., "verdict":"ok"|"fix", "en"?:..., "de"?:..., "es"?:..., "why"?:...}]}"""


import pathlib as _p
reqs=[]
for n,i in enumerate(range(0, len(keys), CHUNK)):
    part = keys[i:i + CHUNK]
    items = []
    for k in part:
        ru = ru_of(k)
        it = {"key": k, "ru": ru, "en": tr["en"].get(k), "de": tr["de"].get(k), "es": tr["es"].get(k)}
        if k in over: it["locked_note"] = over[k].get("why", "")
        gl = gloss_for(ru)
        if gl: it["glossary"] = gl
        if strings.get(k, {}).get("ctx"): it["ctx"] = strings[k]["ctx"][:2]
        items.append(it)
    reqs.append({"custom_id": f"check3-{n:02d}", "params": {"model": MODEL, "max_tokens": 8000, "system": SYSTEM,
        "messages": [{"role": "user", "content": json.dumps({"items": items}, ensure_ascii=False)}]}})
out=_p.Path("i18n/check3/check3.requests.jsonl"); out.parent.mkdir(parents=True, exist_ok=True)
out.write_text("".join(json.dumps(r, ensure_ascii=False)+"\n" for r in reqs))
w=sum((len(json.dumps({"s":r["params"]["system"],"m":r["params"]["messages"]}))/2*4+8000*20)/1e6 for r in reqs)
print("requests", len(reqs), "worst $", round(w,2))
