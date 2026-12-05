# Второй пакет через API (05.12.2026)

Шесть задач одним пакетом Batch API, кредитами API. В приложения ничего не подключено и не выпущено.
Итоговая закрытая страница: https://claude.ai/artifact/CAf4Q3FVKpCy5F4ankgzxY (копия — `page/index.html`).

| Папка | Что внутри | Модель |
|---|---|---|
| `ru-audit/` | Аудит русских текстов по правилам Happy: `findings.csv` (417 замечаний: правило, приложение, текст, что не так, как предлагается, ключ, файл), `terms.json` (37 групп разнобоя названий) | Opus 5.5 |
| `tr-review/` | Редактура перевода EN/DE/ES: `changes.csv` (все правки с причиной), `accepted.json` (358 правок, прошли сверку подстановок, тегов, кириллицы и обращения на «ты»). Уже внесены в `i18n/en.json`, `de.json`, `es.json` | Fable 5.2 |
| `bot-test/` | Проба бота Meal: `cases.json` (320 диктовок), `verdicts.csv` (оценка каждой: верно 221, частично 58, ошибка 41, с причиной). Бот — копия промпта и модели пробы этапа 2 (`bot_prompt.py`), сам бот не менялся | Haiku 5.5 — бот, Opus 5.5 — придумывал и оценивал |
| `technique/` | Перевод техники упражнений Sport (`assets/exercise-library/v2/technique.json`): `technique.en/de/es.json`, та же структура, поля tag, refs, crossCheck не переводились. Статус как в русском — ждёт тренера | Opus 5.5 |
| `db-names/` | Недостающие языки названий продуктов: `<каталог>.names.json` — `{id: {язык: название}}`. Каталоги в ветке meal-libraries не тронуты | Opus 5.5 |
| `store/` | Тексты App Store 3 приложения × RU/EN/DE/ES (`app-store.json`, плюс пробелы политики и риски для выпуска — мнение модели), перевод политики `privacy.en/de/es.html` | Opus 5.5 |

Расход: этот пакет $33.15, вместе с переводом интерфейса $44.91 (по счётчикам токенов в ответах API, `summary.json`).

Как пересобрать: `python3 api-batch/collect_extra.py` (сводка и файлы по папкам), `python3 api-batch/make_page.py` (страница).
Как отправить новый пакет: `python3 api-batch/make_extra.py <режим>` → скопировать `api-batch/run-stages.json` в `i18n/work/run.json` → коммит и пуш в ветку i18n-translations; запуск идёт через GitHub Actions и функцию Supabase `i18n-batch`.

Claude · 05.12.2026
