# База знаний ботов Amurio · 1.3 · 23.12.2026

Общая для Day, Meal и Sport: как связаны сон, еда, тренировки, вода, вес и самочувствие. Решение Астамура 21.12.2026.
У каждого ответа есть дата проверки (поле `checked`). Перепроверил ответ по источникам — поставь новую дату. Ответ общий: без «тебе нужно» и без приказов (22.12.2026).
Ответы написаны своими словами. Основа — справочники для населения: госорганы здравоохранения разных стран и подведомственные им учреждения, профилактика страховых компаний. Научные обзоры и позиции профессиональных обществ — подкрепление и цифры. Чужие тексты не копировались.
Бот берёт один, самый подходящий к вопросу ответ (`shared/happy-knowledge.js`). На «откуда это?» после ответа называет его источники. С включённым Amurio из пяти похожих ответов нужный выбирает Haiku: `bot-libraries/knowledge/haiku/`.
Ответы о настроении, стрессе и самочувствии с пометкой «нужна проверка специалистом» ждут проверки психолога или врача. Тревожные фразы («не хочется жить», «мне очень плохо, помогите») справочного ответа не получают: только текст помощи с номером экстренной службы по стране.
Вопрос о здоровье с симптомами или лекарствами (пометка «вопрос о здоровье») — ответ общий, и в нём есть врач: человек спросил сам. Острые признаки на нагрузке — текст безопасности с номером скорой по стране.

Правится `knowledge-ru.json`, потом `python3 bot-libraries/knowledge/build.py` (пишет `shared/happy-knowledge-ru.js` и этот файл). Проверка: `node scripts/check-knowledge.mjs`.
Живые вопросы и верная карточка к каждому — `search-ru.json`: без Haiku их находит поиск телефона по полям `need` (что должно быть в вопросе, нужны слова из всех групп сразу) и `not` (при каких словах карточка молчит). Группе в `need` нельзя повторять соседнюю: одного слова хватит на обе, и карточка ответит на чужой вопрос. Добавил карточку, и она перехватила чужой вопрос — сузить эти поля. Она подходит точнее — поправить номер в `search-ru.json`. Проверка спрашивает и со знаком вопроса, и без него: диктовка его не ставит.
О ком спрашивают: карточка с нормой взрослого молчит, когда спрашивают для ребёнка, беременной или кормящей (группы `KID_ASK`, `PREG`, `NURSING` в `not`). «Из-за ребёнка сплю пять часов» — вопрос о себе, на него отвечает обычная карточка.
О чём спрашивают: норма на день молчит и на «сколько белка в яйце», это состав продукта. Спросили о добавке, алкоголе или голодании вместе с лекарством (группы `MEDS` и `DRUGS`) — отвечает карточка о лекарствах, там есть врач. При болезни (группа `ILL`) обычные карточки молчат.
Новая карточка, в которой нет врача: в `not` все пять групп — `KID_ASK`, `PREG`, `NURSING`, `DRUGS`, `ILL`. По ним же телефон проверяет выбор Haiku (`adultOnly` в `shared/happy-knowledge.js`): норму здорового взрослого он в таком вопросе не покажет, а отправит к врачу. Группу убирают, только когда карточка сама об этом говорит («сколько кофе можно беременной»).

Темы: сон, самочувствие (настроение, тревожность, энергия, фокус), день и режим, питание (калории, белок, углеводы, сахар, вода, кофеин, алкоголь, голодание), добавки, тренировки, вес; 14 связей между ними.

## Как недосып влияет на тренировку?

После короткой ночи результат в среднем падает примерно на 7–8 %. Сильнее всего страдают выносливость, сложные по технике движения и ощущение тяжести нагрузки: тот же вес кажется тяжелее. На максимальную силу в одном простом подходе одна плохая ночь влияет слабо, а несколько коротких ночей подряд снижают и её.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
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

## Мешает ли вечерняя тренировка заснуть?

Умеренная вечерняя тренировка в среднем сну не мешает. Исключение — интенсивная нагрузка, законченная меньше чем за час до сна: засыпание может стать дольше, а сон короче. NHS при бессоннице советует не тренироваться в последние 4 часа перед сном.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/)
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/) — подтверждает частично
- DAK (страховая), Германия: [Schlaf dich fit](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/schlaf-dich-fit-_14182) — подтверждает частично
Научные источники:
- Stutz J et al. Effects of Evening Exercise on Sleep in Healthy Participants: A Systematic Review and Meta-Analysis. Sports Medicine, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30374942/)

## Улучшают ли тренировки сон?

Да, регулярная активность немного ускоряет засыпание, чуть удлиняет сон и улучшает его качество. Небольшой эффект бывает уже после одной тренировки, но устойчивее он при регулярных занятиях. Вечерняя прогулка тоже считается: лёгкая нагрузка сну обычно не мешает.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- ВОЗ, международная: [Physical activity (fact sheet)](https://www.who.int/news-room/fact-sheets/detail/physical-activity)
- AOK (страховая), Германия: [Schlechter Schlaf nach Sport: Wann Training die Nachtruhe stört](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlechter-schlaf-nach-sport-wann-training-die-nachtruhe-stoert/)
Научные источники:
- Kredlow MA et al. The effects of physical activity on sleep: a meta-analytic review. Journal of Behavioral Medicine, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25596964/)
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
- AOK (страховая), Германия: [Powernap: Nickerchen für mehr Energie bei der Arbeit](https://www.aok.de/fk/betriebliche-gesundheit/gesunde-pausen-und-erholungsfaehigkeit/powernap-nickerchen-fuer-mehr-energie-bei-der-arbeit/)
- DAK (страховая), Германия: [Mittagstief: Was gegen die Müdigkeit nach dem Essen hilft](https://www.dak.de/dak/gesundheit/familie-leben/arbeiten/mittagstief_224176)
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/) — подтверждает частично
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

## Бессонница неделями на фоне тренировок · вопрос о здоровье

Стойкая бессонница при больших нагрузках бывает признаком перегрузки, когда восстановление не успевает за тренировками. Если это держится неделями, это вопрос к врачу: он поможет найти причину. Я могу показать твои записи сна и тренировок за этот период.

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

## За сколько часов до сна ужинать?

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

## Углеводы на ужин мешают сну?

Данные смешанные и слабые. В части исследований углеводная еда за несколько часов до сна немного ускоряла засыпание, а в других рацион с большим количеством сахара был связан с более поверхностным сном. Справочники советуют в первую очередь не есть большую порцию прямо перед сном.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Barmer (страховая), Германия: [Essen vor dem Schlafen](https://www.barmer.de/gesundheit-verstehen/leben/schlaf/essen-vor-dem-schlafen-1494222) — подтверждает частично
Научные источники:
- St-Onge MP et al. Fiber and Saturated Fat Are Associated with Sleep Arousals and Slow Wave Sleep. Journal of Clinical Sleep Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26156950/)

## Есть ли кофеин в чае, коле и шоколаде?

Есть. В чашке кофе 200 мл около 90 мг кофеина, а в большой кружке бывает 150–250 мг. Чашка чёрного чая — примерно 40–50 мг, банка колы 330 мл — 30–40 мг, 100 г тёмного шоколада — 50–80 мг. Вечером сну мешает сумма из всех источников.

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

## Изжога ночью после ужина · вопрос о здоровье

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

Частые причины: сон прерывистый, даже если пробуждения не запоминаются; будильник поднял из глубокого сна; алкоголь или поздний кофеин; разное время отхода ко сну. Вялость в первые 15–30 минут после подъёма — нормальная сонная инерция, она проходит сама. Разбитость, которая держится весь день неделями, к инерции уже не относится, у неё бывают другие причины.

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

Частично. Сон в выходные уменьшает сонливость, но в эксперименте не отменил последствий недосыпа в будни для обмена веществ. Доспать в выходные 1–2 часа эксперты считают полезным при недосыпе, а более сильный сдвиг сбивает внутренние часы, как перелёт.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NIH, США: [Weekend catch-up can't counter chronic sleep deprivation](https://www.nih.gov/news-events/nih-research-matters/weekend-catch-cant-counter-chronic-sleep-deprivation)
Научные источники:
- Depner CM et al. Ad libitum Weekend Recovery Sleep Fails to Prevent Metabolic Dysregulation during a Repeating Pattern of Insufficient Sleep and Weekend Recovery Sleep. Current Biology, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30827911/)
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)

