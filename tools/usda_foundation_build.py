"""Build the Foundation Foods snapshot from the pinned FoodData Central ZIP."""

import argparse
from collections import Counter, defaultdict
import gzip
import hashlib
import io
import json
import math
from pathlib import Path
import re
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
SOURCES = ROOT / "sources/usda-foundation"
RELEASE = "2026-10-29"
IMPORTED = "2026-12-09"
ARCHIVE_NAME = f"FoodData_Central_foundation_food_json_{RELEASE}"
ARCHIVE_SHA256 = "dd414cc9f1a132626bad354ef6655972c78b44aff14f16114dc899708663c579"
SR_SHA256 = "12f81ab86ffe1534bb653df9fe1269ac140a00c3513fd7f27c0bad8002d4b7e9"
DOWNLOAD_PAGE = "https://fdc.nal.usda.gov/download-datasets/"
DOWNLOAD_URL = f"https://fdc.nal.usda.gov/fdc-datasets/{ARCHIVE_NAME}.zip"
OUT_NAME = f"usda-foundation-{RELEASE[:7]}.json.gz"
ATTRIBUTION = (
    "U.S. Department of Agriculture, Agricultural Research Service. FoodData Central. "
    "Foundation Foods, October 29, 2026 release. Field mapping and Russian translations: Amurio Meal."
)
ENERGY_IDS = ("1008", "2047", "2048")
SUGAR_IDS = ("2000", "1063")


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read_pinned(path, expected_sha):
    data = path.read_bytes()
    require(sha256(data) == expected_sha, f"Не совпала контрольная сумма {path}; сборка остановлена")
    return data


def read_table(name):
    return json.loads((SOURCES / name).read_text(encoding="utf-8"))


def number(value):
    return type(value) in (int, float) and math.isfinite(value)


def definitions(foods, sr_definitions):
    russian = read_table("nutrients-ru.json")
    originals = {}
    for food in foods:
        for row in food["foodNutrients"]:
            nutrient = row["nutrient"]
            nid = str(nutrient["id"])
            fields = (nutrient["number"], nutrient["name"], nutrient["unitName"])
            require(originals.setdefault(nid, fields) == fields, f"Разные определения вещества {nid}")
    require(russian.keys() == originals.keys(), "Словарь веществ расходится с архивом")

    result = {}
    for nid in sorted(originals, key=int):
        code, en, unit = originals[nid]
        reference = sr_definitions.get(nid)
        if nid == "1063":
            reference = sr_definitions["2000"]
        if reference:
            require(unit == reference["unit"], f"Изменилась единица USDA {nid}")
        result[nid] = {
            "id": int(nid), "number": code, "name": en, "nameRu": russian[nid], "unit": unit,
            "key": reference["key"] if reference else f"prop:usda:{nid}",
            "factor": reference["factor"] if reference else 1,
            "standard": reference["standard"] if reference else False,
        }
    return result


def nutrients(food):
    values = {}
    seen = set()
    for row in food["foodNutrients"]:
        nid = str(row["nutrient"]["id"])
        require(nid not in seen, f"{food['fdcId']}: повтор вещества {nid}")
        seen.add(nid)
        if "amount" in row and row["amount"] is not None:
            require(number(row["amount"]), f"{food['fdcId']}: неверное число для {nid}")
            values[nid] = row["amount"]
    return dict(sorted(values.items(), key=lambda item: int(item[0])))


def standard_values(originals, defs):
    origins = {
        defs[nid]["key"]: nid for nid in originals
        if defs[nid]["standard"] and nid not in ENERGY_IDS + SUGAR_IDS
    }
    for key, ids in (("kcal", ENERGY_IDS), ("sug", SUGAR_IDS)):
        for nid in ids:
            if nid in originals:
                origins[key] = nid
                break
    origins = dict(sorted(origins.items()))
    return {key: originals[nid] * defs[nid]["factor"] for key, nid in origins.items()}, origins


def portions(food):
    result = []
    for row in food["foodPortions"]:
        weight = row.get("gramWeight")
        if not number(weight) or weight <= 0:
            continue
        amount = row["amount"]
        unit = row["measureUnit"]
        modifier = row.get("modifier")
        measure = ", ".join(part for part in (unit["name"].strip(), (modifier or "").strip()) if part)
        require(number(amount) and amount > 0 and measure, f"Неполная мера USDA {row['id']}")
        result.append({
            "id": row["id"], "amount": amount, "modifier": modifier,
            "gramWeight": weight, "measureUnit": unit, "measure": measure,
        })
    return sorted(result, key=lambda row: row["id"])


