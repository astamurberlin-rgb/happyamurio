#!/usr/bin/env python3
"""Собирает ответы пакетов в файлы переводов, сверяет их и считает расход.

  python3 i18n/tools/collect.py glossary   → i18n/glossary.json, i18n/glossary.csv
  python3 i18n/tools/collect.py build      → i18n/en.json, de.json, es.json, translations.csv, strings.csv,
                                             i18n/work/check.json (что не прошло сверку), i18n/work/fix.todo.json

Claude · 05.12.2026
"""
import csv, glob, json, os, re, sys, collections

WORK = "i18n/work"
LANGS = ["en", "de", "es"]
# цены пакета claude-opus-5-5 за 1 млн токенов: вход 2, запись в кэш на час 4 (×2), на 5 мин 2.5 (×1.25), чтение кэша 0.1 (×0.05), ответ 10
PRICE = {"input": 2.0, "cache_1h": 4.0, "cache_5m": 2.5, "cache_read": 0.10, "output": 10.0}
PH = re.compile(r"\{[^{}]*\}")
TAG = re.compile(r"</?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>")
CYR = re.compile(r"[А-Яа-яЁё]")


def results(stage):
    out = []
    p = f"{WORK}/{stage}.results.jsonl"
    if not os.path.exists(p):
        return out
    for line in open(p, encoding="utf-8"):
        if line.strip():
            out.append(json.loads(line))
    return out


def cost():
    total = collections.Counter()
    per_stage = {}
    for p in sorted(glob.glob(f"{WORK}/*.results.jsonl")):
        stage = os.path.basename(p).split(".")[0]
        c = collections.Counter()
        for r in results(stage):
            u = r.get("usage") or {}
            cc = u.get("cache_creation") or {}
            c["input"] += u.get("input_tokens", 0)
            c["cache_1h"] += cc.get("ephemeral_1h_input_tokens", 0)
            c["cache_5m"] += cc.get("ephemeral_5m_input_tokens", 0)
            if not cc:
                c["cache_5m"] += u.get("cache_creation_input_tokens", 0)
            c["cache_read"] += u.get("cache_read_input_tokens", 0)
            c["output"] += u.get("output_tokens", 0)
            c["thinking"] += (u.get("output_tokens_details") or {}).get("thinking_tokens", 0)
            c["requests"] += 1
        usd = sum(c[k] * PRICE[k] for k in PRICE) / 1e6
        per_stage[stage] = {**c, "usd": round(usd, 4)}
        total.update(c)
    usd = sum(total[k] * PRICE[k] for k in PRICE) / 1e6
    return {"stages": per_stage, "total": {**total, "usd": round(usd, 4)}}


def parsed(stage):
    """custom_id → {id: item}; плюс список сломанных запросов."""
    out, broken = {}, []
    for r in results(stage):
        if r.get("type") != "succeeded":
            broken.append({"request": r["custom_id"], "why": r.get("type"), "error": r.get("error")})
            continue
        try:
            data = json.loads(r["text"])
        except Exception:
            # ответ оборвался на потолке: берём целиком дописанные строки, остальные уйдут в пакет исправлений
            items = []
            for m in re.finditer(r'\{"id":\s*"k\d+".*?"note":\s*"(?:[^"\\]|\\.)*"\}', r.get("text") or ""):
                try:
                    items.append(json.loads(m.group()))
                except Exception:
                    pass
            broken.append({"request": r["custom_id"], "why": "json", "stop": r.get("stop_reason"), "salvaged": len(items)})
            if not items:
                continue
            data = {"items": items}
        out[r["custom_id"]] = data
    return out, broken


