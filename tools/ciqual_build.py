"""Read the pinned ANSES tables and preserve each product's source cells."""
import argparse
import gzip
import hashlib
import json
import re
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

FILES = {
    "alim": "e0b1de25b3039028205e9d54a96892e403e1b313c2efeb41180fabe132627478",
    "alim_grp": "e216928be1001aed15ba1b120405b70a98145da2a1a76026d6e33542bd5e39dc",
    "compo": "8c46a9032ece4eab4ffccc9dfcb0c490ec2f416aa664cc1ee013b241c6bdd4af",
    "const": "3a231ea3e9836e4ac0b6ff94511e010210b2523d1b8b486c6b29e211066ba3f3",
    "sources": "73e6a0c573f88c23f23b4670a016c616edea806b3d92340942cdbdb9b4323137",
}
NUMBER = r"[0-9]+(?:[.,][0-9]+)?"


def rows(folder, table):
    path = folder / (table + "_2025_11_03.xml")
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != FILES[table]:
            raise ValueError(f"Unexpected source file: {path.name}")
        stream.seek(0)
        for event, row in ET.iterparse(stream):
            if row.tag.lower() == table:
                yield {field.tag.lower(): (field.text or "").strip() for field in row}
                row.clear()


def cell(raw):
    if raw in ("", "-"):
        return None, None
    if raw == "traces":
        return None, {"state": "trace", "raw": raw}
    bound = re.fullmatch(r"<\s*(" + NUMBER + ")", raw)
    if bound:
        return None, {"state": "less_than", "raw": raw,
                      "bound": float(bound[1].replace(",", "."))}
    if re.fullmatch(NUMBER, raw):
        return float(raw.replace(",", ".")), None
    raise ValueError(f"Unknown source value: {raw!r}")


def index(rows_, field):
    result = {}
    for row in rows_:
        code = row[field]
        if not code or code in result:
            raise ValueError(f"Invalid or duplicate {field}: {code}")
        result[code] = row
    if not result:
        raise ValueError(f"Missing table: {field}")
    return result


def source_records(folder):
    foods = index(rows(folder, "alim"), "alim_code")
    definitions = index(rows(folder, "const"), "const_code")
    groups = list(rows(folder, "alim_grp"))
    references = list(rows(folder, "sources"))
    if not groups or not references:
        raise ValueError("Missing source metadata")
    records = {}
    for code, food in foods.items():
        group = next((food[field] for field in ("alim_ssssgrp_code", "alim_ssgrp_code", "alim_grp_code")
                      if food[field].strip("0")), None)
        records[code] = {"id": "ciqual:" + code, "code": code,
                         "names": {"fr": food["alim_nom_fr"], "en": food["alim_nom_eng"]},
                         "group": group, "sourceNutrients": {},
                         "sourceMarks": {}, "confidence": {}}
    seen = set()
    counts = Counter()
    for row in rows(folder, "compo"):
        food, nutrient = row["alim_code"], row["const_code"]
        pair = (food, nutrient)
        if pair in seen or nutrient not in definitions:
            raise ValueError(f"Unexpected cell: {pair}")
        seen.add(pair)
        record = records[food]
        number, mark = cell(row["teneur"])
        if number is not None:
            record["sourceNutrients"][nutrient] = number
            counts["number"] += 1
        elif mark:
            record["sourceMarks"][nutrient] = mark
            counts[mark["state"]] += 1
        else:
            counts["missing"] += 1
        confidence = row["code_confiance"]
        if confidence in ("A", "B", "C", "D"):
            record["confidence"][nutrient] = confidence
        elif confidence not in ("", "-"):
            raise ValueError(f"Unexpected confidence: {pair} {confidence}")
    if len(seen) != len(records) * len(definitions):
        raise ValueError("Incomplete composition matrix for pinned release")
    return {"foods": records, "definitions": definitions, "groups": groups}, counts


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    data, counts = source_records(args.source)
    payload = json.dumps(data, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
    args.out.mkdir(parents=True, exist_ok=True)
    with (args.out / "ciqual-source-only.json.gz").open("wb") as target:
        with gzip.GzipFile(filename="", mode="wb", fileobj=target, mtime=0) as compressed:
            compressed.write(payload)
    print(len(data["foods"]), len(data["definitions"]), dict(counts))


if __name__ == "__main__":
    main()
