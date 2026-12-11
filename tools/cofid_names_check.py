"""Check the CoFID Russian names, aliases and rules in the editorial glossary."""
import csv
from collections import Counter
import json
from pathlib import Path
import re
import unicodedata

TABLES = Path(__file__).resolve().parents[1] / "sources/cofid"
WORD = re.compile(r"[a-z]+(?:['-][a-z]+)*")
LATIN = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ]")
BRANDS = re.compile(
    r"Big Mac|Bounty|Build Up|Coffee-Mate|Complan|Cornetto|Creme Egg|Dream Topping|"
    r"Guinness|Honey and Nut Cheerios|Horlicks|Kellogg's|Lucozade|Maltesers|Mars|Milky Way|"
    r"Nestlé|Ovaltine|Pringles|Quarter Pounder|Quorn|Ricicles|Shredded Wheat|"
    r"Smarties|Snickers|Tendersweet|Tetra Pak|Topic|Twiglets|Weetabix|Whopper",
    re.IGNORECASE,
)
FORBIDDEN = re.compile(
    r"\b(?:распространени\w*|капельниц\w*|игра|оранжевый|стрела|ракета|"
    r"укрепл[её]н\w*|кипяч[её]н\w*)\b",
    re.IGNORECASE,
)
GENERAL = {"молоко", "хлеб", "сыр", "пельмени", "суп", "яйцо", "паста", "рис", "масло"}


def tokens(value):
    return " ".join(WORD.findall(value.casefold()))


def normal(value):
    return " ".join(re.findall(r"\w+", unicodedata.normalize("NFKC", value).casefold().replace("ё", "е")))


def check():
    names = json.loads((TABLES / "names-ru.json").read_text(encoding="utf-8"))
    with (TABLES / "glossary.tsv").open(encoding="utf-8", newline="") as file:
        glossary = list(csv.DictReader(file, delimiter="\t"))
    terms = {row["English"] for row in glossary}
    errors = []
    if len(names) != 2887:
        errors.append(f"Таблица содержит {len(names)} позиций, ожидалось 2887")
    if len(terms) != len(glossary):
        errors.append("Повторяющиеся термины в глоссарии")
    if any(not row["Русский"] for row in glossary):
        errors.append("В глоссарии есть пустые переводы")
    rules = [(row["English"], re.compile(r"(?<!\S)" + re.escape(tokens(row["English"])) + r"(?!\S)"),
              re.compile(row["Проверка формы"], re.IGNORECASE))
             for row in glossary if row["Проверка формы"]]
    used, covered, checked_rules = {}, set(), Counter()
    for key, item in names.items():
        en, ru, aliases = item["en"], item["ru"], item["aliases"]
        covered.update(WORD.findall(en.casefold()))
        name = normal(ru)
        if not name or name in used:
            errors.append(f"{key}: пустое название или повтор {used.get(name, '')}: {ru}")
        used[name] = key
        if ru != ru.strip() or "  " in ru:
            errors.append(f"{key}: лишний пробел: {ru}")
        if FORBIDDEN.search(ru) or ("curd" in en.casefold() and re.search(r"творог", ru, re.IGNORECASE)):
            errors.append(f"{key}: слово из стоп-списка: {ru}")
        no_brands = BRANDS.sub("", ru)
        for part in re.findall(r"\(([^()]*)\)", no_brands):
            if tokens(part) and tokens(part) in tokens(en):
                no_brands = no_brands.replace(f"({part})", "")
        if LATIN.search(no_brands):
            errors.append(f"{key}: необъяснённая латиница: {ru}")
        if en not in aliases or len(set(map(normal, aliases))) != len(aliases):
            errors.append(f"{key}: отсутствует английский псевдоним или есть повтор")
        for alias in aliases:
            if not normal(alias) or normal(alias) in GENERAL or FORBIDDEN.search(alias):
                errors.append(f"{key}: слишком общий или ошибочный псевдоним: {alias}")
        for label, pattern, translation in rules:
            if pattern.search(tokens(en)):
                checked_rules[label] += 1
                if not translation.search(ru):
                    errors.append(f"{key}: «{label}» расходится с глоссарием: {ru}")
    missing = covered - terms
    if missing:
        errors.append("Слова без перевода: " + ", ".join(sorted(missing)))
    if errors:
        print("\n".join(errors))
        raise SystemExit(1)
    print(f"{len(names)} позиций с уникальными русскими названиями и английскими псевдонимами")
    print(f"Глоссарий: {len(covered)} слов источника, {len(glossary)} строк")
    print(f"Проверка форм по глоссарию: {sum(checked_rules.values())} вхождений, {len(checked_rules)} правил")
    print("Стоп-список, латиница и общие псевдонимы: 0 нарушений")


if __name__ == "__main__":
    check()