def build_food(food, translation, defs):
    fid = food["fdcId"]
    require(translation["en"] == food["description"] and translation["ru"].strip(),
            f"{fid}: название в архиве расходится с русским словарём")
    originals = nutrients(food)
    nut, origins = standard_values(originals, defs)
    return {
        "id": f"usdaf:{fid}", "code": str(fid), "fdcId": fid, "ndbNumber": food["ndbNumber"],
        "names": {"en": translation["en"], "ru": translation["ru"]},
        "aliases": translation["aliases"], "nut": nut, "nutOrigins": origins,
        "sourceNutrients": originals, "portions": portions(food),
        "sourceUrl": f"https://fdc.nal.usda.gov/food-details/{fid}/nutrients",
        "publicationDate": food["publicationDate"], "category": food["foodCategory"]["description"],
        "nameOrigins": {"ru": f"перевод Codex · {IMPORTED}"},
    }


def name_key(name):
    name = re.sub(r"\s*\(includes foods for USDA's Food Distribution Program\)", "", name, flags=re.I)
    return " ".join(re.findall(r"[a-z0-9]+", name.casefold()))


def matches(foods, sr_foods):
    reviewed = read_table("sr-matches-reviewed.json")
    by_ndb = {food["ndbNumber"]: food for food in sr_foods}
    by_id = {food["id"]: food for food in sr_foods}
    by_name = defaultdict(list)
    for food in sr_foods:
        by_name[name_key(food["names"]["en"])].append(food)
    matches_by_id = {}
    for food in foods:
        code = food["code"]
        legacy = by_ndb.get(food["ndbNumber"])
        if code in reviewed["ndb"]:
            require(legacy and reviewed["ndb"][code] == legacy["id"], f"{code}: проверенный NDB изменился")
        if legacy and (code in reviewed["ndb"] or
                       name_key(legacy["names"]["en"]) == name_key(food["names"]["en"])):
            matches_by_id[food["id"]] = {"sr": legacy["id"], "by": "ndb"}

    used = {match["sr"] for match in matches_by_id.values()}
    for food in foods:
        if food["id"] in matches_by_id:
            continue
        choice = reviewed["name"].get(food["code"])
        if choice:
            require(choice["sr"] in by_id and choice["sr"] not in used,
                    f"{food['id']}: проверенная пара отсутствует или уже использована")
            match = {"sr": choice["sr"], "by": "name", "check": True}
        else:
            exact = by_name[name_key(food["names"]["en"])]
            if len(exact) != 1 or exact[0]["id"] in used:
                continue
            match = {"sr": exact[0]["id"], "by": "name"}
        matches_by_id[food["id"]] = match
        used.add(match["sr"])
    return dict(sorted(matches_by_id.items(), key=lambda item: int(item[0].split(":")[1])))


def verify(foods, original_foods, defs):
    require(len({food["id"] for food in foods}) == len(foods), "Повтор идентификатора Foundation")
    require(len({food["ndbNumber"] for food in foods}) == len(foods), "Повтор NDB Foundation")
    for food, archive_food in zip(foods, original_foods, strict=True):
        fid = food["id"]
        require(food["fdcId"] == archive_food["fdcId"] and food["ndbNumber"] == archive_food["ndbNumber"],
                f"{fid}: номера записи расходятся с архивом")
        raw = {str(row["nutrient"]["id"]): row["amount"] for row in archive_food["foodNutrients"]
               if row.get("amount") is not None}
        require(food["sourceNutrients"] == raw, f"{fid}: числа отличаются от архива")
        require(food["nut"].keys() == food["nutOrigins"].keys(), f"{fid}: не хватает источника значения")
        for key, nid in food["nutOrigins"].items():
            require(food["nut"][key] == raw[nid] * defs[nid]["factor"], f"{fid}: неверное значение {key}")
        weights = {row["id"]: row.get("gramWeight") for row in archive_food["foodPortions"]}
        require(all(p["gramWeight"] == weights[p["id"]] for p in food["portions"]),
                f"{fid}: масса порции расходится с архивом")


def search_terms(text):
    return set(re.findall(r"[^\W_]+", text.casefold().replace("ё", "е")))


def search_replacements(foods, sr_foods, matches_by_id):
    keep = read_table("keep-sr.json")
    legacy = {food["id"]: food for food in sr_foods}
    reliable = {match["sr"]: fid for fid, match in matches_by_id.items()
                if match["by"] in ("link", "ndb")}
    require(keep.keys() <= reliable.keys() and all(keep.values()), "Исключение без пары или причины")
    replacements = {old: reliable[old] for old in sorted(reliable) if old not in keep}
    by_id = {food["id"]: food for food in foods}
    for old, fid in replacements.items():
        sr = legacy[old]
        new = by_id[fid]
        words = search_terms(" ".join([*new["names"].values(), *new["aliases"]]))
        for alias in [*sr["names"].values(), *sr["aliases"]]:
            terms = search_terms(alias)
            if not terms <= words:
                new["aliases"].append(alias)
                words.update(terms)
    return replacements


