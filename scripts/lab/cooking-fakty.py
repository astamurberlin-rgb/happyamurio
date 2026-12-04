#!/usr/bin/env python3

"""Применяет сверенные правки справочника «Как готовить» к файлу из манифеста."""

import argparse
import json
from pathlib import Path
import re
import tempfile

from itertools import combinations

CHECKED = '2026-12-04'

NEW_SOURCES = {'fss_quail_eggs': {'id': 'fss_quail_eggs',
                    'title': 'Пищевые стандарты Шотландии: приготовление яиц',
                    'url': 'https://www.foodstandards.gov.scot/sites/default/files/migration/downloads/FSS-ENF-21-005_-_Update_of_FSS_advice_on_the_consumption_of_raw-lightly_cooked_eggs.pdf'},
 'fda_egg_safety': {'id': 'fda_egg_safety',
                    'title': 'FDA (США): безопасное обращение с яйцами',
                    'url': 'https://www.fda.gov/food/buy-store-serve-safe-food/what-you-need-know-about-egg-safety'},
 'oregon_wild_jam': {'id': 'oregon_wild_jam',
                     'title': 'Университет штата Орегон: варенье из лесных ягод',
                     'url': 'https://extension.oregonstate.edu/catalog/sp-50-536-preserving-fruits-wild-berries-fruits'},
 'quebec_offal': {'id': 'quebec_offal',
                  'title': 'Квебек: температура готовности печени и других субпродуктов',
                  'url': 'https://www.quebec.ca/en/health/nutrition/food-safety-risk-prevention/food-safety/preparing-cooking-food-safely/cooking-internal-temperatures/liver-other-offal'},
 'usda_beef_internal': {'id': 'usda_beef_internal',
                        'title': 'Служба безопасности пищевых продуктов США: температура говядины и субпродуктов',
                        'url': 'https://www.govinfo.gov/content/pkg/GOVPUB-A110-PURL-gpo127379/pdf/GOVPUB-A110-PURL-gpo127379.pdf'},
 'osu_internal_temp_units': {'id': 'osu_internal_temp_units',
                             'title': 'Университет штата Огайо: таблица температур готовки',
                             'url': 'https://cfaes.osu.edu/fact-sheet/foodborne-illness-guess-who-came-dinner'},
 'rpn_canning_safety': {'id': 'rpn_canning_safety',
                        'title': 'Роспотребнадзор: профилактика ботулизма',
                        'url': 'https://zpp.rospotrebnadzor.ru/news/federal/576358'},
 'fda_stuffed_pasta': {'id': 'fda_stuffed_pasta',
                       'title': 'FDA (США): температура для фаршированных изделий из теста',
                       'url': 'https://www.fda.gov/files/food/published/FDA-FoodCode2022-FullDocument-01182023_0.pdf'},
 'wa_stuffed_pasta': {'id': 'wa_stuffed_pasta',
                      'title': 'Штат Вашингтон: температура готовности фаршированных изделий',
                      'url': 'https://app.leg.wa.gov/WAC/default.aspx?cite=246-215-03400'},
 'bfr_green_beans': {'id': 'bfr_green_beans',
                     'title': 'Немецкий BfR: как варить стручковую фасоль и бобовые',
                     'url': 'https://www.bfr2go.de/en/issue-1-2025/legumes/'},
 'dk_green_beans': {'id': 'dk_green_beans',
                    'title': 'Пищевая служба Дании: время варки бобовых',
                    'url': 'https://foedevarestyrelsen.dk/Media/639038232508593824/Liste%20over%20kogetider%20af%20b%C3%A6lgfrugter%20og%20b%C3%B8nner.pdf'},
 'fs_frozen_pack': {'id': 'fs_frozen_pack',
                    'title': 'FoodSafety.gov (США): как готовить замороженные продукты',
                    'url': 'https://www.foodsafety.gov/blog/new-chef-house-use-food-safety-cook-easy-meals'},
 'fsanz_fish_raw': {'id': 'fsanz_fish_raw',
                    'title': 'Пищевая служба Австралии и Новой Зеландии: рыба для блюд без варки',
                    'url': 'https://www.foodstandards.gov.au/consumer/prevention-of-foodborne-illness/raw-fish-dishes'},
 'fs_temp_chart': {'id': 'fs_temp_chart',
                   'title': 'FoodSafety.gov (США): безопасные температуры готовки',
                   'url': 'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures'},
 'usda_rabbit_cooking': {'id': 'usda_rabbit_cooking',
                         'title': 'Служба безопасности пищевых продуктов США: приготовление кролика',
                         'url': 'https://www.govinfo.gov/content/pkg/GOVPUB-A110-PURL-gpo5193/pdf/GOVPUB-A110-PURL-gpo5193.pdf'},
 'fda_defrost_meat': {'id': 'fda_defrost_meat',
                      'title': 'FDA (США): безопасная разморозка и правило двух часов',
                      'url': 'https://www.fda.gov/food/buy-store-serve-safe-food/safe-food-handling'},
 'efsa_legume_boiling': {'id': 'efsa_legume_boiling',
                         'title': 'EFSA (Европа): как варить сухие бобовые против лектинов',
                         'url': 'https://www.efsa.europa.eu/en/news/lectins-food-undercooked-beans-pose-health-risk-says-efsa'},
 'fda_store_food': {'id': 'fda_store_food',
                    'title': 'FDA (США): как безопасно хранить продукты',
                    'url': 'https://www.fda.gov/consumers/consumer-updates/are-you-storing-food-safely'},
 'uc_ferment_faults': {'id': 'uc_ferment_faults',
                       'title': 'Университет Калифорнии: плесень и дрожжи при брожении овощей',
                       'url': 'https://ucanr.edu/sites/default/files/2022-06/368809.pdf'},
 'nchfp_remake_jelly': {'id': 'nchfp_remake_jelly',
                        'title': 'Национальный центр домашних заготовок США: как переварить жидкое желе',
                        'url': 'https://nchfp.uga.edu/how/make-jam-jelly/jams-jellies-general-information/remaking-soft-jellies/'},
 'psu_open_kettle': {'id': 'psu_open_kettle',
                     'title': 'Университет штата Пенсильвания: обработка наполненных банок',
                     'url': 'https://extension.psu.edu/avoid-open-kettle-or-oven-canning'},
 'osu_jam_cooling': {'id': 'osu_jam_cooling',
                     'title': 'Университет штата Орегон: хранение варенья без водяной бани',
                     'url': 'https://extension.oregonstate.edu/ask-extension/featured/safe-canning-practices-jam'},
 'fda_rice_arsenic': {'id': 'fda_rice_arsenic',
                      'title': 'FDA (США): промывание, варка риса и мышьяк',
                      'url': 'https://www.fda.gov/food/environmental-contaminants-food/what-you-can-do-limit-exposure-arsenic'},
 'canada_shellfish_boiling': {'id': 'canada_shellfish_boiling',
                              'title': 'Служба рыболовства Канады: как варить моллюсков в раковинах',
                              'url': 'https://www.dfo-mpo.gc.ca/shellfish-mollusques/harvest-cuillette-c-eng.htm'},
 'fss_store_eggs': {'id': 'fss_store_eggs',
                    'title': 'Шотландское агентство пищевых стандартов: срок хранения варёных яиц',
                    'url': 'https://www.foodstandards.gov.scot/consumer-advice/food-safety/food-safety-in-the-kitchen/food-storage'},
 'cdc_crayfish_cook': {'id': 'cdc_crayfish_cook',
                       'title': 'CDC (США): безопасная температура пресноводных раков',
                       'url': 'https://www.cdc.gov/paragonimus/about/'},
 'nchfp_jam_store': {'id': 'nchfp_jam_store',
                     'title': 'Национальный центр домашних заготовок США: хранение джема',
                     'url': 'https://nchfp.uga.edu/how/make-jam-jelly/jams-jellies-general-information/storing-home-canned-jams-and-jellies'},
 'nchfp_berry_jam_raw': {'id': 'nchfp_berry_jam_raw',
                         'title': 'Национальный центр домашних заготовок США: сырой джем из ягод',
                         'url': 'https://nchfp.uga.edu/how/make-jam-jelly/jams/berry-jam-uncooked/'},
 'nchfp_frozen_veg': {'id': 'nchfp_frozen_veg',
                      'title': 'Национальный центр домашних заготовок США: как готовить замороженные овощи',
                      'url': 'https://nchfp.uga.edu/how/freeze/thawing-and-preparing-foods-for-serving/'},
 'psu_frying_oil': {'id': 'psu_frying_oil',
                    'title': 'Университет штата Пенсильвания: хранение использованного масла',
                    'url': 'https://extension.psu.edu/food-safety-questions-and-answers'},
 'cfs_frying_oil': {'id': 'cfs_frying_oil',
                    'title': 'Центр безопасности пищевых продуктов Гонконга: масло для фритюра',
                    'url': 'https://www.cfs.gov.hk/english/multimedia/multimedia_pub/multimedia_pub_fsf_212_04.html'},
 'joc_udon': {'id': 'joc_udon',
              'title': 'Намико Хирасава Чен: приготовление свежего удона',
              'url': 'https://www.justonecookbook.com/udon-noodles/'},
 'wellesley_udon_recipe': {'id': 'wellesley_udon_recipe',
                           'title': 'Колледж Уэллсли: приготовление домашнего удона',
                           'url': 'https://blogs.wellesley.edu/japanese/2023/04/17/udon-noodles-cooking-night/'},
 'gastronom_boiled_liver': {'id': 'gastronom_boiled_liver',
                            'title': 'Гастроном: варка говяжьей печени',
                            'url': 'https://www.gastronom.ru/text/kak-i-skolko-varit-govyazhyu-pechen-1027162'},
 'rpn_fungi_cook': {'id': 'rpn_fungi_cook',
                    'title': 'Роспотребнадзор: выбор и варка лесных грибов',
                    'url': 'https://zpp.rospotrebnadzor.ru/news/federal/575628'},
 'rpn_fungi_safety': {'id': 'rpn_fungi_safety',
                      'title': 'Роспотребнадзор Костромской области: профилактика отравлений грибами',
                      'url': 'https://44.rospotrebnadzor.ru/osnovnye_napravlenij/sanitarnyj_nadzor/6665/'},
 'nchfp_dill_pickles': {'id': 'nchfp_dill_pickles',
                        'title': 'Национальный центр домашних заготовок США: ферментированные огурцы',
                        'url': 'https://nchfp.uga.edu/how/ferment/recipes/dill-pickles/'},
 'oregon_pickles_fridge': {'id': 'oregon_pickles_fridge',
                           'title': 'Университет штата Орегон: огурцы быстрого посола в холодильнике',
                           'url': 'https://extension.oregonstate.edu/imported-publication/refrigerator-pickled-cucumbers'},
 'umaine_cabbage_steam': {'id': 'umaine_cabbage_steam',
                          'title': 'Университет штата Мэн: белокочанная капуста на пару',
                          'url': 'https://extension.umaine.edu/publications/4182e/'},
 'umaine_squash_steam': {'id': 'umaine_squash_steam',
                         'title': 'Университет штата Мэн: кабачки на пару',
                         'url': 'https://extension.umaine.edu/publications/wp-content/uploads/sites/52/2025/07/4257-VFH-Zucchini-Summer-Squash.pdf'},
 'purdue_green_peas': {'id': 'purdue_green_peas',
                       'title': 'Университет Пердью: как готовить зелёный горошек',
                       'url': 'https://extension.purdue.edu/foodlink/includes/pubs/Print1perpaper/Seasonal/Green_Peas-REVISED.pdf'},
 'mn_fish_7days': {'id': 'mn_fish_7days',
                   'title': 'Пищевая служба Миннесоты: режимы замораживания рыбы',
                   'url': 'https://www.revisor.mn.gov/rules/4626.0350/'},
 'nchfp_lower_sugar': {'id': 'nchfp_lower_sugar',
                       'title': 'Национальный центр домашних заготовок США: фруктовая заготовка с уменьшенным '
                                'сахаром',
                       'url': 'https://nchfp.uga.edu/how/make-jam-jelly/reduced-sugar-peach-pineapple-spread'},
 'cia_demi_glace': {'id': 'cia_demi_glace',
                    'title': 'Кулинарный институт Америки: классический демиглас',
                    'url': 'https://www.ciachef.edu/wp-content/uploads/2024/07/examining-sauces.pdf'},
 'libre_dark_stock_section': {'id': 'libre_dark_stock_section',
                              'title': 'LibreTexts: тёмный бульон и демиглас',
                              'url': 'https://workforce.libretexts.org/Bookshelves/Food_Production_Service_and_Culinary_Arts/Flavors_of_the_Saucier%3A_Stocks_Sauces_and_Soups_%28Zeringue_and_Thibodeaux%29/01%3A_Chapters/1.02%3A_Brown_Stocks_and_Demi-Glace'},
 'libre_light_stock_section': {'id': 'libre_light_stock_section',
                               'title': 'LibreTexts: светлые бульоны',
                               'url': 'https://workforce.libretexts.org/Bookshelves/Food_Production_Service_and_Culinary_Arts/Flavors_of_the_Saucier%3A_Stocks_Sauces_and_Soups_%28Zeringue_and_Thibodeaux%29/01%3A_Chapters/1.01%3A_Light_Stocks'},
 'oregon_potato_mash': {'id': 'oregon_potato_mash',
                        'title': 'Университет штата Орегон: варка картофеля для пюре',
                        'url': 'https://medlineplus.gov/recipes/mashed-potatoes/'},
 'oldways_pasta_tips': {'id': 'oldways_pasta_tips',
                        'title': 'Олдвейс: как варить макароны, с. 23',
                        'url': 'https://oldwayspt.org/wp-content/uploads/2024/06/TruthAboutPasta16.pdf'},
 'fn_salt_browned_mushrooms': {'id': 'fn_salt_browned_mushrooms',
                               'title': 'Кулинарная сеть «Фуд Нетворк»: когда солить жареные грибы',
                               'url': 'https://www.foodnetwork.com/recipes/robert-irvine/sauteed-mushrooms-recipe-1946849'},
 'fn_salt_onion_early': {'id': 'fn_salt_onion_early',
                         'title': 'Кулинарная сеть «Фуд Нетворк»: соль при жарке лука',
                         'url': 'https://www.foodnetwork.com/recipes/alton-brown/french-onion-soup-recipe-1939059'},
 'umaine_pan_oil': {'id': 'umaine_pan_oil',
                    'title': 'Университет штата Мэн: подготовка сковороды с маслом',
                    'url': 'https://extension.umaine.edu/food-health/recipes/crepes/'},
 'blueapron_salmon_crust': {'id': 'blueapron_salmon_crust',
                            'title': '«Блю Эйпрон»: как жарить рыбу кожей вниз',
                            'url': 'https://www.blueapron.com/recipes/standard-meal-kit/pan-seared-salmon-calabrian-mayo-with-roasted-potatoes-sauteed-veggies'},
 'umass_tamari_marinade': {'id': 'umass_tamari_marinade',
                           'title': 'Медицинская школа Массачусетса: тамари вместо соевого соуса в маринаде',
                           'url': 'https://www.umassmed.edu/nutrition/ibd-aid/entrees/stir-fried-vegetables-with-teriyaki-marinated-chicken-or-tofu/'}}

