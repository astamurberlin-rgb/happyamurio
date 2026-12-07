#!/usr/bin/env python3
"""Готовит запросы пакета перевода.

  python3 i18n/tools/make_requests.py glossary   → i18n/work/glossary.requests.jsonl
  python3 i18n/tools/make_requests.py translate  → i18n/work/translate.requests.jsonl (нужен i18n/glossary.json)
  python3 i18n/tools/make_requests.py fix        → i18n/work/fix.requests.jsonl (нужен i18n/work/fix.todo.json)

Claude · 05.12.2026
"""
import json, os, re, sys

MODEL = "claude-opus-5-5"
WORK = "i18n/work"
strings = json.load(open(f"{WORK}/strings.json", encoding="utf-8"))

APPS = """Happy is a family of three iPhone web apps (home-screen apps) by one designer. They share one account, profile, goals, body measurements, colour themes and counters.
- Happy Day: a wellbeing diary — sleep, energy ring, "how are you now" scales, tags, day notes, counters, periods, a voice bot that records marks.
- Happy Meal: a food diary — product catalogs (national food databases and own catalogs), nutrients (macros, vitamins, minerals), portions and measures, supplements, fasting, meal times, a voice bot that records food and answers questions about the diary.
- Happy Sport: a workout journal — exercise library, sets/reps/weight/time, timers and rest, workout templates, schedule, journal of past workouts.
The apps are not yet released; the texts below are the Russian originals of the interface."""

RULES = """TRANSLATION RULES (binding)
1. Address the person informally everywhere: English "you", German "du" (lowercase du/dich/dir/dein), Spanish "tú". Never "Sie" or "usted".
2. Short and plain, like native iPhone apps. Buttons and actions: English imperative ("Save"), German infinitive ("Speichern"), Spanish infinitive ("Guardar"). Sentence case in all three languages (German nouns keep their capital letter); no Title Case.
3. One term — one translation in all three apps. The glossary below is binding; reuse it in longer sentences too.
4. Length: not much longer than the Russian. Labels, buttons, tabs and titles at most about +30 % characters; prefer the shorter natural wording (German: shorter compounds or synonyms, drop filler words). Never pad.
5. Keep every placeholder in curly braces ({n}, {esc}, {x2} …) exactly as written, same spelling, each one as many times as in the source; you may move it within the sentence. Keep HTML tags (<b>, <br>, <small> …), emoji and symbols (·, →, ×, −, ＋, №, %, ₽, €) and digits. A placeholder that only carries a Russian word ending (gender or plural suffix glued to a word, e.g. "стал{p}") may be dropped when your language does not need it — then say so in note.
6. Units: г→g, кг→kg, мг→mg, мкг→µg, мл→ml, л→l, ккал→kcal, кДж→kJ, мин→min, ч→h, с/сек→s, см→cm, шт→pcs (de "Stk.", es "ud."), МЕ→IU (de "IE", es "UI"). Decimal separator: English point, German and Spanish comma. Typographic quotes: English “…”, German „…“, Spanish «…».
7. No grammatical gender for the person: rephrase instead of "listo/lista", "Benutzer/in". Russian already avoids gender in past tense.
8. Tone: neutral and factual. Happy never judges, praises, comforts with stock phrases or tells the person what to do. Do not add enthusiasm, exclamation marks or politeness that is not in the source.
9. Brand and proper names stay: Happy, Happy Day, Happy Meal, Happy Sport, Google, Apple, Strong, BLS, USDA, MEXT, KFCT, Max Rubner-Institut. Apple Health — the official name in that language. Food names inside examples are translated normally.
10. Fragments: some strings are pieces that code glues into a sentence (they start or end with a comma, a space or a placeholder), single word forms (a month in genitive like "сентября", one of the Russian plural forms like "дня"/"дней"), or column words. Translate so the piece works in the same position; for plural forms give the form that fits that number category (e.g. "дня" for 2–4 → "days"); add a short note ("plural form", "fragment").
11. Phrases the person would say to the voice bot (often quoted examples like «съел 200 г творога») — translate as a speaker of that language would naturally say it.
12. note: empty in most cases. Write a short English note only when a developer will need to change code for this language: plural or gender handling, a dropped placeholder, word order that the code assembles, a term with no good equivalent.
13. The same Russian string can be used in several places (see where). Choose the meaning that fits most of them; if another place clearly needs a different word, mention it in note.
14. Return every input id exactly once, in the same order, with all three languages."""

ITEM_SCHEMA = {"type": "object", "properties": {"id": {"type": "string"}, "en": {"type": "string"}, "de": {"type": "string"},
                                                "es": {"type": "string"}, "note": {"type": "string"}},
               "required": ["id", "en", "de", "es", "note"], "additionalProperties": False}
