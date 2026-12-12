"""Extract the CoFID 2021 product-basis measurements and validate their source counts."""
import argparse
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from zipfile import ZipFile

BOOK_HASH = "436e9445ef2adb2a75f3d7edd51302de3adad25385f9795fc94ba58bd030e97d"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
ROOT = Path(__file__).resolve().parents[1]


def rows(book, sheet_number, strings):
    with book.open(f"xl/worksheets/sheet{sheet_number}.xml") as xml:
        for _, row in ET.iterparse(xml, events=("end",)):
            if row.tag != NS + "row":
                continue
            data = {}
            for cell in row.findall(NS + "c"):
                value = cell.findtext(NS + "v")
                if value is not None:
                    col = re.match(r"[A-Z]+", cell.attrib["r"])[0]
                    data[col] = strings[int(value)] if cell.get("t") == "s" else value
            yield int(row.attrib["r"]), data
            row.clear()


def read_cell(raw):
    if raw is None or not raw.strip():
        return None, None
    value = raw.strip()
    if value in ("N", "Tr"):
        return None, {"raw": raw, "state": {"N": "missing", "Tr": "trace"}[value]}
    estimated = value.startswith("(") and value.endswith(")")
    number = value[1:-1] if estimated else value
    if not re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?", number):
        raise ValueError(f"Unexpected CoFID cell {raw!r}")
    return float(number), {"raw": raw, "state": "estimated"} if estimated else None


def extract(path, definitions):
    if sha256(path.read_bytes()).hexdigest() != BOOK_HASH:
        raise ValueError("Unexpected CoFID workbook hash")
    foods, counts, covered = {}, Counter(), set()
    with ZipFile(path) as book:
        strings = ["".join(t.text or "" for t in x.iter(NS + "t"))
                   for x in ET.fromstring(book.read("xl/sharedStrings.xml"))]
        sheets = ET.fromstring(book.read("xl/workbook.xml")).findall(".//" + NS + "sheet")
        for index, sheet in enumerate(sheets, 1):
            title = sheet.attrib["name"]
            if index < 3 or index in (8, 10, 12):
                continue
            iterator = rows(book, index, strings)
            _, headers = next(iterator)
            factors = index == 3
            codes = {} if factors else next(iterator)[1]
            cols = {col: code.strip() for col, code in codes.items() if code.strip() in definitions}
            if covered.intersection(cols.values()):
                raise ValueError(f"Duplicate indicators on {title}")
            covered.update(cols.values())
            for col, code in cols.items():
                definitions[code]["sheet"] = title
                definitions[code]["name"] = headers[col].strip()
            seen = set()
            for row_number, cells in iterator:
                if row_number < 4 or not cells.get("A"):
                    continue
                pair = cells["A"], cells["B"]
                if pair in seen:
                    raise ValueError(f"Duplicate pair {pair} on {title}")
                seen.add(pair)
                if factors:
                    food = {"id": "cofid:" + pair[0], "foodCode": pair[0], "en": pair[1],
                            "metadata": {headers[k]: cells[k] for k in "ABCDEFG" if k in cells},
                            "factors": {}, "sourceNutrients": {}, "sourceMarks": {},
                            "basis": {"value": 100, "unit": "ml" if cells["D"].startswith("Q") else "g"}}
                    foods[pair] = food
                    for col in ("H", "I", "J", "K", "L"):
                        value, mark = read_cell(cells.get(col))
                        if mark or value is not None:
                            food["factors"][headers[col].strip()] = mark if value is None else value
                else:
                    food = foods[pair]
                    if cells["D"] != food["metadata"]["Group"]:
                        raise ValueError(f"Group differs for {pair}")
                    for col, code in cols.items():
                        value, mark = read_cell(cells.get(col))
                        if value is not None:
                            food["sourceNutrients"][code] = value
                            counts[code, "value"] += 1
                        if mark:
                            food["sourceMarks"][code] = mark
                            counts[code, mark["state"]] += 1
            if seen != foods.keys():
                raise ValueError(f"Product set differs on {title}")
    if covered != definitions.keys() or len(foods) != 2887:
        raise ValueError("Incomplete product or indicator coverage")
    for code, definition in definitions.items():
        actual = [counts[code, state] for state in ("value", "missing", "trace")]
        if actual != definition["counts"]:
            raise ValueError(f"{code}: {actual} != {definition['counts']}")
    cress = foods["13-669", "Watercress, raw"]
    if cress["metadata"]["Previous"] != "13-653" or any(p[0] == "13-653" for p in foods):
        raise ValueError("Watercress identifier conflict")
    cress["id"] = "cofid:13-653"
    if len({food["id"] for food in foods.values()}) != len(foods):
        raise ValueError("Duplicate product identifier")
    return list(foods.values())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--book", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    tables = ROOT / "sources/cofid"
    definitions = json.loads((tables / "indicators.json").read_text(encoding="utf-8"))
    products = extract(args.book, definitions)
    names = json.loads((tables / "names-ru.json").read_text(encoding="utf-8"))
    groups = json.loads((tables / "groups.json").read_text(encoding="utf-8"))
    if set(names) != {p["id"].split(":")[1] for p in products}:
        raise ValueError("Product names table does not match the book")
    seen = set()
    for food in products:
        item = names[food["id"].split(":")[1]]
        if item["en"] != food.pop("en") or item["code"] != food["foodCode"]:
            raise ValueError(f'Name changed: {food["id"]}')
        ru = item["ru"].strip()
        if not ru or ru.casefold() in seen:
            raise ValueError(f"Empty or duplicate Russian name: {ru}")
        seen.add(ru.casefold())
        food["names"] = {"en": item["en"], "ru": ru}
        food["aliases"] = item["aliases"]
        food["nameOrigins"] = {"ru": "редактура Codex · 2026-12-11"}
        food["group"] = food["metadata"]["Group"]
        if food["group"] not in groups:
            raise ValueError(f'Unknown group {food["group"]}')
        for source_key, dest_key in (("Edible proportion","ediblePortion"), ("Specific gravity","specificGravity")):
            value = food["factors"].get(source_key)
            if isinstance(value, (float, int)):
                food[dest_key] = value
        food["nut"] = {definitions[code]["key"]: round(value * definitions[code]["factor"], 10)
                       for code, value in food["sourceNutrients"].items() if definitions[code]["standard"]}
    for code, definition in definitions.items():
        definition["id"] = code
        del definition["counts"]
    directory = "https://assets.publishing.service.gov.uk/media/60538b91e90e07527df82ae4/"
    page = "https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid"
    catalog = {"version": 1, "source": {"id": "COFID", "revision": 20210319, "url": page,
               "downloadUrl": directory + "McCance_Widdowsons_Composition_of_Foods_Integrated_Dataset_2021..xlsx",
               "archiveSha256": BOOK_HASH, "license": "Open Government Licence v3.0",
               "attribution": "Contains public sector information licensed under the Open Government Licence v3.0."},
               "nutrientDefinitions": definitions, "groups": groups, "foods": products}
    args.out.mkdir(exist_ok=True, parents=True)
    data = json.dumps(catalog, ensure_ascii=False, separators=(",", ":")).encode()
    with (args.out / "cofid-2021.json.gz").open("wb") as target:
        with gzip.GzipFile(fileobj=target, filename="", mode="wb", mtime=0) as compressed:
            compressed.write(data)
    print(len(products), "products;", sum(len(p["sourceNutrients"]) for p in products), "numeric measurements")
