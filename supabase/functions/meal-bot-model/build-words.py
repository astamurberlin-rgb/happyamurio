#!/usr/bin/env python3
"""Слова из словаря бота Meal (meal-NN/bot/household-ru.js) — для модели meal-bot-model.

Словарь один: правится household-ru.js, здесь только выбор нужного модели и пересборка words.ts.
Берём искажения распознавания речи (speech_fixes) из списка ниже и названия мер (measures).
Запуск из корня репозитория: python3 supabase/functions/meal-bot-model/build-words.py
Claude со слов Астамура · 05.12.2026
"""
import json, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[3]
APPS = json.loads((ROOT / "shared/apps.json").read_text())
SRC = ROOT / pathlib.Path(APPS["meal"]["entry"]).parent / "bot/household-ru.js"
OUT = pathlib.Path(__file__).with_name("words.ts")

# Искажения речи, которые модель сама не угадает или угадает не так (слова Астамура, его кухня, английские буквы).
SPEECH = """sf_feijoa sf_feijoa_chihua sf_feijoa_huawei sf_pecan sf_pecan_siri sf_tkemali sf_asyzbal sf_lobio
sf_saury sf_karkade sf_burunduk sf_elantra sf_half_tsp sf_shot sf_atami sf_schet_shot sf_with_cheese
sf_tomatoes_loc sf_kidney_kindi sf_americano sf_cappuccino sf_espresso sf_espresso_typo sf_latte sf_late
sf_capuch sf_flat_white sf_milchkaffee_latin sf_kefir sf_tvorog sf_smetana sf_parmesan sf_ryazhenka
sf_greshka sf_avsyanka sf_khachapuri sf_lavash sf_croissant sf_bulgur sf_zheludochek sf_soup_noodles""".split()

# Чего в словаре пока нет — перенести в household-ru.js при выпуске бота с моделью.
EXTRA = [
    ("перепёлки, перепелки (без слова «яйца»)", "перепёлка — птица, мясо; не перепелиные яйца"),
]

def forms(rx: str) -> str:
    r = re.sub(r"\(\?<?[=!](?:[^()]|\([^()]*\))*\)", "", rx)          # убрать (?=…) (?<!…)
    r = re.sub(r"^\(\^\|[^)]*\)", "", r)                               # (^|\s)
    r = r.replace("\\s*", " ").replace("\\s+", " ").replace("\\s", " ")
    r = re.sub(r"\[а-яё?\]\*|\[а-я\]\*|\\S\*", "…", r)
    r = re.sub(r"\(\[а-я\]\*\)", "…", r)
    r = r.replace("(?:", "(").replace("?", "").replace("\\", "")
    r = re.sub(r"\((?:\$|\))", "", r)
    return r.strip()

def main():
    s = SRC.read_text()
    d = json.loads(s[s.index("{"): s.rindex("}") + 1])
    by = {x["id"]: x for x in d["speech_fixes"]}
    lines = []
    for i in SPEECH:
        x = by[i]
        to = re.sub(r"\$\d", "", x.get("to") or "").strip() or "оговорка, пропустить"
        lines.append(f"- {forms(x['match'])} → {to}")
    for a, b in EXTRA:
        lines.append(f"- {a} → {b}")
    units = sorted({m["unit"] for m in d["measures"] if m.get("unit")})
    text = ("СЛОВАРЬ (из словаря бота; как распознавание искажает слова этого человека, «…» — любое окончание)\n"
            + "\n".join(lines)
            + "\nМЕРЫ, которые знает приложение: " + ", ".join(units) + ", г, мл, капсула")
    OUT.write_text("// Собрано build-words.py из " + str(SRC.relative_to(ROOT)) + " (словарь " + d.get("dictionary_version", "") + "). Руками не править.\n"
                   + "export const WORDS = " + json.dumps(text, ensure_ascii=False) + ";\n")
    print(text)

main()
