# База знаний ботов Amurio · 1.6 · 28.12.2026

Общая для Day, Meal и Sport: как связаны сон, еда, тренировки, вода, вес и самочувствие. Решение Астамура 21.12.2026.
У каждого ответа есть дата проверки (поле `checked`). Перепроверил ответ по источникам — поставь новую дату. Ответ общий: без «тебе нужно» и без приказов (22.12.2026).
Ответы написаны своими словами. Основа — справочники для населения: госорганы здравоохранения разных стран и подведомственные им учреждения, профилактика страховых компаний. Научные обзоры и позиции профессиональных обществ — подкрепление и цифры. Чужие тексты не копировались.
Бот берёт один, самый подходящий к вопросу ответ (`shared/happy-knowledge.js`). На «откуда это?» после ответа называет его источники. С включённым Amurio из пяти похожих ответов нужный выбирает Haiku: `bot-libraries/knowledge/haiku/`.
Ответы о настроении, стрессе и самочувствии с пометкой «нужна проверка специалистом» ждут проверки психолога или врача. Тревожные фразы («не хочется жить», «мне очень плохо, помогите») справочного ответа не получают: только текст помощи с номером экстренной службы по стране.
Вопрос о здоровье с симптомами или лекарствами (пометка «вопрос о здоровье») — ответ общий, и в нём есть врач: человек спросил сам. Острые признаки на нагрузке — текст безопасности с номером скорой по стране.

Правится `knowledge-ru.json`, потом `python3 bot-libraries/knowledge/build.py` (пишет `shared/happy-knowledge-ru.js` и этот файл). Проверка: `node scripts/check-knowledge.mjs`.
Живые вопросы и верная карточка к каждому — `search-ru.json`: без Haiku их находит поиск телефона по полям `need` (что должно быть в вопросе, нужны слова из всех групп сразу) и `not` (при каких словах карточка молчит). Группе в `need` нельзя повторять соседнюю: одного слова хватит на обе, и карточка ответит на чужой вопрос. Добавил карточку, и она перехватила чужой вопрос — сузить эти поля. Она подходит точнее — поправить номер в `search-ru.json`. Проверка спрашивает и со знаком вопроса, и без него: диктовка его не ставит.
Тон (Астамур, 23.12.2026): совет в общих чертах, «обычно помогает…», а не «нужно» и «сделайте». О здоровье мягче: не перечислять страшные исходы, не говорить крайностями и не писать «мешает жить». Признаки, при которых нужна скорая, остаются, коротко и спокойно.
Первые слова ответа называют предмет: «кофе скорее не вредит», а не «скорее нет». Один ответ отвечает и на «вреден ли», и на «полезен ли» (24.12.2026).
Человека не оцениваем: ни похвалы, ни упрёка, ни приказа. Наблюдение и выбор: «можно начать с малого». Цифре и выводу нужны два источника (Астамур, 17 и 23.12.2026).
Новый вопрос сверять с соседними карточками и с ответами самого Meal, когда вес, рост, цели и дневник заполнены. Вопрос, записанный в базе слово в слово, карточка забирает первой, и числа человека пропадают. Поэтому «что такое ИМТ», «где взять йод», «сколько калия нужно в день» в примеры не берём: на них Meal отвечает сам.
Карточка о продукте или о чувстве молчит на вопросы о готовке и о самом приложении: «сколько варить», «чем заменить», «как удалить», «как настроить напоминание». Для этого слова в `not` и группа `APP_ASK`, проверяет `check-knowledge.mjs`.
Слово длиннее трёх букв ловит всё, что с него начинается: «вино» и «виноград», «горе» и «горячую». Чужое записывать в `not`. Слово до трёх букв ищется целиком.
Первая помощь не молчит никогда: ни когда названа болезнь, ни когда речь о ребёнке. «При астме трудно дышать», «ребёнок подавился».
Болезнь, о которой в карточке ни слова, — в `not` группы `ILL_*` или `ILL_ANY`: тогда отвечает `ill-doctor-med`, с этим вопросом обычно идут к врачу. Аллергия, о которой в карточке ни слова, — группа `ALLERGY`: общий совет, что поесть, человеку с аллергией не подходит.
Жалоба рядом с другим словом: «кружится голова после кофе, это нормально?» — не вопрос «сколько кофе можно». Карточкам, которые зовёт слово о кофе, вине, неделе или тренировке, ставить в `not` группу `NO_BODY`. Так же «съел торт, можно ли идти на тренировку» — не вопрос о сахаре: справкам о еде ставить в `not` группу `NO_GO`, отвечает «Что есть перед тренировкой?». Группа с именем на `NO_` нужна только для `not` и на похожесть не влияет.
О ком спрашивают: карточка с нормой взрослого молчит, когда спрашивают для ребёнка, беременной или кормящей (группы `KID_ASK`, `PREG`, `NURSING` в `not`). «Из-за ребёнка сплю пять часов» — вопрос о себе, на него отвечает обычная карточка.
О чём спрашивают: норма на день молчит и на «сколько белка в яйце», это состав продукта. На вопрос о цене («сколько стоит кофе») молчит вся база: цен в ней нет, это правило `PRICE` в `shared/happy-knowledge.js`. На вопрос, сколько чего в съеденном («съел сыр, сколько там жира»), отвечает только карточка, у которой это слово в воротах: правило `INSIDE` там же. Спросили о добавке, алкоголе или голодании вместе с лекарством (группы `MEDS` и `DRUGS`) — отвечает карточка о лекарствах, там есть врач. При болезни (группа `ILL`) обычные карточки молчат. Упавший сахар стоит рядом с высоким, в `ILL_ANY`: на «сахар низкий, можно ли голодать» отвечает «Упал сахар в крови: что делать?».
Новая карточка, в которой нет врача: в `not` все пять групп — `KID_ASK`, `PREG`, `NURSING`, `DRUGS`, `ILL`. По ним же телефон проверяет выбор Haiku (`adultOnly` в `shared/happy-knowledge.js`): норму здорового взрослого он в таком вопросе не покажет, а отправит к врачу. Группу убирают, только когда карточка сама об этом говорит («сколько кофе можно беременной»).

Темы: сон, самочувствие (настроение, тревожность, энергия, фокус), день и режим, питание (калории, белок, углеводы, сахар, вода, кофеин, алкоголь, голодание, продукты и их хранение, мифы о еде), добавки, тренировки, вес, привычки, отношения и горе, дети, беременность и кормление, болезни и аллергия, первая помощь, частые вопросы о здоровье; 14 связей между ними.

## Тренироваться ли после плохой ночи?

Тренироваться можно, но результат, скорее всего, будет хуже: после короткой ночи он падает в среднем на 7–8 %. Утром разница почти незаметна, а к вечеру растёт, поэтому авторы обзора советуют в такой день заниматься пораньше. Сильнее страдают выносливость и сложные по технике движения, а тот же вес кажется тяжелее. Сила в одном простом подходе после одной плохой ночи почти не меняется, после нескольких подряд снижается и она. Невролог Филлис Зи (США) советует после плохого сна не бросать движение, но вместо тяжёлой тренировки выбрать ходьбу или йогу.

Проверено: 23.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CNN, США: [What experts say about exercising when you're tired](https://amp.cnn.com/cnn/2023/01/20/health/exercise-when-tired-wellness) — подтверждает частично
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/) — подтверждает частично
- DAK (страховая), Германия: [Schlaf dich fit](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/schlaf-dich-fit-_14182) — подтверждает частично
Научные источники:
- Craven J et al. Effects of Acute Sleep Loss on Physical Performance: A Systematic and Meta-Analytical Review. Sports Medicine, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35708888/)
- Fullagar HHK et al. Sleep and athletic performance: the effects of sleep loss on exercise performance, and physiological and cognitive responses to exercise. Sports Medicine, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25315456/)
- Knowles OE et al. Inadequate sleep and muscle strength: Implications for resistance training. Journal of Science and Medicine in Sport, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29422383/)

## Сколько нужно спать, чтобы мышцы восстанавливались?

Взрослым рекомендуют регулярно спать 7 часов и больше. Ночь без сна в небольшом исследовании снизила синтез мышечного белка примерно на 18 %, а при тяжёлых тренировках сна может требоваться больше обычного. В другом небольшом исследовании баскетболисты, которые несколько недель проводили в постели не меньше 10 часов, бегали быстрее и бросали точнее.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://cdc.gov/sleep/about/) — подтверждает частично
- DAK (страховая), Германия: [Wie Schlaf die Muskeln wachsen lässt](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/wie-schlaf-die-muskeln-wachsen-laesst_19394) — подтверждает частично
Научные источники:
- Watson NF et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the AASM and SRS. Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)
- Lamon S et al. The effect of acute sleep deprivation on skeletal muscle protein synthesis and the hormonal environment. Physiological Reports, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33400856/)
- Mah CD et al. The effects of sleep extension on the athletic performance of collegiate basketball players. Sleep, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21731144/)

## Не поздно ли тренироваться вечером, мешает ли это сну?

Умеренная вечерняя тренировка в среднем сну не мешает. Исключение — интенсивная нагрузка, законченная меньше чем за час до сна: засыпание может стать дольше, а сон короче. NHS при бессоннице советует не тренироваться в последние 4 часа перед сном.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/)
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/) — подтверждает частично
- DAK (страховая), Германия: [Schlaf dich fit](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/schlaf-dich-fit-_14182) — подтверждает частично
Научные источники:
- Stutz J et al. Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis. Sports Medicine, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30374942/)

## Улучшают ли тренировки сон и какие лучше?

Регулярная активность немного ускоряет засыпание, чуть удлиняет сон и улучшает его качество. Небольшой эффект бывает уже после одной тренировки, но устойчивее он при регулярных занятиях. Вечерняя прогулка тоже считается: лёгкая нагрузка сну обычно не мешает. По обзору 22 исследований, при бессоннице заметнее других помогали йога, тай-чи, ходьба и лёгкий бег.

Проверено: 23.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- ВОЗ, международная: [Physical activity (fact sheet)](https://www.who.int/news-room/fact-sheets/detail/physical-activity)
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/)
Научные источники:
- Kredlow MA et al. The effects of physical activity on sleep: a meta-analytic review. Journal of Behavioral Medicine, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25596964/)
- Bu et al., BMJ Evid Based Med, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40664502/)
- Stutz J et al. Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis. Sports Medicine, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30374942/)

## Почему после тяжёлой тренировки плохо спится?

После очень интенсивной или поздней тренировки пульс, температура тела и уровень возбуждения остаются повышенными ещё час-два, и уснуть сложнее. Мешать могут и кофеин из предтренировочного напитка, и мышечная боль. Стойкие проблемы со сном на фоне растущих нагрузок — один из признаков перегрузки.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/) — подтверждает частично
- Barmer (страховая), Германия: [Was tun bei Überlastung im Sport?](https://www.barmer.de/presse/presseinformationen/newsletter-gesundheit-im-blick/was-tun-bei-ueberlastung-im-sport--1136686) — подтверждает частично
Научные источники:
- Stutz J et al. Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis. Sports Medicine, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30374942/)
- Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Medicine & Science in Sports & Exercise, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23247672/)
- Drake C et al. Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. Journal of Clinical Sleep Medicine, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24235903/)

## Что лучше: встать раньше ради тренировки или доспать?

Однозначного ответа в исследованиях нет: и сон, и регулярные тренировки важны. Если ранний подъём регулярно сокращает сон меньше 7 часов, результат и восстановление обычно страдают. Тело привыкает к раннему времени, если ложиться пропорционально раньше и сдвигать режим постепенно, по 15–30 минут.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://cdc.gov/sleep/about/) — подтверждает частично
Научные источники:
- Watson NF et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the AASM and SRS. Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)
- Craven J et al. Effects of Acute Sleep Loss on Physical Performance: A Systematic and Meta-Analytical Review. Sports Medicine, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35708888/)
- Blume C, Garbazza C, Spitschan M. Effects of light on human circadian rhythms, sleep and mood. Somnologie, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31534436/)

## Повышает ли недосып риск травмы?

Связь есть: у юных спортсменов, которые спали меньше 8 часов, травмы случались примерно в 1,7 раза чаще. Это наблюдательные данные, но недосып точно замедляет реакцию и ухудшает координацию.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/)
Научные источники:
- Milewski MD et al. Chronic lack of sleep is associated with increased sports injuries in adolescent athletes. Journal of Pediatric Orthopaedics, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25028798/)
- Killgore WDS. Effects of sleep deprivation on cognition. Progress in Brain Research, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21075236/)

## Помогает ли дневной сон?

Короткий дневной сон на 10–30 минут улучшает бодрость и внимание, особенно после короткой ночи. Сон дольше 30 минут чаще даёт тяжесть после пробуждения и может мешать заснуть вечером. При бессоннице NHS советует днём не спать вовсе, чтобы легче заснуть ночью.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/) — подтверждает частично
- AOK (страховая), Германия: [Powernap: Nickerchen für mehr Energie bei der Arbeit](https://www.aok.de/fk/betriebliche-gesundheit/gesunde-pausen-und-erholungsfaehigkeit/powernap-nickerchen-fuer-mehr-energie-bei-der-arbeit/)
- DAK (страховая), Германия: [Mittagstief: Was gegen die Müdigkeit nach dem Essen hilft](https://www.dak.de/dak/gesundheit/familie-leben/arbeiten/mittagstief_224176)
Научные источники:
- Lovato N, Lack L. The effects of napping on cognitive functioning. Progress in Brain Research, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21075238/)

## Почему после плохого сна пульс выше?

После алкоголя, а часто и после короткой ночи нервная система дольше остаётся в возбуждённом режиме: пульс в покое бывает выше на несколько ударов, а вариабельность пульса ниже. По этим показателям часы и оценивают восстановление как слабое. Обычно это проходит после одной-двух нормальных ночей.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- Barmer (страховая), Германия: [Herzfrequenzvariabilität](https://www.barmer.de/gesundheit-verstehen/sport/bewegung-und-fitness/herzfrequenzvariabilitaet-1296634) — подтверждает частично
Научные источники:
- Fullagar HHK et al. Sleep and athletic performance: the effects of sleep loss on exercise performance, and physiological and cognitive responses to exercise. Sports Medicine, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25315456/)
- Barnes MJ. Alcohol: impact on sports performance and recovery in male athletes. Sports Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24748461/)

## Бессонница неделями на фоне тренировок · вопрос о здоровье · нужна проверка специалистом

Стойкая бессонница при больших нагрузках бывает признаком перегрузки, когда восстановление не успевает за тренировками. Если это держится неделями, это вопрос к врачу: он поможет найти причину. Врачу пригодятся записи сна и тренировок за это время.

Проверено: 21.12.2026.

Справочники для населения:
- Barmer (страховая), Германия: [Was tun bei Überlastung im Sport?](https://www.barmer.de/presse/presseinformationen/newsletter-gesundheit-im-blick/was-tun-bei-ueberlastung-im-sport--1136686)
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/) — подтверждает частично
Научные источники:
- Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Medicine & Science in Sports & Exercise, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23247672/)

## За сколько часов до сна не пить кофе?

Кофеин выводится наполовину в среднем примерно за 4 часа, у разных людей от 2 до 8. В исследовании 400 мг кофеина даже за 6 часов до сна сокращали сон больше чем на час. NHS советует не пить кофе и чай минимум за 6 часов до сна, чувствительным людям может понадобиться больше.

Проверено: 21.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- AOK (страховая), Германия: [Koffein: So schnell und lang wirkt die psychoaktive Substanz](https://www.aok.de/pk/magazin/koerper-psyche/herz-und-kreislauf/koffein-so-schnell-und-lang-wirkt-die-psychoaktive-substanz/) — подтверждает частично
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
- EFSA, ЕС: [Caffeine (topic)](https://www.efsa.europa.eu/en/topics/topic/caffeine) — подтверждает частично
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)
- Drake C et al. Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. Journal of Clinical Sleep Medicine, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24235903/)

## Как алкоголь влияет на сон?

Алкоголь помогает быстрее заснуть, но во второй половине ночи сон становится прерывистым, а быстрого сна (фазы сновидений) меньше. Чем больше выпито и чем ближе ко сну, тем сильнее эффект. Поэтому утром после алкоголя часто нет чувства отдыха, даже если спать долго.

Проверено: 21.12.2026.

Что предложить отметить: «бокал вина» в Amurio Meal.

Справочники для населения:
- NIAAA (NIH), США: [Hangovers (fact sheet)](https://pubs.niaaa.nih.gov/publications/hangoversfactsheet/hangover_fact_sheet.pdf) — подтверждает частично
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
Научные источники:
- Ebrahim IO et al. Alcohol and sleep I: effects on normal sleep. Alcoholism: Clinical and Experimental Research, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23347102/)

## За сколько часов до сна ужинать и можно ли перекусить на ночь?

Обычно советуют не есть большую порцию прямо перед сном. Тем, у кого бывает изжога, NHS советует заканчивать есть за 3–4 часа до сна. Если перед сном голодно, лёгкий перекус сну обычно не мешает. В небольших исследованиях рацион с клетчаткой и меньшим количеством сахара и насыщенных жиров был связан с более глубоким сном.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Barmer (страховая), Германия: [Essen vor dem Schlafen](https://www.barmer.de/gesundheit-verstehen/leben/schlaf/essen-vor-dem-schlafen-1494222)
- NHS, Великобритания: [Heartburn and acid reflux](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/) — подтверждает частично
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
Научные источники:
- American Academy of Sleep Medicine. Healthy Sleep Habits. sleepeducation.org, 2020. [Ссылка](https://sleepeducation.org/healthy-sleep/healthy-sleep-habits/)
- St-Onge MP et al. Fiber and Saturated Fat Are Associated with Sleep Arousals and Slow Wave Sleep. Journal of Clinical Sleep Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26156950/)

## Почему после недосыпа хочется есть и сладкого?

После короткого сна гормон сытости лептин снижается, а гормон голода грелин растёт, поэтому голод сильнее, особенно к сладкому и калорийному. В исследованиях после урезанного сна люди съедали в среднем почти на 400 ккал в день больше, а тратили почти столько же.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- NHLBI (NIH), США: [Sleep Deprivation and Deficiency — How Sleep Affects Your Health](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects)
- NIH, США: [Weekend catch-up can't counter chronic sleep deprivation](https://www.nih.gov/news-events/nih-research-matters/weekend-catch-cant-counter-chronic-sleep-deprivation) — подтверждает частично
Научные источники:
- Spiegel K et al. Brief communication: Sleep curtailment in healthy young men is associated with decreased leptin levels, elevated ghrelin levels, and increased hunger and appetite. Annals of Internal Medicine, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15583226/)
- Al Khatib HK et al. The effects of partial sleep deprivation on energy balance: a systematic review and meta-analysis. European Journal of Clinical Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27804960/)

## Можно ли ложиться спать голодным?

Сам по себе лёгкий голод сну не вредит, но сильный голод может мешать заснуть и будить ночью. Ночные пробуждения от голода чаще бывают после очень лёгкого ужина или долгого перерыва в еде днём. Небольшой лёгкий перекус вечером в таких случаях часто помогает и сну обычно не мешает.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Barmer (страховая), Германия: [Essen vor dem Schlafen](https://www.barmer.de/gesundheit-verstehen/leben/schlaf/essen-vor-dem-schlafen-1494222)
Научные источники:
- American Academy of Sleep Medicine. Healthy Sleep Habits. sleepeducation.org, 2020. [Ссылка](https://sleepeducation.org/healthy-sleep/healthy-sleep-habits/)
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)

## Мешают ли сну углеводы и сладкое вечером?

Данные об углеводах вечером и сне смешанные и слабые. В части исследований углеводная еда за несколько часов до сна немного ускоряла засыпание, а в других рацион с большим количеством сахара был связан с более поверхностным сном. Справочники советуют в первую очередь не есть большую порцию прямо перед сном.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Barmer (страховая), Германия: [Essen vor dem Schlafen](https://www.barmer.de/gesundheit-verstehen/leben/schlaf/essen-vor-dem-schlafen-1494222) — подтверждает частично
Научные источники:
- St-Onge MP et al. Fiber and Saturated Fat Are Associated with Sleep Arousals and Slow Wave Sleep. Journal of Clinical Sleep Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26156950/)

## Есть ли кофеин в чае, коле и шоколаде?

Кофеин есть и в чае, и в коле, и в шоколаде. В чашке кофе 200 мл около 90 мг кофеина, а в большой кружке бывает 150–250 мг. Чашка чёрного чая — примерно 40–50 мг, банка колы 330 мл — 30–40 мг, 100 г тёмного шоколада — 50–80 мг. Вечером сну мешает сумма из всех источников.

Проверено: 21.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- EFSA, ЕС: [Caffeine (topic)](https://www.efsa.europa.eu/en/topics/topic/caffeine)
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much) — подтверждает частично
- NHS, Великобритания: [Water, drinks and your health](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
- DAK (страховая), Германия: [Der tägliche Koffein-Kick: Wie viel Kaffee ist gesund?](https://www.dak.de/dak/gesundheit/essen-trinken/trinken/kaffee-gesund_14348)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)
- EFSA NDA Panel. Scientific Opinion on Dietary reference values for water. EFSA Journal, 2010. [Ссылка](https://doi.org/10.2903/j.efsa.2010.1459)

## Сколько воды пить перед сном?

Чем больше выпито за час-два до сна, тем чаще приходится вставать ночью. Поэтому основную воду обычно стараются выпить днём, а вечером пить по жажде небольшими порциями. Точной безопасной цифры нет, она зависит от человека.

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- Department of Health / National Continence Helpline, Австралия: [Nocturia — going to the toilet at night](https://www.health.gov.au/sites/default/files/nocturia-going-to-the-toilet-at-night_0.pdf) — подтверждает частично
Научные источники:
- American Academy of Sleep Medicine. Healthy Sleep Habits. sleepeducation.org, 2020. [Ссылка](https://sleepeducation.org/healthy-sleep/healthy-sleep-habits/)

## Изжога ночью после ужина · вопрос о здоровье · нужна проверка специалистом

Изжогу ночью усиливают большой ужин незадолго до сна, жирная и острая еда, алкоголь и положение лёжа. NHS советует заканчивать есть за 3–4 часа до сна и приподнять изголовье. Если изжога повторяется часто, это вопрос к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Heartburn and acid reflux](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/) — подтверждает частично
- Barmer (страховая), Германия: [Essen vor dem Schlafen](https://www.barmer.de/gesundheit-verstehen/leben/schlaf/essen-vor-dem-schlafen-1494222) — подтверждает частично
Научные источники:
- Katz PO et al. ACG Clinical Guideline for the Diagnosis and Management of Gastroesophageal Reflux Disease. American Journal of Gastroenterology, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34807007/)

## Как недосып влияет на настроение?

После короткой ночи люди острее реагируют на неприятное, легче раздражаются, и настроение в среднем хуже. Мозг хуже гасит эмоции: зона, отвечающая за реакцию на угрозу, работает активнее. Регулярный недосып связан с более высоким риском подавленного настроения.

Проверено: 21.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Справочники для населения:
- AOK (страховая), Германия: [Schlafmangel und Psyche: Welche psychischen Symptome möglich sind](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlafmangel-und-psyche-welche-psychischen-symptome-moeglich-sind/) — подтверждает частично
- NHLBI (NIH), США: [Sleep Deprivation and Deficiency — How Sleep Affects Your Health](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects) — подтверждает частично
Научные источники:
- Ben Simon E et al. Overanxious and underslept. Nature Human Behaviour, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31685950/)
- Baglioni C et al. Insomnia as a predictor of depression: a meta-analytic evaluation of longitudinal epidemiological studies. Journal of Affective Disorders, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21300408/)

## Сколько часов сна нужно взрослому?

Взрослым рекомендуют регулярно спать 7 часов и больше. Национальный фонд сна США называет 7–9 часов для 18–64 лет и 7–8 часов после 65. Точная потребность у каждого своя.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://cdc.gov/sleep/about/)
- DAK (страховая), Германия: [Wie Schlaf die Muskeln wachsen lässt](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/wie-schlaf-die-muskeln-wachsen-laesst_19394)
Научные источники:
- Watson NF et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the AASM and SRS. Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)
- Hirshkowitz M et al. National Sleep Foundation's sleep time duration recommendations: methodology and results summary. Sleep Health, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29073412/)

## Почему после 8 часов сна просыпаешься разбитым?

Частые причины разбитого утра: сон прерывистый, даже если пробуждения не запоминаются; будильник поднял из глубокого сна; алкоголь или поздний кофеин; разное время отхода ко сну. Вялость в первые 15–30 минут после подъёма — нормальная сонная инерция, она проходит сама. Разбитость, которая держится весь день неделями, к инерции уже не относится, у неё бывают другие причины.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Why am I tired all the time?](https://www.nhs.uk/live-well/sleep-and-tiredness/why-am-i-tired-all-the-time/) — подтверждает частично
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/) — подтверждает частично
Научные источники:
- Hilditch CJ, McHill AW. Sleep inertia: current insights. Nature and Science of Sleep, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31692489/)
- Ebrahim IO et al. Alcohol and sleep I: effects on normal sleep. Alcoholism: Clinical and Experimental Research, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23347102/)
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)

## Как сон связан с тревожностью?

Связь двусторонняя. Ночь без сна в эксперименте повышала тревогу на следующий день примерно на 30 % даже у здоровых людей, а тревога, в свою очередь, мешает засыпать. Чем больше было глубокого сна за ночь, тем ниже была тревога наутро.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
- AOK (страховая), Германия: [Schlafmangel und Psyche: Welche psychischen Symptome möglich sind](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlafmangel-und-psyche-welche-psychischen-symptome-moeglich-sind/) — подтверждает частично
Научные источники:
- Ben Simon E et al. Overanxious and underslept. Nature Human Behaviour, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31685950/)
- Pires GN et al. Effects of acute sleep deprivation on state anxiety levels: a systematic review and meta-analysis. Sleep Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27810176/)

## Как недосып влияет на концентрацию?

Внимание и скорость реакции страдают одними из первых. Две недели сна по 6 часов ухудшали внимание примерно как одна ночь совсем без сна, при этом сами участники почти не замечали потери. Сутки без сна по скорости реакции сравнивают с 0,1 % алкоголя в крови (1 промилле), это выше лимита для водителей в большинстве стран.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC / NIOSH, США: [Long work hours training — impairment from sleep loss (archived)](https://archive.cdc.gov/www_cdc_gov/niosh/emres/longhourstraining/impaired.html) — подтверждает частично
- NHLBI (NIH), США: [Sleep Deprivation and Deficiency — How Sleep Affects Your Health](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects) — подтверждает частично
Научные источники:
- Van Dongen HPA et al. The cumulative cost of additional wakefulness: dose-response effects on neurobehavioral functions and sleep physiology from chronic sleep restriction and total sleep deprivation. Sleep, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/12683469/)
- Williamson AM, Feyer AM. Moderate sleep deprivation produces impairments in cognitive and motor performance equivalent to legally prescribed levels of alcohol intoxication. Occupational and Environmental Medicine, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10984335/)
- Killgore WDS. Effects of sleep deprivation on cognition. Progress in Brain Research, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21075236/)

## Можно ли отоспаться в выходные?

Отоспаться в выходные получается только частично. Сон в выходные уменьшает сонливость, но в эксперименте не отменил последствий недосыпа в будни для обмена веществ. Доспать в выходные 1–2 часа эксперты считают полезным при недосыпе, а более сильный сдвиг сбивает внутренние часы, как перелёт.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NIH, США: [Weekend catch-up can't counter chronic sleep deprivation](https://www.nih.gov/news-events/nih-research-matters/weekend-catch-cant-counter-chronic-sleep-deprivation)
Научные источники:
- Depner CM et al. Ad libitum Weekend Recovery Sleep Fails to Prevent Metabolic Dysregulation during a Repeating Pattern of Insufficient Sleep and Weekend Recovery Sleep. Current Biology, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30827911/)
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)

## Что важнее: длительность сна или режим?

Важно и то и другое. В большом наблюдательном исследовании ровный режим был связан с более долгой жизнью даже сильнее, чем длительность сна. Постоянное время отхода ко сну и подъёма поддерживает внутренние часы, поэтому засыпать и просыпаться обычно легче.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://cdc.gov/sleep/about/) — подтверждает частично
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
Научные источники:
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)
- Sletten TL et al. The importance of sleep regularity: a consensus statement of the National Sleep Foundation sleep timing and variability panel. Sleep Health, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37684151/)

## Почему после обеда клонит в сон?

После обеда у многих есть естественный спад бодрости по суточному ритму, он бывает и без еды. Большая, жирная или очень сладкая порция и недосып усиливают его. Короткий сон 10–20 минут, прогулка или свет часто помогают взбодриться.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- DAK (страховая), Германия: [Mittagstief: Was gegen die Müdigkeit nach dem Essen hilft](https://www.dak.de/dak/gesundheit/familie-leben/arbeiten/mittagstief_224176)
Научные источники:
- Lovato N, Lack L. The effects of napping on cognitive functioning. Progress in Brain Research, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21075238/)
- Mantantzis K et al. Sugar rush or sugar crash? A meta-analysis of carbohydrate effects on mood. Neuroscience & Biobehavioral Reviews, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30951762/)

## Влияет ли время подъёма и утренний свет на энергию?

Утренний свет, особенно дневной на улице, сдвигает внутренние часы раньше: вечером легче заснуть, а днём бодрее. Постоянное время подъёма помогает удерживать этот ритм. Яркий свет и экраны поздно вечером, наоборот, сдвигают сон позже.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NIEHS (NIH), США: [4 health effects of light and dark](https://www.niehs.nih.gov/news/factor/2023/11/feature/4-health-effects-of-light-and-dark) — подтверждает частично
- CDC / NIOSH, США: [Training for Nurses on Shift Work and Long Work Hours — Module 9 (sleep after evening shift)](https://cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod9/07.html) — подтверждает частично
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
Научные источники:
- Blume C, Garbazza C, Spitschan M. Effects of light on human circadian rhythms, sleep and mood. Somnologie, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31534436/)
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)

## Храп и остановки дыхания во сне · вопрос о здоровье · нужна проверка специалистом

Громкий храп с паузами в дыхании и сильная сонливость днём — частые признаки апноэ сна. Это вопрос к врачу: его можно проверить и лечить. Лишний вес и алкоголь вечером усиливают апноэ.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Obstructive sleep apnoea](https://www.nhs.uk/conditions/obstructive-sleep-apnoea)
Научные источники:
- Peppard PE et al. Longitudinal study of moderate weight change and sleep-disordered breathing. JAMA, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11122588/)

## Бессонница и подавленное настроение · вопрос о здоровье · нужна проверка специалистом

Сон и настроение связаны: при бессоннице подавленность бывает примерно вдвое чаще, а когда сон налаживался, тревоги и подавленности в исследованиях становилось меньше. Если плохой сон и настроение держатся неделями, с этим обычно идут к врачу. Если становится совсем тяжело, можно сразу позвонить в службу помощи.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/) — подтверждает частично
- AOK (страховая), Германия: [Schlafmangel und Psyche: Welche psychischen Symptome möglich sind](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlafmangel-und-psyche-welche-psychischen-symptome-moeglich-sind/) — подтверждает частично
Научные источники:
- Baglioni C et al. Insomnia as a predictor of depression: a meta-analytic evaluation of longitudinal epidemiological studies. Journal of Affective Disorders, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21300408/)

## Мешает ли недосып худеть?

Недосып, похоже, мешает худеть. В небольшом эксперименте при одинаковом дефиците калорий 5,5 часа в постели вместо 8,5 уменьшили потерю жира более чем вдвое, а мышечной массы уходило больше. Недосып ещё и усиливает голод. В наблюдениях люди, которые мало спят, чаще имеют лишний вес.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- NHLBI (NIH), США: [Sleep Deprivation and Deficiency — How Sleep Affects Your Health](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects) — подтверждает частично
- NIH, США: [Weekend catch-up can't counter chronic sleep deprivation](https://www.nih.gov/news-events/nih-research-matters/weekend-catch-cant-counter-chronic-sleep-deprivation) — подтверждает частично
Научные источники:
- Nedeltcheva AV et al. Insufficient sleep undermines dietary efforts to reduce adiposity. Annals of Internal Medicine, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20921542/)
- Spiegel K et al. Brief communication: Sleep curtailment in healthy young men is associated with decreased leptin levels, elevated ghrelin levels, and increased hunger and appetite. Annals of Internal Medicine, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15583226/)
- Cappuccio FP et al. Meta-analysis of short sleep duration and obesity in children and adults. Sleep, 2008. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/18517032/)

## Почему после плохой ночи вес больше?

Жир за одну ночь не прибавляется: разница в сотни граммов — это вода и содержимое кишечника. За короткую ночь с дыханием и потом уходит меньше воды, а поздняя, обильная или солёная еда накануне добавляет вес. Обычно цифра выравнивается за 1–3 дня.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Научные источники:
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)
- Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. The Lancet, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21872751/)

## Сколько калорий тратится во сне?

Во сне тело тратит примерно столько, сколько в покое, около 0,9–1 ккал на килограмм веса в час: для человека 70 кг это примерно 450–550 ккал за ночь. Утром вес меньше в основном из-за дыхания, пота и туалета, это вода, а не жир.

Проверено: 23.12.2026.

Справочники для населения:
- ФАО, международная: [Human energy requirements: Energy requirements of adults](https://www.fao.org/4/y5686e/y5686e07.htm)
Научные источники:
- Herrmann SD et al. 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities. Journal of Sport and Health Science, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38242596/)

## Когда правильно взвешиваться?

Самые сравнимые цифры даёт взвешивание утром, после туалета, до еды и питья, в одинаковой одежде. Вес в течение дня гуляет на 1–2 кг из-за воды и еды, поэтому обычно сравнивают средний вес за неделю, а не отдельные дни.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- NHS England, Великобритания: [How to record your weight](https://www.england.nhs.uk/long-read/how-to-record-your-weight/) — подтверждает частично
Научные источники:
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Может ли долгий сон мешать худеть?

О долгом сне и весе данные спорные. В наблюдениях и слишком короткий, и регулярно очень долгий сон, больше 9–10 часов, связаны с лишним весом и худшим здоровьем, но что тут причина, а что следствие, пока не ясно. В экспериментах вес чаще мешает сбрасывать именно недосып.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- AOK (страховая), Германия: [Auch zu viel Schlaf ist ungesund](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/auch-zu-viel-schlaf-ist-ungesund/) — подтверждает частично
Научные источники:
- Watson NF et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the AASM and SRS. Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)
- Cappuccio FP et al. Meta-analysis of short sleep duration and obesity in children and adults. Sleep, 2008. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/18517032/)

## Сон, вес и тренировки при ночных сменах

При сменах внутренние часы сбиваются, и в среднем аппетит и вес растут чаще. Помогает постоянство: один и тот же блок сна после смены в темноте и тишине, основные приёмы еды днём и перед сменой, а с полуночи до 6 утра — меньше еды. Тренировку удобнее ставить после сна, а не сразу после ночной смены.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC / NIOSH, США: [Training for Nurses on Shift Work and Long Work Hours — Module 9 (diet suggestions for night shift)](https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod9/08.html)
- CDC / NIOSH, США: [Training for Nurses on Shift Work and Long Work Hours — Module 9 (sleep after evening shift)](https://cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod9/07.html) — подтверждает частично
Научные источники:
- Blume C, Garbazza C, Spitschan M. Effects of light on human circadian rhythms, sleep and mood. Somnologie, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31534436/)
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)

## Вес растёт, плохой сон и усталость · вопрос о здоровье · нужна проверка специалистом

Набор веса вместе с плохим сном и постоянной усталостью без понятной причины — повод начать с терапевта: он решит, какие анализы и каких специалистов нужно. Врачу пригодятся записи веса, сна и самочувствия за последние недели.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Why am I tired all the time?](https://www.nhs.uk/live-well/sleep-and-tiredness/why-am-i-tired-all-the-time/)

## Что есть перед тренировкой?

За 3–4 часа до тренировки подходит обычный приём пищи с углеводами и белком, за 1–2 часа — перекус. Чем ближе к началу, тем меньше порция и меньше в ней жира и клетчатки: например, банан или йогурт. На тренировках короче часа еда заранее почти не влияет на результат, на долгих выносливых помогает.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Sporting performance and food](https://betterhealth.vic.gov.au/health/healthyliving/sporting-performance-and-food) — подтверждает частично
- DAK (страховая), Германия: [Training mit leerem Magen](https://www.dak.de/dak/gesundheit/bewegung-und-sport/sport-ernaehrung/training-mit-leerem-magen_17298) — подтверждает частично
Научные источники:
- Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement. Nutrition and Athletic Performance. Medicine & Science in Sports & Exercise, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26891166/)
- Aird TP, Davies RW, Carson BP. Effects of fasted vs fed-state exercise on performance and post-exercise metabolism: A systematic review and meta-analysis. Scandinavian Journal of Medicine & Science in Sports, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29315892/)
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)

## Что есть после тренировки, есть ли белковое окно?

Строгого окна в 30 минут для обычных тренировок нет: если за день набирается нужный белок, время приёма почти не влияет на рост мышц. Удобно поесть с белком и углеводами в пределах пары часов до или после тренировки. Начинать есть в первые 30 минут советуют, когда следующая тяжёлая нагрузка уже через несколько часов.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance (Health Professional)](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/)
- Better Health Channel (правительство штата Виктория), Австралия: [Sporting performance and food](https://betterhealth.vic.gov.au/health/healthyliving/sporting-performance-and-food) — подтверждает частично
Научные источники:
- Schoenfeld BJ, Aragon AA, Krieger JW. The effect of protein timing on muscle strength and hypertrophy: a meta-analysis. Journal of the International Society of Sports Nutrition, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24299050/)
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)
- Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement. Nutrition and Athletic Performance. Medicine & Science in Sports & Exercise, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26891166/)

## Сколько белка нужно для роста мышц?

Обычная норма для взрослых — около 0,8 г белка на килограмм веса в день, и немецкое общество питания DGE считает, что для любительских тренировок её обычно хватает. Для роста мышц при регулярных силовых спортивные организации называют 1,2–2,0 г на кг; выше примерно 1,6 г на кг прибавка мышц почти не растёт. При похудении верхняя часть диапазона помогает сохранить мышцы.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance (Health Professional)](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/) — подтверждает частично
- DGE, Германия: [FAQ Protein (DGE, 2021)](https://www.dge.de/fileadmin/dok/gesunde-ernaehrung/faq/DGE-FAQ-Protein-2021.pdf) — подтверждает частично
- Better Health Channel (правительство штата Виктория), Австралия: [Sporting performance and food](https://betterhealth.vic.gov.au/health/healthyliving/sporting-performance-and-food) — подтверждает частично
Научные источники:
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)
- Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. British Journal of Sports Medicine, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28698222/)
- EFSA NDA Panel. Scientific Opinion on Dietary Reference Values for protein. EFSA Journal, 2012;10(2):2557. [Ссылка](https://doi.org/10.2903/j.efsa.2012.2557)

## Можно ли тренироваться натощак?

Натощак тренироваться можно, если самочувствие нормальное. На тренировках короче часа разницы в результате почти нет, на долгих выносливых еда перед ними помогает. Больше жира натощак во время тренировки сгорает, но за сутки при равных калориях потеря жира одинаковая.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- DAK (страховая), Германия: [Training mit leerem Magen](https://www.dak.de/dak/gesundheit/bewegung-und-sport/sport-ernaehrung/training-mit-leerem-magen_17298)
Научные источники:
- Aird TP, Davies RW, Carson BP. Effects of fasted vs fed-state exercise on performance and post-exercise metabolism: A systematic review and meta-analysis. Scandinavian Journal of Medicine & Science in Sports, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29315892/)
- Schoenfeld BJ et al. Body composition changes associated with fasted versus non-fasted aerobic exercise. Journal of the International Society of Sports Nutrition, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25429252/)

## Как принимать креатин?

В исследованиях обычно используют 3–5 г креатина моногидрата в день, немецкие ведомства считают безопасной дозу 3 г. Время приёма неважно, важна регулярность. Загрузка 20 г в день на 5–7 дней только быстрее насыщает мышцы, через 3–4 недели результат тот же, и немецкие источники её не советуют. Вес в первые недели часто растёт на 1–2 кг из-за воды в мышцах; о влиянии на сон надёжных данных мало.

Проверено: 21.12.2026.

Что предложить отметить: «креатин 5 г» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance (Health Professional)](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/)
- Barmer (страховая), Германия: [Kreatin](https://www.barmer.de/gesundheit-verstehen/sport/bewegung-und-fitness/kreatin-1337282) — подтверждает частично
Научные источники:
- Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28615996/)

## Нужен ли протеин или хватит еды?

Протеин — это просто белок в удобной форме, отдельной пользы сверх обычной еды он не даёт. По данным DGE, при любительских тренировках обычно хватает около 0,8 г на кг в день, а для роста мышц при регулярных силовых называют 1,2–2,0 г на кг. Если столько набирается из еды, добавка не нужна; если не хватает — помогает добрать.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- DGE, Германия: [FAQ Protein (DGE, 2021)](https://www.dge.de/fileadmin/dok/gesunde-ernaehrung/faq/DGE-FAQ-Protein-2021.pdf)
- Better Health Channel (правительство штата Виктория), Австралия: [Sporting performance and food](https://betterhealth.vic.gov.au/health/healthyliving/sporting-performance-and-food)
Научные источники:
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)
- Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. British Journal of Sports Medicine, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28698222/)

## Можно ли набирать мышцы и худеть одновременно?

Худеть и набирать мышцы сразу можно, но лучше всего это получается у новичков, у людей с лишним жиром и после перерыва в тренировках: при силовых нагрузках, большом белке и небольшом дефиците. У опытных это идёт медленно. Вес на весах при этом может стоять, а замеры меняться. Когда жира становится меньше, а мышц больше, это называют рекомпозицией.

Проверено: 23.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Cleveland Clinic, США: [Body Recomposition](https://health.clevelandclinic.org/body-recomposition)
Научные источники:
- Barakat C et al. Body Recomposition: Can Trained Individuals Build Muscle and Lose Fat at the Same Time? Strength and Conditioning Journal, 2020. [Ссылка](https://doi.org/10.1519/SSC.0000000000000584)
- Longland et al., Am J Clin Nutr, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26817506/)
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)

## Сколько углеводов нужно для бега и выносливости?

Общие ориентиры на сутки: при тренировках около часа в день — 5–7 г углеводов на кг веса, при 1–3 часах в день — 6–10 г на кг. Во время нагрузки дольше часа помогают 30–60 г углеводов в час, при нагрузке дольше 2,5 часа — до 90 г в час. На тренировках короче 45–60 минут по ходу углеводы не нужны.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Sporting performance and food](https://betterhealth.vic.gov.au/health/healthyliving/sporting-performance-and-food)
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance (Health Professional)](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/) — подтверждает частично
Научные источники:
- Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement. Nutrition and Athletic Performance. Medicine & Science in Sports & Exercise, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26891166/)

## Помогает ли кофе перед тренировкой?

Кофеин немного улучшает выносливость и в меньшей степени силу. В исследованиях работают 3–6 мг на кг веса примерно за час до нагрузки, а дозы выше дают больше побочных эффектов без прибавки пользы. При этом EFSA считает безопасной разовую дозу до 200 мг (около 3 мг на кг), так что верх диапазона выше этого ориентира. Для сна важно, что кофеин действует ещё много часов.

Проверено: 21.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance (Health Professional)](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/)
Научные источники:
- Guest NS et al. International society of sports nutrition position stand: caffeine and exercise performance. Journal of the International Society of Sports Nutrition, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33388079/)

## Сколько белка усваивается за раз?

Усваивается почти весь белок, вопрос только в том, сколько идёт на мышцы сразу. Синтез мышечного белка сильнее всего запускает порция около 0,25–0,4 г на кг, обычно 20–40 г, а распределять белок удобно на 3–5 приёмов. Если приёмов меньше, порции получаются крупнее: такой белок тоже усваивается, просто медленнее.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance (Health Professional)](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-HealthProfessional/) — подтверждает частично
- Better Health Channel (правительство штата Виктория), Австралия: [Sporting performance and food](https://betterhealth.vic.gov.au/health/healthyliving/sporting-performance-and-food) — подтверждает частично
Научные источники:
- Schoenfeld BJ, Aragon AA. How much protein can the body use in a single meal for muscle-building? Implications for daily protein distribution. Journal of the International Society of Sports Nutrition, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29497353/)
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)

## Тошнота, головокружение, боль в груди на тренировке · острые признаки · нужна проверка специалистом

Если сейчас давит в груди, темнеет в глазах, сильно кружится голова или тошнит, остановись и сядь или ляг. Если не проходит за пару минут, болит в груди или трудно дышать — звони 112 (по стране).

Проверено: 21.12.2026.


## Как сахар влияет на энергию и настроение?

Исследования не нашли, что сладкое улучшает настроение. Наоборот, через 30–60 минут после быстрых углеводов люди в среднем чувствуют себя более уставшими и менее бодрыми. ВОЗ советует держать свободный сахар меньше 10 % калорий, это около 50 г при 2000 ккал, а лучше меньше 25 г.

Проверено: 21.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Справочники для населения:
- ВОЗ, международная: [WHO calls on countries to reduce sugars intake among adults and children](https://who.int/news/item/04-03-2015-who-calls-on-countries-to-reduce-sugars-intake-among-adults-and-children)
Научные источники:
- Mantantzis K et al. Sugar rush or sugar crash? A meta-analysis of carbohydrate effects on mood. Neuroscience & Biobehavioral Reviews, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30951762/)
- World Health Organization. Guideline: Sugars intake for adults and children. 2015. [Ссылка](https://www.who.int/publications/i/item/9789241549028)

## Может ли кофе усиливать тревожность?

Кофеин может вызывать нервозность, тревогу и сердцебиение — чаще при дозах выше 400 мг в день (около 4 чашек фильтр-кофе по 200 мл) или больше 200 мг за раз. Чувствительность у людей очень разная, у некоторых это бывает и от меньших доз. Резкий отказ от привычного кофе тоже может дать головную боль и вялость: обычно они начинаются через 12–24 часа и длятся от 2 до 9 дней.

Проверено: 21.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much) — подтверждает частично
- MedlinePlus (NIH/NLM), США: [Caffeine](https://medlineplus.gov/caffeine.html)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)
- Juliano LM, Griffiths RR. A critical review of caffeine withdrawal: empirical validation of symptoms and signs, incidence, severity, and associated features. Psychopharmacology, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15448977/)

## Сколько кофе в день можно?

Европейское агентство EFSA считает безопасными для здоровых взрослых до 400 мг кофеина в день и до 200 мг за раз. Это примерно 4 чашки фильтр-кофе по 200 мл (около 90 мг в чашке) или 2–3 большие кружки, но крепость сильно различается. Для беременных ориентир — до 200 мг в день.

Проверено: 21.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- EFSA, ЕС: [Caffeine (topic)](https://www.efsa.europa.eu/en/topics/topic/caffeine)
- DAK (страховая), Германия: [Der tägliche Koffein-Kick: Wie viel Kaffee ist gesund?](https://www.dak.de/dak/gesundheit/essen-trinken/trinken/kaffee-gesund_14348)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)

## Почему от голода портится настроение?

Голод заметно связан с раздражительностью, злостью и худшей концентрацией, это подтверждают и повседневные замеры. Еда с белком и клетчаткой даёт сытость дольше, чем быстрые углеводы, поэтому голод и связанная с ним раздражительность приходят позже.

Проверено: 21.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Справочники для населения:
- Bupa UK (страховая), Великобритания: [What makes a meal more satisfying?](https://www.bupa.co.uk/newsroom/ourviews/satisfying-meal) — подтверждает частично
Научные источники:
- Swami V et al. Hangry in the field: An experience sampling study on the impact of hunger on anger, irritability, and affect. PLoS One, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35793289/)
- Leidy HJ et al. The role of protein in weight loss and maintenance. American Journal of Clinical Nutrition, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25926512/)

## Может ли нехватка воды вызывать усталость и головную боль?

Потеря воды уже на 1–2 % веса тела связана с усталостью, головной болью и худшим настроением. После тренировки, особенно в жару, голова может болеть в том числе из-за потери жидкости. Если причина в этом, обычно становится легче после воды и отдыха.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Dehydration](https://www.nhs.uk/conditions/dehydration)
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
Научные источники:
- Masento NA et al. Effects of hydration status on cognitive performance and mood. British Journal of Nutrition, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24480458/)
- Armstrong LE et al. Mild dehydration affects mood in healthy young women. Journal of Nutrition, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22190027/)
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)

## Почему после алкоголя тревожно и плохое настроение?

Похмелье сильнее всего, когда алкоголь в крови падает к нулю, и может длиться сутки и дольше. Тревожность, раздражительность и подавленность — частая его часть, вместе с плохим сном. Ускорить его надёжно нечем: помогают время, сон, вода и еда.

Проверено: 21.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Справочники для населения:
- NIAAA (NIH), США: [Hangovers (fact sheet)](https://pubs.niaaa.nih.gov/publications/hangoversfactsheet/hangover_fact_sheet.pdf)
Научные источники:
- National Institute on Alcohol Abuse and Alcoholism (NIH). Hangovers. niaaa.nih.gov. [Ссылка](https://niaaa.nih.gov/alcohols-effects-health/alcohol-topics/health-topics-hangovers)
- Ebrahim IO et al. Alcohol and sleep I: effects on normal sleep. Alcoholism: Clinical and Experimental Research, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23347102/)

## Нужно ли завтракать?

О завтраке исследования спорят. В наблюдениях люди, которые завтракают, реже имеют лишний вес, поэтому многие государственные справочники советуют завтрак не пропускать. В экспериментах же завтрак на вес почти не влиял. Если без завтрака голод и рассеянность к обеду мешают, завтрак с белком помогает.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Breakfast](https://www.betterhealth.vic.gov.au/health/healthyliving/breakfast) — подтверждает частично
Научные источники:
- Sievert K et al. Effect of breakfast on weight and energy intake: systematic review and meta-analysis of randomised controlled trials. BMJ, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30700403/)
- Leidy HJ et al. The role of protein in weight loss and maintenance. American Journal of Clinical Nutrition, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25926512/)

## Почему вечером тянет на сладкое?

На сладкое вечером чаще тянет, когда днём было мало еды и белка, от недосыпа, усталости и стресса, а ещё по привычке. Когда днём было мало белка и клетчатки, вечерний голод сильнее. Тяга обычно слабеет, если днём есть регулярно и спать достаточно.

Проверено: 24.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- DAK (страховая), Германия: [8 Tipps gegen Heißhunger](https://www.dak.de/dak/gesundheit/essen-trinken/ernaehrungstipps/8-tipps-gegen-heisshunger_138388)
Научные источники:
- Spiegel K et al. Brief communication: Sleep curtailment in healthy young men is associated with decreased leptin levels, elevated ghrelin levels, and increased hunger and appetite. Annals of Internal Medicine, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15583226/)
- Leidy HJ et al. The role of protein in weight loss and maintenance. American Journal of Clinical Nutrition, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25926512/)
- Adam TC, Epel ES. Stress, eating and the reward system. Physiology & Behavior, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17543357/)

## Какая еда даёт сытость и ровную энергию?

Дольше всего сытость держат белок и клетчатка: мясо, рыба, яйца, творог, бобовые, овощи, цельные крупы. Вода и объём пищи тоже насыщают. Сладкое и сладкие напитки сытости почти не дают и дают спад бодрости через час.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Bupa UK (страховая), Великобритания: [What makes a meal more satisfying?](https://www.bupa.co.uk/newsroom/ourviews/satisfying-meal)
Научные источники:
- Leidy HJ et al. The role of protein in weight loss and maintenance. American Journal of Clinical Nutrition, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25926512/)
- Mantantzis K et al. Sugar rush or sugar crash? A meta-analysis of carbohydrate effects on mood. Neuroscience & Biobehavioral Reviews, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30951762/)
- EFSA NDA Panel. Scientific Opinion on Dietary Reference Values for carbohydrates and dietary fibre. EFSA Journal, 2010. [Ссылка](https://doi.org/10.2903/j.efsa.2010.1462)

## Слабость, дрожь или головокружение после еды · вопрос о здоровье · нужна проверка специалистом

Слабость, дрожь или головокружение после еды бывают при резких колебаниях сахара в крови и при других причинах. Если это повторяется, обычно начинают с терапевта: он решит, что проверить. Если сейчас сильная слабость или почти теряешь сознание, лучше сразу вызвать помощь.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Low blood sugar (hypoglycaemia)](https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/) — подтверждает частично

## Как тренировки влияют на настроение и тревожность?

Регулярная активность в исследованиях умеренно уменьшает подавленность, тревогу и стресс; лучше всего это показано для лёгких и умеренных симптомов. Работают и кардио, и силовые, и даже быстрая ходьба. После одной тренировки настроение тоже часто лучше, но этот эффект короткий.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- ВОЗ, международная: [Physical activity (fact sheet)](https://www.who.int/news-room/fact-sheets/detail/physical-activity)
- NHS, Великобритания: [Exercise for depression](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/exercise-for-depression) — подтверждает частично
Научные источники:
- Singh B et al. Effectiveness of physical activity interventions for improving depression, anxiety and distress: an overview of systematic reviews. British Journal of Sports Medicine, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36796860/)
- Pearce M et al. Association Between Physical Activity and Risk of Depression: A Systematic Review and Meta-analysis. JAMA Psychiatry, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35416941/)
- Basso JC, Suzuki WA. The Effects of Acute Exercise on Mood, Cognition, Neurophysiology, and Neurochemical Pathways: A Review. Brain Plasticity, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29765853/)

## Можно ли тренироваться при простуде?

Часто используют правило «выше шеи»: при насморке и лёгкой боли в горле без температуры допустима лёгкая нагрузка. При температуре, ломоте в мышцах, кашле с мокротой, боли в груди или расстройстве желудка тренировки откладывают. Это экспертное правило, а не строгий закон: если нагрузка даётся тяжелее привычного, её обычно снижают.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- TK (страховая), Германия: [Sport bei Erkältung: ja oder nein?](https://www.tk.de/techniker/krankheit-und-behandlungen/erkrankungen/behandlungen-und-medizin/infektionen/sport-bei-erkaeltung-ja-oder-nein-2194154)
- HCF (страховая), Австралия: [Exercising when sick](https://www.hcf.com.au/health-agenda/body-mind/physical-health/exercising-when-sick)
Научные источники:
- Schwellnus M et al. How much is too much? (Part 2) International Olympic Committee consensus statement on load in sport and risk of illness. British Journal of Sports Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27535991/)
- Weidner TG et al. Effect of a rhinovirus-caused upper respiratory illness on pulmonary function test and exercise responses. Medicine & Science in Sports & Exercise, 1997. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/9140895/)

## Идти ли на тренировку, если нет сил и мотивации?

Короткая лёгкая тренировка часто улучшает настроение и бодрость уже по ходу, а регулярные занятия снижают общую усталость. Но если сил нет несколько дней подряд вместе с падением результатов и плохим сном, это может быть признаком перегрузки, и тогда обычно помогает отдых.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
- Barmer (страховая), Германия: [Was tun bei Überlastung im Sport?](https://www.barmer.de/presse/presseinformationen/newsletter-gesundheit-im-blick/was-tun-bei-ueberlastung-im-sport--1136686)
Научные источники:
- Puetz TW, O'Connor PJ, Dishman RK. Effects of chronic exercise on feelings of energy and fatigue: a quantitative synthesis. Psychological Bulletin, 2006. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17073524/)
- Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Medicine & Science in Sports & Exercise, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23247672/)

## Как распознать перетренированность?

Главный признак перетренированности — результаты падают, хотя нагрузка прежняя или больше, и не возвращаются после обычного отдыха. С ним часто идут стойкая усталость, плохой сон, раздражительность и потеря интереса. Обычная усталость проходит за дни, перегрузка — за недели, а настоящая перетренированность — за месяцы. Стресс, недосып и недоедание тоже ухудшают восстановление.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- HealthLink BC (провинция Британская Колумбия), Канада: [Overtraining](https://www.healthlinkbc.ca/healthwise/overtraining)
- DAK-Gesundheit, Германия: [Übertraining verstehen: Wie du deinen Körper gesund hältst](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/uebertraining_92116)
Научные источники:
- Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Medicine & Science in Sports & Exercise, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23247672/)

## Можно ли тренироваться, если мышцы ещё болят?

Мышечная боль после непривычной нагрузки появляется через день-два и обычно проходит за 3–5 дней, реже держится до недели. Одни справочники советуют подождать, пока боль утихнет, другие допускают лёгкую работу, она часто облегчает ощущения; тяжёлую нагрузку на больные мышцы обычно не ставят. Растяжка по обзору Cochrane боль почти не уменьшает. Резкая боль прямо во время движения, отёк или боль дольше недели — это уже не похоже на обычную мышечную боль после нагрузки.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- DAK-Gesundheit, Германия: [Muskelkater: Wie er entsteht und was man dagegen tun kann](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/tipps-gegen-muskelkater_14034)
- NHS inform (NHS Scotland), Великобритания: [Pain and injuries after exercise](https://nhsinform.scot/illnesses-and-conditions/muscle-bone-and-joints/pain-and-injuries-after-exercise) — подтверждает частично
Научные источники:
- Cheung K, Hume P, Maxwell L. Delayed onset muscle soreness: treatment strategies and performance factors. Sports Medicine, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/12617692/)
- Herbert RD, de Noronha M, Kamper SJ. Stretching to prevent or reduce muscle soreness after exercise. Cochrane Database of Systematic Reviews, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21735398/)

## Как возвращаться к тренировкам после болезни? · вопрос о здоровье · нужна проверка специалистом

К тренировкам обычно возвращаются, когда прошли температура и основные симптомы, и делают это постепенно: первые занятия заметно легче и короче привычных, дальше нагрузку прибавляют по самочувствию. После тяжёлой болезни, ковида или если были боль в груди, одышка или сильное сердцебиение, возврат сначала обсуждают с врачом.

Проверено: 21.12.2026.

Справочники для населения:
- Healthdirect Australia, Австралия: [When to safely return to exercise after having COVID-19](https://about.healthdirect.gov.au/news/when-to-safely-return-to-exercise-after-having-covid-19)
- DAK-Gesundheit, Германия: [Topfit nach der Trainingspause](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/topfit-nach-der-trainingspause-_14226) — подтверждает частично
Научные источники:
- Schwellnus M et al. How much is too much? (Part 2) International Olympic Committee consensus statement on load in sport and risk of illness. British Journal of Sports Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27535991/)

## Даёт ли утренняя тренировка энергию на день?

После тренировки внимание обычно лучше до двух часов, а настроение иногда до суток, пишут авторы обзора исследований. Сразу после пробуждения температура тела ниже, а сила в среднем чуть меньше, чем ближе к вечеру, поэтому утром обычно помогает разминка подольше. При регулярных утренних тренировках тело привыкает, и разница сглаживается.

Проверено: 26.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- CDC, США: [Benefits of Physical Activity](https://www.cdc.gov/physical-activity-basics/benefits/) — подтверждает частично
Научные источники:
- Basso JC, Suzuki WA. The Effects of Acute Exercise on Mood, Cognition, Neurophysiology, and Neurochemical Pathways: A Review. Brain Plasticity, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29765853/)
- Grgic J et al. The effects of time of day-specific resistance training on adaptations in skeletal muscle hypertrophy and muscle strength: A systematic review and meta-analysis. Chronobiology International, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30704301/)
- Souissi N et al. Diurnal variation in Wingate test performances: influence of active warm-up. Chronobiology International, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20524806/)

## Сколько нужно двигаться в день?

ВОЗ советует взрослым 150–300 минут умеренной или 75–150 минут интенсивной активности в неделю и силовые упражнения не реже 2 дней в неделю. Любое движение лучше, чем ничего. По шагам в наблюдениях польза для долгой жизни растёт примерно до 8–10 тысяч в день у людей младше 60 лет и до 6–8 тысяч у старших.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- ВОЗ (региональное бюро EMRO), международная: [Recommended levels of physical activity for health](https://www.emro.who.int/health-education/physical-activity/recommended-levels-of-physical-activity-for-health.html)
- NIH, США: [Higher daily step count linked with lower all-cause mortality](https://www.nih.gov/news-events/news-releases/higher-daily-step-count-linked-lower-all-cause-mortality) — подтверждает частично
Научные источники:
- World Health Organization. WHO guidelines on physical activity and sedentary behaviour. 2020. [Ссылка](https://www.who.int/publications/i/item/9789240015128)
- Paluch AE et al. Daily steps and all-cause mortality: a meta-analysis of 15 international cohorts. Lancet Public Health, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35247352/)

## Какой дефицит калорий нужен и как быстро худеть?

Национальные справочники (NHS, CDC) называют постепенный темп около 0,5–1 кг в неделю; NHS предлагает для этого есть примерно на 600 ккал в день меньше. Такой дефицит даёт ближе к 0,5 кг в неделю, а со временем меньше, потому что меньший вес тратит меньше энергии. При более быстром темпе вместе с жиром обычно уходит больше мышц.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- CDC, США: [Steps for Losing Weight](https://www.cdc.gov/healthy-weight-growth/losing-weight)
- NHS, Великобритания: [Calorie counting (Better Health)](https://www.nhs.uk/better-health/lose-weight/calorie-counting/)
Научные источники:
- NHS. Healthy weight: losing weight (NHS Better Health). nhs.uk, 2023. [Ссылка](https://www.nhs.uk/better-health/lose-weight/)
- Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. The Lancet, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21872751/)

## Почему вес стоит, хотя дефицит и тренировки?

Частые причины, почему вес стоит: вода задерживается и маскирует потерю жира неделю-две; с меньшим весом тело тратит меньше энергии, и прежний дефицит сокращается; съеденное и сожжённое оценивается неточно. В начале тренировок мышцы удерживают больше воды. Обычно смотрят на средний вес за 2–3 недели и на замеры.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- Diabetes Victoria (некоммерческая организация), Австралия: [Why weight loss plateaus happen and what to do about it](https://www.diabetesvic.org.au/member-articles/why-weight-loss-plateaus-happen-and-what-to-do-about-it/)
Научные источники:
- Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. The Lancet, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21872751/)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Почему вес скачет на 1–2 кг за день?

Вес за день меняют вода, соль, содержимое кишечника и запасы углеводов: каждый грамм гликогена удерживает 3–4 г воды. После солёного, углеводов или алкоголя вес растёт, а жир за день не меняется. Поэтому сравнивают средний вес за неделю.

Проверено: 23.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- NHS Grampian, Великобритания: [Weight fluctuation](https://nhsgrampian.org/service-hub/eating-disorder-mcn/patients--carers/anorexia---further-information/weight-fluctuation) — подтверждает частично
- Cleveland Clinic, США: [7 Possible Reasons Why Your Weight Fluctuates](https://health.clevelandclinic.org/weight-fluctuations)
Научные источники:
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Как худеть, не теряя мышцы?

Без силовых нагрузок примерно четверть потерянного веса приходится не на жир, а на мышцы и другую безжировую массу. Силовые тренировки, белок около 1,4–2 г на кг веса в день и умеренный, а не резкий дефицит заметно уменьшают эту потерю. По интервальному голоданию данные неоднозначны: в одном исследовании без контроля белка и тренировок мышц ушло больше, а в небольших работах с достаточным белком и силовыми мышцы сохранялись.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- DAK-Gesundheit, Германия: [Intervallfasten: Wie es geht und welche Vorteile es bringt](https://www.dak.de/dak/gesundheit/essen-trinken/intervallfasten_17472) — подтверждает частично
- Healthdirect Australia, Австралия: [Weight loss and dieting](https://www.healthdirect.gov.au/weight-loss-and-dieting) — подтверждает частично
Научные источники:
- Cava E, Yeat NC, Mittendorfer B. Preserving Healthy Muscle during Weight Loss. Advances in Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28507015/)
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)
- Lowe DA et al. Effects of Time-Restricted Eating on Weight Loss and Other Metabolic Parameters in Women and Men With Overweight and Obesity: The TREAT Randomized Clinical Trial. JAMA Internal Medicine, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32986097/)

## Что важнее для похудения: питание или тренировки?

Для снижения веса главное — устойчивый дефицит калорий, и проще всего его дают изменения в еде. Тренировки сами по себе снижают вес скромно, но сохраняют мышцы, помогают удержать результат и улучшают здоровье. Лучше всего работает сочетание.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- NIDDK (NIH), США: [Eating & Physical Activity to Lose or Maintain Weight](https://niddk.nih.gov/health-information/weight-management/adult-overweight-obesity/eating-physical-activity)
- Barmer, Германия: [Abnehmen und Sport](https://www.barmer.de/gesundheit-verstehen/sport/bewegung-und-fitness/abnehmen-und-sport-1071674)
Научные источники:
- Donnelly JE et al. American College of Sports Medicine Position Stand. Appropriate physical activity intervention strategies for weight loss and prevention of weight regain for adults. Medicine & Science in Sports & Exercise, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19127177/)
- Gardner CD et al. Effect of Low-Fat vs Low-Carbohydrate Diet on 12-Month Weight Loss in Overweight Adults and the Association With Genotype Pattern or Insulin Secretion: The DIETFITS Randomized Clinical Trial. JAMA, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29466592/)

## Что лучше для сжигания жира: кардио или силовые?

Интервальное и обычное ровное кардио в исследованиях снижают жир примерно одинаково, интервальное просто занимает меньше времени. Кардио тратит больше калорий за тренировку, а силовые лучше сохраняют мышцы. Жир при этом уходит по всему телу, а не только там, где работают мышцы.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- Barmer, Германия: [Abnehmen und Sport](https://www.barmer.de/gesundheit-verstehen/sport/bewegung-und-fitness/abnehmen-und-sport-1071674)
- Barmer, Германия: [Hantelbank oder Laufband?](https://www.barmer.de/presse/presseinformationen/newsletter-gesundheit-im-blick/hantelbank-oder-laufband-1070074) — подтверждает частично
Научные источники:
- Wewege M et al. The effects of high-intensity interval training vs. moderate-intensity continuous training on body composition in overweight and obese adults: a systematic review and meta-analysis. Obesity Reviews, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28401638/)
- Schumann M et al. Compatibility of Concurrent Aerobic and Strength Training for Skeletal Muscle Size and Function: An Updated Systematic Review and Meta-Analysis. Sports Medicine, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34757594/)
- Vispute SS et al. The effect of abdominal exercise on abdominal fat. Journal of Strength and Conditioning Research, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21804427/)

## Почему вес вырос после начала тренировок?

После непривычной или тяжёлой тренировки мышцы удерживают воду для восстановления и запасают больше гликогена, поэтому вес на весах может вырасти примерно на 0,5–1,5 кг. Это не жир, и обычно прибавка уходит за несколько недель.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- Cleveland Clinic (некоммерческая клиника), США: [Just started exercising and gaining weight? Here's why](https://health.clevelandclinic.org/just-started-exercising-gaining-weight)
Научные источники:
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)
- Cheung K, Hume P, Maxwell L. Delayed onset muscle soreness: treatment strategies and performance factors. Sports Medicine, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/12617692/)

## Нужно ли съедать сожжённые на тренировке калории?

Часы и тренажёры считают расход неточно: ошибка часто составляет десятки процентов, причём в любую сторону. Если цель — похудеть, обычно съедают только часть сожжённого или не учитывают его вовсе. Если цель — держать вес или результат в спорте, а также при долгих и тяжёлых тренировках сожжённое восполняют.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Barmer, Германия: [Fitnesstracker](https://www.barmer.de/gesundheit-verstehen/sport/bewegung-und-fitness/fitnesstracker-1485576) — подтверждает частично
Научные источники:
- Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. The Lancet, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21872751/)
- Herrmann SD et al. 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities. Journal of Sport and Health Science, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38242596/)

## На что смотреть: весы, замеры или процент жира?

Весы показывают и воду, и мышцы, поэтому обычно смотрят на всё вместе: средний вес за неделю и замеры талии раз в 2–4 недели. Процент жира по домашним весам неточен и зависит от воды в теле, поэтому смотреть можно только на долгую тенденцию при измерении в одних и тех же условиях. Талия ещё и отражает риск для здоровья.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- Министерство здравоохранения Австралии (health.gov.au), Австралия: [Body mass index (BMI) and waist measurement](https://www.health.gov.au/topics/overweight-and-obesity/bmi-and-waist) — подтверждает частично
Научные источники:
- World Health Organization. Obesity and overweight. Fact sheet, updated 7 October 2026. [Ссылка](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## На диете пропали месячные или выпадают волосы · вопрос о здоровье · нужна проверка специалистом

Пропавшие месячные, заметное выпадение волос или потеря веса без понятной причины могут говорить о том, что телу не хватает энергии или питательных веществ, но бывают и другие причины, в том числе беременность. Это вопрос к врачу. NHS советует обратиться, если месячные пропали три раза подряд, а если вместе с этим меняется вес или появилась усталость, то уже после первого пропуска. При необъяснимой потере веса тоже не ждут.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Missed or late periods](https://www.nhs.uk/symptoms/missed-or-late-periods/)
- NHS, Великобритания: [Unintentional weight loss](https://www.nhs.uk/conditions/unexpected-weight-loss)

## Сколько воды пить в день?

EFSA называет для взрослых около 2 л воды в день для женщин и 2,5 л для мужчин, считая воду из еды; питьё из этого — примерно 1,5–2 л. При тренировках и в жару нужно больше, на сколько — зависит от пота. Простой ориентир — пить по жажде и смотреть на цвет мочи.

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- EFSA, ЕС: [EFSA sets European dietary reference values for nutrient intakes](https://www.efsa.europa.eu/en/press/news/nda100326)
- NHS, Великобритания: [Water, drinks and your health](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on Dietary reference values for water. EFSA Journal, 2010. [Ссылка](https://doi.org/10.2903/j.efsa.2010.1459)
- NHS (Eat well). Water, drinks and hydration. nhs.uk. [Ссылка](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)

## Сколько пить на тренировке и сколько воды уходит с потом?

До тренировки обычно советуют около 0,5 л воды за 2–4 часа. Во время долгой нагрузки — регулярно небольшими глотками, обычно 0,4–0,8 л в час: в жару и на долгой нагрузке жажда бывает ненадёжным ориентиром. После — около 1,25–1,5 л на каждый потерянный килограмм веса. Светло-жёлтая моча — признак, что воды хватает. С потом за час уходит в среднем 0,8–1,5 л: столько намерили у 1303 спортсменов в разных видах спорта.

Проверено: 23.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Exercise – the low down on water and drinks](https://www.betterhealth.vic.gov.au/health/healthyliving/exercise-the-low-down-on-water-and-drinks) — подтверждает частично
- ACSM (Американский колледж спортивной медицины), брошюра для населения, США: [ACSM Information on Selecting and Effectively Using Hydration for Fitness](https://kennesaw.edu/employee-wellness/docs/acsm-hydration-for-fitness.pdf) — подтверждает частично
Научные источники:
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)
- Barnes et al., J Sports Sci, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31230518/)
- Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement. Nutrition and Athletic Performance. Medicine & Science in Sports & Exercise, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26891166/)

## Как понять обезвоживание и как оно влияет на тренировку?

Признаки обезвоживания: жажда, тёмная моча с резким запахом, редкие походы в туалет, сухость во рту, усталость, головокружение. Потеря воды больше 2 % веса тела ухудшает выносливость и внимание, особенно в жару; на силу и короткие усилия влияет слабее.

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Exercise – the low down on water and drinks](https://www.betterhealth.vic.gov.au/health/healthyliving/exercise-the-low-down-on-water-and-drinks)
- NHS, Великобритания: [Dehydration](https://www.nhs.uk/conditions/dehydration) — подтверждает частично
Научные источники:
- NHS. Dehydration. nhs.uk. [Ссылка](https://www.nhs.uk/conditions/dehydration/)
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)

## Нужны ли электролиты на тренировке?

На обычной тренировке до часа хватает воды. Спортивный напиток или соли могут помочь на нагрузке дольше часа, особенно в жару и при сильном поте, хотя часть справочников и тогда считает, что хватает воды и перекуса. Еда после тренировки восполняет соли.

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Exercise – the low down on water and drinks](https://www.betterhealth.vic.gov.au/health/healthyliving/exercise-the-low-down-on-water-and-drinks)
- Health Education NZ (Министерство здравоохранения Новой Зеландии), Новая Зеландия: [Behind the hype: Sports drinks](https://healthed.govt.nz/products/behind-the-hype-sports-drinks-npa047) — подтверждает частично
Научные источники:
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)
- Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement. Nutrition and Athletic Performance. Medicine & Science in Sports & Exercise, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26891166/)

## Как тренироваться и пить в жару?

В жару пот сильнее, а выносливость ниже, поэтому нагрузку обычно снижают, выбирают прохладное время дня и пьют чаще, с солями на долгих тренировках. Головокружение, тошнота или сильная слабость — повод остановиться, уйти в тень и охладиться. Если началась рвота, помощь нужна сразу. Если человек путается, очень горячий, упал в обморок или за полчаса в прохладе не стало лучше, звонят 112.

Проверено: 26.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- NHS, Великобритания: [Heat exhaustion and heatstroke](https://www.nhs.uk/conditions/heat-exhaustion-heatstroke/)
- CDC, США: [Heat-related illness](https://www.cdc.gov/natural-disasters/media/pdfs/2026/09/Heat_Related_Illness-NEWLOGO.pdf)
Научные источники:
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)
- Armstrong LE et al. American College of Sports Medicine position stand. Exertional heat illness during training and competition. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17473783/)

## Связаны ли судороги с нехваткой воды и солей?

Частые причины судорог на тренировке — усталость мышцы и непривычная нагрузка; обезвоживание и потеря солей при долгом сильном поте тоже могут участвовать. Часто помогает лёгкая растяжка сведённой мышцы.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Leg cramps – causes](https://www.nhs.uk/conditions/leg-cramps/causes/) — подтверждает частично
Научные источники:
- Schwellnus MP. Cause of exercise associated muscle cramps (EAMC)--altered neuromuscular control, dehydration or electrolyte depletion? British Journal of Sports Medicine, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/18981039/)
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)

## Можно ли выпить слишком много воды?

Очень большие объёмы воды, особенно на долгой нагрузке вроде марафона, могут опасно снизить натрий в крови. Поэтому в спорте советуют пить по жажде и не больше, чем теряется с потом, а не «как можно больше».

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Exercise – the low down on water and drinks](https://www.betterhealth.vic.gov.au/health/healthyliving/exercise-the-low-down-on-water-and-drinks) — подтверждает частично
Научные источники:
- Hew-Butler T et al. Statement of the Third International Exercise-Associated Hyponatremia Consensus Development Conference, Carlsbad, California, 2015. Clinical Journal of Sport Medicine, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26102445/)

## Когда лучше тренироваться: утром или вечером?

Большой разницы для результата за месяцы нет: мышцы и сила растут одинаково, тело привыкает к тому времени, в которое тренируется. Ближе к вечеру сила и гибкость обычно чуть выше. Совам вечером обычно легче, а важнее всего то время, которое получается держать регулярно.

Проверено: 21.12.2026.

Справочники для населения:
- Apotheken Umschau (аптечный журнал), Германия: [Sport am Morgen oder Abend? Welche Trainingszeit am gesündesten ist](https://www.apotheken-umschau.de/gesund-bleiben/sport-und-bewegung/sport-am-morgen-oder-abendtraining-was-ist-gesuender-1512047.html)
- American Heart Association, США: [When is the best time of day to work out?](https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/when-is-the-best-time-of-day-to-work-out) — подтверждает частично
Научные источники:
- Grgic J et al. The effects of time of day-specific resistance training on adaptations in skeletal muscle hypertrophy and muscle strength: A systematic review and meta-analysis. Chronobiology International, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30704301/)
- Stutz J et al. Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis. Sports Medicine, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30374942/)

## Как экраны перед сном влияют на сон?

Яркий свет экрана вечером сдвигает внутренние часы позже: засыпание становится немного дольше, а утром бодрость ниже. Мешает и само содержание — переписка, новости, игры будоражат. Польза режима ночного света не доказана; надёжнее убавить яркость и отложить экран за некоторое время до сна.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
Научные источники:
- Chang AM et al. Evening use of light-emitting eReaders negatively affects sleep, circadian timing, and next-morning alertness. PNAS, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25535358/)
- Blume C, Garbazza C, Spitschan M. Effects of light on human circadian rhythms, sleep and mood. Somnologie, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31534436/)

## Как спать и тренироваться после перелёта?

Внутренние часы перестраиваются примерно на час в сутки, при перелёте на запад чуть быстрее. Помогают дневной свет утром на новом месте при перелёте на восток и вечером при перелёте на запад, сон по местному времени и лёгкие тренировки первые дни.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC (Yellow Book), США: [Jet Lag Disorder](https://cdc.gov/yellow-book/hcp/travel-air-sea/jet-lag-disorder.html)
Научные источники:
- Blume C, Garbazza C, Spitschan M. Effects of light on human circadian rhythms, sleep and mood. Somnologie, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31534436/)

## Помогает ли магний для сна?

Данные о магнии для сна слабые: в небольших исследованиях он немного улучшал сон в основном у пожилых людей и у тех, кому его не хватало. Убедительных доказательств для всех нет. Обычно его советуют получать с едой: орехи, крупы, бобовые, зелень.

Проверено: 21.12.2026.

Справочники для населения:
- NCCIH (NIH), США: [In the News: Magnesium Supplements for Sleep Disorders](https://www.nccih.nih.gov/health/in-the-news-magnesium-supplements-for-sleep-disorders)
Научные источники:
- Arab A et al. The Role of Magnesium in Sleep Health: a Systematic Review of Available Literature. Biological Trace Element Research, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35184264/)
- NIH Office of Dietary Supplements. Magnesium: Fact Sheet for Health Professionals. 2022. [Ссылка](https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/)

## Как работает мелатонин? · вопрос о здоровье · нужна проверка специалистом

Мелатонин — гормон, который сообщает телу о ночи. Как снотворное он работает слабо: засыпание в среднем ускоряется на несколько минут, лучше всего он помогает сдвигать время сна при перелётах и сбитом режиме. В разных странах он продаётся как добавка или как лекарство; о приёме каждый день обычно спрашивают врача или фармацевта.

Проверено: 21.12.2026.

Справочники для населения:
- NCCIH (NIH), США: [Melatonin: What You Need To Know](https://www.nccih.nih.gov/health/melatonin-what-you-need-to-know)
- CDC (Yellow Book), США: [Jet Lag Disorder](https://cdc.gov/yellow-book/hcp/travel-air-sea/jet-lag-disorder.html) — подтверждает частично
Научные источники:
- Ferracioli-Oda E et al. Meta-analysis: melatonin for the treatment of primary sleep disorders. PLoS One, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23691095/)
- NIH National Center for Complementary and Integrative Health. Melatonin: What You Need To Know. 2022. [Ссылка](https://www.nccih.nih.gov/health/melatonin-what-you-need-to-know)

## Влияет ли витамин D на энергию и настроение?

Витамин D нужен костям и мышцам, и зимой его часто не хватает. Убедительно его пользу для энергии и настроения исследования не показали, кроме случаев явной нехватки. В Великобритании осенью и зимой всем советуют 10 мкг (400 МЕ) в день, а верхний безопасный предел для взрослых по EFSA — 100 мкг.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamin D](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)
- NIH Office of Dietary Supplements, США: [Vitamin D – Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/vitaminD-Consumer/)
Научные источники:
- NHS. Vitamin D. nhs.uk, 2020. [Ссылка](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)
- NIH Office of Dietary Supplements. Vitamin D: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/)
- EFSA NDA Panel. Scientific Opinion on the Tolerable Upper Intake Level of vitamin D. EFSA Journal, 2012;10(7):2813. [Ссылка](https://www.efsa.europa.eu/en/efsajournal/pub/2813)

## Нужно ли проверять железо при усталости? · вопрос о здоровье · нужна проверка специалистом

Нехватка железа — частая причина усталости, особенно у женщин и бегунов. Пить железо без анализа не советуют: избыток вреден, а усталость бывает и по другим причинам. Проверить ферритин можно у терапевта.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Iron deficiency anaemia](https://www.nhs.uk/conditions/iron-deficiency-anaemia)
- NIH Office of Dietary Supplements, США: [Iron – Fact Sheet for Health Professionals](https://ods.od.nih.gov/factsheets/iron/healthprofessional/) — подтверждает частично
Научные источники:
- NIH Office of Dietary Supplements. Iron: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/)

## Что даёт омега-3 и где её взять?

С пользой для сердца связана рыба в рационе, а у добавок омега-3 такой эффект убедительно не показан. Для восстановления мышц и самочувствия данные слабые и противоречивые. Обычно омега-3 получают с едой: NHS советует рыбу хотя бы 2 раза в неделю, из них один раз жирную. Кто рыбу не ест, в том числе из-за аллергии, берёт омега-3 из растений: NHS называет льняное и рапсовое масло, семена чиа, грецкие орехи. Омега-3 в них другого вида: в ту, что есть в рыбе, тело превращает её лишь понемногу.

Проверено: 24.12.2026.

Справочники для населения:
- NCCIH (NIH), США: [Omega-3 Supplements: What You Need To Know](https://www.nccih.nih.gov/health/Omega3-supplements-what-you-need-to-know) — подтверждает частично
- NHS, Великобритания: [Fish and shellfish](https://www.nhs.uk/live-well/eat-well/food-types/fish-and-shellfish-nutrition/) — подтверждает частично
- NHS, Великобритания: [The vegan diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/the-vegan-diet/)
- NIH Office of Dietary Supplements, США: [Omega-3 Fatty Acids: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/Omega3FattyAcids-Consumer/)
Научные источники:
- NIH Office of Dietary Supplements. Omega-3 Fatty Acids: Fact Sheet for Health Professionals. 2023. [Ссылка](https://ods.od.nih.gov/factsheets/Omega3FattyAcids-HealthProfessional/)

## Есть ли смысл в протеине или казеине на ночь?

Белок перед сном, в исследованиях обычно 30–40 г казеина, немного увеличивал синтез мышечного белка ночью. Даёт ли это дополнительный рост мышц при том же суточном белке, не доказано, как и особое преимущество именно казеина. Это часть общего суточного белка, а не замена ему. Засыпать он не мешал: в опыте с 21 спортсменкой 40 г белка за полчаса до сна не изменили ни скорость засыпания, ни качество сна.

Проверено: 23.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Australian Institute of Sport (государственный), Австралия: [Isolated Protein Supplement](https://www.ausport.gov.au/ais/nutrition/supplements/group_a/sports-foods2/isolated-protein-supplement2) — подтверждает частично
Научные источники:
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)
- Paterson et al., J Int Soc Sports Nutr, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42897977/)
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)

## Какие добавки можно принимать вместе?

Известные сочетания: кальций мешает усвоению железа, поэтому их разносят; витамин C помогает железу; жирорастворимые витамины D, A, E, K лучше усваиваются с едой, где есть жир. Креатин, протеин и витамин D между собой не конфликтуют.

Проверено: 21.12.2026.

Что предложить отметить: «креатин 5 г» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Iron – Fact Sheet for Health Professionals](https://ods.od.nih.gov/factsheets/iron/healthprofessional/)
- nidirect (правительство Северной Ирландии), Великобритания: [Vitamins and minerals](https://nidirect.gov.uk/articles/about-vitamins-and-minerals-0) — подтверждает частично
Научные источники:
- NIH Office of Dietary Supplements. Iron: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/)
- NIH Office of Dietary Supplements. Vitamin D: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/)

## Какие добавки работают, а какие — трата денег?

Для тренировок самая сильная доказательная база у креатина и кофеина, белок помогает, если его не хватает в еде. Витамин D и железо полезны при нехватке. У большинства остальных спортивных добавок доказательства слабые.

Проверено: 21.12.2026.

Что предложить отметить: «креатин 5 г» в Amurio Meal.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance/)
Научные источники:
- Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28615996/)
- Guest NS et al. International society of sports nutrition position stand: caffeine and exercise performance. Journal of the International Society of Sports Nutrition, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33388079/)
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)
- Maughan RJ et al. IOC consensus statement: dietary supplements and the high-performance athlete. British Journal of Sports Medicine, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29540367/)

## Можно ли сочетать добавки с лекарствами? · вопрос о здоровье · нужна проверка специалистом

Некоторые добавки меняют действие лекарств: например, зверобой, железо, кальций, магний, витамин K. Это вопрос к врачу или фармацевту, им важно знать обо всём, что человек принимает.

Проверено: 21.12.2026.

Справочники для населения:
- FDA, США: [Mixing Medications and Dietary Supplements Can Endanger Your Health](https://fda.gov/consumers/consumer-updates/mixing-medications-and-dietary-supplements-can-endanger-your-health)
Научные источники:
- NIH Office of Dietary Supplements. Iron: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/)

## Почему заедаешь стресс и как перестать? · нужна проверка специалистом

При стрессе гормоны и система вознаграждения тянут к сладкому и жирному: еда на время успокаивает, а недосып и голод днём усиливают тягу. Больницы Кембриджа (NHS) советуют записывать, когда и после чего тянет есть, не держать дома «утешительную» еду и выждать: тяга сначала растёт, потом спадает. Harvard Health предлагает занять эти минуты прогулкой, музыкой, душем или разговором с другом. В обзоре 34 исследований заметнее других помогала когнитивно-поведенческая терапия. Если приступы повторяются и остановиться не получается, с этим обычно идут к врачу.

Проверено: 23.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- Cambridge University Hospitals (NHS), Великобритания: [A brief guide to tackling emotional eating](https://www.cuh.nhs.uk/patient-information/a-brief-guide-to-tackling-emotional-eating/)
- Harvard Health Publishing, США: [How to curb your stress eating](https://www.health.harvard.edu/diet-and-nutrition/how-to-curb-your-stress-eating)
- Techniker Krankenkasse (TK), Германия: [Was ist Stressessen, und was lässt sich dagegen tun?](https://www.tk.de/techniker/gesundheit-foerdern/gesunde-ernaehrung/essen-und-wissen/essen-und-psyche-2119986) — подтверждает частично
- Mind (благотворительная организация), Великобритания: [Signs and symptoms of stress](https://www.mind.org.uk/information-support/types-of-mental-health-problems/stress/signs-and-symptoms-of-stress/) — подтверждает частично
Научные источники:
- Adam TC, Epel ES. Stress, eating and the reward system. Physiology & Behavior, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17543357/)
- Smith et al., Int J Environ Res Public Health, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36768088/)
- Spiegel K et al. Brief communication: Sleep curtailment in healthy young men is associated with decreased leptin levels, elevated ghrelin levels, and increased hunger and appetite. Annals of Internal Medicine, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15583226/)

## Как уснуть, когда в голове крутятся мысли?

Возбуждение от стресса мешает засыпать. Часто помогают спокойный час без экранов перед сном, медленное дыхание с долгим выдохом, запись мыслей и дел на завтра на бумагу. Если не спится больше 20 минут, советуют встать и вернуться в кровать, когда потянет в сон.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/)
- AOK, Германия: [Schlafprobleme bei Stress verstehen und besser schlafen](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlafprobleme-bei-stress-verstehen-und-besser-schlafen/) — подтверждает частично
Научные источники:
- American Academy of Sleep Medicine. Healthy Sleep Habits. sleepeducation.org, 2020. [Ссылка](https://sleepeducation.org/healthy-sleep/healthy-sleep-habits/)
- Scott AJ et al. Improving sleep quality leads to better mental health: A meta-analysis of randomised controlled trials. Sleep Medicine Reviews, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34607184/)

## Тренироваться при стрессе или отдохнуть?

Умеренная нагрузка снижает стресс и тревогу, а вот тяжёлая тренировка на фоне сильного стресса и недосыпа восстанавливается хуже. Часто выбирают лёгкую или среднюю нагрузку вместо рекордов.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- Techniker Krankenkasse (TK), Германия: [Mit Sport Stress abbauen](https://www.tk.de/techniker/gesundheit-foerdern/stress-entspannung/aktiv-entspannen/stress-abbauen-mit-sport-und-bewegung-2093232)
- CDC, США: [Benefits of Physical Activity](https://www.cdc.gov/physical-activity-basics/benefits/) — подтверждает частично
Научные источники:
- Singh B et al. Effectiveness of physical activity interventions for improving depression, anxiety and distress: an overview of systematic reviews. British Journal of Sports Medicine, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36796860/)
- Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Medicine & Science in Sports & Exercise, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23247672/)

## Может ли стресс мешать худеть?

Стресс часто усиливает аппетит, мешает спать и сбивает режим, и через это мешает худеть. Хронический стресс связан и с тем, что жир чаще откладывается на животе. Кроме того, вес день ото дня колеблется из-за воды, поэтому на весах он может стоять, даже когда жир уходит.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- Barmer, Германия: [Bauchfett verlieren](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/bauchfett-verlieren-1056546) — подтверждает частично
Научные источники:
- Adam TC, Epel ES. Stress, eating and the reward system. Physiology & Behavior, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17543357/)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Пропал аппетит от стресса · вопрос о здоровье

Пропавший аппетит — частая реакция на сильный стресс, как и обратное заедание. Обычно он возвращается, когда стресс спадает. Если аппетита нет больше нескольких дней или вес заметно уходит, с этим обычно идут к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- Mind (благотворительная организация), Великобритания: [Signs and symptoms of stress](https://www.mind.org.uk/information-support/types-of-mental-health-problems/stress/signs-and-symptoms-of-stress/) — подтверждает частично
Научные источники:
- Adam TC, Epel ES. Stress, eating and the reward system. Physiology & Behavior, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17543357/)

## С чего начать, если всё навалилось?

Сон, еда, стресс и движение тянут друг друга, поэтому любое улучшение помогает остальным. Многим проще всего начать со сна: постоянное время подъёма и меньше кофе после обеда. Что из этого связано сильнее, видно по записям в «Связях».

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- AOK, Германия: [Schlafprobleme bei Stress verstehen und besser schlafen](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlafprobleme-bei-stress-verstehen-und-besser-schlafen/)
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
Научные источники:
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)
- Singh B et al. Effectiveness of physical activity interventions for improving depression, anxiety and distress: an overview of systematic reviews. British Journal of Sports Medicine, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36796860/)

## Когда при стрессе и тревоге идти к врачу? · вопрос о здоровье · нужна проверка специалистом

Если с тревогой или паникой трудно справляться или они мешают работать, спать или общаться, это повод обратиться к врачу или психологу. То же, если своих способов уже не хватает: ждать не нужно. Если сейчас совсем тяжело, можно сразу позвонить в службу помощи.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Anxiety, fear and panic](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anxiety-fear-panic)

## Можно ли тренироваться после алкоголя?

На следующий день после выпивки обычно хуже выносливость и координация, а телу не хватает воды. Немецкая больничная касса AOK советует после похмелья не заниматься спортом 48 часов. Похмелье проходит только со временем: вода, сон и обычная еда облегчают самочувствие, но не ускоряют его, а «средств от похмелья» с доказанным действием нет.

Проверено: 26.12.2026.

Что предложить отметить: «бокал вина» в Amurio Meal.

Справочники для населения:
- NIAAA (NIH), США: [Hangovers (fact sheet)](https://pubs.niaaa.nih.gov/publications/hangoversfactsheet/hangover_fact_sheet.pdf)
- AOK, Германия: [Alkohol und Sport: Muskelaufbau, Fettabbau und Regeneration gebremst](https://www.aok.de/pk/magazin/sport/fitness/alkohol-und-sport-muskelaufbau-fettabbau-regeneration-gebremst/) — подтверждает частично
Научные источники:
- Barnes MJ. Alcohol: impact on sports performance and recovery in male athletes. Sports Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24748461/)
- National Institute on Alcohol Abuse and Alcoholism (NIH). Hangovers. niaaa.nih.gov. [Ссылка](https://niaaa.nih.gov/alcohols-effects-health/alcohol-topics/health-topics-hangovers)

## Как алкоголь влияет на рост мышц?

В исследовании большая доза алкоголя после тренировки (около 1,5 г на кг веса) снизила синтез мышечного белка примерно на 24 % даже вместе с белком и на 37 % с углеводами. Одна бутылка пива — гораздо меньшая доза, и её влияние почти не изучено. Сильнее всего вредят большие дозы и частая выпивка.

Проверено: 21.12.2026.

Что предложить отметить: «бокал вина» в Amurio Meal.

Справочники для населения:
- AOK, Германия: [Alkohol und Sport: Muskelaufbau, Fettabbau und Regeneration gebremst](https://www.aok.de/pk/magazin/sport/fitness/alkohol-und-sport-muskelaufbau-fettabbau-regeneration-gebremst/) — подтверждает частично
Научные источники:
- Parr EB et al. Alcohol ingestion impairs maximal post-exercise rates of myofibrillar protein synthesis following a single bout of concurrent training. PLoS One, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24533082/)
- Barnes MJ. Alcohol: impact on sports performance and recovery in male athletes. Sports Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24748461/)

## Мешает ли алкоголь худеть и сколько в нём калорий?

В грамме спирта 7 ккал, почти как в жире: бокал вина 150 мл — около 110–125 ккал, бутылка пива 0,5 л — около 200. Пока тело перерабатывает алкоголь, жир сгорает медленнее, а аппетит выше. Поэтому учитывают и калории напитка, и закуску.

Проверено: 21.12.2026.

Что предложить отметить: «бокал вина» в Amurio Meal.

Справочники для населения:
- NHS, Великобритания: [Calories in alcohol](https://www.nhs.uk/live-well/alcohol-advice/calories-in-alcohol)
- AOK, Германия: [Alkohol und Sport: Muskelaufbau, Fettabbau und Regeneration gebremst](https://www.aok.de/pk/magazin/sport/fitness/alkohol-und-sport-muskelaufbau-fettabbau-regeneration-gebremst/)
Научные источники:
- FAO. Food energy – methods of analysis and conversion factors. FAO Food and Nutrition Paper 77, 2003. [Ссылка](https://www.fao.org/3/Y5022E/y5022e00.htm)
- Barnes MJ. Alcohol: impact on sports performance and recovery in male athletes. Sports Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24748461/)

## Сколько алкоголя можно без вреда?

ВОЗ говорит, что безопасной для здоровья дозы алкоголя нет: риск появляется уже с первых порций и растёт с количеством. Даже 1–2 порции вечером могут сделать вторую половину ночи более поверхностной. Чем больше доза, тем сильнее страдают сон и восстановление.

Проверено: 21.12.2026.

Что предложить отметить: «бокал вина» в Amurio Meal.

Справочники для населения:
- ВОЗ (Европейское бюро), международная: [No level of alcohol consumption is safe for our health](https://www.who.int/europe/news/item/04-01-2023-no-level-of-alcohol-consumption-is-safe-for-our-health)
- Alcohol and Drug Foundation (некоммерческая организация), Австралия: [Drink less, sleep better, feel healthier](https://adf.org.au/insights/drink-less-sleep-better/) — подтверждает частично
Научные источники:
- WHO Regional Office for Europe. No level of alcohol consumption is safe for our health. News release, 4 January 2023; based on: Anderson BO et al. Health and cancer risks associated with low levels of alcohol consumption. The Lancet Public Health, 2023. [Ссылка](https://www.who.int/europe/news/item/04-01-2023-no-level-of-alcohol-consumption-is-safe-for-our-health)
- Ebrahim IO et al. Alcohol and sleep I: effects on normal sleep. Alcoholism: Clinical and Experimental Research, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23347102/)

## Не уснуть без алкоголя или он с лекарствами · вопрос о здоровье · нужна проверка специалистом

Алкоголь опасно сочетать со многими лекарствами, особенно со снотворными и успокоительными. Если без него не получается уснуть, это вопрос к врачу: есть способы лечить бессонницу без алкоголя.

Проверено: 21.12.2026.

Справочники для населения:
- NIAAA (NIH), США: [Harmful Interactions: Mixing Alcohol with Medicines](https://niaaa.nih.gov/publications/brochures-and-fact-sheets/harmful-interactions-mixing-alcohol-with-medicines)
Научные источники:
- Ebrahim IO et al. Alcohol and sleep I: effects on normal sleep. Alcoholism: Clinical and Experimental Research, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23347102/)

## Как ставить тренировку относительно окна питания?

На тренировках до часа время еды мало влияет на результат. Многие ставят тренировку в конце голодного периода или в начале окна, чтобы поесть с белком в течение пары часов после неё. Для долгих выносливых тренировок еда перед ними помогает.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- DAK-Gesundheit, Германия: [Intervallfasten: Wie es geht und welche Vorteile es bringt](https://www.dak.de/dak/gesundheit/essen-trinken/intervallfasten_17472) — подтверждает частично
Научные источники:
- Aird TP, Davies RW, Carson BP. Effects of fasted vs fed-state exercise on performance and post-exercise metabolism: A systematic review and meta-analysis. Scandinavian Journal of Medicine & Science in Sports, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29315892/)
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)

## Помогает ли интервальное голодание худеть лучше?

В исследованиях интервальное голодание даёт примерно такую же потерю веса, как обычный дефицит с тем же количеством калорий. Работает оно тем, что за короткое окно люди съедают меньше. Кому-то так проще соблюдать дефицит, кому-то тяжелее.

Проверено: 21.12.2026.

Справочники для населения:
- Healthdirect Australia, Австралия: [Intermittent fasting](https://www.healthdirect.gov.au/intermittent-fasting)
- DAK-Gesundheit, Германия: [Intervallfasten: Wie es geht und welche Vorteile es bringt](https://www.dak.de/dak/gesundheit/essen-trinken/intervallfasten_17472)
Научные источники:
- Lowe DA et al. Effects of Time-Restricted Eating on Weight Loss and Other Metabolic Parameters in Women and Men With Overweight and Obesity: The TREAT Randomized Clinical Trial. JAMA Internal Medicine, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32986097/)
- Trepanowski JF et al. Effect of Alternate-Day Fasting on Weight Loss, Weight Maintenance, and Cardioprotection Among Metabolically Healthy Obese Adults. JAMA Internal Medicine, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28459931/)

## Что можно в голодное окно?

Обычно считают, что голод не прерывают вода, чёрный кофе и чай без сахара и молока. Креатин и витамины без калорий тоже почти ничего не меняют, но жирорастворимые витамины лучше усваиваются с едой. Молоко, сахар, сок и протеин — уже еда. Правила своего окна каждый задаёт в Meal сам.

Проверено: 21.12.2026.

Справочники для населения:
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422)
- DAK-Gesundheit, Германия: [Intervallfasten: Wie es geht und welche Vorteile es bringt](https://www.dak.de/dak/gesundheit/essen-trinken/intervallfasten_17472) — подтверждает частично
Научные источники:
- NIH Office of Dietary Supplements. Vitamin D: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/)
- Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28615996/)

## Почему на голодании слабость и болит голова?

В первые дни интервального голодания часто чувствуется голод, может болеть голова. Головной боли могут способствовать нехватка воды и резкая отмена кофеина. При слабости, раздражительности или если трудно сосредоточиться, Healthdirect советует прекратить голодание и обратиться к врачу.

Проверено: 26.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- Healthdirect Australia, Австралия: [Intermittent fasting](https://www.healthdirect.gov.au/healthy-living/food-and-nutrition/intermittent-fasting)
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422)
Научные источники:
- Juliano LM, Griffiths RR. A critical review of caffeine withdrawal: empirical validation of symptoms and signs, incidence, severity, and associated features. Psychopharmacology, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15448977/)
- Masento NA et al. Effects of hydration status on cognitive performance and mood. British Journal of Nutrition, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24480458/)

## Какой режим голодания выбрать новичку?

Чаще всего начинают с мягкого окна 12/12 или 14/10 и при желании переходят к 16/8. Разница в результате между схемами небольшая, важнее та, которую удобно держать и с которой хватает белка.

Проверено: 21.12.2026.

Справочники для населения:
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422)
- DAK-Gesundheit, Германия: [Intervallfasten: Wie es geht und welche Vorteile es bringt](https://www.dak.de/dak/gesundheit/essen-trinken/intervallfasten_17472) — подтверждает частично
Научные источники:
- Lowe DA et al. Effects of Time-Restricted Eating on Weight Loss and Other Metabolic Parameters in Women and Men With Overweight and Obesity: The TREAT Randomized Clinical Trial. JAMA Internal Medicine, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32986097/)

## Влияет ли интервальное голодание на сон?

Данных мало, сильного влияния не нашли. Сну может мешать голод перед сном, если окно закрывается рано, или, наоборот, плотная еда прямо перед сном, если окно позднее.

Проверено: 21.12.2026.

Справочники для населения:
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422) — подтверждает частично
Научные источники:
- Lowe DA et al. Effects of Time-Restricted Eating on Weight Loss and Other Metabolic Parameters in Women and Men With Overweight and Obesity: The TREAT Randomized Clinical Trial. JAMA Internal Medicine, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32986097/)
- American Academy of Sleep Medicine. Healthy Sleep Habits. sleepeducation.org, 2020. [Ссылка](https://sleepeducation.org/healthy-sleep/healthy-sleep-habits/)

## Есть ли особенности голодания у женщин?

Исследований голодания на женщинах меньше. Цикл сбивает прежде всего нехватка энергии: когда еды мало относительно нагрузок, а строгие и долгие схемы голодания делают такой недобор вероятнее. С мягкими окнами вроде 14/10 обычно проще съедать достаточно.

Проверено: 21.12.2026.

Справочники для населения:
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422)
Научные источники:
- Lowe DA et al. Effects of Time-Restricted Eating on Weight Loss and Other Metabolic Parameters in Women and Men With Overweight and Obesity: The TREAT Randomized Clinical Trial. JAMA Internal Medicine, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32986097/)
- Mountjoy M et al. 2023 International Olympic Committee's (IOC) consensus statement on Relative Energy Deficiency in Sport (REDs). British Journal of Sports Medicine, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37752011/)

## Кому нельзя интервальное голодание? · вопрос о здоровье · нужна проверка специалистом

Интервальное голодание не советуют детям и подросткам, при беременности и кормлении грудью, при недостаточном весе и расстройствах пищевого поведения, в том числе в прошлом. При диабете, особенно на лекарствах, снижающих сахар, и при других хронических болезнях или постоянном приёме лекарств его сначала обсуждают с врачом.

Проверено: 21.12.2026.

Справочники для населения:
- Healthdirect Australia, Австралия: [Intermittent fasting](https://www.healthdirect.gov.au/intermittent-fasting)
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422)

## Нужна ли разминка и растяжка до тренировки?

Динамическая разминка на 5–10 минут повышает температуру мышц и готовность к нагрузке. Короткая статическая растяжка до 60 секунд на мышцу почти не мешает, а длинная прямо перед силовой немного снижает силу. Снижает ли растяжка травмы, доказано слабо.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- Barmer, Германия: [Dehnen: Was bringt Stretching wirklich?](https://www.barmer.de/gesundheit-verstehen/sport/bewegung-und-fitness/dehnen-1508024)
- NHS, Великобритания: [How to warm up before exercising](https://www.nhs.uk/live-well/exercise/how-to-warm-up-before-exercising/) — подтверждает частично
Научные источники:
- Behm DG et al. Acute effects of muscle stretching on physical performance, range of motion, and injury incidence in healthy active individuals: a systematic review. Applied Physiology, Nutrition, and Metabolism, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26642915/)

## Сколько отдыхать между подходами?

В исследовании на тренированных мужчинах отдых 3 минуты между подходами дал больше силы и роста мышц, чем 1 минута. Для тяжёлых базовых упражнений обычно рекомендуют 2–3 минуты, для лёгких изолирующих хватает 1–2 минут.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- Techniker Krankenkasse (TK), Германия: [Krafttraining – so geht's richtig](https://www.tk.de/techniker/gesundheit-foerdern/sport-und-bewegung/rueckentraining/rueckentraining-krafttraining-belastungsdosierung-2009162) — подтверждает частично
Научные источники:
- Schoenfeld BJ et al. Longer Interset Rest Periods Enhance Muscle Strength and Hypertrophy in Resistance-Trained Men. Journal of Strength and Conditioning Research, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26605807/)
- American College of Sports Medicine. American College of Sports Medicine position stand. Progression models in resistance training for healthy adults. Medicine & Science in Sports & Exercise, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19204579/)

## Сколько раз в неделю тренировать мышцу и сколько подходов?

В метаанализе тренировка каждой группы мышц 2 раза в неделю дала больше роста, чем 1 раз. По объёму: чем больше недельных подходов, тем больше рост, и 10 и более подходов на мышцу в неделю дали больше, чем меньшее число. Между тяжёлыми тренировками одной мышцы обычно оставляют около 48 часов.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- ACSM, США: [Resistance Training Position Stand (инфографика)](https://acsm.org/wp-content/uploads/2026/03/Resistance-Training-Position-Stand-infographic.pdf)
- Techniker Krankenkasse (TK), Германия: [Krafttraining – so geht's richtig](https://www.tk.de/techniker/gesundheit-foerdern/sport-und-bewegung/rueckentraining/rueckentraining-krafttraining-belastungsdosierung-2009162) — подтверждает частично
Научные источники:
- Schoenfeld BJ, Ogborn D, Krieger JW. Effects of Resistance Training Frequency on Measures of Muscle Hypertrophy: A Systematic Review and Meta-Analysis. Sports Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27102172/)
- Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis. Journal of Sports Sciences, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27433992/)
- Garber CE et al. American College of Sports Medicine position stand. Quantity and quality of exercise for developing and maintaining cardiorespiratory, musculoskeletal, and neuromotor fitness in apparently healthy adults: guidance for prescribing exercise. Medicine & Science in Sports & Exercise, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21694556/)

## Как быстро пропадает форма без тренировок?

Выносливость заметно снижается уже за 2–4 недели без тренировок, сила и мышцы держатся дольше. В исследовании молодым людям для сохранения силы и мышц хватало примерно трети прежнего объёма при тех же весах, а пожилым требовалось больше. После перерыва форма обычно возвращается быстрее, чем набиралась.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- DAK-Gesundheit, Германия: [Topfit nach der Trainingspause](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/topfit-nach-der-trainingspause-_14226)
- Michigan Medicine (университетская клиника), США: [What happens to your body when you stop exercising](https://www.michiganmedicine.org/health-lab/what-happens-your-body-when-you-stop-exercising) — подтверждает частично
Научные источники:
- Mujika I, Padilla S. Detraining: loss of training-induced physiological and performance adaptations. Part I: short term insufficient training stimulus. Sports Medicine, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10966148/)
- Bickel CS, Cross JM, Bamman MM. Exercise dosing to retain resistance training adaptations in young and older adults. Medicine & Science in Sports & Exercise, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21131862/)

## Мешает ли кардио росту мышц?

По свежему обзору, кардио вместе с силовыми почти не мешает росту мышц и максимальной силы. Немного страдает взрывная сила, особенно когда кардио и силовая идут в одной тренировке. Разнести их хотя бы на несколько часов или на разные дни помогает.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- DAK-Gesundheit, Германия: [Hybrid-Training: So funktioniert das kombinierte Trainingsmodell](https://www.dak.de/dak/gesundheit/bewegung-und-sport/sportarten/hybrid-training_162888) — подтверждает частично
Научные источники:
- Schumann M et al. Compatibility of Concurrent Aerobic and Strength Training for Skeletal Muscle Size and Function: An Updated Systematic Review and Meta-Analysis. Sports Medicine, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34757594/)

## Вредна ли сидячая работа, если регулярно тренируешься?

Тренировки здесь помогают: в крупном анализе вред от 8 и более часов сидения в день сглаживался примерно при 60–75 минутах умеренной активности ежедневно. При меньшей нагрузке долгое сидение сказывается на сердце и обмене веществ, поэтому ВОЗ советует сокращать время сидя и заменять его движением любой интенсивности.

Проверено: 21.12.2026.

Что предложить отметить: «ходьба 30 минут» в Amurio Sport.

Справочники для населения:
- ВОЗ, международная: [WHO guidelines on physical activity and sedentary behaviour](https://www.who.int/publications/i/item/9789240015128)
Научные источники:
- Ekelund U, et al., Lancet, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27475271/)

## Как часто нужно вставать и делать перерывы при сидячей работе?

Точного норматива нет, но справочники советуют прерывать сидение примерно каждые 30 минут хотя бы на 1–3 минуты: встать, пройтись, размяться. В экспериментах 2 минуты ходьбы каждые 20 минут снижали подъём сахара и инсулина после еды по сравнению с непрерывным сидением.

Проверено: 21.12.2026.

Что предложить отметить: «ходьба 30 минут» в Amurio Sport.

Справочники для населения:
- NHS, Великобритания: [Benefits of exercise (страница «Why we should sit less» теперь открывается под этим названием)](https://www.nhs.uk/live-well/exercise/why-sitting-too-much-is-bad-for-us/)
Научные источники:
- Dunstan DW, et al., Diabetes Care, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22374636/)

## Какие ежедневные привычки сильнее всего влияют на здоровье и продолжительность жизни?

Сильнее всего влияют пять вещей: не курить, регулярно двигаться (от 30 минут в день), есть разнообразно с упором на овощи и цельные продукты, держать вес в норме и пить минимум алкоголя. В крупных когортах люди со всеми пятью привычками жили в среднем на 12–14 лет дольше тех, у кого не было ни одной. К списку обычно добавляют регулярный сон от 7 часов.

Проверено: 21.12.2026.

Справочники для населения:
- ВОЗ, международная: [Noncommunicable diseases](https://www.who.int/news-room/fact-sheets/detail/noncommunicable-diseases)
Научные источники:
- Li Y, et al., Circulation, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29712712/)

## Вредно ли в выходные ложиться и вставать намного позже, чем в будни?

Сдвиг сна в выходные на 1–2 часа и больше называют социальным джетлагом: внутренние часы сдвигаются, и в понедельник организм живёт как после перелёта. В наблюдательных исследованиях он связан с лишним весом и сниженным настроением, хотя причинность не доказана. Справочники советуют держать время подъёма примерно одинаковым всю неделю, с разницей до часа.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://www.cdc.gov/sleep/about/index.html)
Научные источники:
- Roenneberg T, et al., Current Biology, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22578422/)

## Как сдвинуть режим и начать вставать раньше?

Режим легче сдвинуть, когда вместе с ним меняют свет, еду и кофеин. В исследовании «сов» просили ложиться и вставать на 2–3 часа раньше обычного и держать это время и в выходные, с разницей не больше 15–30 минут. Ещё они сразу после подъёма завтракали и выходили на утренний свет, вечером приглушали свет, ужинали до семи вечера и не пили кофе после трёх дня. За три недели сон сдвинулся примерно на 2 часа раньше.

Проверено: 26.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Fall asleep faster and sleep better - Every Mind Matters](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/)
Научные источники:
- Facer-Childs ER, et al., Sleep Medicine, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31202686/)

## Что делать в последний час перед сном, чтобы легче засыпать?

Легче засыпать помогает повторяющийся спокойный ритуал: приглушённый свет, отложенные работа и гаджеты, чтение, спокойная музыка или лёгкая растяжка, одно и то же время отхода ко сну. Тёплый душ или ванна (40–42 °C) за 1–2 часа до сна в метаанализе сокращали время засыпания примерно на 10 минут.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Fall asleep faster and sleep better - Every Mind Matters](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/)
Научные источники:
- Haghayegh S, et al., Sleep Medicine Reviews, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31102877/)

## Влияет ли обычный свет в квартире вечером и ночью на сон и здоровье?

Яркий верхний свет вечером, как и экраны, подавляет мелатонин и сдвигает внутренние часы. Эксперты советуют яркий свет днём, приглушённое тёплое освещение за 3 часа до сна и максимально тёмную комнату ночью. В эксперименте одна ночь сна при умеренном свете (около 100 люкс) повышала пульс и ухудшала чувствительность к инсулину наутро.

Проверено: 21.12.2026.

Справочники для населения:
- CDC / NIOSH, США: [Module 2. Effects of Light on Circadian Rhythms](https://www.cdc.gov/niosh/work-hour-training-for-nurses/longhours/mod2/19.html)
Научные источники:
- Brown TM, et al., PLoS Biology, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35298459/)

## Во сколько лучше ложиться спать?

Универсального «правильного» часа нет: важнее спать от 7 часов и ложиться примерно в одно время, отсчитывая его от нужного подъёма. В британском наблюдательном исследовании наименьший сердечно-сосудистый риск был у засыпавших между 22 и 23 часами, но причинности это не доказывает. Идея, что сон до полуночи «ценнее», в прямом виде не подтверждена.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://www.cdc.gov/sleep/about/index.html)
Научные источники:
- Nikbakhtian S, et al., European Heart Journal – Digital Health, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36713092/)

## Сова или жаворонок — это врождённое и можно ли это изменить?

Хронотип частично задан генами и меняется с возрастом: подростки и молодые люди чаще «совы», к старшему возрасту режим сдвигается раньше. Сдвинуть его на 1–2 часа реально утренним светом, фиксированным подъёмом и приглушённым светом вечером, но полностью переделать обычно не получается. Трудности «сов» в основном связаны с недосыпом из-за раннего графика.

Проверено: 21.12.2026.

Справочники для населения:
- NIH / National Institute of General Medical Sciences, США: [Circadian Rhythms](https://www.nigms.nih.gov/education/fact-sheets/Pages/circadian-rhythms)
Научные источники:
- Jones SE, et al., Nature Communications, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30696823/)

## Болят спина и шея от сидячей работы — как организовать рабочее место? · вопрос о здоровье

Британская служба HSE описывает такую посадку: верх экрана на уровне глаз на расстоянии вытянутой руки, поясница с опорой, стопы на полу, клавиатура чуть ниже локтей, к ноутбуку — отдельные клавиатура и мышь. Полезно часто менять положение и вставать размяться. Если боль держится несколько недель, отдаёт в руку или ногу, есть онемение или слабость, это повод показаться врачу. Если болит спина и немеют или слабеют обе ноги, NHS советует звонить 112 или ехать в больницу.

Проверено: 26.12.2026.

Справочники для населения:
- Health and Safety Executive (HSE), Великобритания: [Working safely with display screen equipment: Good posture](https://www.hse.gov.uk/msd/dse/good-posture.htm)
- NHS, Великобритания: [Back pain](https://www.nhs.uk/conditions/back-pain/)

## Почему глаза устают от экрана и что с этим делать? · вопрос о здоровье

Глядя в экран, человек моргает примерно вдвое реже, отсюда сухость, жжение, расплывчатость и головная боль. Помогает правило 20-20-20 (каждые 20 минут 20 секунд смотреть на 6 метров вдаль), экран на расстоянии вытянутой руки и без бликов, при сухости — увлажняющие капли. Данных, что экраны необратимо портят зрение взрослых, нет; при стойких жалобах зрение проверяют у офтальмолога.

Проверено: 23.12.2026.

Справочники для населения:
- Health and Safety Executive (HSE), Великобритания: [Working safely with display screen equipment: Eyes and eyesight testing](https://www.hse.gov.uk/msd/dse/eye-tests.htm)
- Американская академия офтальмологии (AAO), США: [Computers, Digital Devices and Eye Strain](https://www.aao.org/eye-health/diseases/computer-usage)
Научные источники:
- Sheppard & Wolffsohn. BMJ Open Ophthalmol, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29963645/)

## Как выглядит сбалансированный рацион на день?

Примерно треть рациона — овощи и фрукты (от 5 порций в день), ещё треть — крахмалистые продукты, лучше цельнозерновые. Остальное — белковые продукты (бобовые, рыба, яйца, мясо), молочные и немного ненасыщенных масел. Сладкое, солёное и жирное в такой схеме встречаются редко и понемногу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [The Eatwell Guide](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/the-eatwell-guide/)
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)

## Сколько калорий нужно в день?

Ориентир для взрослых — около 2000 ккал в день для женщин и 2500 ккал для мужчин. Точная цифра зависит от возраста, роста, веса и активности. Её оценивают по формулам основного обмена (например, Миффлина — Сан-Жеора) с поправкой на активность и уточняют по динамике веса за 2–3 недели.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- NHS, Великобритания: [Understanding calories](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/understanding-calories/)
Научные источники:
- Frankenfield D, et al., J Am Diet Assoc, 2005. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15883556/)

## Сколько сахара можно в день?

ВОЗ советует держать свободные сахара ниже 10% калорий (около 50 г при 2000 ккал), а лучше ниже 5% (около 25 г, это 6 чайных ложек). Свободные сахара — это добавленный сахар, мёд, сиропы и соки. Сахар в целых фруктах и молоке сюда не входит.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ, международная: [Guideline: sugars intake for adults and children](https://www.who.int/publications/i/item/9789241549028)
- NHS, Великобритания: [Sugar: the facts](https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/)

## Сколько соли можно в день?

ВОЗ рекомендует меньше 5 г соли в день — это около чайной ложки, или 2 г натрия. Избыток соли повышает давление и нагружает сердце и сосуды. Большая часть соли приходит из готовых продуктов: хлеба, колбас, сыра, соусов, снеков.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ, международная: [Sodium reduction](https://www.who.int/news-room/fact-sheets/detail/sodium-reduction)
Научные источники:
- He FJ, et al., BMJ, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23558162/)

## Сколько клетчатки нужно в день и где её взять?

Взрослым нужно 25–30 г клетчатки в день, большинство съедает заметно меньше. Её дают цельнозерновые продукты, бобовые, овощи, фрукты, орехи и семена. При постепенном увеличении и достаточном количестве воды реже бывают вздутие и запор.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to get more fibre into your diet](https://www.nhs.uk/live-well/eat-well/digestive-health/how-to-get-more-fibre-into-your-diet/)
- EFSA, Европейский союз: [EFSA sets European dietary reference values for nutrient intakes](https://www.efsa.europa.eu/en/press/news/nda100326)
Научные источники:
- Reynolds A, et al., Lancet, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30638909/)

## Сколько овощей и фруктов нужно в день?

Ориентир — минимум 400 г в день, то есть 5 порций примерно по 80 г. Картофель в эту норму не входит, а сок и смузи считаются максимум за одну порцию (150 мл). Те, кто столько ест, в исследованиях болеют реже, в том числе болезнями сердца.

Проверено: 21.12.2026.

Справочники для населения:
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- Aune D, et al., International Journal of Epidemiology, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28338764/)

## Сколько белка нужно в день, если не тренируешься?

Минимальная норма для здорового взрослого — около 0,8 г белка на кг массы тела в день, это примерно 55–60 г при весе 70 кг. Пожилым людям часто советуют больше, 1,0–1,2 г/кг, чтобы сохранять мышцы.

Проверено: 23.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- EFSA, Европейский союз: [EFSA sets population reference intakes for protein](https://www.efsa.europa.eu/en/press/news/120209)
Научные источники:
- Bauer J, et al., J Am Med Dir Assoc, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23867520/)

## Сколько жиров нужно в день и какие полезнее?

ВОЗ советует получать из жиров не более 30% калорий, из насыщенных — меньше 10%, из трансжиров — меньше 1%. Полезнее ненасыщенные жиры: растительные масла, орехи, семена, жирная рыба. Замена насыщенных жиров ненасыщенными полезна для сердца и сосудов.

Проверено: 21.12.2026.

Справочники для населения:
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- Hooper L, et al., Cochrane Database Syst Rev, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32827219/)

## Нужно ли убирать углеводы, чтобы похудеть?

Углеводы убирать не обязательно. При равной калорийности низкоуглеводные и сбалансированные диеты дают почти одинаковую потерю веса, и на длинной дистанции разница минимальна. Важнее дефицит калорий и режим, которого получается придерживаться; из углеводов чаще выбирают цельнозерновые, бобовые, овощи и фрукты, а сокращают сахар и выпечку.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Научные источники:
- Naude CE, et al., Cochrane Database Syst Rev, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35088407/)

## Почему постоянная усталость, даже когда высыпаешься? · вопрос о здоровье

Частые причины затяжной усталости — хронический стресс, мало движения, алкоголь, нерегулярное питание и незаметно плохой сон. Если усталость держится несколько недель без понятной причины, с ней обычно идут к врачу: он проверит, например, нет ли анемии и как работает щитовидная железа.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tiredness and fatigue](https://www.nhs.uk/live-well/sleep-and-tiredness/why-am-i-tired-all-the-time/)

## Как быстро успокоиться при сильной тревоге или стрессе?

Проще всего замедлить дыхание: плавный вдох примерно на 5 счётов и такой же выдох без задержек, в течение 3–5 минут. Метаанализ рандомизированных исследований показал, что дыхательные практики умеренно снижают субъективный стресс. Дополнительно помогают короткая прогулка и переключение внимания на ощущения в теле.

Проверено: 23.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Breathing exercises for stress](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/)
Научные источники:
- Fincham GW, et al., Scientific Reports, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36624160/)

## Как питание в целом влияет на настроение и психическое здоровье?

Рацион средиземноморского типа — овощи, фрукты, цельные злаки, бобовые, рыба, оливковое масло — полезен и для настроения: у тех, кто так ест, в наблюдательных исследованиях депрессия бывает примерно на треть реже. В исследовании SMILES улучшение питания за 12 недель уменьшило симптомы у людей с депрессией. Регулярные приёмы пищи тоже помогают держать ровное настроение, но лечение еда не заменяет.

Проверено: 23.12.2026.

Научные источники:
- Lassale C, et al., Molecular Psychiatry, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30254236/)
- Jacka et al., BMC Med, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28137247/)

## Помогает ли медитация от стресса и тревожности?

Медитация умеренно помогает: по метаанализу 47 исследований, программы осознанности за 8 недель дают небольшое или среднее снижение тревоги, депрессивных симптомов и боли. Эффект сопоставим с другими активными методами и не заменяет лечение. У небольшой части людей медитация может временно усиливать тревогу.

Проверено: 23.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Научные источники:
- Goyal M, et al., JAMA Internal Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24395196/)
- Galante et al., PLoS Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33428616/)

## Как соцсети и бесконечная лента влияют на настроение и тревожность?

Долгое пассивное пролистывание ленты связано с более высокой тревожностью, подавленностью и худшим сном. У подростков, которые сидят в соцсетях больше 3 часов в день, подавленность и тревога бывают примерно вдвое чаще. В эксперименте ограничение соцсетей до примерно 30 минут в день за три недели уменьшило одиночество и подавленность. Важнее не только время, но и то, вытесняют ли соцсети сон, движение и живое общение.

Проверено: 23.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Научные источники:
- Hunt MG, et al., Journal of Social and Clinical Psychology, 2018. [Ссылка](https://guilfordjournals.com/doi/10.1521/jscp.2018.37.10.751)
- Riehm et al., JAMA Psychiatry, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31509167/)

## Что помогает при одиночестве и как общение влияет на самочувствие и здоровье? · нужна проверка специалистом

Общение поддерживает и настроение, и здоровье. Одиноко иногда бывает большинству людей, и это может пройти. NHS советует рассказать о своих чувствах другу, близким или врачу, найти группу или занятие по душе, чаще бывать среди людей. Долгое одиночество сказывается и на настроении, и на здоровье: метаанализ ставит его в один ряд с другими известными факторами риска. Если подавленность держится дольше двух недель, с ней обычно идут к врачу.

Проверено: 23.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Feeling lonely](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/feeling-lonely/)
- ВОЗ, международная: [Social connection linked to improved health and reduced risk of early death](https://www.who.int/news/item/30-06-2025-social-connection-linked-to-improved-heath-and-reduced-risk-of-early-death)
Научные источники:
- Holt-Lunstad J, et al., Perspectives on Psychological Science, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25910392/)

## Как часто делать перерывы в работе, чтобы не уставать?

Короткие частые паузы работают лучше редких длинных: например, 5–10 минут каждый час лучше, чем 20 минут раз в два часа. По метаанализу, микроперерывы до 10 минут повышают бодрость и снижают усталость. Полезнее всего встать, подвигаться и отвести глаза от экрана, а не переключиться на телефон.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- Health and Safety Executive (HSE), Великобритания: [Should VDU users be given breaks?](https://www.hse.gov.uk/contact/faqs/vdubreaks.htm)
Научные источники:
- Albulescu P, et al., PLOS ONE, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36044424/)

## Какой пульс должен быть на тренировке и как рассчитать пульсовые зоны?

Максимальный пульс грубо оценивают по формуле 220 минус возраст. Умеренная нагрузка — это примерно 64–76% от максимума, интенсивная — 77–93%. Без датчика ориентир такой: при умеренной нагрузке получается говорить, но не петь, при интенсивной — только несколько слов между вдохами.

Проверено: 23.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- CDC, США: [How to Measure Physical Activity Intensity](https://www.cdc.gov/physical-activity-basics/measuring/)
Научные источники:
- Fahey et al., Arch Phys Med Rehabil, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33383032/)

## Сколько шагов в день нужно и обязательно ли проходить 10 000?

10 000 шагов — условная цифра, а не научная норма. В исследованиях уже 8 000 шагов в день были связаны с более долгой жизнью, чем 4 000. Польза перестаёт расти примерно на 6 000–8 000 шагов после 60 лет и на 8 000–10 000 в более молодом возрасте.

Проверено: 21.12.2026.

Что предложить отметить: «ходьба 30 минут» в Amurio Sport.

Справочники для населения:
- NIH (National Institutes of Health), США: [Number of steps per day more important than step intensity](https://www.nih.gov/news-events/nih-research-matters/number-steps-day-more-important-step-intensity)
Научные источники:
- Paluch et al., Lancet Public Health, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35247352/)

## С чего начать тренировки новичку и сколько раз в неделю заниматься?

Ориентир для взрослых — 150–300 минут умеренной активности в неделю плюс силовые упражнения на основные группы мышц минимум 2 дня в неделю. Начинать можно с малого и добавлять объём постепенно: любая активность лучше, чем никакой.

Проверено: 21.12.2026.

Что предложить отметить: «ходьба 30 минут» в Amurio Sport.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for adults aged 19 to 64](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/)
- ВОЗ, международный: [WHO guidelines on physical activity and sedentary behaviour](https://www.who.int/publications-detail-redirect/9789240015128)

## Можно ли тренироваться каждый день и сколько дней отдыха нужно?

Умеренная активность вроде ходьбы допустима ежедневно. Силовую нагрузку на одну и ту же группу мышц обычно разделяют примерно 48 часами отдыха. Стойкая усталость, падение результатов и плохой сон — признаки того, что восстановления не хватает.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Are you getting too much exercise?](https://medlineplus.gov/ency/patientinstructions/000807.htm)
Научные источники:
- Garber et al., Med Sci Sports Exerc, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21694556/)

## Через сколько недель виден результат от тренировок?

Настроение и сон могут улучшиться уже после первого занятия. Сила в первые недели растёт в основном за счёт адаптации нервной системы, а заметный рост мышц обычно виден через 6–12 недель регулярных тренировок.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- CDC, США: [Benefits of Physical Activity](https://www.cdc.gov/physical-activity-basics/benefits/index.html)
Научные источники:
- Sale, Med Sci Sports Exerc, 1988. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/3057313/)

## Какой пульс в покое считается нормой и снижается ли он от тренировок?

У большинства взрослых пульс в покое — 60–100 ударов в минуту, у хорошо тренированных людей он бывает 40–60. Регулярные тренировки на выносливость постепенно снижают пульс покоя. Измеряют его в спокойном состоянии, после нескольких минут отдыха.

Проверено: 23.12.2026.

Справочники для населения:
- British Heart Foundation, Великобритания: [Your heart rate](https://www.bhf.org.uk/informationsupport/how-a-healthy-heart-works/your-heart-rate)
- Healthdirect, Австралия: [Resting heart rate](https://www.healthdirect.gov.au/resting-heart-rate)
Научные источники:
- Reimers et al., J Clin Med, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30513777/)

## Как начать бегать с нуля?

Обычно начинают с чередования бега и ходьбы 3 раза в неделю с днём отдыха между занятиями, постепенно удлиняя беговые отрезки. Программа NHS Couch to 5K так подводит новичка к 5 км или 30 минутам бега за 9 недель. Подходящий темп — тот, при котором получается разговаривать.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 20 минут» в Amurio Sport.

Справочники для населения:
- NHS, Великобритания: [Get running with Couch to 5K](https://www.nhs.uk/live-well/exercise/get-running-with-couch-to-5k/)

## Как правильно увеличивать нагрузку, чтобы прогрессировать и не травмироваться?

В силовых вес увеличивают на 2–10%, когда в подходе получается сделать на 1–2 повторения больше запланированного. В беге и кардио объём тоже наращивают постепенно: резкие скачки нагрузки — частая причина травм.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [How to avoid exercise injuries](https://medlineplus.gov/ency/patientinstructions/000859.htm)
Научные источники:
- American College of Sports Medicine, Med Sci Sports Exerc, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19204579/)

## Есть ли польза от коротких тренировок по 5–10 минут?

Польза от коротких тренировок есть. Американские рекомендации 2018 года и рекомендации ВОЗ 2020 года убрали требование заниматься минимум 10 минут подряд: в недельную норму идёт активность любой длительности. Несколько коротких отрезков за день суммируются.

Проверено: 21.12.2026.

Что предложить отметить: «ходьба 30 минут» в Amurio Sport.

Справочники для населения:
- U.S. Department of Health and Human Services, США: [Top 10 Things to Know About the Second Edition of the Physical Activity Guidelines for Americans](https://odphp.health.gov/paguidelines/second-edition/10things.aspx)
- ВОЗ, международный: [WHO guidelines on physical activity and sedentary behaviour](https://www.who.int/publications-detail-redirect/9789240015128)

## Считается ли ходьба тренировкой и может ли она заменить кардио?

Быстрая ходьба — около 5 км/ч, когда получается говорить, но не петь, — это умеренная аэробная нагрузка, и она идёт в зачёт 150 минут в неделю. Силовые упражнения она не заменяет: по рекомендациям их добавляют отдельно минимум 2 дня в неделю.

Проверено: 21.12.2026.

Что предложить отметить: «быстрая ходьба 30 минут» в Amurio Sport.

Справочники для населения:
- NHS, Великобритания: [Walking for health](https://www.nhs.uk/live-well/exercise/walking-for-health/)
- NHS, Великобритания: [Physical activity guidelines for adults aged 19 to 64](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/)

## Что эффективнее: интервальные тренировки (ВИИТ) или ровное кардио?

Интервальные тренировки повышают МПК (VO2max) немного сильнее ровного кардио и занимают меньше времени. По снижению жира разница между ними небольшая. В рекомендациях 75 минут интенсивной нагрузки приравнены к 150 минутам умеренной, поэтому выбор обычно сводится к переносимости и предпочтениям.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 20 минут» в Amurio Sport.

Справочники для населения:
- CDC, США: [Adult Activity: An Overview](https://www.cdc.gov/physical-activity-basics/guidelines/adults.html)
Научные источники:
- Milanović et al., Sports Med, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26243014/)

## Как отличить обычную мышечную боль от травмы? · вопрос о здоровье

Обычная послетренировочная боль тупая, появляется через 12–24 часа, достигает пика на 1–3 день и проходит сама. Небольшой отёк и слабость тоже бывают и при ней. На травму больше похожи резкая боль в момент движения или синяк. Если болит очень сильно, отёк большой или на ногу не опереться, нагрузку прекращают и к врачу идут срочно: NHS советует так при любом из этих признаков.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/)
- ACSM, США: [Delayed Onset Muscle Soreness (DOMS)](https://www.hsph.harvard.edu/wp-content/uploads/sites/143/2016/10/9_2015Delayed-Onset-Muscle-Soreness-doms.pdf)
Научные источники:
- Hotfiel et al., Sportverletz Sportschaden, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30537791/)

## Почему болят колени при беге или приседаниях и что делать? · вопрос о здоровье

Частая причина — «колено бегуна»: боль в передней части колена от перегрузки. Бег обычно прекращают, пока боль не пройдёт. При сильной боли или отёке колена к врачу обращаются сразу, а если несильная боль не проходит за неделю — показываются врачу или физиотерапевту.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Knee pain and other running injuries](https://www.nhs.uk/live-well/exercise/knee-pain-and-other-running-injuries/)

## Что делать при растяжении на тренировке: холод, покой, когда возвращаться? · вопрос о здоровье

В первые 2–3 дня помогают покой, холод до 20 минут каждые 2–3 часа, давящая повязка и приподнятое положение; тепло, алкоголь и массаж в это время не рекомендуются. Обычно становится легче через 2 недели, но интенсивные нагрузки вроде бега могут быть под запретом до 8 недель. Если боль сильная или улучшения нет, с этим обращаются к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/)

## Сколько повторений делать: мало с большим весом или много с лёгким?

Мышцы растут сходно и с тяжёлыми, и с лёгкими весами, если подходы выполняются близко к отказу. Максимальная сила лучше растёт с большими весами. Практичный ориентир из рекомендаций — 8–12 повторений в подходе.

Проверено: 21.12.2026.

Что предложить отметить: «присед 60 на 10» в Amurio Sport.

Справочники для населения:
- U.S. Department of Health and Human Services, США: [Top 10 Things to Know About the Second Edition of the Physical Activity Guidelines for Americans](https://odphp.health.gov/paguidelines/second-edition/10things.aspx)
Научные источники:
- Schoenfeld et al., J Strength Cond Res, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28834797/)

## Нужно ли делать подходы до отказа?

До отказа доходить не обязательно. Метаанализ не нашёл значимой разницы в росте силы и мышц между работой до отказа и остановкой чуть раньше. Достаточно доводить подход до уровня, когда ещё одно повторение далось бы с трудом.

Проверено: 21.12.2026.

Что предложить отметить: «жим 50 на 8» в Amurio Sport.

Справочники для населения:
- U.S. Department of Health and Human Services, США: [Top 10 Things to Know About the Second Edition of the Physical Activity Guidelines for Americans](https://odphp.health.gov/paguidelines/second-edition/10things.aspx)
Научные источники:
- Grgic et al., J Sport Health Sci, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33497853/)

## Как наладить режим сна и что такое гигиена сна?

Основа — ложиться и вставать в одно и то же время, включая выходные, и спать в тёмной, тихой, прохладной спальне. Днём сну помогают яркий свет и движение, вечером — спокойный час без экранов, алкоголя и плотной еды, а кофеин убирают уже после обеда. Кровать обычно советуют оставлять только для сна. Если привычки не помогли, сон плохой месяцами или днём из-за него трудно, с этим обычно идут к врачу.

Проверено: 26.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [How to fall asleep faster and sleep better (Every Mind Matters)](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/)
- CDC, США: [About Sleep](https://www.cdc.gov/sleep/about/)
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)

## Что делать, если проснулся ночью и не можешь уснуть?

Если уснуть не удаётся примерно 15–20 минут, обычно советуют встать, уйти в другую комнату и заняться чем-то спокойным при приглушённом свете, а в кровать вернуться, когда появится сонливость. Часы и телефон в это время только сильнее будят. Приём называется контролем стимулов и входит в когнитивно-поведенческую терапию бессонницы.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- Edinger et al., J Clin Sleep Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33164742/)

## Чем опасен хронический недосып для здоровья?

Дело именно в постоянном недосыпе, а не в одной плохой ночи. Если сна регулярно меньше 7 часов, страдают внимание, память и иммунитет, а со временем это сказывается на давлении, сердце, весе, уровне сахара и настроении.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHLBI (NIH), США: [How Sleep Affects Your Health (Sleep Deprivation and Deficiency)](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects)
Научные источники:
- Watson et al., Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)

## Когда бессонница считается хронической и как её лечат? · вопрос о здоровье

Хронической бессонницу считают, когда трудности со сном бывают не реже 3 ночей в неделю на протяжении 3 месяцев и дольше и сказываются на дневном самочувствии. Первая линия лечения — когнитивно-поведенческая терапия бессонницы (КПТ-Б), а не снотворные. К врачу обычно идут, если смена привычек не помогает или это тянется месяцами.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- Qaseem et al., Ann Intern Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27136449/)

## Почему просыпаюсь в 3–4 часа ночи или задолго до будильника? · вопрос о здоровье

Во второй половине ночи сон более поверхностный, поэтому разбудить могут стресс, алкоголь накануне, шум, свет, жара или позывы в туалет; с возрастом сон к тому же сдвигается на более раннее время. Если ранние пробуждения длятся неделями, а с ними подавленность или тревога, с этим обычно идут к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
- National Institute on Aging (NIH), США: [Sleep and Older Adults](https://www.nia.nih.gov/health/sleep/sleep-and-older-adults)

## Какая температура, свет и шум в спальне лучше для сна?

Лучше всего спится в прохладной, тёмной и тихой комнате; чаще всего называют примерно 16–20 °C. Жара и духота делают сон более поверхностным и прерывистым. Свет и шум вызывают короткие пробуждения, даже если их не помнишь, поэтому в ход идут плотные шторы, маска и беруши.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [How to fall asleep faster and sleep better (Every Mind Matters)](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/)
Научные источники:
- Okamoto-Mizuno, Mizuno, J Physiol Anthropol, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22738673/)

## Можно ли принимать снотворные и вызывают ли они привыкание? · вопрос о здоровье

Снотворные назначает врач, обычно коротким курсом в несколько дней или недель. При длительном приёме они действуют слабее, может появиться зависимость, а днём бывает сонливость. Безрецептурные антигистаминные средства тоже не рассчитаны на постоянный приём, а при хронической бессоннице сначала рекомендуют КПТ-Б.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- Qaseem et al., Ann Intern Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27136449/)

## Что такое фазы сна и сколько нужно глубокого сна?

Сон идёт циклами по 80–100 минут, за ночь их 4–6: лёгкий сон, глубокий медленный и быстрый (REM). У взрослых на глубокий сон приходится примерно 10–20% ночи, на быстрый — 20–25%, с возрастом глубокого становится меньше. Отдельной нормы в минутах нет, ориентирами служат общая длительность сна и самочувствие днём.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NINDS (NIH), США: [Brain Basics: Understanding Sleep](https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep)
- NHLBI (NIH), США: [How Sleep Works: Sleep Phases and Stages](https://www.nhlbi.nih.gov/health/sleep/stages-of-sleep)

## Насколько точны трекеры сна в часах и браслетах?

Часы и браслеты неплохо оценивают общее время сна, но часто его завышают: спокойное лежание засчитывается как сон. Фазы, особенно глубокий сон, они определяют заметно хуже лабораторной полисомнографии. Тенденции за недели и собственное самочувствие говорят больше, чем оценка одной ночи.

Проверено: 21.12.2026.

Научные источники:
- Khosla et al., J Clin Sleep Med, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29734997/)
- de Zambotti et al., Med Sci Sports Exerc, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30789439/)

## Правда ли, что от недосыпа чаще болеешь?

Во сне иммунная система вырабатывает защитные белки и формирует иммунную память, и при недосыпе эта работа ослабевает. В исследованиях люди, спавшие меньше 6 часов, заболевали простудой после контакта с вирусом в несколько раз чаще тех, кто спал 7 часов и больше. Ответ на прививки при недосыпе тоже слабее.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHLBI (NIH), США: [How Sleep Affects Your Health (Sleep Deprivation and Deficiency)](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects)
Научные источники:
- Besedovsky, Lange, Haack, Physiol Rev, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30920354/)

## Почему ночью часто встаю в туалет? · вопрос о здоровье

Один подъём за ночь обычно считается нормой, особенно с возрастом. Чаще будят вечернее питьё, алкоголь и кофеин, мочегонные лекарства. Если подъёмов много, есть жжение, сильная жажда или отёки, с этим обычно идут к врачу: он поможет найти причину.

Проверено: 21.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Urinating more at night](https://medlineplus.gov/ency/article/003141.htm)
- NHS, Великобритания: [Urinary incontinence](https://www.nhs.uk/conditions/urinary-incontinence/)

## Вредно ли спать слишком много, больше 9–10 часов?

После болезни, недосыпа или больших нагрузок спать дольше нормально. Если же сон постоянно дольше 9 часов, это чаще не причина нездоровья, а его признак: так бывает из-за плохого качества сна, подавленности, щитовидной железы или лекарств. Тогда об этом обычно говорят с врачом.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Научные источники:
- Watson et al., Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)
- Cappuccio et al., Sleep, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20469800/)

## Как пережить день после бессонной ночи и можно ли за руль?

Помогают яркий свет, движение, умеренная доза кофеина в первой половине дня и короткий сон на 15–20 минут; вечером помогает лечь чуть раньше обычного, но не отсыпаться весь день. За руль после такой ночи не садятся: 17–18 часов без сна ухудшают реакцию примерно как 0,5 промилле алкоголя, сутки — как 1 промилле. Кофе маскирует сонливость ненадолго и не возвращает внимание полностью.

Проверено: 23.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHTSA, США: [Drowsy Driving: Avoid Falling Asleep Behind the Wheel](https://www.nhtsa.gov/risky-driving/drowsy-driving)
Научные источники:
- Williamson AM, Feyer AM. Moderate sleep deprivation produces impairments in cognitive and motor performance equivalent to legally prescribed levels of alcohol intoxication. Occupational and Environmental Medicine, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10984335/)

## Как курение, вейп и никотин влияют на сон?

Никотин — стимулятор: он повышает пульс и уровень бодрствования, поэтому курильщики дольше засыпают, спят более поверхностно и чаще просыпаются. Ощущение, что сигарета успокаивает, — это снятие начинающейся ломки. В первые недели после отказа сон может временно ухудшиться, потом обычно улучшается.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://www.cdc.gov/sleep/about/)
Научные источники:
- Jaehne et al., Sleep Med Rev, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19345124/)

## Почему вечером и ночью хочется двигать ногами (синдром беспокойных ног)? · вопрос о здоровье

Синдром беспокойных ног — это неприятные ощущения и сильное желание двигать ногами в покое вечером и ночью, которые проходят при движении. Его связывают, например, с нехваткой железа, беременностью и некоторыми лекарствами; усиливают кофеин, алкоголь и никотин. Если это мешает спать, с этим обычно идут к врачу: часто проверяют ферритин.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Restless legs syndrome](https://www.nhs.uk/conditions/restless-legs-syndrome/)
- NINDS (NIH), США: [Restless Legs Syndrome](https://www.ninds.nih.gov/health-information/disorders/restless-legs-syndrome)

## Почему сильно потею ночью? · вопрос о здоровье

Ночью чаще всего потеют из-за жаркой комнаты, тёплого одеяла, алкоголя или острой еды вечером. Другие причины — менопауза, тревога, некоторые лекарства (например, антидепрессанты), низкий сахар крови, инфекции. Если бельё промокает регулярно или есть температура, кашель или необъяснимая потеря веса, это вопрос к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Night sweats](https://www.nhs.uk/symptoms/night-sweats/)
Научные источники:
- Mold et al., J Am Board Fam Med, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23136329/)

## Почему снятся кошмары и что с этим делать? · вопрос о здоровье

Кошмары чаще появляются при стрессе, тревоге, недосыпе, после алкоголя и травмирующих событий, а также от некоторых лекарств. Помогают регулярный режим, меньше алкоголя и спокойный вечер. Если кошмары частые или связаны с пережитой травмой, с этим работают врач или психотерапевт: есть действующие методы, например репетиция образов.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Night terrors and nightmares](https://www.nhs.uk/conditions/night-terrors/)
Научные источники:
- Morgenthaler et al., J Clin Sleep Med, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29852917/)

## В какой позе лучше спать?

Единой лучшей позы нет: подходит та, в которой высыпаешься и ничего не болит. На спине сильнее храп и апноэ, поэтому при них обычно советуют спать на боку. При изжоге помогают левый бок и приподнятое изголовье, а беременным после 28 недель советуют засыпать на боку.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Snoring](https://www.nhs.uk/symptoms/snoring/)
Научные источники:
- Ravesloot et al., Sleep Breath, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22441662/)

## Как отличить плохое настроение и усталость от депрессии? · вопрос о здоровье · нужна проверка специалистом

Обычное плохое настроение короче и проходит само. О депрессии говорят, когда подавленность, безразличие или отсутствие радости держатся большую часть дня почти каждый день дольше двух недель и сказываются на работе, общении и быте; часто вместе с этим хуже сон и аппетит и нет сил. Определяет это врач, и с таким состоянием обычно идут к нему.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Symptoms – Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/symptoms/)

## Как хронический стресс влияет на здоровье и тело? · нужна проверка специалистом

Короткий стресс мобилизует и сам по себе не вреден. Затяжной мешает сну и сказывается на самочувствии: бывают головная боль, напряжение в теле, проблемы с животом, выше давление, а со временем может стать больше тревоги и подавленности. Обычно помогают регулярный сон, движение, еда без пропусков, меньше кофеина, дыхательные упражнения и общение с близкими.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- National Institute of Mental Health (NIMH), США: [I'm So Stressed Out! Fact Sheet](https://www.nimh.nih.gov/health/publications/so-stressed-out-fact-sheet)

## Что такое выгорание и как отличить его от обычной усталости? · нужна проверка специалистом

По определению ВОЗ выгорание — результат хронического рабочего стресса, с которым не удалось справиться; это не болезнь, а «профессиональный феномен», и относится оно только к работе. У него три признака: истощение, отстранённость или цинизм по отношению к работе и падение отдачи. Обычная усталость проходит после отдыха, выгорание с отдыхом не уходит.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- ВОЗ, международная: [Burn-out an «occupational phenomenon»: International Classification of Diseases](https://www.who.int/news/item/28-05-2019-burn-out-an-occupational-phenomenon-international-classification-of-diseases)

## Что такое паническая атака и что делать во время неё? · вопрос о здоровье · нужна проверка специалистом

Паническая атака — внезапный приступ сильного страха: сердцебиение, нехватка воздуха, дрожь, пот, головокружение. Чаще всего она длится 5–20 минут и, хотя ощущения очень сильные, не опасна. Во время приступа обычно помогает остаться на месте, медленно и глубоко дышать и напоминать себе, что это пройдёт. Если давит или болит в груди и это не проходит, сразу вызывают скорую.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Panic disorder](https://www.nhs.uk/mental-health/conditions/panic-disorder/)
- NHS, Великобритания: [Chest pain](https://www.nhs.uk/symptoms/chest-pain/)

## Почему осенью и зимой падают настроение и энергия? · вопрос о здоровье · нужна проверка специалистом

Зимой меньше дневного света, а он влияет на мелатонин, серотонин и внутренние часы, поэтому многим больше хочется спать и есть, а настроение и энергия падают. Обычно помогают дневной свет и прогулки каждый день, движение и регулярный сон. Если сильный спад повторяется каждую зиму, с ним обычно идут к врачу: у такого спада есть название, сезонное аффективное расстройство, и лечение, например светотерапия.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Seasonal affective disorder (SAD)](https://www.nhs.uk/mental-health/conditions/seasonal-affective-disorder-sad/)

## Как менструальный цикл влияет на настроение и энергию? · вопрос о здоровье · нужна проверка специалистом

В последние недели перед месячными у многих появляются перепады настроения, раздражительность, тревожность, усталость и проблемы со сном; с началом месячных это обычно проходит. Облегчают состояние регулярное движение, полноценная еда, достаточный отдых и спокойные практики вроде йоги. Если подавленность в эти дни очень сильная, с ней обычно идут к врачу: у такой формы есть название, предменструальное дисфорическое расстройство (ПМДР).

Проверено: 21.12.2026.

Справочники для населения:
- NHS 111 Wales, Великобритания (Уэльс): [Premenstrual syndrome](https://111.wales.nhs.uk/encyclopaedia/p/article/premenstrualsyndrome)

## Почему трудно сосредоточиться и вредит ли многозадачность? · нужна проверка специалистом

Мозг не делает две сложные задачи одновременно, а переключается между ними. Каждое переключение стоит времени и ошибок, и за день это складывается. Сосредоточиться легче, когда работаешь блоками над одной задачей, а уведомления выключены и телефон вне поля зрения.

Проверено: 23.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- American Psychological Association (APA), США: [Multitasking: Switching costs](https://www.apa.org/topics/research/multitasking)
Научные источники:
- Rubinstein et al., J Exp Psychol Hum Percept Perform, 2001. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11518143/)

## Что такое «туман в голове» и отчего он бывает? · вопрос о здоровье · нужна проверка специалистом

«Туман в голове» — не диагноз, а общее название для замедленного мышления, забывчивости и трудностей с концентрацией; по ощущению он похож на недосып или стресс. Он часто бывает при недосыпе, стрессе, тревоге и депрессии, после инфекций, в том числе COVID-19, и в менопаузу. Обычно он проходит; помогают сон, меньше алкоголя и умение беречь силы.

Проверено: 21.12.2026.

Справочники для населения:
- NHS inform, Великобритания (Шотландия): [Long COVID: Brain fog](https://www.nhsinform.scot/long-term-effects-of-covid-19-long-covid/signs-and-symptoms/long-covid-brain-fog/)

## Может ли нехватка витамина B12 вызывать усталость и плохое настроение? · вопрос о здоровье · нужна проверка специалистом

Нехватка B12 вызывает малокровие со слабостью и усталостью, а ещё онемение и покалывание в руках и ногах, ухудшение памяти и подавленность. Чаще она бывает у веганов и вегетарианцев, у людей старшего возраста и у тех, кто долго принимает метформин или лекарства от изжоги. Уровень B12 проверяют анализом крови.

Проверено: 21.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Vitamin B12 — Consumer Fact Sheet](https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/)

## Стоит ли бросить кофе или пить его меньше?

Европейское агентство EFSA считает безопасными для здоровых взрослых до 400 мг кофеина в день, это около 4 чашек фильтр-кофе по 200 мл. Тем, кто хочет пить меньше, FDA рекомендует сокращать постепенно: после резкого отказа бывают головная боль и вялость.

Проверено: 24.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- EFSA, ЕС: [Caffeine (topic)](https://www.efsa.europa.eu/en/topics/topic/caffeine) — подтверждает частично
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much)
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)

## Что помогает при тревоге? · нужна проверка специалистом

При тревоге помогает медленное дыхание: вдох примерно на 5 счётов и такой же выдох, 3–5 минут. Помогает и прогулка. Если с тревогой трудно справляться или она мешает работать, спать или общаться, это повод обратиться к врачу или психологу.

Проверено: 26.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Anxiety, fear and panic](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anxiety-fear-panic) — подтверждает частично
Научные источники:
- Fincham GW, et al., Scientific Reports, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36624160/)

## Как взбодриться утром?

Утром бодрят дневной свет и движение: по данным NHS, сил прибавляет даже прогулка на 15 минут. Умывание тоже снимает сонливость, но слабо и ненадолго.

Проверено: 22.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
Научные источники:
- Hayashi M et al. The alerting effects of caffeine, bright light and face washing after a short daytime nap. Clinical Neurophysiology, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/14652086/)

## Стоит ли бросить курить?

По данным NHS, после отказа от курения вкус, запах и дыхание улучшаются за дни и недели, а через год риск инфаркта примерно вдвое ниже, чем у курящего. После периода отвыкания тревоги и стресса становится меньше.

Проверено: 22.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Benefits of quitting smoking](https://www.nhs.uk/better-health/quit-smoking/why-quit-smoking/benefits-of-quitting-smoking)

## Как пить меньше алкоголя или бросить и когда это зависимость? · вопрос о здоровье · нужна проверка специалистом

ВОЗ говорит, что безопасной дозы алкоголя нет: риск растёт с количеством. Чтобы пить меньше, NHS советует заранее решить, сколько, брать бокал поменьше, чередовать алкоголь с водой и оставлять несколько дней в неделю без него. О зависимости говорят, когда трудно остановиться, выпить тянет с самого утра, а без алкоголя появляются дрожь, пот и тревога. Если при этом человека сильно трясёт, он путается, видит то, чего нет, или начались судороги, звонят 112. Резко бросать при зависимости опасно, поэтому сначала обычно идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- ВОЗ (Европейское бюро), международная: [No level of alcohol consumption is safe for our health](https://www.who.int/europe/news/item/04-01-2023-no-level-of-alcohol-consumption-is-safe-for-our-health)
- NHS, Великобритания: [Tips on cutting down on alcohol](https://www.nhs.uk/live-well/alcohol-advice/tips-on-cutting-down-alcohol/)
- NHS, Великобритания: [Alcohol-use disorder](https://www.nhs.uk/conditions/alcohol-use-disorder/)
- CDC, США: [Getting Started with Drinking Less](https://www.cdc.gov/drink-less-be-your-best/getting-started-with-drinking-less/)
- MedlinePlus (National Library of Medicine), США: [Alcohol Use Disorder (AUD)](https://medlineplus.gov/alcoholusedisorderaud.html)
- NHS, Великобритания: [Alcohol support](https://www.nhs.uk/live-well/alcohol-advice/alcohol-support/)

## Что делать, если тяжело на душе или плохое настроение? · вопрос о здоровье · нужна проверка специалистом

По данным NHS, плохое настроение бывает у большинства людей и часто проходит за несколько дней или недель. Помогают сон, движение, регулярная еда и разговор с тем, кому доверяешь. Если оно держится дольше двух недель или справляться трудно, это повод обратиться к врачу.

Проверено: 22.12.2026.

Справочники для населения:
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)

## Что делать, если переедаешь? · вопрос о здоровье · нужна проверка специалистом

По данным NHS, если человек регулярно съедает много за короткое время и не может остановиться, хотя уже сыт, это может быть расстройство пищевого поведения. Оно лечится: помогают психотерапия и программы самопомощи с поддержкой специалиста. С этим обращаются к врачу.

Проверено: 22.12.2026.

Справочники для населения:
- NHS, Великобритания: [Binge eating disorder](https://www.nhs.uk/mental-health/conditions/binge-eating/overview/)

## Рвота, которую вызывают после еды · вопрос о здоровье · нужна проверка специалистом

По данным NHS, если человек вызывает у себя рвоту, чтобы избавиться от съеденного, это может быть признаком булимии. Она лечится. NHS рекомендует обратиться к врачу, даже если есть только часть признаков.

Проверено: 22.12.2026.

Справочники для населения:
- NHS, Великобритания: [Bulimia](https://www.nhs.uk/mental-health/conditions/bulimia/)

## Что делать, если много куришь? · вопрос о здоровье

По данным NHS, бросить курить легче с планом и поддержкой, чем на одной силе воли: с помощью специалиста шансов втрое больше. Тягу уменьшают средства с никотином, например пластыри и жвачка; подобрать их поможет врач или фармацевт. Через год без сигарет риск инфаркта примерно вдвое ниже, чем у курящего.

Проверено: 22.12.2026.

Справочники для населения:
- NHS, Великобритания: [Ready to quit smoking](https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/)
- NHS, Великобритания: [Benefits of quitting smoking](https://www.nhs.uk/better-health/quit-smoking/why-quit-smoking/benefits-of-quitting-smoking)

## Считаются ли кофе и чай в норму воды?

Считаются: NHS засчитывает в дневное питьё воду, чай, кофе, молоко и напитки с малым количеством сахара. Воду из организма кофе заметно не выводит: в опыте с 50 мужчинами, привыкшими к кофе, четыре чашки в день поддерживали водный баланс не хуже воды. Если чай и кофе мешают спать или усиливают тревожность, часть питья удобнее заменить водой: в ней нет кофеина и калорий.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Water, drinks and hydration](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
Научные источники:
- Killer et al., PLoS One, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24416202/)

## За сколько часов выводится алкоголь?

Алкоголь выводится примерно за час на каждые 10 мл чистого спирта: такой ориентир для среднего взрослого даёт NHS. Бокал вина 175 мл или бутылка пива 0,33 л — это примерно 2 часа, бутылка вина — около 10. Это среднее, а не расчёт для поездки за рулём: скорость зависит от пола, возраста, веса и печени. Кофе и еда её не прибавляют, поэтому утром после застолья алкоголь в крови ещё может быть.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Alcohol units](https://www.nhs.uk/live-well/alcohol-advice/calculating-alcohol-units/)
- Cleveland Clinic, США: [How Long Does Alcohol Stay in Your System?](https://health.clevelandclinic.org/how-long-does-alcohol-stay-in-your-system) — подтверждает частично

## Вреден ли вейп и стоит ли его бросать?

Вейп не безвреден, хотя вреда от него меньше, чем от сигарет: так считает NHS. В паре меньше ядовитых веществ, но никотин вызывает сильную зависимость, а последствия долгого употребления пока не известны. Самое здоровое, по NHS, не курить и не парить. Некурящим и подросткам вейп не советуют совсем, а тем, кто перешёл на него с сигарет, — со временем бросить и его.

Проверено: 23.12.2026.

Справочники для населения:
- NHS (Better Health), Великобритания: [Vaping to quit smoking](https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/vaping-to-quit-smoking/)

## Вреден ли кальян?

Кальян вреден так же, как другие способы курить, пишет NHS. Вода дым не очищает: в нём, как и в сигаретном, есть угарный газ и вещества, от которых со временем растёт риск серьёзных болезней.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Paan, bidi and shisha](https://www.nhs.uk/live-well/quit-smoking/paan-bidi-and-shisha-risks/)

## Влияет ли поздний отход ко сну на вес?

Связь позднего отхода ко сну с весом есть, но причина до конца не доказана. В исследовании 136 тысяч человек из 26 стран сравнивали с теми, кто ложится с 8 до 10 вечера. У ложившихся после полуночи шансы на ожирение были выше примерно в 1,2 раза, а у ложившихся в 2–6 утра — в 1,35 раза, даже с учётом длительности сна. Возможное объяснение — еда: в небольшом исследовании поздно ложившиеся ели больше после восьми вечера, и с весом были связаны именно эти калории, а не сам поздний час.

Проверено: 26.12.2026.

Научные источники:
- Tse et al., JAMA Netw Open, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34190997/)
- Chaput et al., Appl Physiol Nutr Metab, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33054339/)
- Baron et al., Obesity, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21527892/)

## Как распознать инсульт? · вопрос о здоровье · нужна проверка специалистом

Главные признаки инсульта появляются внезапно: опускается одна сторона лица, слабеет или немеет рука, речь становится невнятной. Бывают и другие: онемение половины тела, резкое ухудшение зрения, спутанность, головокружение, очень сильная головная боль. При любом таком признаке сразу звоните в скорую, даже если всё уже прошло. За руль садиться нельзя, нужен врач как можно быстрее.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Symptoms of a stroke](https://www.nhs.uk/conditions/stroke/symptoms/)

## Что делать при пищевом отравлении? · вопрос о здоровье · нужна проверка специалистом

Отравление обычно проходит само в течение недели, и главное — не допустить обезвоживания. Если после сырого или недоготовленного мяса ничего не беспокоит, обычно просто наблюдают: признаки чаще появляются в первые часы или дни. При рвоте и поносе NHS советует отдыхать, пить много жидкости маленькими глотками и есть, когда захочется, а сок и газировку убрать: они могут усилить понос. К врачу обращаются срочно, если рвота длится дольше 2 дней, понос дольше 7, жидкость не удерживается или в стуле кровь. Скорая нужна при рвоте с кровью, внезапной сильной боли в животе или голове, спутанности и затруднённом дыхании.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Food poisoning](https://www.nhs.uk/conditions/food-poisoning/)
- National Capital Poison Center, США: [Dangers Associated With Eating Raw Meat and Poultry](https://www.poison.org/articles/raw-meat)

## Голова болит несколько дней: когда к врачу? · вопрос о здоровье · нужна проверка специалистом

Голова обычно болит от простуды, стресса, алкоголя, нехватки воды, пропуска еды и слишком частого приёма обезболивающих, и чаще всего такая боль проходит сама. Если она держится несколько дней, усиливается или возвращается, с ней обычно идут к врачу, а если вместе с ней рвота или что-то со зрением, то сразу. Скорую вызывают, если боль началась внезапно и очень сильная, за последние 3 месяца был удар головой, слабеет или немеет тело, трудно говорить, пропало зрение, очень высокая температура или скованная шея. Так советует NHS.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Headaches](https://www.nhs.uk/symptoms/headaches/)

## Болит живот после еды: когда к врачу? · вопрос о здоровье · нужна проверка специалистом

Боль в животе после еды часто бывает по простым причинам: газы, несварение, запор, кишечная инфекция или непереносимость какого-то продукта. Найти такой продукт помогает дневник еды и самочувствия. Если боль, вздутие или несварение не проходят или повторяются, с ними обычно идут к врачу, а если боль вдруг стала намного сильнее, в стуле есть кровь, рвота или понос не проходят несколько дней, то сразу. Скорую вызывают, если боль началась внезапно и сильная, есть рвота с кровью, много крови в стуле, чёрный липкий стул или трудно дышать. Так советует NHS.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Stomach ache](https://www.nhs.uk/symptoms/stomach-ache/)
- NHS, Великобритания: [Food intolerance](https://www.nhs.uk/conditions/food-intolerance/)

## Почему вздувает живот и что помогает? · вопрос о здоровье · нужна проверка специалистом

Обычно вздутие дают газы: от газированных напитков, капусты, фасоли и чечевицы, проглоченного воздуха, а ещё запор и непереносимость продуктов. По советам NHS помогают движение, вода, небольшие порции почаще и еда без спешки, с закрытым ртом. Если вздутие бывает часто, не проходит после смены питания, вместе с ним уходит вес или появляется кровь в стуле, это повод пойти к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Bloating](https://www.nhs.uk/symptoms/bloating/)

## Что помогает при запоре? · вопрос о здоровье · нужна проверка специалистом

Чаще всего помогают клетчатка, вода и движение. NHS называет овсянку, отруби, семена льна и фрукты с сорбитом: яблоки, абрикосы, виноград, изюм, клубнику, малину. Чернослив тоже помогает: в опыте с 40 людьми он сработал лучше, чем псиллиум, клетчатка из семян подорожника. Клетчатку прибавляют постепенно, а в туалет ходят в одно и то же время, не откладывая. Результат бывает через несколько дней, иногда через недели. Если не помогает, запор повторяется, есть кровь в стуле или уходит вес, с этим обычно идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Constipation](https://www.nhs.uk/conditions/constipation/)
Научные источники:
- Attaluri et al., Aliment Pharmacol Ther, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21323688/)

## Как понять, что не переносишь лактозу? · вопрос о здоровье · нужна проверка специалистом

Лактоза — это молочный сахар. На её непереносимость похоже, если через несколько минут или часов после молочного болит или урчит живот, появляются вздутие, газы, понос или тошнота. Многие спокойно переносят около 12 г лактозы, это примерно стакан молока, а в йогурте и твёрдом сыре её меньше, пишет институт NIDDK (США). Есть и безлактозное молоко. Подтверждает непереносимость врач. Совсем исключать молочное без врача или диетолога NHS не советует. Отёк губ, языка или горла после еды — это уже аллергия, нужна скорая.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Lactose intolerance](https://www.nhs.uk/conditions/lactose-intolerance/)
- NIDDK, США: [Eating, Diet, & Nutrition for Lactose Intolerance](https://www.niddk.nih.gov/health-information/digestive-diseases/lactose-intolerance/eating-diet-nutrition)

## Что значат цифры в анализе крови? · вопрос о здоровье · нужна проверка специалистом

Цифру из анализа читает врач: он сопоставляет её с самочувствием, болезнями в семье и другими данными. Я анализы не расшифровываю. Полезно знать одно: норма напечатана на бланке рядом с результатом, и у разных лабораторий она разная, поэтому сравнивают только со своим бланком. Выход за границы не всегда означает болезнь, а на результат влияют еда, лекарства, добавки и тяжёлая тренировка накануне.

Проверено: 23.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [How to Understand Your Lab Results](https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/)

## Можно ли пить ибупрофен с алкоголем? · вопрос о здоровье · нужна проверка специалистом

NHS не советует много алкоголя вместе с ибупрофеном: это повышает риск побочных эффектов. Безопасно ли сочетание именно для человека, зависит от его здоровья и других лекарств: на это ответит врач или фармацевт. Это правило только об ибупрофене. У других таблеток свои запреты на алкоголь, они указаны в инструкции.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Ibuprofen for adults](https://www.nhs.uk/medicines/ibuprofen-for-adults/)

## Что делать, если забыл выпить таблетку? · вопрос о здоровье · нужна проверка специалистом

Пропущенную таблетку обычно пьют, как только вспомнили, а если скоро следующая, её пропускают: двойную дозу не принимают, если так не сказал врач. Опоздание до двух часов для большинства лекарств допустимо. У части лекарств порядок другой: он есть в инструкции, а если её нет или неясно, спрашивают фармацевта или врача. Особенно важно спросить сразу, если это лекарство от болезни Паркинсона, от судорог, для разжижения крови, инсулин, противозачаточные, снотворное, препарат от рака, после пересадки органа или тот, что принимают раз в неделю. Если не вспомнить, выпита ли таблетка, вторую на всякий случай не пьют.

Проверено: 28.12.2026.

Справочники для населения:
- NHS Specialist Pharmacy Service, Великобритания: [Advising on missed or delayed doses of medicines](https://sps.nhs.uk/articles/advising-on-missed-or-delayed-doses-of-medicines/)
- Poison Control, США: [Double dosing: What to do if you take too much](https://www.poison.org/articles/medication-errors-double-dosing)
- NHS, Великобритания: [Bisoprolol: a beta blocker medicine for blood pressure and heart conditions](https://www.nhs.uk/medicines/bisoprolol/)
- NHS, Великобритания: [Zopiclone: a medicine used to treat insomnia](https://www.nhs.uk/medicines/zopiclone/)
- NHS, Великобритания: [Methotrexate: a medicine to treat autoimmune conditions and cancer](https://www.nhs.uk/medicines/methotrexate/)
- NHS, Великобритания: [Semaglutide: a medicine to manage type 2 diabetes or treat obesity](https://www.nhs.uk/medicines/semaglutide/)

## Можно ли пить кофе и молоко с антибиотиками? · вопрос о здоровье · нужна проверка специалистом

Можно ли кофе и молоко, зависит от антибиотика, поэтому точный ответ — в инструкции или у врача и фармацевта. Молочное и напитки с кальцием мешают усвоиться некоторым препаратам: например, с ципрофлоксацином NHS советует разносить их минимум на 2 часа, а саму таблетку запивать водой. О кофе и чае у каждого препарата сказано отдельно.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Ciprofloxacin](https://www.nhs.uk/medicines/ciprofloxacin/)

## Тёмная моча после тяжёлой тренировки: что это? · вопрос о здоровье · нужна проверка специалистом

Моча темнеет и просто от нехватки воды. Но если после нагрузки она цвета чая или колы, мышцы болят сильнее обычного или появилась необычная слабость, к врачу обращаются сразу, хватает и одного признака: нагрузка могла оказаться для мышц слишком большой, врачи называют это рабдомиолизом. Признаки появляются через несколько часов или даже дней, а отличить одно от другого можно только по анализу крови. CDC (США) советует не ждать: раннее лечение помогает.

Проверено: 26.12.2026.

Справочники для населения:
- CDC / NIOSH, США: [Signs and Symptoms of Rhabdomyolysis](https://www.cdc.gov/niosh/rhabdo/signs-symptoms/index.html)
- CDC / NIOSH, США: [About Rhabdomyolysis](https://www.cdc.gov/niosh/rhabdo/about/index.html)

## Можно ли запивать железо кофе или чаем? · вопрос о здоровье

Железо обычно пьют отдельно от кофе и чая: они заметно мешают ему усвоиться. В опыте с женщинами с дефицитом железа кофе вместе с таблеткой снизил усвоение вдвое, а витамин C, наоборот, поднял его примерно на треть. В другом исследовании кофе за час до еды не мешал, а через час после неё мешал так же, как за едой. Так что часа после еды или таблетки может не хватить. Запивают железо водой, пишет NHS. Нужно ли оно и сколько, решает врач по анализу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Ferrous fumarate](https://www.nhs.uk/medicines/ferrous-fumarate/) — подтверждает частично
Научные источники:
- von Siebenthal et al., Am J Hematol, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37357807/)
- Morck et al., Am J Clin Nutr, 1983. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/6402915/)

## Когда пить витамин D: утром или вечером?

Время суток не так важно, как еда: витамин D растворяется в жире и лучше усваивается с приёмом пищи, где есть немного жира. Так пишет Национальный институт здоровья США (NIH), утро или вечер он не выделяет. Удобнее всего привязать его к завтраку или ужину, чтобы не забывать.

Проверено: 23.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Vitamin D: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/VitaminD-Consumer/)

## Когда лучше пить магний? · вопрос о здоровье

Лучшего времени суток для магния справочник Национального института здоровья США (NIH) не называет: подходит час, который легко не забыть. Для лечения нехватки служба NHS советует пить его во время еды и делить на несколько приёмов, а в остальных случаях время и доза написаны в инструкции. Большие дозы добавок дают понос и тошноту. С некоторыми антибиотиками и лекарствами от остеопороза магний разносят на несколько часов: это подскажет врач или фармацевт.

Проверено: 26.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Magnesium: Fact Sheet for Health Professionals](https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/)
- NHS SPS, Великобритания: [Treating acute hypomagnesaemia in adults](https://sps.nhs.uk/articles/treating-acute-hypomagnesaemia-in-adults/)

## Когда лучше пить омега-3? · вопрос о здоровье

Омегу-3 обычно пьют с едой, в которой есть жир. Особого времени суток Национальный институт здоровья США (NIH) не называет. В опыте с рыбьим жиром омега-3 (EPA) из обычной формы усваивалась за жирной едой на 90 % вместо 69 %, а из этиловых эфиров — втрое лучше, чем за нежирной. Бывают рыбный привкус, изжога, тошнота. Если человек принимает лекарства, разжижающие кровь, об омега-3 сначала говорят с врачом.

Проверено: 23.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Omega-3 Fatty Acids: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/Omega3FattyAcids-Consumer/) — подтверждает частично
Научные источники:
- Lawson & Hughes. Biochem Biophys Res Commun, 1988. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/2847723/)

## Нужны ли BCAA?

BCAA большинству не нужны: те же аминокислоты уже есть в мясе, рыбе, яйцах, молочном, бобовых и обычном протеине. Национальный институт здоровья США (NIH) пишет, что хороших доказательств мало: на выносливость BCAA почти не влияют, а для роста мышц неясно, дают ли они больше, чем достаточно белка в еде.

Проверено: 23.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Dietary Supplements for Exercise and Athletic Performance](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-Consumer/)
Научные источники:
- Wolfe. J Int Soc Sports Nutr, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28852372/)
- Plotkin et al., Int J Sport Nutr Exerc Metab, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33741748/)

## Есть ли смысл пить коллаген?

Для мышц коллаген слабее обычного белка: в обзоре 15 исследований строительство мышечного белка с ним шло не быстрее, чем с полноценным белком. Больше данных по суставам: вместе с тренировками у части людей боль уменьшалась, но исследования небольшие. На кожу он, судя по обзору 23 исследований, не действует: улучшения были в опытах на деньги фармкомпаний, а в остальных их не нашли. Порошок можно добавлять в кофе, коктейли и смузи, пишет Cleveland Clinic.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Should You Add Collagen Supplements to Your Skin Care Routine?](https://health.clevelandclinic.org/collagen-supplements) — подтверждает частично
Научные источники:
- Khatri et al., Amino Acids, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34491424/)
- Myung & Park. Am J Med, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40324552/)

## Помогает ли тёплое молоко заснуть?

Тёплое молоко помогает скорее как приятная привычка, чем как снотворное. Sleep Foundation пишет, что исследований мало, а триптофана и мелатонина в стакане молока, вероятно, слишком мало, чтобы усыпить. Зато спокойный вечерний ритуал, который повторяется каждый день, помогает организму настроиться на сон, и молоко может быть его частью.

Проверено: 23.12.2026.

Справочники для населения:
- Sleep Foundation, США: [Does Warm Milk Help You Sleep?](https://www.sleepfoundation.org/nutrition/does-warm-milk-help-you-sleep)
Научные источники:
- Komada et al., Int J Environ Res Public Health, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33339284/)

## Как делать углеводную загрузку перед забегом?

Углеводная загрузка в спортивных рекомендациях — это 8–12 г углеводов на килограмм веса в день в последние 36–48 часов перед стартом, при сниженных тренировках. Она нужна перед стартами дольше полутора часов, где кончаются запасы гликогена: это марафон, а у любителей часто и полумарафон. Перед пробежкой на 5 или 10 км хватает обычной еды. Удобны рис, макароны, картофель, хлеб, бананы. Вес за эти дни немного вырастает: вместе с гликогеном запасается вода.

Проверено: 23.12.2026.

Научные источники:
- Burke. Sports Med, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17465604/)
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)
- Burke. Sports Med, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26553488/)
- Hawley et al., Sports Med, 1997. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/9291549/)

## На сколько увеличивать бег каждую неделю?

Точной цифры нет, а у правила «не больше 10 % в неделю» доказательств мало: в опыте с 532 новичками такой план дал столько же травм, сколько обычный, примерно у каждого пятого. Важнее одна пробежка. У 5200 бегунов травм становилось больше, когда дистанция за раз превышала самую длинную за последние 30 дней больше чем на 10 %. Поэтому полезнее не удлинять рывком самую длинную пробежку.

Проверено: 23.12.2026.

Научные источники:
- Schuster Brandt Frandsen et al., Br J Sports Med, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40623829/)
- Buist et al., Am J Sports Med, 2008. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17940147/)

## Кардио делать до или после силовой?

Если важнее сила, удобнее начинать с силовой: в двух обзорах такой порядок дал больше прибавки силы ног. На рост мышц, выносливость и процент жира порядок не повлиял, так что ради похудения можно выбрать любой. Разница небольшая. Несколько минут лёгкого кардио в начале как разминка сюда не относятся.

Проверено: 23.12.2026.

Научные источники:
- Eddens et al., Sports Med, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28917030/)
- Murlasits et al., J Sports Sci, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28783467/)

## Что лучше: присед или жим ногами?

Ноги укрепляют оба, выбор зависит от цели. В 10-недельном опыте присед сильнее поднял силу в самом приседе, а в другом, 8-недельном, лучше прибавил прыжок. На равновесие заметной разницы не было. Для роста мышц обзор исследований не нашёл разницы между свободными весами и тренажёрами, поэтому подходит и то и другое, можно чередовать.

Проверено: 23.12.2026.

Научные источники:
- Rossi et al., J Sports Med Phys Fitness, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27735888/)
- Wirth et al., J Strength Cond Res, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26439782/)
- Haugen et al., BMC Sports Sci Med Rehabil, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37582807/)

## Что лучше: свободные веса или тренажёры?

По силе и росту мышц обзор 13 исследований разницы не нашёл. Сила растёт сильнее в том движении, которое человек тренирует: со штангой — в упражнениях со штангой, на тренажёре — на тренажёре. Поэтому выбирать можно по удобству и цели. Гантели, гири и штанга — всё это свободные веса, между ними тоже выбирают по удобству. С ними приходится ещё и держать равновесие, на тренажёре это почти не нужно.

Проверено: 23.12.2026.

Научные источники:
- Haugen et al., BMC Sports Sci Med Rehabil, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37582807/)
- Heidel et al., J Sports Med Phys Fitness, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34609100/)

## Что такое суперсет?

Суперсет — это два упражнения подряд почти без отдыха, а пауза только после пары. Главная выгода — время: в обзоре 19 исследований тренировка была короче, а прибавка силы и мышц такая же, как при обычных подходах. Лучше сочетаются мышцы-противоположности, например грудь и спина. Два упражнения на одну мышцу уменьшают общий объём работы. Ощущается такая тренировка тяжелее.

Проверено: 23.12.2026.

Научные источники:
- Zhang et al., Sports Med, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39903375/)
- Mang et al., J Strength Cond Res, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41118588/)

## Почему я зеваю на тренировке?

Почему на тренировке зевают, наука точно не знает. Версия о нехватке кислорода не подтвердилась: в опыте ни чистый кислород, ни лишний углекислый газ число зевков не меняли. Врачи Гарварда называют возможные объяснения: лёгким нужно лучше расправиться, мозгу — немного остыть, или это просто рефлекс. Беспокоиться, по их словам, обычно не о чем. Если зевота очень частая и держится несколько дней, клиника Кливленда советует сказать о ней врачу.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health, США: [Why do I yawn when I exercise?](https://www.harvardhealth.org/newsletter_article/by_the_way_doctor_why_do_i_yawn_when_i_exercise)
- Cleveland Clinic, США: [Yawning](https://my.clevelandclinic.org/health/articles/yawning)
Научные источники:
- Provine et al., Behav Neural Biol, 1987. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/3120687/)

## Как меньше сидеть в телефоне?

Помогают мелкие помехи: выключить лишние уведомления, сделать экран чёрно-белым, убрать соцсети с главного экрана, класть телефон на ночь подальше от кровати. В опыте такие шаги сократили экранное время почти на час в день и улучшили сон. В другом исследовании студенты три недели держались в пределах двух часов в день: стресса стало меньше, настроение лучше. Потом время быстро вернулось, поэтому помехи полезно оставлять надолго.

Проверено: 23.12.2026.

Научные источники:
- Olson et al., Int J Ment Health Addict, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35600564/)
- Pieh et al., BMC Med, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39985031/)

## Чем кефир отличается от ряженки?

Кефир и ряженка отличаются молоком и закваской. Кефир заквашивают кефирными грибками: в них вместе работают молочнокислые бактерии и дрожжи, поэтому он слегка газированный и в нём есть следы спирта. Ряженку делают из топлёного молока на молочнокислых бактериях без дрожжей, отсюда кремовый цвет и мягкий вкус. Калории зависят в основном от жирности: её удобно сравнить на упаковке.

Проверено: 23.12.2026.

Справочники для населения:
- Технический регламент ТР ТС 033/2013, Евразийский экономический союз: [О безопасности молока и молочной продукции](https://zakon.uchet.kz/rus/docs/H13EV000067)
- BZfE, Германия: [Buttermilch und Kefir](https://www.bzfe.de/presse/pressemeldungen-archiv/buttermilch-und-kefir)

## Что полезнее: кефир или молоко?

Кефир и молоко близки по составу: в обоих белок, кальций и витамины группы B, а калорийность зависит от жирности. Разница в брожении: бактерии кефира съедают часть молочного сахара, поэтому при лёгкой непереносимости лактозы он обычно переносится легче. Федеральный центр питания Германии (BZfE) считает кисломолочное хорошей частью питания для кишечника, если есть его регулярно.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Buttermilch und Kefir](https://www.bzfe.de/presse/pressemeldungen-archiv/buttermilch-und-kefir)

## Что такое булгур?

Булгур — это пшеница: зерно отваривают, сушат и дробят. Обычно берут твёрдую пшеницу, ту же, что для макарон. Он уже почти готовый, поэтому варится быстро: от десяти минут. Это цельное зерно, в порции около 5 г клетчатки. Глютен в нём есть, при целиакии он не подходит. Кускус тоже делают из твёрдой пшеницы, но это не дроблёное зерно, а слепленные с водой крупинки манки.

Проверено: 23.12.2026.

Справочники для населения:
- Whole Grains Council, США: [Bulgur](https://wholegrainscouncil.org/node/53327)
- BZfE, Германия: [Getreide-ABC: Weizen](https://www.bzfe.de/presse/pressemeldungen-archiv/getreide-abc-weizen)
- FAO/ВОЗ, Codex Alimentarius, международная: [Norme pour le couscous, CXS 202-1995](https://www.fao.org/input/download/standards/65/CXS_202f.pdf)

## Гречка — это злак?

Гречка — это семена растения из семейства гречишных, а не злак. Поэтому в ней нет глютена, хотя готовят её как крупу. Белка в сухой гречке около 11–12 г на 100 г, примерно как в пшенице, а железа и цинка столько же, сколько в пшенице и ржи. К таким же «ложным злакам» относятся киноа и амарант.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Getreide-ABC: Pseudogetreide](https://www.bzfe.de/presse/pressemeldungen-archiv/getreide-abc-pseudogetreide)
- USDA FoodData Central, США: [Buckwheat groats, roasted, dry](https://fdc.nal.usda.gov/food-details/170685/nutrients)

## Портится ли мёд?

При правильном хранении мёд практически не портится: он безопасен сколько угодно, пишет служба университета штата Миссисипи. Если он загустел и засахарился, это нормально: банку ставят в тёплую воду, и мёд снова становится жидким. Держат его закрытым, в сухом прохладном месте, не в холодильнике. Пена или запах спирта — признак, что мёд забродил и его пора выбросить. Детям до года мёд не дают.

Проверено: 23.12.2026.

Справочники для населения:
- Mississippi State University Extension, США: [Does Honey Go Bad?](https://extension.msstate.edu/blog/does-honey-go-bad)
- NHS, Великобритания: [Foods to avoid giving babies and young children](https://www.nhs.uk/baby/weaning-and-feeding/foods-to-avoid-giving-babies-and-young-children/)

## Сколько хранится творог?

Открытый творог Минздрав Канады советует съесть за 3 дня. Служба университета Колорадо пишет про 5–7 дней в холодильнике, но не уточняет, открыта ли упаковка. До вскрытия ориентир — дата на упаковке и холодильник с 2–4 °C. Мягкий сыр и творог с плесенью выбрасывают целиком, советует Минсельхоз США: она проникает вглубь, даже если сверху видно одно пятнышко. Замораживать творог Минздрав Канады не советует, а в Колорадо пишут, что до месяца можно, но консистенция станет другой.

Проверено: 26.12.2026.

Справочники для населения:
- Health Canada, Канада: [Safe food storage](https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-food-storage.html)
- Colorado State University Extension, США: [Food Storage for Safety and Quality](https://extension.colostate.edu/resource/food-storage-for-safety-and-quality)
- USDA FSIS, США: [Molds on Food: Are They Dangerous?](https://www.fsis.usda.gov/sites/default/files/media_file/2021-02/Molds_on_Food.pdf)

## Помидор — это ягода, а арахис — боб?

По ботанике помидор и правда ягода, а арахис — боб, только кухня считает по-своему. Для ботаника плод — это то, что развилось из завязи цветка, поэтому помидор и баклажан — ягоды, а клубника, наоборот, не ягода. Арахис — бобовое, родня чечевице и сое. На пользу и калории это не влияет. По составу арахис близок к орехам, поэтому в питании его и считают вместе с ними.

Проверено: 23.12.2026.

Справочники для населения:
- EBSCO Research Starters, США: [Fruit: structure and types](https://www.ebsco.com/research-starters/anatomy-and-physiology/fruit-structure-and-types)
- Harvard Health, США: [Legume of the month: Peanuts](https://www.harvardhealth.org/heart-health/legume-of-the-month-peanuts)

## Помогает ли детокс на соках?

Пользу детокса исследования не подтвердили. Обычно это несколько дней на соках или сырых овощах и фруктах, а здоровый организм и сам выводит ненужное через печень, почки, кишечник, кожу и дыхание, пишет немецкий центр питания BZfE. Быстрая потеря веса в такие дни — это просто меньше калорий, и потом вес обычно возвращается. Есть и минусы: от непастеризованного сока и слабительных бывает понос, а с ним уходят вода и соли. Детям, беременным и кормящим детокс не подходит, а остальным BZfE советует сначала спросить врача.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Was ist dran an Detox-Kuren?](https://www.bzfe.de/presse/pressemeldungen-archiv/was-ist-dran-an-detox-kuren)
- NCCIH, США: [Detoxes and Cleanses: What You Need To Know](https://www.nccih.nih.gov/health/detoxes-and-cleanses-what-you-need-to-know)
Научные источники:
- Klein & Kiat. J Hum Nutr Diet, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25522674/)

## Вредно ли разогревать еду в микроволновке?

Разогревать еду в микроволновке не вредно: радиоактивной она не становится и полезных веществ теряет не больше, чем при обычной готовке, пишет FDA (США). Важнее другое: микроволновка греет неравномерно, поэтому еду на полпути перемешивают и дают ей постоять несколько минут. Баночки от йогурта и маргарина и тонкие пакеты могут расплавиться, а фольга и металл — испортить печь. Берут стекло, керамику или пластик с пометкой для микроволновки.

Проверено: 23.12.2026.

Справочники для населения:
- FDA, США: [Microwave Ovens](https://www.fda.gov/radiation-emitting-products/resources-you-radiation-emitting-products/microwave-ovens)
- Clemson University Extension, США: [Microwave Food Safety](https://hgic.clemson.edu/factsheet/microwave-food-safety/)

## Помогает ли яблочный уксус похудеть? · вопрос о здоровье

Похудеть яблочный уксус вряд ли помогает, пишет клиника Мэйо (США). В обзоре 10 опытов вес у людей с лишним весом или диабетом снижался, но у половины работ высокий риск ошибки, а одну из них журнал в 2025 году отозвал. Уксус — это кислота: если пить его часто или много, он может раздражать горло, а со временем портит эмаль зубов. С инсулином и мочегонными он может сочетаться плохо, поэтому сначала спрашивают врача.

Проверено: 23.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Apple cider vinegar for weight loss](https://www.mayoclinic.org/healthy-lifestyle/weight-loss/expert-answers/apple-cider-vinegar-for-weight-loss/faq-20058394)
Научные источники:
- Castagna et al., Nutrients, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41010525/)
- Отзыв статьи Abou-Khalil et al., BMJ Nutr Prev Health, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41789013/)

## Правда ли, что газировка вымывает кальций?

Что газировка вымывает кальций, не подтвердилось: ни газ, ни кислота в напитках его потерю не увеличивали. В опыте кальция уходило чуть больше только от газировки с кофеином, и позже организм это возмещал. Вероятнее другое: газировка вытесняет из рациона молоко. В исследовании 2,5 тысячи взрослых кость бедра была немного менее плотной у женщин, пивших колу каждый день, а с другой газировкой связи не нашли. При остеопорозе врач из Гарварда советует газировку ограничить.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health, США: [Do carbonated drinks weaken bones?](https://www.harvardhealth.org/bones-and-joints/do-carbonated-drinks-weaken-bones-or-worsen-osteoporosis)
Научные источники:
- Heaney & Rafferty. Am J Clin Nutr, 2001. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11522558/)
- Tucker et al., Am J Clin Nutr, 2006. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17023723/)

## Что такое RPE?

RPE — это оценка усилия по ощущениям, обычно по шкале до 10. В силовой тренировке число показывает, сколько повторов осталось в запасе: при 10 ни одного, при 9 один, при 8 два, при 7 три. Этот запас называют RIR. В кардио счёт идёт от нуля, это покой: 4–5 говорит об умеренной нагрузке, 6–7 о высокой, 10 о пределе. Есть и старая шкала Борга, от 6 до 20. Удобство в том, что вес или темп подстраивают под самочувствие в этот день.

Проверено: 26.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Rated Perceived Exertion (RPE) Scale](https://my.clevelandclinic.org/health/articles/17450-rated-perceived-exertion-rpe-scale)
Научные источники:
- Zourdos et al., J Strength Cond Res, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26049792/)

## Что такое БЖУ?

БЖУ — это белки, жиры и углеводы: из них еда даёт энергию. КБЖУ — они же вместе с калориями. В грамме белка или углеводов 4 ккал, в грамме жира 9, пишет FDA (США). Белок строит и восстанавливает ткани, углеводы дают глюкозу, главное топливо клеток, жир помогает усвоить витамины A, D, E и K. Алкоголь в БЖУ не входит, но калории даёт: около 7 ккал на грамм, по данным NHS.

Проверено: 23.12.2026.

Справочники для населения:
- FDA, США: [Interactive Nutrition Facts Label: Total Fat](https://www.accessdata.fda.gov/scripts/interactivenutritionfactslabel/assets/InteractiveNFL_TotalFat_October2021.pdf)
- NHS, Великобритания: [Calories in alcohol](https://www.nhs.uk/live-well/alcohol-advice/calories-in-alcohol/)
- FDA, США: [Interactive Nutrition Facts Label: Protein](https://www.accessdata.fda.gov/scripts/interactivenutritionfactslabel/assets/InteractiveNFL_Protein_October2021.pdf)
- FDA, США: [Interactive Nutrition Facts Label: Total Carbohydrate](https://www.accessdata.fda.gov/scripts/interactivenutritionfactslabel/assets/InteractiveNFL_TotalCarbohydrate_October2021.pdf)

## Что такое тоннаж в тренировке?

Тоннаж — это сколько килограммов поднято всего: подходы × повторы × вес. Например, 3 подхода по 10 раз с 50 кг дают 1500 кг. По нему удобно следить за нагрузкой в одном и том же упражнении. О росте мышц он говорит мало: по обзору 2024 года, большая прибавка тоннажа не обязательно даёт больше мышц. Для этого чаще считают объём: сколько подходов, сделанных почти до отказа, приходится на мышцу за неделю.

Проверено: 23.12.2026.

Научные источники:
- Hammert et al., Physiol Meas, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39178897/)
- Baz-Valle et al., J Strength Cond Res, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30063555/)
- Scott et al., Sports Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26780346/)

## Можно ли качаться после 65 лет?

Качаться после 65 лет можно, и NHS это советует: упражнения на силу, равновесие и гибкость нужны минимум 2 дня в неделю, а ещё 150 минут умеренного движения или 75 минут интенсивного. Силовые тренировки тормозят возрастную потерю мышц и помогают дольше обходиться без чужой помощи, пишет американская ассоциация силовой подготовки (NSCA). Если человек давно не двигался или есть болезни, NHS советует сначала поговорить с врачом.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for older adults](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-older-adults/)
Научные источники:
- Fragala et al., J Strength Cond Res, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31343601/)

## Можно ли бегать и тренироваться при беременности? · вопрос о здоровье · нужна проверка специалистом

При беременности тренироваться обычно можно: движение безопасно и для матери, и для ребёнка, пишет NHS. Там советуют 150 минут умеренной нагрузки в неделю, например ходьбы, плавания или йоги, и силовые упражнения. Привычные занятия чаще всего можно продолжать, а начинать бег с нуля в беременность не рекомендуют. Бегунам позже бывает удобнее быстрая ходьба. Тренеру говорят о беременности сразу. Не подходят контактные виды и занятия, где легко упасть, дайвинг и долгое лежание на спине. Что можно в конкретном случае, скажет врач или акушерка.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Exercise in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/exercise/)
- ВОЗ, международная: [Physical activity](https://www.who.int/news-room/fact-sheets/detail/physical-activity) — подтверждает частично

## Что нельзя есть при беременности? · вопрос о здоровье · нужна проверка специалистом

При беременности NHS советует обойтись без сырого и непрожаренного мяса, печени, сырой рыбы и суши с ней, сырых моллюсков, рыбы-меча, непастеризованного молока и мягких сыров с плесенью без тепловой обработки. Рыбу холодного копчения и готовые охлаждённые креветки прогревают до пара. Можно суши с готовой рыбой, твёрдый сыр, арахис и орехи, если нет аллергии и ограничений от врача или акушерки. Кофеина — не больше 200 мг в день, это около двух чашек растворимого кофе. Сёмги и другой жирной рыбы — до двух порций в неделю, тунца — до 4 банок. Алкоголь NHS советует исключить.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Foods to avoid in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/)
- NHS, Великобритания: [Drinking alcohol while pregnant](https://www.nhs.uk/pregnancy/keeping-well/drinking-alcohol-while-pregnant/)
- NHS, Великобритания: [Food allergies in babies and young children](https://www.nhs.uk/baby/weaning-and-feeding/food-allergies-in-babies-and-young-children/)

## Что делать, если ненавидишь своё тело? · вопрос о здоровье · нужна проверка специалистом

Неприязнь к своему телу — тяжёлое чувство, и человек в нём не один: в британском опросе 2019 года стыд из-за тела за последний год испытывал каждый пятый взрослый. NHS советует замечать резкие мысли о себе и говорить с собой так, как говорят с другом в такой же ситуации. Ещё помогает отписаться от страниц, после которых становится хуже, и поделиться с близким. А если такие мысли долго не отпускают, с ними обычно идут к врачу или психологу. Стыдиться этого не нужно.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Raise low self-esteem](https://www.nhs.uk/mental-health/self-help/tips-and-support/raise-low-self-esteem/)
- Mental Health Foundation, Великобритания: [Tips to improve body image](https://www.mentalhealth.org.uk/our-work/research/body-image-how-we-think-and-feel-about-our-bodies/tips-improve-body-image)
- Mental Health Foundation, Великобритания: [Body image report](https://www.mentalhealth.org.uk/explore-mental-health/articles/body-image-report-executive-summary)
- NHS, Великобритания: [Body dysmorphic disorder](https://www.nhs.uk/mental-health/conditions/body-dysmorphia/)

## Сколько калорий сжигает тренировка?

Для веса около 70 кг CDC (США) даёт такие числа за час: бег 8 км/ч и велосипед быстрее 16 км/ч примерно 590 ккал, плавание 510, тяжёлая силовая и баскетбол 440, танцы 330, ходьба 5,6 км/ч 280, лёгкая силовая 220, растяжка 180. Кто весит больше, тратит больше, кто меньше, тратит меньше. Это средние числа: в других таблицах и у разных людей они отличаются.

Проверено: 23.12.2026.

Справочники для населения:
- CDC, США: [Physical Activity and Your Weight and Health](https://www.cdc.gov/healthy-weight-growth/physical-activity/index.html)
Научные источники:
- Herrmann SD et al. 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities. Journal of Sport and Health Science, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38242596/)

## Что такое танины?

Танины — это вещества растений из группы полифенолов. Они связываются с белками, поэтому во рту вяжет и сушит. В вино они попадают из кожицы и косточек винограда, а не из спирта. Есть они и в чае, кофе, незрелых фруктах. Пока фрукт зреет, их становится меньше, и он перестаёт вязать. А вот железо из еды с чаем и кофе усваивается хуже.

Проверено: 23.12.2026.

Справочники для населения:
- UC Davis, Waterhouse Lab, США: [Tannins](https://waterhouse.ucdavis.edu/node/506)
- USDA Forest Service, США: [Tannins](https://www.fs.usda.gov/wildflowers/ethnobotany/tannins.shtml)
Научные источники:
- Morck et al., Am J Clin Nutr, 1983. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/6402915/)

## Чем полезны полифенолы?

Полифенолы — это вещества растений, от которых часто зависят цвет и вкус. Они есть в ягодах, яблоках, винограде, луке, чае и оливковом масле. В вине они тоже из винограда. Немецкий центр питания BZfE пишет, что такие вещества могут поддерживать здоровье, но жизненно необходимыми не считаются, а добавки не заменяют овощей и фруктов. Обещания в Евросоюзе разрешают поштучно: например, 20 г оливкового масла в день, богатого полифенолами, помогают защитить жиры крови от окисления.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Sekundäre Pflanzenstoffe](https://www.bzfe.de/essen-und-gesundheit/naehrstoffe/sekundaere-pflanzenstoffe)
- Европейская комиссия, CORDIS, Европейский союз: [A cheap and simple test to verify olive oil-related health claims](https://cordis.europa.eu/article/id/120839-a-cheap-and-simple-test-to-verify-olive-oilrelated-health-claims)
- UC Davis, Waterhouse Lab, США: [Tannins](https://waterhouse.ucdavis.edu/node/506)

## Нужны ли антиоксиданты в таблетках? · вопрос о здоровье

Большинству людей антиоксиданты в таблетках не нужны: доказательств, что такие добавки предотвращают рак или болезни сердца, не нашли, пишет Национальный центр дополнительной медицины США (NCCIH). Антиоксиданты сдерживают окисление, от которого страдают клетки. Часть из них организм делает сам, остальные приходят с овощами, фруктами и зерном. В больших дозах они бывают вредны, например бета-каротин курильщикам. Во время лечения и с лекарствами, разжижающими кровь, о добавках сначала спрашивают врача.

Проверено: 23.12.2026.

Справочники для населения:
- NCCIH, США: [Antioxidant Supplements: What You Need To Know](https://www.nccih.nih.gov/health/antioxidant-supplements-what-you-need-to-know)

## Можно ли фрукты и финики при диабете? · вопрос о здоровье · нужна проверка специалистом

Фрукты при диабете 2 типа можно: NHS советует их вместе с овощами, бобовыми и цельным зерном, а меньше есть фабричную еду, где много соли и сахара: чипсы, бекон, сладости, печенье. Финики и изюм очень сладкие, поэтому важна порция. В небольшом опыте люди с диабетом 12 недель ели по 60 г фиников или изюма в день, и сахар в крови не ухудшился, но и не улучшился. Сколько подходит именно этому человеку, решают с врачом, особенно если он колет инсулин.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Treatment for type 2 diabetes](https://www.nhs.uk/conditions/type-2-diabetes/treatment/)
Научные источники:
- Butler et al., Nutrients, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36079749/)

## Можно ли пить холодную воду на тренировке?

Холодную воду на тренировке пить можно: в спортивных исследованиях она скорее помогала. Когда напиток был холоднее 22 °C, люди выпивали примерно на половину больше и меньше обезвоживались. В жару холодная вода ещё и помогает охладиться. Осторожность нужна при ахалазии, болезни пищевода: от холодного глотать труднее, пишет клиника Кливленда. Если от ледяной воды неприятно, подойдёт прохладная.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Cold Water vs. Warm Water](https://health.clevelandclinic.org/cold-water-vs-warm-water/)
Научные источники:
- Burdon et al., Int J Sport Nutr Exerc Metab, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22693241/)
- McCubbin et al., Int J Sport Nutr Exerc Metab, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31891914/)

## Сколько держатся отёки после алкоголя? · вопрос о здоровье · нужна проверка специалистом

Сколько держатся отёки после алкоголя, исследования точно не говорят. В небольшом опыте с 8 мужчинами большая доза алкоголя вечером сначала гнала воду, а ночью организм начал её удерживать, и утром лишняя вода уходила медленнее обычного. Солёная закуска добавляет своё: избыток соли NHS называет среди причин отёков. Если отёк ног держится несколько дней, с ним обычно идут к врачу, а если без понятной причины опухла одна нога, то сразу. При одышке или боли в груди вызывают скорую.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Swollen ankles, feet and legs (oedema)](https://www.nhs.uk/conditions/oedema/)
Научные источники:
- Taivainen et al., Alcohol Clin Exp Res, 1995. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/7573805/)

## Что делать, если не успеваешь набрать калории в окно питания?

Проще всего сделать окно длиннее: короткое как раз и урезает калории. При окне в 4–6 часов люди в опыте сами съедали примерно на 550 ккал в день меньше. Восьми часов обычно хватает: в другом опыте тренированные мужчины ели в 13, 16 и 20 часов, получали всю норму и сохранили мышцы. Добавить калорий без большого объёма помогают сыр, орехи, семечки и молочные коктейли: их советует NHS тем, кому нужно прибавить вес.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Healthy ways to gain weight](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/healthy-ways-to-gain-weight/)
Научные источники:
- Cienfuegos et al., Cell Metab, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32673591/)
- Moro et al., J Transl Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27737674/)

## Превращается ли жир в мышцы?

Жир в мышцы не превращается: это разные ткани, и одна в другую не переходит. Жир уходит, когда энергии тратится больше, чем приходит с едой, а мышцы растут от силовой нагрузки и белка. Оба процесса могут идти сразу: в опыте молодые мужчины за 4 недели тренировок с нехваткой калорий потеряли жир и при большом количестве белка прибавили сухой массы. Обратное тоже миф, пишет Американский совет по упражнениям (ACE): без тренировок мышцы слабеют и уменьшаются, но жиром не становятся.

Проверено: 23.12.2026.

Справочники для населения:
- American Council on Exercise (ACE), США: [Breaking Down Fitness Myths and Misconceptions](https://www.acefitness.org/resources/everyone/blog/6913/breaking-down-fitness-myths-and-misconceptions/)
- NHS, Великобритания: [Understanding calories](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/understanding-calories/)
Научные источники:
- Longland et al., Am J Clin Nutr, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26817506/)
- Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. British Journal of Sports Medicine, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28698222/)

## Влияет ли регулярность тренировок на сон?

Регулярность важна, а точный час почти нет. В исследовании 4339 европейцев те, кто и через 10 лет занимался хотя бы дважды в неделю, реже жаловались, что не могут заснуть, и реже спали по 6 часов и меньше. Прямых исследований о том, помогает ли сну один и тот же час, мы не нашли. Зато тренировки в постоянное время легче становятся привычкой. Интенсивную тренировку обычно советуют закончить хотя бы за час до сна.

Проверено: 23.12.2026.

Научные источники:
- Bjornsdottir et al., BMJ Open, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38531588/)
- Schumacher et al., J Phys Act Health, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34391207/)
- Stutz et al., Sports Med, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30374942/)

## Даёт ли ранний подъём больше энергии?

Сам по себе ранний подъём бодрее не делает: если вставать раньше, а ложиться так же поздно, сна станет меньше и сил убавится. Другое дело — сдвинуть весь режим. В опыте «совы» стали ложиться и вставать примерно на 2 часа раньше и спали столько же: по утрам у них улучшились реакция и сила хвата, а подавленность и стресс уменьшились. Помогали утренний свет, еда в постоянные часы, контроль кофеина и времени тренировок.

Проверено: 23.12.2026.

Научные источники:
- Facer-Childs et al., Sleep Med, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31202686/)
- Chaput et al., Appl Physiol Nutr Metab, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33054339/)

## Когда лучше пить цинк? · вопрос о здоровье · нужна проверка специалистом

Особого времени суток у цинка нет: Национальный институт здоровья США (NIH) его не называет. Пить его можно и с едой, и без неё, а если тошнит, обычно помогает принимать его с едой, пишет Cleveland Clinic. Важнее соседи. Железо от 25 мг вместе с цинком мешает ему усвоиться, поэтому их пьют в разное время. Некоторые антибиотики принимают минимум за 2 часа до цинка или через 4–6 часов после. Из добавок NHS советует не больше 25 мг в день без врача: лишний цинк мешает усваивать медь, а от этого бывает анемия.

Проверено: 23.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Zinc: Fact Sheet for Health Professionals](https://ods.od.nih.gov/factsheets/Zinc-HealthProfessional/)
- NHS, Великобритания: [Others: vitamins and minerals](https://www.nhs.uk/conditions/vitamins-and-minerals/others/)
- Cleveland Clinic, США: [Zinc gluconate tablets](https://my.clevelandclinic.org/health/drugs/zinc-gluconate-tablets)

## Сколько печени можно есть в неделю?

Печень NHS советует есть не чаще раза в неделю: в ней и в паштете из неё очень много витамина A. Если много лет получать его больше 1,5 мг в день, кости в старшем возрасте могут стать более ломкими. Тем, кто ест печень каждую неделю, NHS не советует добавки с витамином A. Беременным печень не подходит совсем: избыток витамина A вреден ребёнку. В остальном это хороший источник железа.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamin A](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-a/)
- NHS, Великобритания: [Meat in your diet](https://www.nhs.uk/live-well/eat-well/food-types/meat-nutrition/)

## Сколько тунца можно есть в неделю?

Общего предела по тунцу NHS взрослым не называет. Он есть для беременных и тех, кто планирует ребёнка: не больше 4 банок или 2 стейков в неделю, потому что ртути в тунце больше, чем в другой рыбе. Акулу, рыбу-меч и марлина им и детям до 16 лет советуют совсем не есть, а остальным взрослым — не чаще раза в неделю. Всего рыбы NHS советует хотя бы 2 порции в неделю, одну из них жирную. Тунец жирной рыбой не считается.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Fish and shellfish](https://www.nhs.uk/live-well/eat-well/food-types/fish-and-shellfish-nutrition/)
- NHS, Великобритания: [Foods to avoid in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/)

## Зачем нужен калий и где он есть? · вопрос о здоровье

Калий нужен сердцу, мышцам и нервам. Много его в картошке с кожурой, фасоли, чечевице, йогурте, рыбе, шпинате и сухофруктах. Банан хорош, но не рекордсмен: в среднем банане около 420 мг калия, а в средней печёной картошке с кожурой около 950. NHS советует взрослым 3500 мг в день. Калий помогает выводить лишний натрий и смягчает действие соли, пишет Американская ассоциация сердца (AHA). При болезни почек и с некоторыми лекарствами от давления калия в крови может стать слишком много, поэтому количество тогда определяет врач.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Others: vitamins and minerals](https://www.nhs.uk/conditions/vitamins-and-minerals/others/)
- Harvard Health, США: [Putting potassium in perspective](https://www.harvardhealth.org/heart-health/putting-potassium-in-perspective)
- NIH Office of Dietary Supplements, США: [Potassium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/Potassium-Consumer/)
- American Heart Association (AHA), США: [How Potassium Can Help Control High Blood Pressure](https://www.heart.org/en/Health-topics/high-blood-pressure/changes-you-can-make-to-manage-high-blood-pressure/how-potassium-can-help-control-high-blood-pressure)
Научные источники:
- Aburto et al., BMJ, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23558164/)

## Чем заменить упражнение?

Подходит упражнение на те же мышцы с похожим движением: жим на жим, тяга на тягу, присед на выпады или жим ногами. Американский совет по упражнениям (ACE) выделяет пять таких движений: присед, выпад, жим, тяга и поворот. Для роста мышц разницы между штангой, гантелями и тренажёрами обзор 13 исследований не нашёл.

Проверено: 23.12.2026.

Справочники для населения:
- American Council on Exercise (ACE), США: [Total-body Workout for Beginners](https://www.acefitness.org/resources/pros/expert-articles/5248/total-body-workout-for-beginners/)
Научные источники:
- Haugen et al., BMC Sports Sci Med Rehabil, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37582807/)

## Какие упражнения делать на спину?

Спину нагружают тяги: сверху вниз, как в подтягиваниях, и к себе, как в тяге штанги в наклоне. Американский совет по упражнениям (ACE) сравнил восемь упражнений: широчайшие сильнее всего работали в подтягиваниях, а тяга штанги в наклоне лучше других включала сразу несколько мышц, в том числе вдоль позвоночника. Если времени хватает на одно, авторы выбрали бы тягу в наклоне.

Проверено: 23.12.2026.

Справочники для населения:
- American Council on Exercise (ACE), США: [What Is the Best Back Exercise?](https://www.acefitness.org/continuing-education/certified/april-2018/6959/ace-sponsored-research-what-is-the-best-back-exercise/)

## Какие упражнения делать дома без железа?

Дома на старте хватает веса своего тела. NHS показывает простой набор: вставать со стула без рук, мини-приседания, подъёмы на носки, отведение ноги, отжимания от стены, хотя бы 2 раза в неделю. Мышцы так тоже растут: в опыте 8 недель отжиманий прибавили силу и толщину груди и трицепса почти так же, как жим лёжа с похожей нагрузкой. Чтобы результат рос, NHS советует понемногу прибавлять повторы. Потом упражнение усложняют: отжимания от стены, с колен, от пола.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Strength exercises](https://www.nhs.uk/live-well/exercise/strength-exercises/)
Научные источники:
- Kikuchi & Nakazato. J Exerc Sci Fit, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29541130/)

## Сколько яиц можно есть?

Здоровым взрослым обычно подходит одно яйцо в день: связи с болезнями сердца при таком количестве большие исследования не нашли, в сводке были данные 1,7 миллиона человек. О двух-трёх яйцах каждый день этот вывод не говорит. Холестерин есть только в желтке, а его уровень в крови здоровый организм держит сам, пишет немецкий центр питания BZfE. При высоком холестерине, диабете или болезни сердца число яиц обычно обсуждают с врачом.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Nährstoffe im Ei](https://www.bzfe.de/presse/pressemeldungen-archiv-2024-und-frueher/naehrstoffe-im-ei)
- BZfE, Германия: [Wie viele Ostereier dürfen es sein?](https://www.bzfe.de/presse/pressemeldungen-archiv/wie-viele-ostereier-duerfen-es-sein)
Научные источники:
- Drouin-Chartier et al., BMJ, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32132002/)

## Вредны ли колбаса и красное мясо?

У колбасы и красного мяса дело в количестве. NHS советует тем, кто съедает больше 90 г красного и переработанного мяса в день, сократить до 70 г; ломтик ветчины для сравнения весит около 23 г. Переработанное мясо, то есть колбаса, сосиски, бекон и ветчина, повышает риск рака кишечника, и чем его больше, тем выше риск: ВОЗ считает это доказанным. Для красного мяса такая связь вероятная.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ: [Carcinogenicity of the consumption of red meat and processed meat](https://www.who.int/news-room/questions-and-answers/item/cancer-carcinogenicity-of-the-consumption-of-red-meat-and-processed-meat)
- NHS, Великобритания: [Meat in your diet](https://www.nhs.uk/live-well/eat-well/food-types/meat-nutrition/)

## Сколько рыбы нужно есть в неделю?

NHS советует не меньше двух порций рыбы в неделю, и одну из них жирную. Порция — около 140 г. Жирная рыба — это лосось, форель, скумбрия, сельдь и сардины: в них много омега-3. Тунец к ней не относится. В жирной рыбе копятся загрязнения, поэтому есть и потолок: до двух порций в неделю для женщин, которые могут забеременеть, беременных и кормящих, до четырёх для мужчин.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Fish and shellfish](https://www.nhs.uk/live-well/eat-well/food-types/fish-and-shellfish-nutrition/)
- FDA, США: [Advice about Eating Fish](https://www.fda.gov/food/consumers/advice-about-eating-fish) — подтверждает частично

## На каком масле лучше жарить?

Для жарки подходит рафинированное масло: оно лучше переносит нагрев, пишет немецкий центр питания BZfE. Можно и на оливковом. Важнее не перегревать: когда масло горячее 175 градусов, в нём могут появляться вредные вещества. Чтобы снизить холестерин, NHS советует чаще брать оливковое и рапсовое масло, а сливочное, топлёное и свиное сало — реже.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Speiseöle in der Küche](https://www.bzfe.de/presse/pressemeldungen-archiv/speiseoele-in-der-kueche)
- NHS, Великобритания: [How to lower your cholesterol](https://www.nhs.uk/conditions/high-cholesterol/how-to-lower-your-cholesterol/)

## Полезно ли кокосовое масло?

Особая польза кокосового масла не доказана. Ему приписывают защиту сердца, похудение и борьбу с вирусами, но научных подтверждений этому нет, пишет немецкий центр питания BZfE. В нём 80–90 % насыщенных жиров, а для сердца и сосудов они не лучший выбор. Иногда и понемногу его использовать можно, а на каждый день BZfE советует оливковое или рапсовое.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Speiseöle in der Küche: Kokosöl](https://www.bzfe.de/presse/pressemeldungen-archiv/speiseoele-in-der-kueche-kokosoel)
- NHS, Великобритания: [Facts about fat](https://www.nhs.uk/live-well/eat-well/food-types/different-fats-nutrition/)

## Вреден ли глютен?

Здоровым людям глютен, белок пшеницы и некоторых других злаков, не вредит, и отказываться от него незачем, пишет немецкий центр питания BZfE. Полностью его убирают при целиакии: она есть примерно у одного человека из ста. В безглютеновом хлебе часто больше калорий, жира и сахара. При подозрении на целиакию сначала идут к врачу: NHS просит не убирать глютен до анализа, иначе результат может оказаться неверным.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Übeltäter Gluten?](https://www.bzfe.de/presse/pressemeldungen-archiv/uebeltaeter-gluten)
- NHS, Великобритания: [Coeliac disease: diagnosis](https://www.nhs.uk/conditions/coeliac-disease/diagnosis/)

## Что такое гликемический индекс?

Гликемический индекс показывает, как сильно еда поднимает сахар в крови по сравнению с чистой глюкозой. До 55 — низкий, от 56 до 69 — средний, от 70 — высокий. Низкий у бобовых, орехов, большинства овощей и фруктов, высокий у белого хлеба и многих хлопьев. Картофель и белый рис в одних таблицах средние, в других высокие: многое зависит от сорта и от того, как их приготовить. Выбирать еду только по нему Harvard Health не советует: важно и количество, и не всякая еда с низким индексом полезна.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health, США: [Choosing good carbs with the glycemic index](https://www.harvardhealth.org/healthy-aging-and-longevity/choosing-good-carbs-with-the-glycemic-index)
- MedlinePlus (National Library of Medicine), США: [Glycemic index and diabetes](https://medlineplus.gov/ency/patientinstructions/000941.htm)
Научные источники:
- Atkinson et al., Am J Clin Nutr, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34258626/)

## Вредны ли подсластители?

Разрешённые подсластители NHS считает безопасной заменой сахара, и для зубов они лучше. Похудеть надолго они не помогают: ВОЗ не советует их для контроля веса. Этот совет не касается людей, у которых уже есть диабет. Сорбит, ксилит и эритрит в большом количестве слабят.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [The truth about sweeteners](https://www.nhs.uk/live-well/eat-well/food-types/are-sweeteners-safe/)
- ВОЗ: [WHO advises not to use non-sugar sweeteners for weight control](https://www.who.int/news/item/15-05-2023-who-advises-not-to-use-non-sugar-sweeteners-for-weight-control-in-newly-released-guideline)

## Мёд полезнее сахара?

Сахар в мёде ВОЗ и NHS считают таким же свободным, как обычный. Поэтому мёд входит в общий предел: NHS советует взрослым не больше 30 г свободных сахаров в день, это около семи кубиков. То же касается сиропов, например кленового и сиропа агавы. Вес прибавляет не сам мёд, а лишние калории, но с большим количеством любого сахара набрать их легко.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sugar: the facts](https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/)
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)

## Вреден ли сахар во фруктах?

Сахар в целых фруктах ограничивать не нужно, пишет NHS: свободным он не считается. Фрукты входят в пять порций овощей и фруктов в день. С соком и смузи иначе: при отжиме сахар высвобождается, поэтому их советуют не больше 150 мл в день.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sugar: the facts](https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/)
- NHS, Великобритания: [5 A Day: what counts?](https://www.nhs.uk/live-well/eat-well/5-a-day/5-a-day-what-counts/)

## Чем сок хуже целого фрукта?

В соке сахар уже высвобожден из фрукта и может портить зубы, пишет NHS. Поэтому советует не больше 150 мл сока и смузи в день, лучше во время еды. Такой стакан считается одной из пяти дневных порций овощей и фруктов. Калорий в соке не меньше, чем в газировке: в стакане яблочного сока 200 мл около 92 ккал, в стакане колы — около 85, по данным немецкого центра питания BZfE. Жажду он советует утолять водой или несладким чаем.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [5 A Day: what counts?](https://www.nhs.uk/live-well/eat-well/5-a-day/5-a-day-what-counts/)
- BZfE, Германия: [Ist Fruchtsaft ein guter Durstlöscher?](https://www.bzfe.de/presse/pressemeldungen-archiv-2024-und-frueher/ist-fruchtsaft-ein-guter-durstloescher)

## Толстеют ли от орехов?

В опытах орехи вес не прибавляли. Так вышло в обзоре 86 экспериментов, где участвовали почти 6 тысяч человек: опасение, что от орехов растёт жир, не подтвердилось. Сколько есть: немецкое общество питания DGE советует небольшую горсть в день.

Проверено: 23.12.2026.

Справочники для населения:
- DGE, Германия: [DGE-Empfehlungen: Gut essen und trinken](https://www.dge.de/gesunde-ernaehrung/gut-essen-und-trinken/dge-empfehlungen/)
Научные источники:
- Nishi et al., Obes Rev, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34494363/)

## Нужны ли пробиотики?

Большинство обещаний о пробиотиках почти не подтверждены, пишет NHS. Так называют живые бактерии и дрожжи, которые добавляют в йогурт или продают как добавку. Есть данные, что они облегчают синдром раздражённого кишечника. А если взрослые пили их вместе с антибиотиками, понос от лекарства бывал реже примерно на треть: так вышло в обзоре 42 исследований, но помогали не все виды бактерий. При слабом иммунитете или хронической болезни о них сначала спрашивают врача. Живые культуры бывают и в обычной еде: в йогурте, кефире, квашеной капусте.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Probiotics](https://www.nhs.uk/tests-and-treatments/probiotics/)
- BZfE, Германия: [Joghurt, Probiotika und Präbiotika](https://www.bzfe.de/presse/pressemeldungen-archiv/joghurt-probiotika-und-praebiotika)
Научные источники:
- Goodman et al., BMJ Open, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34385227/)

## Замороженные овощи хуже свежих?

По витаминам замороженные овощи и фрукты в целом не уступают свежим. В исследовании 2015 года витаминов в них было столько же, а иногда и больше, только бета-каротина в некоторых стало заметно меньше. NHS засчитывает 80 г свежих, замороженных или консервированных овощей и фруктов как одну порцию из пяти в день. Консервы обычно советуют брать без добавленных сахара и соли.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [5 A Day: what counts?](https://www.nhs.uk/live-well/eat-well/5-a-day/5-a-day-what-counts/)
Научные источники:
- Bouzari et al., J Agric Food Chem, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25526594/)

## Что такое ультрапереработанная еда?

Ультрапереработанной называют промышленную еду с добавками, которых обычно нет на домашней кухне: консервантами, эмульгаторами, подсластителями. Например, чипсы, сладкие напитки, конфеты, печенье в пачках. Свежий хлеб, рыбные консервы, некоторые сыры и овощные консервы Harvard относит просто к обработанным продуктам. Когда её в рационе много, чаще бывают лишний вес и проблемы со здоровьем, но неясно, дело в переработке или в калориях, жире, соли и сахаре, пишет NHS. В опыте с 20 взрослыми на такой еде съедали примерно на 500 ккал в день больше.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Processed foods](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/what-are-processed-foods/)
- Harvard T.H. Chan School of Public Health, США: [Processed Foods and Health](https://nutritionsource.hsph.harvard.edu/processed-foods/)
Научные источники:
- Hall et al., Cell Metab, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31105044/)

## Где взять кальций без молока?

Кальций есть в капусте кейл, рыбе, которую едят с костями (сардины), соевых напитках и хлебе с добавленным кальцием, перечисляет NHS. В шпинате его много, но он плохо усваивается. EFSA советует взрослым 950 мг в день, а до 25 лет 1000 мг. Обычно его хватает из разнообразной еды, без таблеток. Больше 1500 мг в день из добавок может вызвать боль в животе и понос.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamins and minerals: Calcium](https://www.nhs.uk/conditions/vitamins-and-minerals/calcium/)
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)

## Зачем в соль добавляют йод?

Йод в соль добавляют, чтобы людям его хватало: из него щитовидная железа делает гормоны, а в почве и еде некоторых районов его мало. Соль выбрали потому, что её едят каждый день понемногу и она дешёвая, пишет немецкий центр питания BZfE. В морской и гималайской соли йода почти нет, если его не добавили. EFSA советует взрослым 150 мкг йода в день. Он есть ещё в молоке, яйцах и морской рыбе.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Warum kam das Jod eigentlich ins Salz?](https://www.bzfe.de/presse/pressemeldungen-archiv/warum-kam-das-jod-eigentlich-ins-salz)
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)
- NHS, Великобритания: [Vitamins and minerals: Iodine](https://www.nhs.uk/conditions/vitamins-and-minerals/iodine/)

## Чего не хватает веганам?

Без плана веганам может не хватать кальция, железа, витамина B12, йода и селена, пишет NHS. С продуманным рационом можно получить всё нужное. Сложнее всего с B12: растительных источников мало, поэтому может понадобиться добавка или обогащённые продукты. Железо из растений усваивается хуже, и ему помогает витамин C в той же еде.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [The vegan diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/the-vegan-diet/)

## Работают ли жиросжигатели?

Доказательств, что добавки для похудения работают, мало, пишет Национальный институт здоровья США (NIH). От карнитина эффект небольшой, от гарцинии почти никакого, а экстракт зелёного чая у некоторых людей вредил печени. В таблетках из интернета находили и скрытые лекарства, например запрещённый сибутрамин. Проверенный путь, по словам NIH, — здоровая еда, меньше калорий и движение.

Проверено: 23.12.2026.

Справочники для населения:
- NIH ODS, США: [Dietary Supplements for Weight Loss](https://ods.od.nih.gov/factsheets/WeightLoss-Consumer/)
- BZfE, Германия: [Nahrungsergänzungsmittel für die schlanke Linie?](https://www.bzfe.de/presse/pressemeldungen-archiv/nahrungsergaenzungsmittel-fuer-die-schlanke-linie)

## Полезна ли щелочная вода?

Большинству людей щелочная вода не лучше обычной, пишет клиника Мэйо (США). Щелочная диета обещает сделать тело менее кислым. Но кислотность крови еда не меняет: за ней следят лёгкие и почки, пишет Cleveland Clinic. Обзор исследований не нашёл подтверждений, что такая вода или еда защищают от рака. Очень щелочная вода, с pH выше 9,8, может быть опасна при болезни почек.

Проверено: 23.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Alkaline water: Better than plain water?](https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/expert-answers/alkaline-water/faq-20058029)
- Cleveland Clinic, США: [Alkaline diet](https://health.clevelandclinic.org/alkaline-diet)
Научные источники:
- Fenton & Huang. BMJ Open, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27297008/)

## Можно ли есть белки и углеводы вместе?

Белки и углеводы можно есть вместе: раздельное питание преимуществ не показало. В опыте 54 человека шесть недель ели одинаковое количество калорий, одни раздельно, другие смешанно, и похудели примерно одинаково. Белки, жиры и углеводы перевариваются одновременно, пишет Verbraucherzentrale, немецкий центр защиты потребителей. Худеют на раздельном питании обычно потому, что едят больше овощей и фруктов.

Проверено: 23.12.2026.

Справочники для населения:
- Verbraucherzentrale, Германия: [Trennkostkonzepte](https://verbraucherzentrale.de/wissen/lebensmittel/schlankheitsmittel-und-diaeten/trennkostkonzepte-6552)
Научные источники:
- Golay et al., Int J Obes, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10805507/)

## Вреден ли глутамат натрия?

FDA (США) и ведомство по безопасности еды Австралии и Новой Зеландии считают глутамат натрия, он же E621, безопасной добавкой. Он есть и в обычной еде, например в помидорах и сыре, и по составу не отличается от добавленного. Европейское ведомство EFSA осторожнее: оно назвало общий предел для всех глутаматов в добавках (E620–E625), 30 мг на килограмм веса в день, и пишет, что при обилии супов, соусов и колбас с ними его можно превысить. У некоторых людей после большого количества за раз бывают короткие лёгкие симптомы, вроде головной боли.

Проверено: 26.12.2026.

Справочники для населения:
- FDA, США: [Questions and Answers on Monosodium glutamate (MSG)](https://www.fda.gov/food/food-additives-petitions/questions-and-answers-monosodium-glutamate-msg)
- EFSA, Европейский союз: [EFSA reviews safety of glutamates added to food](https://www.efsa.europa.eu/en/press/news/170712)
- FSANZ, Австралия и Новая Зеландия: [MSG in food](https://www.foodstandards.gov.au/consumer/additives/msg)

## Опасны ли добавки Е?

Номер Е означает, что добавка прошла проверку безопасности и разрешена в Евросоюзе, пишет европейское агентство EFSA. Таких веществ больше трёхсот, и среди них есть совсем обычные: витамин C — это E300, пектин из фруктов — E440. Разрешённые раньше добавки EFSA проверяет заново. Так диоксид титана, E171, в 2021 году перестали считать безопасным, и в 2022 году Евросоюз запретил его в еде.

Проверено: 23.12.2026.

Справочники для населения:
- Европейская комиссия, Европейский союз: [Goodbye E171: The EU bans titanium dioxide as a food additive](https://ec.europa.eu/newsroom/sante/items/732079/en)
- EFSA, Европейский союз: [Food additives](https://www.efsa.europa.eu/en/topics/topic/food-additives)
- EFSA, Европейский союз: [Titanium dioxide: E171 no longer considered safe when used as a food additive](https://www.efsa.europa.eu/en/news/titanium-dioxide-e171-no-longer-considered-safe-when-used-food-additive)

## Полезнее ли сырое молоко?

Особую пользу сырого молока наука не подтвердила, пишет немецкий центр питания BZfE: при нагреве теряется лишь малая часть витаминов. В нём бывают бактерии, от которых болеют, поэтому молоко с фермы немецкий институт оценки рисков BfR советует перед едой всегда кипятить. Маленьким детям, беременным, пожилым и людям со слабым иммунитетом сырое молоко не советуют.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Rohmilch – besser mit Vorsicht genießen](https://www.bzfe.de/presse/pressemeldungen-archiv/rohmilch-besser-mit-vorsicht-geniessen)
- BfR, Германия: [Raw milk: boiling protects against infections](https://www.bfr.bund.de/en/press-release/raw-milk-boiling-protects-against-infections/)

## Вредно ли есть подгоревшее?

Чёткой связи подгоревшей еды с раком у людей не нашли, пишет FDA (США). Речь об акриламиде: он образуется в картошке, хлебе и других растительных продуктах при жарке и выпечке, и чем дольше и горячее готовят, тем его больше. При варке и на пару его обычно нет. Животным он вредил в дозах намного выше тех, что бывают в еде. Отказываться от жареного и печёного FDA не просит, но тост советует не поджаривать до тёмного: в светлом акриламида меньше.

Проверено: 23.12.2026.

Справочники для населения:
- FDA, США: [Acrylamide Questions and Answers](https://www.fda.gov/food/process-contaminants-food/acrylamide-questions-and-answers)
- FDA, США: [Acrylamide](https://www.fda.gov/food/process-contaminants-food/acrylamide)
- FDA, США: [Acrylamide and Diet, Food Storage, and Food Preparation](https://www.fda.gov/food/process-contaminants-food/acrylamide-and-diet-food-storage-and-food-preparation)

## Можно ли срезать плесень?

С хлеба, мягкого сыра, любого тёртого, раскрошенного или нарезанного ломтиками сыра, йогурта, варенья, мягких фруктов и готовой еды плесень не срезают: их выбрасывают целиком, пишет Минсельхоз США (USDA). Нити плесени уходят глубже, чем видно. С цельного куска твёрдого сыра, моркови и капусты можно: отрезают не меньше 2,5 см вокруг пятна и под ним, не задевая его ножом. Нюхать плесень не советуют. Если её съели случайно, скорее всего, ничего не случится, пишет Cleveland Clinic. Но при одышке, тошноте, поносе или температуре помощь нужна сразу.

Проверено: 26.12.2026.

Справочники для населения:
- USDA, США: [Molds on Food: Are They Dangerous?](https://www.fsis.usda.gov/sites/default/files/media_file/2021-02/Molds_on_Food.pdf)
- Cleveland Clinic, США: [What happens if you accidentally eat moldy food?](https://health.clevelandclinic.org/what-happens-if-you-eat-moldy-food)

## Вредна ли антипригарная сковорода?

При обычной готовке вреда от антипригарного покрытия не ждут, пишет немецкий институт оценки рисков BfR. Опасно сильно перегреть пустую сковороду: покрытие начинает выделять вредные газы, и от них бывает недомогание, похожее на грипп, обычно на день-два. Поэтому пустой на огне её не оставляют. Крошки с поцарапанного покрытия организм не усваивает, они выходят как есть.

Проверено: 23.12.2026.

Справочники для населения:
- BfR, Германия: [Cookware with a non-stick coating made of PTFE](https://www.bfr.bund.de/en/service/frequently-asked-questions/topic/selected-questions-and-answers-on-cookware-ovenware-and-frying-pans-with-a-non-stick-coating-made-of-ptfe/)
- Poison Control, США: [Teflon flu](https://poison.org/articles/teflon-flu)

## Вредны ли энергетики?

Главное в энергетике — кофеин: в банке 250 мл его около 80 мг, почти как в чашке кофе, а в больших банках бывает намного больше. Для здоровых взрослых европейское агентство EFSA не видит риска до 200 мг кофеина за раз, в том числе перед тренировкой в обычных условиях, не в жару, и до 400 мг в день из всех источников вместе, не только из напитков. Перед сном уже 100 мг могут ему помешать. Детям и подросткам специалисты не советуют энергетики совсем, пишет FDA (США).

Проверено: 26.12.2026.

Справочники для населения:
- EFSA, Европейский союз: [Caffeine](https://www.efsa.europa.eu/en/topics/topic/caffeine)
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much)

## Есть ли кофеин в кофе без кофеина?

В кофе без кофеина его всё же немного есть: в чашке 2–15 мг, пишет FDA (США). Для сравнения, в чашке обычного фильтр-кофе 200 мл около 90 мг, по данным европейского агентства EFSA. Сну могут мешать дозы от 100 мг, если выпить их незадолго до него, так что в одной чашке декафа кофеина для этого обычно мало.

Проверено: 23.12.2026.

Справочники для населения:
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much)
- EFSA, Европейский союз: [Caffeine](https://www.efsa.europa.eu/en/topics/topic/caffeine)

## Есть ли алкоголь в безалкогольном пиве?

В безалкогольном пиве немного алкоголя может быть: в Германии напиток с надписью «безалкогольный» может содержать до 0,5 % алкоголя, а с надписью «0,0 %» — не больше 0,05 %. В небольшом опыте после 2,5 л такого пива алкоголя в крови не нашли, хотя его следы в моче держались до утра. Правила для водителей в каждой стране свои. Немецкий центр питания BZfE не советует напитки с 0,5 % беременным и кормящим, а детям, подросткам и тем, кто бросил пить из-за зависимости, даже «0,0 %». Безалкогольное вино — не виноградный сок: сначала оно бродит, как обычное.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Versteckter Alkohol in Lebensmitteln](https://www.bzfe.de/presse/pressemeldungen-archiv/versteckter-alkohol-in-lebensmitteln)
- BZfE, Германия: [Wein und Sekt ohne Alkohol](https://www.bzfe.de/presse/pressemeldungen-archiv/wein-und-sekt-ohne-alkohol)
Научные источники:
- Thierauf et al., Forensic Sci Int, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20457499/)

## Как избавиться от похмелья?

Быстрого средства от похмелья нет: помогает только время, пишет институт NIAAA (США). Похмелье может длиться сутки и дольше. Кофе, душ и новая порция алкоголя не лечат, а от напитков с электролитами польза не доказана. Парацетамол вместе с алкоголем может навредить печени, ибупрофен и аспирин раздражают желудок. Внимание и реакция в это время хуже, поэтому за руль не садятся.

Проверено: 23.12.2026.

Справочники для населения:
- NIAAA, США: [Hangovers](https://www.niaaa.nih.gov/publications/brochures-and-fact-sheets/hangovers)

## Полезен ли бокал вина в день?

Дольше от бокала вина в день не живут. В сводке 107 исследований, где было 4,8 миллиона человек, те, кто пил понемногу, жили столько же, сколько непьющие, а от больших количеств был вред, у женщин он начинался раньше, чем у мужчин. Пользу, которую находили раньше, могли создать ошибки в самих исследованиях, пишет немецкий центр питания BZfE.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Ein Gläschen für die Gesundheit?](https://www.bzfe.de/presse/pressemeldungen-archiv-2024-und-frueher/ein-glaeschen-fuer-die-gesundheit)
Научные источники:
- Zhao et al., JAMA Netw Open, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37000449/)

## Замедляется ли обмен веществ с возрастом?

Примерно до 50–60 лет обмен веществ почти не замедляется. В исследовании 2021 года расход энергии с поправкой на размер тела держался на одном уровне с 20 до 60 лет, в исследовании 2010 года до 52, а дальше понемногу снижался. Самый быстрый обмен у годовалых детей: примерно в полтора раза выше, чем у взрослых.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health Publishing, США: [Surprising findings about metabolism and age](https://www.health.harvard.edu/blog/surprising-findings-about-metabolism-and-age-202110082613)
Научные источники:
- Pontzer et al., Science, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34385400/)
- Speakman & Westerterp. Am J Clin Nutr, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20810973/)

## Сколько раз в день нужно есть?

Одного верного числа приёмов пищи нет. Считалось, что есть часто и понемногу полезнее для фигуры, но в обзоре 2015 года вся такая польза держалась на одном исследовании. Обмен веществ от этого не ускоряется: в опыте с 15 людьми шесть приёмов пищи вместо трёх не изменили расход энергии, а голод был сильнее. В обзоре 2024 года чуть лучше худели те, кто ел реже, однако разница небольшая, и важна ли она, неясно. Поэтому число приёмов пищи выбирают по удобству. Меньше всего ясности с едой раз в день: в небольшом опыте голод был сильнее, а давление и холестерин немного выше, чем при трёх приёмах с теми же калориями.

Проверено: 24.12.2026.

Научные источники:
- Schoenfeld et al., Nutr Rev, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26024494/)
- Liu et al., JAMA Netw Open, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39485353/)
- Ohkawara et al., Obesity, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23404961/)
- Stote et al., Am J Clin Nutr, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17413096/)

## Можно ли есть после шести вечера?

После шести есть можно: строгого запрета из исследований не следует. В обзоре 2024 года люди, которые больше съедали в первой половине дня, теряли на 1,75 кг больше, но авторы называют эту разницу небольшой и неясной по значению. Важнее время до сна: тем, у кого бывает изжога, NHS советует заканчивать есть за 3–4 часа до него.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Heartburn and acid reflux](https://www.nhs.uk/conditions/heartburn-and-acid-reflux/)
Научные источники:
- Liu et al., JAMA Netw Open, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39485353/)

## Нужно ли есть медленно?

Кто ест медленнее, обычно съедает меньше: так вышло в обзоре 22 исследований. Замедлиться обычно помогает дольше жевать, класть вилку после каждого кусочка и есть без экрана. Лишний вес чаще встречается у тех, кто ест быстро, но помогает ли похудеть сама медленная еда, ещё толком не проверили. Голод после еды от скорости не зависел.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Eating Too Fast? Here Are 4 Ways To Slow Down](https://health.clevelandclinic.org/why-do-i-eat-so-fast)
Научные источники:
- Robinson et al., Am J Clin Nutr, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24847856/)
- Ohkuma et al., Int J Obes, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26100137/)

## Помогает ли записывать еду?

Похоже, что для похудения записывать еду полезно: в обзоре 22 исследований те, кто вёл записи о еде, движении или весе, худели лучше. В обзоре 2021 года о записях в приложениях и на сайтах вышло то же. Точный размер пользы назвать нельзя: авторы первого обзора считают доказательства слабыми.

Проверено: 23.12.2026.

Научные источники:
- Burke et al., J Am Diet Assoc, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21185970/)
- Patel et al., Obesity, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33624440/)

## Как набрать вес?

Вес обычно набирают постепенно: NHS советует взрослым добавлять около 300–500 ккал в день. Помогают небольшие приёмы пищи почаще, сыр, орехи и семечки в блюдах, молочные коктейли между едой, белок и силовые тренировки. Рассчитывать на шоколад, торты и сладкие напитки не советуют. Если вес уходит сам, без смены еды и нагрузки, это повод пойти к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Healthy ways to gain weight](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/healthy-ways-to-gain-weight/)

## Почему вес возвращается после диеты?

С потерей веса тело тратит меньше энергии, а голод растёт, причём голод меняется сильнее, чем расход. Поэтому больше половины потерянного веса в среднем возвращается за два года. Но не весь: в сводке 29 исследований и через пять лет держалось в среднем минус 3 кг. Лучше держат вес те, кто больше двигается. Помогает и поддержка после диеты: врач, диетолог или группа.

Проверено: 23.12.2026.

Научные источники:
- Hall & Kahan. Med Clin North Am, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29156185/)
- Anderson et al., Am J Clin Nutr, 2001. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11684524/)
- Polidori et al., Obesity, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27804272/)

## Что показывают ИМТ и талия?

ИМТ — это индекс массы тела: вес в килограммах делят на рост в метрах в квадрате. Обычным CDC считает ИМТ от 18,5 до 25: при росте 170 см это примерно 54–72 кг. По NHS, 25–29,9 — лишний вес, от 30 — ожирение. Для людей с азиатскими, ближневосточными и африканскими корнями границы ниже. Мышцы от жира он не отличает, поэтому у накачанных людей бывает завышен. NHS советует смотреть и на талию: хорошо, когда она меньше половины роста.

Проверено: 23.12.2026.

Справочники для населения:
- CDC, США: [Adult BMI Categories](https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html)
- NHS, Великобритания: [Overweight and obesity in adults](https://www.nhs.uk/conditions/overweight-and-obesity/)
- NHS, Великобритания: [Calculate your waist to height ratio](https://www.nhs.uk/health-assessment-tools/calculate-your-waist-to-height-ratio)

## Что такое кето-диета?

На кето большая часть энергии идёт из жиров, а углеводов обычно меньше 50 г в день. В медицине её используют при эпилепсии у детей. Начать худеть она может помочь, но после возврата к обычной еде вес, скорее всего, вернётся, пишет Harvard Health. Среди минусов называют избыток насыщенных жиров, нехватку витаминов, запоры, нагрузку на печень и почки. Перед такой диетой советуют поговорить с врачом.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health, США: [Should you try the keto diet?](https://www.harvardhealth.org/healthy-aging-and-longevity/should-you-try-the-keto-diet)
Научные источники:
- Batch et al., Cureus, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32923239/)

## Бывает ли зависимость от сахара?

У людей зависимость от сахара почти не подтверждается: к такому выводу пришли авторы обзора 2016 года, и опрос 1495 студентов показал похожее. Чаще трудно остановиться, когда еда сразу и жирная, и сладкая или солёная, а не на одном сахаре. Похожее на зависимость поведение видели у животных, и только когда сахар им давали с перерывами. Если переедание сладкого мучает и остановиться не получается, с этим помогают врач и психолог.

Проверено: 23.12.2026.

Научные источники:
- Westwater et al., Eur J Nutr, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27372453/)
- Markus et al., Appetite, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28330706/)

## Вреден ли белок для почек?

Здоровым почкам высокобелковая еда не повредила: так вышло в двух обзорах 2018 года, из 28 и из 26 исследований. Во втором почти все исследования длились меньше полугода. При болезни почек всё иначе: сколько белка можно, решает врач.

Проверено: 23.12.2026.

Научные источники:
- Devries et al., J Nutr, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30383278/)
- Van Elswyk et al., Adv Nutr, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30032227/)

## Хватит ли растительного белка для мышц?

Мышцы растут и на растительном белке, если его достаточно. В опыте 19 веганов и 19 мужчин, которые едят всё, 12 недель тренировали ноги и получали по 1,6 г белка на килограмм веса в день. Мышцы и сила выросли одинаково. Опыт небольшой, и участники раньше силовыми не занимались. Но и в опыте 2023 года мышцы на веганской еде строились так же, как на обычной, когда белка было много.

Проверено: 23.12.2026.

Научные источники:
- Hevia-Larraín et al., Sports Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33599941/)
- Monteyne et al., J Nutr, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36822394/)

## Вредна ли соя мужчинам?

На мужские гормоны соя не влияет: в сводке 41 исследования ни тестостерон, ни эстрогены у мужчин не изменились, сколько бы сои они ни ели и как бы долго. «Мужественности» обычное количество сои не вредит, пишет и немецкий центр питания BZfE. Осторожность нужна при аллергии: на сою может отзываться и тот, у кого аллергия на пыльцу берёзы.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Soja und die Männlichkeit](https://www.bzfe.de/presse/pressemeldungen-archiv/soja-und-die-maennlichkeit)
- BZfE, Германия: [Wie gesund sind Soja-Lebensmittel?](https://www.bzfe.de/presse/pressemeldungen-archiv-2024-und-frueher/wie-gesund-sind-soja-lebensmittel)
Научные источники:
- Reed et al., Reprod Toxicol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33383165/)

## Помогает ли витамин C от простуды?

Обычных людей витамин C от простуды не защищает. Если пить его постоянно, болезнь у взрослых короче примерно на 8 %, а если начать уже с простудой, устойчивой пользы нет: так вышло в обзоре Cochrane. Вдвое реже болели только люди на пределе нагрузок: марафонцы, лыжники, солдаты. В день EFSA советует мужчинам 110 мг, женщинам 95 мг, а больше 1000 мг может дать боль в животе и понос, пишет NHS.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamins and minerals: Vitamin C](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-c/)
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)
Научные источники:
- Hemilä & Chalker. Cochrane, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23440782/)

## Можно ли перебрать с витаминами?

Перебрать с витаминами из добавок можно, а из овощей и фруктов нет, пишет немецкий центр питания BZfE. Витамины A, D, E и K копятся в печени и жире, поэтому с ними осторожнее всего. Лишний витамин D вредит почкам: безопасный предел для взрослых — 4000 МЕ в день из всех источников. Слишком много B6 вредит нервам. Добавки BZfE советует пить только при нехватке, которую подтвердил врач.

Проверено: 23.12.2026.

Справочники для населения:
- BZfE, Германия: [Vitamine – Viel hilft viel?](https://www.bzfe.de/presse/pressemeldungen-archiv/vitamine-viel-hilft-viel)
- NHS, Великобритания: [Vitamins and minerals: Vitamin D](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)

## Что есть при высоком холестерине? · вопрос о здоровье · нужна проверка специалистом

При высоком холестерине NHS советует больше жирной рыбы, цельнозерновых, орехов, овощей и фруктов, а из масел — оливковое и рапсовое. Реже — жирное мясо и колбасы, сливочное масло, сливки, сыр, выпечку, кокосовое и пальмовое масло. Помогают ещё 150 минут движения в неделю и отказ от курения. Нужны ли лекарства, решает врач по анализам.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to lower your cholesterol](https://www.nhs.uk/conditions/high-cholesterol/how-to-lower-your-cholesterol/)
- NHS, Великобритания: [Cholesterol levels](https://www.nhs.uk/conditions/high-cholesterol/cholesterol-levels/)

## Что снижает давление, кроме лекарств? · вопрос о здоровье · нужна проверка специалистом

Снизить давление, пишет NHS, помогают привычки: меньше соли, алкоголя и кофеина, здоровая еда, от 150 минут движения в неделю, снижение лишнего веса и отказ от курения. Высоким обычно считают давление от 140/90 на приёме у врача и от 135/85 дома. Один высокий результат ещё не диагноз: это проверяет врач. Лекарства, которые он назначил, сами не отменяют. Внезапная боль в груди, которая не проходит, — повод сразу вызвать скорую.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [High blood pressure](https://www.nhs.uk/conditions/high-blood-pressure/)
- ВОЗ, международная: [Hypertension](https://www.who.int/news-room/fact-sheets/detail/hypertension)

## Можно ли убрать живот упражнениями на пресс?

Упражнения на пресс укрепляют мышцы, но жир именно с живота не убирают. В опыте люди шесть недель, пять дней в неделю, делали семь упражнений на пресс. Он стал выносливее, а жира и объёма талии не убавилось. То же пишет американский совет по упражнениям ACE: живот уменьшается вместе с жиром во всём теле, когда движения в целом много.

Проверено: 23.12.2026.

Справочники для населения:
- ACE, США: [5 more fitness myths that won’t go away](https://www.acefitness.org/certifiednewsarticle/3044/5-more-fitness-myths-that-won-t-go-away/)
Научные источники:
- Vispute et al., J Strength Cond Res, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21804427/)

## Вредны ли глубокие приседания для коленей?

Здоровым коленям глубокие приседания не вредят, если техника освоена, а вес растёт постепенно. К такому выводу пришли авторы двух обзоров, 2013 и 2024 годов. Учиться приседать обычно советуют под присмотром специалиста. Если колени уже болят, это другой случай: с болью идут к врачу или физиотерапевту.

Проверено: 23.12.2026.

Научные источники:
- Hartmann et al., Sports Med, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23821469/)
- Rojas-Jaramillo et al., Front Sports Act Living, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39640505/)

## Станет ли женщина перекачанной от силовых?

От обычных силовых женщина перекачанной не становится, пишет американский совет по упражнениям ACE: тестостерона у мужчин в 10–20 раз больше. Прогресс при этом идёт не хуже. По обзору 2020 года, в процентах от начального уровня женщины набирают мышцы и силу ног так же, как мужчины, а силу рук и плеч даже быстрее.

Проверено: 23.12.2026.

Справочники для населения:
- ACE, США: [5 more fitness myths that won’t go away](https://www.acefitness.org/certifiednewsarticle/3044/5-more-fitness-myths-that-won-t-go-away/)
Научные источники:
- Roberts et al., J Strength Cond Res, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32218059/)

## Чем больше пота, тем больше сгорело жира?

Пот о сожжённом жире не говорит. Он охлаждает тело, и сил на него уходит очень мало, пишет Cleveland Clinic. Калории тратятся, даже если человек почти не потеет. После потной тренировки весы показывают меньше из-за воды, и этот вес возвращается, когда её выпьют. Плёнка и тёплая одежда прибавляют пота, а не сожжённого жира.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Does sweating burn calories?](https://health.clevelandclinic.org/does-sweating-burn-calories)

## Если мышцы не болят, тренировка прошла зря?

Боль не показатель: тренировка может быть полезной и без неё, пишет Cleveland Clinic. Для роста мышц она не обязательна, говорит и глава американского совета по упражнениям ACE. Мышцы болят обычно через один-три дня после сильной или непривычной нагрузки. О прогрессе точнее говорят рабочие веса и повторы.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Delayed Onset Muscle Soreness (DOMS)](https://my.clevelandclinic.org/health/diseases/delayed-onset-muscle-soreness)
- ACE, США: [Should you always be sore after a workout?](https://www.acefitness.org/about-ace/press-room/in-the-news/8873/should-you-always-be-sore-after-a-workout-new-york-times/)

## Нужна ли разгрузочная неделя с лёгкими весами?

Разгрузочная неделя обязательной не оказалась. Разгрузка, или делоад, — это время, когда нагрузку нарочно снижают, чтобы отдохнуть. В опыте 39 человек тренировались девять недель, и часть из них в середине неделю отдыхала. Мышцы, мощность и выносливость выросли одинаково, а сила больше у тех, кто не прерывался. В опросе 246 спортсменов силовых видов разгрузку делали в среднем раз в 5–6 недель примерно на неделю, а ещё когда результаты вставали или сильнее болели мышцы и суставы.

Проверено: 23.12.2026.

Научные источники:
- Coleman et al., PeerJ, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38274324/)
- Bell et al., Sports Med Open, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37730925/)
- Rogerson et al., Sports Med Open, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38499934/)

## Что такое мышечная память?

Мышечной памятью называют то, что после перерыва мышцы и сила возвращаются быстрее, чем набирались в первый раз. В опыте 2024 года новички посреди программы сделали паузу на 10 недель. Через пять недель занятий они вернулись к прежнему уровню, и в итоге результат был таким же, как у тех, кто не прерывался. Авторы пишут, что редкие короткие перерывы не страшны.

Проверено: 23.12.2026.

Справочники для населения:
- Университет Ювяскюля, Финляндия: [Breaks in resistance training do not impair long-term development in strength and muscle size](https://jyu.fi/en/news/breaks-in-resistance-training-do-not-impair-long-term-development-in-strength-and-muscle-size)
Научные источники:
- Halonen et al., Scand J Med Sci Sports, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39364857/)

## Сплит или тренировка на всё тело?

Для мышц и силы разницы нет, если подходов за неделю одинаково: так вышло в обзоре 14 исследований, где было 392 человека. Сплит делит мышцы по дням, а «фулбоди» нагружает всё тело за одну тренировку. Выбрать можно то, что легче вписать в неделю.

Проверено: 23.12.2026.

Научные источники:
- Ramos-Campo et al., J Strength Cond Res, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38595233/)
- Schoenfeld et al., J Sports Sci, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30558493/)

## Как часто менять программу тренировок?

Точного срока, когда менять программу, нет. По обзору 8 исследований, понемногу и продуманно менять упражнения полезно: разные участки мышц растут лучше, и сила тоже. А если менять их слишком часто и как попало, прогресс может стать хуже. Ещё от перемен прибавляется желания тренироваться.

Проверено: 23.12.2026.

Научные источники:
- Kassiano et al., J Strength Cond Res, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35438660/)
- Fonseca et al., J Strength Cond Res, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24832974/)
- Baz-Valle et al., PLoS One, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31881066/)

## В каком порядке делать упражнения?

Первым ставят то упражнение, в котором важнее сила. В обзоре 11 исследований она больше всего росла в тех, что стояли в начале тренировки. На рост мышц порядок не повлиял.

Проверено: 23.12.2026.

Научные источники:
- Nunes et al., Eur J Sport Sci, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32077380/)
- Simão et al., Sports Med, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22292516/)

## С какой скоростью делать повторы?

Для роста мышц подходит обычный темп. По обзору 8 исследований, повтор может длиться от половины секунды до 8 секунд, и мышцы растут примерно одинаково. Совсем медленные повторы, дольше 10 секунд, похоже, дают меньше. Медленно ли опускать вес, для роста мышц тоже почти не важно: заметной разницы обзор 2025 года не нашёл.

Проверено: 23.12.2026.

Научные источники:
- Schoenfeld et al., Sports Med, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25601394/)
- Amdi & King. J Sports Sci, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40692176/)

## Нужна ли полная амплитуда?

В среднем полная амплитуда лучше. В обзоре 16 исследований от неё сильнее росла сила, а на ногах и мышцы. Частичные повторы тоже работают, но в среднем слабее.

Проверено: 23.12.2026.

Научные источники:
- Pallarés et al., Scand J Med Sci Sports, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34170576/)
- Schoenfeld & Grgic. SAGE Open Med, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32030125/)

## Как тренироваться, если мало времени?

Когда времени мало, хватит трёх базовых движений: присед или жим ногами, тяга и жим для верха тела. На каждую группу мышц — хотя бы четыре подхода в неделю по 6–15 повторов. Так советует обзор 2021 года для тех, у кого мало времени. По обзору 2020 года, сила растёт, хоть и медленнее, даже от одного подхода два-три раза в неделю. Суперсеты и дроп-сеты заметно сокращают тренировку. Разминаться авторы первого обзора советуют только под сами упражнения, а растяжку делать, если нужна гибкость.

Проверено: 23.12.2026.

Научные источники:
- Iversen et al., Sports Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34125411/)
- Androulakis-Korakakis et al., Sports Med, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31797219/)
- Zhang et al., Sports Med, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39903375/)

## Как дышать при силовых упражнениях?

Выдыхают, когда поднимают вес, а вдыхают, когда опускают. Дыхание при этом не задерживают, пишет клиника Мэйо (США).

Проверено: 23.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Weight training: Do’s and don’ts of proper technique](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/weight-training/art-20045842)

## Что такое 1ПМ?

1ПМ, или повторный максимум, — это самый большой вес, который получается поднять один раз. Его можно прикинуть и без рекорда: восемь повторов до отказа — это примерно 80 % максимума, так в таблицах американских организаций тренеров ACE и NSCA. Новичкам проверять настоящий максимум ACE не советует.

Проверено: 23.12.2026.

Справочники для населения:
- ACE, США: [Understanding 1-RM and predicted 1-RM assessments](https://www.acefitness.org/fitness-certifications/ace-answers/exam-preparation-blog/2894/understanding-1-rm-and-predicted-1-rm-assessments/)
- NSCA, США: [Training load chart](https://www.nsca.com/contentassets/61d813865e264c6e852cadfe247eae52/nsca_training_load_chart.pdf)

## Что такое VO2max?

VO2max, или МПК, — это сколько кислорода тело может усвоить на пределе нагрузки. Чем он выше, тем лучше выносливость. Одной хорошей цифры для всех нет: она зависит от возраста и пола. Часы его не измеряют, а оценивают по пульсу, и обычно близко, пишет Cleveland Clinic. После 30 лет он падает на 5–10 % за десять лет, а тренировками его можно поднять на 10–15 % за несколько месяцев. Больше всего обычно даёт сочетание интенсивной и умеренной нагрузки. Примерно наполовину он зависит от генов.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [What is VO2 max and how to calculate it](https://health.clevelandclinic.org/what-is-vo2-max-and-how-to-calculate-it)
Научные источники:
- Hawkins & Wiswell. Sports Med, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/12974656/)
- Milanović et al., Sports Med, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26243014/)
- Bouchard et al., Med Sci Sports Exerc, 1998. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/9502354/)

## Нужна ли растяжка после тренировки?

Растяжка после тренировки не меняет боль в мышцах и восстановление силы: так вышло в обзоре 11 исследований. Зато, пишет NHS, такая растяжка помогает расслабиться, постепенно успокоить пульс и стать гибче. Каждую позу там советуют держать 15–20 секунд.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to stretch after exercising](https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/)
Научные источники:
- Afonso et al., Front Physiol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34025459/)

## Можно ли в сауну после тренировки?

Большинству здоровых взрослых в сауну после тренировки можно. Harvard Health советует сидеть не дольше 15–20 минут, потом выпить 2–4 стакана воды и остывать постепенно. Жир сауна не сжигает: вес уходит с потом и возвращается с водой, пишет Cleveland Clinic. С алкоголем сауну не сочетают: для сердца это опасно. При болезни сердца и высоком давлении сначала спрашивают врача.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health, США: [Sauna Health Benefits: Are saunas healthy or harmful?](https://www.health.harvard.edu/heart-health/saunas-and-your-health)
- Cleveland Clinic, США: [Sauna Benefits](https://health.clevelandclinic.org/sauna-benefits)
Научные источники:
- Hannuksela & Ellahham. Am J Med, 2001. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11165553/)

## Нужна ли ледяная ванна после тренировки?

Ледяная ванна может мешать тем, кто растит мышцы: в опыте на 21 мужчине за 12 недель сила и мышцы выросли меньше у тех, кто после каждой силовой сидел в холодной воде. Особенно мешает холод в первые четыре часа после силовой, пишет Cleveland Clinic. Боль в мышцах холод, похоже, уменьшает, но исследования небольшие и слабые, говорится в обзоре Cochrane. При болезни сердца, высоком давлении, диабете и беременности сначала спрашивают врача.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [What to know about cold plunges](https://health.clevelandclinic.org/what-to-know-about-cold-plunges)
Научные источники:
- Roberts et al., J Physiol, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26174323/)
- Bleakley et al., Cochrane, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22336838/)

## Помогает ли массажный ролик?

Массажный ролик немного помогает. Это плотный валик, на котором прокатывают мышцы, такой самомассаж называют МФР. По обзору 21 исследования, прокатка до тренировки прибавляет около 4 % гибкости, а после неё боль в мышцах ощущается примерно на 6 % слабее. На силу и скорость эффект совсем небольшой, а иногда его нет.

Проверено: 23.12.2026.

Научные источники:
- Wiewelhove et al., Front Physiol, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31024339/)
- Hendricks et al., J Bodyw Mov Ther, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32507141/)

## Полезно ли гулять после еды?

Лёгкая ходьба помогает сгладить подъём сахара после еды. В обзоре 7 опытов сахар и инсулин росли меньше у тех, кто прерывал сидение короткой спокойной ходьбой. Просто постоять тоже помогало, но слабее. Выходить можно сразу: по другому обзору, чем раньше после еды начинали идти, тем меньше рос сахар.

Проверено: 23.12.2026.

Научные источники:
- Buffey et al., Sports Med, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35147898/)
- Engeroff et al., Sports Med, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36715875/)

## Почему колет в боку при беге?

Почему колет в боку, точно неизвестно. Вероятнее всего, раздражается оболочка, которая выстилает живот изнутри, пишут авторы обзора 2015 года. За год такое бывало примерно у 70 % бегунов. Чаще колет после большого количества еды и сладких напитков, поэтому их советуют убрать хотя бы за два часа до бега. Надёжного способа снять боль не нашли. Если бок болит и без нагрузки, с этим идут к врачу.

Проверено: 23.12.2026.

Научные источники:
- Morton & Callister. Sports Med, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25178498/)
- Morton & Callister. Med Sci Sports Exerc, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10694128/)

## Работает ли предтреник?

Лучше всего в предтренике проверен кофеин: он может прибавить выносливости, силы и мощности, пишет Национальный институт здоровья США (NIH). Здоровым взрослым европейское ведомство EFSA советует не больше 400 мг кофеина в день, вместе с кофе и чаем. У бета-аланина эффект небольшой и не всегда, от него часто покалывает кожу. О цитруллине работ мало, и результаты в них разные. Большинство смесей никто не проверял, поэтому, насколько они работают и безопасны, неизвестно.

Проверено: 23.12.2026.

Справочники для населения:
- NIH ODS, США: [Dietary Supplements for Exercise and Athletic Performance](https://ods.od.nih.gov/factsheets/ExerciseAndAthleticPerformance-Consumer/)
- EFSA, Европейский союз: [Caffeine](https://www.efsa.europa.eu/en/topics/topic/caffeine)
Научные источники:
- Guest NS et al. International society of sports nutrition position stand: caffeine and exercise performance. Journal of the International Society of Sports Nutrition, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33388079/)

## Можно ли тренироваться, если болит спина? · вопрос о здоровье · нужна проверка специалистом

При обычной боли в спине NHS советует двигаться и не лежать подолгу. Чаще всего она проходит за несколько недель. Помогают ходьба, плавание, йога и пилатес, а если от упражнения больнее, его прекращают и обращаются за советом к врачу. К врачу также идут, если через несколько недель не легче, боль сильнее ночью или вес падает без причины. Скорую вызывают, если немеют или слабеют обе ноги, пропадает чувствительность вокруг половых органов или заднего прохода, трудно помочиться, болит в груди или боль началась после серьёзной аварии.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Back pain](https://www.nhs.uk/conditions/back-pain/)

## Можно ли тренироваться при высоком давлении? · вопрос о здоровье · нужна проверка специалистом

Движение давление снижает: в сводке 270 опытов, где было почти 16 тысяч человек, верхнее давление падало в среднем на 4–8 единиц. Работали и кардио, и силовые, а сильнее всего статика, например стульчик у стены. NHS при высоком давлении советует от 150 минут движения в неделю. Какая нагрузка подходит и можно ли начинать, решает врач, особенно если давление не держится в норме.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [High blood pressure](https://www.nhs.uk/conditions/high-blood-pressure/)
Научные источники:
- Edwards et al., Br J Sports Med, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37491419/)

## Чем опасны стероиды? · вопрос о здоровье · нужна проверка специалистом

Анаболические стероиды — это лекарства по рецепту, и принимать их ради мышц NHS называет опасной привычкой: страдают сердце, печень и почки, бывают трудности с зачатием, а бросить непросто. У подростков может остановиться рост. Со стороны бывают заметны сильные прыщи, выпадение волос, перепады настроения и агрессия. Если бросить не получается, с этим обычно идут к врачу: он поможет сделать это безопасно.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Anabolic steroid misuse](https://www.nhs.uk/conditions/anabolic-steroid-misuse/)

## Можно ли тренироваться во время месячных?

Тренироваться во время месячных можно, если хочется. NHS советует при болезненных месячных даже лёгкое движение: йогу, плавание, ходьбу, велосипед. По обзору 78 исследований, в первые дни цикла результат может быть чуть ниже, но разница совсем небольшая и у всех разная. Если месячные стали больнее, обильнее или нерегулярными, с этим идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Period pain](https://www.nhs.uk/conditions/period-pain/)
Научные источники:
- McNulty et al., Sports Med, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32661839/)

## Можно ли подростку в тренажёрный зал?

Подростку в зал можно, если рядом взрослый, который учит технике. Клиника Мэйо (США) пишет, что начинать можно уже с 7–8 лет, с лёгких весов: один-два подхода по 8–12 повторов. Зонам роста лёгкие веса и много повторов под присмотром не вредят, пишет американская академия педиатрии (AAP). Рекордные веса она не советует, пока рост не закончился. При высоком давлении, эпилепсии или болезни сердца сначала спрашивают врача.

Проверено: 23.12.2026.

Справочники для населения:
- AAP, США: [Strength Training](https://www.healthychildren.org/English/healthy-living/sports/Pages/Strength-Training.aspx)
- Mayo Clinic, США: [Strength training: OK for kids?](https://www.mayoclinic.org/healthy-lifestyle/tween-and-teen-health/in-depth/strength-training/art-20047758)

## За сколько дней вырабатывается привычка?

Обычно нужно месяца два и больше, а не 21 день. В исследованиях о здоровых привычках половина людей привыкала примерно за 59–66 дней, в среднем выходило 106–154, а у разных людей от 4 до 335 дней. Лучше закреплялись утренние дела и те, что человек выбрал сам, пишут авторы обзора 2024 года.

Проверено: 23.12.2026.

Научные источники:
- Singh et al., Healthcare, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39685110/)
- Gardner et al., Br J Gen Pract, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23211256/)

## Вредно ли переставлять будильник?

О повторном будильнике однозначного ответа нет. В опыте с людьми, которые к этому привыкли (31 человек), полчаса с повтором будильника стоили около 6 минут сна, а голова после подъёма работала не хуже, местами даже лучше. В другом опыте, с 10 студентами, после повторов сонливость проходила дольше, чем после одного сигнала. Оба опыта маленькие.

Проверено: 23.12.2026.

Научные источники:
- Sundelin et al., J Sleep Res, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37849039/)
- Ogawa et al., J Physiol Anthropol, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36587230/)

## Нужно ли ждать 90 минут с утренним кофе?

Ждать 90 минут с кофе не обязательно. Говорят, что из-за кофе сразу после подъёма днём накрывает усталость, но данных об этом не нашли, пишут авторы обзора 2024 года.

Проверено: 23.12.2026.

Научные источники:
- Antonio et al., J Int Soc Sports Nutr, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38466174/)

## Полезен ли холодный душ?

В опыте с 3 тысячами человек те, кто месяц заканчивал душ холодной водой на 30–90 секунд, на 29 % реже пропускали работу по болезни. Но самих дней болезни меньше не стало. Людей с тяжёлыми болезнями в опыт не брали. Холод поднимает давление и нагружает сердце, поэтому при болезни сердца или высоком давлении сначала спрашивают врача.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [What to know about cold plunges](https://health.clevelandclinic.org/what-to-know-about-cold-plunges)
Научные источники:
- Buijze et al., PLoS One, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27631616/)

## Сколько нужно бывать на природе?

Хорошее самочувствие чаще отмечали те, кто проводил на природе от двух часов в неделю: так вышло в исследовании почти 20 тысяч человек. За один раз или за несколько, разницы не было. Это наблюдение, а не опыт: возможно, здоровые люди просто чаще гуляют. Лес, похоже, снимает и стресс: почти во всех 22 исследованиях из обзора 2019 года после него снижался кортизол, хотя помочь могло и само ожидание пользы.

Проверено: 23.12.2026.

Научные источники:
- White et al., Sci Rep, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31197192/)
- Antonelli et al., Int J Biometeorol, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31001682/)

## Сколько быть на солнце ради витамина D?

Точного времени на солнце NHS не называет. В Великобритании с конца марта до конца сентября большинству людей хватает солнца, а осенью и зимой советуют подумать о добавке 10 мкг в день. Тем, кто почти не бывает на улице или закрывает кожу, — круглый год. При тёмной коже — тоже. Загорать для этого не обязательно: безопасного загара, пишет NHS, не бывает. Летом с 11 до 15 часов держатся тени, крем берут с SPF не ниже 30.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamin D](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)
- NHS, Великобритания: [Sunscreen and sun safety](https://www.nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety/)

## Влияют ли магнитные бури на самочувствие?

Возможно, магнитные бури влияют на часть людей. По обзору 2023 года, во время сильных бурь давление у некоторых повышалось примерно на 3–8 единиц, чаще у женщин и у людей с гипертонией. У остальных разницы не находили, и почему так, неясно. Связи с головной болью два исследования не увидели, в одном из них разобрали 63 миллиона сообщений в соцсети. Пользы от прогноза бурь для лечения пока не показали. Если давление скачет, с этим идут к врачу, какой бы ни был прогноз.

Проверено: 23.12.2026.

Научные источники:
- Mayrovitz. Cureus, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37868483/)
- Milojević. Sci Rep, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28008966/)
- Arnaut et al., Int J Biometeorol, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42955385/)

## Помогает ли дневник благодарности? · нужна проверка специалистом

Дневник благодарности, похоже, немного помогает. Это записи о том, за что человек благодарен, например в конце дня. В сводке 64 опытов у тех, кто делал упражнения на благодарность, было лучше психическое здоровье и меньше признаков тревоги и подавленности. Авторы считают их дополнением к другой помощи, а не заменой. Если плохо долго, с этим идут к врачу или психологу.

Проверено: 23.12.2026.

Научные источники:
- Diniz et al., Einstein, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37585888/)
- Choi et al., Proc Natl Acad Sci U S A, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40627390/)

## Как справиться со злостью? · нужна проверка специалистом

Обычно помогает сначала сделать паузу: досчитать до десяти, спокойно подышать и только потом отвечать, советует NHS. С решениями обычно советуют подождать: время само ослабляет влияние чувств, пишут авторы научного обзора 2015 года. Ещё помогает поговорить с тем, кто в ссоре не участвует. «Выпустить пар» не помогает: в сводке 154 исследований злость снижали занятия, которые успокаивают. А если она долго не отпускает или дело доходит до агрессии, с этим обычно идут к врачу или психологу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Get help with anger](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anger/)
Научные источники:
- Lerner et al., Annu Rev Psychol, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25251484/)
- Kjærvik & Bushman. Clin Psychol Rev, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38518585/)

## Когда идти к психологу? · нужна проверка специалистом

Ждать проблемы или диагноза не обязательно. К психологу идут и когда тяжело, и чтобы лучше понять себя. Но если есть опасность для себя или других, помощь нужна сразу, без записи: звонят в экстренную службу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Talking therapies](https://www.nhs.uk/tests-and-treatments/talking-therapies/)
- BACP, Великобритания: [Introduction to counselling and psychotherapy](https://www.bacp.co.uk/media/23321/introduction-to-counseling-psychotherapy-1510.pdf)
- Mind, Великобритания: [Understanding therapy and counselling](https://www.mind.org.uk/information-support/drugs-and-treatments/talking-therapy-and-counselling/understanding-therapy-and-counselling/)

## Что такое дофаминовый детокс? · нужна проверка специалистом

Дофаминовый детокс — это когда на время отказываются от быстрых удовольствий: телефона, игр, соцсетей, покупок. Дофамин от этого не падает, название неверное, пишет Harvard Health. Полезная часть — короткие перерывы от того, что затягивает: например, вечер или выходной без экрана. Отказываться от еды, движения и общения там считают вредным.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health, США: [Dopamine fasting: Misunderstanding science spawns a maladaptive fad](https://www.harvardhealth.org/blog/dopamine-fasting-misunderstanding-science-spawns-a-maladaptive-fad-2020022618917)

## Как перестать откладывать дела? · нужна проверка специалистом

Обычно помогает представить цель и то, что может помешать, а потом заранее решить: «если случится это, я сделаю то». В сводке 21 исследования такой приём помогал доводить дела до конца, хотя эффект небольшой. NHS советует ещё начинать всего с пяти минут: так дело кажется посильнее. Чаще откладывают неприятные дела, дела с далёким сроком и те, в которых человек не уверен. А если справиться долго не получается, с этим обычно идут к психологу: лучше других в опытах выглядела когнитивно-поведенческая терапия.

Проверено: 23.12.2026.

Справочники для населения:
- NHS (Every Mind Matters), Великобритания: [Tackling your to-do list](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-to-do-list/)
Научные источники:
- Wang et al., Front Psychol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34054628/)
- Rozental et al., Front Psychol, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30214421/)
- Steel. Psychol Bull, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17201571/)

## Вредно ли много работать?

Если работать 55 часов в неделю и больше, со временем это сказывается на сердце и сосудах. К такому выводу пришли ВОЗ и Международная организация труда, когда сравнили таких людей с теми, кто работает 35–40 часов.

Проверено: 23.12.2026.

Научные источники:
- Pega et al., Environ Int, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34011457/)
- Kivimäki et al., Lancet, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26298822/)

## Помогает ли белый шум уснуть?

Что белый шум помогает уснуть, надёжно не показано: в обзоре 38 работ качество доказательств назвали очень низким. Авторы предупреждают, что постоянный шум может и мешать сну, и вредить слуху, поэтому его обычно не включают громко и на всю ночь.

Проверено: 23.12.2026.

Научные источники:
- Riedy et al., Sleep Med Rev, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33007706/)
- Capezuti et al., J Clin Sleep Med, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34964434/)

## Что такое ВСР?

ВСР, или вариабельность пульса, — это маленькая разница во времени между ударами сердца. Высокая обычно говорит, что тело легко приспосабливается к переменам, пишет Cleveland Clinic. С возрастом она снижается, а ещё от плохого сна и стресса. Браслеты и часы обычно измеряют её неточно. Сравнивать себя с другими нет смысла: норма у каждого своя.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Heart Rate Variability (HRV)](https://my.clevelandclinic.org/health/symptoms/21773-heart-rate-variability-hrv)

## Какой кислород в крови нормальный? · вопрос о здоровье · нужна проверка специалистом

Насыщение крови кислородом у большинства здоровых людей 95–100 %, пишет FDA (США). На большой высоте и при болезнях лёгких и сердца бывает ниже. Прибор может ошибаться: из-за холодных рук, лака на ногтях, тёмной кожи, плохого кровообращения, курения. MedlinePlus советует при 92 % и ниже связаться с врачом, при 88 % и ниже — немедленно обратиться за помощью, даже без жалоб. Учитывают и индивидуальные указания врача. Когда трудно дышать, синеют губы или болит в груди, помощь нужна сразу, какой бы ни была цифра.

Проверено: 26.12.2026.

Справочники для населения:
- FDA, США: [Pulse Oximeter Basics](https://www.fda.gov/consumers/consumer-updates/pulse-oximeter-basics)
- MedlinePlus (National Library of Medicine), США: [Pulse Oximetry](https://medlineplus.gov/lab-tests/pulse-oximetry)

## Вредны ли снюс и никотиновые пакетики?

Снюс и никотиновые пакетики CDC (США) безопасными не считает: никотин вызывает сильную зависимость, а табак, который держат во рту, повышает риск рака. У пакетиков ZYN этот риск ниже, чем у сигарет, но безопасными они от этого не становятся, пишет FDA. Как средство бросить курить их в США не одобрили. Подросткам, беременным и тем, кто не употребляет никотин, CDC не советует их совсем.

Проверено: 23.12.2026.

Справочники для населения:
- CDC, США: [Nicotine Pouches](https://www.cdc.gov/tobacco/nicotine-pouches/index.html)
- FDA, США: [FDA Authorizes Marketing of 20 ZYN Nicotine Pouch Products](https://www.fda.gov/news-events/press-announcements/fda-authorizes-marketing-20-zyn-nicotine-pouch-products-after-extensive-scientific-review)
- CDC, США: [Health Effects of Smokeless Tobacco](https://www.cdc.gov/tobacco/other-tobacco-products/smokeless-tobacco-health-effects.html)

## Помогает ли вода худеть?

Вода немного помогает худеть, если пить её перед едой. В трёх опытах взрослые с лишним весом, часть из них на диете, выпивали примерно по пол-литра перед каждым основным приёмом пищи и за 3–12 месяцев худели заметнее остальных. В одном из опытов разница за 12 недель составила 1,3 кг. Опытов мало, и авторы обзора называют данные ограниченными. Скачки на килограмм-два за день — тоже вода: её задерживают соль и углеводы, а жир за день не меняется.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [7 Possible Reasons Why Your Weight Fluctuates](https://health.clevelandclinic.org/weight-fluctuations)
- NHS Grampian, Великобритания: [Weight fluctuation](https://nhsgrampian.org/service-hub/eating-disorder-mcn/patients--carers/anorexia---further-information/weight-fluctuation) — подтверждает частично
Научные источники:
- Hakam et al., JAMA Netw Open, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39585691/)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Есть ли польза от матчи?

Польза у матчи есть, но скромная. По обзору 2023 года, в опытах на людях матча немного улучшала внимание и память и снижала стресс, а на настроение не влияла. Опытов мало, поэтому твёрдых выводов авторы не делают, а влияние на вес проверяли только на животных. Кофеина в чашке 38–89 мг, пишет Harvard Health: обычно больше, чем в зелёном чае, и меньше, чем в кофе. Матча на воде обходится без сахара, а в напитках с матчей из кофеен его бывает 20–50 г.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health Publishing, США: [Matcha: A look at possible health benefits](https://www.health.harvard.edu/staying-healthy/matcha-a-look-at-possible-health-benefits)
- Cleveland Clinic, США: [Matcha Health Benefits](https://health.clevelandclinic.org/matcha-health-benefits)
Научные источники:
- Sokary et al., Curr Res Food Sci, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36582446/)

## Помогает ли массаж уснуть?

Массаж может помочь уснуть, но доказательств мало. В обзоре десяти исследований с пациентами больниц массаж, особенно стоп, улучшал сон по их ощущениям, а надёжность этих данных авторы назвали низкой. Похожий результат был у людей после тяжёлой болезни. Здоровых в этих обзорах не было, поэтому обещать им то же самое нельзя. Риск вреда от массажа низкий, пишет NCCIH (США): редкие осложнения бывали, часть из них после жёсткого, глубокого массажа.

Проверено: 23.12.2026.

Справочники для населения:
- NCCIH (NIH), США: [Massage Therapy: What You Need To Know](https://www.nccih.nih.gov/health/massage-therapy-what-you-need-to-know) — подтверждает частично
Научные источники:
- Fang et al., J Clin Nurs, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36823692/)
- Samuel et al., J Cancer Surviv, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33269414/)

## Какая еда помогает лучше спать?

Продукта, который надёжно усыпляет, не нашли. В обзоре 2016 года есть намёки на пользу молока, жирной рыбы, киви и кислой вишни, но авторы пишут, что исследований пока мало. Больше видна связь со всем рационом: у 34 взрослых сон был спокойнее после дней, когда они ели больше овощей и фруктов, а в опыте с 26 людьми клетчатка была связана с более глубоким сном, насыщенные жиры — с менее глубоким. Перед сном важнее, чего избегать: NHS советует не есть много поздно вечером и за 6 часов до сна не пить кофе, чай и алкоголь.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- St-Onge et al., Adv Nutr, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27633109/)
- St-Onge et al., J Clin Sleep Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26156950/)
- Boege et al., Sleep Health, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40506285/)

## Вредно ли есть перед экраном или на ходу?

За экраном легче съесть больше, и часто не сразу, а в следующий раз. Это показал обзор 50 исследований: если за едой отвлекались, потом ели больше, а перед телевизором немного больше уходило и за самой едой. О еде на ходу данных мало. В опыте с 60 женщинами те, кто обычно себя ограничивает, после батончика, съеденного при ходьбе, потом ели больше, чем остальные. Помогает помнить о съеденном: когда людям напоминали о прошлой еде, они съедали меньше. На время еды экраны обычно убирают. Семьям с детьми Американская академия педиатрии (AAP) советует то же: все устройства в сторону, еда за общим столом.

Проверено: 24.12.2026.

Справочники для населения:
- AAP, США: [Food and TV: Not a Healthy Mix](https://healthychildren.org/english/family-life/media/pages/food-and-tv-not-a-healthy-mix.aspx)
Научные источники:
- Gough et al., Am J Clin Nutr, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41999952/)
- Robinson et al., Am J Clin Nutr, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23446890/)
- Ogden et al., J Health Psychol, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26296575/)

## Почему упали рабочие веса в зале? · вопрос о здоровье

Просадка на несколько процентов бывает и без причины: в обзоре 32 исследований обычный разброс между двумя замерами силы был около 4 %. Результат снижают ещё недосып, перерыв в занятиях и стресс: в опыте за четыре дня после тяжёлой тренировки те, у кого его было больше, восстанавливались хуже. Утром сила ниже, чем вечером, если нет привычки тренироваться утром. Дефицит калорий в исследованиях мешал растить мышцы, но не силу. Если результат не возвращается после отдыха, а усталость держится неделями, причину ищут с врачом.

Проверено: 23.12.2026.

Научные источники:
- Grgic et al., Sports Med Open, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32681399/)
- Craven J et al. Effects of Acute Sleep Loss on Physical Performance: A Systematic and Meta-Analytical Review. Sports Medicine, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35708888/)
- Mujika I, Padilla S. Detraining: loss of training-induced physiological and performance adaptations. Part I: short term insufficient training stimulus. Sports Medicine, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10966148/)
- Stults-Kolehmainen et al., J Strength Cond Res, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24343323/)
- Grgic et al., Chronobiol Int, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30704301/)
- Murphy & Koehler. Scand J Med Sci Sports, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34623696/)
- Meeusen R et al. Prevention, diagnosis, and treatment of the overtraining syndrome: joint consensus statement of the ECSS and the ACSM. Medicine & Science in Sports & Exercise, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23247672/)

## Почему рабочие веса не растут?

Со временем сила прибавляется всё медленнее. В записях 14 690 человек, которые занимались раз в неделю, за первый год она выросла на 30–50 %, а через год-два рост почти остановился. В обзорах сила росла больше, когда нагрузку меняли по плану, чередуя тяжёлые и лёгкие дни или недели, и когда подходов за неделю было больше. Вес обычно прибавляют на 2–10 %, когда в подходе получается на 1–2 повторения больше намеченного. Восстановлению мешают недосып и стресс.

Проверено: 23.12.2026.

Научные источники:
- Steele et al., Res Q Exerc Sport, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35591809/)
- Moesgaard et al., Sports Med, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35044672/)
- Ralston et al., Sports Med, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28755103/)
- American College of Sports Medicine, Med Sci Sports Exerc, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19204579/)
- Knowles OE et al. Inadequate sleep and muscle strength: Implications for resistance training. Journal of Science and Medicine in Sport, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29422383/)
- Stults-Kolehmainen et al., J Strength Cond Res, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24343323/)

## Можно ли сладкое после тренировки?

Сладкое после тренировки можно в пределах дневной нормы сахара. ВОЗ советует, чтобы свободный сахар давал меньше 10 % калорий: при 2000 ккал это меньше 50 г, а лучше вдвое меньше. Быстрые углеводы сразу после нагрузки нужны, когда до следующей тяжёлой тренировки меньше четырёх часов: так скорее пополняется гликоген, запас углеводов в мышцах, пишет Международное общество спортивного питания. В остальных случаях спешить некуда: важнее, сколько белка и углеводов набирается из еды за день.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- Kerksick CM et al. International society of sports nutrition position stand: nutrient timing. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28919842/)
- Thomas DT, Erdman KA, Burke LM. American College of Sports Medicine Joint Position Statement. Nutrition and Athletic Performance. Medicine & Science in Sports & Exercise, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26891166/)

## Чем кавендиш отличается от обычного банана?

Кавендиш и есть обычный банан: в мировой торговле почти все бананы этого сорта, поэтому и банан из магазина обычно он. Так пишет ФАО, продовольственная организация ООН. В мировом урожае этот сорт занимает почти половину, а всего сортов больше тысячи. Заметно отличаются овощные бананы, плантаны: это бананы для готовки, а кавендиш относится к десертным.

Проверено: 23.12.2026.

Справочники для населения:
- ФАО, международная: [Bananas](https://www.fao.org/markets-and-trade/commodities-overview/bananas-tropical-fruits/bananas/en)
- ФАО, международная: [The World Banana Economy, 1985–2002](https://www.fao.org/4/y5102e/y5102e04.htm)

## В каком сорте яблок меньше сахара и калорий?

Меньше всего сахара у гренни смит, но разница между сортами небольшая. По данным USDA, в 100 г яблока с кожицей у гренни смит 59 ккал и 10,6 г сахара, у фуджи 65 ккал и 13,3 г. Гала, ханикрисп и ред делишес между ними. Размер яблока меняет больше, чем сорт: лишние 50 г — это примерно 30 ккал. Сахар в целых фруктах ограничивать не нужно, пишет NHS: свободным он не считается.

Проверено: 23.12.2026.

Справочники для населения:
- USDA FoodData Central, США: [Apples, granny smith, with skin, raw](https://fdc.nal.usda.gov/food-details/1750342/nutrients)
- NHS, Великобритания: [Sugar: the facts](https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/)
- USDA FoodData Central, США: [Apples, fuji, with skin, raw](https://fdc.nal.usda.gov/food-details/1750340/nutrients)

## Помогает ли психотерапия? · нужна проверка специалистом

Психотерапия многим помогает, но не всем. В сводке 228 опытов с людьми в депрессии через два месяца заметно легче было 41 % тех, кто ходил на терапию, и 17 % тех, кто получал обычную помощь. NHS называет и другое, с чем она помогает: тревога, страхи, навязчивые мысли, тяжёлые события, жизнь с долгой болезнью. Если в первый раз не помогло, иногда дело в том, что не подошёл специалист или вид терапии, и позже можно попробовать снова, пишет Mind (Великобритания).

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Talking therapies](https://www.nhs.uk/tests-and-treatments/talking-therapies/)
- Mind, Великобритания: [Understanding therapy and counselling](https://www.mind.org.uk/information-support/drugs-and-treatments/talking-therapy-and-counselling/understanding-therapy-and-counselling/)
Научные источники:
- Cuijpers et al., Acta Psychiatr Scand, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34107050/)

## Чем отличаются психолог, психотерапевт и психиатр? · нужна проверка специалистом

Психиатр — врач: он разбирается, есть ли болезнь, и может назначить лекарства. Психолог помогает разговором, а лекарств обычно не назначает. Психотерапевт лечит разговором по особому методу, а кто так называется, зависит от страны: в Германии это и врачи, и психологи с дополнительным обучением. Терапевт без «психо» — обычный врач, с него часто и начинают: он подскажет, к кому идти.

Проверено: 25.12.2026.

Справочники для населения:
- APA, США: [What is the Difference Between Psychologists, Psychiatrists and Social Workers?](https://www.apa.org/ptsd-guideline/patients-and-families/psychotherapy-professionals.pdf)
- NHS, Великобритания: [Talking therapies](https://www.nhs.uk/tests-and-treatments/talking-therapies/)
- gesundheitsinformation.de (IQWiG), Германия: [Wer bietet eine Psychotherapie an?](https://www.gesundheitsinformation.de/wer-bietet-eine-psychotherapie-an.html)
- MSD Manual, международная: [Типы специалистов в области психического здоровья](https://www.msdmanuals.com/ru/home/multimedia/table/типы-специалистов-в-области-психического-здоровья)
- Healthdirect Australia, Австралия: [Talking to your doctor (GP) about mental health](https://www.healthdirect.gov.au/talking-to-your-doctor-gp-about-mental-health)

## Сколько нужно спать ребёнку и подростку?

Американская академия медицины сна (AASM) называет такие ориентиры детского сна за сутки, вместе с дневным: с 4 месяцев до года 12–16 часов, в 1–2 года 11–14, в 3–5 лет 10–13, в 6–12 лет 9–12, в 13–18 лет 8–10. Для малышей до трёх месяцев ВОЗ называет 14–17 часов. Потребность у детей разная: на неё влияют и гены, и образ жизни. Если кажется, что ребёнок спит слишком мало или слишком много, об этом обычно говорят с педиатром.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ, международная: [To grow up healthy, children need to sit less and play more](https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more)
- CDC, США: [Sleep in Middle and High School Students](https://archive.cdc.gov/www_cdc_gov/healthyschools/features/students-sleep.htm)
Научные источники:
- Paruthi et al., J Clin Sleep Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27250809/)

## Сколько воды нужно ребёнку в день?

Европейское агентство EFSA считает всю воду за день, вместе с молоком, супом и фруктами: в год 1,1–1,2 л, в 2–3 года 1,3 л, в 4–8 лет 1,6 л, в 9–13 лет 1,9 л девочкам и 2,1 л мальчикам. С 14 лет цифры как у взрослых: 2 и 2,5 л. В жару и при активной игре нужно больше. Лучшими напитками для детей NHS называет воду и молоко. Малышам на грудном молоке вода не нужна, пока не начался прикорм.

Проверено: 23.12.2026.

Справочники для населения:
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)
- NHS, Великобритания: [Water, drinks and hydration](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on Dietary reference values for water. EFSA Journal, 2010. [Ссылка](https://doi.org/10.2903/j.efsa.2010.1459)

## Сколько соли и сахара можно детям?

Соли в день NHS советует не больше 2 г в 1–3 года, 3 г в 4–6 лет, 5 г в 7–10 лет и 6 г с 11 лет, как взрослым. Сюда входит и соль из хлеба, сыра, колбасы. Добавленного сахара, вместе с мёдом, соками, смузи и пюре, в день: годовалым до 10 г, в 2–3 года до 14 г, в 4–6 лет до 19 г, в 7–10 лет до 24 г. В кубике около 4 г. Детям до 5 лет сладости, сок и подсластители лучше не предлагать, а фрукты можно. С 5 лет сок и смузи дают во время еды, до 150 мл в день. Малышам до года соль и сахар в еду не добавляют.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Salt in your diet](https://www.nhs.uk/live-well/eat-well/food-types/salt-in-your-diet/)
- NHS, Великобритания: [Sugar: the facts](https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/)

## Сколько двигаться ребёнку и сколько можно экрана?

Норму для детей считают в минутах, а не в шагах. В 1–4 года NHS советует не меньше трёх часов движения в день, и сюда входят прогулки и игры. В 3–4 года из них не меньше часа — с учащённым дыханием. С 5 до 18 лет: в среднем не меньше часа в день такого движения, от которого дышат чаще, например бег, велосипед, футбол, танцы или плавание. Полезно и то, что укрепляет мышцы и кости: прыжки, гимнастика, отжимания. Время у экрана в 2–4 года ВОЗ советует держать в пределах часа в день, а до двух лет обходиться без него. После 5 лет NHS советует меньше сидеть и разбивать долгое сидение движением.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for children and young people](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-children-and-young-people/)
- ВОЗ, международная: [To grow up healthy, children need to sit less and play more](https://www.who.int/news/item/24-04-2019-to-grow-up-healthy-children-need-to-sit-less-and-play-more)
- NHS, Великобритания: [Physical activity guidelines for children (under 5 years)](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-children-under-five-years/)

## Чего нельзя есть и пить маленьким детям?

Мёд не дают до года: в нём изредка бывают бактерии, с которыми малышу не справиться. Целые орехи подождут до 5 лет, ими легко подавиться, а молотые или пасту на хлебе можно и раньше. Маленьким детям NHS не советует непастеризованное молоко, мягкие сыры с плесенью, сырые моллюски, чай, кофе и газировку. Коровье молоко как основной напиток подходит после года. Акулу, рыбу-меч и марлина не советуют до 16 лет. Если в семье есть аллергия, перед первым орехом обычно спрашивают педиатра.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Foods to avoid giving babies and young children](https://www.nhs.uk/baby/weaning-and-feeding/foods-to-avoid-giving-babies-and-young-children/)
- NHS, Великобритания: [Drinks and cups for babies and young children](https://www.nhs.uk/baby/weaning-and-feeding/drinks-and-cups-for-babies-and-young-children/)

## Можно ли кофе и чай детям и подросткам?

Американская академия педиатрии (AAP) считает, что детям и подросткам лучше обходиться без кофеина. Европейское агентство EFSA называет уровень, который не вызывает опасений: до 3 мг кофеина в день на килограмм веса. Для подростка весом 50 кг это 150 мг, а в чашке фильтр-кофе 200 мл их около 90. Кофеин есть и в чае, коле, шоколаде. Маленьким детям чай и кофе не подходят, пишет NHS. Энергетики не советуют ни детям, ни подросткам.

Проверено: 23.12.2026.

Справочники для населения:
- AAP, США: [The Effects of Caffeine on Kids: A Parent’s Guide](https://www.healthychildren.org/English/healthy-living/nutrition/Pages/the-effects-of-caffeine-on-kids-a-parents-guide.aspx)
- EFSA, Европейский союз: [Caffeine](https://www.efsa.europa.eu/en/topics/topic/caffeine)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)

## Можно ли худеть ребёнку или подростку? · вопрос о здоровье · нужна проверка специалистом

Диеты детям и подросткам обычно не советуют. Американская академия педиатрии (AAP) предлагает заниматься не весом, а привычками, и лучше всей семьёй. Обычно помогают общие обеды и ужины, движение каждый день, достаточный сон, детские порции вместо взрослых, вода вместо сладкой газировки. Понять на глаз, есть ли лишний вес, трудно: дети растут, и взрослые границы ИМТ им не подходят. Поэтому о весе сначала говорят с педиатром.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Advice for parents of overweight children](https://www.nhs.uk/live-well/healthy-weight/childrens-weight/advice-for-parents-overweight-children/)
Научные источники:
- Golden et al., Pediatrics, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27550979/)

## Нужны ли детям и подросткам протеин, креатин и мелатонин? · вопрос о здоровье · нужна проверка специалистом

Протеин, креатин и мелатонин детям и подросткам обычно не нужны. Белка в 4–17 лет, по данным EFSA, достаточно 0,8–0,9 г на килограмм веса в день, и обычная еда это даёт. Большинству юных спортсменов, которые нормально едят, протеин не нужен, а креатин в этом возрасте, по-видимому, ничего не добавляет, пишет американская академия педиатрии (AAP). Мелатонин иногда ненадолго помогает, но сначала налаживают вечерний режим, а нужен ли он и в какой дозе, решают с педиатром.

Проверено: 23.12.2026.

Справочники для населения:
- AAP, США: [Performance-Enhancing Substances](https://www.healthychildren.org/English/healthy-living/sports/Pages/Performance-Enhancing-Substances.aspx)
- AAP, США: [Melatonin and Children’s Sleep](https://www.healthychildren.org/English/healthy-living/sleep/Pages/melatonin-and-childrens-sleep.aspx)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on Dietary Reference Values for protein. EFSA Journal, 2012;10(2):2557. [Ссылка](https://doi.org/10.2903/j.efsa.2012.2557)

## Какие витамины нужны ребёнку? · вопрос о здоровье · нужна проверка специалистом

NHS в Великобритании советует детям от полугода до 5 лет каждый день витамины A, C и D. Младенцам, которые выпивают больше 500 мл смеси в день, добавки не дают: витамины уже есть в смеси. Витамин D дают по 10 мкг (400 МЕ) весь год с 1 до 4 лет, а старше, как взрослым, советуют осенью и зимой. Больше 25 мкг (1000 МЕ) витамина D в день до года и больше 50 мкг (2000 МЕ) с 1 до 10 лет не дают, и две добавки с ним сразу не сочетают. Остальное обычно даёт разнообразная еда. В разных странах советы отличаются, поэтому набор и дозу подсказывает педиатр.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamins for children](https://www.nhs.uk/baby/weaning-and-feeding/vitamins-for-children/)
- NHS, Великобритания: [Vitamin D](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)

## Сколько железа и кальция нужно ребёнку? · вопрос о здоровье · нужна проверка специалистом

Европейское агентство EFSA называет такие ориентиры на день. Железо: 7 мг в 1–6 лет, 11 мг в 7–11 лет, а с 12 до 17 лет 11 мг мальчикам и 13 мг девочкам. Кальций: 450 мг в 1–3 года, 800 мг в 4–10 лет, 1150 мг в 11–17 лет. Железо есть в мясе, рыбе, крупах, бобовых и яичном желтке, кальций в молочных продуктах, зелёных овощах, бобовых, орехах и рыбе с мягкими косточками, например в сардинах. Препараты железа детям подбирает врач, а хранят их там, где ребёнок не достанет.

Проверено: 23.12.2026.

Справочники для населения:
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)
- NHS, Великобритания: [Iron](https://www.nhs.uk/conditions/vitamins-and-minerals/iron/)

## Что делать, если ребёнок заболел? · вопрос о здоровье · нужна проверка специалистом

С болезнью ребёнка обычно звонят педиатру: советы для взрослых детям часто не подходят. Температура от 38 °C у маленьких бывает нередко и чаще проходит за 1–4 дня, пишет NHS. Дома обычно помогают питьё и покой, а еду дают, если ребёнок сам хочет. Врач нужен сразу малышу до трёх месяцев с температурой от 38 °C и малышу от трёх до шести месяцев с температурой от 39 °C. Скорую вызывают, если ребёнку трудно дышать, он не просыпается или очень вялый, синеют губы, сыпь не бледнеет при нажатии, начались судороги.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [High temperature (fever) in children](https://www.nhs.uk/symptoms/fever-in-children/)
- NHS, Великобритания: [When to get urgent medical help for babies and children under 5](https://www.nhs.uk/baby/health/when-to-get-urgent-medical-help-for-babies-and-children-under-5/)

## Что можно есть и пить кормящей маме? · вопрос о здоровье · нужна проверка специалистом

Особая диета при кормлении не нужна, пишет NHS: подходит обычная разнообразная еда и побольше жидкости. Арахис и другие орехи можно, если на них нет аллергии. Кофеина советуют не больше 200 мг в день, это около двух кружек кофе: он попадает в молоко, и малыш может хуже спать. Жирной рыбы до двух порций в неделю. Без алкоголя спокойнее всего, а если бокал всё же выпит, с кормлением обычно ждут не меньше двух часов. Про лекарства и добавки спрашивают врача или фармацевта и говорят, что кормят грудью.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Breastfeeding and diet](https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/breastfeeding-and-lifestyle/diet/)
- NHS, Великобритания: [Breastfeeding and drinking alcohol](https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/breastfeeding-and-lifestyle/alcohol/)

## Сколько воды пить при беременности и кормлении грудью?

При беременности и кормлении пьют чуть больше обычного. К обычным 2 л в день европейское агентство EFSA прибавляет около 0,3 л при беременности и около 0,7 л при кормлении грудью: получается примерно 2,3 и 2,7 л. Сюда входит вся вода, в том числе из супа, овощей и фруктов. Удобно, когда во время кормления рядом стоит стакан воды, пишет NHS. В жару и при нагрузке воды нужно больше. Если врач дал свой совет о жидкости, ориентируются на него.

Проверено: 23.12.2026.

Справочники для населения:
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)
- NHS, Великобритания: [Water, drinks and hydration](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on Dietary reference values for water. EFSA Journal, 2010. [Ссылка](https://doi.org/10.2903/j.efsa.2010.1459)

## Сколько калорий и белка нужно при беременности и кормлении грудью?

Калорий при беременности и кормлении нужно немного больше обычного. Европейское агентство EFSA прибавляет к обычной норме в первые три месяца беременности около 70 ккал в день, в следующие три около 260, в последние около 500. Если ребёнка кормят только грудью, в первые полгода это тоже около 500 ккал. Белка при беременности прибавляют 1 г, 9 г и 28 г в день по третям срока, при кормлении 19 г в первые полгода и 13 г потом. Это средние цифры, а не личный расчёт. Если врач дал свой совет о питании, ориентируются на него.

Проверено: 23.12.2026.

Справочники для населения:
- EFSA, Европейский союз: [Dietary Reference Values for nutrients: Summary report](https://www.efsa.europa.eu/sites/default/files/2017_09_DRVs_summary_report.pdf)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on Dietary Reference Values for protein. EFSA Journal, 2012;10(2):2557. [Ссылка](https://doi.org/10.2903/j.efsa.2012.2557)

## Какие витамины нужны при беременности? · вопрос о здоровье · нужна проверка специалистом

При беременности NHS советует две добавки. Фолиевую кислоту, 400 мкг в день, пьют до 12-й недели, а начинать лучше ещё за три месяца до зачатия. Витамин D, 10 мкг (400 МЕ) в день, с октября по март. Иногда, например при диабете, фолиевой кислоты нужно больше, и её выписывает врач. Железо добавляют по анализам. Жир печени трески и добавки с витамином A не подходят: его избыток вреден ребёнку. Остальное обычно даёт разнообразная еда, а о других добавках спрашивают врача или акушерку.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Pregnancy vitamins and supplements](https://www.nhs.uk/pregnancy/keeping-well/pregnancy-vitamins-and-supplements/)
- ВОЗ, международная: [Periconceptional folic acid supplementation to prevent neural tube defects](https://www.who.int/tools/elena/interventions/folate-periconceptional) — подтверждает частично

## Сколько веса набирают при беременности? · вопрос о здоровье · нужна проверка специалистом

За беременность чаще всего набирают 10–12,5 кг, и основная прибавка приходится на время после 20-й недели, пишет NHS. Разброс при этом большой. Есть за двоих не нужно, даже если ждут двойню, но и для диет это не время. Обычно хватает разнообразной еды и привычного движения. Если вес беспокоит или до беременности ИМТ был ниже 18,5 или выше 30, совет дают врач или акушерка.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Weight gain in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/weight-gain/)
- NHS, Великобритания: [Have a healthy diet in pregnancy](https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/)

## Когда можно тренироваться после родов? · вопрос о здоровье · нужна проверка специалистом

После обычных родов начинают, когда появляются силы: с ходьбы, лёгкой растяжки, упражнений для тазового дна. Перед бегом, аэробикой и прыжками NHS советует дождаться осмотра через 6 недель. После кесарева или трудных родов восстановление дольше, и о нагрузках сначала говорят с врачом или акушеркой. Плавать обычно можно через неделю после того, как прошли выделения. Первые месяцы связки мягче обычного, а мышцы живота и поясницы слабее, поэтому нагрузку прибавляют понемногу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Keeping fit and healthy with a baby](https://www.nhs.uk/baby/support-and-services/keeping-fit-and-healthy-with-a-baby/)

## Как вернуть форму и похудеть после родов, в том числе при кормлении грудью? · вопрос о здоровье · нужна проверка специалистом

После родов обычно хватает разнообразной еды и спокойного движения, например быстрой ходьбы по полчаса в день. На количество и качество молока это не влияет, пишет NHS. За беременность мышцы живота часто расходятся, и щель между ними обычно закрывается к 8-й неделе сама. Начинают с упражнений для тазового дна и глубоких мышц живота, а скручивания, планку и прыжки оставляют на потом. Если через 8 недель щель всё ещё заметна, её показывают врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Keeping fit and healthy with a baby](https://www.nhs.uk/baby/support-and-services/keeping-fit-and-healthy-with-a-baby/)
- NHS, Великобритания: [Your post-pregnancy body](https://www.nhs.uk/baby/support-and-services/your-post-pregnancy-body/)

## Что делать после срыва с диеты или переедания?

Один срыв не значит, что всё пропало: они бывают у всех, пишут американские ведомства здравоохранения CDC и NIDDK. Обычно помогает как можно скорее вернуться к привычной еде, не дожидаясь понедельника, и подумать, что выручит в похожий раз. Пропускать после этого еду NHS не советует: от голода тянет перекусывать ещё больше. В исследовании 2021 года те, кто относился к срыву спокойнее, увереннее продолжали, хотя на вес это не повлияло. А гибкие правила связаны с более редким перееданием, чем жёсткие запреты. Если переедание повторяется часто и остановиться не получается, с этим обычно идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- CDC, США: [Steps for Losing Weight](https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html)
- NIDDK, США: [Changing Your Habits for Better Health](https://www.niddk.nih.gov/health-information/diet-nutrition/changing-habits-better-health)
- NHS, Великобритания: [Tips to help you lose weight](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/)
- NHS, Великобритания: [Binge eating disorder](https://www.nhs.uk/mental-health/conditions/binge-eating/overview/)
Научные источники:
- Thøgersen-Ntoumani et al., Br J Health Psychol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33368932/)
- Westenhoefer et al., Int J Eat Disord, 1999. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10349584/)

## Почему весь день хочется спать? · вопрос о здоровье · нужна проверка специалистом

Чаще всего просто не хватает ночного сна. Сонливости прибавляют алкоголь, стресс и лекарства, от которых клонит в сон. Бывает, что сон прерывается из-за громкого храпа с остановками дыхания. Обычно помогает ложиться и вставать в одно и то же время, больше двигаться, а за пару часов до сна не есть и не пить кофе. Если сонливость держится несколько недель без понятной причины или человек засыпает днём сам собой, с этим обычно идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tiredness and fatigue](https://www.nhs.uk/symptoms/tiredness-and-fatigue/)
- NHS, Великобритания: [Excessive daytime sleepiness (hypersomnia)](https://www.nhs.uk/conditions/excessive-daytime-sleepiness-hypersomnia/)
Научные источники:
- Pagel. Am Fam Physician, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19275068/)

## Чем заменить зал, если он надоел?

Вместо зала подойдёт любое движение, которое по душе. В недельную норму NHS засчитывает быструю ходьбу, велосипед, танцы, плавание, бег, подъём по лестнице, футбол. Мышцы укрепляют и без зала: отжимания и другие упражнения с весом тела, резиновые ленты, йога, пилатес, работа с лопатой в саду. По обзору 66 исследований, надолго движение чаще остаётся у тех, кому оно само по себе приятно. Если надоел не зал, а одни и те же упражнения, иногда хватает их сменить: в опыте с 21 мужчиной желания тренироваться стало больше, а сила и мышцы росли так же.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for adults aged 19 to 64](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/)
Научные источники:
- Teixeira et al., Int J Behav Nutr Phys Act, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22726453/)
- Baz-Valle et al., PLoS One, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31881066/)

## Можно ли это при болезни, после операции или с лекарствами? · вопрос о здоровье · нужна проверка специалистом

С этим вопросом обычно идут к врачу: он знает диагноз, анализы и назначения, а общие советы здесь рассчитаны на здоровых взрослых. NHS советует поговорить с врачом и перед тем, как начинать тренироваться, если есть болезнь. После операции, когда возвращаться к делам и чего избегать, обычно спрашивают перед выпиской или у своего врача. С добавками осторожнее: FDA (США) пишет, что витамины, минералы и травы могут менять действие лекарств. О таком сочетании можно спросить и фармацевта.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for adults aged 19 to 64](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/)
- FDA, США: [Mixing Medications and Dietary Supplements Can Endanger Your Health](https://www.fda.gov/consumers/consumer-updates/mixing-medications-and-dietary-supplements-can-endanger-your-health)
- NHS, Великобритания: [Having an operation (surgery): After surgery](https://www.nhs.uk/tests-and-treatments/having-surgery/afterwards/)
- NHS, Великобритания: [Herbal medicines](https://www.nhs.uk/tests-and-treatments/herbal-medicines/)

## Чем пищевая аллергия отличается от непереносимости? · вопрос о здоровье · нужна проверка специалистом

При аллергии на еду реагирует иммунная система. Кроме живота это часто кожа и дыхание: зуд, сыпь, отёк губ или лица, насморк, кашель, обычно в первые минуты или часы. При непереносимости продукт плохо переваривается: вздутие, газы, боль в животе, понос, чаще через несколько часов. Проверяет это врач, а помогает ему дневник еды и самочувствия. Домашние тесты на непереносимость NHS не советует: их точность не доказана. Убирать продукты из рациона без врача тоже не советуют. Если губы, язык или горло быстро отекают или трудно дышать, вызывают скорую.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Food allergy](https://www.nhs.uk/conditions/food-allergy/)
- NHS, Великобритания: [Food intolerance](https://www.nhs.uk/conditions/food-intolerance/)
- FDA, США: [Food Allergies](https://www.fda.gov/food/nutrition-food-labeling-and-critical-foods/food-allergies)

## Какие продукты чаще вызывают аллергию и как найти их в составе?

Аллергию чаще всего вызывают молоко, яйца, рыба, ракообразные, орехи, арахис, пшеница, соя и кунжут: таков список FDA (США). При аллергии такой продукт убирают совсем, вместе с блюдами, где он есть. В составе у него бывает другое имя: казеин и сыворотка — это молоко. Молоко встречается в маргарине, колбасах и тёмном шоколаде, арахис — в азиатских соусах, выпечке и нуге. В странах Евразийского союза есть свой список аллергенов: всё, что в нём есть, указывают при любом количестве, а о возможных следах пишут после состава. Рецепт могут изменить, поэтому состав обычно читают при каждой покупке.

Проверено: 26.12.2026.

Справочники для населения:
- FDA, США: [Have Food Allergies? Read the Label](https://www.fda.gov/consumers/consumer-updates/have-food-allergies-read-label)
- ЕАЭС, Евразийский союз: [ТР ТС 022/2011 «Пищевая продукция в части её маркировки»](https://eec.eaeunion.org/upload/medialibrary/9db/TrTsPishevkaMarkirovka.pdf)
- Health Canada, Канада: [Milk: a priority food allergen](https://www.canada.ca/content/dam/hc-sc/documents/services/food-nutrition/reports-publications/food-safety/2017-milk-lait-eng.pdf)
- Health Canada, Канада: [Peanuts: a priority food allergen](https://www.canada.ca/en/health-canada/services/food-nutrition/reports-publications/food-safety/peanuts-priority-food-allergen.html)
- NHS, Великобритания: [Food allergy](https://www.nhs.uk/conditions/food-allergy/)

## Что делать при сильной аллергии на еду? · вопрос о здоровье · нужна проверка специалистом

Скорую (112) вызывают, если после еды быстро отекают губы, язык или горло, трудно дышать или глотать, кожа или губы синеют или бледнеют, человек вдруг путается или теряет сознание. Если врач выписал шприц-ручку с адреналином, её применяют сразу, а скорую вызывают, даже если стало легче. До приезда врачей обычно лежат, а если трудно дышать, приподнимают плечи или медленно садятся, но не встают и не ходят. Так советует NHS. Чаще аллергия на еду протекает легко: сыпь, зуд, насморк. С ней обычно идут к врачу без спешки.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Anaphylaxis](https://www.nhs.uk/conditions/anaphylaxis/)
- NHS, Великобритания: [Food allergy](https://www.nhs.uk/conditions/food-allergy/)

## Когда давать ребёнку продукты, на которые бывает аллергия? · вопрос о здоровье · нужна проверка специалистом

Примерно с 6 месяцев NHS советует вводить яйца, молоко, пшеницу, рыбу и сою по одному, чтобы заметить реакцию. Коровье молоко — в составе еды, как основной напиток — с 12 месяцев. Орехи и арахис дают молотыми или пастой. Если отложить арахис и яйца дольше, чем до года, риск аллергии может вырасти. Если у ребёнка уже есть аллергия или экзема, сначала обычно говорят с педиатром. С ним же решают, убирать ли молоко: без него ребёнку может не хватить нужных веществ. Аллергию на молоко и яйца многие дети перерастают. Если ребёнку трудно дышать или отекает горло или язык, вызывают скорую.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Food allergies in babies and young children](https://www.nhs.uk/baby/weaning-and-feeding/food-allergies-in-babies-and-young-children/)
- NHS, Великобритания: [Food allergy](https://www.nhs.uk/conditions/food-allergy/)
- NHS, Великобритания: [Drinks and cups for babies and young children](https://www.nhs.uk/baby/weaning-and-feeding/drinks-and-cups-for-babies-and-young-children/)

## Как похудеть и с чего начать?

Обычно помогают небольшие перемены, и лучше по одной за раз. Из того, что перечисляет NHS: больше овощей и фруктов, вода вместо сладких напитков, меньше сладкого и жирного, еда без пропусков, чтобы потом не перекусывать больше, и около 150 минут движения в неделю. Сон тоже влияет: при недосыпе худеть труднее. Спокойный темп — 0,5–1 кг в неделю, а резких диет NHS не советует. Если есть болезнь или было расстройство пищевого поведения, сначала обычно говорят с врачом.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tips to help you lose weight](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/tips-to-help-you-lose-weight/)
- NHS, Великобритания: [How to lose weight (Better Health)](https://www.nhs.uk/better-health/lose-weight/)

## Пропущен день: привычка сломалась?

Один пропуск привычку не ломает. В исследовании Университетского колледжа Лондона люди каждый день повторяли новое дело: если один раз не вышло, привычка продолжала складываться. Не закреплялась она у тех, кто повторял совсем нерегулярно. Трудные дни бывают у всех, и NHS напоминает: это не значит, что всё вернулось к началу. Можно просто продолжить при следующем удобном случае.

Проверено: 23.12.2026.

Справочники для населения:
- Университетский колледж Лондона, Великобритания: [How long does it take to form a habit?](https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit)
- NHS, Великобритания: [Staying on top of things](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/staying-on-top-of-things/)
Научные источники:
- Gardner et al., Br J Gen Pract, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23211256/)

## Что делать, если пропала мотивация? · нужна проверка специалистом

Мотивация приходит и уходит, это обычное дело. Дольше держится привычка: если привязать действие к месту или времени, например «после завтрака», его легче повторять и без особого желания, пишут исследователи из Лондона. По словам NHS, слишком трудную цель хочется бросить, а маленькую проще продолжать. И чаще остаётся то, что самому приятно. Если не хочется вообще ничего и так больше двух недель, с этим обычно идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Be active for your mental health](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/be-active-for-your-mental-health/)
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)
Научные источники:
- Gardner et al., Br J Gen Pract, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23211256/)

## С чего начать перемены: всё сразу или понемногу?

Начинать можно и со всего сразу, и понемногу: в обзоре шести опытов, где люди меняли питание, движение или бросали курить, оба пути помогали примерно одинаково. Когда сил немного, проще начать с малого. NHS при плохом настроении советует не браться за всё сразу, а ставить небольшие цели, которых легко достичь. К тому же простое дело, вроде стакана воды, входит в привычку быстрее сложного.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)
- Университетский колледж Лондона, Великобритания: [The science of habits](https://www.ucl.ac.uk/epidemiology-health-care/research/behavioural-science-health/research/healthy-habits/science-of-habits)
Научные источники:
- James et al., Prev Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27311332/)
- Gardner et al., Br J Gen Pract, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23211256/)

## Отдых — это лень?

Отдых — это не лень: он возвращает силы. По обзору 2022 года, даже паузы до десяти минут немного добавляют бодрости и снимают усталость. Вина за отдых знакома многим, пишет британский Фонд психического здоровья. В четырёх исследованиях 2021 года люди, которые считали досуг пустой тратой времени, меньше ему радовались и чаще жили с тревогой и стрессом. NHS тоже советует оставлять время на то, что приятно, или просто на отдых.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Top tips to improve your mental wellbeing](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/top-tips-to-improve-your-mental-wellbeing/)
- Фонд психического здоровья (Mental Health Foundation), Великобритания: [Rethinking rest](https://www.mentalhealth.org.uk/sites/default/files/2022-06/Rethinking-Rest-guide-from-the-Mental-Health-Foundation.pdf)
- Рутгерский университет, США: [Viewing leisure as wasteful undermines enjoyment (Tonietto et al., 2021)](https://business.rutgers.edu/sites/default/files/documents/tonietto-viewing-leisure-as-wasteful-undermines-enjoyment.pdf)
Научные источники:
- Albulescu P, et al., PLOS ONE, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36044424/)

## Как перестать сравнивать себя с другими? · нужна проверка специалистом

Чужая жизнь видна не целиком: то, чем люди делятся, редко показывает всю картину, пишет британская организация Mind. Она советует проводить меньше времени в соцсетях. По сводке 54 исследований, кто чаще сравнивает себя в сети с теми, у кого «всё лучше», тот чаще подавлен и тревожен; что тут причина, а что следствие, пока неясно. А о движении NHS пишет, что соревноваться не нужно ни с кем, даже с собой.

Проверено: 23.12.2026.

Справочники для населения:
- Mind (благотворительная организация), Великобритания: [Tips to improve your self-esteem](https://www.mind.org.uk/information-support/types-of-mental-health-problems/self-esteem/tips-to-improve-your-self-esteem/)
- NHS, Великобритания: [Be active for your mental health](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/be-active-for-your-mental-health/)
Научные источники:
- Lei et al., Front Psychol, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42220404/)

## Перфекционизм, «всё или ничего»: что помогает? · нужна проверка специалистом

«Всё или ничего» — это когда дело либо идеально, либо провал, а середины нет. NHS относит такой взгляд к мыслям, которые мешают, и предлагает три шага: заметить мысль, проверить её фактами, поискать более спокойную. Помогает вопрос, что можно было бы сказать другу, который так думает. Сделать часть тоже имеет смысл: о движении NHS пишет, что немного уже хорошо. Если планка не даёт покоя, с этим обычно идут к психологу: по сводке 15 опытов, когнитивно-поведенческая терапия смягчает перфекционизм.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Reframing unhelpful thoughts](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/reframing-unhelpful-thoughts/)
- NHS, Великобритания: [Get active](https://www.nhs.uk/better-health/get-active/)
Научные источники:
- Galloway et al., Cogn Behav Ther, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34346282/)

## Как перестать себя ругать? · нужна проверка специалистом

Обычно помогает представить, что можно было бы сказать другу в похожей ситуации: это предлагает NHS. Мягкость к себе не расслабляет. В четырёх опытах 2012 года люди, которые после ошибки отнеслись к себе по-доброму, сильнее хотели исправиться, например дольше готовились к повторному тесту. Этому можно научиться: по сводке 19 исследований, такие занятия заметно снижали самокритику. Если ругать себя приходится постоянно, с этим обычно идут к психологу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Raise low self-esteem](https://www.nhs.uk/mental-health/self-help/tips-and-support/raise-low-self-esteem/)
Научные источники:
- Breines & Chen. Pers Soc Psychol Bull, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22645164/)
- Wakelin et al., Clin Psychol Psychother, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33749936/)

## Как поднять самооценку? · нужна проверка специалистом

NHS советует записывать строгие мысли о себе, а рядом то, что им противоречит. Ещё помогает список хотя бы из пяти вещей, которые в себе нравятся или которые ценят другие: его держат на виду и понемногу дополняют. Там же пишут, что настроение поднимают дела, которые хорошо получаются, и люди, которые относятся по-доброму. Если низкая самооценка не отпускает, помогают психотерапия и консультации.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Raise low self-esteem](https://www.nhs.uk/mental-health/self-help/tips-and-support/raise-low-self-esteem/)
- Mind (благотворительная организация), Великобритания: [Tips to improve your self-esteem](https://www.mind.org.uk/information-support/types-of-mental-health-problems/self-esteem/tips-to-improve-your-self-esteem/)

## Как вернуться к тренировкам после перерыва?

К тренировкам после перерыва обычно возвращаются постепенно. Harvard Health советует начинать с лёгких занятий по 20–30 минут, два-три раза в неделю. Студентам-спортсменам после паузы от двух недель американские объединения тренеров советуют в первую неделю не больше половины объёма обычной программы, а во вторую — на 30 % меньше неё. Сила возвращается быстрее, чем набиралась: в опыте 2024 года после 10 недель паузы силе и размеру мышц хватило пяти. Если перерыв был из-за болезни, травмы или операции, срок и нагрузку обычно решает врач.

Проверено: 26.12.2026.

Справочники для населения:
- Harvard Health Publishing, США: [Returning to an old exercise routine? Not so fast](https://www.harvardhealth.org/blog/returning-old-exercise-routine-not-fast-2017122812952)
- Объединения тренеров CSCCa и NSCA, США: [Joint Consensus Guidelines for Transition Periods](https://dxpprod.nsca.com/contentassets/202023e9d6c440dab582d9d87c0f3729/cscca_and_nsca_joint_consensus_guidelines_for.1.pdf)
Научные источники:
- Halonen et al., Scand J Med Sci Sports, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39364857/)

## Как отдохнуть после тяжёлого дня или работы?

Силы возвращает время, когда мысли не о работе. По сводке 86 публикаций, кто после работы от неё отключается, тот меньше устаёт, лучше спит и чаще доволен жизнью. NHS советует оставлять немного времени для себя, например на хобби, ванну или встречу с близкими, а короткую прогулку называет хорошей передышкой для головы. И напоминает: трудные дни бывают у всех.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Top tips to improve your mental wellbeing](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/top-tips-to-improve-your-mental-wellbeing/)
- NHS, Великобритания: [Be active for your mental health](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/be-active-for-your-mental-health/)
Научные источники:
- Wendsche & Lohmann-Haislah. Front Psychol, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28133454/)

## Что делать, если надоела рутина? · нужна проверка специалистом

Обычно помогает немного нового: другой маршрут, встреча, занятие, которого раньше не было. В исследовании 2020 года настроение у людей было лучше в те дни, когда они бывали в более разных местах. Новые умения NHS называет среди пяти шагов к хорошему самочувствию, вместе с общением, движением, помощью другим и вниманием к настоящему моменту. Если безразлично всё и так больше двух недель, с этим обычно идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [5 steps to mental wellbeing](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/five-steps-to-mental-wellbeing/)
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)
Научные источники:
- Heller et al., Nat Neurosci, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32424287/)

## Мысли по кругу: как остановить? · нужна проверка специалистом

NHS предлагает назначить тревожным мыслям время: 10–15 минут в день, чтобы записать их и поискать решение. Если мысль приходит раньше, её откладывают до этих минут. С тем, что можно решить, помогает короткий план: что, как и когда сделать. В опыте 2013 года похожая практика, по полчаса в день две недели, уменьшила тревогу и улучшила сон. Если с тревогой трудно справляться, с ней идут к врачу или психологу, ждать для этого не нужно.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tackling your worries](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-worries/)
- NHS, Великобритания: [Get help with anxiety, fear or panic](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anxiety-fear-panic/)
Научные источники:
- McGowan & Behar. Behav Modif, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22977265/)

## Слишком много дел: с чего начать?

Обычно помогает выписать всё на бумагу и выбрать то, что действительно важно. NHS советует наименее важное оставлять напоследок и принять, что времени на всё не хватит. Трудное дело легче начать в те часы, когда сил больше, или попробовать всего пять минут. Сам план тоже снимает груз: в опытах 2011 года незаконченные дела переставали лезть в голову, когда человек решал, как именно их сделает.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [10 stress busters (Tips to reduce stress)](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/tips-to-reduce-stress/)
- NHS, Великобритания: [Tackling your to-do list](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-to-do-list/)
Научные источники:
- Masicampo & Baumeister. J Pers Soc Psychol, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21688924/)

## Как перестать стесняться в зале?

Новичкам часто кажется, что все на них смотрят, это обычное чувство, пишет клиника Кливленда. На деле окружающие замечают меньше, чем кажется: в опытах 2000 года люди переоценивали, сколько человек обратили внимание на их одежду и слова. Клиника советует заранее посмотреть зал, приходить в часы, когда людей меньше, позвать друга, взять пару занятий с тренером или попробовать групповое.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How to overcome gym anxiety (gymtimidation)](https://health.clevelandclinic.org/how-to-overcome-gym-anxiety-gymtimidation)
Научные источники:
- Gilovich et al., J Pers Soc Psychol, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10707330/)

## Как перестать винить себя за еду? · вопрос о здоровье · нужна проверка специалистом

Вина редко помогает питаться лучше. В новозеландском исследовании люди, у которых торт связан с виной, а не с праздником, реже чувствовали, что управляют своей едой, и за полтора года хуже удерживали вес. Обычно помогает относиться к себе мягче и просто вернуться к привычной еде. А если вина приходит часто, особенно после переедания, когда трудно остановиться, с этим обычно идут к врачу: такое лечится, пишет NHS.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Binge eating disorder](https://www.nhs.uk/mental-health/conditions/binge-eating/overview/)
- NHS, Великобритания: [Raise low self-esteem](https://www.nhs.uk/mental-health/self-help/tips-and-support/raise-low-self-esteem/)
Научные источники:
- Kuijer & Boyce. Appetite, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24275670/)

## Как не переесть и не набрать вес на праздниках?

За зимние праздники взрослые прибавляют в среднем 0,4–0,9 кг, это немного. CDC и клиника Мэйо советуют не голодать перед застольем: с сильного голода легче переесть. Ещё они предлагают есть не спеша, половину тарелки занять овощами и выбрать то, что по-настоящему нравится. В британском опыте помогли короткие советы и взвешивание хотя бы дважды в неделю: разница с остальными вышла около половины килограмма.

Проверено: 23.12.2026.

Справочники для населения:
- CDC, США: [5 healthy eating tips for the holidays](https://www.cdc.gov/diabetes/healthy-eating/5-healthy-eating-tips-holidays.html)
- Mayo Clinic, США: [10 healthy holiday nutrition tips](https://newsnetwork.mayoclinic.org/discussion/10-healthy-holiday-nutrition-tips/)
Научные источники:
- Díaz-Zavala et al., J Obes, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28744374/)
- Mason et al., BMJ, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30530821/)

## Почему ничего не хочется? · вопрос о здоровье · нужна проверка специалистом

Ничего не хочется часто от усталости, недосыпа, стресса или после трудных событий. По данным NHS, плохое настроение часто проходит за несколько дней или недель. Дела в это время откладываются сами, но от этого настроение поднимается медленнее. Поэтому обычно советуют одно небольшое посильное или приятное дело, хотя бы на пять минут, а не всё сразу. Если так больше двух недель или почти ничего не радует, с этим обычно идут к врачу: такое состояние лечится.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)
- NHS, Великобритания: [Tackling your to-do list](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-to-do-list/)
Научные источники:
- Uphoff et al., Cochrane Database Syst Rev, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32628293/)

## Сорвался и закурил: всё сначала?

Срыв не значит, что всё сначала. Это бывает у многих, пишет NHS, и главное тут — попробовать снова: каждая попытка приближает к жизни без сигарет. По канадским данным, с первого раза бросить удаётся редко, обычно нужно много попыток. С поддержкой специалиста и средствами с никотином бросить легче; подобрать их поможет врач или фармацевт.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Staying smoke free](https://www.nhs.uk/better-health/quit-smoking/staying-smoke-free/)
- NHS, Великобритания: [Ready to quit smoking](https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/)
Научные источники:
- Chaiton et al., BMJ Open, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27288378/)

## Зачем вести дневник?

Записи помогают замечать своё. По сводке 138 исследований, люди, которые отмечали, как продвигаются к цели, чаще её достигали, особенно когда записывали, а не держали в голове. А тревожные мысли NHS советует выписывать на бумагу или в телефон: так в голове становится яснее и легче разобрать их по одной.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tackling your worries](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/tackling-your-worries/)
Научные источники:
- Harkin et al., Psychol Bull, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26479070/)

## Что такое калория?

Калория — единица, которой меряют энергию: сколько её даёт еда и сколько тратит тело. Строго говоря, в одной килокалории тысяча калорий, но в разговоре о еде это одно и то же: говорят «калории», а на упаковке пишут «ккал». В грамме жира 9 ккал, в грамме белка или углеводов 4. Если с едой приходит больше, чем уходит, тело запасает излишек в жир, если меньше, берёт из запасов, пишет NHS.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Understanding calories](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/understanding-calories/)
- NHS, Великобритания: [Fat: the facts](https://www.nhs.uk/live-well/eat-well/food-types/different-fats-nutrition/)
Научные источники:
- Hargrove. Nutr J, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/18086303/)

## Что такое белок?

Белок, он же протеин, есть в каждой клетке тела: из него строятся и обновляются мышцы, кости и кожа. Состоит он из аминокислот. Часть из них тело делает само, остальные приходят только с едой. Белка много в мясе, рыбе, яйцах, молочном, бобовых и орехах. Спортивный протеин — это тот же белок, только в порошке.

Проверено: 23.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Nutrition](https://medlineplus.gov/definitions/nutritiondefinitions.html)
- NHS, Великобритания: [Meat in your diet](https://www.nhs.uk/live-well/eat-well/food-types/meat-nutrition/)

## Что такое углеводы, быстрые и медленные?

Углеводы — это сахара, крахмал и клетчатка. Сахара и крахмал тело превращает в глюкозу, своё топливо, а излишек запасает в печени и мышцах. Быстрыми, или простыми, называют сахар и сладкое, медленными, или сложными, — крупы, хлеб, картофель, бобовые. NHS советует чаще выбирать цельнозерновые: в них больше клетчатки, перевариваются они медленнее, и сытость держится дольше.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Starchy foods and carbohydrates](https://www.nhs.uk/live-well/eat-well/food-types/starchy-foods-and-carbohydrates/)
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Nutrition](https://medlineplus.gov/definitions/nutritiondefinitions.html)

## Чем насыщенные жиры отличаются от ненасыщенных?

Насыщенных жиров много в сливочном масле, сале, жирном мясе, сыре, выпечке, пальмовом и кокосовом масле: при комнатной температуре такие жиры обычно твёрдые. Ненасыщенных больше в растительных маслах, орехах, авокадо и жирной рыбе. Когда насыщенных много, растёт «плохой» холестерин, а с ним риск болезней сердца, поэтому часть их советуют заменять ненасыщенными. NHS называет предел насыщенных в день: 30 г для мужчин и 20 г для женщин.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Fat: the facts](https://www.nhs.uk/live-well/eat-well/food-types/different-fats-nutrition/)
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Nutrition](https://medlineplus.gov/definitions/nutritiondefinitions.html)
Научные источники:
- Hooper L, et al., Cochrane Database Syst Rev, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32827219/)

## Чем вредны трансжиры и где они есть?

Трансжиры появляются, когда жидкое растительное масло делают твёрдым. Встречаются в маргарине, печенье, выпечке и в жареном из кафе, немного их есть в мясе и молочном. Пользы от них нет, а риск болезней сердца растёт, пишет ВОЗ и советует держать их ниже 1% калорий: это меньше 2,2 г при 2000 ккал. На упаковке их выдают слова «частично гидрогенизированное масло». Во многих странах их количество ограничивает закон.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ: [Trans fat](https://www.who.int/news-room/fact-sheets/detail/trans-fat)
- NHS, Великобритания: [Fat: the facts](https://www.nhs.uk/live-well/eat-well/food-types/different-fats-nutrition/)

## Что такое клетчатка и зачем она нужна?

Клетчатка, или пищевые волокна, — это часть растительной еды, которую тело не переваривает или переваривает не полностью. Она помогает кишечнику работать и даёт сытость, а некоторые её виды могут немного снижать холестерин. Много клетчатки в цельных крупах, бобовых, овощах, фруктах и орехах. Взрослым советуют 25–30 г в день: 25 г называет EFSA, 30 г NHS.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Starchy foods and carbohydrates](https://www.nhs.uk/live-well/eat-well/food-types/starchy-foods-and-carbohydrates/)
- EFSA, Европейский союз: [EFSA sets European dietary reference values for nutrient intakes](https://www.efsa.europa.eu/en/press/news/nda100326)
- NHS, Великобритания: [Good foods to help your digestion](https://www.nhs.uk/live-well/eat-well/digestive-health/good-foods-to-help-your-digestion/)
Научные источники:
- Reynolds A, et al., Lancet, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30638909/)
- EFSA NDA Panel. Scientific Opinion on Dietary Reference Values for carbohydrates and dietary fibre. EFSA Journal, 2010. [Ссылка](https://doi.org/10.2903/j.efsa.2010.1462)

## Что такое холестерин?

Холестерин — жирное вещество в крови, большую часть его делает печень. ЛПНП называют «плохим» холестерином: когда его много, сосуды сужаются, и риск болезней сердца растёт. ЛПВП — «хороший»: он уносит лишнее обратно в печень. Высокий холестерин обычно никак не чувствуется, его видно только в анализе крови. А что значат цифры в анализе, объясняет врач.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [High cholesterol](https://www.nhs.uk/conditions/high-cholesterol/)
- CDC, США: [About Cholesterol](https://www.cdc.gov/cholesterol/about/index.html)
- NHS, Великобритания: [Fat: the facts](https://www.nhs.uk/live-well/eat-well/food-types/different-fats-nutrition/)

## Чем вреден сахар?

Вред сахара зависит от количества. Когда сахара много, легче набрать вес и портятся зубы, пишет NHS. Речь о свободном сахаре: он добавлен в еду, а ещё есть в мёде, сиропах и соках. Сахар в целых фруктах и молоке сюда не входит. ВОЗ советует держать свободный сахар ниже 10% калорий, это около 50 г при 2000 ккал.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sugar: the facts](https://www.nhs.uk/live-well/eat-well/food-types/how-does-sugar-in-our-diet-affect-our-health/)
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- World Health Organization. Guideline: Sugars intake for adults and children. 2015. [Ссылка](https://www.who.int/publications/i/item/9789241549028)

## Что такое цельнозерновые продукты?

У цельного зерна остаются оболочка и зародыш, поэтому клетчатки в нём больше, чем в белой муке. Это овсянка, гречка, бурый рис, цельнозерновой хлеб и макароны. Перевариваются они медленнее, и сытость держится дольше, пишет NHS. В больших наблюдениях у тех, кто ест их чаще, реже болезни сердца, хотя причиной может быть и весь образ жизни.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Whole Grains (The Nutrition Source)](https://nutritionsource.hsph.harvard.edu/what-should-you-eat/whole-grains)
- NHS, Великобритания: [Starchy foods and carbohydrates](https://www.nhs.uk/live-well/eat-well/food-types/starchy-foods-and-carbohydrates/)
Научные источники:
- Aune et al., BMJ, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27301975/)
- Reynolds A, et al., Lancet, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30638909/)

## Что такое ГМО и вредно ли это?

ГМО — это растения, животные или микробы, у которых гены изменили так, как при обычном скрещивании не бывает. Чаще всего это соя, кукуруза и рапс. По данным ВОЗ, продукты с ГМО, которые сейчас продаются, прошли проверку и вряд ли опасны: вреда для здоровья людей не нашли. Каждый новый продукт проверяют отдельно, поэтому сказать обо всех сразу нельзя.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ: [Food, genetically modified](https://www.who.int/news-room/questions-and-answers/item/food-genetically-modified)
- FDA, США: [GMO Crops, Animal Food, and Beyond](https://www.fda.gov/food/agricultural-biotechnology/gmo-crops-animal-food-and-beyond)

## Что такое суперфуды?

Суперфуд — слово из рекламы: закон его не описывает и точного определения у него нет, напоминают немецкие потребительские центры и институт оценки рисков BfR. Полезного в таких продуктах много, но похожее есть и в обычной еде. Вместо асаи подойдут черника и ежевика, вместо семян чиа льняные, вместо спирулины шпинат и кудрявая капуста.

Проверено: 23.12.2026.

Справочники для населения:
- Verbraucherzentrale, Германия: [Superfood: Hype um Früchte, Blätter und Samen](https://www.verbraucherzentrale.de/wissen/lebensmittel/nahrungsergaenzungsmittel/superfood-hype-um-fruechte-blaetter-und-samen-12292)
- BfR, Германия: [How is food transformed into “superfood”?](https://www.bfr.bund.de/cm/349/how-is-food-transformed-into-superfood.pdf)

## Что такое ферментированные продукты?

Ферментированные продукты — это еда, которую изменили нужные микробы и их ферменты: кефир, йогурт, квашеная капуста, кимчи, сыр, хлеб на закваске. Живые микробы остаются не везде: в хлебе они погибают при выпечке. И не всякий такой продукт — пробиотик. Так называют только определённые микробы с доказанной пользой, и в нужном количестве.

Проверено: 23.12.2026.

Справочники для населения:
- ISAPP (Международная научная ассоциация пробиотиков и пребиотиков): [Fermented foods](https://isappscience.org/?p=1403)
Научные источники:
- Marco et al., Nat Rev Gastroenterol Hepatol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33398112/)

## Что такое обмен веществ?

Обмен веществ, или метаболизм, — это то, как тело получает энергию из еды и тратит её. Основной обмен — энергия на саму жизнь: дыхание, сердцебиение, пищеварение. Она уходит даже в полном покое. К ней добавляется всё остальное: шаги, работа, тренировки.

Проверено: 23.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Fitness](https://medlineplus.gov/definitions/fitnessdefinitions.html)
- Mayo Clinic, США: [Metabolism and weight loss: How you burn calories](https://www.mayoclinic.org/healthy-lifestyle/weight-loss/in-depth/metabolism/art-20046508)
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Nutrition](https://medlineplus.gov/definitions/nutritiondefinitions.html)

## Как ускорить обмен веществ?

Едой и напитками заметно ускорить обмен не получается: зелёный чай, кофеин и острый перец от лишнего веса не избавят, пишет MedlinePlus. Частые перекусы его тоже не разгоняют. Мышцы тратят больше энергии, чем жир, но прибавка в пару килограммов меняет мало. Во время движения тело тратит больше, а потом обмен возвращается к обычному. Поэтому обычно помогает не «разгон», а сама привычка двигаться чаще.

Проверено: 23.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Can you boost your metabolism?](https://medlineplus.gov/ency/patientinstructions/000893.htm)
- Mayo Clinic, США: [Metabolism and weight loss: How you burn calories](https://www.mayoclinic.org/healthy-lifestyle/weight-loss/in-depth/metabolism/art-20046508)
Научные источники:
- Jurgens et al., Cochrane Database Syst Rev, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23235664/)

## Что такое дефицит и профицит калорий?

Дефицит калорий — это когда с едой приходит меньше энергии, чем тело тратит. Недостающее оно берёт из запасов, и вес понемногу снижается. Профицит — наоборот: энергии приходит больше, чем уходит, и вес растёт. Для постепенного похудения NHS предлагает есть примерно на 600 ккал в день меньше, клиника Мэйо — на 500–750.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Calorie counting](https://www.nhs.uk/better-health/lose-weight/calorie-counting/)
- Mayo Clinic, США: [Metabolism and weight loss: How you burn calories](https://www.mayoclinic.org/healthy-lifestyle/weight-loss/in-depth/metabolism/art-20046508)
- NHS, Великобритания: [Understanding calories](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/understanding-calories/)

## Что такое гликоген?

Гликоген — это запас углеводов в мышцах и печени. В мышцах он служит топливом для тяжёлой нагрузки, а из печени поддерживает сахар в крови. Пополняется он едой с углеводами. Вместе с гликогеном тело держит воду, поэтому при резком урезании углеводов вес быстро падает, а потом возвращается.

Проверено: 23.12.2026.

Научные источники:
- Murray & Rosenbloom. Nutr Rev, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29444266/)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Что такое инсулин и инсулинорезистентность?

Инсулин — это гормон поджелудочной железы. Он помогает сахару из крови попасть в клетки, где тот становится энергией. Если клетки отвечают на инсулин хуже, это называют инсулинорезистентностью: так бывает при преддиабете и диабете 2 типа. Проверяют это анализами, а что они значат, говорит врач.

Проверено: 23.12.2026.

Справочники для населения:
- CDC, США: [About Insulin Resistance and Type 2 Diabetes](https://cdc.gov/diabetes/about/insulin-resistance-type-2-diabetes.html)
- StatPearls (NCBI Bookshelf), США: [Biochemistry, Insulin Metabolic Effects](https://www.ncbi.nlm.nih.gov/books/NBK525983/)

## Что такое интервальное голодание?

Интервальное голодание — это режим, где важно не что есть, а когда. Самый известный вариант 16/8: вся еда за 8 часов, в остальные 16 вода, чай и кофе без сахара. Есть 5:2, где два дня в неделю едят совсем мало, и голодание через день. По весу в сводке 99 исследований такие режимы дали примерно то же, что обычный дефицит калорий.

Проверено: 23.12.2026.

Справочники для населения:
- Healthdirect, Австралия: [Intermittent fasting](https://www.healthdirect.gov.au/intermittent-fasting)
Научные источники:
- Semnani-Azad et al., BMJ, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40533200/)
- Trepanowski JF et al. Effect of Alternate-Day Fasting on Weight Loss, Weight Maintenance, and Cardioprotection Among Metabolically Healthy Obese Adults. JAMA Internal Medicine, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28459931/)

## Нужны ли разгрузочные дни, например на кефире?

Разгрузочный день — это когда едят совсем мало, часто один продукт, например кефир или гречку. Наутро вес меньше, но это в основном вода: она уходит вместе с запасом углеводов и через пару дней возвращается. Если такие дни повторять каждую неделю, выходит режим вроде 5:2. В исследованиях он снижает вес примерно так же, как обычный дефицит калорий, поэтому выбирают по удобству.

Проверено: 23.12.2026.

Справочники для населения:
- Healthdirect, Австралия: [Intermittent fasting](https://www.healthdirect.gov.au/intermittent-fasting)
Научные источники:
- Semnani-Azad et al., BMJ, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40533200/)
- Murray & Rosenbloom. Nutr Rev, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29444266/)

## Можно ли пить воду во время еды?

Пить во время еды можно. Вода за едой и после неё не мешает пищеварению и не разбавляет пищеварительные соки, пишет клиника Мэйо. NHS тоже советует стакан воды с каждой едой.

Проверено: 23.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Water after meals: Does it disturb digestion?](https://mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/expert-answers/digestion/faq-20058348)
- NHS, Великобритания: [Good foods to help your digestion](https://www.nhs.uk/live-well/eat-well/digestive-health/good-foods-to-help-your-digestion/)

## Нужно ли мыть яйца?

Перед хранением яйца не моют: на скорлупе есть плёнка, которая не пускает внутрь бактерии, и вода её смывает, пишет Минсельхоз США. Роспотребнадзор советует держать яйца в холодильнике на отдельной полке, а мыть прямо перед готовкой.

Проверено: 23.12.2026.

Справочники для населения:
- Роспотребнадзор (через «Парламентскую газету»), Россия: [В Роспотребнадзоре рассказали, как правильно мыть продукты перед приготовлением](https://www.pnp.ru/social/v-rospotrebnadzore-rasskazali-kak-pravilno-myt-produkty-pered-prigotovleniem.html)
- USDA, США: [Washing Food: Does it Promote Food Safety?](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/washing-food-does-it-promote-food)

## Чем вредно жареное?

У жареного дело в том, как часто его едят. При жарке еда впитывает масло, и калорий в ней становится больше. В сводке исследований у тех, кто ел больше всего жареного, чаще бывали болезни сердца, но это наблюдения: причиной может быть и остальной рацион. NHS советует вместо жарки чаще выбирать гриль, а картофель варить или запекать.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Good foods to help your digestion](https://www.nhs.uk/live-well/eat-well/digestive-health/good-foods-to-help-your-digestion/)
- NHS, Великобритания: [Starchy foods and carbohydrates](https://www.nhs.uk/live-well/eat-well/food-types/starchy-foods-and-carbohydrates/)
Научные источники:
- Qin et al., Heart, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33468573/)

## Как понять, что мясо испортилось?

Испорченное мясо выдают неприятный запах, липкая или скользкая поверхность и цвет, который стал бледнее или темнее. Один только цвет ещё не порча: при хранении мясо меняет его и само. Липкое мясо с плохим запахом уже не готовят. По запаху и вкусу безопасность до конца не проверить: часть опасных микробов их не меняет. Поэтому смотрят и на срок годности.

Проверено: 23.12.2026.

Справочники для населения:
- USDA, США: [The Color of Meat and Poultry](https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/color-meat-and-poultry)
- Health Canada, Канада: [Food safety and you](https://www.canada.ca/en/health-canada/services/general-food-safety-tips/food-safety-you.html)
- Tufts University, США: [Tufts Now: food bacteria, smell and taste](https://now.tufts.edu/articles/food-bacteria-smell-taste-bad-illness)

## Чем заменить мясо и откуда брать белок без него?

Белок без мяса дают рыба, яйца, молочное, чечевица, фасоль, нут, тофу и орехи. Железо есть в бобовых и орехах, а вместе с овощами и фруктами, где много витамина C, оно усваивается лучше. B12 в растительной еде почти нет: он есть в яйцах, молочном и рыбе. Кто не ест животного совсем, тому NHS советует обогащённые продукты или добавку B12.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Meat in your diet](https://www.nhs.uk/live-well/eat-well/food-types/meat-nutrition/)
- NHS, Великобритания: [The vegan diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/the-vegan-diet/)

## Чем полезна гречка?

Гречка — цельная крупа, поэтому в ней много клетчатки: около 10 г на 100 г сухой, а в белом рисе чуть больше 1 г. Белка в гречке около 12 г, в рисе 7 г. Есть магний, железо и цинк, а глютена нет. После варки на 100 г всего этого примерно втрое-вчетверо меньше: крупа набирает воду. Как и другие цельные крупы, она помогает дольше оставаться сытым.

Проверено: 23.12.2026.

Справочники для населения:
- USDA FoodData Central, США: [Buckwheat groats, roasted, dry](https://fdc.nal.usda.gov/food-details/170685/nutrients)
- NHS, Великобритания: [Starchy foods and carbohydrates](https://www.nhs.uk/live-well/eat-well/food-types/starchy-foods-and-carbohydrates/)
- USDA FoodData Central, США: [Buckwheat groats, roasted, cooked](https://fdc.nal.usda.gov/food-details/170686/nutrients)
- USDA FoodData Central, США: [Rice, white, long-grain, regular, raw, enriched](https://fdc.nal.usda.gov/food-details/168877/nutrients)

## Что делать, если ребёнок отказывается есть? · вопрос о здоровье · нужна проверка специалистом

Малыши часто отказываются от еды, особенно от новой. NHS считает это обычным делом и предлагает смотреть не на один день, а на неделю: если ребёнок активен и набирает вес, еды ему хватает. Обычно помогают общий стол, маленькие порции и спокойствие: без уговоров и без сладкого в награду. Новую еду предлагают ещё и ещё: к ней привыкают с 8–10 раз, а то и позже, пишут CDC и Американская академия педиатрии. Если ребёнок вялый или худеет, звонят врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Fussy eaters](https://www.nhs.uk/baby/weaning-and-feeding/fussy-eaters/)
- CDC, США: [Picky Eaters and What to Do](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/picky-eaters.html)
- AAP, США: [Picky Eating in Toddlers: 10 Tips for Parents](https://www.healthychildren.org/English/ages-stages/toddler/nutrition/Pages/Picky-Eaters.aspx)

## Что такое циркадный ритм?

Циркадный ритм — это внутренние часы тела с ходом примерно в сутки. По ним меняются сонливость, аппетит, гормоны и температура. Сильнее всего их настраивают свет и темнота: утренний свет сдвигает часы раньше, яркий вечерний позже. Сбивают их перелёты и ночные смены.

Проверено: 23.12.2026.

Справочники для населения:
- NIGMS (NIH), США: [Circadian Rhythms](https://nigms.nih.gov/education/fact-sheets/Pages/Circadian-Rhythms.aspx)
Научные источники:
- Blume C, Garbazza C, Spitschan M. Effects of light on human circadian rhythms, sleep and mood. Somnologie, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31534436/)

## Что такое бессонница и отчего она бывает?

Бессонница — это когда регулярно трудно уснуть, человек просыпается среди ночи или слишком рано, а днём чувствует усталость. До 3 месяцев её называют короткой, дольше — длительной. Чаще её вызывают стресс, тревога, шум, жара, алкоголь, кофеин и сменная работа. Обычно помогает менять привычки сна, пишет NHS. Если это не помогает или тянется месяцами, с этим идут к врачу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- Qaseem et al., Ann Intern Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27136449/)

## Можно ли выспаться впрок?

Выспаться впрок немного можно. В двух небольших опытах, с 24 и 14 участниками, люди около недели спали дольше обычного, а потом легче переносили недосып: меньше ошибались и быстрее приходили в себя. Как надолго хватает такого запаса, неизвестно.

Проверено: 23.12.2026.

Научные источники:
- Rupp et al., Sleep, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19294951/)
- Arnal et al., Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26194565/)

## Что такое осознанность и медитация? · нужна проверка специалистом

Осознанность — это внимание к тому, что происходит сейчас внутри и вокруг: к мыслям, чувствам, звукам, вкусу. Медитация — один из способов её тренировать: сидят тихо, следят за дыханием и возвращают внимание, когда оно убежало. При стрессе и тревоге это может помочь, но подходит не всем, пишет NHS. Кому-то легче то же самое делать во время спокойной ходьбы или йоги.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Mindfulness](https://www.nhs.uk/mental-health/self-help/tips-and-support/mindfulness/)
Научные источники:
- Galante et al., PLoS Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33428616/)
- Goyal M, et al., JAMA Internal Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24395196/)

## Что такое стресс? · нужна проверка специалистом

Стресс — это напряжение и беспокойство в ответ на трудную ситуацию. Он бывает у всех, и немного стресса даже помогает справляться с делами, пишет ВОЗ. Когда его много и долго, труднее расслабиться, сосредоточиться и уснуть. Обычно помогают режим дня, сон, движение и разговор с близкими. Если справиться не получается, с этим идут к врачу или психологу.

Проверено: 23.12.2026.

Справочники для населения:
- ВОЗ: [Stress](https://www.who.int/news-room/questions-and-answers/item/stress)
- NHS, Великобритания: [Get help with stress](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/stress/)

## Что такое тревога? · нужна проверка специалистом

Тревога — это беспокойство или страх, когда кажется, что случится плохое. Она бывает у всех, например перед экзаменом или важным разговором. Тело тоже отвечает: сердце бьётся чаще, бросает в пот, трудно расслабиться. Обычно помогают движение, спокойное дыхание и разговор с близким. Если тревога держится почти каждый день, с этим обычно идут к врачу или психологу.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Get help with anxiety, fear or panic](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anxiety-fear-panic/)
- NIMH (National Institute of Mental Health), США: [Anxiety Disorders](https://www.nimh.nih.gov/health/topics/anxiety-disorders)
- NHS, Великобритания: [Generalised anxiety disorder (GAD)](https://www.nhs.uk/mental-health/conditions/generalised-anxiety-disorder-gad/)

## Что такое кортизол?

Кортизол — это гормон, который делают надпочечники, две небольшие железы над почками. Он помогает отвечать на стресс, поддерживать сахар в крови и давление. Утром его обычно больше, к вечеру меньше. По самочувствию уровень не определить: его измеряют анализом, а что значит результат, объясняет врач.

Проверено: 23.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Cortisol Test](https://medlineplus.gov/lab-tests/cortisol-test)
- Cleveland Clinic, США: [Cortisol](https://my.clevelandclinic.org/health/articles/22187-cortisol)

## Как снизить кортизол?

Снизить кортизол обычно помогает то же, что и от стресса. По сводке 58 исследований лучше всего кортизол снижали осознанность, медитация и расслабление, а беседы и занятия вроде йоги меняли его слабее. Если кажется, что дело в гормонах, их проверяет врач: по самочувствию уровень не определить.

Проверено: 23.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Cortisol Test](https://medlineplus.gov/lab-tests/cortisol-test)
Научные источники:
- Rogerson et al., Psychoneuroendocrinology, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37879237/)

## Что такое гормоны счастья: серотонин, дофамин, эндорфины?

Гормонами счастья называют вещества, от которых зависит настроение. Дофамин связан с удовольствием и наградой, серотонин со сном, аппетитом и настроением, эндорфины приглушают боль. Их связывают с движением, дневным светом, смехом и временем с близкими, пишут клиника Кливленда и Harvard Health.

Проверено: 23.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Happy Hormones](https://health.clevelandclinic.org/happy-hormones)
- Harvard Health Publishing, США: [Feel-good hormones: How they affect your mind, mood, and body](https://content.health.harvard.edu/blog/feel-good-hormones-how-they-affect-your-mind-mood-and-body/)

## Как часто и чем чистить зубы?

Обычно зубы чистят два раза в день примерно по две минуты: перед сном и ещё один раз. Щётка годится любая, обычная или электрическая, а паста с фтором. NHS советует взрослым не меньше 1350 ppm фтора, это число есть на тюбике, ВОЗ называет 1000–1500 ppm. После чистки пасту сплёвывают и сразу не полощут рот, чтобы фтор остался на зубах.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to keep your teeth clean](https://www.nhs.uk/live-well/healthy-teeth-and-gums/how-to-keep-your-teeth-clean/)
- ВОЗ: [Oral health](https://www.who.int/news-room/fact-sheets/detail/oral-health)

## Почему появляются круги под глазами?

Круги под глазами чаще от возраста, наследственности и тонкой кожи: сквозь неё видны сосуды. От усталости, недосыпа и аллергии круги заметнее. Обычно это не болезнь, и помогают сон и прохладный компресс, пишет клиника Кливленда. Если темнеет или отекает только под одним глазом, это показывают врачу.

Проверено: 26.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Dark Circles Under Eyes](https://my.clevelandclinic.org/health/symptoms/23128-dark-circles-under-eyes)
- Mayo Clinic, США: [Dark circles under eyes: Causes](https://www.mayoclinic.org/symptoms/dark-circles-under-eyes/in-depth/sym-20050624)

## Что такое силовая тренировка?

Силовая тренировка — это упражнения, где мышцы работают против сопротивления: штанги, гантелей, тренажёра, резинки или своего веса. Приседания и отжимания тоже сюда входят. NHS советует взрослым такие занятия не реже двух дней в неделю, на все крупные мышцы: ноги, спину, грудь, живот, плечи и руки.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for adults aged 19 to 64](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/)
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Fitness](https://medlineplus.gov/definitions/fitnessdefinitions.html)
Научные источники:
- World Health Organization. WHO guidelines on physical activity and sedentary behaviour. 2020. [Ссылка](https://www.who.int/publications/i/item/9789240015128)

## Что такое гипертрофия мышц?

Гипертрофия мышц — это рост их объёма. Его дают трудные подходы, их число за неделю и достаточно белка в еде. Мышцы растут и от тяжёлых весов, и от лёгких, если подход почти до отказа, а сила больше растёт от тяжёлых.

Проверено: 23.12.2026.

Научные источники:
- Schoenfeld et al., J Strength Cond Res, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28834797/)
- Krzysztofik et al., Int J Environ Res Public Health, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31817252/)
- Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis. Journal of Sports Sciences, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27433992/)
- Morton RW et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. British Journal of Sports Medicine, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28698222/)

## Что такое дропсет?

Дропсет — это когда подход доводят почти до отказа, сразу берут вес поменьше и продолжают без отдыха. В исследованиях мышцы от него растут примерно так же, как от обычных подходов, а времени уходит меньше.

Проверено: 23.12.2026.

Научные источники:
- Sødal et al., Sports Med Open, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37523092/)
- Tsartsapakis et al., J Funct Morphol Kinesiol, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41718208/)

## Мышцы болят от молочной кислоты?

Боль через день-два не от молочной кислоты. Эта кислота, точнее лактат, появляется во время нагрузки: тело использует её как топливо, и вскоре после занятия она уходит. Болят мелкие повреждения мышц после непривычной работы, особенно там, где мышца тянется под весом: спуск с горы, медленное опускание штанги.

Проверено: 23.12.2026.

Справочники для населения:
- Houston Methodist, США: [Is lactic acid buildup really what causes muscle soreness after a workout?](https://www.houstonmethodist.org/blog/articles/2021/oct/is-lactic-acid-buildup-really-what-causes-muscle-soreness-after-a-workout/)
- QUT (Queensland University of Technology), Австралия: [Why are my muscles sore after exercise?](https://www.qut.edu.au/insights/health/why-are-my-muscles-sore-after-exercise)
Научные источники:
- Brooks et al., Exp Mol Med, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36075947/)
- Schwane et al., Med Sci Sports Exerc, 1983. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/6843319/)
- Hotfiel et al., Sportverletz Sportschaden, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30537791/)

## Чем базовые упражнения отличаются от изолирующих?

В базовых работают сразу несколько суставов и много мышц: присед, жим, тяга, подтягивания. В изолирующих один сустав и в основном одна мышца: подъём на бицепс, разгибание ног. По обзору 2017 года руки росли одинаково, с изолирующими и без них. А сила больше прибавляется в том упражнении, которое стоит первым.

Проверено: 23.12.2026.

Научные источники:
- Gentil et al., Sports Med, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27677913/)
- Nunes et al., Eur J Sport Sci, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32077380/)

## Что такое периодизация тренировок?

Периодизация — это план, где вес, повторы и объём меняются по неделям или циклам. По сводке исследований так лучше растёт максимальная сила, а размер мышц увеличивается одинаково. Линейная, где вес растёт постепенно, и волнообразная, где нагрузка меняется от занятия к занятию, дали мышцам похожий рост.

Проверено: 23.12.2026.

Научные источники:
- Moesgaard et al., Sports Med, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35044672/)
- Grgic et al., PeerJ, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28848690/)

## Что такое сушка?

Сушкой называют похудение, при котором стараются убрать жир и сохранить мышцы. Обычно это небольшой дефицит калорий, много белка и силовые тренировки. В рекомендациях для культуристов темп 0,5–1% веса в неделю: при 80 кг это 400–800 г, и чем медленнее, тем целее мышцы. Резко урезать воду ради рельефа опасно.

Проверено: 23.12.2026.

Научные источники:
- Helms et al., J Int Soc Sports Nutr, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24864135/)
- Roberts et al., J Hum Kinet, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32148575/)

## Что такое кроссфит и опасен ли он?

Кроссфит — это тренировки, где штангу, гимнастику и кардио делают в высоком темпе, часто на время. По сводке 25 исследований травмы бывают примерно так же часто, как в тяжёлой атлетике и пауэрлифтинге, чаще страдают плечо, спина и колено. Среди причин риска называют занятия без тренера, соревнования и прежние травмы.

Проверено: 23.12.2026.

Научные источники:
- Ángel Rodríguez et al., Phys Sportsmed, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33322981/)
- Claudino et al., Sports Med Open, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29484512/)

## Нужен ли пояс для приседа и тяги?

Пояс необязателен. Он даёт животу опору: давление в нём растёт, а в опыте с 14 мужчинами тяжёлый присед с поясом шёл чуть быстрее. От травм он не страхует: американский институт NIOSH не советует пояса для защиты спины на работе. Обычно его берут для самых тяжёлых подходов.

Проверено: 23.12.2026.

Справочники для населения:
- NIOSH (CDC), США: [Back Belts: Do They Prevent Injury?](https://www.cdc.gov/niosh/docs/94-127)
Научные источники:
- Zink et al., J Strength Cond Res, 2001. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11710410/)
- Lander et al., Med Sci Sports Exerc, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1533266/)

## Сколько держать планку?

Планка нагружает сразу мышцы живота, спины и таза. Обычно хватает 10–30 секунд в 2–3 подхода, пишет Harvard Health. Клиника Кливленда тоже предлагает начинать с трёх подходов по 30 секунд. Дольше двух минут пользы почти не прибавляется. Тело держат прямой линией, без провисшей поясницы, а легче вариант с коленей.

Проверено: 23.12.2026.

Справочники для населения:
- Harvard Health Publishing, США: [Straight talk on planking](https://www.health.harvard.edu/blog/straight-talk-on-planking-2019111318304)
- Cleveland Clinic, США: [Plank exercise benefits](https://health.clevelandclinic.org/plank-exercise-benefits)

## Что такое кардио?

Кардио, или аэробная нагрузка, — это движение, от которого чаще дышат и быстрее бьётся сердце: быстрая ходьба, бег, велосипед, плавание, танцы. Анаэробная нагрузка короткая и очень тяжёлая: спринт, прыжки, подход со штангой. Взрослым NHS и ВОЗ советуют не меньше 150 минут умеренного кардио в неделю или 75 минут интенсивного.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Physical activity guidelines for adults aged 19 to 64](https://www.nhs.uk/live-well/exercise/physical-activity-guidelines-for-adults-aged-19-to-64/)
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Fitness](https://medlineplus.gov/definitions/fitnessdefinitions.html)
Научные источники:
- World Health Organization. WHO guidelines on physical activity and sedentary behaviour. 2020. [Ссылка](https://www.who.int/publications/i/item/9789240015128)

## Вредно ли бегать по асфальту?

Доказательств, что бегать по асфальту опаснее, мало. На твёрдом нога сама начинает пружинить мягче, показал опыт 1998 года. А травмы у бегунов в обзорах сильнее всего связаны с прежними травмами. Правда, в обзоре 2015 года бег по бетону чаще был связан с травмами у женщин.

Проверено: 23.12.2026.

Научные источники:
- Ferris et al., Proc Biol Sci, 1998. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/9675909/)
- van Gent et al., Br J Sports Med, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17473005/)
- van der Worp et al., PLoS One, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25706955/)

## Полезен ли массаж после тренировки?

Массаж после тренировки немного помогает. По обзору 29 исследований, он слегка снижает мышечную боль и улучшает гибкость, но силы, скорости и выносливости не прибавляет. В другом обзоре он лучше остальных способов снимал боль и ощущение усталости.

Проверено: 23.12.2026.

Научные источники:
- Davis et al., BMJ Open Sport Exerc Med, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32426160/)
- Dupuy et al., Front Physiol, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29755363/)

## Нужна ли заминка после тренировки?

Заминка — это 5 и больше минут спокойного движения после нагрузки, например медленная ходьба после бега: пульс и дыхание успокаиваются постепенно. От боли в мышцах и травм она почти не спасает и результат следующего дня почти не меняет, по обзору 2018 года. Поэтому она скорее приятная привычка, чем обязанность.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to stretch after exercising](https://www.nhs.uk/live-well/exercise/how-to-stretch-after-exercising/)
- MedlinePlus (National Library of Medicine), США: [Definitions of Health Terms: Fitness](https://medlineplus.gov/definitions/fitnessdefinitions.html)
Научные источники:
- Van Hooren & Peake. Sports Med, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29663142/)

## Человек подавился: что делать? · вопрос о здоровье · нужна проверка специалистом

Человек громко кашляет — кашлю не мешают и остаются рядом. Кашель слабый или беззвучный, человек не может говорить или дышать — помогают сразу, а кто-то рядом звонит 112: до пяти ударов основанием ладони между лопатками, потом до пяти толчков кулаком в живот, между пупком и рёбрами, внутрь и вверх. Так чередуют, пока человек не сможет откашляться или говорить. Если рядом никого и после пяти ударов и пяти толчков не вышло, звонят 112 по громкой связи и продолжают. Беременным и детям до года вместо живота давят на грудь. Вслепую пальцами в рот не лезут: можно протолкнуть глубже. Потерял сознание — начинают сердечно-лёгочную реанимацию. Даже если всё вышло, потом нужен врач.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to stop a child from choking](https://www.nhs.uk/baby/first-aid-and-safety/first-aid/how-to-stop-a-child-from-choking/)
- American Red Cross, США: [Adult & Child Choking](https://www.redcross.org/take-a-class/resources/learn-first-aid/adult-child-choking)
- Mayo Clinic, США: [Choking: First aid](https://www.mayoclinic.org/first-aid/choking/ART-20056637)
- St John Ambulance, Великобритания: [Choking adult](https://www.sja.org.uk/first-aid-advice/choking/)

## Упал сахар в крови: что делать? · вопрос о здоровье · нужна проверка специалистом

У человека с диабетом дрожь, пот, голод, слабость и путаница могут быть признаками низкого сахара. Если он в сознании и может глотать, сразу дают быстрый сахар: маленький стакан сока или сладкой газировки. Через 10–15 минут сахар проверяют, при необходимости повторяют, потом едят обычную еду. Так советует NHS. Без сознания — в рот ничего не кладут и звонят 112. Дышит нормально — поворачивают на бок. Не дышит или дышит с хрипом и редко — начинают массаж сердца. Без диабета такое бывает редко, и причину ищет врач.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Low blood sugar (hypoglycaemia)](https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/)
- CDC, США: [Treatment of Low Blood Sugar (Hypoglycemia)](https://www.cdc.gov/diabetes/treatment/treatment-low-blood-sugar-hypoglycemia.html)
- Resuscitation Council UK, Великобритания: [First aid guidelines](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/first-aid-guidelines)

## Отравление химией, лекарством или грибами: что делать? · вопрос о здоровье · нужна проверка специалистом

Сразу звонят 112, даже если пока ничего не заметно: от ядовитых грибов плохо может стать только через несколько часов. Рвоту не вызывают, есть и пить не дают: можно подавиться. Упаковку или остатки сохраняют, чтобы показать врачам. С кожи и из глаз вещество смывают водой, от газа выходят на свежий воздух. Без сознания, но дышит — кладут на бок. Не дышит — начинают сердечно-лёгочную реанимацию.

Проверено: 23.12.2026.

Справочники для населения:
- NHS, Великобритания: [Poisoning](https://www.nhs.uk/conditions/poisoning/)
- Mayo Clinic, США: [Poisoning: First aid](https://www.mayoclinic.org/first-aid/first-aid-poisoning/basics/art-20056657)
- MedlinePlus (National Library of Medicine), США: [Poisoning first aid](https://medlineplus.gov/ency/article/007579.htm)
- NSW Health, Австралия: [Mushroom poisoning](https://www.health.nsw.gov.au/environment/factsheets/Pages/wild-mushroom-poisoning.aspx)
- Poison Control, США: [Wild Mushroom Warning](https://www.poison.org/articles/wild-mushroom-warning)

## Нужны ли витамины в таблетках?

Большинству взрослых хватает разнообразной еды, пишет NHS. Добавки нужны не всем: например, витамин D осенью и зимой, фолиевая кислота до беременности и в её начале, B12 тем, кто не ест ничего животного. В обзоре 84 исследований витамины почти не снижали риск рака и болезней сердца у здоровых людей. Есть ли нехватка, показывает анализ, а добавку обычно подбирают с врачом.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Vitamins and minerals](https://www.nhs.uk/conditions/vitamins-and-minerals/)
- NHS, Великобритания: [Vitamin D](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)
- NHS, Великобритания: [The vegan diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/the-vegan-diet/)
Научные источники:
- O'Connor et al., JAMA, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35727272/)

## Что полезно есть для сердца?

Американская кардиологическая ассоциация (AHA) называет овощи и фрукты, цельные злаки, бобовые и орехи, рыбу, нежирное молочное и растительное масло. Соли, сахара и ультрапереработанной еды в таком рационе мало. Похоже описывает здоровое питание и ВОЗ. Важен весь рацион, а не отдельный продукт.

Проверено: 24.12.2026.

Справочники для населения:
- ВОЗ: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- Lichtenstein et al., Circulation, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34724806/)

## Какая еда полезна для кожи и волос?

Отдельного продукта для кожи и волос нет, обычно хватает разнообразной еды. Волосы могут выпадать сильнее, если в рационе мало витаминов и минералов, а лишний витамин A и селен из добавок, наоборот, усиливает выпадение, пишет Harvard. При акне, по небольшим исследованиям, высыпаний бывает меньше, когда в еде меньше сладкого и белого хлеба, сообщает Американская академия дерматологии (AAD). Если волосы стали заметно выпадать, причину ищет врач.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [Vitamins, minerals, and hair loss: Is there a connection?](https://www.health.harvard.edu/staying-healthy/vitamins-minerals-and-hair-loss-is-there-a-connection)
- American Academy of Dermatology (AAD), США: [Can the right diet get rid of acne?](https://www.aad.org/public/diseases/acne/causes/diet)
Научные источники:
- Almohanna et al., Dermatol Ther, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30547302/)

## Что есть для здоровья суставов?

Продуктов и добавок, которые вылечивают артрит, нет, пишет британская организация Versus Arthritis. Европейские рекомендации (EULAR) советуют людям с болезнями суставов обычную здоровую и разнообразную еду. Суставам, особенно ног, легче и при обычном весе. Из продуктов чаще других называют жирную рыбу. Если сустав болит или отекает, причину ищет врач.

Проверено: 24.12.2026.

Справочники для населения:
- Versus Arthritis, Великобритания: [Eating well with arthritis](https://versusarthritis.org/about-arthritis/managing-symptoms/diet)
Научные источники:
- Gwinnutt et al., Ann Rheum Dis, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35260387/)

## Что есть для зрения?

Глазам обычно хватает разнообразной еды, пишет Американская академия офтальмологии (AAO). Она называет морковь, батат и абрикосы с витамином A, шпинат и яйца с лютеином, жирную рыбу с омега-3. Добавки большинству не нужны: по обзору Cochrane, они, вероятно, немного тормозят уже начавшуюся возрастную болезнь сетчатки, и тогда их назначает врач. Если видно стало хуже, с этим идут к офтальмологу.

Проверено: 24.12.2026.

Справочники для населения:
- American Academy of Ophthalmology (AAO), США: [36 Fabulous Foods to Boost Eye Health](https://aao.org/eye-health/diseases/fabulous-foods-your-eyes)
Научные источники:
- Evans & Lawrenson. Cochrane Database Syst Rev, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37702300/)

## Что есть, чтобы мозг лучше работал?

Одного продукта для мозга нет, пишет Harvard: ему полезно то же, что сердцу и сосудам. Это листовая зелень, жирная рыба, ягоды, грецкие орехи, чай и кофе. Эффект обычно невелик: в трёхлетнем опыте с 604 пожилыми людьми рацион «для мозга» (MIND) помог памяти не больше, чем обычная еда, где немного убавили калории.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [Foods linked to better brainpower](https://www.health.harvard.edu/healthbeat/foods-linked-to-better-brainpower)
Научные источники:
- Barnes et al., N Engl J Med, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37466280/)

## Как укрепить иммунитет?

Быстрого способа поднять иммунитет не нашли: прямой связи между отдельной привычкой и сильной защитой пока не показали, пишет Harvard. CDC называет то, что поддерживает организм в целом: разнообразная еда, движение, сон, обычный вес, жизнь без курения и мало алкоголя. От простуды, пишет NHS, лучше всего бережёт мытьё рук с мылом, а полотенце и чашку с тем, кто болеет, обычно не делят. От отдельных болезней защищают прививки.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [How to boost your immune system](https://www.health.harvard.edu/staying-healthy/how-to-boost-your-immune-system)
- CDC, США: [About Healthy Weight and Growth: Enhancing Immunity](https://www.cdc.gov/healthy-weight-growth/about/enhancing-immunity.html)
- NHS, Великобритания: [Common cold](https://www.nhs.uk/conditions/common-cold/)

## Почему хочется солёного?

Чаще всего на солёное тянет после жары или тренировки: с потом уходят вода и соль, и солёное начинает нравиться больше. Так было и в опыте, где люди несколько часов двигались при 35 °C. Ещё тяга бывает, когда любимую еду недавно исключили: по обзору 2020 года, со временем она обычно слабеет. Если солёного хочется постоянно, а с этим пропали силы и уходит вес, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Addison's disease](https://www.nhs.uk/conditions/addisons-disease/)
Научные источники:
- Takamata et al., Am J Physiol, 1994. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/8203626/)
- Meule. Curr Nutr Rep, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32578025/)

## Почему хочется мела или льда? · вопрос о здоровье · нужна проверка специалистом

Тяга к несъедобному, например к мелу, глине, бумаге или льду, часто бывает при нехватке железа. В обзоре 20 публикаций она проходила, когда железо восполняли. Бывает такое и при беременности. С этим обычно идут к врачу: анализ крови покажет, в чём дело. Железо без анализа не пьют, избыток вреден.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Iron deficiency anaemia](https://www.nhs.uk/conditions/iron-deficiency-anaemia/)
- Cleveland Clinic, США: [Pica](https://my.clevelandclinic.org/health/diseases/22944-pica)
Научные источники:
- Ganesan & Vasauskas. Cureus, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37220446/)

## Вреден ли фастфуд?

Вред фастфуда зависит от того, как часто его едят. В фастфуде обычно много калорий, жира, соли и сахара. В исследовании CARDIA, где три тысячи молодых взрослых наблюдали 15 лет, те, кто ел его чаще двух раз в неделю, прибавили в весе больше тех, кто ел реже раза в неделю. Легче обходится маленькая порция, мясо с гриля и салат вместо картошки фри, пишет MedlinePlus.

Проверено: 24.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Fast food tips](https://www.medlineplus.gov/ency/patientinstructions/000105.htm)
Научные источники:
- Pereira et al., Lancet, 2005. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15639678/)

## Вредно ли молоко взрослым?

Большинству взрослых молоко не вредит. NHS называет молочное источником белка и кальция и советует смотреть на жирность и сахар. В обзоре 41 сводки исследований молоко чаще было связано с пользой, чем с вредом, хотя, например, с акне связь была обратной. Это наблюдения, причину они не доказывают. Не подходит молоко при аллергии на него, а при непереносимости лактозы есть безлактозное.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Dairy and alternatives in your diet](https://www.nhs.uk/live-well/eat-well/food-types/milk-and-dairy-nutrition/)
Научные источники:
- Zhang et al., Nutr Metab (Lond), 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33413488/)

## Вреден ли кофе?

В обычных количествах кофе скорее не вредит: в большом обзоре 2017 года он чаще был связан с пользой, чем с вредом, в том числе для сердца. Исключение — беременность. EFSA считает безопасными для здоровых взрослых до 400 мг кофеина в день, это около 4 чашек фильтр-кофе по 200 мл. У кого-то от него хуже сон или сильнее тревога, тогда обычно помогает пить меньше и пораньше.

Проверено: 24.12.2026.

Справочники для населения:
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much)
Научные источники:
- Poole et al., BMJ, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29167102/)
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)
- Drake C et al. Caffeine effects on sleep taken 0, 3, or 6 hours before going to bed. Journal of Clinical Sleep Medicine, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24235903/)

## Какой десерт полезнее?

Полезнее обычно десерт, где главное фрукты, а сахара мало. NHS предлагает фрукты, рисовый пудинг, где меньше сахара, и простой нежирный йогурт, клиника Кливленда — замороженный банан с кусочком тёмного шоколада. В покупных десертах часто много сахара и насыщенных жиров, это видно на этикетке.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to cut down on sugar in your diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/how-to-cut-down-on-sugar-in-your-diet/)
- Cleveland Clinic, США: [Heart-Healthy Desserts](https://health.clevelandclinic.org/heart-healthy-desserts)

## Как есть меньше соли?

Больше всего соли приходит с готовой едой, поэтому NHS советует сравнивать этикетки и выбирать, где её меньше. Дома вместо соли кладут травы, специи, чеснок, лимонный сок, а солят, уже попробовав. AHA пишет, что вкус привыкает к менее солёной еде, хотя не сразу. Ориентир ВОЗ — меньше 5 г соли в день, это чуть меньше чайной ложки.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Salt in your diet](https://www.nhs.uk/live-well/eat-well/food-types/salt-in-your-diet/)
- ВОЗ: [Sodium reduction](https://www.who.int/news-room/fact-sheets/detail/sodium-reduction)
- American Heart Association (AHA), США: [How to Reduce Sodium in Your Diet](https://heart.org/en/health-topics/high-blood-pressure/changes-you-can-make-to-manage-high-blood-pressure/shaking-the-salt-habit-to-lower-high-blood-pressure)

## Как пить больше воды?

Обычно помогает держать воду на виду: бутылка в сумке или на столе, стакан к каждой еде. Для вкуса CDC предлагает дольку лимона или лайма. Чай, кофе и нежирное молоко тоже считаются, пишет NHS. Сколько нужно, зависит от погоды и нагрузки: обычно ориентируются на жажду и светлый цвет мочи.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Water, drinks and hydration](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
- CDC, США: [About Water and Healthier Drinks](https://www.cdc.gov/healthy-weight-growth/water-healthy-drinks/)

## Как не переедать?

Обычно помогают простые вещи: порция и тарелка поменьше, еда без экрана, не спеша и без долгого голода перед ней. По обзору Cochrane, люди стабильно съедают больше, когда порция, упаковка или посуда крупнее. А в сводке 24 исследований больше ели те, кто за едой отвлекался. NHS напоминает, что доедать до конца не обязательно. Если остановиться не получается и это повторяется, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tips to help you lose weight](https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/12-tips-to-help-you-lose-weight/)
Научные источники:
- Hollands et al., Cochrane Database Syst Rev, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26368271/)
- Robinson et al., Am J Clin Nutr, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23446890/)

## Чем полезно перекусить?

NHS предлагает перекусы без добавленного сахара: фрукты, несолёные орехи, простой попкорн, рисовые хлебцы, крекеры с нежирным сыром. Американская кардиологическая ассоциация (AHA) добавляет овощи и нежирный йогурт. На упаковке обычно смотрят, сколько там сахара и соли.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to cut down on sugar in your diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/how-to-cut-down-on-sugar-in-your-diet/)
- American Heart Association (AHA), США: [Make better snack choices with these healthy tips](https://www.heart.org/en/news/2022/11/28/make-better-snack-choices-with-these-healthy-tips)

## Как считать калории?

На упаковке калорийность указана на 100 г или на порцию, её умножают на то, сколько съедено. NHS советует первое время взвешивать порции, ещё до готовки: своя порция часто больше той, что на упаковке. В счёт идут и напитки, алкоголь, масло для жарки, соусы. Записи за обычный день показывают, откуда калорий больше всего.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Calorie counting (Better Health)](https://www.nhs.uk/better-health/lose-weight/calorie-counting/)
Научные источники:
- Burke et al., J Am Diet Assoc, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21185970/)

## Как есть больше овощей и фруктов?

Обычно проще добавить овощи к привычному блюду: в суп, рагу, пасту. CDC предлагает заканчивать обед фруктом вместо печенья или чипсов, а за ужином отдавать овощам и фруктам не меньше половины тарелки. Замороженные и консервированные тоже идут в счёт, пишет NHS. Ориентир ВОЗ и NHS — 5 порций овощей и фруктов в день, это около 400 г.

Проверено: 24.12.2026.

Справочники для населения:
- CDC, США: [Healthy Habits: Fruits and Vegetables to Manage Weight](https://www.cdc.gov/healthy-weight-growth/healthy-eating/fruits-vegetables.html)
- NHS, Великобритания: [5 A Day: what counts?](https://www.nhs.uk/live-well/eat-well/5-a-day/5-a-day-what-counts/)
- ВОЗ: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)

## Какое давление нормальное и как его измерить? · вопрос о здоровье · нужна проверка специалистом

Обычным для взрослых CDC называет давление ниже 120 на 80. Высоким NHS считает от 140/90 у врача или от 135/85 дома, низким — меньше 90/60. За день оно меняется, поэтому судят не по одному измерению. Измеряют сидя, со спиной на опоре и рукой на столе, после пяти минут покоя, а за полчаса до этого не едят и не пьют. Что значат цифры, объясняет врач. Если верхнее давление выше 180 или нижнее выше 120 и при этом болит в груди, трудно дышать или говорить, немеет тело, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- CDC, США: [About High Blood Pressure](https://www.cdc.gov/high-blood-pressure/about/index.html)
- NHS, Великобритания: [High blood pressure (hypertension)](https://www.nhs.uk/conditions/high-blood-pressure/)
- CDC, США: [Measure Your Blood Pressure](https://www.cdc.gov/high-blood-pressure/measure/index.html)
- NHS, Великобритания: [Low blood pressure (hypotension)](https://www.nhs.uk/conditions/low-blood-pressure-hypotension/)
- American Heart Association (AHA), США: [Blood pressure explained](https://www.heart.org/en/health-topics/high-blood-pressure/blood-pressure-explained)
- ВОЗ: [Hypertension](https://www.who.int/news-room/fact-sheets/detail/hypertension)

## Голова кружится при вставании: почему и что помогает? · вопрос о здоровье · нужна проверка специалистом

Когда встают резко, давление ненадолго падает, и голова может закружиться. Обычно помогает вставать медленно, а утром сначала посидеть минуту на краю кровати. При низком давлении, меньше 90/60, NHS предлагает ещё больше воды, небольшую еду почаще и поменьше алкоголя. Если голова кружится часто или был обморок, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Low blood pressure (hypotension)](https://www.nhs.uk/conditions/low-blood-pressure-hypotension/)
- NHS, Великобритания: [Dizziness](https://www.nhs.uk/symptoms/dizziness/)
- Mayo Clinic, США: [Orthostatic hypotension: Diagnosis and treatment](https://www.mayoclinic.org/diseases-conditions/orthostatic-hypotension/diagnosis-treatment/drc-20352553)

## Влияет ли погода на самочувствие?

Погода влияет на самочувствие немного и у всех по-разному. В исследовании, где 1233 человека вели дневник настроения, погода в среднем меняла его слабо. У людей с хронической болью она чуть чаще усиливалась в сырые и ветреные дни с низким атмосферным давлением. Давление крови обычно выше зимой и ниже летом, пишет клиника Мэйо: от холода сосуды сужаются. Если погода каждый раз сильно сказывается, об этом говорят с врачом.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Blood pressure: Is it affected by cold weather?](https://www.mayoclinic.org/diseases-conditions/high-blood-pressure/expert-answers/blood-pressure/FAQ-20058250)
Научные источники:
- Dixon et al., NPJ Digit Med, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31667359/)
- Denissen et al., Emotion, 2008. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/18837616/)

## Что помогает при простуде и сколько она длится? · вопрос о здоровье · нужна проверка специалистом

При простуде обычно становится легче за одну-две недели, пишет NHS, лекарства от неё самой нет. Помогают отдых, тёплое питьё и полоскание горла солёной водой, а мёд смягчает кашель, но детям до года его не дают. Антибиотики не помогают: простуду вызывают вирусы. К врачу идут, если высокая температура держится больше трёх дней, становится хуже, не легче через 10 дней, есть одышка или боль в груди.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Common cold](https://www.nhs.uk/conditions/common-cold/)
- CDC, США: [Manage Common Cold](https://www.cdc.gov/common-cold/treatment)
Научные источники:
- Abuelgasim et al., BMJ Evid Based Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32817011/)

## Почему всё время холодно и мёрзнут руки? · вопрос о здоровье · нужна проверка специалистом

Холодные руки чаще всего обычная реакция на прохладу, а не болезнь, пишет клиника Кливленда. Обычно помогают тёплая одежда, перчатки, носки и движение. Бывает и другая причина, например анемия или щитовидная железа, поэтому, если холодно постоянно, с этим идут к врачу. К нему же идут, если пальцы на холоде белеют или синеют и немеют: это похоже на синдром Рейно.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Why Are My Hands and Feet Always Cold?](https://health.clevelandclinic.org/why-are-my-hands-and-feet-always-cold-and-should-i-worry)
- NHS, Великобритания: [Raynaud's](https://www.nhs.uk/conditions/raynauds/)

## Почему дёргается глаз?

Глаз чаще всего дёргается от усталости, стресса, кофеина или алкоголя. Это почти всегда безобидно и проходит само. Обычно помогают отдых, сон и поменьше кофе. К врачу идут, если дёргается дольше двух недель, в нескольких местах сразу или там появилась слабость.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Twitching eyes and muscles](https://www.nhs.uk/symptoms/twitching-eyes-and-muscles/)
- Cleveland Clinic, США: [Eye Twitching](https://my.clevelandclinic.org/health/symptoms/17663-eye-twitching)

## Как остановить икоту?

Обычно икота сама проходит за несколько минут. Многим помогает ненадолго задержать дыхание, пить маленькими глотками ледяную воду, подтянуть колени к груди или лизнуть лимон, хотя доказательств, что это действует на всех, нет, пишет NHS. Чаще икают, если есть быстро, от газировки, алкоголя, волнения. Если икота длится больше двух суток или часто возвращается, с ней идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Hiccups](https://www.nhs.uk/symptoms/hiccups/)
- Cleveland Clinic, США: [Hiccups](https://my.clevelandclinic.org/health/symptoms/17672-hiccups)

## Как часто нужно ходить в туалет? · вопрос о здоровье · нужна проверка специалистом

Нормой считают от трёх раз в день до трёх раз в неделю: так было у 98 % здоровых людей в шведском исследовании. Важнее, чтобы ритм был привычным и без боли. Если он резко изменился и это держится недели две или в стуле кровь, с этим идут к врачу, пишет клиника Кливленда.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How Often Should You Poop?](https://health.clevelandclinic.org/how-often-should-you-poop)
Научные источники:
- Walter et al., Scand J Gastroenterol, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20205503/)

## Почему звенит в ушах? · вопрос о здоровье · нужна проверка специалистом

Звон в ушах обычно не признак чего-то серьёзного и может пройти сам, пишет NHS. Чаще звон связан с потерей слуха от шума, некоторыми лекарствами, тревогой. Обычно помогают отдых, сон, меньше кофеина и громких звуков. К врачу идут, если звон не проходит, усиливается или мешает спать, а если он бьётся в такт пульсу, то срочно. Звонят 112, если он появился после удара головой, вместе с внезапной потерей слуха, слабостью лица или головокружением, когда всё вокруг вращается.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tinnitus](https://www.nhs.uk/conditions/tinnitus/)
- Mayo Clinic, США: [Tinnitus: Symptoms and causes](https://www.mayoclinic.org/diseases-conditions/tinnitus/symptoms-causes/syc-20350156)

## Почему сильно потеют ладони и всё тело? · вопрос о здоровье · нужна проверка специалистом

Пот охлаждает тело в жару и на тренировке, а ладони потеют ещё и от волнения. У части людей пота больше без видимой причины. Обычно помогают свободная одежда не из синтетики, носки, которые впитывают влагу, усиленный антиперспирант и меньше острого и алкоголя. К врачу идут, если пот мешает делам, держится полгода, вдруг стал сильнее или бывает по ночам. Вместе с болью в груди или головокружением звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Excessive sweating (hyperhidrosis)](https://www.nhs.uk/conditions/excessive-sweating-hyperhidrosis/)
- Mayo Clinic, США: [Hyperhidrosis: Symptoms and causes](https://www.mayoclinic.org/diseases-conditions/hyperhidrosis/symptoms-causes/syc-20367152)

## Почему урчит живот?

Урчание в животе — это звук работы кишечника: он проталкивает еду, жидкость и газы. Чаще всего это нормально и не всегда значит голод, пишет Harvard. Если вместе с урчанием болит живот, долго держится понос или запор, есть рвота, с этим обычно идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [Stomach growling and other digestive noise](https://www.health.harvard.edu/digestive-health/stomach-growling-and-other-digestive-noise)
- MedlinePlus (National Library of Medicine), США: [Abdominal sounds](https://medlineplus.gov/ency/article/003137.htm)

## Почему разговаривают во сне?

Во сне говорят многие: хоть раз такое было примерно у двоих из трёх. Чаще всего это безвредно, а точную причину не знают. Чаще такое случается после недосыпа, стресса или алкоголя. К врачу идут, если это началось внезапно во взрослом возрасте или вместе с криком и резкими движениями.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Sleep Talking: What Does It Mean?](https://health.clevelandclinic.org/talking-in-your-sleep-heres-what-that-could-mean/)
- Sleep Foundation, США: [Sleep Talking](https://www.sleepfoundation.org/sleep-topics/sleep-talking)

## Как вернуть силы и энергию?

Обычно силы возвращают простые вещи: сон в одно и то же время, еда каждые 3–4 часа, движение и отдых от стресса. NHS пишет, что сил прибавляет даже прогулка на 15 минут. В сводке исследований у тех, кто регулярно занимался, энергии было больше, а усталости меньше. Кофеин бодрит, но может испортить ночной сон. Если усталость не проходит от сна и отдыха, с ней обычно идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
Научные источники:
- Puetz TW, O'Connor PJ, Dishman RK. Effects of chronic exercise on feelings of energy and fatigue: a quantitative synthesis. Psychological Bulletin, 2006. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17073524/)

## Солнечный ожог: что делать и как не обгореть? · вопрос о здоровье · нужна проверка специалистом

С солнца уходят сразу, кожу охлаждают прохладным душем или влажным полотенцем, потом наносят увлажняющий крем. Пьют больше воды, алкоголь откладывают. Лёд не прикладывают, пузыри не прокалывают. Обычно проходит за неделю. К врачу обращаются быстро, если кожа в пузырях или отекла, поднялась температура, знобит, тошнит, болит или кружится голова, а также если обгорел маленький ребёнок. Чтобы не обгореть, NHS советует тень с 11 до 15 часов, одежду и крем с SPF не ниже 30.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sunburn](https://www.nhs.uk/conditions/sunburn/)
- NHS, Великобритания: [Sunscreen and sun safety](https://www.nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety/)
- Mayo Clinic, США: [Sunburn: First aid](https://www.mayoclinic.org/first-aid/first-aid-sunburn/basics/art-20056643)
- ВОЗ: [Radiation: Protecting against skin cancer](https://www.who.int/news-room/q-a-detail/radiation-protecting-against-skin-cancer)

## Тепловой удар: что делать? · вопрос о здоровье · нужна проверка специалистом

Сразу звонят 112, если человек путается, не держится на ногах, были судороги или обморок, кожа очень горячая и сухая или он дышит часто: это признаки теплового удара. Человека уводят в прохладу, снимают лишнюю одежду, охлаждают кожу водой и воздухом. Воду дают, только если он в ясном сознании и может глотать. Если опасных признаков нет, обычно легче становится за полчаса. Через 30 минут в прохладе не лучше — тоже звонят 112. Пока едет скорая, продолжают охлаждать. Без сознания кладут на бок и следят за дыханием.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Heat exhaustion and heatstroke](https://www.nhs.uk/conditions/heat-exhaustion-heatstroke/)
- Mayo Clinic, США: [Heatstroke: First aid](https://www.mayoclinic.org/first-aid/first-aid-heat-stroke/basics/art-20056655)
- CDC, США: [Heat-related illness](https://www.cdc.gov/natural-disasters/media/pdfs/2026/09/Heat_Related_Illness-NEWLOGO.pdf)

## Ожог: что делать? · вопрос о здоровье · нужна проверка специалистом

Ожог от горячего сразу держат под прохладной проточной водой 20 минут, так советует NHS. Кольца и одежду рядом снимают, если они не прилипли. Ледяную воду, масло и крем не используют, пузыри не прокалывают. Потом накрывают чистой пищевой плёнкой, не обматывая. Если на кожу попала кислота или другая химия, сразу звонят 112, снимают запачканную одежду, сухое вещество смахивают и промывают кожу водой около часа. При ударе током человека не трогают, пока ток не отключён, и звонят 112. Большой или глубокий ожог, ожог лица, половых органов или ягодиц — тоже 112 или больница. Звонят по громкой связи, не прекращая охлаждать.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [Burns and scalds](https://www.nhs.uk/conditions/burns-and-scalds/)
- Mayo Clinic, США: [Burns: First aid](https://www.mayoclinic.org/first-aid/first-aid-burns/basics/art-20056649)
- NHS, Великобритания: [Acid and chemical burns](https://www.nhs.uk/conditions/acid-and-chemical-burns/)
- St John Ambulance, Великобритания: [Severe burns and scalds](https://www.sja.org.uk/first-aid-advice/severe-burn/)

## Порез: что делать? · вопрос о здоровье · нужна проверка специалистом

При порезе рану прижимают чистой тканью или бинтом, руку поднимают. Если в ране застрял осколок, давят по бокам от него, сам осколок не трогают и сразу обращаются в больницу. Обычный порез после остановки крови промывают водой и закрывают пластырем. 112 звонят, если кровь не останавливается или бьёт струёй, порез очень глубокий, немеет кожа возле пореза или палец плохо двигается. NHS советует обратиться к врачу, если порез длиннее примерно 5 см, остался грязным или краснеет, отекает и сильнее болит. При глубокой или грязной ране с врачом обсуждают прививку от столбняка.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Cuts and grazes](https://www.nhs.uk/conditions/cuts-and-grazes/)
- Mayo Clinic, США: [Cuts and scrapes: First aid](https://www.mayoclinic.org/first-aid/first-aid-cuts/basics/art-20056711)

## Сильное кровотечение: что делать? · вопрос о здоровье · нужна проверка специалистом

Рану сразу крепко прижимают чистой тканью или ладонью и не отпускают. 112 звонит тот, кто рядом, а если никого нет, звонят сами по громкой связи. Предмет из раны не вынимают, давят по бокам от него. Ткань закрепляют тугой повязкой. Если кровь из руки или ноги так не останавливается, выше раны накладывают жгут: диспетчер подскажет, как сделать его из ремня или платка. Человека кладут, приподнимают ему ноги и укрывают. Перестал отвечать и не дышит: начинают массаж сердца.

Проверено: 28.12.2026.

Справочники для населения:
- St John Ambulance, Великобритания: [Severe bleeding](https://www.sja.org.uk/first-aid-advice/severe-bleeding/)
- Минздрав России, Россия: [Приказ от 03.05.2024 № 220н «Об утверждении Порядка оказания первой помощи»](https://nstu.ru/static_files/63200/03.05.2024_220.pdf)

## Авария на дороге: что делать? · вопрос о здоровье · нужна проверка специалистом

Сначала безопасность: включают аварийную сигнализацию, ставят знак, глушат двигатель. 112 звонят сразу, по громкой связи: называют место, сколько пострадавших и что с ними. Человека из машины без нужды не вытаскивают, голову и шею придерживают руками. Зажатого достают спасатели. Сильное кровотечение прижимают тканью. Не отвечает и не дышит: начинают массаж сердца, диспетчер подскажет, как.

Проверено: 28.12.2026.

Справочники для населения:
- St John Ambulance, Великобритания: [Traffic collision](https://www.sja.org.uk/first-aid-advice/traffic-collision/)
- Минздрав России, Россия: [Приказ от 03.05.2024 № 220н «Об утверждении Порядка оказания первой помощи»](https://nstu.ru/static_files/63200/03.05.2024_220.pdf)
- Правила дорожного движения РФ, Россия: [Раздел 2. Общие обязанности водителей, пункт 2.6](https://www.consultant.ru/document/cons_doc_LAW_100969/d95fe25a5ec180ca1a57f2e0ab1865c5562c3505/)

## Обморок: что делать? · вопрос о здоровье · нужна проверка специалистом

Проверяют, отвечает ли человек и дышит ли. Не дышит — сразу звонят 112 и начинают сердечно-лёгочную реанимацию. Дышит — кладут на спину и приподнимают ноги, если нет травмы, беременную кладут на бок. Обычно приходят в себя за полминуты. Не очнулся за минуту — поворачивают на бок и звонят 112. Сразу звонят 112, если болит в груди, были судороги, сильный удар или это случилось во время нагрузки. Если темнеет в глазах, ложатся или садятся, опустив голову к коленям. После обморока показываются врачу.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Fainting](https://www.nhs.uk/symptoms/fainting/)
- Mayo Clinic, США: [Fainting: First aid](https://www.mayoclinic.org/first-aid/fainting/basics/art-20056606)
- St John Ambulance, Великобритания: [Fainting First Aid](https://www.sja.org.uk/first-aid-advice/fainting/)
- Resuscitation Council UK, Великобритания: [How to do CPR](https://www.resus.org.uk/public-resource/how-do-cpr)

## Кровь из носа: что делать? · вопрос о здоровье · нужна проверка специалистом

Садятся, наклоняют голову вперёд и зажимают мягкую часть носа на 10–15 минут, дышат ртом. Потом сутки не сморкаются, не поднимают тяжёлое и не пьют горячего. К врачу идут, если такое бывает часто или человек пьёт лекарства от свёртывания крови. Звонят 112, если кровь не останавливается, её очень много, это началось после удара головой или есть слабость.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Nosebleed](https://www.nhs.uk/conditions/nosebleed/)
- Mayo Clinic, США: [Nosebleeds: First aid](https://www.mayoclinic.org/first-aid/first-aid-nosebleeds/basics/art-20056683)

## Как распознать инфаркт? · вопрос о здоровье · нужна проверка специалистом

Главный признак: давящая, сжимающая боль в груди, которая может отдавать в руку, шею, челюсть, спину или живот. Бывают одышка, холодный пот, тошнота, слабость, иногда без сильной боли. При таких признаках сразу звонят 112, даже если уверенности нет. Пока едет скорая, садятся и не двигаются, за руль не садятся. Что принять, подскажет диспетчер.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Heart attack](https://www.nhs.uk/conditions/heart-attack/)
- American Heart Association (AHA), США: [Warning Signs of a Heart Attack](https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack)

## Как пережить расставание? · нужна проверка специалистом

Грустить и злиться после расставания нормально: NHS относит его к потерям, которые вызывают горе, и время на это у всех разное. Обычно помогают разговор с близкими, привычный распорядок со сном, едой и движением и поменьше общения с бывшим партнёром, в том числе в соцсетях, пишет клиника Кливленда. Если становится только тяжелее, помогает психолог или врач.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How To Get Over a Breakup](https://health.clevelandclinic.org/how-to-get-over-a-breakup)
- NHS, Великобритания: [Grief after bereavement or loss](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/grief-bereavement-loss/)

## Как пережить утрату близкого? · вопрос о здоровье · нужна проверка специалистом

Горе у всех разное: грусть, злость, вина, усталость, пустота, и «правильных» чувств тут нет, пишет NHS. Срока тоже нет: обычно боль слабеет постепенно, иногда за месяцы или год, пишет Американская психологическая ассоциация (APA). Чаще всего помогают разговоры об ушедшем с близкими, сон, регулярная еда и прогулки, маленькие дела вместо больших. Если становится только тяжелее, помогает психолог или врач. Если появляются мысли навредить себе, помощь нужна сразу: 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Grief after bereavement or loss](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/grief-bereavement-loss/)
- American Psychological Association (APA), США: [Grief: Coping with the loss of your loved one](https://www.apa.org/topics/families/grief)

## Ребёнок плохо спит: что помогает? · вопрос о здоровье · нужна проверка специалистом

Чаще всего помогает один и тот же спокойный вечер: ванна, книга, приглушённый свет и сон в одно время. По обзору 2018 года, такой ритуал может поддерживать и сон, и развитие. Экраны NHS советует убирать за полчаса или час до сна, а американские педиатры (AAP) — хотя бы за час. Долгий дневной сон ближе к вечеру сокращают. Ночью успокаивают тихо и без яркого света. Когда сон не налаживается, об этом обычно говорят с педиатром.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sleep and young children](https://www.nhs.uk/baby/health/sleep-and-young-children/)
- American Academy of Pediatrics (HealthyChildren.org), США: [Healthy Sleep Habits: How Many Hours Does Your Child Need?](https://www.healthychildren.org/English/healthy-living/sleep/pages/healthy-sleep-habits-how-many-hours-does-your-child-need.aspx)
Научные источники:
- Mindell & Williamson. Sleep Med Rev, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29195725/)

## Как исправить осанку?

Обычно помогают движение и упражнения для спины, живота и плеч: слабые мышцы хуже держат спину, пишет Harvard, и начать почти никогда не поздно. Одной «правильной» позы, которая защищает от боли, исследования не нашли, поэтому чаще советуют менять положение и не сидеть подолгу.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [Is it too late to save your posture?](https://www.health.harvard.edu/staying-healthy/is-it-too-late-to-save-your-posture)
Научные источники:
- Swain et al., J Biomech, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31451200/)

## Как быстрее восстановиться после тренировки?

Для восстановления обычно главное сон, еда с белком и отдых: ту же группу мышц чаще всего снова нагружают примерно через 48 часов. По обзору 99 исследований, боль и усталость лучше всего снимал массаж, немного помогали лёгкое движение, компрессионная одежда и холодная вода, а растяжка нет.

Проверено: 24.12.2026.

Научные источники:
- Dupuy et al., Front Physiol, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29755363/)
- Garber et al., Med Sci Sports Exerc, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21694556/)
- Watson NF et al. Recommended Amount of Sleep for a Healthy Adult: A Joint Consensus Statement of the AASM and SRS. Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)

## Как дышать при беге?

Одного правильного способа дышать при беге нет, и прямых опытов мало, пишут авторы обзора 2022 года. Обычно советуют дышать животом и выбирать темп, при котором получается разговаривать. Американская ассоциация лёгких предлагает ритм: вдох на три шага, выдох на два. Если дыхания не хватает, обычно переходят на шаг.

Проверено: 24.12.2026.

Справочники для населения:
- American Lung Association, США: [Breathing Basics for Runners](https://lung.org/blog/breathing-basics-for-runners)
Научные источники:
- Harbour et al., Front Physiol, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35370762/)

## Как накачать нужную мышцу, например ягодицы или руки?

Мышца растёт от упражнений, где работает она сама, от подходов почти до отказа и от их числа за неделю. Для ягодиц и бёдер обычно берут приседания, тяги и ягодичный мост: в опыте 2023 года присед и мост со штангой дали ягодицам похожий рост, а бёдра сильнее росли от приседа. Руки растут и от подтягиваний с жимами, и от сгибаний с гантелями. Нужны ещё белок и время.

Проверено: 24.12.2026.

Научные источники:
- Plotkin et al., Front Physiol, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37877099/)
- Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass: A systematic review and meta-analysis. Journal of Sports Sciences, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27433992/)
- Gentil et al., Sports Med, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27677913/)

## Какие упражнения помогают пояснице? · вопрос о здоровье · нужна проверка специалистом

По обзору Cochrane, при долгой боли в пояснице упражнения помогают лучше, чем ничего не делать. Клиника Мэйо предлагает простые: лёжа подтянуть колено к груди, повороты с согнутыми ногами, мостик, «кошка», сведение лопаток. Начинают с нескольких повторов и понемногу прибавляют. Если от упражнения больнее, NHS советует его прекратить и обратиться к врачу. Если дома за несколько недель не стало легче, с болью тоже идут к врачу. Когда немеют обе ноги или боль началась после серьёзной аварии, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Back exercises in 15 minutes a day](https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/back-pain/art-20546859)
- NHS, Великобритания: [Back pain](https://www.nhs.uk/conditions/back-pain/)
Научные источники:
- Hayden et al., Cochrane Database Syst Rev, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34580864/)

## Как научиться подтягиваться и подтягиваться больше?

Обычно начинают с облегчённых вариантов: виса на перекладине, медленного опускания сверху, подтягиваний с прыжка или с помощью напарника. Учебник по подтягиваниям Корпуса морской пехоты США лучшим из них называет помощь напарника, а опускаться советует 3–7 секунд. Повторы прибавляют понемногу, несколько раз в неделю.

Проверено: 24.12.2026.

Справочники для населения:
- U.S. Marine Corps, США: [Pull-up Training Guide](https://www.marines.mil/Portals/1/Docs/PullupTrainingGuide.pdf)

## Что полезно для костей?

Костям полезны кальций, витамин D и движение. Кальция много в молочных продуктах, брокколи, капусте, тофу и рыбе, которую едят с костями, например в сардинах. В шпинате он тоже есть, но усваивается плохо. Кальция взрослым NHS советует 700 мг в день, витамина D 10 мкг: осенью и зимой его обычно берут из добавки. Mayo Clinic пишет, что ходьба, бег и силовые упражнения делают кости крепче, а курение их ослабляет.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Food for healthy bones](https://www.nhs.uk/live-well/bone-health/food-for-strong-bones/)
- Mayo Clinic, США: [Bone health: Tips to keep your bones healthy](https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/bone-health/art-20045060)

## Что полезно для кишечника?

Обычно помогает разная растительная еда: овощи, фрукты, бобовые, овсянка, хлеб из цельного зерна. В ней клетчатка, взрослым NHS советует 30 г в день. С ней нужно и питьё: без воды клетчатка не работает. В кефире, йогурте и квашеной капусте есть полезные бактерии, а о добавках с ними доказанного мало. Cleveland Clinic добавляет сон и движение. Если стул или живот надолго изменились, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Good foods to help your digestion](https://www.nhs.uk/live-well/eat-well/digestive-health/good-foods-to-help-your-digestion/)
- Cleveland Clinic, США: [How To Improve Your Digestive Tract Naturally](https://health.clevelandclinic.org/how-to-improve-your-digestive-tract-naturally)
- NHS, Великобритания: [Probiotics](https://www.nhs.uk/tests-and-treatments/probiotics/)

## Что полезно для печени? · вопрос о здоровье · нужна проверка специалистом

Печени обычно хватает простого: разной еды с овощами, фруктами, бобовыми и цельным зерном, обычного веса и как можно меньше алкоголя. При жировой болезни печени и лишнем весе жира в ней становится меньше, когда уходит 3–5 % веса, пишет американский институт NIDDK, а American Liver Foundation называет 5 %. Чистки печени гепатологи Johns Hopkins не советуют: исследований, где они помогли бы, нет. Если изменились анализы или болит справа под рёбрами, с этим идут к врачу.

Проверено: 26.12.2026.

Справочники для населения:
- American Liver Foundation, США: [Liver Disease Diets](https://liverfoundation.org/health-and-wellness/healthy-lifestyle/liver-disease-diets/)
- NIDDK, США: [Treatment for NAFLD & NASH](https://www.niddk.nih.gov/health-information/liver-disease/nafld-nash/treatment)
- Johns Hopkins Medicine, США: [Detoxing Your Liver: Fact Versus Fiction](https://www.hopkinsmedicine.org/health/articles-and-answers/prevention/detoxing-your-liver-fact-versus-fiction)

## Вредна ли куриная кожа?

О куриной коже источники расходятся. American Heart Association предлагает снимать кожу до готовки, чтобы было меньше жира. Harvard пишет, что снимать её не обязательно: жир в ней в основном ненасыщенный. С кожей мясо калорийнее: у запечённой грудки, по таблице USDA, 197 ккал на 100 г, а без кожи 165. Поэтому вопрос чаще в количестве.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Ask the Expert: Healthy Fats](https://nutritionsource.hsph.harvard.edu/2012/06/21/ask-the-expert-healthy-fats/)
- USDA, США: [FoodData Central: chicken breast, meat and skin, roasted](https://fdc.nal.usda.gov/food-details/171075/nutrients)
- American Heart Association (AHA), США: [Making the Healthier Cut](https://www.heart.org/en/healthy-living/healthy-eating/cooking-skills/preparing/making-the-healthier-cut)

## Есть ли польза в кожуре овощей и фруктов?

Польза есть: в кожуре много клетчатки и часть витаминов. В картофельной лежит заметная доля всей клетчатки, в огуречной почти весь витамин K, в кожице помидоров ликопин, пишут Cleveland Clinic и American Heart Association. Поэтому съедобную кожуру чистить не обязательно. Моют овощи и фрукты под проточной водой, даже если потом чистят, мыло для этого не нужно, советует FDA.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Are Potatoes Healthy?](https://health.clevelandclinic.org/are-potatoes-healthy)
- FDA, США: [7 Tips for Cleaning Fruits, Vegetables](https://www.fda.gov/consumers/consumer-updates/7-tips-cleaning-fruits-vegetables)
- American Heart Association (AHA), США: [Let’s cut to the chase: how you prep your food matters](https://www.heart.org/en/news/2025/03/28/lets-cut-to-the-chase-how-you-prep-your-food-matters)

## Почему хочется мяса, шоколада или другой определённой еды?

У тяги к определённой еде несколько причин: привычка, вид и реклама еды, стресс, недосып, скука, иногда нехватка каких-то веществ, пишет Harvard. Короткий запрет обычно только усиливает тягу, а со временем она слабеет: так вышло в обзоре 2020 года. Чаще помогает не ходить долго голодным и есть больше белка и клетчатки. Сама острая тяга часто проходит за несколько минут, если отвлечься.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Cravings](https://nutritionsource.hsph.harvard.edu/cravings/)
Научные источники:
- Meule. Curr Nutr Rep, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32578025/)
- Rogers & Smit. Pharmacol Biochem Behav, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10837838/)

## Почему всё время хочется есть? · вопрос о здоровье · нужна проверка специалистом

Обычно дело в простом: мало сна, мало белка и клетчатки, много сладкого и белого хлеба, большие перерывы, еда на бегу или перед экраном, стресс. Иногда за голод принимают жажду. Чаще помогает полноценная еда в одно и то же время и без спешки. Если сильный голод остаётся и после нормальной еды, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [9 Reasons Why You’re Always Hungry](https://health.clevelandclinic.org/reasons-why-you-are-always-hungry)
- Cleveland Clinic, США: [Hunger Pangs](https://health.clevelandclinic.org/hunger-pangs)

## Полезен ли чай?

Чай скорее полезен. У тех, кто пьёт две чашки в день и больше, смертность в больших наблюдениях немного ниже, но это связь, а не доказанная причина. Кофеина в чашке обычно примерно вдвое меньше, чем в кофе. Напитки горячее 65 °C агентство ВОЗ по изучению рака (IARC) относит к вероятно вредным, поэтому чаю дают немного остыть.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Tea](https://nutritionsource.hsph.harvard.edu/food-features/tea/)
Научные источники:
- Inoue-Choi et al., Ann Intern Med, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36037472/)
- Loomis et al., Lancet Oncol, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27318851/)

## Почему кофе не бодрит?

Кофеин не добавляет сил, а на время заглушает сигнал усталости. Когда он уходит, сонливость возвращается, иногда сильнее. К нему привыкают: у тех, кто пьёт кофе каждый день, эффект слабее. Если сна не хватает, новая чашка обычно мало что меняет, потому что сон она не заменяет, пишет Sleep Foundation. Поздний кофе ещё и портит ночь, и круг повторяется.

Проверено: 24.12.2026.

Справочники для населения:
- Sleep Foundation, США: [Why Does Coffee Make Me Tired?](https://www.sleepfoundation.org/sleep-faqs/why-does-coffee-make-me-tired)
- Cleveland Clinic, США: [How Caffeine Affects Your Body](https://health.clevelandclinic.org/what-caffeine-does-to-your-body)

## Когда лучше пить витамины? · вопрос о здоровье · нужна проверка специалистом

Витамины пьют тогда, когда удобно и легко не забыть: время суток обычно не важно, важнее еда рядом. Мультивитамины лучше усваиваются с едой, где есть жир. Железо усваивается лучше натощак, но не вместе с молоком или кальцием, а если от него мутит, его пьют с небольшой едой. Кальций обычно делят на небольшие порции. Что пить и сколько, решают с врачом или фармацевтом.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [The Best Time To Take Vitamins](https://health.clevelandclinic.org/the-best-time-to-take-vitamins)
- Mayo Clinic, США: [Calcium supplements: Do men need them too?](https://www.mayoclinic.org/healthy-lifestyle/nutrition-and-healthy-eating/expert-answers/calcium-supplements/faq-20058238)
- MedlinePlus (National Library of Medicine), США: [Taking iron supplements](https://medlineplus.gov/ency/article/007478.htm)

## Полезна ли вода с утра или с лимоном?

Вода с утра просто возвращает то, что ушло за ночь, особых свойств у неё нет. С лимоном в ней появляется немного витамина C, но это не лекарство и не «чистка». Если пить её весь день, кислота может портить эмаль зубов, пишет Cleveland Clinic. Тёплая вода или холодная, обычно дело вкуса.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Does Lemon Water Have Benefits?](https://health.clevelandclinic.org/benefits-of-lemon-water)
- Cleveland Clinic, США: [Cold Water vs. Warm Water](https://health.clevelandclinic.org/cold-water-vs-warm-water)

## Как есть меньше сахара и сладкого?

Обычно легче убавлять понемногу, чем убрать всё сразу, пишет Harvard. Много сахара приходит с напитками, поэтому их часто меняют первыми: вода, чай без сахара. В кашу вместо сахара кладут фрукты или ягоды, их же держат под рукой вместо конфет. Сахар бывает и там, где его не ждут: в хлопьях, кетчупе, готовых супах. На этикетке 22,5 г на 100 г это много, 5 г и меньше мало, такие границы даёт NHS.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to cut down on sugar in your diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/how-to-cut-down-on-sugar-in-your-diet/)
- Harvard Health, США: [How to break the sugar habit](https://www.harvardhealth.org/healthy-aging-and-longevity/how-to-break-the-sugar-habit-and-help-your-health-in-the-process)
- American Heart Association (AHA), США: [Why sugar matters, and how to cut back](https://www.heart.org/en/news/2023/10/30/why-sugar-matters-and-how-to-cut-back-if-you-are-eating-too-much-of-it)

## Как читать этикетку на продукте?

Сначала смотрят, на что даны цифры: на 100 г или на порцию. Порции у всех разные, поэтому сравнивать удобнее по 100 г. Состав пишут по убыванию веса: чего больше, то стоит первым. Для 100 г NHS даёт такие границы. Много: жиров больше 17,5 г, насыщенных больше 5 г, сахара больше 22,5 г, соли больше 1,5 г. Мало: жиров до 3 г, насыщенных до 1,5 г, сахара до 5 г, соли до 0,3 г.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to read food labels](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/how-to-read-food-labels/)
- FDA, США: [How to Understand and Use the Nutrition Facts Label](https://www.fda.gov/food/nutrition-facts-label/how-understand-and-use-nutrition-facts-label)

## Вредны ли майонез, кетчуп и соевый соус?

У соусов дело в количестве и частоте. В майонезе много жира, в кетчупе много сахара, в соевом соусе очень много соли, пишут NHS и American Heart Association. Обычно их едят понемногу, но если каждый день, сахар и соль набегают. Соевый соус бывает с меньшим количеством соли, а майонез «лёгким», но соли и жира в них всё равно немало. Сравнивают их по этикетке, на 100 г.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tips for a lower salt diet](https://www.nhs.uk/live-well/eat-well/food-types/salt-in-your-diet/)
- NHS, Великобритания: [How to cut down on sugar in your diet](https://www.nhs.uk/live-well/eat-well/how-to-eat-a-balanced-diet/how-to-cut-down-on-sugar-in-your-diet/)
- American Heart Association (AHA), США: [Healthier Condiments](https://www.heart.org/en/healthy-living/healthy-eating/cooking-skills/cooking/healthier-condiments)

## Полезен ли сыр?

В сыре много белка и кальция, но и насыщенных жиров с солью немало. В большинстве сыров 20–40 г жира на 100 г, пишет NHS, поэтому следят за порцией и частотой. Harvard тоже называет сыр частью здорового питания в небольшом количестве. Лактозы в нём меньше, чем в молоке. Соли у сыров бывает очень по-разному: больше 1,5 г на 100 г считается много.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Dairy and alternatives in your diet](https://www.nhs.uk/live-well/eat-well/food-types/milk-and-dairy-nutrition/)
- Harvard T.H. Chan School of Public Health, США: [Cheese](https://nutritionsource.hsph.harvard.edu/cheese/)

## Помогают ли чеснок и цинк от простуды?

Про чеснок данных мало. Обзор Cochrane нашёл одно подходящее исследование: простужались в нём реже, но одного опыта для вывода мало, а сама простуда длилась почти столько же. С цинком расходится: в одних исследованиях болезнь немного короче, в других разницы нет, пишет Mayo Clinic. Обычно легче от отдыха, тёплого питья и времени.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Cold remedies: What works, what doesn’t](https://www.mayoclinic.org/diseases-conditions/common-cold/in-depth/cold-remedies/art-20046403)
- NCCIH, США: [Colds, Flu, and Complementary Health Approaches](https://www.nccih.nih.gov/health/colds-flu-and-complementary-health-approaches)
Научные источники:
- Lissiman et al., Cochrane Database Syst Rev, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25386977/)

## Что есть при простуде и температуре? · вопрос о здоровье · нужна проверка специалистом

При простуде едят то, что хочется и легко проглотить: во время болезни аппетита часто меньше, и это обычно проходит. Важнее пить: воду, тёплый чай, бульон. Горячий суп и питьё облегчают нос, а при больном горле легче идёт мягкое и прохладное. Жирное и жареное переносится хуже. Если пить трудно, звонят врачу. Если глотать совсем не получается, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [The Best Foods To Eat When You’re Sick](https://health.clevelandclinic.org/the-best-foods-to-eat-when-youre-sick)
- Cleveland Clinic, США: [Feed a Cold, Starve a Fever](https://health.clevelandclinic.org/feed-a-cold-starve-a-fever)
- NHS, Великобритания: [Sore throat](https://www.nhs.uk/symptoms/sore-throat/)

## Что помогает при сухой коже? · вопрос о здоровье · нужна проверка специалистом

Обычно помогают короткий душ, тёплый, а не горячий, и жирный крем или мазь сразу после него, пока кожа влажная: они держат влагу лучше лосьона. Зимой выручают перчатки и увлажнитель воздуха. Мягкое средство без отдушек сушит меньше обычного мыла. Если кожа трескается, сильно зудит или уход не помогает, с этим идут к врачу-дерматологу.

Проверено: 24.12.2026.

Справочники для населения:
- American Academy of Dermatology, США: [Dermatologists’ top tips for relieving dry skin](https://www.aad.org/public/everyday-care/skin-care-basics/dry/dermatologists-tips-relieve-dry-skin)
- NHS, Великобритания: [Emollients](https://www.nhs.uk/conditions/emollients/)

## Что помогает от прыщей? · вопрос о здоровье · нужна проверка специалистом

Обычно помогает простой уход: мягкое средство для умывания два раза в день и после пота, косметика с пометкой «некомедогенно» и руки подальше от лица. Когда прыщи давят, они заживают дольше и остаются следы. Средства с бензоилпероксидом или салициловой кислотой поможет выбрать фармацевт. Если прыщей много, они болят, оставляют рубцы или уход не помогает, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- American Academy of Dermatology, США: [Acne: Tips for managing](https://www.aad.org/public/diseases/acne/skin-care/tips)
- NHS, Великобритания: [Acne](https://www.nhs.uk/conditions/acne/)

## Почему слоятся и ломаются ногти? · вопрос о здоровье · нужна проверка специалистом

Ногти чаще всего слоятся от воды и моющих средств: они теряют влагу быстрее кожи. С возрастом они тоже становятся слабее. Обычно помогают перчатки для уборки, жирный крем, который втирают и в ногти, и короткая длина. Реже дело в нехватке железа, грибке или болезни щитовидной железы. Если ноготь сменил цвет или форму, отслаивается или кожа вокруг болит, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Nail problems](https://www.nhs.uk/symptoms/nail-problems/)
- Cleveland Clinic, США: [Brittle Nails: Causes and Treatment](https://health.clevelandclinic.org/brittle-nails-causes-treatment)

## Почему выпадают волосы? · вопрос о здоровье · нужна проверка специалистом

Терять 50–100 волос в день нормально, пишут NHS и Американская академия дерматологии (AAD). Сильнее они выпадают после болезни с температурой, родов, стресса, быстрого похудения и при нехватке железа. Обычно это временно, и за несколько месяцев волосы возвращаются. У части людей они редеют по наследству. Если волос выпадает явно больше обычного или появились залысины, с этим идут к врачу: он найдёт причину.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Hair loss](https://www.nhs.uk/symptoms/hair-loss/)
- American Academy of Dermatology, США: [Do you have hair loss or hair shedding?](https://www.aad.org/public/diseases/hair-loss/insider/shedding)

## Вредно ли читать в темноте?

Зрение от темноты не портится, пишет Американская академия офтальмологии (AAO). Глаза в полутьме просто сильнее напрягаются и быстрее устают. Экран зрению тоже не вредит, но за ним реже моргают, и глаза сохнут. Обычно хватает света поярче и перерывов, когда смотрят вдаль.

Проверено: 24.12.2026.

Справочники для населения:
- American Academy of Ophthalmology, США: [Common Eye and Vision Myths](https://www.aao.org/eye-health/tips-prevention/common-eye-vision-myths-facts)
- American Academy of Ophthalmology, США: [Computers, Digital Devices, and Eye Strain](https://www.aao.org/eye-health/diseases/what-is-eye-strain)

## Почему хрустят суставы, вредно ли это? · вопрос о здоровье · нужна проверка специалистом

Обычно щёлкает газ в суставной жидкости или связка, которая скользит по кости. Если не больно, это не опасно: про колени так пишет и NHS. Привычка хрустеть пальцами артроза не вызывает, даже за десятки лет: к такому выводу пришли авторы обзора 2016 года. Если вместе с хрустом сустав болит или отекает, с этим идут к врачу. А если колено заклинило, подгибается или щёлкает с болью, то срочно.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Knee pain](https://www.nhs.uk/symptoms/knee-pain/)
- Cleveland Clinic, США: [Is Cracking Your Knuckles Bad for You?](https://health.clevelandclinic.org/is-cracking-your-knuckles-bad-for-you)
- Harvard Health, США: [Are cracking joints a sign of arthritis?](https://www.health.harvard.edu/staying-healthy/are-cracking-joints-a-sign-of-arthritis)
Научные источники:
- Powers et al., J Fam Pract, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27846331/)

## Что делать при высокой температуре? · вопрос о здоровье · нужна проверка специалистом

Высокой обычно считают температуру от 38 °C. Чаще она проходит сама, а помогают отдых, много питья и лёгкая одежда. Кутаться при ознобе, обтираться спиртом или льдом MedlinePlus не советует. Какое лекарство подойдёт, подскажет фармацевт. Врачу звонят, если держится от 39,4 °C, не становится легче за два-три дня или есть хроническая болезнь. Если трудно дышать, болит грудь, шея не сгибается, человек путается или его не разбудить, звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [High temperature (fever) in adults](https://www.nhs.uk/symptoms/fever-in-adults/)
- Mayo Clinic, США: [Fever: First aid](https://www.mayoclinic.org/first-aid/first-aid-fever/basics/art-20056685)
- MedlinePlus (National Library of Medicine), США: [Fever](https://medlineplus.gov/ency/article/003090.htm)

## Болит горло: что помогает? · вопрос о здоровье · нужна проверка специалистом

Чаще всего виноват вирус, и за неделю всё проходит само. Обычно легче от питья, прохладной или мягкой еды, леденцов, отдыха и полоскания: половина чайной ложки соли на стакан тёплой воды. Антибиотики против вируса не помогают. К врачу идут, если за неделю не легче или горло болит очень сильно, а при очень высокой температуре обращаются срочно. Если трудно дышать или не получается глотать, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sore throat](https://www.nhs.uk/symptoms/sore-throat/)
- CDC, США: [About Sore Throat](https://www.cdc.gov/sore-throat/about/index.html)
- Mayo Clinic, США: [Cold remedies: What works, what doesn’t](https://www.mayoclinic.org/diseases-conditions/common-cold/in-depth/cold-remedies/art-20046403)

## Что помогает от кашля? · вопрос о здоровье · нужна проверка специалистом

Кашель после простуды может держаться три-четыре недели и обычно проходит сам, пишет NHS. Помогают отдых и питьё. Тёплую воду с лимоном и мёдом пробуют многие, но доказательств мало, а детям до года мёд не дают. Антибиотики при простудном кашле не помогают. К врачу идут, если кашель дольше трёх недель или без причины уходит вес. Если он очень сильный или быстро становится хуже, трудно дышать, болит грудь или в кашле кровь, помощь нужна сразу.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Cough](https://www.nhs.uk/symptoms/cough/)
- CDC, США: [Acute Bronchitis Basics](https://www.cdc.gov/acute-bronchitis/about/index.html)

## Грипп: чем отличается от простуды и что делать? · вопрос о здоровье · нужна проверка специалистом

Грипп начинается резко, за несколько часов: высокая температура, ломота, сильная слабость. Простуда развивается день-два и больше бьёт по носу и горлу. Обычно помогают сон, отдых, питьё и тепло, а антибиотики нет, ведь это вирус. Врачу звонят, если за неделю не легче. Сразу звонят, если появилась одышка, есть хроническая болезнь, беременность или возраст от 65 лет. Если очень трудно дышать, внезапно заболела грудь или в кашле кровь, звонят 112. Защититься помогает прививка.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Flu](https://www.nhs.uk/conditions/flu/)
- CDC, США: [Signs and Symptoms of Flu](https://www.cdc.gov/flu/signs-symptoms/index.html)
- NHS, Великобритания: [Flu vaccine](https://www.nhs.uk/vaccinations/flu-vaccine/)

## Почему всё время хочется пить и сохнет во рту? · вопрос о здоровье · нужна проверка специалистом

Чаще всего организму просто не хватает воды: было жарко, много пота, солёная или острая еда, алкоголь, температура. Рот сохнет и от волнения, от сна с открытым ртом и от некоторых лекарств. Обычно помогает чаще пить воду понемногу. Если воды стало больше, а жажда держится несколько дней, или вместе с ней участились походы в туалет, с этим идут к врачу. Он обычно проверяет и сахар в крови.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Excessive thirst](https://www.nhs.uk/symptoms/thirst/)
- NHS, Великобритания: [Dry mouth](https://www.nhs.uk/symptoms/dry-mouth/)
- MedlinePlus (National Library of Medicine), США: [Thirst: excessive](https://medlineplus.gov/ency/article/003085.htm)

## Почему во рту горечь или привкус металла? · вопрос о здоровье · нужна проверка специалистом

Горечь или привкус металла во рту чаще не опасны. Привкус дают воспалённые дёсны, изжога, простуда, некоторые лекарства и беременность. Обычно помогает чистить зубы и промежутки между ними, а привкус от простуды уходит вместе с ней. Если привкус держится дольше недели, причина непонятна или есть что-то ещё, с этим идут к врачу или стоматологу. Лекарства сами не отменяют.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Metallic taste](https://www.nhs.uk/symptoms/metallic-taste/)
- Cleveland Clinic, США: [Why Do I Have a Bitter Taste in My Mouth?](https://health.clevelandclinic.org/bitter-taste-in-mouth)

## Почему пахнет изо рта и что помогает?

Запах изо рта чаще всего от бактерий на зубах, дёснах и языке. Добавляют чеснок и лук, сухость во рту, курение, голодание и строгие диеты. Обычно помогает чистить зубы два раза в день по две минуты, а ещё язык и промежутки между зубами, и чаще пить воду. Если за несколько недель не прошло или дёсны кровоточат, с этим идут к стоматологу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Bad breath](https://www.nhs.uk/symptoms/bad-breath/)
- Mayo Clinic, США: [Bad breath](https://www.mayoclinic.org/diseases-conditions/bad-breath/symptoms-causes/syc-20350922)

## Болит зуб или кровоточат дёсны: что делать? · вопрос о здоровье · нужна проверка специалистом

С этим идут к стоматологу, особенно если болит дольше двух дней: сама причина обычно не уходит. До приёма легче от мягкой, не горячей и не холодной еды и полоскания тёплой солёной водой. Обезболивающее подскажет фармацевт, на десну таблетку не кладут. Кровь при чистке чаще значит, что дёсны воспалены. Если отекло у глаза или на шее, трудно дышать, глотать или говорить, едут в больницу или звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Toothache](https://www.nhs.uk/symptoms/toothache/)
- NHS, Великобритания: [Gum disease](https://www.nhs.uk/conditions/gum-disease/)
- Mayo Clinic, США: [Toothache: First aid](https://www.mayoclinic.org/first-aid/first-aid-toothache/basics/art-20056628)

## Почему пахнет потом и что помогает? · вопрос о здоровье · нужна проверка специалистом

Запах появляется, когда пот встречается с бактериями на коже. Обычно помогает мыть с мылом подмышки, пах и ступни, хорошо вытираться, чаще менять одежду, лучше из хлопка или шерсти, и пользоваться дезодорантом или антиперспирантом. Острое, лук, чеснок и алкоголь запах усиливают. Если он вдруг изменился или пот пошёл намного сильнее, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Body odour (BO)](https://www.nhs.uk/symptoms/body-odour-bo/)
- Cleveland Clinic, США: [Body Odor: Causes, Changes & Treatment](https://my.clevelandclinic.org/health/symptoms/17865-body-odor)

## Почему немеют руки или ноги? · вопрос о здоровье · нужна проверка специалистом

Чаще всего руку или ногу просто отлежали или отсидели, и через несколько минут всё проходит. Если пальцы немеют по ночам или от однообразной работы руками, бывает, что сдавлен нерв в запястье. Когда онемение держится или возвращается, с этим идут к врачу. Если рука, нога или лицо онемели внезапно, лицо перекосило или речь стала невнятной, сразу звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Pins and needles](https://www.nhs.uk/symptoms/pins-and-needles/)
- NHS, Великобритания: [Carpal tunnel syndrome](https://www.nhs.uk/conditions/carpal-tunnel-syndrome/)
- Cleveland Clinic, США: [Numbness in Hands](https://my.clevelandclinic.org/health/symptoms/17824-numbness-in-hands)
- NHS, Великобритания: [Symptoms of a stroke](https://www.nhs.uk/conditions/stroke/symptoms/)

## Почему дрожат руки? · вопрос о здоровье · нужна проверка специалистом

Лёгкая дрожь есть у всех, это нормально. Сильнее она бывает от усталости, волнения, холода, кофеина, алкоголя и курения, а ещё после тяжёлой нагрузки, когда мышцы устали. Обычно она слабеет, когда человек отдохнул и согрелся. Если дрожь со временем усиливается или мешает писать, держать чашку, с этим идут к врачу. Лекарства, от которых дрожат руки, сами не отменяют.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tremor or shaking hands](https://www.nhs.uk/symptoms/tremor-or-shaking-hands/)
- Cleveland Clinic, США: [Tremor](https://my.clevelandclinic.org/health/symptoms/tremor)
- MedlinePlus (National Library of Medicine), США: [Tremor](https://medlineplus.gov/ency/article/003192.htm)

## Почему закладывает уши в самолёте? · вопрос о здоровье · нужна проверка специалистом

На взлёте и посадке давление в салоне меняется быстрее, чем внутри уха. Обычно помогает чаще глотать и зевать, жевать резинку или сосать леденец и не спать во время посадки. Ещё можно зажать нос, закрыть рот и мягко, без силы, выдохнуть в нос. То же бывает в горах и в лифте. Если уши заложены ещё несколько дней, с этим идут к врачу. А если ухо болит сильно или из него идёт кровь, то сразу.

Проверено: 26.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Airplane ear](https://www.mayoclinic.org/diseases-conditions/airplane-ear/symptoms-causes/syc-20351701)
- MedlinePlus (National Library of Medicine), США: [Ear - blocked at high altitudes](https://medlineplus.gov/ency/article/002077.htm)

## Кружится голова: что делать? · вопрос о здоровье · нужна проверка специалистом

Головокружение обычно неопасно и проходит само. Бывает оно, когда резко встают, от болезней внутреннего уха, от лекарств. Помогает лечь или сесть, пока не отпустит, потом вставать медленно, пить воду и отдохнуть. За руль и на стремянку в это время лучше не надо. Если это повторяется, не проходит или постепенно стало хуже слышно, с этим идут к врачу. Если вместе с этим сильно болит голова или грудь, немеет лицо, рука или нога, путается речь, двоится в глазах, внезапно стало хуже слышно или был обморок, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Dizziness](https://www.nhs.uk/symptoms/dizziness/)
- Mayo Clinic, США: [Dizziness](https://www.mayoclinic.org/symptoms/dizziness/basics/causes/sym-20050886)
- Cleveland Clinic, США: [Dizziness](https://my.clevelandclinic.org/health/symptoms/6422-dizziness)

## Укачивает в дороге: что помогает взрослым и детям? · вопрос о здоровье · нужна проверка специалистом

Обычно легче там, где меньше качает: в середине корабля, у крыла самолёта, а взрослому в машине впереди. Помогает смотреть вдаль на горизонт, дышать свежим воздухом, не читать и не сидеть в телефоне. Детей до 13 лет возят на заднем сиденье, так безопаснее, а в дороге отвлекают разговором, музыкой или песнями. Перед дорогой обходятся без тяжёлой еды и алкоголя. Имбирь пробуют многие, но доказательства слабые. Таблетки от укачивания действуют лучше, если принять их заранее, какие подойдут взрослому или ребёнку, подскажет фармацевт.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Motion sickness](https://www.nhs.uk/conditions/motion-sickness/)
- CDC, США: [Yellow Book: Motion Sickness](https://www.cdc.gov/yellow-book/hcp/travel-air-sea/motion-sickness.html)
- CDC, США: [Child passenger safety: prevention](https://www.cdc.gov/child-passenger-safety/prevention/index.html)

## Болит голова: что помогает? · вопрос о здоровье · нужна проверка специалистом

Чаще головная боль проходит сама за несколько часов. Обычно помогают вода, отдых, вовремя съеденная еда и пауза от экрана. От алкоголя и слишком долгого сна бывает хуже. Обезболивающее подскажет фармацевт, но если пить его слишком часто, голова болит от него самого. К врачу идут, если боль повторяется или усиливается. Если она внезапная и очень сильная, немеет лицо или рука, трудно говорить, пропало зрение, звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Headaches](https://www.nhs.uk/symptoms/headaches/)

## Почему сильно бьётся сердце? · вопрос о здоровье · нужна проверка специалистом

Сильное сердцебиение чаще всего не опасно. Сердце частит от нагрузки, волнения, недосыпа, кофе, энергетиков, алкоголя и никотина, а потом успокаивается. Обычно помогает убрать то, что это вызывает, отдохнуть и медленно подышать. Если это повторяется всё чаще, длится дольше нескольких минут или в семье были болезни сердца, с этим идут к врачу. Если сердцебиение не проходит, болит грудь, трудно дышать или был обморок, звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Heart palpitations](https://www.nhs.uk/symptoms/heart-palpitations/)
- MedlinePlus (National Library of Medicine), США: [Heart palpitations](https://medlineplus.gov/ency/article/003081.htm)

## Почему отекают ноги или лицо? · вопрос о здоровье · нужна проверка специалистом

Ноги чаще отекают, если долго сидеть или стоять, от солёной еды и перед месячными. Лицо утром бывает припухшим просто после сна, особенно если спать слишком мало или слишком много. Обычно помогает походить, полежать с приподнятыми ногами и меньше солёного, а для лица холод и подушка повыше. Если за несколько дней не прошло, с этим идут к врачу. Если отекла одна нога без понятной причины, отёк появился внезапно или сильно болит, идут сразу. Если при этом трудно дышать или болит грудь, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Swollen ankles, feet and legs (oedema)](https://www.nhs.uk/conditions/oedema/)
- Mayo Clinic, США: [Edema](https://www.mayoclinic.org/diseases-conditions/edema/symptoms-causes/syc-20366493)
- Cleveland Clinic, США: [Facial Swelling](https://my.clevelandclinic.org/health/symptoms/facial-swelling)

## Болит шея: что помогает? · вопрос о здоровье · нужна проверка специалистом

Чаще шея болит от неудобной позы во сне, долгой работы за столом или телефоном и проходит за несколько недель. Обычно помогает понемногу двигать шеей, низкая плотная подушка, грелка минут на двадцать или холод минут на пять через полотенце. Телефон лучше поднимать к глазам, а не опускать голову. Если за несколько недель не легче или в руке покалывание, холод, слабость, с этим идут к врачу. После удара или аварии помощь нужна сразу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Neck pain](https://www.nhs.uk/symptoms/neck-pain-and-stiff-neck/)
- Mayo Clinic, США: [Neck pain](https://www.mayoclinic.org/diseases-conditions/neck-pain/symptoms-causes/syc-20375581)

## Болит колено: что помогает? · вопрос о здоровье · нужна проверка специалистом

Обычно помогает дать колену отдых: меньше стоять и ходить по лестнице, прикладывать холод через полотенце до 20 минут каждые 2–3 часа. За несколько дней должно стать легче. Когда боль стихла, полезны упражнения для ног, а велосипед и плавание колено нагружают меньше, пишет Mayo Clinic. Если за несколько недель не легче, с этим идут к врачу. Если на ногу не встать, колено сильно отекло, изменило форму или заклинивает, врач нужен сразу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Knee pain](https://www.nhs.uk/symptoms/knee-pain/)
- Mayo Clinic, США: [Patellofemoral pain syndrome: Diagnosis and treatment](https://www.mayoclinic.org/diseases-conditions/patellofemoral-pain-syndrome/diagnosis-treatment/drc-20350797)

## Что значит цвет стула? · вопрос о здоровье · нужна проверка специалистом

Любой оттенок коричневого и даже зелёный обычно норма, пишет Mayo Clinic. Зелёный бывает от зелени и пищевых красителей, красный от свёклы, тёмный от железа в таблетках. Но если стул чёрный, тёмно-красный или в нём видна кровь, к врачу обращаются срочно, а о железе и свёкле ему говорят. Стул цвета белой глины тоже повод к нему пойти. Если крови много или она не останавливается, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Stool color: When to worry](https://www.mayoclinic.org/diseases-conditions/diarrhea/expert-answers/stool-color/faq-20058080)
- NHS, Великобритания: [Bleeding from the bottom (rectal bleeding)](https://www.nhs.uk/symptoms/bleeding-from-the-bottom-rectal-bleeding/)

## Как улучшить память? · вопрос о здоровье · нужна проверка специалистом

Забывать мелочи нормально, а стресс, тревога и плохой сон делают память заметно хуже. Обычно помогают сон 7–9 часов, движение, общение, занятия для ума и порядок: записывать дела и класть вещи на одно место, пишет Mayo Clinic. Если забывчивость мешает обычным делам, с этим идут к врачу: часто причину можно лечить.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Memory loss: 7 tips to improve your memory](https://www.mayoclinic.org/healthy-lifestyle/healthy-aging/in-depth/memory-loss/art-20046518)
- NHS, Великобритания: [Memory loss (amnesia)](https://www.nhs.uk/symptoms/memory-loss-amnesia/)

## Как беречь сердце? · вопрос о здоровье · нужна проверка специалистом

Обычно сердцу и сосудам помогает простое, но каждый день. American Heart Association называет жизнь без табака, умеренную нагрузку хотя бы 150 минут в неделю, например быструю ходьбу, овощи, фрукты, цельное зерно, бобовые и орехи, обычный вес и сон 7–9 часов. Ещё она советует знать свои давление, холестерин и сахар в крови: проверить их можно у врача. NHS пишет, что регулярное движение снижает риск инфаркта, а риск инсульта снижают те же привычки, меньше алкоголя и лечение высокого давления и диабета, если они есть.

Проверено: 26.12.2026.

Справочники для населения:
- American Heart Association (AHA), США: [Lifestyle recommendations for heart attack prevention](https://www.heart.org/en/healthy-living/healthy-lifestyle/prevention-guidelines)
- NHS, Великобритания: [Coronary heart disease: Prevention](https://www.nhs.uk/conditions/coronary-heart-disease/prevention/)
- NHS, Великобритания: [Causes of a stroke](https://www.nhs.uk/conditions/stroke/causes/)

## Удар головой: что делать? · вопрос о здоровье · нужна проверка специалистом

Удар головой чаще неопасен, и всё проходит дома. К ушибу ненадолго прикладывают холод через полотенце, отдыхают. NHS советует, чтобы взрослый оставался рядом хотя бы сутки, а контактный спорт отложили минимум на три недели. К врачу обращаются сразу, если человек пьёт лекарства, разжижающие кровь, был нетрезв, у него кружится голова или была рвота. Признаки бывают и через несколько часов. 112 звонят, если человек терял сознание, его трудно разбудить, были судороги или повторная рвота, путается речь, стало хуже видно, слабеет рука или нога, из носа или уха течёт прозрачная жидкость.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Head injury and concussion](https://www.nhs.uk/conditions/head-injury-and-concussion/)
- CDC, США: [Symptoms of Mild TBI and Concussion](https://www.cdc.gov/traumatic-brain-injury/signs-symptoms/index.html)

## Похоже на перелом или вывих: что делать? · вопрос о здоровье · нужна проверка специалистом

Больное место не двигают и сами не вправляют. Руку поддерживают косынкой или полотенцем, кольца и часы снимают, холод через ткань держат до 20 минут. До осмотра не едят и не пьют: вдруг понадобится операция. Отличить перелом от ушиба на глаз трудно, обычно нужен рентген, поэтому едут в травмпункт. 112 звонят, если видна кость, рука или нога согнута не там или немеет, сильно идёт кровь, травма после аварии или падения с высоты.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Broken arm or wrist](https://www.nhs.uk/conditions/broken-arm-or-wrist/)
- NHS, Великобритания: [Broken leg](https://www.nhs.uk/conditions/broken-leg/)
- NHS, Великобритания: [Dislocated shoulder](https://www.nhs.uk/conditions/dislocated-shoulder/)
- Mayo Clinic, США: [Fractures: First aid](https://www.mayoclinic.org/first-aid/first-aid-fractures/basics/art-20056641)

## Укусила собака, кошка или другое животное: что делать? · вопрос о здоровье · нужна проверка специалистом

Рану сразу моют с мылом под проточной водой не меньше 15 минут: так ВОЗ советует из-за риска бешенства. Если сильно идёт кровь, прижимают чистую ткань, потом закрывают повязкой. После этого сразу едут к врачу, даже если след небольшой: он решит, нужны ли прививки от бешенства и столбняка. Если рана большая или глубокая, едут в больницу, а если кровь не остановить, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- ВОЗ: [Бешенство](https://www.who.int/ru/news-room/fact-sheets/detail/rabies)
- ВОЗ: [Укусы животных](https://www.who.int/ru/news-room/fact-sheets/detail/animal-bites)
- NHS, Великобритания: [Animal and human bites](https://www.nhs.uk/conditions/animal-and-human-bites/)

## Укусил клещ: что делать? · вопрос о здоровье · нужна проверка специалистом

Клеща снимают сразу сами: пинцетом у самой кожи, медленно вверх, не сдавливая. Если не вышло, едут в травмпункт. Масло, огонь и лак не помогают. Потом место моют с мылом. Роспотребнадзор советует отвезти клеща на анализ и показаться врачу в первые три дня: он решит, нужна ли защита от энцефалита. Если позже поднялась температура или на коже появилось красное кольцо, к врачу идут сразу.

Проверено: 26.12.2026.

Справочники для населения:
- Роспотребнадзор, Россия: [Что делать, если присосался клещ](https://44.rospotrebnadzor.ru/profilaktika_infekci/3987/)
- Роспотребнадзор, Россия: [Профилактика клещевого энцефалита](https://37.rospotrebnadzor.ru/document/10579/)
- NHS, Великобритания: [Insect bites and stings](https://www.nhs.uk/conditions/insect-bites-and-stings/)
- CDC, США: [What to Do After a Tick Bite](https://www.cdc.gov/ticks/after-a-tick-bite/index.html)

## Ужалила оса или покусали комары: что помогает? · вопрос о здоровье · нужна проверка специалистом

Жало счищают вбок ногтем или краем карты: пинцетом можно выдавить ещё яд. Место моют с мылом и держат на нём холод через ткань 10–20 минут. Обычно всё проходит за несколько дней, если не расчёсывать. Средство от зуда подскажет фармацевт. К врачу идут быстро, если ужалили в рот, горло или возле глаза либо становится хуже. Если отекают губы или язык, трудно дышать или глотать, человек теряет сознание, звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insect bites and stings](https://www.nhs.uk/conditions/insect-bites-and-stings/)
- Mayo Clinic, США: [Insect bites and stings: First aid](https://www.mayoclinic.org/first-aid/first-aid-insect-bites/basics/art-20056593)

## Обморожение или сильно замёрз: что делать? · вопрос о здоровье · нужна проверка специалистом

Человека уводят в тепло, снимают мокрое и укрывают одеялом. 112 звонят, если кожа твёрдая и замёрзшая, место отекло и онемело или появились пузыри. Звонят и если человек сильно дрожит, говорит невнятно, путается или засыпает: это признаки общего переохлаждения. Пока ждут помощь, обмороженное место греют руками или в тёплой, но не горячей воде. Растирать, прикладывать к грелке или батарее нельзя, горячая ванна и алкоголь тоже вредят. Если человек в ясном сознании, дают тёплое питьё.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Frostbite](https://www.nhs.uk/conditions/frostbite/)
- NHS, Великобритания: [Hypothermia](https://www.nhs.uk/conditions/hypothermia/)
- CDC, США: [Preventing Frostbite](https://www.cdc.gov/winter-weather/prevention/preventing-frostbite.html)

## Человек не дышит: как делать массаж сердца? · вопрос о здоровье · нужна проверка специалистом

Если человек не отвечает и не дышит нормально, зовут тех, кто рядом: один звонит 112 и приносит дефибриллятор, если он есть поблизости. Если рядом никого, звонят сами по громкой связи: диспетчер подскажет, что делать. Человека кладут на спину на твёрдое. На кровати начинают прямо там и давят глубже. Ладони ставят на середину груди, руки прямые, и давят сильно и часто: на 5–6 см, 100–120 раз в минуту, каждый раз отпуская до конца. Если дыханию рот в рот не учились, только давят. Не останавливаются, пока человек не начнёт нормально дышать или врачи не сменят. Детям особенно важны и вдохи, о них подскажет диспетчер. Ребёнку старше года давят на 5 см одной или двумя руками. Младенцу — двумя большими пальцами, обхватив грудь ладонями, а если не обхватить, основанием одной ладони, на 4 см.

Проверено: 28.12.2026.

Справочники для населения:
- St John Ambulance, Великобритания: [How to do CPR](https://www.sja.org.uk/first-aid-advice/cpr/)
- Resuscitation Council UK, Великобритания: [How to do CPR](https://www.resus.org.uk/public-resource/how-do-cpr)
- American Heart Association (AHA), США: [Part 6: Pediatric Basic Life Support](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-basic-life-support)
- Resuscitation Council UK, Великобритания: [Adult basic life support Guidelines](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-basic-life-support-guidelines)

## Ударило током: что делать? · вопрос о здоровье · нужна проверка специалистом

При ударе током к человеку под напряжением не прикасаются. К высоковольтным проводам не подходят, сразу звонят 112. Дома, если это безопасно, выключают автомат в щитке или вынимают вилку из розетки. Потом звонят 112, а если человек не дышит, начинают массаж сердца. Ожоги закрывают чистой тканью. После удара током показываются врачу, даже если следов на коже нет: ток может повредить внутри.

Проверено: 26.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Electrical shock: First aid](https://www.mayoclinic.org/first-aid/first-aid-electrical-shock/basics/art-20056695)
- MedlinePlus (National Library of Medicine), США: [Electrical injury](https://medlineplus.gov/ency/article/000053.htm)

## Укусила змея: что делать? · вопрос о здоровье · нужна проверка специалистом

Звонят 112 или едут в больницу, но сами за руль не садятся. Человек лежит спокойно, укушенную руку или ногу держит неподвижно; кольца и часы снимают, тесную одежду ослабляют: место может отечь. Рану не режут, яд не отсасывают, жгут и лёд не накладывают, алкоголь не пьют. Змею не ловят, лучше запомнить цвет и узор. От яда есть лекарство, его вводят в больнице.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Snake bites](https://www.nhs.uk/conditions/snake-bites/)
- Mayo Clinic, США: [Snakebites: First aid](https://www.mayoclinic.org/first-aid/first-aid-snake-bites/basics/art-20056681)
- ВОЗ: [Поражение змеиным ядом](https://www.who.int/ru/news-room/fact-sheets/detail/snakebite-envenoming)

## Ожог борщевиком: что делать? · вопрос о здоровье · нужна проверка специалистом

Сок сразу смывают водой с мылом и закрывают кожу от солнца: ожог появляется именно от сока и света, в первые два дня. Роспотребнадзор советует показаться врачу и беречь это место от солнца первые две недели. Если сок попал в глаза, их промывают водой 15–20 минут и едут к врачу. Если реакция сильная, едут к врачу сразу.

Проверено: 24.12.2026.

Справочники для населения:
- Роспотребнадзор, Россия: [Борщевик Сосновского](https://44.rospotrebnadzor.ru/osnovnye_napravlenij/sanitarnyj_nadzor/6661/)
- New York State Department of Health, США: [Giant Hogweed](https://www.health.ny.gov/environmental/outdoors/hogweed/giant_hogweed.htm)

## Что-то попало в глаз: что делать? · вопрос о здоровье · нужна проверка специалистом

Глаз не трут. Если попала соринка, моют руки, держат глаз открытым и промывают чистой, не горячей водой. Если попало чистящее средство, клей или другая химия, сразу промывают не меньше 20 минут, звонят 112 или едут в больницу, а упаковку берут с собой. То, что воткнулось, сами не вынимают. С этим, а ещё с сильной болью или если стало хуже видно, сразу звонят 112 или едут в больницу. Если через сутки не стало лучше, идут к врачу.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Eye injuries](https://www.nhs.uk/conditions/eye-injuries/)
- Mayo Clinic, США: [Foreign object in the eye: First aid](https://www.mayoclinic.org/first-aid/first-aid/basics/art-20056645)
- Mayo Clinic, США: [Chemical splash in the eye: First aid](https://www.mayoclinic.org/first-aid/first-aid-eye-emergency/basics/art-20056647)

## Мозоль: что помогает? · вопрос о здоровье · нужна проверка специалистом

Водяная мозоль обычно заживает за неделю. Её не прокалывают, чтобы не занести инфекцию: моют, закрывают мягким пластырем и пока не носят то, что натёрло. Сухую мозоль распаривают в тёплой воде, понемногу стачивают пемзой и мажут кремом, но не срезают. Если мозоль горячая, с гноем или сильно болит, к врачу идут срочно. При диабете, плохом кровообращении и слабом иммунитете мозоли сами не лечат, а сразу показывают врачу.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Blisters](https://www.nhs.uk/conditions/blisters/)
- NHS, Великобритания: [Corns and calluses](https://www.nhs.uk/conditions/corns-and-calluses/)
- American Academy of Dermatology, США: [How to prevent and treat blisters](https://www.aad.org/public/everyday-care/injured-skin/burns/prevent-treat-blisters)

## Что положить в домашнюю аптечку? · вопрос о здоровье · нужна проверка специалистом

Обычно кладут бинты и пластыри, эластичный бинт, ножницы, пинцет, перчатки, антисептик, термометр, охлаждающий пакет, обезболивающее, средство от аллергии и свои постоянные лекарства, кроме тех, что хранят в холодильнике. Рядом держат номера экстренных служб. Хранят там, где легко найти, но не достанут дети, и время от времени проверяют сроки. Какие лекарства взять, подскажет фармацевт.

Проверено: 26.12.2026.

Справочники для населения:
- Mayo Clinic, США: [First-aid kits: Stock supplies that can save lives](https://www.mayoclinic.org/first-aid/first-aid-kits/basics/art-20056673)
- MedlinePlus (National Library of Medicine), США: [First aid kit](https://medlineplus.gov/ency/article/001958.htm)

## У человека судороги: как помочь? · вопрос о здоровье · нужна проверка специалистом

Человека не удерживают и в рот ничего не кладут. Убирают опасное вокруг, под голову кладут мягкое, ослабляют ворот и засекают время. Когда судороги прошли, поворачивают на бок и остаются рядом, пока человек не придёт в себя; до этого не дают ни есть, ни пить. 112 звонят, если это впервые, длится дольше пяти минут, повторилось, человек поранился, не приходит в сознание или трудно дышит.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [What to do if someone has a seizure (fit)](https://www.nhs.uk/conditions/what-to-do-if-someone-has-a-seizure-fit/)
- CDC, США: [First Aid for Seizures](https://www.cdc.gov/epilepsy/first-aid-for-seizures/index.html)

## Тошнит: что помогает, что есть и пить? · вопрос о здоровье · нужна проверка специалистом

Обычно тошнота проходит сама. Чаще помогают свежий воздух, холодная вода мелкими глотками, имбирный или мятный чай, еда понемногу, но чаще. Жареное, жирное и то, что сильно пахнет, на время убирают и сразу после еды не ложатся. После рвоты главное пить маленькими глотками, а есть, когда захочется. К врачу идут, если тошнит несколько дней, а если рвота дольше двух дней или не удержать даже воду, то срочно. Если вместе с этим давит в груди, трудно дышать или в рвоте кровь, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Feeling sick (nausea)](https://www.nhs.uk/symptoms/feeling-sick-nausea/)
- NHS, Великобритания: [Diarrhoea and vomiting](https://www.nhs.uk/symptoms/diarrhoea-and-vomiting/)

## Скрип зубами во сне: почему и что помогает? · вопрос о здоровье · нужна проверка специалистом

Скрип зубами чаще всего связан со стрессом и тревогой, реже с храпом, курением, алкоголем, лишним кофе и некоторыми лекарствами. Обычно помогает спокойный вечер, ровный режим сна, меньше кофе и алкоголя. Зубы от стирания защищает капа: её делает зубной врач, а надевают на ночь. К нему идут, если зубы стираются или стали чувствительными, болит челюсть, лицо или ухо.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Teeth grinding (bruxism)](https://www.nhs.uk/conditions/teeth-grinding/)
- Mayo Clinic, США: [Bruxism (teeth grinding)](https://www.mayoclinic.org/diseases-conditions/bruxism/symptoms-causes/syc-20356095)

## Сонный паралич: сознание проснулось, а тело не двигается. Что это? · вопрос о здоровье · нужна проверка специалистом

Мозг уже проснулся, а мышцы ещё спят. Так бывает при пробуждении и при засыпании, длится от нескольких секунд до нескольких минут, и порой кажется, что в комнате кто-то есть. Это пугает, но NHS называет сонный паралич безвредным. Реже он приходит, когда спать ложатся в одно время, высыпаются, не пьют кофе и алкоголь и не наедаются перед сном, а спят не на спине. Если он бывает часто и из-за него страшно засыпать, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sleep paralysis](https://www.nhs.uk/conditions/sleep-paralysis/)
- Sleep Foundation, США: [Sleep Paralysis](https://www.sleepfoundation.org/parasomnias/sleep-paralysis)

## Человек ходит во сне: что делать? · вопрос о здоровье · нужна проверка специалистом

Хождение во сне обычно неопасно и проходит за несколько минут. Почему так бывает, до конца не известно; чаще это у детей и в семьях, где так уже ходили, а к подростковому возрасту обычно проходит. Человека мягко отводят обратно в постель, а если будят, то осторожно: он может растеряться и испугаться. На ночь закрывают окна и двери, убирают с пола лишнее и прячут острое. Реже такое бывает, когда хватает сна, а вечером нет кофе и алкоголя. К врачу идут, если это мешает спать или человек может пораниться.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sleepwalking](https://www.nhs.uk/conditions/sleepwalking/)
- Mayo Clinic, США: [Sleepwalking](https://www.mayoclinic.org/diseases-conditions/sleepwalking/symptoms-causes/syc-20353506)

## Почему человек вздрагивает, когда засыпает?

Вздрагивание при засыпании — это обычное короткое сокращение мышц на границе сна, иногда с чувством падения. Примерно у 70 % людей такое хоть раз бывало, и это безвредно. Чаще вздрагивают после недосыпа, позднего кофе или тяжёлой вечерней тренировки. Обычно помогает выспаться, пить кофе пораньше и не ставить тяжёлую тренировку на поздний вечер. Если рывки будят почти каждую ночь, об этом говорят с врачом.

Проверено: 24.12.2026.

Справочники для населения:
- Sleep Foundation, США: [Hypnic Jerks](https://www.sleepfoundation.org/parasomnias/hypnic-jerks)
- Cleveland Clinic, США: [Why Do I Feel Like I’m Falling When I’m Falling Asleep?](https://health.clevelandclinic.org/why-do-i-feel-like-im-falling-when-im-falling-asleep-video)

## Какой матрас и какую подушку выбрать?

Подходит тот матрас, на котором удобно лежать в привычной позе. Sleep Foundation пишет, что на боку чаще удобнее матрас помягче, а на спине пожёстче. При боли в пояснице, по обзору 2021 года, лучше показал себя матрас средней жёсткости. При боли в шее NHS советует невысокую плотную подушку, чтобы голова лежала вровень с телом. В магазине на матрасе обычно лежат 10–15 минут: так понятнее, удобно ли.

Проверено: 24.12.2026.

Справочники для населения:
- Sleep Foundation, США: [How to Choose a Mattress](https://www.sleepfoundation.org/mattress-information/how-to-choose-a-mattress)
- NHS, Великобритания: [Neck pain](https://www.nhs.uk/symptoms/neck-pain-and-stiff-neck/)
Научные источники:
- Caggiari et al., J Orthop Traumatol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34878594/)

## Почему снятся сны и почему они забываются?

Сны видят все, в сумме около двух часов за ночь. Зачем они нужны, точно не известно: чаще думают, что во сне мозг разбирает и закрепляет воспоминания. Запоминается обычно тот сон, во время которого или сразу после которого человек проснулся, остальные забываются. Общего ключа к снам нет: в Cleveland Clinic называют их толкование полностью субъективным.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Why Do We Dream?](https://health.clevelandclinic.org/why-do-we-dream)
- NINDS (NIH), США: [Brain Basics: Understanding Sleep](https://www.ninds.nih.gov/health-information/public-education/brain-basics/brain-basics-understanding-sleep)
- Sleep Foundation, США: [Dreams: Why They Happen & What They Mean](https://www.sleepfoundation.org/dreams)

## Сколько спит новорождённый и как наладить его сон? · вопрос о здоровье · нужна проверка специалистом

Новорождённые спят примерно 14–17 часов в сутки, некоторые около 18, но короткими кусками: просыпаться ночью, чтобы поесть, для них нормально. Ночью обычно помогает приглушённый свет и тихий голос, а игры оставляют на день; позже добавляют спокойный ритуал. Спать кладут на спину, в своей кроватке без подушек и игрушек, первые полгода в одной комнате с родителями: так безопаснее. Если сон малыша беспокоит, об этом говорят с педиатром.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Helping your baby to sleep](https://www.nhs.uk/baby/caring-for-a-newborn/helping-your-baby-to-sleep/)
- CDC, США: [Providing Care for Babies to Sleep Safely](https://www.cdc.gov/sudden-infant-death/sleep-safely/index.html)
Научные источники:
- Hirshkowitz M et al. National Sleep Foundation's sleep time duration recommendations: methodology and results summary. Sleep Health, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29073412/)

## Как справиться со страхом: высота, полёт, собаки, темнота? · вопрос о здоровье · нужна проверка специалистом

Обычно помогает не обходить страшное стороной, а привыкать маленькими шагами. Составляют список от самого лёгкого к самому трудному: например, посмотреть на лифт, зайти в него, проехать этаж. На каждом шаге остаются, пока страх не спадёт примерно вдвое, и повторяют, пока не станет привычно. Когда страшного всё время избегают, страх чаще растёт. Если из-за него приходится от многого отказываться, с этим идут к врачу или психологу: такая терапия обычно помогает.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Facing your fears](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/self-help-cbt-techniques/facing-your-fears/)
- NHS, Великобритания: [Phobias](https://www.nhs.uk/mental-health/conditions/phobias/overview/)
- Mayo Clinic, США: [Specific phobias: Diagnosis and treatment](https://www.mayoclinic.org/diseases-conditions/specific-phobias/diagnosis-treatment/drc-20355162)

## Как не волноваться перед выступлением или экзаменом?

Волноваться перед выступлением или экзаменом нормально. Обычно помогает подготовка: выступление несколько раз проговаривают вслух, к экзамену решают прошлые задания на время. Перед самым началом успокаивает дыхание: вдох носом на 4 счёта, пауза на 2, выдох на 7, и так несколько раз. Слушателям важнее, что рассказывают, чем как, и пауза их обычно не смущает. Лишний кофе и энергетики волнение чаще усиливают.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tips on preparing for exams](https://www.nhs.uk/mental-health/children-and-young-adults/help-for-teenagers-young-adults-and-students/tips-on-preparing-for-exams/)
- NHS, Великобритания: [Help your child beat exam stress](https://www.nhs.uk/mental-health/children-and-young-adults/advice-for-parents/help-your-child-beat-exam-stress/)
- Mayo Clinic, США: [Fear of public speaking: How can I overcome it?](https://www.mayoclinic.org/diseases-conditions/specific-phobias/expert-answers/fear-of-public-speaking/faq-20058416)
- NHS, Великобритания: [Phobias](https://www.nhs.uk/mental-health/conditions/phobias/overview/)

## Что съесть и выпить перед экзаменом?

День экзамена NHS советует начать с хорошего завтрака и взять с собой воду. По обзору 38 исследований завтрак немного помогает памяти, а на внимание влияет не всегда. От сладостей, колы, энергетиков и лишнего кофе некоторым становится неспокойно. А выспаться накануне обычно полезнее, чем сидеть над учебниками всю ночь.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tips on preparing for exams](https://www.nhs.uk/mental-health/children-and-young-adults/help-for-teenagers-young-adults-and-students/tips-on-preparing-for-exams/)
- NHS, Великобритания: [Help your child beat exam stress](https://www.nhs.uk/mental-health/children-and-young-adults/advice-for-parents/help-your-child-beat-exam-stress/)
Научные источники:
- Galioto & Spitznagel. Adv Nutr, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27184286/)

## Как поднять настроение? · вопрос о здоровье · нужна проверка специалистом

Обычно помогает движение, даже короткая прогулка, дело, которое нравится, и разговор с кем-то близким. Сон и нормальная еда тоже влияют. От алкоголя настроение чаще становится хуже. Плохое настроение обычно проходит за несколько дней или недель. Если оно держится две недели и дольше, с этим идут к врачу или психологу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to be happier](https://www.nhs.uk/mental-health/self-help/tips-and-support/how-to-be-happier/)
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)

## Полезно ли плакать? · вопрос о здоровье · нужна проверка специалистом

Плакать нормально, и слёзы приходят не только от горя, но и от радости, злости, усталости. Легче становится не каждый раз: в исследовании, где женщины вели дневник слёз, настроение улучшалось примерно в трети случаев, чаще когда рядом был кто-то близкий. Если плохое настроение держится дольше двух недель или с ним трудно справляться, с этим обычно идут к врачу или психологу.

Проверено: 26.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Crying](https://my.clevelandclinic.org/health/articles/crying)
- American Psychological Association, США: [Why we cry](https://www.apa.org/monitor/2014/02/cry)
- NHS, Великобритания: [Low mood, sadness and depression](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/low-mood-sadness-depression/)
Научные источники:
- Gračanin et al., Front Psychol, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24904511/)

## Как отпустить обиду? · нужна проверка специалистом

Обычно сначала помогает выговориться: тому, кому доверяют, или на бумаге. Простить не значит забыть или оправдать, и мириться для этого необязательно. Потом легче взглянуть на ту историю шире. В сводке 54 исследований у тех, кто на занятиях учился прощать, заметнее снижались тревога и подавленность. Если обида долго не отпускает, обычно помогает разговор с психологом.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Forgiveness: Letting go of grudges and bitterness](https://www.mayoclinic.org/healthy-lifestyle/adult-health/in-depth/forgiveness/art-20047692)
- Cleveland Clinic, США: [What Is Resentment?](https://health.clevelandclinic.org/what-is-resentment)
Научные источники:
- Wade et al., J Consult Clin Psychol, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24364794/)

## Как прийти в себя после ссоры? · нужна проверка специалистом

Обычно помогает перерыв: прогулка, медленное дыхание, разговор с тем, кто в ссоре не участвовал. Вернуться к разговору легче, когда оба остыли. Ещё помогает представить, как эту ссору описал бы человек со стороны, который желает добра обоим. В исследовании 120 пар у тех, кто за год трижды делал такое упражнение, отношения не ухудшались, а у остальных ухудшались. Если в ссоре бьют или угрожают, звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Maintaining healthy relationships and mental wellbeing](https://www.nhs.uk/every-mind-matters/lifes-challenges/maintaining-healthy-relationships-and-mental-wellbeing/)
- NHS, Великобритания: [Anger](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anger/)
- Association for Psychological Science, США: [21 Minutes to Marital Satisfaction](https://www.psychologicalscience.org/news/releases/21-minutes-to-marital-satisfaction.html)
Научные источники:
- Finkel et al., Psychol Sci, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23804960/)

## Как научиться отжиматься и отжиматься больше?

Обычно начинают с упора повыше: сначала от стены, потом от стола или скамьи и только потом от пола. Каждый раз опускаются ниже, когда прежний вариант стал лёгким. Тело держат одной линией, таз не проваливается, вниз идут медленно. Американский совет по упражнениям ACE предлагает переходить к обычным отжиманиям, когда в отжиманиях с колен получается 3–4 подхода по 10–12 раз.

Проверено: 26.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How To Do a Push-Up](https://health.clevelandclinic.org/how-to-do-a-push-up)
- American Council on Exercise (ACE), США: [Perfecting the Push-up for All Levels](https://www.acefitness.org/resources/pros/expert-articles/7265/perfecting-the-push-up-for-all-levels/)

## Как стать гибче и сесть на шпагат?

Гибкость прибавляется от регулярной растяжки, и важнее всего общее время за неделю. Обзор 2018 года называет хотя бы пять минут, а обзор 2025 года, где собрано 189 исследований, пишет, что после десяти минут в неделю прибавки уже не видно. Позу обычно держат около 30 секунд на разогретых мышцах, плавно, без рывков и без боли. Заметнее всего прогресс у тех, кто начинает с малой гибкости.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Stretching: Focus on flexibility](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/stretching/art-20047931)
Научные источники:
- Ingram et al., Sports Med, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39614059/)
- Thomas et al., Int J Sports Med, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29506306/)

## Как повысить выносливость?

Обычно помогают регулярные спокойные тренировки в темпе, при котором получается говорить целыми фразами. Потом добавляют отрезки побыстрее, чередуя их с ходьбой или лёгким бегом. После тяжёлого дня ставят лёгкий или отдых, а силовые упражнения делают, чтобы мышцы развивались ровно. Так советуют в Mayo Clinic и Cleveland Clinic.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic Health System, США: [How can I become a better runner and avoid injury?](https://www.mayoclinichealthsystem.org/hometown-health/speaking-of-health/how-can-i-become-a-better-runner-and-avoid-injury)
- Cleveland Clinic, США: [How To Become a Faster Runner](https://health.clevelandclinic.org/how-to-become-a-faster-runner)

## Можно ли бегать зимой?

Бегать зимой можно, если одеться слоями. К телу обычно надевают не хлопок: он намокает и остаётся мокрым. Сверху идёт тёплый слой, на голову шапка, а лишнее снимают, как только стало жарко. Пить нужно и в холод. Mayo Clinic советует заниматься в помещении, когда ниже −18 °C или сильный ветер. При астме или болезнях сердца сначала спрашивают врача.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Exercise safety in cold weather](https://newsnetwork.mayoclinic.org/discussion/mayo-clinic-q-and-a-exercise-safety-in-cold-weather/)
- Mayo Clinic, США: [Exercising outdoors in winter](https://sportsmedicine.mayoclinic.org/news/exercising-outdoors-in-winter/)

## Вреден ли солярий? · вопрос о здоровье · нужна проверка специалистом

Безопасного загара не бывает, пишет FDA (США): ультрафиолет раньше времени старит кожу и повышает риск рака кожи, и в солярии тоже. Загореть заранее, чтобы потом не обгореть на море, не получится: загар от ожога почти не защищает. Витамин D так тоже не добирают, лампы светят в основном другими лучами. Если на коже появилось или меняется пятно, его показывают врачу.

Проверено: 24.12.2026.

Справочники для населения:
- FDA, США: [The Risks of Tanning](https://www.fda.gov/radiation-emitting-products/tanning/risks-tanning)
- ВОЗ: [Ультрафиолетовое излучение](https://www.who.int/ru/news-room/fact-sheets/detail/ultraviolet-radiation)
- NHS, Великобритания: [Sunscreen and sun safety](https://www.nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety/)
- American Academy of Dermatology, США: [10 surprising facts about indoor tanning](https://www.aad.org/public/diseases/skin-cancer/surprising-facts-indoor-tanning)

## Чем полезна овсянка?

В овсе много растворимой клетчатки, бета-глюкана. По двум обзорам исследований, от 3 г бета-глюкана в день «плохой» холестерин снижается примерно на 0,2 ммоль/л. Эта клетчатка набухает, пища становится гуще, и сытость обычно держится дольше. На вес, пишет Гарвард, овёс сам по себе влияет не всегда. Хлопья быстрого приготовления поднимают сахар в крови быстрее крупных, а в пакетиках со вкусом часто есть сахар.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Oats](https://nutritionsource.hsph.harvard.edu/food-features/oats/)
Научные источники:
- Whitehead et al., Am J Clin Nutr, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25411276/)
- Ho et al., Br J Nutr, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27724985/)

## Чем полезен банан и можно ли его при похудении?

В среднем банане около 110 ккал, 3 г клетчатки и 420–450 мг калия: так выходит и по данным Гарварда, и по таблицам USDA. Сахар в крови он поднимает умеренно: у спелого гликемический индекс 51, у чуть недозрелого 42, пишет Гарвард. Данных, что от бананов полнеют, нет, поэтому и при похудении от них обычно не отказываются. На вес влияет не один фрукт, а вся еда за день.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Bananas](https://nutritionsource.hsph.harvard.edu/food-features/bananas)
- USDA, США: [FoodData Central: Bananas, raw](https://fdc.nal.usda.gov/food-details/173944/nutrients) — подтверждает частично

## Чем полезны орехи?

В орехах есть ненасыщенные жиры, белок и клетчатка. В двух сводках больших наблюдений у тех, кто ел около 30 г орехов в день, болезни сердца и сосудов встречались реже примерно на пятую часть. Немецкое общество питания DGE советует небольшую горсть в день, около 25 г. В горсти примерно 160–200 ккал, поэтому её обычно отсыпают заранее, а не едят из пакета. При аллергии на орехи они не подходят.

Проверено: 26.12.2026.

Справочники для населения:
- Harvard Health, США: [How to eat nuts the healthy way](https://www.harvardhealth.org/healthy-aging-and-longevity/how-to-eat-nuts-the-healthy-way)
- DGE, Германия: [DGE-Empfehlungen: Gut essen und trinken](https://www.dge.de/gesunde-ernaehrung/gut-essen-und-trinken/dge-empfehlungen/)
- DGE, Германия: [Hülsenfrüchte und Nüsse](https://www.dge.de/gesunde-ernaehrung/gut-essen-und-trinken/dge-ernaehrungskreis/huelsenfruechte-und-nuesse/)
Научные источники:
- Aune et al., BMC Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27916000/)
- Arnesen et al., Food Nutr Res, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36816545/)

## Полезен ли тёмный шоколад?

Тёмный шоколад немного полезен. В какао есть флаванолы, они чуть расслабляют сосуды: в обзоре 35 исследований давление слегка снижалось у тех, у кого оно повышено, а у остальных не менялось. При этом шоколад калорийный: в 28 г тёмного 150–170 ккал. Гарвард советует плитки от 70 % какао и примерно 28 г в день, потому что в какао бывают следы кадмия и свинца.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Dark Chocolate](https://nutritionsource.hsph.harvard.edu/dark-chocolate/)
Научные источники:
- Ried et al., Cochrane Database Syst Rev, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28439881/)

## Вредна ли газированная вода?

Обычная газированная вода без сахара почти ничем не отличается от простой: NHS предлагает её тем, кому не нравится вкус воды. Зубной эмали она не вредит, пишет Американская стоматологическая ассоциация, а у воды с цитрусовыми вкусами кислотность выше. Об изжоге данные расходятся: один обзор связи не нашёл, другой отнёс газированное к тому, от чего она бывает чаще. Если с пузырьками неприятно, обычно берут воду без газа.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Water, drinks and hydration](https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/)
- American Dental Association (ADA), США: [The Truth About Sparkling Water and Your Teeth](https://www.mouthhealthy.org/nutrition/the-truth-about-sparkling-water-and-your-teeth)
Научные источники:
- Parry et al., J Oral Rehabil, 2001. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11556958/)
- Johnson et al., Aliment Pharmacol Ther, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20055784/)
- Heidarzadeh-Esfahani et al., Prev Nutr Food Sci, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35047433/)

## Можно ли пить воду из-под крана?

Воду из-под крана где-то пьют сразу, а где-то принято кипятить: это зависит от места. Главный риск в воде, пишет ВОЗ, это микробы, и надёжнее всего от них кипячение: американский CDC советует минуту бурного кипения, а в горах выше 2000 м три минуты. Мутную воду сначала пропускают через чистую ткань или фильтр. Топливо и химикаты кипячением не убрать, в таком случае берут бутилированную.

Проверено: 24.12.2026.

Справочники для населения:
- CDC, США: [About Water Emergencies](https://www.cdc.gov/water-emergency/about/)
- ВОЗ: [Drinking-water](https://www.who.int/news-room/fact-sheets/detail/drinking-water)

## Вредна ли острая еда?

Здоровому человеку острое обычно не вредит. Язвы от него не бывает, пишут врачи Чикагского университета. В больших наблюдениях те, кто ест острое часто, жили даже чуть дольше, хотя дело может быть и в остальном образе жизни. От острого может жечь во рту и расстраиваться живот, а при изжоге, раздражённом или больном кишечнике становится хуже. Тогда его обычно едят меньше.

Проверено: 24.12.2026.

Справочники для населения:
- University of Chicago Medicine, США: [Spicy foods: healthy or dangerous?](https://www.uchicagomedicine.org/forefront/health-and-wellness-articles/spicy-foods-healthy-or-dangerous)
- Cleveland Clinic, США: [Health Risks of Spicy Food](https://health.clevelandclinic.org/health-risks-of-spicy-food)
Научные источники:
- Lv et al., BMJ, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26242395/)
- Ofori-Asenso et al., Angiology, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33657876/)

## Можно ли пить кофе натощак?

Большинству людей кофе натощак не мешает. Он усиливает выработку желудочного сока, поэтому тем, у кого бывает изжога или язва, от него может стать хуже, хотя саму язву кофе, судя по исследованиям, не вызывает. Натощак кофеин действует быстрее, и кому-то становится тревожно, а сердце бьётся чаще. Тогда обычно помогает сначала поесть, а кофе выпить после.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Is It OK To Drink Coffee on an Empty Stomach?](https://health.clevelandclinic.org/coffee-on-empty-stomach)
Научные источники:
- Nehlig. Nutrients, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35057580/)

## Как питаться полезно и недорого?

Обычно помогают план на неделю и список покупок. Фасоль, чечевица, нут и горох стоят дешевле мяса и рыбы, а белка в них много. Недорогая основа: овсянка, бурый рис, яйца, капуста, морковь, бананы. Замороженные овощи и ягоды не хуже свежих, а в консервах смотрят, нет ли лишней соли и сахара. Удобно готовить сразу на два раза, а остаток замораживать.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard T.H. Chan School of Public Health, США: [Strategies for Eating Well on a Budget](https://nutritionsource.hsph.harvard.edu/strategies-nutrition-budget)
- British Dietetic Association (BDA), Великобритания: [Eat well, spend less](https://www.bda.uk.com/resource/food-facts-eat-well-spend-less.html)

## Что взять поесть в дорогу?

Без холодильника хорошо едут несолёные орехи, яблоки, бананы, сливы, виноград и вода. Сыр, йогурт, мясо и варёные яйца кладут в сумку-холодильник со льдом: без холода их не держат дольше 2 часов, а в жару выше 32 °C дольше 1 часа, пишет американское агентство FDA. Обычно выручает то, что собрано из дома заранее: в пути выбор меньше.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [The Best Travel Snacks for Eating on the Road](https://health.clevelandclinic.org/the-best-travel-snacks-for-eating-on-the-road)
- FDA, США: [Handling Food Safely While Eating Outdoors](https://www.fda.gov/food/buy-store-serve-safe-food/handling-food-safely-while-eating-outdoors)

## Насколько точны калории на упаковке?

Калории на упаковке — это средние значения, а не измерение именно этой пачки, и небольшое расхождение допускается. Например, если белка, жира или углеводов от 10 до 40 г на 100 г, британские диетологи BDA приводят допуск ±20 %. На деле ошибка обычно меньше: в проверке 24 снеков калорий оказалось в среднем на 4 % больше, чем на этикетке. Для дневника такой точности обычно хватает.

Проверено: 24.12.2026.

Справочники для населения:
- British Dietetic Association (BDA), Великобритания: [The Nutrition and Hydration Digest: Appendix 11, Tolerances](https://www.bda.uk.com/practice-and-education/resources-for-practice/the-nutrition-and-hydration-digest/appendices/appendix-11-tolerances.html)
Научные источники:
- Jumpertz et al., Obesity (Silver Spring), 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23505182/)

## Читмил и перерывы в диете: помогают или мешают худеть?

Читмил это один приём пищи без ограничений, а перерыв в диете это неделя-две обычной еды без дефицита. Для результата они не обязательны: в обзоре 12 исследований люди с перерывами худели так же, как и без них. В одном исследовании с перерывами по две недели веса ушло больше, но и длилось всё почти вдвое дольше. Поэтому обычно выбирают то, что легче выдержать.

Проверено: 24.12.2026.

Научные источники:
- Poon et al., Nutr Rev, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38193357/)
- Byrne et al., Int J Obes, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28925405/)

## Можно ли хлеб и картошку при похудении?

Хлеб и картошку при похудении можно. Грамм хлеба, картофеля, крупы или макарон даёт меньше половины калорий грамма жира, пишет NHS и отводит им чуть больше трети рациона. Лучше насыщают цельнозерновой хлеб и картофель с кожурой: в них больше клетчатки. По обзорам исследований, цельнозерновой хлеб веса не прибавляет, а с белым данные менее ясные. Калории обычно добавляет то, с чем их едят: масло, сливки, жирный соус.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Starchy foods and carbohydrates](https://www.nhs.uk/live-well/eat-well/food-types/starchy-foods-and-carbohydrates/)
Научные источники:
- Bautista-Castaño & Serra-Majem. Nutr Rev, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22458695/)
- Serra-Majem & Bautista-Castaño. Br J Nutr, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26148919/)

## Какой протеин лучше: сывороточный, казеин или соевый?

Для силы и мышц разница невелика: в обзоре исследований соевый протеин вместе с тренировками дал столько же, сколько сывороточный. Казеин отличается тем, что усваивается медленнее. Обычно важнее, сколько белка выходит за весь день, а порошок не обязателен, если его хватает из еды. При аллергии на молоко не подходят ни сывороточный, ни казеин.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [What Is Casein?](https://health.clevelandclinic.org/casein)
Научные источники:
- Messina et al., Int J Sport Nutr Exerc Metab, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29722584/)
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)

## Можно ли заменить еду протеиновым коктейлем?

Иногда заменить еду коктейлем можно. В обзоре исследований готовые заменители еды помогали худеть чуть лучше других диет, потому что так проще съесть меньше. Но в протеине почти один белок, и если часто пить его вместо еды, не хватает того, что есть в обычных продуктах, пишет Mayo Clinic. Со временем всё равно возвращаются к обычной еде.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [I'm trying to lose weight. Could protein shakes help?](https://mayoclinic.org/healthy-lifestyle/weight-loss/expert-answers/protein-shakes/faq-20058335)
Научные источники:
- Astbury et al., Obes Rev, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30675990/)

## Выпадают ли волосы от креатина?

Данных, что от креатина выпадают волосы, нет. В исследовании 2025 года мужчины три месяца принимали по 5 г креатина в день, и волосы у них остались такими же густыми, как у тех, кто пил пустышку. Не изменился и гормон, с которым связывают облысение. Слух пошёл от одной небольшой работы, где этот гормон у регбистов вырос, но о выпадении волос не сообщало ни одно исследование, пишут авторы обзора 2021 года.

Проверено: 24.12.2026.

Научные источники:
- Lak et al., J Int Soc Sports Nutr, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40265319/)
- Antonio et al., J Int Soc Sports Nutr, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33557850/)

## Полезно ли авокадо?

В авокадо много ненасыщенных жиров, клетчатки и калия. По обзорам исследований, вес от авокадо не растёт, а на холестерин он влияет слабо: один обзор увидел небольшое снижение у тех, у кого он повышен, другой разницы не нашёл. Калорий в нём немало, около 160 на 100 г (USDA).

Проверено: 24.12.2026.

Справочники для населения:
- USDA, США: [FoodData Central: Avocados, raw, all commercial varieties](https://fdc.nal.usda.gov/food-details/171705/nutrients) — подтверждает частично
Научные источники:
- James-Martin et al., J Acad Nutr Diet, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36565850/)
- Mahmassani et al., Am J Clin Nutr, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29635493/)

## Как измерить талию и какая она в норме?

Сантиметр обводят посередине между нижним краем рёбер и верхом тазовых костей, без нажима, на спокойном выдохе. Ориентир NHS простой: талия меньше половины роста, то есть при росте 170 см меньше 85 см. Он показывает, не скопился ли лишний жир на животе. Детям до 5 лет и беременным этот ориентир не подходит.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Calculate your waist to height ratio](https://www.nhs.uk/health-assessment-tools/calculate-your-waist-to-height-ratio)
- British Heart Foundation (BHF), Великобритания: [Measuring your waist](https://www.bhf.org.uk/informationsupport/heart-matters-magazine/medical/measuring-your-waist)

## Что такое целлюлит и можно ли его убрать?

Целлюлит — это неровности кожи над жировой прослойкой, обычное строение тела: они есть у 80–90 % женщин. На здоровье целлюлит не влияет и не болит. Полностью убрать его нельзя, но упражнения могут сделать его менее заметным. У кремов, массажа и аппаратных процедур убедительных доказательств мало: так показал обзор 67 исследований.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Cellulite](https://my.clevelandclinic.org/health/diseases/17694-cellulite)
Научные источники:
- Luebberding et al., Am J Clin Dermatol, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25940753/)

## Помогают ли похудеть миостимулятор, виброплатформа и обруч?

Миостимулятор может ненадолго укрепить мышцу, но для похудения и уменьшения талии американское FDA не одобрило ни одного такого прибора; бывают и раздражения кожи, и ожоги. Виброплатформа сама по себе вес не снижает, показал обзор исследований 2025 года. Тяжёлый обруч в небольшом исследовании талию немного уменьшил: люди крутили его каждый день по 10–15 минут, а это уже обычная нагрузка.

Проверено: 24.12.2026.

Справочники для населения:
- FDA, США: [Electronic Muscle Stimulators](https://www.fda.gov/medical-devices/consumer-products/electronic-muscle-stimulators)
Научные источники:
- Gou et al., Int J Obes, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40847071/)
- Lahelma et al., Obes Facts, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31216547/)

## Подтянется ли кожа после похудения? · вопрос о здоровье · нужна проверка специалистом

Кожа обычно подтягивается, но не до конца. Чем больше веса ушло и чем дольше он держался, тем слабее она сокращается; влияют и возраст, гены, солнце, курение. Силовые упражнения укрепляют мышцы под ней, и тело выглядит плотнее, но лишнюю кожу не убирают, кремы тоже. Когда её много и она мешает, остаётся операция. О ней говорят с врачом, обычно когда вес уже полгода держится на месте.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Excess Skin Following Weight Loss](https://health.clevelandclinic.org/excess-skin-following-weight-loss)
- University of Rochester Medical Center (URMC), США: [Loose Skin After Weight Loss](https://www.urmc.rochester.edu/news/publications/health-matters/loose-skin-after-weight-loss)

## Можно ли похудеть только в одном месте: ноги, бока, лицо?

Похудеть в одном месте почти не получается: жир уходит со всего тела, а откуда раньше, во многом решает наследственность. Упражнения для боков, бёдер или шеи укрепляют мышцы под жиром. Исследования спорят, уходит ли при этом чуть больше жира рядом с работающей мышцей: в одних небольшую разницу увидели, в других нет. Поэтому обычно помогает то же, что и для веса в целом: немного меньше калорий и больше движения.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How To Get Rid of a Double Chin](https://health.clevelandclinic.org/how-to-get-rid-of-a-double-chin)
Научные источники:
- Vispute et al., J Strength Cond Res, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21804427/)
- Kostek et al., Med Sci Sports Exerc, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17596787/)
- Brobakken et al., Physiol Rep, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38010201/)

## Почему мужчины худеют быстрее женщин?

Мужчины в начале диеты обычно и правда худеют быстрее: в исследовании, где больше двух тысяч человек восемь недель сидели на одной и той же диете, мужчины потеряли чуть больше. Главная причина в мышцах: у мужчин их в среднем больше, а чем больше мышц, тем больше энергии уходит и в покое. Потом разница сглаживается, пишет Cleveland Clinic.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Why It Really Is Harder for Women To Lose Weight (and What To Do)](https://health.clevelandclinic.org/why-it-really-is-harder-for-women-to-lose-weight-and-what-to-do)
Научные источники:
- Christensen et al., Diabetes Obes Metab, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30088336/)

## Какой процент жира в норме?

Общепринятой нормы нет, пишет Гарвард, как нет и идеального веса. Есть только предложения учёных: в работе 2025 года лишний вес у мужчин отсчитывают от 25 % жира, у женщин от 36 %. Домашние весы измеряют жир неточно, поэтому обычно смотрят на несколько показателей сразу, например вес, талию и процент жира, и на то, как они меняются со временем.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [What is considered a healthy body fat percentage as you age?](https://www.health.harvard.edu/healthy-aging-and-longevity/what-is-considered-a-healthy-body-fat-percentage-as-you-age)
Научные источники:
- Potter et al., J Clin Endocrinol Metab, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38747476/)
- Gallagher et al., Am J Clin Nutr, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10966886/)

## Как выходить из голодания? · вопрос о здоровье · нужна проверка специалистом

Чем дольше длилось голодание, тем осторожнее возвращаются к еде. Долгое голодание, пишет Cleveland Clinic, лучше вести и заканчивать под наблюдением врача. Если еды почти не было больше 5 дней, британский институт NICE советует врачам в первые два дня ориентироваться максимум на половину расчётной потребности, следить за состоянием и анализами. При высоком риске питание подбирают отдельно. От резкого возврата может нарушиться солевой баланс. Если после еды появились сильная слабость, перебои в сердце или трудно дышать, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NICE, Великобритания: [Nutrition support for adults (CG32): Recommendations](https://www.nice.org.uk/guidance/cg32/chapter/recommendations)
- Cleveland Clinic, США: [Refeeding Syndrome](https://my.clevelandclinic.org/health/diseases/23228-refeeding-syndrome)

## Почему с возрастом набирается вес?

Обмен веществ с 20 до 60 лет почти не меняется, зато после 30 лет понемногу уходят мышцы, примерно 3–8 % за десять лет, а двигаются люди обычно меньше. Аппетит при этом прежний, пишет NIH, и лишнее откладывается, чаще на животе. Обычно помогают силовые упражнения хотя бы два раза в неделю и короткие порции движения в течение дня.

Проверено: 24.12.2026.

Справочники для населения:
- NIH News in Health, США: [Weighing in on Middle-Age Spread](https://newsinhealth.nih.gov/node/5741)
- Harvard Health, США: [Preserve your muscle mass](https://www.health.harvard.edu/healthy-aging-and-longevity/preserve-your-muscle-mass)
Научные источники:
- Pontzer et al., Science, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34385400/)
- Volpi et al., Curr Opin Clin Nutr Metab Care, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15192443/)

## Безопасно ли отбеливать зубы? · вопрос о здоровье · нужна проверка специалистом

Отбеливание обычно безопасно, если им занимается зубной врач: он проверяет зубы и дёсны, даёт набор для дома или отбеливает в кабинете. Эффект держится около трёх лет, пишет NHS. Наборы из аптеки или интернета работают слабее, а зубам и дёснам могут навредить. Зубы после отбеливания бывают чувствительными, чаще это быстро проходит. Коронки и импланты цвета не меняют. До 18 лет и при беременности зубы не отбеливают.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Teeth whitening](https://www.nhs.uk/tests-and-treatments/teeth-whitening/)
Научные источники:
- Eachempati et al., Cochrane Database Syst Rev, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30562408/)

## Можно ли простудиться, если выйти с мокрой головой?

От самих мокрых волос простуды не бывает: её вызывают вирусы, а передаются они от людей. Но и примета взялась не на пустом месте. В британском исследовании люди 20 минут держали ноги в холодной воде, и простуда у них потом начиналась чаще, чем у остальных; почему, до конца не ясно. К тому же с мокрой головой просто холодно, поэтому волосы обычно сушат или надевают шапку.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Can Wet Hair Make You Sick?](https://health.clevelandclinic.org/can-wet-hair-make-you-sick)
- Mayo Clinic, США: [Can wet hair make you sick?](https://newsnetwork.mayoclinic.org/discussion/can-wet-hair-make-you-sick/)
Научные источники:
- Johnson & Eccles. Fam Pract, 2005. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/16286463/)

## Почему краснеет лицо от алкоголя?

Лицо от алкоголя чаще всего краснеет из-за наследственности: фермент, который разбирает алкоголь, работает слабо, в теле копится ацетальдегид и расширяет сосуды. Такому организму алкоголь вреднее, чем остальным, а таблетки от аллергии убирают только красноту. Поэтому американский институт NIAAA советует пить меньше или не пить совсем. Краснеть лицо может и при розацеа, с ней помогает дерматолог.

Проверено: 24.12.2026.

Справочники для населения:
- NIAAA, США: [Alcohol Flush Reaction: Does Drinking Alcohol Make Your Face Red?](https://niaaa.nih.gov/publications/alcohol-flush-reaction-does-drinking-alcohol-make-your-face-red)
- Cleveland Clinic, США: [Facial Flushing: Should You Worry if Your Face Turns Red When You Drink?](https://health.clevelandclinic.org/facial-flushing-should-you-worry-if-your-face-turns-red-when-you-drink)
Научные источники:
- Brooks et al., PLoS Med, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19320537/)

## Почему по утрам болит голова? · вопрос о здоровье · нужна проверка специалистом

Утренняя головная боль чаще связана со сном и стрессом: недосып, пересып, скрип зубами, храп с остановками дыхания, алкоголь накануне. Обычно помогают ровный режим, вода, завтрак вовремя и меньше алкоголя вечером. К врачу идут, если голова болит по утрам часто или всё сильнее, а также если есть громкий храп и днём клонит в сон. При внезапной очень сильной боли, путаной речи, слабости, очень высокой температуре или тугой шее звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Headaches](https://www.nhs.uk/conditions/headaches/)
- NHS, Великобритания: [Sleep apnoea](https://www.nhs.uk/conditions/sleep-apnoea/)
- NHS, Великобритания: [Teeth grinding (bruxism)](https://www.nhs.uk/conditions/teeth-grinding/)
Научные источники:
- Ohayon. Arch Intern Med, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/14718329/)

## Помогают ли беруши и маска для сна?

Беруши и маска часто помогают, если мешают свет или шум. В двух небольших исследованиях молодые люди после ночей в маске были бодрее и лучше запоминали новое. По обзору больничных исследований, лучше всего сон улучшали маска и беруши вместе, а одни беруши заметной разницы не дали.

Проверено: 24.12.2026.

Научные источники:
- Greco et al., Sleep, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36521010/)
- Fang et al., J Adv Nurs, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34096647/)

## Помогает ли спать утяжелённое одеяло?

С утяжелённым одеялом кому-то спокойнее, но доказательств пока мало. Обзоры расходятся: в одном людям с психическими расстройствами спалось с ним лучше, в другом данных о пользе при бессоннице не хватило. Обычно берут одеяло примерно в десятую часть веса тела, пишет Sleep Foundation. Малышам его не дают: ребёнок может не выбраться. При апноэ сна такое одеяло тоже не подходит.

Проверено: 24.12.2026.

Справочники для населения:
- Sleep Foundation, США: [Weighted Blanket Benefits](https://www.sleepfoundation.org/bedding-information/weighted-blanket-benefits)
Научные источники:
- Wong et al., J Psychiatr Res, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39341068/)
- Eron et al., Am J Occup Ther, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32204779/)

## Помогает ли музыка заснуть?

Музыка многим помогает заснуть. В обзоре 13 исследований люди с бессонницей каждый день слушали музыку по 25–60 минут и потом оценивали свой сон лучше. Обычно выбирают спокойную, 60–80 ударов в минуту, пишет Sleep Foundation. Вместо наушников удобнее небольшая колонка у кровати: в наушниках громкий звук вредит ушам.

Проверено: 24.12.2026.

Справочники для населения:
- Sleep Foundation, США: [Music and Sleep](https://www.sleepfoundation.org/noise-and-sleep/music)
Научные источники:
- Jespersen et al., Cochrane Database Syst Rev, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36000763/)

## Почему плохо спится на новом месте?

Плохо спать на новом месте — обычное дело: в первую ночь одно полушарие мозга спит чутче и следит за незнакомыми звуками, показали исследования. На вторую ночь сон обычно ровнее. Помогают тихая прохладная комната, маска и беруши, своя подушка и привычный вечер.

Проверено: 24.12.2026.

Справочники для населения:
- Sleep Foundation, США: [How to Sleep Well in a Hotel](https://www.sleepfoundation.org/travel-and-sleep/sleeping-well-in-hotel)
Научные источники:
- Tamaki et al., Curr Biol, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27112296/)

## Нужно ли с возрастом меньше спать?

Потребность во сне с возрастом почти не меняется: американский институт NIA называет пожилым те же 7–9 часов, что и всем взрослым. Меняется сам сон: он короче и чутче, люди чаще просыпаются. По сводке 65 исследований, большая часть этих перемен приходится на годы до 60, потом сон почти не меняется. Если днём всё время клонит в сон или выспаться не получается, об этом обычно говорят с врачом.

Проверено: 24.12.2026.

Справочники для населения:
- National Institute on Aging (NIH), США: [Sleep and Older Adults](https://www.nia.nih.gov/health/sleep/sleep-and-older-adults)
Научные источники:
- Ohayon et al., Sleep, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15586779/)
- Hirshkowitz M et al. National Sleep Foundation's sleep time duration recommendations: methodology and results summary. Sleep Health, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29073412/)

## Видно ли недосып на лице?

Недосып на лице видно. В двух шведских исследованиях незнакомые люди смотрели на фотографии: после бессонной ночи те же лица казались им более усталыми и менее здоровыми. Чаще отмечали красные и припухшие глаза, тёмные круги, бледную кожу. Когда те же люди высыпались, на снимках они выглядели свежее.

Проверено: 24.12.2026.

Научные источники:
- Axelsson et al., BMJ, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21156746/)
- Sundelin et al., Sleep, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23997369/)

## Нормально ли просыпаться среди ночи?

Среди ночи просыпаются многие: в больших опросах примерно каждый третий просыпался не меньше трёх ночей в неделю. Если сон быстро возвращается и днём хватает сил, это обычно не мешает. Чаще будят шум, жара или холод в комнате, алкоголь, кофе, стресс и тревога. Если уснуть снова подолгу не получается или днём остаётся разбитость, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- Ohayon et al., J Psychosom Res, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21109044/)
- Ohayon. Sleep Med, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20075004/)

## Какой будильник лучше: мелодия, свет или резкий звук?

Какой будильник лучше, единого ответа нет. В опросе 2020 года люди, которых будила мелодия, реже чувствовали себя разбитыми. Лампа, которая светлеет за полчаса до подъёма, в небольшом исследовании бодрила молодых, а у людей постарше разницы не дала. Обычно вставать легче, когда сна хватает, а режим ровный: его и советует NHS.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/)
Научные источники:
- McFarlane et al., PLoS One, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31990906/)
- Thompson et al., Eur J Appl Physiol, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24509892/)
- Gabel et al., Sleep, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32307533/)

## Вреден ли бег для коленей?

Здоровым коленям бег обычно не вредит. По обзорам исследований, у любителей бега артроз коленей встречается не чаще, чем у тех, кто не бегает, а в одном обзоре даже реже. Чаще он был у профессионалов. Обычно помогает прибавлять понемногу и оставлять дни отдыха. Если колено уже болит, с этим идут к врачу или физиотерапевту.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [Does running cause arthritis?](https://www.health.harvard.edu/blog/does-running-cause-arthritis-202304262930)
Научные источники:
- Alentorn-Geli et al., J Orthop Sports Phys Ther, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28504066/)
- Burfield et al., Phys Ther Sport, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36809693/)

## Болит голень после бега: что это и что помогает? · вопрос о здоровье · нужна проверка специалистом

Голень после бега чаще всего болит от перегрузки: так бывает, когда нагрузку прибавили резко, начали после долгого перерыва или бегают по твёрдому. Обычно проходит за несколько недель, если на время заменить бег плаванием или йогой. Помогает холод через полотенце до 20 минут несколько раз в день и обувь, в которой стопе удобно. К бегу возвращаются понемногу. К врачу идут, если боль усиливается или не проходит, а если она сильная или голень ударили, то срочно.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Shin splints](https://www.nhs.uk/conditions/shin-splints/)
- American Academy of Orthopaedic Surgeons (OrthoInfo), США: [Shin Splints](https://www.orthoinfo.org/bodypart/kneelower-leg/shin-splints)

## Как выбрать кроссовки для бега?

Главный признак подходящих кроссовок простой: в них удобно сразу, а перед самым длинным пальцем остаётся место шириной с большой палец руки. Мерить их обычно советуют ближе к вечеру и в беговых носках. Подбор под тип стопы от травм не спасает: обзор Кокрейн таких доказательств не нашёл. Менять кроссовки Cleveland Clinic советует примерно через 500–800 км.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How To Pick the Running Shoe That Is Best for You](https://health.clevelandclinic.org/how-to-pick-the-running-shoe-that-is-best-for-you)
Научные источники:
- Relph et al., Cochrane Database Syst Rev, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35993829/)

## Как подготовиться к забегу на 10 км?

Обычно сначала доходят до 5 км: программа NHS для новичков рассчитана на 9 недель, по три пробежки в неделю с днями отдыха между ними. Дальше планы на 10 км занимают ещё 8–12 недель: 2–4 пробежки в неделю, расстояние растёт понемногу, а темп такой, чтобы можно было разговаривать. Часть пути можно идти шагом.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Get running with Couch to 5K](https://www.nhs.uk/live-well/exercise/running-and-aerobic-exercises/get-running-with-couch-to-5k/)
- Nuffield Health, Великобритания: [8-week 10km training plan](https://www.nuffieldhealth.com/article/8-week-10km-training-plan)
- Mind, Великобритания: [Running: 10km Beginner Training Plan](https://mind.org.uk/media/dpzddyq2/running-10km-beginner.pdf)

## Как восстановиться после забега или марафона?

Первые дни обычно отдыхают: сон, вода, еда с углеводами и белком. Потом помогает лёгкое движение: велосипед, плавание, прогулка. В исследовании спокойный бег через 48 часов после марафона восстановлению не мешал. К прежней нагрузке возвращаются постепенно, даже если кажется, что силы уже вернулись.

Проверено: 24.12.2026.

Справочники для населения:
- Hospital for Special Surgery (HSS), США: [Marathon Recovery](https://www.hss.edu/health-library/move-better/marathon-recovery)
Научные источники:
- Martínez-Navarro et al., Eur J Sport Sci, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33251988/)

## Можно ли тренироваться два раза в день?

Тренироваться два раза в день можно, но выгода обычно небольшая. В исследовании с тренированными мужчинами две силовые тренировки в день вместо одной сильнее прибавили силу ног, а мышцы и сила верха тела выросли одинаково. По обзору исследований, для роста мышц важнее, сколько подходов выходит за неделю. Поэтому на две тренировки обычно делят, когда так удобнее по времени.

Проверено: 24.12.2026.

Научные источники:
- Corrêa et al., J Sports Med Phys Fitness, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33634677/)
- Schoenfeld et al., J Sports Sci, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30558493/)

## Сколько должна длиться тренировка?

Нормы для одной тренировки нет, считают за неделю: ВОЗ советует 150–300 минут умеренной нагрузки и силовые хотя бы два раза. Силовому занятию, пишет Mayo Clinic, для пользы хватает 20–30 минут, и на каждое упражнение достаточно одного подхода. Дольше занимаются, когда хотят больше силы или мышц.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Strength training: Get stronger, leaner, healthier](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046670)
- NHS, Великобритания: [How to improve your strength and flexibility](https://www.nhs.uk/live-well/exercise/how-to-improve-strength-flexibility/)
Научные источники:
- World Health Organization. WHO guidelines on physical activity and sedentary behaviour. 2020. [Ссылка](https://www.who.int/publications/i/item/9789240015128)
- Iversen et al., Sports Med, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34125411/)

## С какого веса начинать в зале?

Вес обычно берут такой, с которым последние повторы даются трудно, а техника держится. Mayo Clinic называет 12–15 повторов, NHS 8–12. Для здоровья хватает одного-двух подходов на упражнение два раза в неделю. Когда повторы идут легко, вес понемногу прибавляют.

Проверено: 24.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Strength training: Get stronger, leaner, healthier](https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/strength-training/art-20046670)
- NHS, Великобритания: [How to improve your strength and flexibility](https://www.nhs.uk/live-well/exercise/how-to-improve-strength-flexibility/)
Научные источники:
- American College of Sports Medicine, Med Sci Sports Exerc, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19204579/)

## Как правильно приседать?

Обычно ноги ставят на ширину плеч или чуть шире, носки немного в стороны. Спина ровная, таз идёт назад и вниз, колени смотрят туда же, куда носки, вес на пятках. Опускаются, пока бёдра не станут параллельны полу, или насколько удобно. Начинают без веса, а подход заканчивают, когда техника портится.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Proper Squat Form](https://health.clevelandclinic.org/proper-squat-form)
- Mayo Clinic, США: [Video: Squat exercise](https://www.mayoclinic.org/healthy-lifestyle/fitness/multimedia/squat/vid-20084663)

## Опасна ли становая тяга для спины?

При освоенной технике становая тяга для спины обычно не опасна, а в обзоре исследований упражнения на спину и ягодицы уменьшали давнюю боль в пояснице даже лучше обычных занятий. Начинают с лёгкого веса или совсем без него, рёбра держат над тазом, поясницу не прогибают и прибавляют понемногу. Если стало больно, останавливаются. К врачу идут, если боль не проходит за три дня. Не ждут, если она резкая или жгучая, мешает ходить, будит ночью, отдаёт в ногу или нога немеет или слабеет.

Проверено: 26.12.2026.

Справочники для населения:
- Hospital for Special Surgery (HSS), США: [Lower Back Pain After Deadlift](https://www.hss.edu/health-library/move-better/lower-back-pain-after-deadlift)
Научные источники:
- Tataryn et al., Sports Med Open, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33683497/)

## Какое кардио выбрать: бег, велосипед, плавание или скакалка?

Лучшее кардио обычно то, которое нравится и получается делать регулярно. В обзоре 2024 года бег, велосипед и плавание дали похожую пользу: люди, которые ими занимались, в среднем жили дольше. Скакалка тоже улучшает физическую форму, показал другой обзор. Начинают с того, что доступно рядом.

Проверено: 24.12.2026.

Научные источники:
- Oja et al., Sports Med Open, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38658416/)
- Singh et al., J Sports Sci, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36121177/)

## Чем полезна йога?

Йога помогает с равновесием, сном и настроением, а давнюю боль в пояснице немного облегчает, пишет американский центр NCCIH. По обзору Кокрейн, для спины йога работает примерно как другие упражнения. Здоровым людям она обычно безопасна, чаще всего бывают растяжения. Новичкам советуют начинать без стоек на голове и плечах и без позы лотоса.

Проверено: 24.12.2026.

Справочники для населения:
- NCCIH (NIH), США: [Yoga: Effectiveness and Safety](https://www.nccih.nih.gov/health/yoga-effectiveness-and-safety)
Научные источники:
- Wieland et al., Cochrane Database Syst Rev, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36398843/)

## Можно ли тренироваться после прививки? · вопрос о здоровье · нужна проверка специалистом

После прививки тренироваться обычно можно. Реакция на неё чаще слабая и проходит за день-два; если поднялась температура или одолела слабость, в этот день отдыхают или просто гуляют. В небольших исследованиях спокойная нагрузка сразу после прививки побочных реакций не добавила. Если плохо дольше пары дней, обращаются к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Can You Exercise Before or After You’re Vaccinated for COVID-19?](https://health.clevelandclinic.org/can-you-exercise-before-or-after-youre-vaccinated-for-covid-19)
Научные источники:
- Hallam et al., Brain Behav Immun, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35131444/)

## Можно ли тренироваться после сдачи крови?

В день сдачи обычно отдыхают: британская служба крови советует сутки обходиться без тяжёлых тренировок. В первые день-два выносливость бывает чуть ниже обычной, это видно и в обзоре исследований. Перед важным стартом кровь сдают заранее, хотя бы за два месяца.

Проверено: 24.12.2026.

Справочники для населения:
- NHS Blood and Transplant, Великобритания: [Ask the experts](https://www.blood.co.uk/news-and-campaigns/the-donor/latest-stories/ask-the-experts-autumn-2022/)
Научные источники:
- Van Remoortel et al., Transfusion, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27807869/)

## Усиливает ли тренировка аппетит?

Сразу после тренировки аппетит чаще меньше: гормон голода грелин ненадолго снижается. В обзоре исследований люди в первые часы после тренировки в среднем не доедали то, что потратили. Но все разные: кому-то позже хочется есть сильнее. Тогда обычно помогает решить заранее, чем поужинать.

Проверено: 24.12.2026.

Научные источники:
- Schubert et al., Sports Med, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24174308/)
- Schubert et al., Appetite, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23274127/)

## Почему одна рука сильнее другой?

Ведущая рука обычно сильнее другой, в среднем примерно на 10 %: так выходит и в старых, и в новых исследованиях. Если разницу хочется уменьшить, помогают упражнения на каждую сторону отдельно: начинают со слабой или дают ей чуть больше подходов. Другое дело, если рука внезапно ослабла, лицо перекосилось или путается речь. Хватает одного из этих признаков, чтобы звонить 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Symptoms of a stroke](https://www.nhs.uk/conditions/stroke/symptoms/)
Научные источники:
- Foley et al., Sci Rep, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39920213/)
- Petersen et al., Am J Occup Ther, 1989. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/2750859/)
- Martos-Arregui et al., Sports Med Open, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42870065/)

## Теряются ли мышцы с возрастом и можно ли их вернуть?

После 30 лет мышц обычно понемногу становится меньше, примерно на 3–8 % за десять лет, а после 60 быстрее. Силовые упражнения это замедляют, а прибавить мышцы можно в любом возрасте: лучше всего, пишет Гарвард, помогает нагрузка, которая растёт понемногу. NHS советует силовые упражнения хотя бы два раза в неделю.

Проверено: 24.12.2026.

Справочники для населения:
- Harvard Health, США: [Preserve your muscle mass](https://www.health.harvard.edu/healthy-aging-and-longevity/preserve-your-muscle-mass)
- NHS, Великобритания: [How to improve your strength and flexibility](https://www.nhs.uk/live-well/exercise/how-to-improve-strength-flexibility/)
- Scientific American, США: [How to Keep Muscles Strong as You Age](https://www.scientificamerican.com/article/how-to-keep-muscles-strong-as-you-age/)
Научные источники:
- Volpi et al., Curr Opin Clin Nutr Metab Care, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15192443/)

## Можно ли бегать с большим весом?

Бегать с большим весом можно, но обычно начинают осторожнее. В датском исследовании новичкам с ИМТ выше 30 советовали в первую неделю пробежать меньше 3 км: так травм было меньше. Дальше чередуют короткие отрезки бега с ходьбой и оставляют дни отдыха, как в программе NHS для новичков. Если есть болезни или беспокоит здоровье, перед началом говорят с врачом.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Get running with Couch to 5K](https://www.nhs.uk/live-well/exercise/running-and-aerobic-exercises/get-running-with-couch-to-5k/)
Научные источники:
- Nielsen et al., Int J Sports Phys Ther, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24944852/)
- Bertelsen et al., J Orthop Sports Phys Ther, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29932876/)

## Дыхание 4-7-8 и другие способы: как дышать, чтобы успокоиться?

Обычно помогает, когда выдох длиннее вдоха. Способ 4-7-8: вдох на 4 счёта, пауза на 7, выдох на 8, и так несколько раз. В небольшом исследовании после него становилось чуть ниже давление. В другом люди месяц по 5 минут в день дышали с долгим выдохом, и настроение у них улучшилось сильнее, чем у тех, кто медитировал.

Проверено: 24.12.2026.

Научные источники:
- Balban et al., Cell Rep Med, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36630953/)
- Vierra et al., Physiol Rep, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35822447/)

## Как справиться со стрессом на работе?

Обычно сначала помогает понять, что именно напрягает: неделю-две записывать, когда и из-за чего стало тяжело. Потом отделяют то, что можно изменить, от того, что нельзя. Часто выручают разговор с руководителем о сроках и объёме, короткие перерывы, рабочие сообщения, выключенные на вечер, и отпуск, который не откладывают. Если тяжело долго, с этим идут к врачу или психологу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Work-related stress](https://www.nhs.uk/every-mind-matters/lifes-challenges/work-related-stress/)
- American Psychological Association (APA), США: [Coping with stress at work](https://www.apa.org/topics/healthy-workplaces/work-stress?partner=nlm)

## Почему общение утомляет, это нормально?

Уставать от общения — обычное дело. В финском исследовании живое общение сначала поднимало настроение, а часа через три приходила усталость, и тем заметнее, чем больше людей было вокруг. У тех, кто по характеру скорее интроверт, она сильнее, показало другое исследование. Обычно помогает оставлять после встреч немного тихого времени для себя.

Проверено: 24.12.2026.

Научные источники:
- Leikas & Ilmarinen. J Pers, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27281444/)
- Jacques-Hamilton et al., J Exp Psychol Gen, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30489119/)

## Как поддержать друга или близкого, которому плохо? · вопрос о здоровье · нужна проверка специалистом

Обычно помогает просто быть рядом: сказать, что он важен, и слушать, не осуждая и не торопясь с советами. Разговориться легче, когда спрашивают «как» и «что», и за общим делом: прогулкой, готовкой, покупками. Обратиться к врачу или психологу предлагают мягко, но не заставляют. Но если человек говорит, что не хочет жить, или может навредить себе, его не оставляют одного и звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [How to help someone with depression](https://www.nhs.uk/mental-health/advice-for-life-situations-and-events/how-to-help-someone-with-depression/)
- NHS, Великобритания: [Helping others with mental health problems](https://www.nhs.uk/every-mind-matters/supporting-others/helping-others/)

## Как поставить цель, чтобы до неё дойти?

Обычно лучше работает цель ясная и с числом: не «больше двигаться», а «гулять по полчаса четыре раза в неделю». В обзоре 141 работы цели помогали менять привычки, хотя и ненамного; сильнее помогали те, о которых знали другие и к которым шли вместе. Большую цель проще разделить на шаги и время от времени смотреть, как идёт.

Проверено: 24.12.2026.

Справочники для населения:
- CDC, США: [Steps for Losing Weight](https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html)
Научные источники:
- Epton et al., J Consult Clin Psychol, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29189034/)
- Locke & Latham. Am Psychol, 2002. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/12237980/)

## Помогает ли метод помидора?

Метод помидора — это 25 минут дела и 5 минут отдыха по таймеру. В одном исследовании студенты с похожими отрезками, 24 и 6 или 12 и 3 минуты, делали столько же за меньшее время и в лучшем настроении. В другом при 25 и 5 минутах они уставали быстрее, а успевали столько же, сколько со свободными перерывами. Помогают, похоже, сами паузы: по обзору исследований, после коротких перерывов сил больше, а усталости меньше. Длину отрезков обычно подбирают под себя.

Проверено: 26.12.2026.

Научные источники:
- Biwer et al., Br J Educ Psychol, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36859717/)
- Smits et al., Behav Sci, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40723645/)
- Albulescu P, et al., PLOS ONE, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36044424/)

## Как начать медитировать?

Обычно начинают с нескольких минут в день, в одно и то же время: сидят удобно, следят за дыханием, а когда мысли убегают, возвращают внимание назад. В одном исследовании новички занимались по 13 минут в день: через восемь недель настроение и внимание стали лучше, а через четыре ещё нет. Подходит это не всем, пишет NHS: кому-то проще то же самое делать на прогулке или на йоге.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Mindfulness](https://www.nhs.uk/mental-health/self-help/tips-and-support/mindfulness/)
Научные источники:
- Basso et al., Behav Brain Res, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30153464/)

## Полезно ли работать стоя?

Стол с подъёмом помогает меньше сидеть: по обзору исследований, больше чем на час за рабочий день. Но само стояние сердце не защищает: у 83 тысяч британцев такой связи не нашли, а у тех, кто стоял больше двух часов в день, чаще бывали проблемы с сосудами ног и давлением. Поэтому обычно чередуют: посидеть, постоять, пройтись.

Проверено: 24.12.2026.

Научные источники:
- Shrestha et al., Cochrane Database Syst Rev, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30556590/)
- Ahmadi et al., Int J Epidemiol, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39412356/)

## Человека вытащили из воды: что делать? · вопрос о здоровье · нужна проверка специалистом

Звонят 112. Без подготовки в воду не идут, бросают круг или верёвку: спасатель и сам может утонуть. Если человека вытащили и он не отвечает и не дышит нормально, запрокидывают ему голову и делают пять вдохов рот в рот. Потом 30 нажатий на середину груди, по два в секунду, и два вдоха, и так, пока он не начнёт нормально дышать или врачи не сменят. Если рядом никого, звонят по громкой связи, чтобы не прерываться. Если дышит, согревают и показывают врачу, даже когда кажется, что всё прошло.

Проверено: 26.12.2026.

Справочники для населения:
- St John Ambulance, Великобритания: [Drowning First Aid](https://www.sja.org.uk/first-aid-advice/drowning/)
- Resuscitation Council UK, Великобритания: [First Aid Guidelines](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/first-aid-guidelines)
- Британский Красный Крест, Великобритания: [Drowning](https://www.redcross.org.uk/first-aid/learn-first-aid/drowning)

## Как вытащить занозу? · вопрос о здоровье · нужна проверка специалистом

Кожу моют и вытирают, пинцет протирают спиртом и тянут занозу в ту сторону, откуда она вошла. Не выдавливают: она может сломаться. Потом место моют с мылом и смазывают вазелином. Если за 10–15 минут не вышла, дальше не ковыряют. К врачу идут, если заноза большая, глубокая, под ногтем или у глаза, если место покраснело и опухло или давно не было прививки от столбняка.

Проверено: 24.12.2026.

Справочники для населения:
- American Academy of Dermatology, США: [How to remove a splinter](https://www.aad.org/public/everyday-care/injured-skin/burns/remove-splinters)
- Cleveland Clinic, США: [How To Remove a Splinter and When To Call the Doctor](https://health.clevelandclinic.org/how-to-remove-a-splinter-and-when-to-call-the-doctor)

## Ожог крапивой: что делать? · вопрос о здоровье · нужна проверка специалистом

Ожог крапивой обычно проходит сам за несколько часов, у очень чувствительных людей держится до полутора суток. Место моют водой с мылом, не чешут и прикладывают прохладную влажную ткань. От зуда может помочь противоаллергическое средство, его подскажет фармацевт. Австралийская служба Healthdirect советует показаться врачу, если боль не слабеет через 2 часа. Если отекает лицо, язык или горло или трудно дышать, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- Healthdirect, Австралия: [Stinging plants](https://www.healthdirect.gov.au/amp/article/stinging-plants)
- Министерство здравоохранения Новой Зеландии, Новая Зеландия: [Stinging nettles](https://www.health.govt.nz/your-health/conditions-and-treatments/accidents-and-injuries/bites-and-stings/stinging-nettles)
- Healthdirect Australia, Австралия: [Stinging plants](https://www.healthdirect.gov.au/accidents-and-injuries/bites-and-stings/stinging-plants)

## Колет или болит сердце: что это и когда к врачу? · вопрос о здоровье · нужна проверка специалистом

Боль в груди чаще всего не от сердца, пишет NHS: её дают изжога, напряжённые мышцы груди или волнение. Но показаться врачу всё равно советуют, даже если она приходит и уходит. Если в груди давит или сжимает и не отпускает, если боль отдаёт в руку, шею, челюсть или спину, не хватает воздуха, тошнит или бросает в пот, звонят 112.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Chest pain](https://www.nhs.uk/symptoms/chest-pain/)
- Cleveland Clinic, США: [Chest Pain](https://my.clevelandclinic.org/health/symptoms/21209-chest-pain)

## Болит плечо, локоть или запястье: что помогает? · вопрос о здоровье · нужна проверка специалистом

Боль в плече, локте или запястье чаще всего не опасна, и облегчить её обычно удаётся дома. NHS советует беречь руку, но не обездвиживать: двигать ею мягко, а то, от чего больнее, на время отложить. Помогает холод через полотенце несколько раз в день: до 20 минут, а на локоть 10–15 минут. Если за две недели не легче, идут к врачу. Если рукой не пошевелить, она изменила форму, сильно отекла или онемела, идут сразу. А если при этом давит в груди, звонят 112.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Shoulder pain](https://www.nhs.uk/symptoms/shoulder-pain/)
- Mayo Clinic, США: [Shoulder pain: When to see a doctor](https://www.mayoclinic.org/symptoms/shoulder-pain/basics/when-to-see-doctor/sym-20050696)
- NHS, Великобритания: [Elbow and arm pain](https://www.nhs.uk/symptoms/elbow-and-arm-pain/)
- NHS, Великобритания: [Wrist pain](https://www.nhs.uk/symptoms/hand-pain/wrist-pain/)

## Болезненные месячные: что помогает? · вопрос о здоровье · нужна проверка специалистом

Обычно помогает тепло: грелка через полотенце на живот или тёплый душ. Легче бывает и от движения: прогулки, йоги, плавания. На пользу того и другого указывают обзоры исследований, хотя сами опыты небольшие. Обезболивающее подскажет фармацевт. Чаще всего боль проходит за два-три дня. К врачу идут, если месячные стали болезненнее, обильнее или нерегулярными. Если боль сильная или сильнее обычной и обезболивающее не помогло, обращаются срочно.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Period pain](https://www.nhs.uk/symptoms/period-pain/)
- Cleveland Clinic, США: [Dysmenorrhea: Menstrual Cramps](https://my.clevelandclinic.org/health/diseases/4148-dysmenorrhea)
Научные источники:
- Armour et al., Cochrane Database Syst Rev, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31538328/)
- Jo & Lee. Sci Rep, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30389956/)

## Одышка на лестнице и при ходьбе: это нормально? · вопрос о здоровье · нужна проверка специалистом

Запыхаться на лестнице обычно нормально: подъём для тела серьёзная нагрузка, в одном опыте он вышел почти вдвое тяжелее спуска. Привыкают понемногу: сначала прогулки по ровному, потом горки и ступеньки. К врачу идут, если такая одышка появилась недавно, бывает от обычных дел или лёжа, отекают лодыжки или кашель держится три недели. Если одышка внезапная или очень сильная, давит в груди или синеют губы, звонят 112, даже если это случилось на лестнице.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Shortness of breath](https://www.nhs.uk/symptoms/shortness-of-breath/)
- Northwestern Medicine, США: [Why Am I Out of Breath Walking Up Stairs?](https://www.nm.org/healthbeat/healthy-tips/why-am-i-out-of-breath-walking-up-stairs)
Научные источники:
- Teh & Aziz. Med Sci Sports Exerc, 2002. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11932581/)

## Трудно дышать или не хватает воздуха: что делать? · вопрос о здоровье · нужна проверка специалистом

Если дышать трудно в покое, не выходит договорить фразу, давит в груди, синеют губы или путаются мысли, звонят 112. До приезда обычно легче сидеть, чем лежать, и дышать медленно. Воздуха может не хватать и от сильного волнения: такой приступ чаще всего сам проходит за 5–20 минут. Если это повторяется или держится, с этим идут к врачу.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Shortness of breath](https://www.nhs.uk/symptoms/shortness-of-breath/)
- British Heart Foundation (BHF), Великобритания: [Shortness of breath: why it happens and tips to manage it](https://www.bhf.org.uk/informationsupport/heart-matters-magazine/medical/shortness-of-breath)
- NHS, Великобритания: [Panic disorder](https://www.nhs.uk/mental-health/conditions/panic-disorder/) — подтверждает частично

## Человек без сознания: что делать? · вопрос о здоровье · нужна проверка специалистом

Человека без сознания громко зовут и похлопывают по плечам. Не отвечает — звонят 112 по громкой связи или просят того, кто рядом. Запрокидывают ему голову и до 10 секунд смотрят и слушают, дышит ли он. Не дышит, дышит редко или судорожно ловит воздух — начинают массаж сердца. Дышит ровно — поворачивают на бок: дальнюю руку кладут под щёку, дальнюю ногу сгибают и тянут за колено к себе, голову чуть запрокидывают. Так он не захлебнётся, если вырвет. До приезда скорой не отходят, следят за дыханием, есть и пить не дают. После аварии или падения с высоты без нужды не двигают.

Проверено: 28.12.2026.

Справочники для населения:
- Британский Красный Крест, Великобритания: [Unresponsive and breathing](https://www.redcross.org.uk/first-aid/learn-first-aid/unresponsive-and-breathing)
- St John Ambulance, Великобритания: [The Recovery Position](https://www.sja.org.uk/first-aid-advice/recovery-position/)
- Resuscitation Council UK, Великобритания: [Adult basic life support Guidelines](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/adult-basic-life-support-guidelines)
- Resuscitation Council UK, Великобритания: [First Aid Guidelines](https://www.resus.org.uk/professional-library/2025-resuscitation-guidelines/first-aid-guidelines)
- MedlinePlus (National Library of Medicine), США: [Unconsciousness - first aid](https://medlineplus.gov/ency/article/000022.htm)

## Отравление алкоголем: что делать? · вопрос о здоровье · нужна проверка специалистом

При подозрении на отравление алкоголем сразу звонят 112, особенно если человек не просыпается, путается, не может стоять или говорить, дышит медленно или с перерывами, кожа бледная или синеватая, были судороги. Одного его не оставляют: если вырвет, он может захлебнуться. Пока он в сознании, его сажают и укрывают. Воду дают маленькими глотками, только если он может глотать и его не рвёт. Еду и кофе не дают, рвоту не вызывают, в холодный душ не ведут. Не разбудить, но дышит нормально — кладут на бок и следят за дыханием. Не дышит — начинают массаж сердца.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Alcohol poisoning](https://www.nhs.uk/conditions/alcohol-poisoning/)
- NIAAA, США: [Understanding the Dangers of Alcohol Overdose](https://www.niaaa.nih.gov/publications/brochures-and-fact-sheets/understanding-dangers-of-alcohol-overdose)
- St John Ambulance, Великобритания: [Alcohol Poisoning Symptoms & First Aid](https://www.sja.org.uk/first-aid-advice/alcohol-poisoning/)

## Запах газа или угарный газ: что делать? · вопрос о здоровье · нужна проверка специалистом

При запахе газа сразу выходят на улицу и уводят других, по пути открывают окна и двери. Свет и приборы не включают и не выключают, огонь не зажигают: хватит искры. Газ перекрывают, если это быстро и безопасно. Звонят уже с улицы: 112 или в газовую службу. Угарный газ не пахнет. От него болит и кружится голова, тошнит, появляется слабость, а на воздухе становится легче. Тогда тоже сразу выходят и звонят 112, даже если полегчало: надышавшимся нужен врач. Внутрь не возвращаются, пока не разрешат спасатели. Без сознания, но дышит — на воздухе кладут на бок. Не дышит — начинают массаж сердца.

Проверено: 24.12.2026.

Справочники для населения:
- NHS, Великобритания: [Carbon monoxide poisoning](https://www.nhs.uk/conditions/carbon-monoxide-poisoning/)
- WorkSafe New Zealand, Новая Зеландия: [Gas leaks](https://www.worksafe.govt.nz/managing-health-and-safety/consumers/safe-living-with-gas/gas-leaks)
- CRU, Ирландия: [Gas Safety](https://cru.ie/consumer-information/home-safety/gas-safety)
- HSE, Ирландия: [Carbon monoxide poisoning](https://www.hse.ie/conditions/carbon-monoxide-poisoning/)
- St John Ambulance, Великобритания: [Carbon monoxide poisoning](https://www.sja.org.uk/first-aid-advice/carbon-monoxide-poisoning/)

## Сколько бразильских орехов можно в день?

Бразильские орехи едят поштучно, а не горстью: в одном бывает столько селена, сколько взрослому нужно на весь день. Поэтому обычно хватает одного-двух, и не обязательно каждый день. Верхняя граница вместе с остальной едой, по оценке EFSA, 255 мкг селена в день: её дают уже три-четыре ореха. Детям, беременным и кормящим немецкое ведомство радиационной защиты BfS эти орехи не советует: в них накапливается природный радий.

Проверено: 25.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Selenium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/Selenium-Consumer/)
- BfS, Германия: [Brazil nuts](https://www.bfs.de/EN/topics/ion/environment/foodstuffs/brazil-nuts/brazil-nuts.html)
- BfR, Германия: [Selenium: levels in plant-based foods vary from region to region](https://www.bfr.bund.de/en/release/selenium-levels-in-plant-based-foods-vary-from-region-to-region/)
Научные источники:
- EFSA NDA Panel, EFSA J, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36698500/)

## Зачем нужен селен и сколько его нужно в день?

Селен нужен щитовидной железе, иммунитету и защите клеток. Взрослым обычно советуют 55–75 мкг в день: в США 55, в Германии 60 женщинам и 70 мужчинам, в Великобритании 60 и 75. Он есть в рыбе, мясе, яйцах, хлебе и орехах, и при разной еде его, как правило, хватает. Больше всего его в бразильском орехе: в одном бывает целая дневная норма. Добавка при обычной еде чаще не нужна, а лишний селен вреден, поэтому о ней сначала говорят с врачом.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Others: vitamins and minerals](https://www.nhs.uk/conditions/vitamins-and-minerals/others/)
- NIH Office of Dietary Supplements, США: [Selenium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/Selenium-Consumer/)
- BfR, Германия: [Selenium: levels in plant-based foods vary from region to region](https://www.bfr.bund.de/en/release/selenium-levels-in-plant-based-foods-vary-from-region-to-region/)

## Съедено много бразильских орехов или селена: что делать? · вопрос о здоровье · нужна проверка специалистом

Лишним считают селен сверх 255 мкг в день вместе с едой, это оценка EFSA: столько бывает уже в трёх-четырёх бразильских орехах. Его ничем не «нейтрализуют»: по справочнику MSD, помогает получать селена меньше. Поэтому бразильские орехи и добавки с селеном на время убирают, а остальная еда остаётся обычной. После большого количества за раз бывают тошнота, рвота или понос. Если его много изо дня в день, появляются запах чеснока изо рта, металлический привкус, ломкие ногти, выпадают волосы. Если что-то из этого есть, орехов съедено очень много или их ел ребёнок, звонят врачу или в центр по отравлениям.

Проверено: 25.12.2026.

Справочники для населения:
- MSD Manual, международная: [Selenium Excess](https://www.msdmanuals.com/home/disorders-of-nutrition/minerals/selenium-excess)
- NIH Office of Dietary Supplements, США: [Selenium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/Selenium-Consumer/)
- Tennessee Poison Center (Vanderbilt University Medical Center), США: [What causes garlic breath (besides garlic bread and arsenic)?](https://www.vumc.org/poison-control/toxicology-question-week/june-5-2017-what-causes-garlic-breath-besides-garlic-bread-and-arsenic)
Научные источники:
- EFSA NDA Panel, EFSA J, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36698500/)

## Закончились таблетки: что делать? · вопрос о здоровье · нужна проверка специалистом

Когда закончилось лекарство, которое принимают постоянно, в тот же день звонят врачу, который его выписал, или идут в аптеку с упаковкой либо старым рецептом. В некоторых странах аптека может выдать немного без нового рецепта, а сам рецепт дают дежурный врач или онлайн-приём. Своего врача нет — подойдёт любой терапевт. Растягивать остаток и пропускать приёмы без врача не советуют. Если приём уже пропущен, дозу потом не удваивают: порядок есть в инструкции, а после нескольких дней перерыва сначала спрашивают врача. Особенно не ждут с инсулином, ингалятором, лекарствами от судорог, для сердца, от давления, для разжижения крови и антидепрессантами. Если стало плохо, нужна срочная помощь.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [Emergency prescriptions](https://www.nhs.uk/nhs-services/prescriptions/emergency-prescriptions/)
- NAMI, США: [I've run out of my medication. How can I get emergency medication?](https://helplinefaqs.nami.org/article/69-i-ve-run-out-of-my-medication-how-can-i-get-emergency-medication)
- MedlinePlus (National Library of Medicine), США: [When you feel like changing your medicine](https://medlineplus.gov/ency/patientinstructions/000616.htm)
- Министерство здравоохранения Германии (BMG), Германия: [Bundestag beschließt Apothekenreform](https://www.bundesgesundheitsministerium.de/presse/pressemitteilungen/bundestag-beschliesst-apothekenreform-pm-22-05-2026)
- NHS Specialist Pharmacy Service, Великобритания: [Advising on missed or delayed doses of medicines](https://sps.nhs.uk/articles/advising-on-missed-or-delayed-doses-of-medicines/)
- Harvard Health, США: [Stopping a medication](https://www.health.harvard.edu/medications-and-treatments/stopping-a-medication)
- Asthma + Lung UK, Великобритания: [Reliever inhalers](https://www.asthmaandlung.org.uk/symptoms-tests-treatments/treatments/reliever-inhalers)
- NHS, Великобритания: [Lithium: a medicine for mania, depression and bipolar disorder](https://www.nhs.uk/medicines/lithium/)
- NHS, Великобритания: [Methotrexate: a medicine to treat autoimmune conditions and cancer](https://www.nhs.uk/medicines/methotrexate/)

## Можно ли резко бросить лекарство или сделать перерыв? · вопрос о здоровье · нужна проверка специалистом

Лекарства, которые принимают постоянно, резко обычно не бросают, даже если стало лучше: болезнь может вернуться, а у части средств, например антидепрессантов, снотворных и некоторых от давления, бывают симптомы отмены. Если хочется прекратить или сделать перерыв, об этом говорят врачу, и дозу снижают постепенно, за недели или месяцы. Если мешают побочные действия, врач может подобрать другое средство. Как начать снова после перерыва в несколько дней, решает лечащий врач, который назначил лекарство: обычно спрашивают у него и смотрят инструкцию. Если приём уже прерван и стало хуже, врачу звонят сразу.

Проверено: 28.12.2026.

Справочники для населения:
- Harvard Health, США: [Stopping a medication](https://www.health.harvard.edu/medications-and-treatments/stopping-a-medication)
- UPMC, США: [Stopping medications: talk to your doctor](https://www.upmc.com/healthbeat/family-health/stopping-medications-talk-to-doctor)
- NHS, Великобритания: [Antidepressants](https://www.nhs.uk/medicines/antidepressants/)
- Royal College of Psychiatrists, Великобритания: [Stopping antidepressants](https://www.rcpsych.ac.uk/docs/default-source/mental-health/treatments-and-wellbeing/print-outs/stopping-antidepressants-information-resource-print-version-18-03-24.pdf)
- NHS, Великобритания: [Lithium: a medicine for mania, depression and bipolar disorder](https://www.nhs.uk/medicines/lithium/)

## Как не забывать пить таблетки? · вопрос о здоровье · нужна проверка специалистом

Таблетки проще не забывать, когда приём связан с тем, что и так делают каждый день: с чисткой зубов или с завтраком, если это лекарство можно принимать с едой. Помогают будильник в телефоне, отметка после приёма и таблетница: по ней видно, выпита ли сегодняшняя. Электронные напоминания в обзоре 13 исследований помогали, в основном первые месяцы. За новой упаковкой идут заранее, а не когда осталось несколько штук. Если приём всё равно часто срывается, об этом говорят врачу: иногда лекарств можно сделать меньше.

Проверено: 26.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Taking medicine at home - create a routine](https://medlineplus.gov/ency/patientinstructions/000613.htm)
- Kaiser Permanente, США: [Medication Refill: Care Instructions](https://healthy.kaiserpermanente.org/health-wellness/health-encyclopedia/he.medication-refill-care-instructions.abq3268)
- NHS, Великобритания: [How to order a repeat prescription](https://www.nhs.uk/nhs-services/prescriptions/how-to-order-a-repeat-prescription/)
Научные источники:
- Vervloet et al., J Am Med Inform Assoc, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22534082/)

## Можно ли заменить лекарство аналогом? · вопрос о здоровье · нужна проверка специалистом

Аналог с тем же действующим веществом работает так же, а стоит обычно дешевле: так пишут NHS и американское ведомство FDA. Название вещества есть на упаковке, обычно под торговым названием. Другое вещество, даже «от того же», подбирает врач. Перед заменой спрашивают фармацевта: он сверит вещество, дозу и форму. Если лекарства нет в аптеке, тоже начинают с фармацевта: он подскажет, где оно есть или чем его можно заменить.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Medicines information](https://www.nhs.uk/tests-and-treatments/medicines-information/)
- FDA, США: [Generic Drug Facts](https://www.fda.gov/drugs/generic-drugs/generic-drug-facts)
- nidirect (правительство Северной Ирландии), Великобритания: [Medicine shortages](https://www.nidirect.gov.uk/articles/medicine-shortages)
- FDA, США: [Frequently Asked Questions about Drug Shortages](https://www.fda.gov/drugs/drug-shortages/frequently-asked-questions-about-drug-shortages)

## Можно ли пить просроченное лекарство и как хранить таблетки? · вопрос о здоровье · нужна проверка специалистом

Просроченные лекарства FDA (США) советует не принимать: со временем они могут действовать слабее или измениться. Хранят таблетки в сухом прохладном месте, в своей упаковке и подальше от детей, а ванная подходит хуже: там влажно и жарко. Если таблетка раскрошилась или изменила цвет, её не пьют. Ненужное обычно сдают в аптеку или пункт приёма. Если такого нет, большинство лекарств смешивают с чем-то несъедобным, например с кофейной гущей, и выбрасывают в закрытом пакете. Для некоторых, например сильных обезболивающих, способ другой: он написан в инструкции.

Проверено: 26.12.2026.

Справочники для населения:
- FDA, США: [Don't Be Tempted to Use Expired Medicines](https://www.fda.gov/drugs/special-features/dont-be-tempted-use-expired-medicines)
- MedlinePlus (National Library of Medicine), США: [Storing your medicines](https://medlineplus.gov/ency/patientinstructions/000534.htm)
- FDA, США: [Where and How to Dispose of Unused Medicines](https://www.fda.gov/consumers/consumer-updates/where-and-how-dispose-unused-medicines)

## Чем запивать таблетки и можно ли их делить? · вопрос о здоровье · нужна проверка специалистом

Таблетки обычно запивают водой, сидя. Австрийское ведомство BASG советует не меньше 125 мл, это чуть больше половины стакана, а для некоторых таблеток нужен полный стакан: об этом сказано в инструкции. Молоко, кофе, чай и сок грейпфрута меняют действие некоторых лекарств, а алкоголь с лекарствами не советуют. Пить их до еды или после, тоже написано в инструкции. Делят таблетку, только если инструкция разрешает: часто на ней есть риска. Капсулы и таблетки медленного действия не делят и не растирают. Если глотать трудно, фармацевт подскажет другую форму, например раствор или капли.

Проверено: 26.12.2026.

Справочники для населения:
- BASG, Австрия: [Administration of medicines](https://www.basg.gv.at/en/consumers/facts-worth-knowing-about-medicines/administration-of-medicines)
- FDA, США: [Tablet Splitting](https://www.fda.gov/drugs/ensuring-safe-use-medicine/tablet-splitting)
- NHS, Royal National Orthopaedic Hospital, Великобритания: [Swallowing tablets](https://www.rnoh.nhs.uk/patients-and-visitors/patient-information-guides/swallowing-tablets)
- FDA, США: [Grapefruit Juice and Some Drugs Don't Mix](https://www.fda.gov/consumers/consumer-updates/grapefruit-juice-and-some-drugs-dont-mix)
- MedlinePlus (National Library of Medicine), США: [Alendronate](https://medlineplus.gov/druginfo/meds/a601011.html)

## Побочное действие лекарства: что делать? · вопрос о здоровье · нужна проверка специалистом

Побочные действия перечислены в инструкции, и многие слабеют за первые недели. Если они мешают, звонят врачу или фармацевту: иногда помогает другая доза, другое средство или приём вместе с едой. Резко бросать лекарство без врача обычно не советуют. Если отекли лицо, губы или язык либо трудно дышать, сразу звонят 112.

Проверено: 25.12.2026.

Справочники для населения:
- FDA, США: [Finding and Learning about Side Effects (adverse reactions)](https://www.fda.gov/drugs/find-information-about-drug/finding-and-learning-about-side-effects-adverse-reactions)
- Harvard Health, США: [Medication side effects: What are your options?](https://www.harvardhealth.org/blog/medication-side-effects-what-are-your-options-202411203082)
- NHS, Великобритания: [Antidepressants](https://www.nhs.uk/medicines/antidepressants/)
- NHS, Великобритания: [Anaphylaxis](https://www.nhs.uk/conditions/anaphylaxis/)

## Антидепрессанты: как быстро действуют и бывает ли привыкание? · вопрос о здоровье · нужна проверка специалистом

Антидепрессанты помогают не сразу: первые перемены обычно бывают через одну-две недели, а полное действие может занять до восьми недель, пишет NHS. Побочные действия в начале часто проходят сами. Если стало хуже или появились мысли причинить себе вред, врачу звонят сразу, а при опасности 112. Такой тяги, как к сигаретам, они не вызывают, но тело привыкает: если бросить резко, бывают головокружение, тошнота, беспокойство. Поэтому их отменяют постепенно и вместе с врачом, обычно не раньше чем через полгода после улучшения. Алкоголь с некоторыми из них не советуют, это подскажет врач.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Antidepressants](https://www.nhs.uk/medicines/antidepressants/)
- NHS, Великобритания: [Treatment - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/treatment/)
Научные источники:
- Henssler et al., Lancet Psychiatry, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38851198/)
- Kalfas et al., JAMA Psychiatry, 2025. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/40632531/)

## К какому врачу идти и что делать, если своего врача нет? · вопрос о здоровье · нужна проверка специалистом

Когда непонятно, к кому идти, начинают с терапевта, он же семейный врач: он разберётся сам или направит дальше, в том числе с подавленным настроением. Если своего врача нет, подойдёт любой: в ближайшей поликлинике, частной клинике или на онлайн-приёме. Найти его помогают страховая и сайт местной системы здравоохранения. С простым недомоганием и вопросом о лекарстве помогает фармацевт, без записи. Если ждать нельзя, идут к дежурному врачу или в неотложную помощь.

Проверено: 25.12.2026.

Справочники для населения:
- gesund.bund.de, Германия: [Choosing a doctor and finding an appointment](https://gesund.bund.de/en/arztwahl-und-terminsuche)
- MedlinePlus (National Library of Medicine), США: [Choosing a primary care provider](https://medlineplus.gov/ency/article/001939.htm)
- Healthdirect Australia, Австралия: [Talking to your doctor (GP) about mental health](https://www.healthdirect.gov.au/talking-to-your-doctor-gp-about-mental-health)
- NHS, Великобритания: [Video consultations](https://www.nhs.uk/nhs-services/gps/video-consultations/)

## Когда можно подождать врача, а когда нельзя? · вопрос о здоровье · нужна проверка специалистом

Подождать приёма обычно можно, когда жалоба держится ровно и не мешает обычным делам. Если становится хуже, появилось что-то новое или кончается лекарство, звонят раньше и просят время поближе. Ночью и в выходные помогают дежурные врачи. Сразу звонят 112, если сильно болит в груди, трудно дышать, перекосило лицо или ослабла рука, человек теряет сознание, сильно течёт кровь или есть опасность для себя или других.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [When to call 999](https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/when-to-call-999/)
- gesund.bund.de, Германия: [Choosing a doctor and finding an appointment](https://gesund.bund.de/en/arztwahl-und-terminsuche)
- NHS, Великобритания: [Where to get urgent help for mental health](https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/)

## Как подготовиться к приёму врача и что сказать? · вопрос о здоровье · нужна проверка специалистом

К приёму обычно готовят короткую запись: что беспокоит, когда началось, от чего лучше и хуже. Рядом пишут два-три главных вопроса и все лекарства и добавки. Начинают с самого важного. Если говорить трудно, запись можно просто показать, а прийти вместе с близким человеком. В конце уточняют, что делать дальше и когда прийти снова. С психотерапевтом так же, только ещё пишут, что хотелось бы изменить.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [What to ask your doctor](https://www.nhs.uk/nhs-services/gps/what-to-ask-your-doctor/)
- gesund.bund.de, Германия: [How to prepare for your visit to the doctor](https://gesund.bund.de/en/preparing-for-a-visit-to-the-doctor)
- NIMH, США: [Tips for Talking With a Health Care Provider About Your Mental Health](https://www.nimh.nih.gov/sites/default/files/documents/health/publications/tips-for-talking-with-your-health-care-provider/tips-for-talking-with-a-health-care-provider-about-your-mental-health_1.pdf)
- Healthdirect Australia, Австралия: [Talking to your doctor (GP) about mental health](https://www.healthdirect.gov.au/talking-to-your-doctor-gp-about-mental-health)

## Плохо на душе: к кому обратиться? · вопрос о здоровье · нужна проверка специалистом

Когда тяжело на душе, начать можно с обычного врача, терапевта: он расспросит, проверит, нет ли телесной причины, и подскажет, кто поможет дальше. К психологу или психотерапевту часто записываются и сразу, диагноз для этого не нужен. Если своего врача нет или приём не скоро, можно поговорить с близким или позвонить на бесплатную линию поддержки: по странам они собраны на findahelpline.com. Но если есть опасность для себя или других, помощь нужна сразу.

Проверено: 25.12.2026.

Справочники для населения:
- Healthdirect Australia, Австралия: [Talking to your doctor (GP) about mental health](https://www.healthdirect.gov.au/talking-to-your-doctor-gp-about-mental-health)
- NHS, Великобритания: [Diagnosis - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/diagnosis/)
- gesundheitsinformation.de (IQWiG), Германия: [Psychische Probleme: Wo gibt es Hilfe?](https://www.gesundheitsinformation.de/psychische-probleme-wo-gibt-es-hilfe.html)
- NHS, Великобритания: [How to find local mental health services](https://www.nhs.uk/nhs-services/mental-health-services/how-to-find-local-mental-health-services/)
- Find A Helpline, международная: [About](https://findahelpline.com/about)
- NHS, Великобритания: [Where to get urgent help for mental health](https://www.nhs.uk/nhs-services/mental-health-services/where-to-get-urgent-help-for-mental-health/)

## Как выбрать психолога или психотерапевта? · нужна проверка специалистом

Психолога или психотерапевта обычно выбирают по образованию, опыту с похожей темой, методу и цене. Всё это можно спросить ещё до первой встречи, а в профессиональном объединении своей страны проверить, состоит ли в нём специалист. Важно и то, спокойно ли с ним говорить: хороший контакт американские психологи (APA) считают очень важным. Если за несколько встреч он не сложился, специалиста меняют, и это нормально.

Проверено: 25.12.2026.

Справочники для населения:
- American Psychological Association (APA), США: [How do I choose a psychologist?](https://www.apa.org/topics/psychotherapy/choose-therapist)
- Mind, Великобритания: [How to find therapy or counselling](https://www.mind.org.uk/information-support/drugs-and-treatments/talking-therapy-and-counselling/how-to-find-therapy-or-counselling/)
- BACP, Великобритания: [How to get therapy](https://www.bacp.co.uk/about-therapy/how-to-get-therapy/)

## Где найти бесплатную или недорогую психологическую помощь? · нужна проверка специалистом

Бесплатную или недорогую помощь обычно ищут так: спрашивают терапевта о направлении и страховую о том, что она оплачивает. Ещё бывают службы при университетах, благотворительные организации и программы поддержки от работодателя. О сниженной цене можно спросить прямо. Поговорить бесплатно и анонимно можно по линии поддержки, по странам они собраны на findahelpline.com.

Проверено: 25.12.2026.

Справочники для населения:
- Mind, Великобритания: [How to find therapy or counselling](https://www.mind.org.uk/information-support/drugs-and-treatments/talking-therapy-and-counselling/how-to-find-therapy-or-counselling/)
- BACP, Великобритания: [How to get therapy](https://www.bacp.co.uk/about-therapy/how-to-get-therapy/)
- gesundheitsinformation.de (IQWiG), Германия: [Psychische Probleme: Wo gibt es Hilfe?](https://www.gesundheitsinformation.de/psychische-probleme-wo-gibt-es-hilfe.html)
- Find A Helpline, международная: [About](https://findahelpline.com/about)

## Как решиться пойти к врачу или психотерапевту? · вопрос о здоровье · нужна проверка специалистом

Решиться проще, когда первый шаг маленький: записаться на одну встречу, а не на лечение. Ждать, пока станет совсем плохо, и знать свой диагноз не нужно. Что сказать, можно записать заранее одной фразой, например «уже месяц тяжело», и показать её врачу. Можно прийти с близким или начать с онлайн-приёма. Рассказывают только то, что хочется. Разговор остаётся между человеком и врачом, кроме случаев, когда есть опасность.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Diagnosis - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/diagnosis/)
- NIMH, США: [Tips for Talking With a Health Care Provider About Your Mental Health](https://www.nimh.nih.gov/sites/default/files/documents/health/publications/tips-for-talking-with-your-health-care-provider/tips-for-talking-with-a-health-care-provider-about-your-mental-health_1.pdf)
- NHS, Великобритания: [Mental health assessments](https://www.nhs.uk/mental-health/social-care-and-your-rights/mental-health-assessments/)
- NHS, Великобритания: [How to find local mental health services](https://www.nhs.uk/nhs-services/mental-health-services/how-to-find-local-mental-health-services/)

## Ставят ли на учёт, если обратиться к психиатру? · нужна проверка специалистом

За сам приход к психиатру на учёт не ставят. В России «учёт» по закону называется диспансерным наблюдением: его назначает комиссия врачей и только при затяжной болезни с тяжёлыми или часто повторяющимися проявлениями. То, что человек обращался, закон считает врачебной тайной. В других странах правила свои, о них можно спросить прямо на приёме.

Проверено: 25.12.2026.

Справочники для населения:
- Закон РФ «О психиатрической помощи» № 3185-1, Россия: [Статья 27. Диспансерное наблюдение](https://www.consultant.ru/document/cons_doc_LAW_4205/64277f3d91ed36a87d7aa95595622f1ee61f2046/)
- Закон РФ «О психиатрической помощи» № 3185-1, Россия: [Статья 9. Сохранение врачебной тайны при оказании психиатрической помощи](https://www.consultant.ru/document/cons_doc_LAW_4205/365629f3f66ae3b2255d5b00492a74f6b3234944/)
- Закон РФ «О психиатрической помощи» № 3185-1, Россия: [Статья 4. Добровольность обращения за психиатрической помощью](https://www.consultant.ru/document/cons_doc_LAW_4205/fd6873684a606e408fd2907eaba07c8e6f8cda67/)

## Помогает ли психотерапия онлайн? · нужна проверка специалистом

Психотерапия по видео помогает примерно так же, как личные встречи: к этому пришли две сводки исследований. Нужны тихое место, где не отвлекают, и ровная связь. Она выручает, когда рядом нет специалиста или тяжело выйти из дома. Но если есть опасность для себя или других, нужна помощь на месте, сразу.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Video consultations](https://www.nhs.uk/nhs-services/gps/video-consultations/)
Научные источники:
- Fernandez et al., Clin Psychol Psychother, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33826190/)
- Giovanetti et al., Telemed J E Health, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35007437/)

## Приём у психотерапевта ещё не скоро: что помогает? · вопрос о здоровье · нужна проверка специалистом

Пока приём не скоро, обычно держатся простого: ложатся и встают в одно время, едят хотя бы понемногу, выходят на улицу, каждый день делают что-то одно посильное или приятное. Помогает рассказать о своём состоянии тому, кому доверяют. Короткие записи о сне и настроении потом пригодятся врачу. Можно попросить позвонить, если освободится время раньше, или найти онлайн-приём. Лекарства продолжают принимать, как назначено. Если становится хуже, врачу звонят, не дожидаясь даты.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Living with - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/living-with/)
- NHS, Великобритания: [Exercise for depression](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/exercise-for-depression/)
- gesundheitsinformation.de (IQWiG), Германия: [Psychische Probleme: Wo gibt es Hilfe?](https://www.gesundheitsinformation.de/psychische-probleme-wo-gibt-es-hilfe.html)
Научные источники:
- Uphoff et al., Cochrane Database Syst Rev, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32628293/)

## Депрессия: что помогает? · вопрос о здоровье · нужна проверка специалистом

Депрессия лечится: помогают психотерапия, лекарства или то и другое вместе, а при лёгкой часто начинают с самопомощи и движения. С чего начать, решают с врачом, и первым обычно бывает терапевт. Ещё помогают маленькие шаги: вставать в одно время, выходить на улицу, есть хоть понемногу, видеться с людьми, обходиться без алкоголя. По двум большим обзорам, ходьба и другие упражнения уменьшают симптомы. Но если есть опасность для себя или других, помощь нужна сразу.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Treatment - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/treatment/)
- NHS, Великобритания: [Living with - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/living-with/)
- gesundheitsinformation.de (IQWiG), Германия: [Wer hilft bei Depressionen?](https://www.gesundheitsinformation.de/wer-hilft-bei-depressionen.html)
Научные источники:
- Noetel et al., BMJ, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38355154/)
- Clegg et al., Cochrane Database Syst Rev, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41500513/)
- Cuijpers et al., World Psychiatry, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36640411/)

## Сколько длится депрессия и проходит ли сама? · вопрос о здоровье · нужна проверка специалистом

У депрессии нет одного срока. По сводке исследований, без лечения она проходила почти у каждого четвёртого за три месяца и примерно у половины за год, поэтому ждать в одиночку может быть долго. Чем раньше начать лечение, тем раньше станет легче, пишет NHS. Если тяжело больше двух недель, с этим уже идут к врачу. Когда стало лучше, лекарства сразу не бросают: обычно их принимают ещё не меньше полугода, чтобы депрессия не вернулась.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Diagnosis - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/diagnosis/)
- NHS, Великобритания: [Treatment - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/treatment/)
- NHS, Великобритания: [Antidepressants](https://www.nhs.uk/medicines/antidepressants/)
Научные источники:
- Whiteford et al., Psychol Med, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22883473/)

## Есть ли тест на депрессию? · вопрос о здоровье · нужна проверка специалистом

Тест на депрессию есть: врачи часто дают опросник PHQ-9, девять вопросов о последних двух неделях. Это не диагноз, а подсказка. В двух больших сводках исследований он замечал депрессию у 85–88 из 100 человек, у которых она была, и напрасно показывал её у 15 из 100, у кого её не было. Поэтому с высоким результатом идут к врачу, он и ставит диагноз. Если тест ничего не показал, а тяжело уже больше двух недель, с этим тоже идут.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Diagnosis - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/diagnosis/)
Научные источники:
- Negeri et al., BMJ, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34610915/)
- Levis et al., BMJ, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30967483/)

## Как связаны депрессия и сон? · вопрос о здоровье · нужна проверка специалистом

Депрессия и сон влияют друг на друга. При депрессии часто трудно уснуть, человек просыпается слишком рано или, наоборот, спит дольше обычного и не отдыхает. И плохой сон сказывается на настроении: у людей с долгой бессонницей депрессия потом появлялась примерно вдвое чаще. Это работает и в обратную сторону: в сводке 19 опытов, когда налаживали сон, становилось легче и настроение. Поэтому врачу рассказывают и о том, и о другом.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Diagnosis - Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/diagnosis/)
Научные источники:
- Baglioni C et al. Insomnia as a predictor of depression: a meta-analytic evaluation of longitudinal epidemiological studies. Journal of Affective Disorders, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21300408/)
- Furukawa et al., J Affect Disord, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39242039/)
- Hertenstein et al., Sleep Med Rev, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35240417/)

## Мало сна, а сил много: что это значит? · вопрос о здоровье · нужна проверка специалистом

После ночи без сна иногда бывает подъём: мозг ярче откликается на приятное. Внимание при этом всё равно хуже, поэтому за руль лучше не садиться. Если так несколько дней подряд, спать почти не хочется, сил и идей больше обычного, мысли бегут, с врачом связываются не откладывая, даже когда самочувствие отличное. Если человек при этом рискует собой или не справляется с обычными делами, помощь нужна срочно. Те, кто уже лечится или принимает антидепрессанты, звонят своему врачу сразу. Пока помогают тишина, обычный час отбоя, меньше кофе и алкоголя, а крупные решения откладывают.

Проверено: 26.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Hypomania](https://my.clevelandclinic.org/health/diseases/21774-hypomania)
- Kaiser Permanente, США: [Bipolar Disorder: Hypomanic Episodes](https://healthy.kaiserpermanente.org/health-wellness/health-encyclopedia/he.bipolar-disorder-hypomanic-episodes.aa167947)
- Mind, Великобритания: [Self-care for hypomania and mania](https://www.mind.org.uk/information-support/types-of-mental-health-problems/hypomania-and-mania/self-care/)
- Mind, Великобритания: [Causes of hypomania and mania](https://www.mind.org.uk/information-support/types-of-mental-health-problems/hypomania-and-mania/causes/)
- NICE, Великобритания: [Bipolar disorder: assessment and management (CG185)](https://www.nice.org.uk/guidance/cg185/chapter/Recommendations)
Научные источники:
- Gujar et al., J Neurosci, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21430147/)
- Lewis et al., Br J Psychiatry, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28684405/)
- Williamson AM, Feyer AM. Moderate sleep deprivation produces impairments in cognitive and motor performance equivalent to legally prescribed levels of alcohol intoxication. Occupational and Environmental Medicine, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10984335/)

## Мысли бегут и скачут: что это и как замедлиться? · вопрос о здоровье · нужна проверка специалистом

Мысли чаще бегут от тревоги и стресса, пишут Harvard и Cleveland Clinic. Обычно помогает не спорить с ними, а сделать несколько медленных выдохов со счётом, выписать всё на бумагу и переключиться на простое дело или короткую прогулку. Экран за полчаса или час до сна лучше убрать. Если же мысли несутся несколько дней, спать почти не хочется, а сил и идей больше обычного, с врачом связываются не откладывая, даже когда самочувствие отличное. Если человек при этом рискует собой или не справляется с обычными делами, помощь нужна срочно.

Проверено: 26.12.2026.

Справочники для населения:
- Harvard Health, США: [Slowing down racing thoughts](https://www.harvardhealth.org/blog/slowing-down-racing-thoughts-202303132901)
- Cleveland Clinic, США: [How To Stop Your Mind From Racing and Get To Sleep](https://health.clevelandclinic.org/when-youre-trying-to-sleep-but-your-mind-is-racing-give-these-tactics-a-try)
- NHS, Великобритания: [Bipolar disorder](https://www.nhs.uk/mental-health/conditions/bipolar-disorder/)
- Cleveland Clinic, США: [Hypomania](https://my.clevelandclinic.org/health/diseases/21774-hypomania)
- NICE, Великобритания: [Bipolar disorder: assessment and management (CG185)](https://www.nice.org.uk/guidance/cg185/chapter/Recommendations)

## Что такое биполярное расстройство, мания и гипомания? · вопрос о здоровье · нужна проверка специалистом

Биполярное расстройство — это болезнь, при которой периоды подавленности сменяются периодами сильного подъёма. Сильный подъём называют манией, более слабый и короткий гипоманией: человек мало спит и не устаёт, много говорит и делает, мысли бегут, бывают необдуманные траты. Обычные хорошие и плохие дни под это не подходят: перемены заметны со стороны и держатся днями или неделями. По одному признаку ничего не понять, диагноз ставит психиатр. Помогают лекарства, психотерапия и ровный режим.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Bipolar disorder](https://www.nhs.uk/mental-health/conditions/bipolar-disorder/)
- Cleveland Clinic, США: [Hypomania](https://my.clevelandclinic.org/health/diseases/21774-hypomania)
- HSE (служба здравоохранения Ирландии), Ирландия: [Bipolar disorder](https://www.hse.ie/mental-health/issues/bipolar-disorder/)

## Как понять, что начинается мания, и что делать? · вопрос о здоровье · нужна проверка специалистом

Чаще всего начало мании видно по сну: его становится меньше, а сил больше. Речь и мысли быстрее, дел и трат больше, легко вспылить. Сам человек это замечает не всегда, поэтому просят близких сказать, если что-то изменилось. С врачом связываются в тот же день, со своим или с дежурным, лекарства сами не меняют. Пока меньше дел и встреч, обычный час отбоя, без кофе и алкоголя, а крупные покупки и решения откладывают. Но если есть опасность для себя или других, помощь нужна сразу.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Bipolar disorder](https://www.nhs.uk/mental-health/conditions/bipolar-disorder/)
- HSE (служба здравоохранения Ирландии), Ирландия: [Bipolar disorder](https://www.hse.ie/mental-health/issues/bipolar-disorder/)
- Mind, Великобритания: [Self-care for hypomania and mania](https://www.mind.org.uk/information-support/types-of-mental-health-problems/hypomania-and-mania/self-care/)
- Cleveland Clinic, США: [Hypomania](https://my.clevelandclinic.org/health/diseases/21774-hypomania)
Научные источники:
- Jackson et al., J Affect Disord, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/12738039/)

## Как держать режим и сон при биполярном расстройстве? · вопрос о здоровье · нужна проверка специалистом

При биполярном расстройстве обычно помогает ровный режим: ложиться, вставать и есть в одно время, даже в выходные. NHS советует по возможности обходиться без ночных смен, ночных перелётов, большого количества кофе и алкоголя. Отметки сна и настроения помогают вовремя увидеть перемену, а план на такой случай составляют заранее с врачом и близкими. Если сна стало меньше, а сил больше, врачу звонят сразу. Лекарства сами не отменяют, даже когда всё хорошо.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Bipolar disorder](https://www.nhs.uk/mental-health/conditions/bipolar-disorder/)
- Mind, Великобритания: [Self-care for hypomania and mania](https://www.mind.org.uk/information-support/types-of-mental-health-problems/hypomania-and-mania/self-care/)
Научные источники:
- Lewis et al., Br J Psychiatry, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28684405/)

## Фары слепят и плохо видно в темноте: что помогает?

От слепящих фар обычно помогают простые вещи: чистые стекло и зеркала, ночной режим зеркала, взгляд чуть ниже и к своему краю дороги, пока встречная машина не проехала. После бессонной ночи за руль лучше не садиться: внимание подводит сильнее, чем кажется. Если в темноте видно хуже, чем раньше, проверяют зрение: причиной бывают старый рецепт на очки, сухость глаз или катаракта.

Проверено: 25.12.2026.

Справочники для населения:
- AAA Club Alliance, США: [Headlight Glare: Tips for Safer Night Driving](https://cluballiance.aaa.com/the-extra-mile/series/the-extra-mile-magazine/headlight-glare-tips-for-safer-night-driving)
- Northwestern Medicine, США: [Expert Tips for Driving Safely at Night](https://www.nm.org/healthbeat/healthy-tips/expert-tips-for-driving-safely-at-night)
Научные источники:
- Williamson AM, Feyer AM. Moderate sleep deprivation produces impairments in cognitive and motor performance equivalent to legally prescribed levels of alcohol intoxication. Occupational and Environmental Medicine, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/10984335/)

## Почему появляются мешки под глазами и что помогает? · вопрос о здоровье · нужна проверка специалистом

Мешки под глазами чаще всего не болезнь, а отёк или возрастная перемена век. Заметнее они утром, после солёной еды, короткой ночи, при аллергии и у тех, кто курит, а у кого-то это наследственное. Обычно помогают прохладный компресс на несколько минут, меньше соли и сон. К врачу идут, если стало хуже видно, глаза болят или раздражены, болит голова или появилась сыпь.

Проверено: 25.12.2026.

Справочники для населения:
- Mayo Clinic, США: [Bags under eyes](https://www.mayoclinic.org/diseases-conditions/bags-under-eyes/symptoms-causes/syc-20369927)
- Johns Hopkins Medicine, США: [How to Get Rid of Bags Under Your Eyes](https://www.hopkinsmedicine.org/health/expert-qa/how-to-get-rid-of-bags-under-your-eyes)

## Песок в глазах, сухость и тяжесть: что помогает? · вопрос о здоровье · нужна проверка специалистом

Ощущение песка обычно бывает от сухости глаз: их сушат долгая работа за экраном, линзы, кондиционер, отопление и ночь без сна. NHS советует делать перерывы от экрана, ставить его чуть ниже уровня глаз, увлажнять воздух, мягко мыть веки, а вместо линз на время надевать очки. Увлажняющие капли подскажет фармацевт. Если за несколько недель не прошло, идут к врачу. Если глаз покраснел и болит или покраснел у того, кто носит линзы, врач нужен срочно. Если изменилось зрение или больно смотреть на свет, сразу едут в неотложную помощь.

Проверено: 26.12.2026.

Справочники для населения:
- NHS, Великобритания: [Dry eyes](https://www.nhs.uk/symptoms/dry-eyes/)
Научные источники:
- Lee et al., Invest Ophthalmol Vis Sci, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24833736/)

## Сколько длится сонливость после пробуждения?

Сонливость после пробуждения обычно проходит за 15–60 минут, а после короткой ночи или подъёма среди ночи иногда держится пару часов. Это обычное явление, его называют инерцией сна. Быстрее разойтись помогают яркий свет и кофе. Умыться тоже помогает, но слабо и ненадолго: так вышло в небольшом опыте. Дневной сон лучше держать короче получаса. Внимание и реакция в это время хуже, поэтому руль и важные решения обычно оставляют на потом.

Проверено: 25.12.2026.

Справочники для населения:
- Sleep Foundation, США: [Sleep Inertia](https://www.sleepfoundation.org/how-sleep-works/sleep-inertia)
Научные источники:
- Hilditch CJ, McHill AW. Sleep inertia: current insights. Nature and Science of Sleep, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31692489/)
- Hayashi et al., Clin Neurophysiol, 2003. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/14652086/)

## Сколько магния нужно в день и где он есть? · вопрос о здоровье

Магния взрослым обычно советуют от 270 до 420 мг в день со всей едой: в Великобритании 300 мг мужчинам и 270 женщинам, в США 400–420 и 310–320. Он есть в орехах, семечках, фасоли, цельных крупах и шпинате, и при разной еде его чаще хватает. В добавках немецкий институт BfR советует не больше 250 мг в день: от лишнего бывают понос и тошнота. При болезни почек и вместе с лекарствами магний сначала обсуждают с врачом.

Проверено: 25.12.2026.

Справочники для населения:
- NHS, Великобритания: [Others: vitamins and minerals](https://www.nhs.uk/conditions/vitamins-and-minerals/others/)
- NIH Office of Dietary Supplements, США: [Magnesium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/magnesium-consumer/)
- BfR, Германия: [BfR assesses maximum daily level for magnesium in food supplements](https://www.bfr.bund.de/en/press-release/bfr-assesses-maximum-daily-level-for-magnesium-in-food-supplements/)

## Какой магний лучше: цитрат, глицинат или треонат? · вопрос о здоровье

Одной лучшей формы магния нет. По данным американского института здоровья NIH, легче усваиваются цитрат, лактат, хлорид и аспартат, а оксид хуже. У треоната, который хвалят для сна, опытов мало: в одном было 80 человек, и половина его авторов работает у продавца, а в новом, на 103 людях, вечерняя смесь с ним сон заметно не улучшила. О таурате известно ещё меньше. Обычно важнее доза, как её переносит живот и сочетается ли магний с лекарствами: это подскажет врач или фармацевт.

Проверено: 25.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Magnesium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/magnesium-consumer/)
Научные источники:
- NIH Office of Dietary Supplements. Magnesium: Fact Sheet for Health Professionals. 2022. [Ссылка](https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/)
- Hausenblas et al., Sleep Med X, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/39252819/)
- Mastrofini et al., J Int Soc Sports Nutr, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42829807/)
- Dereli, Magnes Res, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42439043/)

## С чем нельзя сочетать магний? · вопрос о здоровье · нужна проверка специалистом

Магний мешает усвоиться некоторым антибиотикам и средствам от остеопороза, поэтому их принимают в разное время, с разницей в несколько часов. О любом постоянном лекарстве спрашивают фармацевта или врача, а при болезни почек это обязательно. Кальций в большинстве исследований магнию не мешал. Большие дозы цинка усвоение магния снижали: в опыте это было 142 мг в день, намного больше обычной добавки.

Проверено: 25.12.2026.

Справочники для населения:
- Linus Pauling Institute, США: [Magnesium](https://lpi.oregonstate.edu/mic/minerals/magnesium)
Научные источники:
- NIH Office of Dietary Supplements. Magnesium: Fact Sheet for Health Professionals. 2022. [Ссылка](https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/)
- Spencer et al., J Am Coll Nutr, 1994. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/7836627/)

## Как быстрее вывести кофеин? · вопрос о здоровье

Кофеин быстрее не вывести: его разбирает печень, в своём темпе. Половина уходит примерно за 4–5 часов, у разных людей от двух до восьми. Вода и лимон этого не ускоряют, но вода, лёгкий перекус, медленное дыхание и спокойная прогулка помогают чувствовать себя лучше. Нового кофе в этот день обычно не пьют. Если болит в груди, сердце бьётся неровно или темнеет в глазах, нужна срочная помощь.

Проверено: 25.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [How To Get Caffeine Out of Your System](https://health.clevelandclinic.org/how-to-get-caffeine-out-of-your-system)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)
- Grzegorzewski et al., Front Pharmacol, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35280254/)

## Отбивает ли кофе аппетит?

Кофе если и отбивает аппетит, то слабо и ненадолго. В опыте с 50 людьми после небольшой дозы кофеина за завтраком съели примерно на десятую часть меньше, а за весь день разницы уже не было. Поэтому еду он не заменяет. Если после утреннего кофе долго не хочется есть, обычно помогает сначала позавтракать, а кофе выпить после.

Проверено: 25.12.2026.

Научные источники:
- Panek-Shirley et al., J Acad Nutr Diet, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30033159/)
- Schubert et al., Int J Food Sci Nutr, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28446037/)

## Весь день без еды, а есть не хочется: почему? · вопрос о здоровье · нужна проверка специалистом

Голод приходит волнами, обычно к привычному часу еды, и если его переждать, он на время стихает. Поэтому после долгого перерыва есть может и не хотеться. Ещё аппетит сбивают волнение, простуда и некоторые лекарства. Обычно помогает поесть понемногу в привычное время, даже без голода: суп, йогурт, банан, яйцо. Если аппетита нет несколько дней подряд или уходит вес, с этим идут к врачу.

Проверено: 25.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Loss of Appetite](https://my.clevelandclinic.org/health/symptoms/24228-loss-of-appetite)
Научные источники:
- Natalucci et al., Eur J Endocrinol, 2005. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15941923/)
- Khaira & Sulastri, Chronobiol Int, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/41622791/)

## Как поесть после долгого перерыва и не переесть?

После долгого перерыва легко съесть больше, чем хочется: сытость приходит минут через двадцать. Обычно помогает начать со стакана воды и обычной тарелки с белком и овощами, есть медленно, а перед добавкой немного подождать. Сладкое оставляют на конец. Если без еды прошло несколько дней, начинают иначе: понемногу и с советом врача.

Проверено: 25.12.2026.

Справочники для населения:
- British Heart Foundation (BHF), Великобритания: [How to stop overeating](https://www.bhf.org.uk/informationsupport/heart-matters-magazine/nutrition/how-to-stop-overeating)
- Cleveland Clinic, США: [How To Stop Overeating](https://health.clevelandclinic.org/how-to-stop-overeating)

## Важен ли порядок еды: сначала овощи? · вопрос о здоровье

Если начать с овощей или белка, а хлеб и кашу съесть в конце, сахар в крови обычно растёт плавнее. Это видно во многих небольших опытах, но авторы сводки 18 исследований считают данные ненадёжными. С калориями проще: большая тарелка салата уменьшала их примерно на 10 %, почти одинаково до основного блюда и вместе с ним. Так что главное, чтобы овощи на тарелке были, а порядок по вкусу. При диабете о порядке еды говорят с врачом.

Проверено: 25.12.2026.

Научные источники:
- Kampmann-Gongoll et al., Clin Nutr, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42748597/)
- Lee et al., Nutr Health, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33349136/)
- Choi et al., Diabetes Obes Metab, 2026. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/42608327/)
- Rolls et al., J Am Diet Assoc, 2004. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/15389416/)
- Roe et al., Appetite, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22008705/)

## Вредна ли лапша быстрого приготовления?

Главное в лапше быстрого приготовления — соль: в пачке бывает от трети до почти всей дневной нормы. Белка и клетчатки в ней мало. В корейском наблюдении у женщин, которые ели её дважды в неделю и чаще, чаще встречались лишний вес на животе, высокие сахар и давление, но причину так не доказать. Обычно она выходит сытнее и менее солёной, если положить половину приправы, не допивать бульон и добавить яйцо и овощи.

Проверено: 25.12.2026.

Справочники для населения:
- Keck Medicine of USC, США: [Is Your Ramen Ruining Your Health?](https://www.keckmedicine.org/blog/is-your-ramen-ruining-your-health/)
- NorthShore, США: [Healthy Ways to Elevate Your Ramen](https://www.northshore.org/healthy-you/healthy-ways-to-elevate-your-ramen)
- ВОЗ, международная: [Sodium reduction](https://www.who.int/news-room/fact-sheets/detail/sodium-reduction)
Научные источники:
- Farrand et al., Nutrients, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28621720/)
- Shin et al., J Nutr, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24966409/)

## Почему не получается уснуть, когда нет сил? · вопрос о здоровье

Тело может быть уставшим, а мозг ещё насторожен, например после напряжённого дня или позднего кофе. И чем больше стараться уснуть, тем труднее это выходит. Обычно помогают 15–20 минут тихих дел при слабом свете, прохладная тёмная комната, телефон и часы подальше. Если сон не идёт минут двадцать, лучше встать и вернуться, когда потянет. Если так часто, об этом говорят врачу: бессонницу хорошо лечат и без таблеток.

Проверено: 25.12.2026.

Справочники для населения:
- Cleveland Clinic, США: [Overtired](https://health.clevelandclinic.org/overtired)
Научные источники:
- American Academy of Sleep Medicine. Healthy Sleep Habits. sleepeducation.org, 2020. [Ссылка](https://sleepeducation.org/healthy-sleep/healthy-sleep-habits/)

## Помогает ли музыка успокоиться?

Музыка обычно помогает: в сводке 104 опытов от неё становились ниже и напряжение, и пульс. Правда, сразу после сильного стресса заметной пользы исследователи не нашли. Одного лучшего жанра нет, многое зависит от того, кто её выбирает, поэтому чаще берут спокойную знакомую музыку, которая нравится самому. Перед сном её включают негромко.

Проверено: 25.12.2026.

Научные источники:
- de Witte et al., Health Psychol Rev, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/31167611/)
- Adiasto et al., PLoS One, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35714120/)

## Музыка во время работы: помогает или мешает?

Песни со словами обычно мешают, когда нужно читать, писать или запоминать. В опыте со студентами так и вышло, а спокойная музыка без слов не мешала, но и не помогала. В сводке 65 исследований чтению немного мешал любой фон, сильнее всего речь и песни. Поэтому для сложной работы обычно пробуют тишину или музыку без слов и смотрят, с чем дело идёт легче.

Проверено: 25.12.2026.

Научные источники:
- Souza & Leal Barbosa, J Cogn, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37152835/)
- Vasilev et al., Perspect Psychol Sci, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29958067/)

## Как остановиться, когда работа затягивает допоздна?

Остановиться легче, когда ясно, что дело не потеряется. Обычно помогает за несколько минут до конца записать, на чём всё остановилось и каким будет первый шаг завтра: в опытах после такого плана незаконченное дело меньше лезло в голову, а со списком дел люди быстрее засыпали. Ещё помогают будильник на конец работы, один и тот же жест в конце дня, например убрать ноутбук, и тихий час перед сном.

Проверено: 25.12.2026.

Научные источники:
- Masicampo & Baumeister. J Pers Soc Psychol, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21688924/)
- Scullin et al., J Exp Psychol Gen, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29058942/)
- Karabinski et al., J Occup Health Psychol, 2021. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/34096763/)

## Чем напряжение отличается от тревоги? · вопрос о здоровье · нужна проверка специалистом

Напряжение обычно связано с понятной причиной: работа, спор, срок, и слабеет, когда она проходит. Тревога может держаться и без причины, в ожидании плохого. В теле они похожи: сжатые плечи, частый пульс, ощущение моторчика внутри, плохой сон. И там, и там обычно помогают движение, спокойное ровное дыхание, сон и меньше кофе. Если так почти каждый день и справляться трудно, с этим идут к врачу или психологу.

Проверено: 25.12.2026.

Справочники для населения:
- American Psychological Association (APA), США: [What's the difference between stress and anxiety?](https://www.apa.org/topics/stress/anxiety-difference)
- NHS, Великобритания: [Breathing exercises for stress](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/breathing-exercises-for-stress/)
- NHS, Великобритания: [10 stress busters (Tips to reduce stress)](https://www.nhs.uk/mental-health/self-help/guides-tools-and-activities/tips-to-reduce-stress/)

## Нужен ли солнцезащитный крем зимой и в пасмурный день?

Крем от солнца нужен по УФ-индексу, его показывает прогноз погоды: ВОЗ советует защищать кожу, когда он 3 и выше. Зимой индекс обычно ниже, и тогда можно обойтись. Но в горах и на снегу крем берут: с высотой лучи сильнее, а снег их отражает. Облака ослабляют ультрафиолет, но не убирают, поэтому летом обгореть можно и в пасмурный день. NHS советует SPF не ниже 30 и обновлять крем каждые два часа.

Проверено: 25.12.2026.

Справочники для населения:
- ВОЗ, международная: [Ultraviolet radiation](https://www.who.int/news-room/fact-sheets/detail/ultraviolet-radiation)
- ВОЗ, международная: [Radiation: The ultraviolet (UV) index](https://www.who.int/news-room/questions-and-answers/item/radiation-the-ultraviolet-(uv)-index)
- NHS, Великобритания: [Sunscreen and sun safety](https://www.nhs.uk/live-well/seasonal-health/sunscreen-and-sun-safety/)
- MedlinePlus Magazine (NIH), США: [Sunscreen in the winter](https://magazine.medlineplus.gov/article/sunscreen-in-the-winter)
- BfS, Германия: [What is the UV index?](https://www.bfs.de/EN/topics/opt/uv/index/introduction/introduction.html)

## Что значат цифры на тренажёре и как перевести их в килограммы?

Цифры на блоках тренажёра у всех производителей разные: это могут быть килограммы, фунты или просто номера плиток. Из-за блоков и рычагов 20 кг на стопке часто ощущаются как 10, а у некоторых тренажёров на наклейке уже написана та нагрузка, что в руках. Поэтому тренажёры между собой и со штангой не сравнивают, а записывают цифру этого тренажёра и следят, растёт ли она. Фунты в килограммы переводят делением на 2,2. На уличных тренажёрах грузом служит вес тела, и прибавляют повторы и подходы.

Проверено: 26.12.2026.

Справочники для населения:
- Life Fitness, США: [Cybex Bravo & Jungle Gym weight plate stickers](https://support.lifefitness.com/hc/en-us/articles/360036927234-Cybex-Bravo-Jungle-Gym-weight-plate-stickers)
- REP Fitness, США: [What Do Cable Ratios Mean and Why Is That Important?](https://repfitness.com/blogs/guides/what-do-cable-ratios-mean-and-why-is-that-important)
- Chartered Society of Physiotherapy, Великобритания: [Strengthening exercises using an outdoor gym](https://www.csp.org.uk/node/1328482)

## Как научиться отжиматься на брусьях?

К брусьям обычно идут через упражнения полегче: отжимания от пола, потом брусья с резинкой или в тренажёре с противовесом, потом медленное опускание вниз. Опускаются примерно до прямого угла в локтях, не глубже, чем удобно плечам. Единой нормы для новичка нет: чаще делают 2–3 подхода по столько раз, чтобы оставалась пара повторов в запасе. Если болит плечо или локоть, упражнение меняют, например на жим. ACE считает брусья подходящими не всем именно из-за нагрузки на плечи.

Проверено: 25.12.2026.

Справочники для населения:
- E3 Rehab, США: [How to Perform Dips](https://e3rehab.com/how-to-perform-dips/)
- American Council on Exercise (ACE), США: [Follow-up Q & A: Dangerous Dips](https://www.acefitness.org/certifiednewsarticle/1657/follow-up-q-and-a-dangerous-dips/)
- Hospital for Special Surgery (HSS), США: [Pain with triceps dips? Here's what your body is trying to tell you](https://news.hss.edu/pain-with-triceps-dips-heres-what-your-body-is-trying-to-tell-you/)
Научные источники:
- McKenzie et al., Int J Environ Res Public Health, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36293792/)

## Какой пульс бывает на силовой тренировке? · вопрос о здоровье

На силовой тренировке пульс обычно скачет: в подходе поднимается, в отдыхе падает. В опыте с тренированными людьми он был в среднем 113 ударов с отдыхом по три минуты и 129 с отдыхом по полминуты. Так что 110–130 для такой тренировки обычное дело, а у кого-то бывает и больше. Цифра здесь не цель: важнее вес и повторы. Если болит в груди, темнеет в глазах или сердце бьётся неровно, останавливаются и зовут на помощь.

Проверено: 25.12.2026.

Справочники для населения:
- American Heart Association (AHA), США: [Target Heart Rates Chart](https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/target-heart-rates)
Научные источники:
- Alcaraz et al., J Strength Cond Res, 2008. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/18438256/)

## Как брать лекарства в поездку? · вопрос о здоровье · нужна проверка специалистом

Лекарства в поездку берут с запасом на случай задержки, в заводских упаковках и в ручной клади: багаж может потеряться. Рядом кладут копию рецепта с международным названием вещества: по нему за границей поймут, что нужно. Какие лекарства можно ввозить, заранее узнают в посольстве, в том числе страны пересадки. Если часовой пояс другой, таблетки принимают через столько же часов, сколько обычно, а не по местным часам. План на долгий перелёт заранее обсуждают с врачом.

Проверено: 25.12.2026.

Справочники для населения:
- CDC, США: [Traveling Abroad with Medicine](https://wwwnc.cdc.gov/travel/page/travel-abroad-with-medicine)

## Почему в спешке легко споткнуться?

Спешка и отвлечение, например телефон на ходу, стоят в списке причин падений у британской службы безопасности труда HSE. Служба WorkSafe в Квинсленде (Австралия) добавляет занятые руки: на лестнице нечем взяться за перила. Поэтому обычно помогают несколько минут запаса, свободная рука для перил и телефон в кармане. Если уже было падение или беспокоит равновесие, NHS советует показаться врачу.

Проверено: 25.12.2026.

Справочники для населения:
- Health and Safety Executive (HSE), Великобритания: [People or human factors](https://www.hse.gov.uk/slips/human-factors.htm)
- WorkSafe Queensland, Австралия: [People and activity](https://worksafe.qld.gov.au/safety-and-prevention/hazards/workplace-hazards/slips-trips-and-falls/people-and-activity)
- NHS, Великобритания: [Falls](https://www.nhs.uk/conditions/falls/)

## Какие признаки у нехватки магния? · вопрос о здоровье · нужна проверка специалистом

Нехватка магния сначала незаметна, а её признаки, усталость, слабость, тошнота и плохой аппетит, бывают и от многих других причин. У здоровых людей такое случается редко, пишет американский институт здоровья NIH: почки придерживают магний, когда его мало. Чаще его не хватает при болезнях кишечника, диабете 2 типа, долгой привычке к алкоголю и в пожилом возрасте. Обычный анализ крови показывает не всё, потому что почти весь магний хранится в костях и клетках. Поэтому сдавать ли его и что он значит, решают с врачом.

Проверено: 25.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Magnesium: Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/magnesium-consumer/)
- NIH Office of Dietary Supplements, США: [Magnesium: Fact Sheet for Health Professionals](https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/)

## Лишняя таблетка или двойная доза по ошибке: что делать? · вопрос о здоровье · нужна проверка специалистом

Одна лишняя таблетка или двойная доза часто обходится без последствий, но это зависит от лекарства, а вред бывает заметен не сразу. Поэтому обычно не ждут, а сразу звонят в аптеку, врачу или в центр по отравлениям: называют лекарство, сколько и когда принято, и спрашивают о следующем приёме. Особенно это важно с лекарствами для сердца, от давления, диабета и депрессии, для разжижения крови, с литием, метотрексатом, снотворными и сильными обезболивающими. Рвоту не вызывают, упаковку держат под рукой. Если трудно дышать, человека не разбудить, начались судороги, таблеток было много, их принял ребёнок или дозвониться некуда, звонят 112.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [Poisoning](https://www.nhs.uk/conditions/poisoning/)
- Poison Control, США: [Double dosing: What to do if you take too much](https://www.poison.org/articles/medication-errors-double-dosing)
- Banner Health, США: [Medication Mistakes You Might Be Making (And How to Fix Them)](https://www.bannerhealth.com/healthcareblog/advise-me/common-medication-mistakes-and-ways-to-fix-them)
- gesund.bund.de (Минздрав Германии), Германия: [Erste Hilfe bei Vergiftungen](https://gesund.bund.de/erste-hilfe-bei-vergiftungen)
- NHS, Великобритания: [Omeprazole: a medicine to treat heartburn and indigestion](https://www.nhs.uk/medicines/omeprazole/)
- NHS, Великобритания: [Apixaban: medicine used to prevent blood clots](https://www.nhs.uk/medicines/apixaban/)
- NHS, Великобритания: [Lithium: a medicine for mania, depression and bipolar disorder](https://www.nhs.uk/medicines/lithium/)
- NHS, Великобритания: [Methotrexate: a medicine to treat autoimmune conditions and cancer](https://www.nhs.uk/medicines/methotrexate/)
- NHS, Великобритания: [Zopiclone: a medicine used to treat insomnia](https://www.nhs.uk/medicines/zopiclone/)
Научные источники:
- Hodges et al., Clinical Toxicology, 2018. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28691871/)
- Taylor et al., Australian and New Zealand Journal of Public Health, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19689602/)

## Когда можно принять ещё одну таблетку и сколько их можно в день? · вопрос о здоровье · нужна проверка специалистом

Сколько таблеток принимают за раз, какой нужен перерыв и сколько можно за день, написано в инструкции: у каждого лекарства это своё. Раньше этого срока и сверх дневного предела новую таблетку обычно не принимают, даже если боль или жар не прошли. Одно и то же вещество бывает в разных упаковках: например, парацетамол есть и во многих средствах от простуды. Поэтому смотрят на состав, чтобы случайно не принять вдвое больше. Обезболивающие без врача обычно пьют лишь несколько дней. Если инструкции нет или лекарство не помогает, спрашивают фармацевта или врача.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [Paracetamol for adults: painkiller for pain and high temperature](https://www.nhs.uk/medicines/paracetamol-for-adults/)
- gesundheitsinformation.de (IQWiG), Германия: [Rezeptfreie Schmerzmittel sicher anwenden](https://www.gesundheitsinformation.de/rezeptfreie-schmerzmittel-sicher-anwenden.html)
- FDA, США: [Medicines In My Home: Know Your Medicines for Colds, Fever, and Pain](https://www.fda.gov/media/78625/download)

## Пропущен укол, снотворное или лекарство раз в неделю: что делать? · вопрос о здоровье · нужна проверка специалистом

Для уколов, снотворных и лекарств, которые принимают раз в неделю, порядок свой: правило «выпить, как только вспомнили» подходит им не всегда. Снотворное среди ночи обычно уже не пьют и ждут следующего вечера. Как быть с пропущенным инсулином, заранее решают с врачом, а сутки после пропуска сахар проверяют чаще обычного. Лекарство раз в неделю иногда принимают с опозданием в день-два и больше: срок есть в инструкции. Двойную дозу не берут. Если порядок неясен или пропусков было несколько, в тот же день спрашивают врача или фармацевта. Если после пропуска инсулина сильно хочется пить, тошнит или клонит в сон, нужна срочная помощь.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insulin: a medicine to manage types 1 and 2 diabetes, and gestational diabetes](https://www.nhs.uk/medicines/insulin/)
- Diabetes.co.uk, Великобритания: [Missing Insulin Injections - What To Do & Late Injections](https://www.diabetes.co.uk/insulin/missing-insulin-injection.html)
- NHS, Великобритания: [Zopiclone: a medicine used to treat insomnia](https://www.nhs.uk/medicines/zopiclone/)
- MedlinePlus (National Library of Medicine), США: [Eszopiclone](https://medlineplus.gov/druginfo/meds/a605009.html)
- NHS, Великобритания: [Methotrexate: a medicine to treat autoimmune conditions and cancer](https://www.nhs.uk/medicines/methotrexate/)
- NHS, Великобритания: [Semaglutide: a medicine to manage type 2 diabetes or treat obesity](https://www.nhs.uk/medicines/semaglutide/)
- NHS, Великобритания: [Diabetic ketoacidosis](https://www.nhs.uk/conditions/diabetic-ketoacidosis/)

## Пропущена противозачаточная таблетка: что делать? · вопрос о здоровье · нужна проверка специалистом

Что делать с пропущенной противозачаточной таблеткой, зависит от её вида, числа пропусков и недели упаковки: точный порядок есть в инструкции, его подскажет и фармацевт. Одну забытую обычно пьют, как только вспомнили, даже если в этот день выходит две. У мини-пили допустимое опоздание короче, иногда всего три часа. Если пропущены две и больше, защита может не сработать: пьют последнюю забытую и семь дней добавляют презерватив. Если секс без защиты уже был, ещё три-пять дней помогает экстренная контрацепция, и чем раньше, тем лучше: о ней спрашивают фармацевта или врача. Лишняя таблетка обычно не вредит, может немного тошнить.

Проверено: 28.12.2026.

Справочники для населения:
- NHS, Великобритания: [What to do if you miss a combined pill or take an extra one](https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/missed-or-extra-pill/)
- NHS, Великобритания: [What to do if you miss a progestogen-only pill or take an extra one](https://www.nhs.uk/contraception/methods-of-contraception/progestogen-only-pill/missed-or-extra-pill/)
- CDC, США: [Recommended Actions After Late or Missed Combined Oral Contraceptives](https://www.cdc.gov/contraception/media/pdfs/2024/07/recommended-action-late-missed-contraception-508.pdf)
- CDC, США: [Progestin-Only Pills (U.S. Selected Practice Recommendations for Contraceptive Use, 2024)](https://www.cdc.gov/contraception/hcp/usspr/progestin-only-pills.html)
- familienplanung.de (BIÖG), Германия: [Die Minipille](https://www.familienplanung.de/verhuetung/verhuetungsmethoden/minipille/)
- NHS, Великобритания: [Emergency contraception](https://www.nhs.uk/contraception/emergency-contraception/)

## Вырвало после таблетки: пить ещё раз? · вопрос о здоровье · нужна проверка специалистом

После рвоты таблетку пьют ещё раз не всегда: часть лекарства могла уже подействовать, и выйдет двойная доза. Обычно смотрят на время. Если вырвало в первые 15–30 минут или таблетка видна целиком, приём повторяют, когда станет легче. Если прошёл час и больше, ждут следующего приёма. Между этими сроками спрашивают фармацевта или врача. Лекарства для сердца, от диабета, судорог, для разжижения крови и снотворные без их совета не повторяют: лишняя доза здесь опаснее. У противозачаточных таблеток срок свой, от двух до четырёх часов, он есть в инструкции. Если вырвало и второй раз, больше не повторяют и звонят врачу.

Проверено: 28.12.2026.

Справочники для населения:
- Medicines for Children (RCPCH, NPPG, WellChild), Великобритания: [Ampicillin for infection](https://www.medicinesforchildren.org.uk/medicines/ampicillin-for-infection/)
- TRC Healthcare, Pharmacist’s Letter, США: [Answer Questions About Redosing Meds After Vomiting](https://pharmacist.therapeuticresearch.com/Content/Articles/PL/2024/Nov/Answer-Questions-About-Redosing-Meds-After-Vomiting)
- PTAheute (Deutscher Apotheker Verlag), Германия: [Erbrechen nach Medikamentengabe: Was tun?](https://www.ptaheute.de/aktuelles/2025/10/27/erbrechen-nach-medikamentengabe-was-tun)
- NHS, Великобритания: [What to do if you’re sick or have diarrhoea when taking the combined pill](https://www.nhs.uk/contraception/methods-of-contraception/combined-pill/sickness-or-diarrhoea/)
- NHS, Великобритания: [What to do if you’re sick or have diarrhoea when taking the progestogen-only pill](https://www.nhs.uk/contraception/methods-of-contraception/progestogen-only-pill/sickness-or-diarrhoea/)
- familienplanung.de (BIÖG), Германия: [Die Pille](https://www.familienplanung.de/verhuetung/verhuetungsmethoden/pille/)
Научные источники:
- Kendrick et al., Can J Hosp Pharm, 2012. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22783030/)