def glossary():
    # первая попытка упёрлась в потолок ответа: её готовые термины лежат в glossary-part1.json, остальное — пакет glossary2
    terms = json.load(open(f"{WORK}/glossary-part1.json", encoding="utf-8"))
    data, broken = parsed("glossary2")
    if broken:
        print("broken", broken)
    terms += data["glossary2"]["terms"]
    seen, clean = set(), []
    for t in terms:
        k = t["ru"].strip().lower()
        if k in seen:
            continue
        seen.add(k)
        clean.append({k2: t[k2].strip() for k2 in ("ru", "en", "de", "es", "note")})
    json.dump(clean, open("i18n/glossary.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open("i18n/glossary.csv", "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(["ru", "en", "de", "es", "note"])
        for t in clean:
            w.writerow([t["ru"], t["en"], t["de"], t["es"], t["note"]])
    print("glossary terms", len(clean))


def fix_quotes(lang, s):
    if lang == "en":
        return s.replace("«", "“").replace("»", "”").replace("„", "“")
    if lang == "de":
        return s.replace("«", "„").replace("»", "“").replace("”", "“")
    return s


def load_translations():
    """Перевод каждого ключа: сначала основной пакет, поверх — пакеты исправлений по порядку."""
    tr, notes, broken = {}, {}, []
    # основной пакет, потом исправления (fix…) и новые строки (gap…) — по порядку имён
    stages = ["translate"] + sorted(os.path.basename(p).split(".")[0] for p in glob.glob(f"{WORK}/*.map.json")
                                    if not os.path.basename(p).startswith("translate"))
    for stage in stages:
        mp = f"{WORK}/{stage}.map.json"
        if not os.path.exists(mp) or not os.path.exists(f"{WORK}/{stage}.results.jsonl"):
            continue
        m = json.load(open(mp, encoding="utf-8"))
        data, b = parsed(stage)
        broken += [{**x, "stage": stage} for x in b]
        by = {req: {it["id"]: it for it in d.get("items", [])} for req, d in data.items()}
        for key, (req, kid) in m.items():
            it = by.get(req, {}).get(kid)
            if not it:
                continue
            tr[key] = {l: fix_quotes(l, it[l].strip()) for l in LANGS}
            notes[key] = it.get("note", "").strip()
    return tr, notes, broken


def check(strings, tr, notes, gloss):
    gmap = {g["ru"].strip(): g for g in gloss if len(g["ru"].strip()) > 2}
    issues = {}
    for s in strings:
        k, ru = s["key"], s["ru"]
        t = tr.get(k)
        bad = []
        if not t:
            issues[k] = ["missing"]
            continue
        ph_ru = collections.Counter(PH.findall(ru))
        tags_ru = collections.Counter(x.lower() for x in TAG.findall(ru))
        g = gmap.get(ru.strip().rstrip(".:"))
        for l in LANGS:
            x = t[l]
            if not x:
                bad.append(f"{l}: empty")
                continue
            if CYR.search(x):
                bad.append(f"{l}: Cyrillic left in translation")
            ph = collections.Counter(PH.findall(x))
            if ph != ph_ru:
                missing = ph_ru - ph
                extra = ph - ph_ru
                dropped_ok = missing and not extra and re.search(r"placeholder|drop|ending|suffix", notes.get(k, ""), re.I)
                if not dropped_ok:
                    bad.append(f"{l}: placeholders differ (source {sorted(ph_ru.elements())}, got {sorted(ph.elements())})")
            if collections.Counter(y.lower() for y in TAG.findall(x)) != tags_ru:
                bad.append(f"{l}: HTML tags differ from source")
            # «Sie»/«Ihr» в начале фразы — это «она/они/её»; вежливое обращение выдаёт «Ihnen» или «Sie» посреди фразы
            if l == "de" and (re.search(r"\bIhnen\b", x) or re.search(r"[a-zäöüß,] (Sie|Ihre?[mnrs]?)\b", x)):
                bad.append("de: formal address (Sie/Ihr) — must be du")
            if l == "es" and re.search(r"\b(usted|ustedes)\b", x, re.I):
                bad.append("es: formal address (usted) — must be tú")
            n, m = len(ru), len(x)
            if n >= 4 and ((n <= 25 and m > n * 1.6 + 4) or (n > 25 and m > n * 1.45)):
                bad.append(f"{l}: too long ({m} chars vs {n} in Russian) — shorten")
            if g and x.strip().rstrip(".:").lower() != g[l].strip().rstrip(".:").lower():
                bad.append(f"{l}: glossary says “{g[l]}”")
        if bad:
            issues[k] = bad
    return issues


def write_csv(path, header, rows):
    with open(path, "w", encoding="utf-8", newline="") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)


def width_guard(tr):
    """Подписи по ширине экрана iPhone (work/width-locks.json): проверка или новый перевод не должны их менять.
    Не совпало — сборка останавливается и ничего не пишет. Claude · 08.12.2026"""
    path = f"{WORK}/width-locks.json"
    if not os.path.exists(path):
        return
    bad = []
    over = json.load(open(f"{WORK}/overrides.json", encoding="utf-8")) if os.path.exists(f"{WORK}/overrides.json") else {}
    for k, lock in json.load(open(path, encoding="utf-8"))["locks"].items():
        for l in LANGS:
            if l not in lock:
                continue
            got = tr.get(k, {}).get(l)
            if got != lock[l]:
                bad.append(f"{k} [{l}]: в сборке «{got}», по ширине экрана выбрано «{lock[l]}»")
            if over.get(k, {}).get(l) != lock[l]:
                bad.append(f"{k} [{l}]: в overrides.json «{over.get(k, {}).get(l)}», по ширине экрана выбрано «{lock[l]}»")
    if bad:
        sys.exit("СТОП: подпись, выбранная по ширине экрана, изменилась (менять только по слову Астамура):\n  " + "\n  ".join(bad))


def build():
    strings = json.load(open(f"{WORK}/strings.json", encoding="utf-8"))
    gloss = json.load(open("i18n/glossary.json", encoding="utf-8"))
    tr, notes, broken = load_translations()
    # редактура Fable 5.2 (05.12.2026): правки, прошедшие сверку подстановок, тегов и обращения
    # перевод заново по словарю (retr…) уже вобрал прежнюю редактуру как память переводов — поверх кладётся только новая проверка
    layer = "api-batch/tr-review-2/accepted.json" if glob.glob(f"{WORK}/retr*.results.jsonl") else "api-batch/tr-review/accepted.json"
    if os.path.exists(layer):
        for k, o in json.load(open(layer, encoding="utf-8")).items():
            if k in tr:
                tr[k].update({l: v for l, v in o.items() if l in LANGS})
    # строки, переведённые вне пакетного прогона (work/added.json): после принятых правок, до ручных решений (08.12.2026)
    if os.path.exists(f"{WORK}/added.json"):
        for k, o in json.load(open(f"{WORK}/added.json", encoding="utf-8"))["tr"].items():
            tr.setdefault(k, {}).update({l: v for l, v in o.items() if l in LANGS})
    # ручные решения после сверки: термин глоссария важнее краткости, если фразы ссылаются на этот раздел (overrides.json)
    if os.path.exists(f"{WORK}/overrides.json"):
        for k, o in json.load(open(f"{WORK}/overrides.json", encoding="utf-8")).items():
            for l in LANGS:
                if l in o and k in tr:
                    tr[k][l] = o[l]
    width_guard(tr)
    issues = check(strings, tr, notes, gloss)
    for l in LANGS:
        json.dump({s["key"]: tr[s["key"]][l] for s in strings if s["key"] in tr},
                  open(f"i18n/{l}.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    write_csv("i18n/strings.csv", ["key", "where", "ru"], [[s["key"], "; ".join(s["where"]), s["ru"]] for s in strings])
    write_csv("i18n/translations.csv", ["key", "ru", "en", "de", "es", "note"],
              [[s["key"], s["ru"], *(tr.get(s["key"], {}).get(l, "") for l in LANGS), notes.get(s["key"], "")] for s in strings])
    kinds = collections.Counter(re.sub(r" \(.*", "", re.sub(r"^(\w+): ", "", i)).split(" — ")[0] for v in issues.values() for i in v)
    report = {"strings": len(strings), "translated": len(tr), "with_issues": len(issues), "issue_kinds": kinds.most_common(),
              "broken_requests": broken, "notes": sum(1 for v in notes.values() if v), "cost": cost()}
    json.dump({"report": report, "issues": issues}, open(f"{WORK}/check.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    by_key = {s["key"]: s for s in strings}
    todo = [{**by_key[k], "prev": tr.get(k, {}), "fix": "; ".join(v)} for k, v in issues.items()]
    json.dump(todo, open(f"{WORK}/fix.todo.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps(report, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    {"glossary": glossary, "build": build, "cost": lambda: print(json.dumps(cost(), indent=1))}[sys.argv[1]]()
