# Батут — черновик для Sport (16.12.2026)

Черновик каталога упражнений на батуте. С 16.12.2026 (его «подключи») упражнения, снаряды, техника и группы подключены в справочник 2.16, 4 программы — в sport-46/sport/data/recommended-templates.json (лаборатория, на сайт после «выпускай»). Виды спорта (activities.json) не подключены, вопрос открыт. Здесь остаётся исходник и catalog.html.

## Что здесь

- `exercises.json` — 35 упражнений: 20 на мини-батуте (`rebound-*`), 15 на большом батуте (`tramp-*`). Формат как у `../../exercises.json`.
- `exercise-muscles.json`, `equipment.json` (снаряды «Мини-батут», «Батут»), `technique.json` (техника, формат как у `../../technique.json`, статус draft, ждёт тренера).
- `groups.json` — группы каталога: «Батут», внутри «Мини-батут» и «Большой батут».
- `activities.json` — два вида спорта: «Мини-батут (ребаундинг, джампинг)» → в Здоровье «Смешанное кардио»; «Прыжки на батуте» → «Гимнастика». Своего батута у Apple нет, соответствие приблизительное.
- `recommended-templates.json` — 4 программы: «Мини-батут · Старт · 20 мин», «Мини-батут · Интервалы 30/30», «Мини-батут · Равновесие 50+», «Батут · Первые заходы».
- `catalog.html` — страница каталога со всеми упражнениями, техникой, программами и источниками.

## Решено (16.12.2026)

- Группы по снаряду: «Батут» → «Мини-батут» и «Большой батут». Упражнение может стоять в нескольких группах: мини-батут ещё и в «Кардио», большой — ещё и в «Гимнастике».
- У элементов большого батута в названии «на батуте», старые названия — синонимы.
- Значки рисует Михалыч после текущей двадцатки. Их здесь нет и не трогать.

## Ещё не решено

- Сальто (вперёд, назад, барани): оставить записями «только с тренером» без техники или убрать.
- Два новых вида спорта и их соответствие в Здоровье.
- Пункты с тегом Т ждут проверки тренера.

## Источники

- **FIG (Международная федерация гимнастики)** — Trampoline Gymnastics Code of Points 2025–2028. https://gymbc.org/media/1wbnaeax/fig-tra-cop-2025-2028.pdf (тег Н, проверено 2026-12-16)
- **British Gymnastics (сводка клуба Brentwood Trampoline Club)** — Trampoline Proficiency Awards 1–15. https://brentwoodtc.org/bg_award_levels.htm (тег М, проверено 2026-12-16)
- **ACE (American Council on Exercise)** — ACE-Sponsored Research: Putting Mini-Trampolines to the Test (2016). https://www.acefitness.org/continuing-education/prosource/october-2016/6081/putting-mini-trampolines-to-the-test/ (тег М, проверено 2026-12-16)
- **Университет Инсбрука, Clin Interv Aging 2019** — Mini-trampoline training program on balance… in older women with osteopenia (RCT). https://doi.org/10.2147/CIA.S230008 (тег М, проверено 2026-12-16)
- **Neurologische Klinik Bad Neustadt, Clin Rehabil 2013** — Predefined mini-trampoline training programme… after stroke (RCT). https://doi.org/10.1177/0269215513485591 (тег М, проверено 2026-12-16)
- **BARMER (больничная касса)** — Jumping Fitness. https://www.barmer.de/presse/presseinformationen/newsletter-gesundheit-im-blick/jumping-fitness-1070474 (тег З, проверено 2026-12-16)
- **Cleveland Clinic** — Trampoline workout benefits. https://health.clevelandclinic.org/trampoline-workout-benefits/ (тег З, проверено 2026-12-16)
- **American Academy of Pediatrics (HealthyChildren.org)** — Trampolines: What You Need to Know. https://www.healthychildren.org/English/safety-prevention/at-play/pages/Trampolines-What-You-Need-to-Know.aspx (тег З, проверено 2026-12-16)
- **AOK (больничная касса)** — Trampolin springen – so macht es richtig Spaß. https://www.aok.de/pk/magazin/familie/jolinchen/trampolin-springen-so-macht-es-richtig-spass-client-bw/ (тег З, проверено 2026-12-16)
- **Int Urogynecol J 2018 (систематический обзор)** — Urinary incontinence in female athletes. https://doi.org/10.1007/s00192-018-3629-z (тег З, проверено 2026-12-16)
- **British Heart Foundation** — Strength exercises (уже есть в справочнике). https://www.bhf.org.uk/heart-matters-magazine/activity/strength-exercises (тег З, проверено 2026-12-04)

Военные источники не берём; MuscleWiki и ExRx только для сверки.