OUT_SCHEMA = {"type": "object", "properties": {"items": {"type": "array", "items": ITEM_SCHEMA}}, "required": ["items"], "additionalProperties": False}
GLOSSARY_SCHEMA = {"type": "object", "properties": {
    "terms": {"type": "array", "items": {"type": "object", "properties": {
        "ru": {"type": "string"}, "en": {"type": "string"}, "de": {"type": "string"}, "es": {"type": "string"}, "note": {"type": "string"}},
        "required": ["ru", "en", "de", "es", "note"], "additionalProperties": False}}},
    "required": ["terms"], "additionalProperties": False}

PH = re.compile(r"\{[^{}]*\}")


def where(s):
    n = len(s["where"])
    kinds = "; ".join(s["kind"][:2])
    ctx = "; ".join(c[:50] for c in s["ctx"][:2])
    return " · ".join(x for x in ["/".join(s["apps"]), f"{n} places" if n > 1 else "", kinds, ctx] if x)


def write(path, reqs):
    with open(path, "w", encoding="utf-8") as f:
        for r in reqs:
            f.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(path, len(reqs), "requests,", sum(r["params"]["max_tokens"] for r in reqs), "max output tokens")


def glossary():
    # короткие подписи без подстановок и тегов — из них модель выбирает термины
    cand = [s for s in strings if len(s["ru"]) <= 40 and len(s["ru"].split()) <= 4 and not PH.search(s["ru"]) and "<" not in s["ru"]]
    lines = [f'{s["ru"]}\t[{where(s)}]' for s in cand]
    user = ("Below are the short labels of the three apps (Russian text, then [apps · kind · code context]).\n"
            "Build the glossary that every translator of these apps must follow: 250–400 terms. Include the domain terms "
            "(nutrition, diary, sport, body, sleep, scales, counters, periods, catalogs, measures, supplements, fasting, timers, sets, "
            "templates, schedule, journal, profile, goals, account, sync, themes), the section and screen names, and the recurring "
            "actions (save, add, remove, undo, edit, close …). Where Russian uses two words for one thing, or one word for two things "
            "in different apps, decide and say so in note. Choose short iPhone-style wording; English (US), German (Germany), "
            "Spanish (Spain). Russian in ru exactly as it appears in the list (base form).\n\n" + "\n".join(lines))
    part = f"{WORK}/glossary-part1.json"
    cid, effort = "glossary", "high"
    if os.path.exists(part):
        # продолжение: первая попытка упёрлась в потолок ответа, её готовые термины даём как начало
        done = json.load(open(part, encoding="utf-8"))
        user = ("The glossary has been started; these terms are final (JSON):\n" + json.dumps(done, ensure_ascii=False)
                + "\n\nAdd 180–260 MORE terms that are not in it yet, mostly from Meal (nutrition, nutrients, catalogs, portions, measures, "
                "supplements, fasting, meals, recipes, report) and Sport (exercises, sets, reps, weight, time, timers, rest, templates, "
                "schedule, journal, equipment, muscles), plus shared parts (goals, body measurements, themes, counters, sync). "
                "Return only the new terms. Keep notes short.\n\n" + user)
        cid, effort = "glossary2", "medium"
    req = {"custom_id": cid, "params": {
        "model": MODEL, "max_tokens": 48000,
        "output_config": {"effort": effort, "format": {"type": "json_schema", "schema": GLOSSARY_SCHEMA}},
        "system": [{"type": "text", "text": APPS + "\n\n" + RULES}],
        "messages": [{"role": "user", "content": user}]}}
    write(f"{WORK}/{cid}.requests.jsonl", [req])
    print("candidates", len(cand), "chars", len(user))


def system_with_glossary():
    g = json.load(open("i18n/glossary.json", encoding="utf-8"))
    table = "\n".join(f'{t["ru"]} → en: {t["en"]} | de: {t["de"]} | es: {t["es"]}' + (f'  ({t["note"]})' if t["note"] else "") for t in g)
    return APPS + "\n\n" + RULES + "\n\nGLOSSARY (Russian → English | German | Spanish)\n" + table


def chunks(items, max_items=80, max_chars=5500):
    cur, size = [], 0
    for s in items:
        n = len(s["ru"])
        if cur and (len(cur) >= max_items or size + n > max_chars):
            yield cur
            cur, size = [], 0
        cur.append(s)
        size += n
    if cur:
        yield cur


def order_key(s):
    scope = s["key"].split(".")[0]
    first = s["where"][0] if s["where"] else ""
    f, _, line = first.partition(":")
    line = re.match(r"\d+", line or "")
    return (["common", "day", "meal", "sport"].index(scope), f, int(line.group()) if line else 0)


