#!/usr/bin/env python3
"""Третья проверка строк «посмотреть» (status = ai) из ветки i18n-translations.
Только читает переводы и пишет предложения в i18n/check3/results.json — сами переводы не меняет.
Запуск:  python3 -I i18n/check3/run.py   (нужен ANTHROPIC_API_KEY в окружении)
Claude, 09.12.2026"""
import json, os, subprocess, sys, time, urllib.request, pathlib

BR = "origin/i18n-translations"
MODEL = os.environ.get("CHECK3_MODEL", "claude-opus-5-5")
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

def call(items):
    body = {"model": MODEL, "max_tokens": 8000, "system": SYSTEM,
            "messages": [{"role": "user", "content": json.dumps({"items": items}, ensure_ascii=False)}]}
    req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(body).encode(),
        headers={"x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01",
                 "content-type": "application/json"})
    for a in range(4):
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                d = json.load(r)
            break
        except Exception as e:
            print("повтор:", e, flush=True); time.sleep(5 * (a + 1))
    else:
        raise SystemExit("API не отвечает")
    text = "".join(c.get("text", "") for c in d["content"])
    text = text[text.find("{"): text.rfind("}") + 1]
    return json.loads(text)["items"], d.get("usage", {})

done = json.loads(OUT.read_text()) if OUT.exists() else {"model": MODEL, "items": {}, "usage": []}
todo = [k for k in keys if k not in done["items"]]
for i in range(0, len(todo), CHUNK):
    part = todo[i:i + CHUNK]
    items = []
    for k in part:
        ru = ru_of(k)
        it = {"key": k, "ru": ru, "en": tr["en"].get(k), "de": tr["de"].get(k), "es": tr["es"].get(k)}
        if k in over: it["locked_note"] = over[k].get("why", "")
        gl = gloss_for(ru)
        if gl: it["glossary"] = gl
        if strings.get(k, {}).get("ctx"): it["ctx"] = strings[k]["ctx"][:2]
        items.append(it)
    res, usage = call(items)
    for r in res:
        k = r.get("key")
        if k in part:
            r["old"] = {l: tr[l].get(k) for l in ("en", "de", "es")}
            r["ru"] = ru_of(k)
            done["items"][k] = r
    done["usage"].append(usage)
    OUT.write_text(json.dumps(done, ensure_ascii=False, indent=1))
    print(f"{min(i + CHUNK, len(todo))}/{len(todo)}  usage={usage}", flush=True)

fix = [v for v in done["items"].values() if v.get("verdict") == "fix"]
print(f"готово: {len(done['items'])} строк, правок предложено: {len(fix)}")