## Что важнее: длительность сна или режим?

Важно и то и другое. В большом наблюдательном исследовании регулярность сна предсказывала риск ранней смерти даже сильнее, чем длительность. Постоянное время отхода ко сну и подъёма поддерживает внутренние часы, поэтому засыпать и просыпаться обычно легче.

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

## Храп и остановки дыхания во сне · вопрос о здоровье

Громкий храп с паузами в дыхании и сильная сонливость днём — частые признаки апноэ сна. Это вопрос к врачу: его можно проверить и лечить. Лишний вес и алкоголь вечером усиливают апноэ.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Obstructive sleep apnoea](https://www.nhs.uk/conditions/obstructive-sleep-apnoea)
Научные источники:
- Peppard PE et al. Longitudinal study of moderate weight change and sleep-disordered breathing. JAMA, 2000. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/11122588/)

## Бессонница и подавленное настроение · вопрос о здоровье

Бессонница примерно вдвое повышает риск подавленного настроения, а улучшение сна в исследованиях уменьшало тревогу и подавленность. Если плохой сон и настроение держатся неделями, это повод поговорить с врачом. Если становится совсем тяжело, можно сразу позвонить в службу помощи.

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

Проверено: 21.12.2026.

Научные источники:
- Herrmann SD et al. 2024 Adult Compendium of Physical Activities: A third update of the energy costs of human activities. Journal of Sport and Health Science, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/38242596/)

## Когда правильно взвешиваться?