def make(items, prefix, extra="", max_items=80, max_chars=5500, reserve=9000):
    system = [{"type": "text", "text": system_with_glossary(), "cache_control": {"type": "ephemeral", "ttl": "1h"}}]
    reqs = []
    for i, ch in enumerate(chunks(sorted(items, key=order_key) if prefix == "t" else items, max_items, max_chars)):
        payload = [{"id": f"k{j + 1}", "where": where(s), "ru": s["ru"], **{k: s[k] for k in ("prev", "fix") if k in s}} for j, s in enumerate(ch)]
        chars = sum(len(s["ru"]) for s in ch)
        est = chars * 3 * 1.15 / 3.0 + len(ch) * 30
        user = (extra + "Translate these strings. Input is JSON: id, where (apps · kind · code context), ru"
                + (", prev (previous translation), fix (what was wrong with it)" if extra else "") + ".\n\n"
                + "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in payload) + "\n]")
        reqs.append({"custom_id": f"{prefix}{i + 1:03d}", "params": {
            "model": MODEL, "max_tokens": min(30000, int(est * 1.3) + reserve),
            "output_config": {"effort": "medium", "format": {"type": "json_schema", "schema": OUT_SCHEMA}},
            "system": system, "messages": [{"role": "user", "content": user}]}})
        for j, s in enumerate(ch):
            s["_req"], s["_id"] = reqs[-1]["custom_id"], f"k{j + 1}"
    return reqs


if __name__ == "__main__":
    what = sys.argv[1]
    if what == "glossary":
        glossary()
    elif what == "translate":
        reqs = make(strings, "t")
        write(f"{WORK}/translate.requests.jsonl", reqs)
        json.dump({s["key"]: [s["_req"], s["_id"]] for s in strings}, open(f"{WORK}/translate.map.json", "w"), ensure_ascii=False)
    elif what == "gap":
        # строки без перевода (новые или найденные позже): переводятся тем же запросом, что и основной пакет
        stage = sys.argv[2]
        done = set(json.load(open("i18n/en.json", encoding="utf-8")))
        todo = [s for s in strings if s["key"] not in done]
        reqs = make(todo, "g", max_items=60, max_chars=4000, reserve=12000)
        write(f"{WORK}/{stage}.requests.jsonl", reqs)
        json.dump({s["key"]: [s["_req"], s["_id"]] for s in todo}, open(f"{WORK}/{stage}.map.json", "w"), ensure_ascii=False)
        print("новых строк", len(todo))
    elif what == "retr":
        # перевод заново по словарю (07.12.2026): все строки, нынешний перевод — как память переводов (prev)
        stage = sys.argv[2]
        cur = {l: json.load(open(f"i18n/{l}.json", encoding="utf-8")) for l in ("en", "de", "es")}
        todo = []
        for s in strings:
            x = dict(s)
            if s["key"] in cur["en"]:
                x["prev"] = {l: cur[l].get(s["key"], "") for l in ("en", "de", "es")}
            todo.append(x)
        extra = ("Re-translate every string so that it follows the glossary and the rules strictly. prev is the current "
                 "translation (translation memory, may be absent for new strings). Keep prev word for word when it is "
                 "correct, natural, short and uses the glossary terms; change it only when a glossary term, a rule, "
                 "the meaning or naturalness requires it. Same Russian term in different strings → same target term. "
                 "In note write in a few words what you changed and why; leave note empty if prev is kept as is.\n")
        reqs = make(sorted(todo, key=order_key), "r", extra, max_items=50, max_chars=3200, reserve=12000)
        write(f"{WORK}/{stage}.requests.jsonl", reqs)
        json.dump({s["key"]: [s["_req"], s["_id"]] for s in todo}, open(f"{WORK}/{stage}.map.json", "w"), ensure_ascii=False)
        print("строк", len(todo), "запросов", len(reqs))
    elif what == "fix":
        todo = json.load(open(f"{WORK}/fix.todo.json", encoding="utf-8"))  # [{key, ru, where…, fix}]
        stage = sys.argv[2] if len(sys.argv) > 2 else "fix"
        extra = ("These strings were translated before; an automatic check found problems, listed in fix. "
                 "Give corrected translations for all three languages and keep what was fine. "
                 "\"too long\": make it shorter but still natural and complete (drop filler, use the shorter common word, "
                 "a German compound or a noun phrase instead of a clause); if the usual iPhone wording is simply longer "
                 "(e.g. Iniciar sesión), keep it and write \"kept: standard wording\" in note. "
                 "\"missing\" (prev is empty): translate from scratch. \"glossary says\": use the glossary term unless "
                 "this place clearly needs another meaning, then explain in note.\n")
        reqs = make(todo, "f", extra, max_items=30, max_chars=3000, reserve=14000)
        write(f"{WORK}/{stage}.requests.jsonl", reqs)
        json.dump({s["key"]: [s["_req"], s["_id"]] for s in todo}, open(f"{WORK}/{stage}.map.json", "w"), ensure_ascii=False)
