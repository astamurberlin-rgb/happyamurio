# Сборка каталогов по рецептам (05.12.2026)

Скрипты, которыми собраны `home-1.3`, `uzbek-recipes-1.10.5` и `desserts-1.3` по правилу Астамура от 05.12.2026: «нет данных» — только если показателя нет ни у одного ингредиента, иначе сумма известных с пометкой `partial` в данных (на экране Meal пометки нет). Лежат здесь, чтобы расчёт не потерялся и его можно было повторить.

Запуск из этой папки (нужен клон happyamurio с веткой `meal-libraries`):

```
HAPPY_REPO=/путь/к/happyamurio HAPPY_OUT=out python3 -I home_build.py
HAPPY_REPO=/путь/к/happyamurio HAPPY_OUT=out python3 -I uzbek_build.py
HAPPY_REPO=/путь/к/happyamurio HAPPY_OUT=out python3 -I desserts_build.py
```

Каждый пишет в `out/` несжатый JSON; он байт в байт совпадает с файлом в `data/` (для `.gz` — после распаковки).

| Файл | Что делает |
|---|---|
| `blslib.py` | Чтение BLS 4.0 из ветки, сложение ингредиентов по граммам, вода и потери при готовке |
| `home_model.py` | Рецепты домашних блюд: тесто и начинки пирожков ZRU11–ZRU18, супы с фрикадельками ZRU51–ZRU52, ZDE01, ZDE02, ZCF01 (граммы и коды BLS — в `data/HOME.md`) |
| `home_build.py` | Пересчёт `home-1.2` → `home-1.3`, ключи неполных сумм — в `m[код].pt` |
| `uzbek_build.py` | Пересчёт узбекских карточек из их же `ingredientCatalog` и `calculated.fields[].missingIngredients` |
| `uzbek_check.py` | Проверка, что каждое прежнее число воспроизводится из входных данных файла |
| `desserts_build.py` | Две сборки USDA: чизкейк с клубникой 90 + 10 г и брауни с мороженым 60 + 40 г |
| `usda_foundation_build.py` | Снимок USDA Foundation Foods из проверенного ZIP. Запуск `python3 -I tools/usda_foundation_build.py --archive <zip> --out <папка>` из корня |
| `ciqual_build.py` | Сборка Ciqual 2025 из пяти XML ANSES с проверкой SHA-256 и таблицы названий |
| `cofid_build.py` | Сборка CoFID 2021 из книги с проверкой SHA-256 и полноты данных. Запуск `python3 -I tools/cofid_build.py --book <xlsx> --out <папка>` из корня |
| `cofid_names_check.py` | Проверка уникальности русских названий CoFID, поисковых имён и правил глоссария. Запуск `python3 -I tools/cofid_names_check.py` из корня |

- `python3 -I tools/afcd_build.py --src /path/to/AFCD --out data` — AFCD Release 3, шесть исходных книг и PDF, сверка SHA-256 и чисел.
- `python3 -I tools/afcd_portions.py --measures "AUSNUT 2023 - Food measures.xlsx" --data data/afcd-3.json.gz` — после сборки AFCD: порции FSANZ AUSNUT 2023 (без марок, ложка 20 → 15 мл).