PATCHES = {'tip-myaso-zamorozit-snova': {'before': {'answer': 'Если мясо оттаивало в холодильнике, его можно снова '
                                                    'заморозить сырым, но оно станет суше. Если оттаяло иначе, '
                                                    'сначала приготовь его, потом замораживай. Европейское '
                                                    'агентство EFSA советует вообще не замораживать оттаявшее '
                                                    'снова.',
                                          'sources': ['c6-efsa-europa-eu-1',
                                                      'c6-nhs-uk-1',
                                                      'c6-extension-illinois-edu-1'],
                                          'checked': '2026-11-25'},
                               'edits': [{'number': 'N01',
                                          'replace': [('Если мясо оттаивало в холодильнике, его можно снова '
                                                       'заморозить сырым, но оно станет суше. Если оттаяло иначе, '
                                                       'сначала приготовь его, потом замораживай. Европейское '
                                                       'агентство EFSA советует вообще не замораживать оттаявшее '
                                                       'снова.',
                                                       'Если мясо оттаяло в холодильнике, Университет Иллинойса '
                                                       'разрешает заморозить его сырым, а EFSA советует не '
                                                       'замораживать снова. После холодной воды или микроволновки '
                                                       'сразу приготовь мясо, потом его можно заморозить. Если '
                                                       'мясо пролежало при обычной комнатной температуре дольше 2 '
                                                       'часов, выброси.')],
                                          'add': ['fda_defrost_meat', 'fda_cold_facts'],
                                          'drop': ['c6-nhs-uk-1']}]},
 'yaica-perepelinye': {'before': {'answer': 'Перепелиные яйца кладут в кипящую воду: всмятку — 2 минуты, в '
                                            'мешочек — около 3, вкрутую — 4–5. Потом сразу в холодную воду.',
                                  'sources': ['lh_perepel', 'tj_perepel'],
                                  'checked': '2026-11-28'},
                       'edits': [{'number': 'N02',
                                  'replace': [('Перепелиные яйца кладут в кипящую воду: всмятку — 2 минуты, в '
                                               'мешочек — около 3, вкрутую — 4–5. Потом сразу в холодную воду.',
                                               'Вари перепелиные яйца вкрутую. Залей холодной водой, доведи до '
                                               'кипения и убавь огонь. После закипания вари примерно 4–5 минут. '
                                               'Проверь, что и белок, и желток твёрдые.')],
                                  'add': ['fss_quail_eggs', 'fda_egg_safety'],
                                  'drop': ['tj_perepel']}]},
 'vr-zakatka': {'before': {'answer': 'Банки кипятят 10 минут. Горячее варенье разливают, оставляя до края 6 мм, '
                                     'закрывают и ставят банки в кипящую воду на 5 минут (выше 300 м над морем — '
                                     'на 10). Старый способ — разлить горячим, закатать и перевернуть без '
                                     'кипячения банок — службы безопасности США больше не советуют: может '
                                     'появиться плесень.',
                           'sources': ['nchfp_jars', 'ohio_jam', 'illinois_jam', 'nchfp_jam'],
                           'checked': '2026-11-25'},
                'edits': [{'number': 'N03',
                           'replace': [('Банки кипятят 10 минут. Горячее варенье разливают, оставляя до края 6 '
                                        'мм, закрывают и ставят банки в кипящую воду на 5 минут (выше 300 м над '
                                        'морем — на 10). Старый способ — разлить горячим, закатать и перевернуть '
                                        'без кипячения банок — службы безопасности США больше не советуют: может '
                                        'появиться плесень.',
                                        'Для варенья без добавленного пектина по рецепту Национального центра '
                                        'домашних заготовок США возьми стерильные банки на полпинты или пинту. '
                                        'Разлей горячее варенье, закрой банки и обработай их в кипящей воде. До '
                                        '1000 футов над морем кипяти 5 минут, от 1001 до 6000 футов — 10 минут, '
                                        'выше 6000 футов — 15 минут. Для другого рецепта следуй его режиму.')],
                           'add': ['oregon_wild_jam'],
                           'drop': ['nchfp_jars', 'ohio_jam', 'illinois_jam']}]},
 'pechen': {'before': {'answer': 'Говяжью печень варят после закипания: небольшими кусками 15–20 минут, крупным '
                                 'куском 30–45. Солят в конце: соль в начале делает печень жёсткой. Готова, когда '
                                 'нож входит легко и сок светлый.',
                       'sources': ['lh_pechen', 'fb_myaso'],
                       'checked': '2026-11-28'},
            'edits': [{'number': 'N04',
                       'replace': [('Готова, когда нож входит легко и сок светлый.',
                                    'Проверь термометром самую толстую часть куска. Служба безопасности пищевых '
                                    'продуктов США для говяжьей печени указывает 71,1 °C, Квебек — 63 °C. Для '
                                    'общего ориентира бери большее число.')],
                       'add': ['usda_beef_internal', 'quebec_offal', 'osu_internal_temp_units'],
                       'drop': []},
                      {'number': 'N28',
                       'replace': [('Говяжью печень варят после закипания: небольшими кусками 15–20 минут, '
                                    'крупным куском 30–45.',
                                    'Небольшие куски говяжьей печени вари после закипания 15–20 минут. Для '
                                    'крупного куска «ФБ» даёт 30 минут, «Лайфхакер» — 40–45 минут.')],
                       'add': [],
                       'drop': []},
                      {'number': 'N38',
                       'replace': [('Солят в конце: соль в начале делает печень жёсткой.',
                                    'В «Лайфхакере» солят в конце, в «Гастрономе» — в начале.')],
                       'add': ['gastronom_boiled_liver'],
                       'drop': []}]},
 'tip-botulizm': {'before': {'answer': 'Ботулизм опасен в закатанных банках с грибами, мясом, рыбой и овощами без '
                                       'уксуса: морковью, свёклой, укропом. Токсин не меняет вкус и запах. '
                                       'Вздутую банку и банку, о которой не знаешь, как её закатывали, не пробуют '
                                       'и не кипятят, а выбрасывают. Заготовки держат в холоде. Обычные на вид '
                                       'домашние консервы перед едой кипятят: 15–20 минут по совету '
                                       'Роспотребнадзора или 10 минут по совету CDC (США).',
                             'sources': ['rpn_botulizm', 'cdc_canning'],
                             'checked': '2026-11-25'},
                  'edits': [{'number': 'N05',
                             'replace': [('Ботулизм опасен в закатанных банках с грибами, мясом, рыбой и овощами '
                                          'без уксуса: морковью, свёклой, укропом. Токсин не меняет вкус и запах. '
                                          'Вздутую банку и банку, о которой не знаешь, как её закатывали, не '
                                          'пробуют и не кипятят, а выбрасывают. Заготовки держат в холоде. '
                                          'Обычные на вид домашние консервы перед едой кипятят: 15–20 минут по '
                                          'совету Роспотребнадзора или 10 минут по совету CDC (США).',
                                          'Если не знаешь, как сделаны домашние консервы, или банка вздулась, '
                                          'выброси их и не пробуй. Для домашних томатов и низкокислотных '
                                          'консервов CDC (США) советует кипятить содержимое 10 минут ниже 1000 '
                                          'футов над морем, добавляя 1 минуту на каждые дополнительные 1000 '
                                          'футов. Роспотребнадзор советует кипятить домашние консервы на водяной '
                                          'бане 15–20 минут.')],
                             'add': ['rpn_canning_safety'],
                             'drop': ['rpn_botulizm']}]},
 'ravioli': {'before': {'answer': 'Свежие равиоли варят в подсоленной воде 4–5 минут, замороженные — 4–6. Готовы, '
                                  'когда всплыли. Сухие варят по упаковке, обычно дольше.',
                        'sources': ['foodess_ravioli', 'foodrepublic_pasta'],
                        'checked': '2026-11-28'},
             'edits': [{'number': 'N06',
                        'replace': [('Свежие равиоли варят в подсоленной воде 4–5 минут, замороженные — 4–6. '
                                     'Готовы, когда всплыли. Сухие варят по упаковке, обычно дольше.',
                                     'Свежие равиоли вари примерно 4–5 минут, замороженные — 4–6 минут. Сухие '
                                     'вари по упаковке. Когда всплывут, проверь текстуру теста. Если начинка из '
                                     'сырого мяса, проверь термометром не меньше 74 °C в центре, как советует '
                                     'FDA.')],
                        'add': ['fda_stuffed_pasta', 'wa_stuffed_pasta'],
                        'drop': []}]},
 'struchkovaya-fasol': {'before': {'answer': 'Стручковую фасоль варят в кипящей воде 6–10 минут, замороженную — '
                                             '10–15. На пару — 5–8 минут.',
                                   'sources': ['dummies_veg', 'fdl_veg', 'fb_zamorozh', 'va'],
                                   'checked': '2026-11-28'},
                        'edits': [{'number': 'N07',
                                   'replace': [('Стручковую фасоль варят в кипящей воде 6–10 минут, замороженную '
                                                '— 10–15. На пару — 5–8 минут.',
                                                'Свежую стручковую фасоль вари в кипящей воде. Немецкий BfR '
                                                'указывает не менее 30 минут, пищевая служба Дании — 10–15 минут '
                                                'в зависимости от размера. Для общего ориентира бери 30 минут. '
                                                'Замороженную фасоль готовь по инструкции на упаковке.')],
                                   'add': ['bfr_green_beans', 'dk_green_beans', 'fs_frozen_pack'],
                                   'drop': ['dummies_veg', 'fdl_veg', 'fb_zamorozh', 'va']}]},
 'tip-ryba-zasol': {'before': {'answer': 'Соль и маринад паразитов в сырой рыбе не убивают. Рыбу для слабосолёной '
                                         'или маринованной сначала замораживают: по правилам Великобритании — при '
                                         '−20 °C не меньше суток или при −35 °C не меньше 15 часов, по правилам '
                                         'FDA (США) — при −20 °C 7 дней. Время считают с момента, когда рыба '
                                         'промёрзла насквозь.',
                               'sources': ['uk_fsa_fish', 'fss_fish', 'fda_fish'],
                               'checked': '2026-11-25'},
                    'edits': [{'number': 'N08',
                               'replace': [('Соль и маринад паразитов в сырой рыбе не убивают. Рыбу для '
                                            'слабосолёной или маринованной сначала замораживают: по правилам '
                                            'Великобритании — при −20 °C не меньше суток или при −35 °C не меньше '
                                            '15 часов, по правилам FDA (США) — при −20 °C 7 дней. Время считают с '
                                            'момента, когда рыба промёрзла насквозь.',
                                            'Для слабого посола или маринада бери рыбу, которую поставщик '
                                            'подготовил для еды без готовки. Один посол или маринад от паразитов '
                                            'не защищает. Если на упаковке есть инструкция по готовке или ты не '
                                            'уверен, что рыбу можно есть сырой, приготовь её.')],
                               'add': ['fsanz_fish_raw'],
                               'drop': ['uk_fsa_fish']},
                              {'number': 'N42',
                               'replace': [('по правилам FDA (США) — при −20 °C 7 дней. Время считают с момента, '
                                            'когда рыба промёрзла насквозь.',
                                            'по правилам FDA (США) — 7 суток суммарно в морозильнике при −20 °C '
                                            'или ниже. Для британских режимов время считают после охлаждения до '
                                            'нужной температуры во всех частях.')],
                               'add': ['mn_fish_7days'],
                               'drop': [],
                               'superseded_by': ['N08']},
                              {'number': 'N57',
                               'replace': [('Рыбу для слабосолёной или маринованной сначала замораживают',
                                            'Рыбу для слабосолёной или маринованной закуски сначала '
                                            'замораживают')],
                               'add': [],
                               'drop': [],
                               'superseded_by': ['N08']}]},
 'baranina': {'before': {'answer': 'Баранину варят на слабом огне после закипания: кусками 1,5–2 часа, молодую — '
                                   'около 1,5 часа. Готова, когда вилка входит легко.',
                         'sources': ['lh_baranina', 'fb_myaso'],
                         'checked': '2026-11-28'},
              'edits': [{'number': 'N09',
                         'replace': [('Готова, когда вилка входит легко.',
                                      'Мягкость проверь вилкой, температуру — термометром. Для цельных кусков США '
                                      'и Минздрав Канады указывают от 63 °C внутри. По совету США дай мясу '
                                      'постоять 3 минуты. Немецкий BfR для мяса советует не меньше 70 °C во всех '
                                      'частях 2 минуты.')],
                         'add': ['fs_temp_chart', 'hc_temp', 'bfr_vorkochen'],
                         'drop': []},
                        {'number': 'N29',
                         'replace': [('Баранину варят на слабом огне после закипания: кусками 1,5–2 часа, молодую '
                                      '— около 1,5 часа.',
                                      'В кастрюле по «Лайфхакеру» после закипания вари баранину 30 минут на '
                                      'среднем огне, затем ещё 1–1,5 часа на слабом. Некрупным кускам может '
                                      'хватить меньшего времени.')],
                         'add': [],
                         'drop': []}]},
 'krolik': {'before': {'answer': 'Кролика кусками варят 35–50 минут, целую тушку — около 1,5 часа. Готов, когда '
                                 'мясо легко отходит от кости.',
                       'sources': ['ti_myaso', 'fb_myaso'],
                       'checked': '2026-11-28'},
            'edits': [{'number': 'N10',
                       'replace': [('Готов, когда мясо легко отходит от кости.',
                                    'Проверь термометром самую толстую часть. Служба США для кролика указывает от '
                                    '71 °C, немецкий BfR для мяса — от 70 °C во всех частях 2 минуты, Минздрав '
                                    'Канады для мелкой дичи — 74 °C.')],
                       'add': ['fs_temp_chart', 'usda_rabbit_cooking', 'bfr_vorkochen', 'hc_temp'],
                       'drop': []},
                      {'number': 'N39',
                       'replace': [('Кролика кусками варят 35–50 минут, целую тушку — около 1,5 часа.',
                                    'Небольшие кусочки кролика по «Техинсайдеру» вари около 35–40 минут. «ФБ» '
                                    'даёт 45–50 минут для нарезанной тушки и 1,5 часа для целой.')],
                       'add': [],
                       'drop': []}]},
 'fasol-chernaya': {'before': {'answer': 'Чёрную фасоль замачивают на 6–8 часов или на ночь. Воду после '
                                         'замачивания слей, вари в свежей. Первые 30 минут вари на бурном '
                                         'кипении, потом убавь огонь. Всего варят 1–1,5 часа, по другим данным до '
                                         '2 часов.',
                               'sources': ['hc_beans', 'ndsu', 'kstate_beans', 'umaine'],
                               'checked': '2026-11-24'},
                    'edits': [{'number': 'N30', 'replace': [], 'add': ['efsa_legume_boiling'], 'drop': []}]},
 'fasol-belaya': {'before': {'answer': 'Белую фасоль замачивают на 6–8 часов или на ночь. Воду после замачивания '
                                       'слей, вари в свежей. Первые 30 минут вари на бурном кипении, потом убавь '
                                       'огонь. Мелкую варят всего 1,5–2 часа (по другим данным 1–1,5), крупную — '
                                       '45–60 минут.',
                             'sources': ['hc_beans', 'ndsu', 'umaine', 'kstate_beans'],
                             'checked': '2026-11-24'},
                  'edits': [{'number': 'N30', 'replace': [], 'add': ['efsa_legume_boiling'], 'drop': []}]},
 'fasol-pinto': {'before': {'answer': 'Фасоль пинто замачивают на 6–8 часов или на ночь. Воду после замачивания '
                                      'слей, вари в свежей. Первые 30 минут вари на бурном кипении, потом убавь '
                                      'огонь. Всего варят 1,5–2 часа, по другим данным 1–1,5.',
                            'sources': ['hc_beans', 'ndsu', 'umaine', 'kstate_beans'],
                            'checked': '2026-11-24'},
                 'edits': [{'number': 'N30', 'replace': [], 'add': ['efsa_legume_boiling'], 'drop': []}]},
 'fasol-lima': {'before': {'answer': 'Фасоль лима замачивают на ночь. Воду после замачивания слей, вари в свежей. '
                                     'Первые 30 минут вари на бурном кипении, потом убавь огонь. Крупную варят '
                                     'всего около часа (по другим данным до 1,5 часа), мелкую — 45–60 минут.',
                           'sources': ['hc_beans', 'umaine', 'kstate_beans', 'uaf_beans'],
                           'checked': '2026-11-24'},
                'edits': [{'number': 'N30', 'replace': [], 'add': ['efsa_legume_boiling'], 'drop': []}]},
 'tip-zasol-isportilos': {'before': {'answer': 'Белая пенка и муть в рассоле — обычное брожение: пенку снимают. '
                                               'Если овощи стали мягкими или склизкими, неприятно пахнут или '
                                               'покрылись плесенью — их выбрасывают, не пробуя.',
                                     'sources': ['ucmfp_dill', 'csu_kraut', 'newsru_ogurcy'],
                                     'checked': '2026-11-25'},
                          'edits': [{'number': 'N47',
                                     'replace': [('Белая пенка и муть в рассоле — обычное брожение: пенку '
                                                  'снимают. Если овощи стали мягкими или склизкими, неприятно '
                                                  'пахнут или покрылись плесенью — их выбрасывают, не пробуя.',
                                                  'Плоская белая плёнка на рассоле бывает дрожжевой. У капусты '
                                                  'такую плёнку снимают. Если на овощах или рассоле есть плесень, '
                                                  'выброси всю заготовку. Так же поступи, если огурцы стали '
                                                  'мягкими, скользкими или дурно пахнут. Не пробуй подозрительную '
                                                  'заготовку.')],
                                     'add': ['uc_ferment_faults', 'fda_store_food'],
                                     'drop': ['newsru_ogurcy']}]},
 'vr-zhidkoe': {'before': {'answer': 'Не спеши: банки не трогают 12 часов, а некоторые джемы густеют до 2 недель, '
                                     'особенно сливовые. Не загустел — его переваривают небольшими порциями, по 4 '
                                     'стакана, с лимонным соком или пектином и снова раскладывают по стерильным '
                                     'банкам.',
                           'sources': ['nchfp_jam_problems', 'isu_jam', 'ndsu_remake'],
                           'checked': '2026-11-23'},
                'edits': [{'number': 'N11',
                           'replace': [('Не спеши: банки не трогают 12 часов, а некоторые джемы густеют до 2 '
                                        'недель, особенно сливовые. Не загустел — его переваривают небольшими '
                                        'порциями, по 4 стакана, с лимонным соком или пектином и снова '
                                        'раскладывают по стерильным банкам.',
                                        'Дай джему постоять после обработки хотя бы 12 часов. Некоторые джемы '
                                        'густеют до 2 недель. Если решишь переварить, бери по 4 стакана и следуй '
                                        'проверенному рецепту с лимонным соком или пектином. Чтобы убрать джем в '
                                        'шкаф, разложи его в стерильные банки, закрой новыми крышками и обработай '
                                        'в кипящей воде по таблице для размера банок и высоты.')],
                           'add': ['nchfp_remake_jelly'],
                           'drop': ['nchfp_jam_problems']}]},
 'vr-pyatiminutka': {'before': {'answer': 'Пятиминутка: ягоды засыпают сахаром, ждут сок, доводят до кипения и '
                                          'варят 5 минут. Сахара часто меньше, чем ягод, она жиже и хранится в '
                                          'холодильнике. В некоторых рецептах её варят три раза по 5 минут, '
                                          'остужая между варками, и закатывают.',
                                'sources': ['tj_pyatiminutka', 'halva_malina', 'lh_pyatiminutka'],
                                'checked': '2026-11-23'},
                     'edits': [{'number': 'N12',
                                'replace': [('В некоторых рецептах её варят три раза по 5 минут, остужая между '
                                             'варками, и закатывают.',
                                             'Встречается и варка по 5 минут три раза с остыванием между варками. '
                                             'Для хранения в шкафу возьми проверенный рецепт и обработай '
                                             'наполненные банки по нему.')],
                                'add': ['psu_open_kettle'],
                                'drop': []},
                               {'number': 'N43',
                                'replace': [('Сахара часто меньше, чем ягод, она жиже и хранится в холодильнике.',
                                             'Соотношение сахара и ягод бери из рецепта. Пятиминутку без '
                                             'обработки наполненной банки храни в холодильнике и съешь в '
                                             'ближайшее время.')],
                                'add': ['osu_jam_cooling'],
                                'drop': ['tj_pyatiminutka']}]},
 'tip-promyt-ris': {'before': {'answer': 'Рис лучше промыть: вода смывает пыль и шелуху. Про мышьяк источники '
                                         'расходятся: по одним данным промывка убирает большую его часть, по '
                                         'данным FDA (США) почти не влияет — заметно снижает его только варка в '
                                         'большом количестве воды, как макароны. Про липкость тоже спорят: одно '
                                         'исследование разницы не нашло, липкость больше зависит от сорта.',
                               'sources': ['ci_rinse', 'conv_rice'],
                               'checked': '2026-11-25'},
                    'edits': [{'number': 'N13',
                               'replace': [('Рис лучше промыть: вода смывает пыль и шелуху. Про мышьяк источники '
                                            'расходятся: по одним данным промывка убирает большую его часть, по '
                                            'данным FDA (США) почти не влияет — заметно снижает его только варка '
                                            'в большом количестве воды, как макароны. Про липкость тоже спорят: '
                                            'одно исследование разницы не нашло, липкость больше зависит от '
                                            'сорта.',
                                            'Рис можно промыть, чтобы смыть пыль и шелуху. По данным FDA, '
                                            'промывание слабо влияет на содержание мышьяка в готовом рисе. Варка '
                                            'в избытке воды со сливом снижает содержание неорганического мышьяка. '
                                            'Исследования о промывании биодоступной части измеряют другой '
                                            'показатель. В одном опыте липкость зависела от сорта риса.')],
                               'add': ['fda_rice_arsenic'],
                               'drop': ['ci_rinse']}]},
 'midii': {'before': {'answer': 'Свежие мидии в раковинах варят 3–7 минут, пока не раскроются, свежемороженые — '
                                '5–10, варёно-мороженые — 3–4. Очищенные варёно-мороженые — 2–3 минуты. Время '
                                'считают от нового закипания. Мидии, которые не раскрылись, выбрасывают.',
                      'sources': ['lh_midii', 'dailymeal_midii'],
                      'checked': '2026-11-28'},
           'edits': [{'number': 'N14',
                      'replace': [('Свежие мидии в раковинах варят 3–7 минут, пока не раскроются',
                                   'Свежие мидии в раковинах по совету FoodSafety.gov (США) вари до раскрытия. '
                                   'Служба рыболовства Канады советует варить ещё 3–5 минут после раскрытия')],
                      'add': ['fs_temp_chart', 'canada_shellfish_boiling'],
                      'drop': []},
                     {'number': 'N40',
                      'replace': [(', свежемороженые — 5–10, варёно-мороженые — 3–4. Очищенные варёно-мороженые — '
                                   '2–3 минуты. Время считают от нового закипания.',
                                   '. Для сырых и варёно-мороженых мидий из пакета следуй его инструкции.')],
                      'add': ['fs_frozen_pack', 'fda_seafood'],
                      'drop': ['dailymeal_midii']}]},
 'zapek-kurica': {'before': {'answer': 'Курицу запекают при 177 °C (350 °F). Целую 1,4–1,8 кг — 1¼–1½ часа, '
                                       '2,3–3,2 кг — 2–2¼ часа; с начинкой ещё 15–30 минут. Грудку на кости — '
                                       '30–40 минут, без кости — 20–30, бёдра и ножки — 40–50. Готова, когда в '
                                       'самом толстом месте грудки, в бедре и у крыла 74 °C; если есть начинка — '
                                       '74 °C и в её середине.',
                             'sources': ['fsis_chicken', 'fs_roast'],
                             'checked': '2026-11-25'},
                  'edits': [{'number': 'N15',
                             'replace': [('Курицу запекают при 177 °C (350 °F). Целую 1,4–1,8 кг — 1¼–1½ часа, '
                                          '2,3–3,2 кг — 2–2¼ часа; с начинкой ещё 15–30 минут. Грудку на кости — '
                                          '30–40 минут, без кости — 20–30, бёдра и ножки — 40–50. Готова, когда в '
                                          'самом толстом месте грудки, в бедре и у крыла 74 °C; если есть начинка '
                                          '— 74 °C и в её середине.',
                                          'Целую курицу без начинки запекай при 177 °C. Для тушки 3–4 фунта '
                                          'ориентир США — 1¼–1½ часа, для 5–7 фунтов — 2–2¼ часа. Замерь '
                                          'температуру в толще грудки, внутри бедра и крыла. Для целой тушки США '
                                          'указывают 74 °C, Минздрав Канады — 82 °C. Для частей птицы и центра '
                                          'начинки обе службы указывают 74 °C.')],
                             'add': ['fs_temp_chart', 'hc_temp'],
                             'drop': ['fsis_chicken']}]},
 'tip-rukav': {'before': {'answer': 'В рукав кладут ложку муки и встряхивают, чтобы он не лопнул, а сверху делают '
                                    'несколько надрезов для пара. Духовку — не выше 200 °C или как написано на '
                                    'упаковке. Курица готова, когда в грудке, бедре и у крыла 74 °C.',
                          'sources': ['reynolds_bag', 'cooksinfo_bag'],
                          'checked': '2026-11-25'},
               'edits': [{'number': 'N15',
                          'replace': [('Курица готова, когда в грудке, бедре и у крыла 74 °C.',
                                       'Для целой курицы измерь температуру в толще грудки, внутри бедра и крыла. '
                                       'Службы США указывают 74 °C, Минздрав Канады — 82 °C. У частей птицы обе '
                                       'службы указывают 74 °C.')],
                          'add': ['fs_temp_chart', 'hc_temp', 'fs_roast'],
                          'drop': []},
                         {'number': 'N52',
                          'replace': [('В рукав кладут ложку муки', 'В рукав кладут столовую ложку муки')],
                          'add': [],
                          'drop': []}]},
 'kurica-varka': {'before': {'answer': 'Курицу варят на слабом огне, время считают от закипания: филе грудки — '
                                       '15–20 минут, грудку на кости — 20–30, целую тушку — 1–1,5 часа. Готова, '
                                       'когда внутри 74 °C. Для сочного мяса клади курицу в кипящую воду, для '
                                       'бульона — в холодную.',
                             'sources': ['lh_kurica', 'fn_chicken'],
                             'checked': '2026-11-23'},
                  'edits': [{'number': 'N15',
                             'replace': [('Курицу варят на слабом огне, время считают от закипания: филе грудки — '
                                          '15–20 минут, грудку на кости — 20–30, целую тушку — 1–1,5 часа. '
                                          'Готова, когда внутри 74 °C. Для сочного мяса клади курицу в кипящую '
                                          'воду, для бульона — в холодную.',
                                          'После закипания убавь огонь. Для филе грудки ориентир 15–20 минут, для '
                                          'грудки на кости — 20–30 минут, для целой курицы — около 1–1,5 часа, в '
                                          'зависимости от размера. У целой тушки США указывают 74 °C внутри, '
                                          'Минздрав Канады — 82 °C. У частей птицы обе службы указывают 74 °C. '
                                          'Для бульона начни с холодной воды.')],
                             'add': ['fs_temp_chart', 'hc_temp'],
                             'drop': []}]},
 'zapek-svinina': {'before': {'answer': 'Свиную корейку 0,9–2,3 кг запекают при 177 °C (350 °F) по 20 минут на '
                                        'каждые 450 г. Вырезку 0,2–0,7 кг — при 220–230 °C, всего 20–27 минут. '
                                        'Готова при 63 °C внутри, потом 3 минуты отдыха.',
                              'sources': ['fsis_pork', 'fs_roast'],
                              'checked': '2026-11-23'},
                   'edits': [{'number': 'N16',
                              'replace': [('Свиную корейку 0,9–2,3 кг запекают при 177 °C (350 °F) по 20 минут на '
                                           'каждые 450 г. Вырезку 0,2–0,7 кг — при 220–230 °C, всего 20–27 минут. '
                                           'Готова при 63 °C внутри, потом 3 минуты отдыха.',
                                           'Свиную корейку весом 2–5 фунтов запекай при 177 °C примерно по 20 '
                                           'минут на фунт. Вырезку весом ½–1½ фунта — при 218–232 °C, всего 20–27 '
                                           'минут. Измерь температуру внутри. Для цельного куска США указывают 63 '
                                           '°C и 3 минуты отдыха, Минздрав Канады — 71 °C.')],
                              'add': ['fs_temp_chart', 'hc_temp'],
                              'drop': ['fsis_pork']}]},
 'zapek-ryba': {'before': {'answer': 'Рыбу запекают при 230 °C (450 °F) по 10 минут на каждые 2,5 см толщины в '
                                     'самом толстом месте. В фольге или в соусе — ещё 5 минут, замороженную — '
                                     'вдвое дольше. Готова при 63 °C внутри.',
                           'sources': ['clemson_fish', 'ncsu_fish'],
                           'checked': '2026-11-23'},
                'edits': [{'number': 'N17',
                           'replace': [('Рыбу запекают при 230 °C (450 °F) по 10 минут на каждые 2,5 см толщины в '
                                        'самом толстом месте. В фольге или в соусе — ещё 5 минут, замороженную — '
                                        'вдвое дольше. Готова при 63 °C внутри.',
                                        'При запекании бери ориентир Университета штата Северная Каролина — 10 '
                                        'минут на дюйм толщины рыбы в самом толстом месте при 450 градусах по '
                                        'Фаренгейту. В соусе или фольге добавь 5 минут, замороженную готовь вдвое '
                                        'дольше. Проверь температуру внутри. Службы США указывают 63 °C, Минздрав '
                                        'Канады — 70 °C.')],
                           'add': ['fs_temp_chart', 'hc_temp'],
                           'drop': []}]},
 'tip-yaica-varenye-hranit': {'before': {'answer': 'Яйца вкрутую хранятся в холодильнике до 7 дней после варки, в '
                                                   'скорлупе или очищенные. Держи их в закрытом контейнере. При '
                                                   'обычной комнатной температуре не оставляй яйца дольше 2 '
                                                   'часов.',
                                         'sources': ['c6-fda-gov-1', 'c6-canada-ca-4'],
                                         'checked': '2026-11-25'},
                              'edits': [{'number': 'N18',
                                         'replace': [('Яйца вкрутую хранятся в холодильнике до 7 дней после '
                                                      'варки, в скорлупе или очищенные. Держи их в закрытом '
                                                      'контейнере. При обычной комнатной температуре не оставляй '
                                                      'яйца дольше 2 часов.',
                                                      'Яйца вкрутую держи в холодильнике в закрытом контейнере. '
                                                      'Пищевая служба Шотландии указывает до 2 дней, FDA и '
                                                      'Минздрав Канады — до недели после варки. Срок относится к '
                                                      'яйцам в скорлупе и очищенным. При обычной комнатной '
                                                      'температуре не держи их дольше 2 часов.')],
                                         'add': ['fss_store_eggs'],
                                         'drop': []}]},
 'cook-yaica-vsmyatku': {'before': {'answer': 'Яйцо всмятку вари в кипящей воде 6–7 минут. Опускай его в кипяток '
                                              'аккуратно, ложкой.',
                                    'sources': ['c6-students-duke-edu-1', 'c6-usu-edu-1', 'c6-ams-usda-gov-1'],
                                    'checked': '2026-11-25'},
                         'edits': [{'number': 'N19',
                                    'replace': [('Яйцо всмятку вари в кипящей воде 6–7 минут. Опускай его в '
                                                 'кипяток аккуратно, ложкой.',
                                                 'Для яйца с жидким желтком возьми пастеризованное яйцо в '
                                                 'скорлупе, как советует FDA. Аккуратно опусти ложкой в кипящую '
                                                 'воду и вари 6–7 минут.')],
                                    'add': ['fda_egg_safety'],
                                    'drop': ['c6-students-duke-edu-1']}]},
 'krevetki': {'before': {'answer': 'Сырые (серые) креветки кладут в кипящую подсоленную воду: мелкие — около 2 '
                                   'минут, крупные дольше, до 5–10 минут. Готовы, когда порозовели, согнулись '
                                   'буквой «С», а мякоть стала плотной и непрозрачной; свернулись кольцом — '
                                   'переварены. Варёно-мороженые (розовые) уже готовы: их только размораживают и '
                                   'греют.',
                         'sources': ['tj_shrimp', 'lh_shrimp', 'fn_shrimp', 'fda_seafood'],
                         'checked': '2026-11-25'},
              'edits': [{'number': 'N20',
                         'replace': [('Сырые (серые) креветки кладут в кипящую подсоленную воду: мелкие — около 2 '
                                      'минут, крупные дольше, до 5–10 минут. Готовы, когда порозовели, согнулись '
                                      'буквой «С», а мякоть стала плотной и непрозрачной; свернулись кольцом — '
                                      'переварены. Варёно-мороженые (розовые) уже готовы: их только размораживают '
                                      'и греют.',
                                      'Смотри на упаковке, сырые креветки или варёно-мороженые. Панцирь у сырых '
                                      'бывает красноватым. Сырые вари в подсоленной воде до плотной, непрозрачной '
                                      'мякоти с жемчужным оттенком, как советует FDA. Варёно-мороженые готовь по '
                                      'инструкции на упаковке.')],
                         'add': ['fs_frozen_pack'],
                         'drop': ['tj_shrimp']}]},
 'raki': {'before': {'answer': 'Раков варят после нового закипания: мелких — 10–15 минут, средних — 15–25, '
                               'крупных — от 18–20 до 30–45. Источники расходятся. Готовы, когда панцирь '
                               'ярко-красный. После варки их оставляют в отваре ещё на 10–15 минут.',
                     'sources': ['rm_raki', 'lady_raki'],
                     'checked': '2026-11-28'},
          'edits': [{'number': 'N21',
                     'replace': [('Раков варят после нового закипания: мелких — 10–15 минут, средних — 15–25, '
                                  'крупных — от 18–20 до 30–45. Источники расходятся. Готовы, когда панцирь '
                                  'ярко-красный. После варки их оставляют в отваре ещё на 10–15 минут.',
                                  'Вари раков в кипящей воде. Время зависит от размера. Проверь термометром '
                                  'мякоть в самой толстой части. CDC (США) для пресноводных раков указывает не '
                                  'меньше 63 °C, Минздрав Канады для ракообразных — 74 °C. Красный панцирь служит '
                                  'подсказкой.')],
                     'add': ['cdc_crayfish_cook', 'hc_temp'],
                     'drop': []}]},
 'tip-krem-chiz': {'before': {'answer': 'Для крема-чиз бери жирный сливочный сыр в брикете, не в ванночке: в '
                                        'мягком больше воды, и крем течёт. Масло и сыр — комнатной температуры. '
                                        'Не перебивай: от долгого взбивания крем жидеет. Потёк — добавь сахарной '
                                        'пудры или охлади 10–15 минут и перемешай. В холодильнике хранится до 5 '
                                        'дней, по некоторым рецептам — до недели.',
                              'sources': ['kr_sally_cc', 'kr_sugargeek_cc', 'kr_preppy_cc', 'kr_sparrow_cc'],
                              'checked': None},
                   'edits': [{'number': 'N22',
                              'replace': [('Для крема-чиз бери жирный сливочный сыр в брикете, не в ванночке: в '
                                           'мягком больше воды, и крем течёт. Масло и сыр — комнатной '
                                           'температуры. Не перебивай: от долгого взбивания крем жидеет. Потёк — '
                                           'добавь сахарной пудры или охлади 10–15 минут и перемешай. В '
                                           'холодильнике хранится до 5 дней, по некоторым рецептам — до недели.',
                                           'Для крема-чиз бери жирный сливочный сыр в брикете. Мягкий сыр из '
                                           'ванночки даёт жидкий крем. Масло и сыр доведи до комнатной '
                                           'температуры. Взбивай недолго. Если крем мягковат, охлади 10–15 минут '
                                           'и снова перемешай. Готовый крем держи в холодильнике и смотри срок '
                                           'для своего рецепта.')],
                              'add': [],
                              'drop': ['kr_preppy_cc']}]},
 'vr-hranenie': {'before': {'answer': 'Закрытые и прокипячённые банки хранят в сухом тёмном прохладном месте и '
                                      'лучше съесть за год. Открытую банку — в холодильник. Сырое варенье без '
                                      'варки — в холодильнике до 4 недель или в морозилке до года.',
                            'sources': ['nchfp_jam_problems', 'ohio_jam', 'illinois_jam'],
                            'checked': '2026-11-23'},
                 'edits': [{'number': 'N23',
                            'replace': [('Закрытые и прокипячённые банки хранят в сухом тёмном прохладном месте и '
                                         'лучше съесть за год. Открытую банку — в холодильник. Сырое варенье без '
                                         'варки — в холодильнике до 4 недель или в морозилке до года.',
                                         'Варенье, обработанное в закрытых банках по проверенному рецепту, держи '
                                         'в сухом тёмном прохладном месте. Оно лучше сохраняет вкус до года. '
                                         'Открытую банку убери в холодильник. Для сырого ягодного джема '
                                         'Национальный центр домашних заготовок США даёт до 3 недель в '
                                         'холодильнике, Университет штата Огайо для сырых джемов — до 4 недель. В '
                                         'морозилке оба указывают до года.')],
                            'add': ['nchfp_jam_store', 'nchfp_berry_jam_raw'],
                            'drop': ['nchfp_jam_problems', 'illinois_jam']}]},
 'fry-maslo-povtor': {'before': {'answer': 'Масло после фритюра можно использовать ещё несколько раз. Остуди, '
                                           'процеди через мелкое сито и храни закрытым в тёмном прохладном месте. '
                                           'Выбрось, если оно потемнело или помутнело, пенится, пахнет прогорклым '
                                           'или дымит раньше обычного. Сколько раз — источники спорят: EatingWell '
                                           'пишет 3–4 раза, Food52 советует смотреть на эти признаки, а не '
                                           'считать.',
                                 'sources': ['food52_oil', 'ew_oil'],
                                 'checked': '2026-11-23'},
                      'edits': [{'number': 'N24',
                                 'replace': [('Остуди, процеди через мелкое сито и храни закрытым в тёмном '
                                              'прохладном месте.',
                                              'Полностью остуди, процеди через мелкое сито, закрой в ёмкости и '
                                              'убери в холодильник.')],
                                 'add': ['psu_frying_oil'],
                                 'drop': []},
                                {'number': 'N45',
                                 'replace': [('Выбрось, если оно потемнело или помутнело, пенится, пахнет '
                                              'прогорклым или дымит раньше обычного. Сколько раз — источники '
                                              'спорят: EatingWell пишет 3–4 раза, Food52 советует смотреть на эти '
                                              'признаки, а не считать.',
                                              'Выбрось масло, если у него изменился цвет или запах, оно начало '
                                              'дымить или пениться.')],
                                 'add': ['cfs_frying_oil', 'psu_frying_oil'],
                                 'drop': ['food52_oil', 'ew_oil']}]},
 'hinkali': {'before': {'answer': 'Свежие хинкали после всплытия варят 4–5 минут, замороженные — 7–10 минут после '
                                  'того, как вода снова закипит. Размораживать не нужно. На пару — 15–20 минут.',
                        'sources': ['lady_hinkali', 'kp_hinkali'],
                        'checked': '2026-11-28'},
             'edits': [{'number': 'N25',
                        'replace': [('Свежие хинкали после всплытия варят 4–5 минут, замороженные — 7–10 минут '
                                     'после того, как вода снова закипит. Размораживать не нужно. На пару — 15–20 '
                                     'минут.',
                                     'В воде свежие хинкали вари ещё 4–5 минут после всплытия. Для покупных '
                                     'замороженных смотри упаковку. «Комсомольская правда» даёт ориентир 7–10 '
                                     'минут после повторного закипания. На пару по «Леди Мэйл» свежим нужно 15–20 '
                                     'минут, замороженным — 20–25 минут. Для сырой мясной начинки проверь в '
                                     'центре не меньше 74 °C.')],
                        'add': ['fda_stuffed_pasta', 'fs_frozen_pack'],
                        'drop': []}]},
 'udon': {'before': {'answer': 'Сухой удон варят 5–12 минут: время зависит от толщины, смотри упаковку. Свежий — '
                               '1–2 минуты. После варки промывают холодной водой.',
                     'sources': ['atk_noodles', 'food52_noodles', 'tj_noodles'],
                     'checked': '2026-11-28'},
          'edits': [{'number': 'N26',
                     'replace': [('Сухой удон варят 5–12 минут: время зависит от толщины, смотри упаковку. Свежий '
                                  '— 1–2 минуты. После варки промывают холодной водой.',
                                  'Сухой удон вари по упаковке. Издание «Американская испытательная кухня» даёт '
                                  '10–12 минут для сухой или полусухой лапши. Свежий сырой домашний удон вари '
                                  'около 10 минут с поправкой на толщину, затем промой холодной водой. Если удон '
                                  'уже сварен, разогрей по упаковке.')],
                     'add': ['joc_udon', 'wellesley_udon_recipe'],
                     'drop': ['food52_noodles', 'tj_noodles']}]},
 'griby': {'before': {'answer': 'Лесные грибы сначала варят 10 минут и сливают воду, потом варят в чистой воде: '
                                'белые — около 30 минут, опята — 20–30, подосиновики и подберёзовики — 30–40. '
                                'Шампиньоны можно не варить: их сразу жарят. Готовы, когда опустились на дно.',
                      'sources': ['lady_griby', 'lh_belye'],
                      'checked': '2026-11-28'},
           'edits': [{'number': 'N31',
                      'replace': [('Лесные грибы сначала варят 10 минут и сливают воду, потом варят в чистой '
                                   'воде: белые — около 30 минут, опята — 20–30, подосиновики и подберёзовики — '
                                   '30–40. Шампиньоны можно не варить: их сразу жарят. Готовы, когда опустились '
                                   'на дно.',
                                   'Готовь только заведомо съедобные лесные грибы, которые хорошо знаешь. Для '
                                   'варки Роспотребнадзор указывает 30–40 минут для белых и подосиновиков, 30 '
                                   'минут для опят. Само по себе оседание на дно не подтверждает, что гриб '
                                   'съедобен.')],
                      'add': ['rpn_fungi_cook', 'rpn_fungi_safety'],
                      'drop': ['lady_griby', 'lh_belye']}]},
 'tip-ogurcy-zasol': {'before': {'answer': 'Солёные огурцы заливают рассолом около 60 г крупной соли на литр '
                                           'воды, держат 2–3 дня в тепле и убирают в холод. В американском '
                                           'проверенном рецепте рассол крепче: полстакана соли и четверть стакана '
                                           'уксуса 5 % на 8 стаканов воды, бродит 3–4 недели при 21–24 °C. '
                                           'Малосольные — 1–2 столовые ложки соли на литр, готовы через сутки.',
                                 'sources': ['newsru_ogurcy', 'ucmfp_dill', 'vkusvill_malosol'],
                                 'checked': '2026-11-23'},
                      'edits': [{'number': 'N32',
                                 'replace': [('Солёные огурцы заливают рассолом около 60 г крупной соли на литр '
                                              'воды, держат 2–3 дня в тепле и убирают в холод. В американском '
                                              'проверенном рецепте рассол крепче: полстакана соли и четверть '
                                              'стакана уксуса 5 % на 8 стаканов воды, бродит 3–4 недели при 21–24 '
                                              '°C. Малосольные — 1–2 столовые ложки соли на литр, готовы через '
                                              'сутки.',
                                              'Для брожения бери проверенный рецепт целиком. В рецепте '
                                              'Национального центра домашних заготовок США огурцы бродят 3–4 '
                                              'недели при 70–75 градусах по Фаренгейту. Рассол сделай по рецепту. '
                                              'Для быстрого варианта Университет штата Орегон заливает огурцы '
                                              'уксусным маринадом и держит в холодильнике 1–3 дня до вкуса. Храни '
                                              'их в холодильнике.')],
                                 'add': ['nchfp_dill_pickles', 'oregon_pickles_fridge'],
                                 'drop': ['newsru_ogurcy', 'vkusvill_malosol']}]},
 'kapusta-belaya': {'before': {'answer': 'Белокочанную капусту четвертинками варят около 12 минут. На пару — 5–8 '
                                         'минут.',
                               'sources': ['dummies_veg', 'va'],
                               'checked': '2026-11-28'},
                    'edits': [{'number': 'N33',
                               'replace': [('Белокочанную капусту четвертинками варят около 12 минут. На пару — '
                                            '5–8 минут.',
                                            'Белокочанную капусту четвертинками вари около 12 минут. На пару, по '
                                            'Университету штата Мэн, тонкой шинковке нужно 3–8 минут, долькам — '
                                            '10–15 минут.')],
                               'add': ['umaine_cabbage_steam'],
                               'drop': ['va']}]},
 'kabachok': {'before': {'answer': 'Кабачок кубиками варят около 10 минут, кольцами — 15–20. По другим данным '
                                   'хватает 3–5 минут. На пару — 4–6 минут. Готов, когда нож входит легко.',
                         'sources': ['lh_kabachki', 'fdl_veg', 'va'],
                         'checked': '2026-11-28'},
              'edits': [{'number': 'N34',
                         'replace': [('Кабачок кубиками варят около 10 минут, кольцами — 15–20. По другим данным '
                                      'хватает 3–5 минут. На пару — 4–6 минут. Готов, когда нож входит легко.',
                                      'Средние кубики молодого кабачка вари в воде около 10 минут, кольца — 15–20 '
                                      'минут. На пару Университет штата Мэн даёт 4–5 минут для мелких кусочков. '
                                      'Для средних кубиков «Лайфхакер» указывает около 15 минут на пару.')],
                         'add': ['umaine_squash_steam'],
                         'drop': ['fdl_veg', 'va']}]},
 'zelenyj-goroshek': {'before': {'answer': 'Свежий зелёный горошек варят 8–12 минут, замороженный — 2–5 минут '
                                           'после закипания. На пару — 3–5 минут.',
                                 'sources': ['fdl_veg', 'fb_zamorozh', 'kstate_veg'],
                                 'checked': '2026-11-28'},
                      'edits': [{'number': 'N35',
                                 'replace': [('Свежий зелёный горошек варят 8–12 минут, замороженный — 2–5 минут '
                                              'после закипания. На пару — 3–5 минут.',
                                              'Свежий лущёный горошек опусти в кипящую воду и проверь мягкость '
                                              'примерно через 2 минуты, как советует Университет Пердью. На пару '
                                              'он тоже готовится около 2 минут. Замороженный по кулинарному '
                                              'источнику вари 2–5 минут после закипания. У покупного смотри '
                                              'упаковку.')],
                                 'add': ['purdue_green_peas', 'fs_frozen_pack'],
                                 'drop': ['fdl_veg', 'kstate_veg']}]},
 'zamorozh-ovoshchi': {'before': {'answer': 'Замороженные овощи не размораживают, а кладут сразу в кипящую воду. '
                                            'Горошек варят 2–5 минут, брокколи и цветную капусту — 5–10, '
                                            'стручковую фасоль — 10–15, кабачок и тыкву — около 15. Замороженные '
                                            'овощи из разных пакетов лучше варить отдельно.',
                                  'sources': ['fb_zamorozh', 'rbc_cvetnaya'],
                                  'checked': '2026-11-28'},
                       'edits': [{'number': 'N36',
                                  'replace': [('Замороженные овощи не размораживают, а кладут сразу в кипящую '
                                               'воду.',
                                               'Большинство овощей вари без разморозки. Целые початки кукурузы '
                                               'сначала частично разморозь. Для покупных смотри упаковку.')],
                                  'add': ['nchfp_frozen_veg', 'fs_frozen_pack'],
                                  'drop': []},
                                 {'number': 'N50',
                                  'replace': [('брокколи и цветную капусту — 5–10',
                                               'брокколи — 5–10 минут, замороженную цветную капусту — 5–7 минут '
                                               'до мягкости'),
                                              ('стручковую фасоль — 10–15, кабачок и тыкву — около 15.',
                                               'стручковую фасоль — 10–15 минут, кабачок и тыкву — около 15 '
                                               'минут.')],
                                  'add': [],
                                  'drop': []}]},
 'pelmeni': {'before': {'answer': 'Пельмени кладут в кипящую воду, после всплытия варят 5–7 минут. Домашние с '
                                  'тонким тестом — около 3 минут, магазинные с говядиной — около 10. '
                                  'Размораживать не нужно. Чтобы проверить, разрежь один. По совету ВкусВилла, '
                                  'внутри должно быть не ниже 75 °C.',
                        'sources': ['lh_pelmeni', 'halva_pelmeni', 'vv_pelmeni'],
                        'checked': '2026-11-28'},
             'edits': [{'number': 'N37',
                        'replace': [('Чтобы проверить, разрежь один. По совету ВкусВилла, внутри должно быть не '
                                     'ниже 75 °C.',
                                     'Термометром проверь центр мясной начинки. FDA для фаршированного теста '
                                     'указывает не меньше 74 °C, ВкусВилл для своих пельменей — 75 °C.')],
                        'add': ['fda_stuffed_pasta'],
                        'drop': []}]},
 'vr-sahar': {'before': {'answer': 'В классическом варенье сахара столько же, сколько ягод: на 1 кг ягод 1 кг '
                                   'сахара. Сахар и загущает, и бережёт от порчи. Если положить меньше, варенье '
                                   'жиже и хранится в холодильнике, а для закатки нужен особый пектин «для малого '
                                   'сахара». Заменители сахара этого не делают: не загущают и не берегут от '
                                   'порчи. С ними варят только по особым рецептам «без сахара».',
                         'sources': ['vkusvill_varenie', 'nur_vishnya', 'osu_jam', 'illinois_jam'],
                         'checked': '2026-11-25'},
              'edits': [{'number': 'N44',
                         'replace': [('В классическом варенье сахара столько же, сколько ягод: на 1 кг ягод 1 кг '
                                      'сахара. Сахар и загущает, и бережёт от порчи. Если положить меньше, '
                                      'варенье жиже и хранится в холодильнике, а для закатки нужен особый пектин '
                                      '«для малого сахара». Заменители сахара этого не делают: не загущают и не '
                                      'берегут от порчи. С ними варят только по особым рецептам «без сахара».',
                                      'В некоторых рецептах берут 1 кг сахара на 1 кг ягод. Сахар помогает '
                                      'варенью загустеть и дольше храниться. Для заготовки с меньшим количеством '
                                      'сахара бери проверенный рецепт. Особый пектин нужен там, где его требует '
                                      'рецепт. Если хочешь заменить сахар, посмотри проверенный рецепт с '
                                      'заменителем.')],
                         'add': ['nchfp_lower_sugar'],
                         'drop': ['vkusvill_varenie', 'illinois_jam']}]},
 'tip-sup-hranit': {'before': {'answer': 'Для супа с мясом или овощами при 4 °C Минздрав Канады указывает 2–3 дня '
                                         'хранения, а американская служба FoodSafety.gov — 3–4 дня. Разлей '
                                         'остаток по неглубоким контейнерам и сразу убери в холодильник. При '
                                         'обычной комнатной температуре не оставляй суп дольше 2 часов.',
                               'sources': ['c6-canada-ca-1', 'c6-foodsafety-gov-1', 'c6-canada-ca-2'],
                               'checked': '2026-11-25'},
                    'edits': [{'number': 'N46',
                               'replace': [('Для супа с мясом или овощами при 4 °C Минздрав Канады указывает 2–3 '
                                            'дня хранения, а американская служба FoodSafety.gov — 3–4 дня. Разлей '
                                            'остаток по неглубоким контейнерам и сразу убери в холодильник. При '
                                            'обычной комнатной температуре не оставляй суп дольше 2 часов.',
                                            'Разлей суп по неглубоким ёмкостям. FDA допускает поставить горячий '
                                            'суп в холодильник сразу, Минздрав Канады — убрать, как только '
                                            'перестанет идти пар. При обычной комнатной температуре уложись в 2 '
                                            'часа. При 4 °C для супов Минздрав Канады даёт 2–3 дня хранения, '
                                            'FoodSafety.gov (США) для супов с овощами или мясом — 3–4 дня.')],
                               'add': ['fda_cold_facts'],
                               'drop': []}]},
 'kartofel': {'before': {'answer': 'Картофель кусками варят 20–30 минут, целым — 30–45. Готов, когда нож входит '
                                   'легко.',
                         'sources': ['montana', 'foodnetwork'],
                         'checked': '2026-11-23'},
              'edits': [{'number': 'N48',
                         'replace': [('Картофель кусками варят 20–30 минут, целым — 30–45. Готов, когда нож '
                                      'входит легко.',
                                      'По Университету штата Монтана картофель кубиками 1–2 дюйма клади в кипящую '
                                      'воду и вари 20–30 минут, целый — 30–40 минут. Для пюре из небольших '
                                      'кубиков можно начать с холодной воды. В рецепте Университета штата Орегон '
                                      'после закипания ориентир около 15 минут. Проверь мягкость вилкой.')],
                         'add': ['oregon_potato_mash'],
                         'drop': []}]},
 'tip-ovoshchi-sup': {'before': {'answer': 'Овощи кладут в кипящий бульон так, чтобы всё сварилось к одному '
                                           'времени: сначала то, что варится дольше. Крупу и бобовые — до '
                                           'картошки, потом картошку и морковь кубиками, свежую капусту — минут '
                                           'за 10–15 до конца, обжаренные лук и морковь — ближе к концу, зелень — '
                                           'перед подачей.',
                                 'sources': ['aif_soup', 'tj_soup', 'azbyka_soup'],
                                 'checked': '2026-11-23'},
                      'edits': [{'number': 'N49',
                                 'replace': [('свежую капусту — минут за 10–15 до конца',
                                              'нашинкованную зимнюю капусту — за 10–15 минут до конца, если такой '
                                              'режим дан в рецепте')],
                                 'add': [],
                                 'drop': []}]},
 'cvetnaya-kapusta': {'before': {'answer': 'Соцветия цветной капусты варят в кипящей подсоленной воде: упругими — '
                                           'около 6 минут, мягкими — 10–15. Замороженную — 5–7 минут, по другим '
                                           'данным столько же, сколько свежую. Готова, когда нож входит легко.',
                                 'sources': ['rbc_cvetnaya', 'lh_cvetnaya'],
                                 'checked': '2026-11-28'},
                      'edits': [{'number': 'N50',
                                 'replace': [('Соцветия цветной капусты варят в кипящей подсоленной воде: '
                                              'упругими — около 6 минут, мягкими — 10–15. Замороженную — 5–7 '
                                              'минут, по другим данным столько же, сколько свежую. Готова, когда '
                                              'нож входит легко.',
                                              'Соцветия одинакового размера клади в кипящую подсоленную воду. Для '
                                              'свежих РБК даёт около 6 минут до упругости, «Лайфхакер» — 10–15 '
                                              'минут, если хочешь мягче. Замороженные по РБК проверь на мягкость '
                                              'через 5–7 минут. У покупных смотри упаковку.')],
                                 'add': ['fs_frozen_pack'],
                                 'drop': []}]},
 'yaica': {'before': {'answer': 'Вкрутую варят двумя способами. Первый: положить яйца в холодную воду, довести до '
                                'кипения, снять с огня и оставить под крышкой — средние на 9 минут, крупные на '
                                '12, очень крупные на 15. Второй: опустить в уже кипящую воду, можно прямо из '
                                'холодильника, — так они лучше чистятся. После варки сразу в воду со льдом '
                                'минимум на 3 минуты, лучше на 10.',
                      'sources': ['unl', 'foodsafety', 'fn_eggs', 'milkstreet'],
                      'checked': '2026-11-23'},
           'edits': [{'number': 'N51',
                      'replace': [('Вкрутую варят двумя способами. Первый: положить яйца в холодную воду, довести '
                                   'до кипения, снять с огня и оставить под крышкой — средние на 9 минут, крупные '
                                   'на 12, очень крупные на 15. Второй: опустить в уже кипящую воду, можно прямо '
                                   'из холодильника, — так они лучше чистятся. После варки сразу в воду со льдом '
                                   'минимум на 3 минуты, лучше на 10.',
                                   'Для яиц вкрутую есть два способа. Из холодной воды доведи до кипения, сними с '
                                   'огня и оставь под крышкой. Средние — на 9 минут, крупные — на 12 минут, очень '
                                   'крупные — на 15 минут. При закладке крупных яиц из холодильника в кипяток '
                                   '«Фуд Нетворк» даёт 12 минут слабого кипения, «Милк Стрит» — 12½–13 минут. '
                                   'Затем сразу в воду со льдом. «Милк Стрит» советует 3 минуты, «Фуд Нетворк» — '
                                   '10 минут.')],
                      'add': [],
                      'drop': []}]},
 'tip-yaica-voda': {'before': {'answer': 'Вкрутую варят двумя способами. Первый: положить яйца в холодную воду, '
                                         'довести до кипения, снять с огня и оставить под крышкой — средние на 9 '
                                         'минут, крупные на 12, очень крупные на 15. Второй: опустить в уже '
                                         'кипящую воду, можно прямо из холодильника, — так они лучше чистятся. '
                                         'После варки сразу в воду со льдом минимум на 3 минуты, лучше на 10.',
                               'sources': ['unl', 'foodsafety', 'fn_eggs', 'milkstreet'],
                               'checked': '2026-11-23'},
                    'edits': [{'number': 'N51',
                               'replace': [('Вкрутую варят двумя способами. Первый: положить яйца в холодную '
                                            'воду, довести до кипения, снять с огня и оставить под крышкой — '
                                            'средние на 9 минут, крупные на 12, очень крупные на 15. Второй: '
                                            'опустить в уже кипящую воду, можно прямо из холодильника, — так они '
                                            'лучше чистятся. После варки сразу в воду со льдом минимум на 3 '
                                            'минуты, лучше на 10.',
                                            'Для яиц вкрутую есть два способа. Из холодной воды доведи до '
                                            'кипения, сними с огня и оставь под крышкой. Средние — на 9 минут, '
                                            'крупные — на 12 минут, очень крупные — на 15 минут. При закладке '
                                            'крупных яиц из холодильника в кипяток «Фуд Нетворк» даёт 12 минут '
                                            'слабого кипения, «Милк Стрит» — 12½–13 минут. Затем сразу в воду со '
                                            'льдом. «Милк Стрит» советует 3 минуты, «Фуд Нетворк» — 10 минут.')],
                               'add': [],
                               'drop': []}]},
 'mannaya': {'before': {'answer': 'Манку всыпают в кипящее молоко тонкой струйкой и всё время мешают венчиком — '
                                  'так не будет комков. Немецкий рецепт: 100 г манки на литр молока, довести до '
                                  'кипения и 5 минут дать постоять под крышкой (Lecker). Русский: около 6 ложек '
                                  'без горки на литр, варить 3–4 минуты на слабом огне, помешивая (Лайфхакер).',
                        'sources': ['lecker_griess', 'wikibooks_griess', 'lh_manka'],
                        'checked': '2026-11-23'},
             'edits': [{'number': 'N52',
                        'replace': [('6 ложек без горки', '6 столовых ложек без горки'),
                                    ('(Lecker)', '(«Леккер»)')],
                        'add': [],
                        'drop': []}]},
 'swap-muka-syrniki': {'before': {'answer': 'В сырниках муку заменяют манкой: примерно 2 столовые ложки на 200 г '
                                            'творога. Манке дают набухнуть, а сколько — источники расходятся: от '
                                            '10–30 минут до нескольких часов или ночи в холодильнике. Ещё берут '
                                            'рисовую муку: около 3 ложек на 400 г творога.',
                                  'sources': ['lh_syrniki', 'mel_syrniki', 'tj_syrniki'],
                                  'checked': '2026-11-23'},
                       'edits': [{'number': 'N52',
                                  'replace': [('около 3 ложек на 400 г творога',
                                               'около 3 столовых ложек на 400 г творога')],
                                  'add': [],
                                  'drop': []}]},
 'swap-yaica-syrniki': {'before': {'answer': 'Сырники можно делать без яиц. Вместо них берут манку (около 2 ложек '
                                             'на 200 г творога, дать постоять 15–30 минут) или спелый банан, '
                                             'размятый в пюре: 1 банан на 200–400 г творога.',
                                   'sources': ['lh_syrniki', 'mel_syrniki'],
                                   'checked': '2026-11-23'},
                        'edits': [{'number': 'N52',
                                   'replace': [('около 2 ложек на 200 г творога',
                                                'около 2 столовых ложек на 200 г творога')],
                                   'add': [],
                                   'drop': []}]},
 'kakao': {'before': {'answer': 'На стакан молока берут 2–3 чайные ложки какао-порошка и 1–2 сахара. Молоко '
                                'подогревают, всыпают какао с сахаром, доводят до кипения, помешивая, и варят ещё '
                                '1–2 минуты.',
                      'sources': ['lh_kakao', 'kp_kakao'],
                      'checked': '2026-11-28'},
           'edits': [{'number': 'N53',
                      'replace': [('и 1–2 сахара', 'и 1–2 чайные ложки сахара')],
                      'add': [],
                      'drop': []}]},
 'tip-bulon-kosti': {'before': {'answer': 'Бульон на костях бывает тёмным и светлым. Для тёмного кости не моют, а '
                                          'обжаривают в духовке при 190–200 °C около часа, заливают холодной '
                                          'водой, кладут морковь, лук, сельдерей и травы и варят 4–6 часов (Great '
                                          'British Chefs) или 6–8 (учебник для поваров). Бульон должен '
                                          '«улыбаться», а не кипеть. Пену снимают, не солят. Для светлого кости '
                                          'не обжаривают, а бланшируют.',
                                'sources': ['gbc_stock', 'libre_stock', 'jbeard'],
                                'checked': '2026-11-23'},
                     'edits': [{'number': 'N54',
                                'replace': [('Бульон на костях бывает тёмным и светлым. Для тёмного кости не '
                                             'моют, а обжаривают в духовке при 190–200 °C около часа, заливают '
                                             'холодной водой, кладут морковь, лук, сельдерей и травы и варят 4–6 '
                                             'часов (Great British Chefs) или 6–8 (учебник для поваров). Бульон '
                                             'должен «улыбаться», а не кипеть. Пену снимают, не солят. Для '
                                             'светлого кости не обжаривают, а бланшируют.',
                                             'Для тёмного бульона кости не мой, обжарь около часа при 190–200 °C. '
                                             'Залей холодной водой, добавь морковь, лук, сельдерей и травы. Вари '
                                             'на слабом огне 4–6 часов по британскому рецепту или 6–8 часов по '
                                             'учебнику. Снимай пену и не соли. Для светлого залей кости холодной '
                                             'водой, доведи до кипения, слей воду и промой кости.')],
                                'add': ['gbc_white'],
                                'drop': []},
                               {'number': 'N67',
                                'replace': [],
                                'add': ['libre_dark_stock_section'],
                                'drop': ['libre_stock']}]},
 'tip-demiglas': {'before': {'answer': 'Деми-глас — тёмный бульон из говяжьих или телячьих костей, уваренный '
                                       'примерно вдвое: основа соусов к мясу. В классике его смешивают пополам с '
                                       'соусом эспаньоль. Если уварить ещё сильнее, до сиропа, выйдет глас '
                                       '(глас-де-вьянд): из 4 л бульона — 1–2 стакана, это 8–12 часов на очень '
                                       'слабом огне.',
                             'sources': ['libre_stock', 'britannica_demi', 'gbc_stock'],
                             'checked': '2026-11-23'},
                  'edits': [{'number': 'N55',
                             'replace': [('В классике его смешивают пополам с соусом эспаньоль.',
                                          'Для классического варианта смешай тёмный бульон и соус эспаньоль '
                                          'поровну, затем увари смесь вдвое.')],
                             'add': ['cia_demi_glace'],
                             'drop': []},
                            {'number': 'N67',
                             'replace': [],
                             'add': ['libre_dark_stock_section'],
                             'drop': ['libre_stock']}]},
 'tip-slivki-vzbit': {'before': {'answer': 'Для взбивания нужны сливки от 30 % жирности, лучше от 35 %. Сливки, '
                                           'миску и венчик заранее охлади. Взбивай до мягких пиков или до '
                                           'устойчивых — для крема. Не перебивай: сливки станут зернистыми, а '
                                           'потом превратятся в масло. Стали зернистыми — вручную вмешай пару '
                                           'ложек холодных жидких сливок; если уже отделилось масло, это не '
                                           'поможет.',
                                 'sources': ['kr_ka_whip', 'kr_bakeschool'],
                                 'checked': '2026-11-25'},
                      'edits': [{'number': 'N56',
                                 'replace': [('Взбивай до мягких пиков или до устойчивых — для крема.',
                                              'Подними венчик. Мягкий пик загибается. Для крема взбивай, пока '
                                              'пики не начнут держать форму.')],
                                 'add': [],
                                 'drop': []}]},
 'tip-shokolad-shvatilsya': {'before': {'answer': 'Шоколад схватывается комками, если в него попала вода или пар. '
                                                  'Спасти можно, но блестящей глазури уже не будет: годится для '
                                                  'соуса, горячего шоколада или полить сверху. Подмешивай кипяток '
                                                  'по 1 чайной ложке, каждый раз хорошо размешивая. Или тёплые '
                                                  'сливки, растопленное или растительное масло: около 1 столовой '
                                                  'ложки на 170 г шоколада.',
                                        'sources': ['atk_seize', 'hotelchoc_seize', 'wca_choc'],
                                        'checked': '2026-11-23'},
                             'edits': [{'number': 'N58',
                                        'replace': [('годится для соуса, горячего шоколада или полить сверху.',
                                                     'используй его для соуса, добавь в горячий шоколад или полей '
                                                     'им десерт.')],
                                        'add': [],
                                        'drop': []}]},
 'tip-bulon-svetlyj': {'before': {'answer': 'Светлый бульон: кости не обжаривают, а бланшируют — заливают '
                                            'холодной водой, доводят до кипения, воду сливают, кости промывают. '
                                            'Потом снова холодная вода, лук, порей, сельдерей и варят 3–4 часа по '
                                            'Great British Chefs или 6–8 по учебнику для поваров. Огонь такой, '
                                            'чтобы бульон «улыбался» — чуть подрагивал, а не кипел. Пену снимают, '
                                            'не солят.',
                                  'sources': ['gbc_white', 'libre_light', 'jbeard'],
                                  'checked': '2026-11-23'},
                       'edits': [{'number': 'N59',
                                  'replace': [('Потом снова холодная вода, лук, порей, сельдерей и варят',
                                               'Потом снова залей кости холодной водой, добавь лук, порей и '
                                               'сельдерей. Вари'),
                                              ('по Great British Chefs', 'по британскому рецепту')],
                                  'add': [],
                                  'drop': []},
                                 {'number': 'N67',
                                  'replace': [],
                                  'add': ['libre_light_stock_section'],
                                  'drop': ['libre_light']}]},
 'adv-kofe': {'before': {'answer': 'EFSA и FDA считают, что для большинства здоровых взрослых до 400 мг кофеина в '
                                   'день (2–3 большие кружки фильтр-кофе) и до 200 мг за раз обычно не вредно. '
                                   'Переносимость у всех разная: если после кофе сердцебиение, тревога или плохой '
                                   'сон — лучше меньше. Даже 100 мг незадолго до сна могут мешать уснуть. При '
                                   'беременности — не больше 200 мг в день.',
                         'sources': ['efsa_caf', 'fda_caf'],
                         'checked': '2026-11-23'},
              'edits': [{'number': 'N63',
                         'replace': [('EFSA и FDA считают, что для большинства здоровых взрослых до 400 мг '
                                      'кофеина в день (2–3 большие кружки фильтр-кофе) и до 200 мг за раз обычно '
                                      'не вредно. Переносимость у всех разная: если после кофе сердцебиение, '
                                      'тревога или плохой сон — лучше меньше. Даже 100 мг незадолго до сна могут '
                                      'мешать уснуть. При беременности — не больше 200 мг в день.',
                                      'EFSA и FDA считают до 400 мг кофеина в день обычным ориентиром для '
                                      'большинства здоровых взрослых. EFSA указывает до 200 мг за раз. '
                                      'Переносимость у всех разная. У некоторых людей даже 100 мг незадолго до '
                                      'сна влияют на сон. Если вопрос о кофе при беременности, об этом лучше '
                                      'спросить врача.')],
                         'add': [],
                         'drop': []}]},
 'adv-noch': {'before': {'answer': 'Тут источники расходятся. Для веса главное — сколько съедено за день: лишнее '
                                   'идёт в запас и днём, и вечером. Но в опыте Гарварда (16 человек) та же еда на '
                                   '4 часа позже усиливала голод и замедляла расход калорий. Полный ужин лучше за '
                                   '2–4 часа до сна, при изжоге — за 3 часа. Небольшой перекус на ночь допустим, '
                                   'сладкое — по тому же правилу.',
                         'sources': ['sleepf_bed', 'harvard_late', 'niddk_gerd', 'mayo_heartburn'],
                         'checked': '2026-11-23'},
              'edits': [{'number': 'N63',
                         'replace': [('Тут источники расходятся. Для веса главное — сколько съедено за день: '
                                      'лишнее идёт в запас и днём, и вечером. Но в опыте Гарварда (16 человек) та '
                                      'же еда на 4 часа позже усиливала голод и замедляла расход калорий. Полный '
                                      'ужин лучше за 2–4 часа до сна, при изжоге — за 3 часа. Небольшой перекус '
                                      'на ночь допустим, сладкое — по тому же правилу.',
                                      'В небольшом исследовании Гарварда одни и те же блюда на 4 часа позже '
                                      'усиливали голод и снижали расход энергии. Ужин можно попробовать '
                                      'планировать за 2–4 часа до сна. Небольшой перекус может подойти, если ты '
                                      'голоден. Если вопрос об изжоге, об этом лучше спросить врача.')],
                         'add': [],
                         'drop': ['niddk_gerd', 'mayo_heartburn']}]},
 'adv-kletchatka': {'before': {'answer': 'ВОЗ советует не меньше 25 г клетчатки в день, британская NHS и немецкое '
                                         'DGE — 30 г. Обычно люди едят около 20 г, так что большинству стоит есть '
                                         'её больше.',
                               'sources': ['who_diet', 'nhs_fibre', 'dge_fibre'],
                               'checked': '2026-11-23'},
                    'edits': [{'number': 'N64',
                               'replace': [('ВОЗ советует не меньше 25 г клетчатки в день, британская NHS и '
                                            'немецкое DGE — 30 г. Обычно люди едят около 20 г, так что '
                                            'большинству стоит есть её больше.',
                                            'Для взрослых ВОЗ советует не меньше 25 г клетчатки в день. '
                                            'Британская NHS указывает 30 г в день, немецкое DGE — не меньше 30 г '
                                            'в день. Это общие ориентиры, удобное количество зависит от того, как '
                                            'ты переносишь продукты.')],
                               'add': [],
                               'drop': []}]},
 'tip-sol-makarony': {'before': {'answer': 'Воду для макарон солят, когда она закипела, до того как бросить '
                                           'макароны. Обычно берут около 7 г соли (чайная ложка без горки) на '
                                           'литр воды, а литр воды — на 100 г макарон.',
                                 'sources': ['oldways', 'tj_salt'],
                                 'checked': '2026-11-23'},
                      'edits': [{'number': 'N65',
                                 'replace': [('Воду для макарон солят, когда она закипела, до того как бросить '
                                              'макароны. Обычно берут около 7 г соли (чайная ложка без горки) на '
                                              'литр воды, а литр воды — на 100 г макарон.',
                                              'Посоли воду до того, как опустишь макароны в кипяток. На 100 г '
                                              'макарон возьми около 1 л воды. Олдвейс советует 10 г соли на литр, '
                                              'а Т—Ж приводит пример с упаковки — 7 г на литр.')],
                                 'add': ['oldways_pasta_tips'],
                                 'drop': ['oldways']}]},
 'tip-sol-griby': {'before': {'answer': 'Грибы солят в конце, когда они уже подрумянились. Если посолить сразу, '
                                        'соль вытянет сок, и грибы будут тушиться вместо того, чтобы жариться.',
                              'sources': ['fn_salt', 'popsci_salt'],
                              'checked': '2026-11-23'},
                   'edits': [{'number': 'N66',
                              'replace': [('Грибы солят в конце, когда они уже подрумянились. Если посолить '
                                           'сразу, соль вытянет сок, и грибы будут тушиться вместо того, чтобы '
                                           'жариться.',
                                           'Если хочешь подрумянить грибы, посоли их в конце жарки. При ранней '
                                           'соли грибы могут пустить влагу и хуже подрумяниться.')],
                              'add': ['fn_salt_browned_mushrooms'],
                              'drop': ['fn_salt']}]},
 'tip-sol-luk': {'before': {'answer': 'Лук при жарке солят сразу: соль вытягивает влагу, и лук быстрее становится '
                                      'мягким и золотистым.',
                            'sources': ['fn_salt', 'splendid'],
                            'checked': '2026-11-23'},
                 'edits': [{'number': 'N66', 'replace': [], 'add': ['fn_salt_onion_early'], 'drop': ['fn_salt']}]},
 'tip-ulybaetsya': {'before': {'answer': '«Бульон улыбается» — значит, он не кипит, а едва томится: поверхность '
                                         'чуть подрагивает, со дна изредка поднимаются маленькие пузырьки. Это '
                                         'примерно 85 °C. Доведи до кипения и сразу убавь огонь до такого '
                                         'состояния. При бурном кипении бульон мутнеет.',
                               'sources': ['jbeard', 'libre_light', 'lh_bulon', 'fn_chicken'],
                               'checked': '2026-11-23'},
                    'edits': [{'number': 'N67',
                               'replace': [],
                               'add': ['libre_light_stock_section'],
                               'drop': ['libre_light']}]},
 'fry-pristaet': {'before': {'answer': 'Прилипает, когда сковорода или масло ещё не разогрелись, продукт мокрый '
                                       'или его рано начали двигать. Разогрей сковороду, налей немного масла и '
                                       'дай ему нагреться, продукт обсуши. Клади порциями, а не всё сразу. Не '
                                       'трогай, пока не схватится корочка: тогда он сам отойдёт от дна.',
                             'sources': ['isu_stick', 'takeout_stick'],
                             'checked': '2026-11-23'},
                  'edits': [{'number': 'N68', 'replace': [], 'add': ['umaine_pan_oil'], 'drop': ['isu_stick']}]},
 'fry-ryba': {'before': {'answer': 'Обсуши рыбу бумажным полотенцем. Разогрей сковороду с тонким слоем масла и '
                                   'клади рыбу кожей вниз, не тесно. Не двигай её: когда корочка схватится, рыба '
                                   'сама отойдёт от дна, тогда переверни. Толстое филе после корочки можно '
                                   'довести в духовке.',
                         'sources': ['rte_fish', 'nigella_fish', 'ba_fish'],
                         'checked': '2026-11-23'},
              'edits': [{'number': 'N69', 'replace': [], 'add': ['blueapron_salmon_crust'], 'drop': ['ba_fish']}]},
 'swap-soevyj-sous': {'before': {'answer': 'В маринаде соевый соус можно заменить тамари в пропорции 1 к 1 по '
                                           'объёму, если у соусов сходная солёность.',
                                 'sources': ['c6-uhs-berkeley-edu-1', 'c6-thekitchn-com-1'],
                                 'checked': '2026-11-25'},
                      'edits': [{'number': 'N70',
                                 'replace': [],
                                 'add': ['umass_tamari_marinade'],
                                 'drop': ['c6-uhs-berkeley-edu-1']}]}}