def build(archive):
    with ZipFile(io.BytesIO(read_pinned(archive, ARCHIVE_SHA256))) as bundle:
        original_json = bundle.read(f"{ARCHIVE_NAME}.json")
    originals = sorted(json.loads(original_json)["FoundationFoods"], key=lambda food: food["fdcId"])
    sr_raw = gzip.decompress((ROOT / "data/usda-sr-legacy.json.gz").read_bytes())
    require(sha256(sr_raw) == SR_SHA256, "SR Legacy отличается от основы, сверенной для этой сборки")
    sr = json.loads(sr_raw)
    defs = definitions(originals, sr["nutrientDefinitions"])
    translations = read_table("names-ru.json")
    require(translations.keys() == {str(food["fdcId"]) for food in originals},
            "Список русских названий расходится с архивом")
    foods = [build_food(food, translations[str(food["fdcId"])], defs) for food in originals]
    verify(foods, originals, defs)
    sr_matches = matches(foods, sr["foods"])
    replacements = search_replacements(foods, sr["foods"], sr_matches)
    return {
        "version": 1, "basisGrams": 100,
        "source": {
            "id": "USDA", "dataType": "Foundation", "edition": "USDA FoodData Central · Foundation Foods",
            "releaseDate": RELEASE, "revision": int(RELEASE.replace("-", "")), "retrievedOn": IMPORTED,
            "url": DOWNLOAD_PAGE, "downloadUrl": DOWNLOAD_URL, "archiveSha256": ARCHIVE_SHA256,
            "jsonSha256": sha256(original_json), "license": "CC0-1.0",
            "termsUrl": "https://fdc.nal.usda.gov/api-guide/#licensing", "attribution": ATTRIBUTION,
            "recordCount": len(foods), "translatedRecordCount": len(translations),
        },
        "nutrientDefinitions": defs,
        "mappingNotes": {
            "sharedDefinitions": "Совпадающие с SR Legacy определения сохраняют ключ, множитель и признак standard.",
            "sug": {"ids": [2000, 1063], "key": "sug", "priority": [2000, 1063]},
            "kcal": {"priority": [1008, 2047, 2048], "origin": "nutOrigins.kcal"},
            "carb": "1005 — углеводы по разности с клетчаткой. 1050 и клетчатка 2033 хранятся отдельно.",
            "sourceOnly": "Хранятся исходные числовые результаты по идентификатору вещества, включая ноль.",
            "portions": "Масса относится к исходному количеству меры. Поле measure объединяет её название и уточнение.",
            "id": "fdcId сохранился у всех общих записей выпусков 2026-04-30 и 2026-10-29.",
        },
        "srLegacyMatches": sr_matches, "legacySearchReplacements": replacements, "foods": foods,
    }, sr["nutrientDefinitions"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--archive", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    data, sr_defs = build(args.archive)
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode("utf-8")
    args.out.mkdir(parents=True, exist_ok=True)
    with (args.out / OUT_NAME).open("wb") as stream:
        with gzip.GzipFile(filename="", fileobj=stream, mode="wb", mtime=0) as zipped:
            zipped.write(raw)

    foods = data["foods"]
    defs = data["nutrientDefinitions"]
    amino_ids = {nid for nid in defs if 1210 <= int(nid) <= 1232}
    acid_ids = {nid for nid, definition in defs.items()
                if definition["name"].startswith(("SFA ", "MUFA ", "PUFA ", "TFA "))}
    print("Продуктов:", len(foods), "| Чисел:", sum(len(f["sourceNutrients"]) for f in foods),
          "| Мер:", sum(len(f["portions"]) for f in foods))
    print("Определений:", len(defs), "| Общих с SR:", len(defs.keys() & sr_defs.keys()),
          "| Новых:", len(defs.keys() - sr_defs.keys()))
    print("Продуктов с аминокислотами:", sum(bool(amino_ids & f["sourceNutrients"].keys()) for f in foods),
          "| С отдельными жирными кислотами:", sum(bool(acid_ids & f["sourceNutrients"].keys()) for f in foods))
    print("Пары:", dict(Counter(m["by"] for m in data["srLegacyMatches"].values())))
    print("Замен в новом поиске:", len(data["legacySearchReplacements"]))
    print("Источники калорий:", dict(Counter(f["nutOrigins"].get("kcal", "нет данных") for f in foods)))
    print("Распакованный файл:", len(raw), "байт, SHA-256", sha256(raw))


if __name__ == "__main__":
    main()