Самые сравнимые цифры даёт взвешивание утром, после туалета, до еды и питья, в одинаковой одежде. Вес в течение дня гуляет на 1–2 кг из-за воды и еды, поэтому сравнивать лучше средний вес за неделю, а не отдельные дни.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- NHS England, Великобритания: [How to record your weight](https://www.england.nhs.uk/long-read/how-to-record-your-weight/) — подтверждает частично
Научные источники:
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Может ли долгий сон мешать худеть?

Данные спорные. В наблюдениях и слишком короткий, и регулярно очень долгий сон, больше 9–10 часов, связаны с лишним весом и худшим здоровьем, но что тут причина, а что следствие, пока не ясно. В экспериментах вес чаще мешает сбрасывать именно недосып.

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

## Вес растёт, плохой сон и усталость · вопрос о здоровье

Набор веса вместе с плохим сном и постоянной усталостью без понятной причины — повод начать с терапевта: он решит, какие анализы и каких специалистов нужно. Я могу собрать твои записи веса, сна и самочувствия за последние недели, чтобы показать врачу.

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

Можно, если самочувствие нормальное. На тренировках короче часа разницы в результате почти нет, на долгих выносливых еда перед ними помогает. Больше жира натощак во время тренировки сгорает, но за сутки при равных калориях потеря жира одинаковая.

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

Можно, но лучше всего получается у новичков, у людей с лишним жиром и после перерыва в тренировках: при силовых нагрузках, большом белке и небольшом дефиците. У опытных это идёт медленно. Вес на весах при этом может стоять, а замеры меняться.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- DAK (страховая), Германия: [Wie funktioniert Muskelaufbau und Fettabbau?](https://www.dak.de/dak/gesundheit/bewegung-und-sport/sport-fakten-wissen/wie-funktioniert-muskelaufbau-und-fettabbau-_20350) — подтверждает частично
Научные источники:
- Barakat C et al. Body Recomposition: Can Trained Individuals Build Muscle and Lose Fat at the Same Time? Strength and Conditioning Journal, 2020. [Ссылка](https://doi.org/10.1519/SSC.0000000000000584)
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

Да, кофеин немного улучшает выносливость и в меньшей степени силу. В исследованиях работают 3–6 мг на кг веса примерно за час до нагрузки, а дозы выше дают больше побочных эффектов без прибавки пользы. При этом EFSA считает безопасной разовую дозу до 200 мг (около 3 мг на кг), так что верх диапазона выше этого ориентира. Для сна важно, что кофеин действует ещё много часов.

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

## Тошнота, головокружение, боль в груди на тренировке · острые признаки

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

Да, кофеин может вызывать нервозность, тревогу и сердцебиение — чаще при дозах выше 400 мг в день (около 4 чашек фильтр-кофе по 200 мл) или больше 200 мг за раз. Чувствительность у людей очень разная, у некоторых это бывает и от меньших доз. Резкий отказ от привычного кофе тоже может дать головную боль и вялость: обычно они начинаются через 12–24 часа и длятся от 2 до 9 дней.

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

Да. Потеря воды уже на 1–2 % веса тела связана с усталостью, головной болью и худшим настроением. После тренировки, особенно в жару, голова может болеть в том числе из-за потери жидкости. Если причина в этом, обычно становится легче после воды и отдыха.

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

Исследования спорят. В наблюдениях люди, которые завтракают, реже имеют лишний вес, поэтому многие государственные справочники советуют завтрак не пропускать. В экспериментах же завтрак на вес почти не влиял. Если без завтрака голод и рассеянность к обеду мешают, завтрак с белком помогает.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Breakfast](https://www.betterhealth.vic.gov.au/health/healthyliving/breakfast) — подтверждает частично
Научные источники:
- Sievert K et al. Effect of breakfast on weight and energy intake: systematic review and meta-analysis of randomised controlled trials. BMJ, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30700403/)
- Leidy HJ et al. The role of protein in weight loss and maintenance. American Journal of Clinical Nutrition, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/25926512/)

## Почему вечером тянет на сладкое?

Частые причины: мало еды и белка днём, недосып, усталость и стресс, а ещё привычка. Когда днём было мало белка и клетчатки, вечерний голод сильнее. Тяга обычно слабеет, если днём есть регулярно и спать достаточно.

Проверено: 21.12.2026.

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

## Слабость, дрожь или головокружение после еды · вопрос о здоровье

Такие ощущения после еды бывают при резких колебаниях сахара в крови и при других причинах. Если это повторяется, начать стоит с терапевта: он решит, что проверить. Если сейчас сильная слабость или почти теряешь сознание, лучше сразу вызвать помощь.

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

Часто используют правило «выше шеи»: при насморке и лёгкой боли в горле без температуры допустима лёгкая нагрузка. При температуре, ломоте в мышцах, кашле с мокротой, боли в груди или расстройстве желудка тренировки откладывают. Это экспертное правило, а не строгий закон: если нагрузка даётся тяжелее обычного, лучше снизить её.

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- TK (страховая), Германия: [Sport bei Erkältung: ja oder nein?](https://www.tk.de/techniker/krankheit-und-behandlungen/erkrankungen/behandlungen-und-medizin/infektionen/sport-bei-erkaeltung-ja-oder-nein-2194154)
- HCF (страховая), Австралия: [Exercising when sick](https://www.hcf.com.au/health-agenda/body-mind/physical-health/exercising-when-sick)
Научные источники:
- Schwellnus M et al. How much is too much? (Part 2) International Olympic Committee consensus statement on load in sport and risk of illness. British Journal of Sports Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27535991/)
- Weidner TG et al. Effect of a rhinovirus-caused upper respiratory illness on pulmonary function test and exercise responses. Medicine & Science in Sports & Exercise, 1997. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/9140895/)

## Идти ли на тренировку, если нет сил и мотивации?

Короткая лёгкая тренировка часто улучшает настроение и бодрость уже по ходу, а регулярные занятия снижают общую усталость. Но если сил нет несколько дней подряд вместе с падением результатов и плохим сном, это может быть признаком перегрузки, и тогда нужен отдых. Решение за тобой.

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

## Как возвращаться к тренировкам после болезни? · вопрос о здоровье

К тренировкам обычно возвращаются, когда прошли температура и основные симптомы, и делают это постепенно: первые занятия заметно легче и короче привычных, дальше нагрузку прибавляют по самочувствию. После тяжёлой болезни, ковида или если были боль в груди, одышка или сильное сердцебиение, возврат лучше обсудить с врачом.

Проверено: 21.12.2026.

Справочники для населения:
- Healthdirect Australia, Австралия: [When to safely return to exercise after having COVID-19](https://about.healthdirect.gov.au/news/when-to-safely-return-to-exercise-after-having-covid-19)
- DAK-Gesundheit, Германия: [Topfit nach der Trainingspause](https://www.dak.de/dak/gesundheit/bewegung-und-sport/regeneration/topfit-nach-der-trainingspause-_14226) — подтверждает частично
Научные источники:
- Schwellnus M et al. How much is too much? (Part 2) International Olympic Committee consensus statement on load in sport and risk of illness. British Journal of Sports Medicine, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27535991/)

## Даёт ли утренняя тренировка энергию на день?

Умеренная нагрузка улучшает настроение и внимание на час-два после неё, а не на весь день, и это работает в любое время суток. Сразу после пробуждения температура тела ниже, а сила в среднем чуть меньше, чем ближе к вечеру, поэтому утром обычно помогает разминка подольше. При регулярных утренних тренировках тело привыкает, и разница сглаживается.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- CDC, США: [Benefits of Physical Activity](https://www.cdc.gov/physical-activity-basics/benefits/) — подтверждает частично
Научные источники:
- Basso JC, Suzuki WA. The Effects of Acute Exercise on Mood, Cognition, Neurophysiology, and Neurochemical Pathways: A Review. Brain Plasticity, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/29765853/)
- Grgic J et al. The effects of time of day-specific resistance training on adaptations in skeletal muscle hypertrophy and muscle strength: A systematic review and meta-analysis. Chronobiology International, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30704301/)

## Сколько нужно двигаться в день?

ВОЗ советует взрослым 150–300 минут умеренной или 75–150 минут интенсивной активности в неделю и силовые упражнения не реже 2 дней в неделю. Любое движение лучше, чем ничего. По шагам в наблюдениях риск смерти снижается примерно до 8–10 тысяч в день у людей младше 60 лет и до 6–8 тысяч у старших.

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

Частые причины: вода задерживается и маскирует потерю жира неделю-две; с меньшим весом тело тратит меньше энергии, и прежний дефицит сокращается; съеденное и сожжённое оценивается неточно. В начале тренировок мышцы удерживают больше воды. Смотреть лучше на средний вес за 2–3 недели и на замеры.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- Diabetes Victoria (некоммерческая организация), Австралия: [Why weight loss plateaus happen and what to do about it](https://www.diabetesvic.org.au/member-articles/why-weight-loss-plateaus-happen-and-what-to-do-about-it/)
Научные источники:
- Hall KD et al. Quantification of the effect of energy imbalance on bodyweight. The Lancet, 2011. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/21872751/)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## Почему вес скачет на 1–2 кг за день?

Это вода, соль, содержимое кишечника и запасы углеводов: каждый грамм гликогена удерживает 3–4 г воды. После солёного, углеводов или алкоголя вес растёт, а жир за день не меняется. Поэтому сравнивают средний вес за неделю.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- NHS Grampian, Великобритания: [Weight fluctuation](https://nhsgrampian.org/service-hub/eating-disorder-mcn/patients--carers/anorexia---further-information/weight-fluctuation) — подтверждает частично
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

Весы показывают и воду, и мышцы, поэтому лучше вместе: средний вес за неделю и замеры талии раз в 2–4 недели. Процент жира по домашним весам неточен и зависит от воды в теле, поэтому смотреть можно только на долгую тенденцию при измерении в одних и тех же условиях. Талия ещё и отражает риск для здоровья.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Справочники для населения:
- Министерство здравоохранения Австралии (health.gov.au), Австралия: [Body mass index (BMI) and waist measurement](https://www.health.gov.au/topics/overweight-and-obesity/bmi-and-waist) — подтверждает частично
Научные источники:
- World Health Organization. Obesity and overweight. Fact sheet, updated 7 October 2026. [Ссылка](https://www.who.int/news-room/fact-sheets/detail/obesity-and-overweight)
- Kreitzman SN, Coxon AY, Szaz KF. Glycogen storage: illusions of easy weight loss, excessive weight regain, and distortions in estimates of body composition. American Journal of Clinical Nutrition, 1992. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/1615908/)

## На диете пропали месячные или выпадают волосы · вопрос о здоровье

Пропавшие месячные, заметное выпадение волос или потеря веса без понятной причины могут говорить о том, что телу не хватает энергии или питательных веществ, но бывают и другие причины, в том числе беременность. Это вопрос к врачу: NHS советует обращаться, если месячных нет три месяца подряд, а при необъяснимой потере веса не ждать.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Stopped or missed periods](https://www.nhs.uk/conditions/stopped-or-missed-periods/)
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

## Сколько пить во время тренировки?

До тренировки обычно советуют около 0,5 л воды за 2–4 часа. Во время долгой нагрузки — регулярно небольшими глотками, обычно 0,4–0,8 л в час: в жару и на долгой нагрузке жажда бывает ненадёжным ориентиром. После — около 1,25–1,5 л на каждый потерянный килограмм веса. Светло-жёлтая моча — признак, что воды хватает.

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- Better Health Channel (правительство штата Виктория), Австралия: [Exercise – the low down on water and drinks](https://www.betterhealth.vic.gov.au/health/healthyliving/exercise-the-low-down-on-water-and-drinks) — подтверждает частично
- ACSM (Американский колледж спортивной медицины), брошюра для населения, США: [ACSM Information on Selecting and Effectively Using Hydration for Fitness](https://kennesaw.edu/employee-wellness/docs/acsm-hydration-for-fitness.pdf) — подтверждает частично
Научные источники:
- Sawka MN et al. American College of Sports Medicine position stand. Exercise and fluid replacement. Medicine & Science in Sports & Exercise, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17277604/)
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

В жару пот сильнее, а выносливость ниже, поэтому нагрузку обычно снижают, выбирают прохладное время дня и пьют чаще, с солями на долгих тренировках. Головокружение, тошнота или сильная слабость — повод остановиться, уйти в тень и охладиться. Спутанность, горячая кожа, рвота или обморок на жаре — признаки теплового удара: тут нужна скорая.

Проверено: 21.12.2026.

Что предложить отметить: «вода 500 мл» в Amurio Meal.

Справочники для населения:
- NHS, Великобритания: [Heat exhaustion and heatstroke](https://www.nhs.uk/conditions/heat-exhaustion-heatstroke/)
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

Данные слабые: в небольших исследованиях магний немного улучшал сон в основном у пожилых людей и у тех, кому его не хватало. Убедительных доказательств для всех нет. Обычно его советуют получать с едой: орехи, крупы, бобовые, зелень.

Проверено: 21.12.2026.

Что предложить отметить: «креатин 5 г» в Amurio Meal.

Справочники для населения:
- NCCIH (NIH), США: [In the News: Magnesium Supplements for Sleep Disorders](https://www.nccih.nih.gov/health/in-the-news-magnesium-supplements-for-sleep-disorders)
Научные источники:
- Arab A et al. The Role of Magnesium in Sleep Health: a Systematic Review of Available Literature. Biological Trace Element Research, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35184264/)
- NIH Office of Dietary Supplements. Magnesium: Fact Sheet for Health Professionals. 2022. [Ссылка](https://ods.od.nih.gov/factsheets/Magnesium-HealthProfessional/)

## Как работает мелатонин? · вопрос о здоровье

Мелатонин — гормон, который сообщает телу о ночи. Как снотворное он работает слабо: засыпание в среднем ускоряется на несколько минут, лучше всего он помогает сдвигать время сна при перелётах и сбитом режиме. В разных странах он продаётся как добавка или как лекарство; про приём каждый день лучше спросить врача или фармацевта.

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

Что предложить отметить: «креатин 5 г» в Amurio Meal.

Справочники для населения:
- NHS, Великобритания: [Vitamin D](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)
- NIH Office of Dietary Supplements, США: [Vitamin D – Fact Sheet for Consumers](https://ods.od.nih.gov/factsheets/vitaminD-Consumer/)
Научные источники:
- NHS. Vitamin D. nhs.uk, 2020. [Ссылка](https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/)
- NIH Office of Dietary Supplements. Vitamin D: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/)
- EFSA NDA Panel. Scientific Opinion on the Tolerable Upper Intake Level of vitamin D. EFSA Journal, 2012;10(7):2813. [Ссылка](https://www.efsa.europa.eu/en/efsajournal/pub/2813)

## Нужно ли проверять железо при усталости? · вопрос о здоровье

Нехватка железа — частая причина усталости, особенно у женщин и бегунов. Пить железо без анализа не советуют: избыток вреден, а усталость бывает и по другим причинам. Проверить ферритин можно у терапевта.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Iron deficiency anaemia](https://www.nhs.uk/conditions/iron-deficiency-anaemia)
- NIH Office of Dietary Supplements, США: [Iron – Fact Sheet for Health Professionals](https://ods.od.nih.gov/factsheets/iron/healthprofessional/) — подтверждает частично
Научные источники:
- NIH Office of Dietary Supplements. Iron: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/)

## Помогает ли омега-3 восстановлению?

С пользой для сердца связана рыба в рационе, а у добавок омега-3 такой эффект убедительно не показан. Для восстановления мышц и самочувствия данные слабые и противоречивые. Обычно омега-3 получают с едой: NHS советует рыбу хотя бы 2 раза в неделю, из них один раз жирную.

Проверено: 21.12.2026.

Что предложить отметить: «креатин 5 г» в Amurio Meal.

Справочники для населения:
- NCCIH (NIH), США: [Omega-3 Supplements: What You Need To Know](https://www.nccih.nih.gov/health/Omega3-supplements-what-you-need-to-know) — подтверждает частично
- NHS, Великобритания: [Fish and shellfish](https://www.nhs.uk/live-well/eat-well/food-types/fish-and-shellfish-nutrition/) — подтверждает частично
Научные источники:
- NIH Office of Dietary Supplements. Omega-3 Fatty Acids: Fact Sheet for Health Professionals. 2023. [Ссылка](https://ods.od.nih.gov/factsheets/Omega3FattyAcids-HealthProfessional/)

## Есть ли смысл в протеине или казеине на ночь?

Белок перед сном, в исследованиях обычно 30–40 г казеина, немного увеличивал синтез мышечного белка ночью. Даёт ли это дополнительный рост мышц при том же суточном белке, не доказано, как и особое преимущество именно казеина. Это часть общего суточного белка, а не замена ему.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Справочники для населения:
- Australian Institute of Sport (государственный), Австралия: [Isolated Protein Supplement](https://www.ausport.gov.au/ais/nutrition/supplements/group_a/sports-foods2/isolated-protein-supplement2) — подтверждает частично
Научные источники:
- Jäger R et al. International Society of Sports Nutrition Position Stand: protein and exercise. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28642676/)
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

## Можно ли сочетать добавки с лекарствами? · вопрос о здоровье

Некоторые добавки меняют действие лекарств: например, зверобой, железо, кальций, магний, витамин K. Это вопрос к врачу или фармацевту, им важно знать обо всём, что человек принимает.

Проверено: 21.12.2026.

Справочники для населения:
- FDA, США: [Mixing Medications and Dietary Supplements Can Endanger Your Health](https://fda.gov/consumers/consumer-updates/mixing-medications-and-dietary-supplements-can-endanger-your-health)
Научные источники:
- NIH Office of Dietary Supplements. Iron: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/Iron-HealthProfessional/)

## Почему заедаешь стресс?

При стрессе гормоны и система вознаграждения тянут к сладкому и жирному: еда на время успокаивает. Это частая реакция, у кого-то наоборот пропадает аппетит. Недосып и голод в течение дня усиливают тягу.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Справочники для населения:
- Techniker Krankenkasse (TK), Германия: [Was ist Stressessen, und was lässt sich dagegen tun?](https://www.tk.de/techniker/gesundheit-foerdern/gesunde-ernaehrung/essen-und-wissen/essen-und-psyche-2119986) — подтверждает частично
- Mind (благотворительная организация), Великобритания: [Signs and symptoms of stress](https://www.mind.org.uk/information-support/types-of-mental-health-problems/stress/signs-and-symptoms-of-stress/) — подтверждает частично
Научные источники:
- Adam TC, Epel ES. Stress, eating and the reward system. Physiology & Behavior, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17543357/)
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

Пропавший аппетит — частая реакция на сильный стресс, как и обратное заедание. Обычно он возвращается, когда стресс спадает. Если аппетита нет больше нескольких дней или вес заметно уходит, стоит обратиться к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- Mind (благотворительная организация), Великобритания: [Signs and symptoms of stress](https://www.mind.org.uk/information-support/types-of-mental-health-problems/stress/signs-and-symptoms-of-stress/) — подтверждает частично
Научные источники:
- Adam TC, Epel ES. Stress, eating and the reward system. Physiology & Behavior, 2007. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/17543357/)

## С чего начать, если всё навалилось?

Сон, еда, стресс и движение тянут друг друга, поэтому любое улучшение помогает остальным. Многим проще всего начать со сна: постоянное время подъёма и меньше кофе после обеда. Посмотреть, что из этого сильнее связано именно у тебя, можно в «Связях».

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- AOK, Германия: [Schlafprobleme bei Stress verstehen und besser schlafen](https://www.aok.de/pk/magazin/wohlbefinden/schlaf/schlafprobleme-bei-stress-verstehen-und-besser-schlafen/)
- NHS (Every Mind Matters), Великобритания: [How to fall asleep faster and sleep better](https://www.nhs.uk/every-mind-matters/mental-wellbeing-tips/how-to-fall-asleep-faster-and-sleep-better/) — подтверждает частично
Научные источники:
- Windred DP et al. Sleep regularity is a stronger predictor of mortality risk than sleep duration: A prospective cohort study. Sleep, 2024. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/37738616/)
- Singh B et al. Effectiveness of physical activity interventions for improving depression, anxiety and distress: an overview of systematic reviews. British Journal of Sports Medicine, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36796860/)

## Когда при стрессе и тревоге идти к врачу? · вопрос о здоровье

Если тревога или паника держатся неделями, мешают работать, спать или общаться, это повод обратиться к врачу или психологу. Если сейчас совсем тяжело, можно сразу позвонить в службу помощи.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Anxiety, fear and panic](https://www.nhs.uk/mental-health/feelings-symptoms-behaviours/feelings-and-symptoms/anxiety-fear-panic)

## Можно ли тренироваться после алкоголя?

На следующий день после выпивки обычно хуже выносливость и координация, выше пульс, а тело частично обезвожено. При похмелье тяжёлую тренировку обычно откладывают, пока симптомы не пройдут; после небольшой дозы многие выбирают лёгкую нагрузку. Похмелье проходит только со временем: вода, сон и обычная еда облегчают самочувствие, но не ускоряют его, а «средств от похмелья» с доказанным действием нет.

Проверено: 21.12.2026.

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

## Не уснуть без алкоголя или он с лекарствами · вопрос о здоровье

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

Обычно считают, что голод не прерывают вода, чёрный кофе и чай без сахара и молока. Креатин и витамины без калорий тоже почти ничего не меняют, но жирорастворимые витамины лучше усваиваются с едой. Молоко, сахар, сок и протеин — уже еда. Правила конкретного окна в Meal задаёшь ты.

Проверено: 21.12.2026.

Справочники для населения:
- Barmer, Германия: [Intervallfasten](https://www.barmer.de/gesundheit-verstehen/leben/abnehmen-diaet/intervallfasten-1127422)
- DAK-Gesundheit, Германия: [Intervallfasten: Wie es geht und welche Vorteile es bringt](https://www.dak.de/dak/gesundheit/essen-trinken/intervallfasten_17472) — подтверждает частично
Научные источники:
- NIH Office of Dietary Supplements. Vitamin D: Fact Sheet for Health Professionals. 2024. [Ссылка](https://ods.od.nih.gov/factsheets/VitaminD-HealthProfessional/)
- Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. Journal of the International Society of Sports Nutrition, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28615996/)

## Почему на голодании слабость и болит голова?

В первые дни непривычно долгий перерыв в еде часто даёт голод, слабость, раздражительность и головную боль, особенно если пить мало воды и резко убрать кофе. У многих это проходит за первые несколько недель. В остальное время на настроение и концентрацию голодание в исследованиях влияет мало.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- Healthdirect Australia, Австралия: [Intermittent fasting](https://www.healthdirect.gov.au/intermittent-fasting)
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

## Кому нельзя интервальное голодание? · вопрос о здоровье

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

Тренировки снижают риск, но долгое сидение остаётся отдельным фактором: оно связано с болезнями сердца и диабетом 2 типа. В крупном анализе риск от 8 и более часов сидения в день сглаживался примерно при 60–75 минутах умеренной активности ежедневно. ВОЗ советует сокращать время сидя и заменять его движением любой интенсивности.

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

Режим обычно сдвигают постепенно: по 15–30 минут раз в несколько дней, с одинаковым временем подъёма и в выходные. Помогают яркий свет сразу после пробуждения, приглушённый свет вечером, более ранние завтрак и ужин, кофеин только в первой половине дня. В исследовании с «совами» такой набор мер сдвинул сон примерно на 2 часа раньше за три недели.

Проверено: 21.12.2026.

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

Справочники описывают такую посадку: верх экрана на уровне глаз на расстоянии вытянутой руки, поясница с опорой, стопы на полу, предплечья на столе, к ноутбуку — отдельные клавиатура и мышь. Важнее идеальной позы часто менять положение и вставать размяться. Если боль держится несколько недель, отдаёт в руку или ногу, есть онемение или слабость, это повод показаться врачу.

Проверено: 21.12.2026.

Справочники для населения:
- Health and Safety Executive (HSE), Великобритания: [Working safely with display screen equipment: Good posture](https://www.hse.gov.uk/msd/dse/good-posture.htm)

## Почему глаза устают от экрана и что с этим делать? · вопрос о здоровье

Глядя в экран, человек моргает примерно вдвое реже, отсюда сухость, жжение, расплывчатость и головная боль. Помогает правило 20-20-20 (каждые 20 минут 20 секунд смотреть на 6 метров вдаль), экран на расстоянии вытянутой руки и без бликов, при сухости — увлажняющие капли. Данных, что экраны необратимо портят зрение взрослых, нет; при стойких жалобах зрение проверяют у офтальмолога.

Проверено: 21.12.2026.

Справочники для населения:
- Health and Safety Executive (HSE), Великобритания: [Working safely with display screen equipment: Eyes and eyesight testing](https://www.hse.gov.uk/msd/dse/eye-tests.htm)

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

Проверено: 21.12.2026.

Справочники для населения:
- ВОЗ, международная: [Guideline: sugars intake for adults and children](https://www.who.int/publications/i/item/9789241549028)

## Сколько соли можно в день?

ВОЗ рекомендует меньше 5 г соли в день — это около чайной ложки, или 2 г натрия. Избыток соли повышает давление и риск инсульта и болезней сердца. Большая часть соли приходит из готовых продуктов: хлеба, колбас, сыра, соусов, снеков.

Проверено: 21.12.2026.

Научные источники:
- He FJ, et al., BMJ, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23558162/)

## Сколько клетчатки нужно в день и где её взять?

Взрослым нужно 25–30 г клетчатки в день, большинство съедает заметно меньше. Её дают цельнозерновые продукты, бобовые, овощи, фрукты, орехи и семена. При постепенном увеличении и достаточном количестве воды реже бывают вздутие и запор.

Проверено: 21.12.2026.

Научные источники:
- Reynolds A, et al., Lancet, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30638909/)

## Сколько овощей и фруктов нужно в день?

Ориентир — минимум 400 г в день, то есть 5 порций примерно по 80 г. Картофель в эту норму не входит, а сок и смузи считаются максимум за одну порцию (150 мл). Такое потребление связано с меньшим риском болезней сердца, инсульта и некоторых видов рака.

Проверено: 21.12.2026.

Справочники для населения:
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- Aune D, et al., International Journal of Epidemiology, 2017. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/28338764/)

## Сколько белка нужно в день, если не тренируешься?

Минимальная норма для здорового взрослого — около 0,8 г белка на кг массы тела в день, это примерно 55–60 г при весе 70 кг. Пожилым людям часто советуют больше, 1,0–1,2 г/кг, чтобы сохранять мышцы.

Проверено: 21.12.2026.

Что предложить отметить: «творог 200 г» в Amurio Meal.

Научные источники:
- Bauer J, et al., J Am Med Dir Assoc, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/23867520/)

## Сколько жиров нужно в день и какие полезнее?

ВОЗ советует получать из жиров не более 30% калорий, из насыщенных — меньше 10%, из трансжиров — меньше 1%. Полезнее ненасыщенные жиры: растительные масла, орехи, семена, жирная рыба. Замена насыщенных жиров ненасыщенными снижает риск сердечно-сосудистых событий.

Проверено: 21.12.2026.

Справочники для населения:
- ВОЗ, международная: [Healthy diet](https://www.who.int/news-room/fact-sheets/detail/healthy-diet)
Научные источники:
- Hooper L, et al., Cochrane Database Syst Rev, 2020. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/32827219/)

## Нужно ли убирать углеводы, чтобы похудеть?

Нет, убирать их не обязательно. При равной калорийности низкоуглеводные и сбалансированные диеты дают почти одинаковую потерю веса, и на длинной дистанции разница минимальна. Важнее дефицит калорий и режим, которого получается придерживаться; из углеводов чаще выбирают цельнозерновые, бобовые, овощи и фрукты, а сокращают сахар и выпечку.

Проверено: 21.12.2026.

Что предложить отметить: «вес 80» в Amurio Meal.

Научные источники:
- Naude CE, et al., Cochrane Database Syst Rev, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/35088407/)

## Почему постоянная усталость, даже когда высыпаешься? · вопрос о здоровье

Частые причины затяжной усталости — хронический стресс, мало движения, алкоголь, нерегулярное питание и незаметно плохой сон. Она же бывает симптомом анемии, болезней щитовидной железы, диабета, апноэ сна или депрессии. Если усталость держится несколько недель без понятной причины или мешает обычной жизни, это повод обратиться к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Tiredness and fatigue](https://www.nhs.uk/live-well/sleep-and-tiredness/why-am-i-tired-all-the-time/)

## Как быстро успокоиться при сильной тревоге или стрессе?

Проще всего замедлить дыхание: плавный вдох примерно на 5 счётов и такой же выдох без задержек, в течение 3–5 минут. Метаанализ рандомизированных исследований показал, что дыхательные практики умеренно снижают субъективный стресс. Дополнительно помогают короткая прогулка и переключение внимания на ощущения в теле.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Научные источники:
- Fincham GW, et al., Scientific Reports, 2023. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/36624160/)

## Как питание в целом влияет на настроение и психическое здоровье?

Рацион средиземноморского типа — овощи, фрукты, цельные злаки, бобовые, рыба, оливковое масло — в наблюдательных исследованиях связан примерно с на треть меньшим риском депрессии. В исследовании SMILES улучшение питания за 12 недель уменьшило симптомы у людей с депрессией. Регулярные приёмы пищи тоже помогают держать ровное настроение, но лечение еда не заменяет.

Проверено: 21.12.2026.

Научные источники:
- Lassale C, et al., Molecular Psychiatry, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30254236/)

## Помогает ли медитация от стресса и тревожности?

Да, медитация умеренно помогает: по метаанализу 47 исследований, программы осознанности за 8 недель дают небольшое или среднее снижение тревоги, депрессивных симптомов и боли. Эффект сопоставим с другими активными методами и не заменяет лечение. У небольшой части людей медитация может временно усиливать тревогу.

Проверено: 21.12.2026.

Что предложить отметить: «тревожность слегка» в Amurio Day.

Научные источники:
- Goyal M, et al., JAMA Internal Medicine, 2014. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/24395196/)

## Как соцсети и бесконечная лента влияют на настроение и тревожность?

Долгое пассивное пролистывание ленты связано с более высокой тревожностью, подавленностью и худшим сном. У подростков при более чем 3 часах в день риск симптомов депрессии и тревоги примерно вдвое выше. В эксперименте ограничение соцсетей до примерно 30 минут в день за три недели снизило одиночество и депрессивные симптомы. Важнее не только время, но и то, вытесняют ли соцсети сон, движение и живое общение.

Проверено: 21.12.2026.

Что предложить отметить: «настроение так себе» в Amurio Day.

Научные источники:
- Hunt MG, et al., Journal of Social and Clinical Psychology, 2018. [Ссылка](https://guilfordjournals.com/doi/10.1521/jscp.2018.37.10.751)

## Что помогает при одиночестве и как общение влияет на самочувствие и здоровье? · нужна проверка специалистом

Общение поддерживает и настроение, и здоровье. Одиноко иногда бывает большинству людей, и это может пройти. NHS советует рассказать о своих чувствах другу, близким или врачу, найти группу или занятие по душе, чаще бывать среди людей. Долгое одиночество связано с тревогой, подавленностью и болезнями сердца; по метаанализу, оно сравнимо с другими известными факторами риска. Если подавленность держится дольше двух недель, это повод обратиться к врачу.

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

Проверено: 21.12.2026.

Что предложить отметить: «пробежка 30 минут» в Amurio Sport.

Справочники для населения:
- CDC, США: [How to Measure Physical Activity Intensity](https://www.cdc.gov/physical-activity-basics/measuring/)

## Сколько шагов в день нужно и обязательно ли проходить 10 000?

10 000 шагов — условная цифра, а не научная норма. В исследованиях риск смерти заметно ниже уже при 8 000 шагов в день по сравнению с 4 000. Польза перестаёт расти примерно на 6 000–8 000 шагов после 60 лет и на 8 000–10 000 в более молодом возрасте.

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

Проверено: 21.12.2026.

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

Польза есть. Американские рекомендации 2018 года и рекомендации ВОЗ 2020 года убрали требование заниматься минимум 10 минут подряд: в недельную норму идёт активность любой длительности. Несколько коротких отрезков за день суммируются.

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

Обычная послетренировочная боль тупая, появляется через 12–24 часа, достигает пика на 1–3 день и проходит сама. На травму больше похожи резкая боль в момент движения, отёк, синяк, слабость или невозможность опереться на конечность. При сильной боли и отёке нагрузку прекращают и обращаются к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/)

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

Не обязательно. Метаанализ не нашёл значимой разницы в росте силы и мышц между работой до отказа и остановкой чуть раньше. Достаточно доводить подход до уровня, когда ещё одно повторение далось бы с трудом.

Проверено: 21.12.2026.

Что предложить отметить: «жим 50 на 8» в Amurio Sport.

Справочники для населения:
- U.S. Department of Health and Human Services, США: [Top 10 Things to Know About the Second Edition of the Physical Activity Guidelines for Americans](https://odphp.health.gov/paguidelines/second-edition/10things.aspx)
Научные источники:
- Grgic et al., J Sport Health Sci, 2022. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/33497853/)

## Как наладить режим сна и что такое гигиена сна?

Основа — ложиться и вставать в одно и то же время, включая выходные, и спать в тёмной, тихой, прохладной спальне. Днём сну помогают яркий свет и движение, вечером — спокойный час без экранов, кофеина, алкоголя и плотной еды. Кровать обычно советуют оставлять только для сна. Если сон плохой месяцами или мешает жить, это повод обратиться к врачу.

Проверено: 22.12.2026.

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

Регулярный сон меньше 7 часов связан с более высоким риском гипертонии, болезней сердца, диабета 2 типа, ожирения, депрессии и аварий. Страдают также память, внимание и иммунитет. Риск создаёт именно систематический недосып, а не одна плохая ночь.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHLBI (NIH), США: [How Sleep Affects Your Health (Sleep Deprivation and Deficiency)](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects)
Научные источники:
- Watson et al., Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)

## Когда бессонница считается хронической и как её лечат? · вопрос о здоровье

Хронической бессонницу считают, когда трудности со сном бывают не реже 3 ночей в неделю на протяжении 3 месяцев и дольше и сказываются на дневном самочувствии. Первая линия лечения — когнитивно-поведенческая терапия бессонницы (КПТ-Б), а не снотворные. К врачу обращаются, если изменение привычек не помогает или проблема тянется месяцами и мешает жить.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Insomnia](https://www.nhs.uk/conditions/insomnia/)
Научные источники:
- Qaseem et al., Ann Intern Med, 2016. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/27136449/)

## Почему просыпаюсь в 3–4 часа ночи или задолго до будильника? · вопрос о здоровье

Во второй половине ночи сон более поверхностный, поэтому разбудить могут стресс, алкоголь накануне, шум, свет, жара или позывы в туалет; с возрастом сон к тому же сдвигается на более раннее время. Если ранние пробуждения длятся неделями и сочетаются с подавленностью или тревогой, это повод обратиться к врачу: так нередко проявляется депрессия.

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

Снотворные назначает врач, обычно коротким курсом в несколько дней или недель. При длительном приёме они действуют слабее, возможны зависимость, дневная сонливость и падения. Безрецептурные антигистаминные средства тоже не рассчитаны на постоянный приём, а при хронической бессоннице сначала рекомендуют КПТ-Б.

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

Да, во сне иммунная система вырабатывает защитные белки и формирует иммунную память, и при недосыпе эта работа ослабевает. В исследованиях люди, спавшие меньше 6 часов, заболевали простудой после контакта с вирусом в несколько раз чаще тех, кто спал 7 часов и больше. Ответ на прививки при недосыпе тоже слабее.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHLBI (NIH), США: [How Sleep Affects Your Health (Sleep Deprivation and Deficiency)](https://www.nhlbi.nih.gov/health/sleep-deprivation/health-effects)
Научные источники:
- Besedovsky, Lange, Haack, Physiol Rev, 2019. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/30920354/)

## Почему ночью часто встаю в туалет? · вопрос о здоровье

Один подъём за ночь обычно считается нормой, особенно с возрастом. Чаще будят вечернее питьё, алкоголь и кофеин, мочегонные лекарства, а также болезни: увеличенная простата, инфекции, диабет, апноэ сна. Частые подъёмы, жжение, сильная жажда или отёки — вопрос к врачу.

Проверено: 21.12.2026.

Справочники для населения:
- MedlinePlus (National Library of Medicine), США: [Urinating more at night](https://medlineplus.gov/ency/article/003141.htm)
- NHS, Великобритания: [Urinary incontinence](https://www.nhs.uk/conditions/urinary-incontinence/)

## Вредно ли спать слишком много, больше 9–10 часов?

Регулярный сон дольше 9 часов в исследованиях связан с более высоким риском болезней сердца, диабета и смертности. Но чаще долгий сон оказывается не причиной, а признаком другого: депрессии, апноэ, болезней щитовидной железы, действия лекарств. После болезни, недосыпа или больших нагрузок спать дольше нормально.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Научные источники:
- Watson et al., Sleep, 2015. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/26039963/)
- Cappuccio et al., Sleep, 2010. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/20469800/)

## Как пережить день после бессонной ночи и можно ли за руль?

Помогают яркий свет, движение, умеренная доза кофеина в первой половине дня и короткий сон на 15–20 минут; вечером лучше лечь чуть раньше обычного, но не отсыпаться весь день. За руль лучше не садиться: 17–18 часов без сна ухудшают реакцию примерно как 0,5 промилле алкоголя, сутки — как 1 промилле. Кофе маскирует сонливость ненадолго и не возвращает внимание полностью.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHTSA, США: [Drowsy Driving: Avoid Falling Asleep Behind the Wheel](https://www.nhtsa.gov/risky-driving/drowsy-driving)

## Как курение, вейп и никотин влияют на сон?

Никотин — стимулятор: он повышает пульс и уровень бодрствования, поэтому курильщики дольше засыпают, спят более поверхностно и чаще просыпаются. Ощущение, что сигарета успокаивает, — это снятие начинающейся ломки. В первые недели после отказа сон может временно ухудшиться, потом обычно улучшается.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- CDC, США: [About Sleep](https://www.cdc.gov/sleep/about/)
Научные источники:
- Jaehne et al., Sleep Med Rev, 2009. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/19345124/)

## Почему вечером и ночью хочется двигать ногами (синдром беспокойных ног)? · вопрос о здоровье

Синдром беспокойных ног — это неприятные ощущения и сильное желание двигать ногами в покое вечером и ночью, которые проходят при движении. Его связывают с нехваткой железа, беременностью, болезнями почек и некоторыми лекарствами; усиливают кофеин, алкоголь и никотин. Если это мешает спать, это вопрос к врачу: часто проверяют ферритин.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Restless legs syndrome](https://www.nhs.uk/conditions/restless-legs-syndrome/)
- NINDS (NIH), США: [Restless Legs Syndrome](https://www.ninds.nih.gov/health-information/disorders/restless-legs-syndrome)

## Почему сильно потею ночью? · вопрос о здоровье

Чаще всего дело в жаркой комнате, тёплом одеяле, алкоголе или острой еде вечером. Другие причины — менопауза, тревога, некоторые лекарства (например, антидепрессанты), низкий сахар крови, инфекции. Если бельё промокает регулярно или есть температура, кашель или необъяснимая потеря веса, это вопрос к врачу.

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

Единой лучшей позы нет: подходит та, в которой высыпаешься и ничего не болит. На спине сильнее храп и апноэ, поэтому при них лучше спать на боку. При изжоге помогают левый бок и приподнятое изголовье, а беременным после 28 недель советуют засыпать на боку.

Проверено: 21.12.2026.

Что предложить отметить: «подъём тяжёлый» в Amurio Day.

Справочники для населения:
- NHS, Великобритания: [Snoring](https://www.nhs.uk/symptoms/snoring/)
Научные источники:
- Ravesloot et al., Sleep Breath, 2013. [Ссылка](https://pubmed.ncbi.nlm.nih.gov/22441662/)

## Как отличить плохое настроение и усталость от депрессии? · вопрос о здоровье · нужна проверка специалистом

О депрессии говорят, когда подавленность, безразличие или отсутствие радости держатся большую часть дня почти каждый день дольше двух недель и мешают работе, общению и быту. Часто к ним добавляются нарушения сна и аппетита, упадок сил, чувство вины и безнадёжности. Обычное плохое настроение короче и проходит само.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Symptoms – Depression in adults](https://www.nhs.uk/mental-health/conditions/depression-in-adults/symptoms/)

## Как хронический стресс влияет на здоровье и тело? · нужна проверка специалистом

Короткий стресс мобилизует и сам по себе не вреден. Затяжной мешает сну, отражается на пищеварении, сердце и иммунитете, даёт головную боль, напряжение в теле и повышает давление, а со временем — риск тревожного расстройства и депрессии. Помогают регулярный сон, движение, еда без пропусков, меньше кофеина, дыхательные упражнения и общение с близкими.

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

Паническая атака — внезапный приступ сильного страха: сердцебиение, нехватка воздуха, дрожь, пот, головокружение, страх умереть. Чаще всего она длится 5–20 минут и, хотя очень пугает, не опасна. Во время приступа помогает остаться на месте, медленно и глубоко дышать и напоминать себе, что это пройдёт.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Panic disorder](https://www.nhs.uk/mental-health/conditions/panic-disorder/)

## Почему осенью и зимой падают настроение и энергия? · вопрос о здоровье · нужна проверка специалистом

Зимой меньше дневного света, а он влияет на мелатонин, серотонин и внутренние часы, поэтому многим больше хочется спать и есть, а настроение и энергия падают. Если такой спад повторяется каждую зиму два года подряд и мешает жить, это называют сезонным аффективным расстройством. Помогают дневной свет и прогулки каждый день, движение и регулярный сон; есть и светотерапия лампой 10 000 люкс.

Проверено: 21.12.2026.

Справочники для населения:
- NHS, Великобритания: [Seasonal affective disorder (SAD)](https://www.nhs.uk/mental-health/conditions/seasonal-affective-disorder-sad/)

## Как менструальный цикл влияет на настроение и энергию? · вопрос о здоровье · нужна проверка специалистом

В последние недели перед месячными у многих появляются перепады настроения, раздражительность, тревожность, усталость и проблемы со сном; с началом месячных это обычно проходит. Облегчают состояние регулярное движение, полноценная еда, достаточный отдых и спокойные практики вроде йоги. Сильная форма, при которой подавленность мешает жить, называется предменструальным дисфорическим расстройством (ПМДР).

Проверено: 21.12.2026.

Справочники для населения:
- NHS 111 Wales, Великобритания (Уэльс): [Premenstrual syndrome](https://111.wales.nhs.uk/encyclopaedia/p/article/premenstrualsyndrome)

## Почему трудно сосредоточиться и вредит ли многозадачность? · нужна проверка специалистом

Мозг не делает две сложные задачи одновременно, а переключается между ними. Каждое переключение стоит долей секунды и ошибок, и в сумме так может уходить до 40% продуктивного времени. Сосредоточиться легче, когда работаешь блоками над одной задачей, а уведомления выключены и телефон вне поля зрения.

Проверено: 21.12.2026.

Что предложить отметить: «нет сил» в Amurio Day.

Справочники для населения:
- American Psychological Association (APA), США: [Multitasking: Switching costs](https://www.apa.org/topics/research/multitasking)

## Что такое «туман в голове» и отчего он бывает? · вопрос о здоровье · нужна проверка специалистом

«Туман в голове» — не диагноз, а общее название для замедленного мышления, забывчивости и трудностей с концентрацией; по ощущению он похож на недосып или стресс. Он часто бывает при недосыпе, стрессе, тревоге и депрессии, после инфекций, в том числе COVID-19, и в менопаузу. Обычно он проходит; помогают сон, меньше алкоголя и умение беречь силы.

Проверено: 21.12.2026.

Справочники для населения:
- NHS inform, Великобритания (Шотландия): [Long COVID: Brain fog](https://www.nhsinform.scot/long-term-effects-of-covid-19-long-covid/signs-and-symptoms/long-covid-brain-fog/)

## Может ли нехватка витамина B12 вызывать усталость и плохое настроение? · вопрос о здоровье · нужна проверка специалистом

Да. Нехватка B12 вызывает малокровие со слабостью и усталостью, а ещё онемение и покалывание в руках и ногах, ухудшение памяти и подавленность. Чаще она бывает у веганов и вегетарианцев, у людей старшего возраста и у тех, кто долго принимает метформин или лекарства от изжоги. Уровень B12 проверяют анализом крови.

Проверено: 21.12.2026.

Справочники для населения:
- NIH Office of Dietary Supplements, США: [Vitamin B12 — Consumer Fact Sheet](https://ods.od.nih.gov/factsheets/VitaminB12-Consumer/)

## Стоит ли бросить кофе или пить его меньше?

Европейское агентство EFSA считает безопасными для здоровых взрослых до 400 мг кофеина в день, это около 4 чашек фильтр-кофе по 200 мл. Тем, кто хочет пить меньше, FDA рекомендует сокращать постепенно: после резкого отказа бывают головная боль и вялость.

Проверено: 22.12.2026.

Что предложить отметить: «кофе 200 мл» в Amurio Meal.

Справочники для населения:
- EFSA, ЕС: [Caffeine (topic)](https://www.efsa.europa.eu/en/topics/topic/caffeine) — подтверждает частично
- FDA, США: [Spilling the Beans: How Much Caffeine is Too Much?](https://www.fda.gov/consumers/consumer-updates/spilling-beans-how-much-caffeine-too-much)
- NHS, Великобритания: [Self-help tips to fight tiredness](https://www.nhs.uk/live-well/sleep-and-tiredness/self-help-tips-to-fight-fatigue/)
Научные источники:
- EFSA NDA Panel. Scientific Opinion on the safety of caffeine. EFSA Journal, 2015. [Ссылка](https://doi.org/10.2903/j.efsa.2015.4102)

## Что помогает при тревоге? · нужна проверка специалистом

При тревоге помогает медленное дыхание: вдох примерно на 5 счётов и такой же выдох, 3–5 минут. Помогает и короткая прогулка. Если тревога неделями мешает работать, спать или общаться, это повод обратиться к врачу или психологу.

Проверено: 22.12.2026.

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

## Стоит ли бросить алкоголь или пить его меньше? · вопрос о здоровье

ВОЗ говорит, что безопасной дозы алкоголя нет: риск растёт с количеством. Если есть зависимость, резко бросать опасно, и NHS рекомендует сначала поговорить с врачом.

Проверено: 22.12.2026.

Что предложить отметить: «бокал вина» в Amurio Meal.

Справочники для населения:
- ВОЗ (Европейское бюро), международная: [No level of alcohol consumption is safe for our health](https://www.who.int/europe/news/item/04-01-2023-no-level-of-alcohol-consumption-is-safe-for-our-health)
- NHS, Великобритания: [Alcohol support](https://www.nhs.uk/live-well/alcohol-advice/alcohol-support/)

## Что делать, если плохое настроение? · вопрос о здоровье · нужна проверка специалистом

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