def write_json(path, data):
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", encoding="utf-8", newline="\n", dir=path.parent,
            prefix=f".{path.name}.", delete=False,
        ) as output:
            temporary_path = Path(output.name)
            json.dump(data, output, ensure_ascii=False, indent=1)
            output.write("\n")
        temporary_path.replace(path)
    finally:
        if temporary_path is not None:
            temporary_path.unlink(missing_ok=True)


PROTECTED_CARDS = {
    "tip-kvashenaya-kapusta-hranit", "tip-salat-hranit", "tip-molochnoe-otkrytoe-hranit",
    "tip-konservy-otkrytye-hranit", "tip-kolbasa-hranit", "tip-yaica-syrye-hranit",
    "tip-myaso-syroe-hranit", "tip-ostatki-hranit", "tip-krolik-temp", "tip-baranina-temp",
    "tip-razogrev-ostatkov", "tip-midii-ne-raskrylis", "tip-holodilnik-temp", "tip-eda-na-stole",
    "tip-syroe-moloko", "tip-rostki", "tip-myt-ovoshchi", "tip-razdelochnye-doski",
    "tip-abrikos-yadra", "tip-data-na-upakovke",
}
EDITABLE_CARD_FIELDS = {"answer", "sources", "checked"}


def edit_answer(answer, edits, card_id):
    replacements = []
    for edit in edits:
        for before, after in edit["replace"]:
            if answer.count(before) != 1:
                raise ValueError(f'{edit["number"]}, {card_id}: не найден ровно один фрагмент ответа')
            start = answer.index(before)
            replacements.append((start, start + len(before), after, edit["number"]))
    end_of_previous = len(answer)
    for start, stop, after, number in sorted(replacements, reverse=True):
        if stop > end_of_previous:
            raise ValueError(f"{number}, {card_id}: пересекаются фрагменты ответа")
        answer = answer[:start] + after + answer[stop:]
        end_of_previous = start
    return answer


