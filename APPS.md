# Карта приложений Amurio

Сайт публикуется из ветки `main` репозитория `astamurberlin-rgb/happyamurio`.

## Приложения

| Приложение | Открыть | Папка |
| --- | --- | --- |
| Amurio Day | https://amurio.app/day/ | `day-62/` |
| Amurio Meal | https://amurio.app/meal/ | `meal-34/` |
| Amurio Sport | https://amurio.app/sport/ | `sport-46/`, исходники — `sport-46/sport/src/` |

Точный номер версии виден внизу настроек приложения. Служебно он записан в `shared/apps.json`: по этому файлу приложения находят друг друга, а проверки узнают, что проверять.

Прежние версии оставлены, чтобы было куда вернуться и для второй иконки:

| Приложение | Открыть |
| --- | --- |
| Happy Sport 45.23 | https://amurio.app/sport-45/ |
| Happy Day 61.24 | https://amurio.app/day-61/ |
| Happy Day 60.17 | https://amurio.app/day-60/ |
| Happy Meal 33.36 | https://amurio.app/meal-33/ |
| Happy Sport 44.14 | https://amurio.app/sport-44/ |
| Happy Day 59 | https://amurio.app/day-59/ |
| Happy Meal 32 | https://amurio.app/meal-32/ |
| Happy Sport 43 | https://amurio.app/sport-43/ |

Они хранят записи через тот же общий модуль, что и текущие. Если устройство какого-то документа с тех пор изменилось, прежняя версия этот документ не откроет и предложит открыть последнюю. Профили с восстановимым ключом используют текущий выпуск. Более старые папки убраны с сайта 20.11.2026 по слову Астамура; вернуть их можно из истории Git.

Старые адреса `day/`, `meal/`, `sport/`, `happyday-v50_1.html` и `happyday-meal-v22.html` сами открывают текущий выпуск.

## Остальные страницы

| Страница | Версия | Открыть | Папка |
| --- | --- | --- | --- |
| Amurio Notes — дневники и заметки | 2.1.1 | https://amurio.app/files-2/ | `files-2/` |
| Файлы — прежний просмотр тех же документов | 1.7 | https://amurio.app/files/ | `files/` |
| Дизайн-система — правила стиля и токены | 1.0 | https://amurio.app/design-system/ | `design-system/` |
| Color Studio — палитры трёх приложений | 12.11 | https://amurio.app/prototypes/studio.html | `prototypes/` |
| Icon Studio — иконки | 2.19 | https://amurio.app/icon-studio/ | `icon-studio/` |
| Студия дуг — дуга кольца энергии Day | 1.2 | https://amurio.app/prototypes/arc-studio/ | `prototypes/arc-studio/` |
| Советы — какую модель ИИ брать под задачу | 1.4 | https://amurio.app/tips/ | `tips/` |

Ключ доступа к Amurio Notes и «Файлам» живёт только в ссылке и в браузере устройства. В репозиторий он не попадает.

Icon Studio собирается в Sites у ChatGPT. При переносе оттуда сохранить файл `icon-studio/happy-studio-account.js` и его подключение в `index.html`: это вход в аккаунт Amurio, общий с Color Studio.

## Где что лежит

| Папка или файл | Что там |
| --- | --- |
| `shared/` | Общие части трёх приложений и карта `apps.json`. |
| `scripts/` | Общие проверки и команды сборки. В `scripts/README.md` — справочник исполнителя: проверки, сборка, что где лежит в каждом приложении и что не править руками. |
| `scripts/browser/` | Сценарии, которые проходят приложения в браузере. |
| `assets/sport-icons/v1/` | Картинки занятий Sport. |
| `assets/exercise-library/v1/` | Справочник упражнений, оборудования и групп мышц Sport. |
| `assets/exercise-media/v1/` | Картинки вариантов упражнений Sport. |
| `meal-img/` | Картинки еды для «Сборников» Meal. |
| `meal-data/` | Справочники продуктов для Color Studio и проверок. |
| ветка `meal-libraries` | Каталоги продуктов Meal: BLS, USDA, узбекская кухня, десерты, БАДы и другие. Приложение читает их по списку `manifest.json` из этой ветки. |
| `supabase/` | Серверная часть Amurio Notes и обмена студий. |
| `prototypes/` | Студии и отдельные прототипы. |
| `CHANGELOG.md` | Что и когда выпущено. |
| `DATA-STORAGE.md` | Где хранятся записи пользователей. |
| `AGENTS.md` | Правила для исполнителей: общие для всех приложений. |
| `rules/` | Правила одного приложения (`day.md`, `meal.md`, `sport.md`) и подробности по общим темам (`release.md`, `tech.md`). |

В корне лежат четыре страницы, которые к трём приложениям не относятся: `signal-v3.html` и три редактора `ornament_facade_editor_….html`.

— Claude · последняя правка 21.11.2026 15:32