def applicable(edits, numbers):
    return [
        edit for edit in edits
        if edit["number"] in numbers and not numbers.intersection(edit.get("superseded_by", ()))
    ]


def expected_fields(before, edits, card_id):
    if not edits:
        return before
    dropped = {source_id for edit in edits for source_id in edit["drop"]}
    source_ids = [source_id for source_id in before["sources"] if source_id not in dropped]
    for edit in edits:
        for source_id in edit["add"]:
            if source_id not in source_ids:
                source_ids.append(source_id)
    answer = edit_answer(before["answer"], edits, card_id)
    return {"answer": answer, "sources": source_ids, "checked": CHECKED}


def already_applied(original, patch, card_id, numbers):
    before = patch["before"]
    fields = {field: original.get(field) for field in before}
    if fields == before:
        return set()

    # При выпуске по частям допустима только точная сверенная версия, которую
    # мог дать предыдущий запуск этого скрипта. Любая другая редакция — ошибка.
    edits = patch["edits"]
    choices = [edit["number"] for edit in edits]
    for size in range(1, len(choices) + 1):
        for combination in combinations(choices, size):
            earlier = set(combination)
            if fields == expected_fields(before, applicable(edits, earlier), card_id):
                return earlier
    different = ", ".join(field for field in before if fields[field] != before[field])
    raise ValueError(f"{numbers}, {card_id}: исходное поле {different} отличается от сверенного")


def apply_patches(catalog, selected, version):
    original_cards = catalog["cards"]
    cards_by_id = {card["id"]: card for card in original_cards}
    if len(cards_by_id) != len(original_cards):
        raise ValueError("В исходном файле повторяются id карточек")
    updated_cards = dict(cards_by_id)
    original_sources = catalog["sources"]
    sources = {source["id"]: source for source in original_sources}
    if len(sources) != len(original_sources):
        raise ValueError("В исходном файле повторяются id источников")
    applied = set()

    for card_id, patch in PATCHES.items():
        requested = [edit["number"] for edit in patch["edits"] if edit["number"] in selected]
        if not requested:
            continue
        numbers = ", ".join(requested)
        original = cards_by_id.get(card_id)
        if original is None:
            raise ValueError(f"{numbers}, {card_id}: карточка не найдена")
        if card_id in PROTECTED_CARDS:
            raise ValueError(f"{numbers}, {card_id}: карточка безопасности вне границ правки")
        earlier = already_applied(original, patch, card_id, numbers)
        edits = applicable(patch["edits"], earlier | selected)
        updated = expected_fields(patch["before"], edits, card_id)
        for edit in edits:
            for source_id in edit["add"]:
                if source_id not in NEW_SOURCES:
                    continue
                proposed = NEW_SOURCES[source_id]
                if source_id in sources and sources[source_id] != proposed:
                    raise ValueError(f'{edit["number"]}, {card_id}: занят id источника {source_id}')
                sources.setdefault(source_id, proposed)
        if any(updated[field] != original.get(field) for field in EDITABLE_CARD_FIELDS):
            updated_cards[card_id] = {**original, **updated}
            applied.update(edit["number"] for edit in edits if edit["number"] in selected)

    cards = [updated_cards[card_id] for card_id in updated_cards]
    if len(cards) != len(original_cards):
        raise ValueError("Изменилось число карточек")
    for old, new in zip(original_cards, cards):
        if old["id"] in PROTECTED_CARDS and old != new:
            raise ValueError(f'{old["id"]}: изменилась карточка безопасности')
        for field in (old.keys() | new.keys()) - EDITABLE_CARD_FIELDS:
            if field not in old or field not in new or old[field] != new[field]:
                raise ValueError(f'{old["id"]}: изменился порядок или поле {field}')
        answer = new["answer"]
        refs = new["sources"]
        if not isinstance(answer, str) or not answer.strip() or len(answer) > 400:
            raise ValueError(f'{new["id"]}: ответ пуст или длиннее 400 знаков')
        if len(set(refs)) < 2:
            raise ValueError(f'{new["id"]}: нужны как минимум два разных источника')
        missing = set(refs) - sources.keys()
        if missing:
            raise ValueError(f'{new["id"]}: неизвестные источники {", ".join(sorted(missing))}')

    return {**catalog, "version": version, "sources": list(sources.values()), "cards": cards}, applied


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="файл карточек из текущего manifest")
    parser.add_argument("output", type=Path, help="новый файл карточек")
    parser.add_argument("--version", required=True, help="версия нового файла, например 1.9.1")
    parser.add_argument("--nomera", help="номера находок через запятую")
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9]+\.[0-9]+\.[0-9]+", args.version):
        parser.error("версия должна состоять из трёх чисел через точку")
    known = {f"N{i:02d}" for i in range(1, 71)}
    selected = {s.strip() for s in args.nomera.split(",")} if args.nomera is not None else known
    if selected - known:
        parser.error(f"неизвестные номера: {', '.join(sorted(selected - known))}")
    if args.input.resolve() == args.output.resolve():
        parser.error("для результата нужен отдельный файл")

    try:
        catalog = json.loads(args.input.read_text(encoding="utf-8"))
        revised, applied = apply_patches(catalog, selected, args.version)
        write_json(args.output, revised)
    except (OSError, ValueError, KeyError, TypeError) as error:
        parser.exit(1, f"{error}\n")

    changed = sum(a != b for a, b in zip(catalog["cards"], revised["cards"]))
    print(f"Карточек {len(revised['cards'])}, изменено {changed}")
    print(f"Применены {', '.join(sorted(applied)) or '—'}")
    if args.nomera is not None and selected - applied:
        print(f"Без отдельного изменения карточек {', '.join(sorted(selected - applied))}")


if __name__ == "__main__":
    main()
