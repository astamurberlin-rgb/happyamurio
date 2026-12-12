/* H068. Canonical Meal nutrient identifiers/units. No inferred label quantities. */
(function(root){'use strict';
const fields=[
  {
    "key": "kcal",
    "title": "Калории",
    "unit": "ккал",
    "group": "main"
  },
  {
    "key": "prot",
    "title": "Белки",
    "unit": "г",
    "group": "main"
  },
  {
    "key": "fat",
    "title": "Жиры",
    "unit": "г",
    "group": "main"
  },
  {
    "key": "carb",
    "title": "Углеводы",
    "unit": "г",
    "group": "main"
  },
  {
    "key": "fib",
    "title": "Клетчатка",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "water",
    "title": "Вода",
    "unit": "г",
    "group": "etc"
  },
  {
    "key": "alc",
    "title": "Алкоголь",
    "unit": "г",
    "group": "etc"
  },
  {
    "key": "salt",
    "title": "Соль",
    "unit": "г",
    "group": "min"
  },
  {
    "key": "vA",
    "title": "Витамин A",
    "unit": "мкг",
    "group": "vit"
  },
  {
    "key": "vD",
    "title": "Витамин D",
    "unit": "мкг",
    "group": "vit"
  },
  {
    "key": "vE",
    "title": "Витамин E",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "vK",
    "title": "Витамин K",
    "unit": "мкг",
    "group": "vit"
  },
  {
    "key": "b1",
    "title": "B1 — тиамин",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "b2",
    "title": "B2 — рибофлавин",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "b3",
    "title": "B3 — ниацин",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "b3ne",
    "title": "B3 — ниациновый эквивалент (НЭ)",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "b5",
    "title": "B5 — пантотеновая кислота",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "b6",
    "title": "Витамин B6",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "b7",
    "title": "B7 — биотин",
    "unit": "мкг",
    "group": "vit"
  },
  {
    "key": "b9",
    "title": "B9 — фолат",
    "unit": "мкг",
    "group": "vit"
  },
  {
    "key": "b12",
    "title": "Витамин B12",
    "unit": "мкг",
    "group": "vit"
  },
  {
    "key": "vC",
    "title": "Витамин C",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "ca",
    "title": "Кальций",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "p",
    "title": "Фосфор",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "mg",
    "title": "Магний",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "k",
    "title": "Калий",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "na",
    "title": "Натрий",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "cl",
    "title": "Хлорид",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "fe",
    "title": "Железо",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "zn",
    "title": "Цинк",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "cu",
    "title": "Медь",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "mn",
    "title": "Марганец",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "fl",
    "title": "Фтор",
    "unit": "мг",
    "group": "min"
  },
  {
    "key": "i",
    "title": "Йод",
    "unit": "мкг",
    "group": "min"
  },
  {
    "key": "mo",
    "title": "Молибден",
    "unit": "мкг",
    "group": "min"
  },
  {
    "key": "cr",
    "title": "Хром",
    "unit": "мкг",
    "group": "min"
  },
  {
    "key": "his",
    "title": "Гистидин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "ile",
    "title": "Изолейцин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "leu",
    "title": "Лейцин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "lys",
    "title": "Лизин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "met_",
    "title": "Метионин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "cys_",
    "title": "Цистеин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "phe_",
    "title": "Фенилаланин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "tyr_",
    "title": "Тирозин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "thr",
    "title": "Треонин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "trp",
    "title": "Триптофан",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "val",
    "title": "Валин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "ala",
    "title": "Аланин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "arg",
    "title": "Аргинин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "asp",
    "title": "Аспарагиновая кислота",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "glu",
    "title": "Глутаминовая кислота",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "gly",
    "title": "Глицин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "pro",
    "title": "Пролин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "ser",
    "title": "Серин",
    "unit": "г",
    "group": "aa"
  },
  {
    "key": "sfa",
    "title": "Насыщенные жирные кислоты",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "mufa",
    "title": "Мононенасыщенные жирные кислоты",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "pufa",
    "title": "Полиненасыщенные жирные кислоты",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "n3",
    "title": "Омега-3, всего",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "n6",
    "title": "Омега-6, всего",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "la",
    "title": "Линолевая кислота (омега-6)",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "ala3",
    "title": "Альфа-линоленовая кислота (омега-3)",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "epa",
    "title": "ЭПК (EPA)",
    "unit": "мг",
    "group": "fat"
  },
  {
    "key": "dpa",
    "title": "ДПК (DPA)",
    "unit": "мг",
    "group": "fat"
  },
  {
    "key": "dha",
    "title": "ДГК (DHA)",
    "unit": "мг",
    "group": "fat"
  },
  {
    "key": "chol",
    "title": "Холестерин",
    "unit": "мг",
    "group": "fat"
  },
  {
    "key": "sug",
    "title": "Сахара, всего",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "suc",
    "title": "Сахароза",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "lac",
    "title": "Лактоза",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "fru",
    "title": "Фруктоза",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "glc",
    "title": "Глюкоза",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "gal",
    "title": "Галактоза",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "mal",
    "title": "Мальтоза",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "sta",
    "title": "Крахмал",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "fbs",
    "title": "Клетчатка растворимая",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "fbi",
    "title": "Клетчатка нерастворимая",
    "unit": "г",
    "group": "carb"
  },
  {
    "key": "bcar",
    "title": "Бета-каротин",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "carx",
    "title": "Каротиноиды, кроме бета-каротина",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "cho",
    "title": "Холин",
    "unit": "мг",
    "group": "vit"
  },
  {
    "key": "se",
    "title": "Селен",
    "unit": "мкг",
    "group": "min"
  },
  {
    "key": "trans",
    "title": "Трансжиры",
    "unit": "г",
    "group": "fat"
  },
  {
    "key": "lyc",
    "title": "Ликопин",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "lut",
    "title": "Лютеин + зеаксантин",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "flav",
    "title": "Флавоноиды",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "anth",
    "title": "Антоцианы",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "cat",
    "title": "Катехины",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "que",
    "title": "Кверцетин",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "isof",
    "title": "Изофлавоны",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "phst",
    "title": "Фитостерины",
    "unit": "мг",
    "group": "phy"
  },
  {
    "key": "caf",
    "title": "Кофеин",
    "unit": "мг",
    "group": "etc"
  },
  {
    "key": "cre",
    "title": "Креатин",
    "unit": "г",
    "group": "etc"
  },
  {
    "key": "theo",
    "title": "Теобромин",
    "unit": "мг",
    "group": "etc"
  },
  {
    "key": "pur",
    "title": "Пурины",
    "unit": "мг",
    "group": "etc"
  }
];
/* Вещества журнала, которые каталоги продуктов отдают «своим» свойством (решение Астамура 02.12.2026, порция 2): строка журнала и
   группа в карточке продукта. В общий список fields не входят: поиск веществ у БАДов и бот их не видят. sub — свёрнутый список своей
   группы журнала («Формы витаминов», «Отдельные жирные кислоты», «Каротиноиды и стерины»), jr — группа журнала, если она не та, что
   в карточке продукта, after — после какой строки стоит в группе, ch — «в том числе». Свойства каталогов — таблица ALIAS в meal-products-model.js. */
const journal=[
 {"key":"ciqual_41819","title":"Олеиновая кислота (18:1, цис-9)","unit":"г","group":"fat","sub":1},
 {"key":"ciqual_51104","title":"Активность витамина A в ретиноловых эквивалентах","unit":"мкг","group":"vit","sub":1},
 {"key":"ciqual_52100","title":"Витамин D (по Ciqual)","unit":"мкг","group":"vit","sub":1},
 {"key":"ciqual_53100","title":"Витамин E (по Ciqual)","unit":"мг","group":"vit","sub":1},
 {"key":"ciqual_56700","title":"Фолаты, всего","unit":"мкг","group":"vit","sub":1},
 {"key":"vArae","title":"Витамин A (RAE)","unit":"мкг","group":"vit","sub":1},
 {"key":"ret","title":"Ретинол","unit":"мкг","group":"vit","sub":1},
 {"key":"vD2","title":"Витамин D2","unit":"мкг","group":"vit","sub":1},
 {"key":"vD3","title":"Витамин D3","unit":"мкг","group":"vit","sub":1},
 {"key":"atoc","title":"Альфа-токоферол","unit":"мг","group":"vit","sub":1},
 {"key":"btoc","title":"Бета-токоферол","unit":"мг","group":"vit","sub":1},
 {"key":"gtoc","title":"Гамма-токоферол","unit":"мг","group":"vit","sub":1},
 {"key":"dtoc","title":"Дельта-токоферол","unit":"мг","group":"vit","sub":1},
 {"key":"at3","title":"Альфа-токотриенол","unit":"мг","group":"vit","sub":1},
 {"key":"bt3","title":"Бета-токотриенол","unit":"мг","group":"vit","sub":1},
 {"key":"gt3","title":"Гамма-токотриенол","unit":"мг","group":"vit","sub":1},
 {"key":"dt3","title":"Дельта-токотриенол","unit":"мг","group":"vit","sub":1},
 {"key":"vK1","title":"Витамин K1 — филлохинон","unit":"мкг","group":"vit","sub":1},
 {"key":"vK2","title":"Витамин K2 — менахинон","unit":"мкг","group":"vit","sub":1},
 {"key":"vKd","title":"Дигидрофиллохинон","unit":"мкг","group":"vit","sub":1},
 {"key":"fdfe","title":"Фолат — пищевые эквиваленты (DFE)","unit":"мкг","group":"vit","sub":1},
 {"key":"ffood","title":"Фолат природный","unit":"мкг","group":"vit","sub":1},
 {"key":"fola","title":"Фолиевая кислота","unit":"мкг","group":"vit","sub":1},
 {"key":"acar","title":"Альфа-каротин","unit":"мг","group":"phy","sub":1},
 {"key":"bcry","title":"Бета-криптоксантин","unit":"мг","group":"phy","sub":1},
 {"key":"bceq","title":"Бета-каротиновые эквиваленты","unit":"мг","group":"phy","sub":1},
 {"key":"camp","title":"Кампестерин","unit":"мг","group":"phy","sub":1},
 {"key":"stig","title":"Стигмастерин","unit":"мг","group":"phy","sub":1},
 {"key":"bsit","title":"Бета-ситостерин","unit":"мг","group":"phy","sub":1},
 {"key":"adds","title":"Добавленные сахара","unit":"г","group":"carb","after":"glc","ch":1},
 {"key":"taur","title":"Таурин","unit":"мг","group":"etc"},
 {"key":"bet","title":"Бетаин","unit":"мг","group":"etc","after":"taur"},
 {"key":"hyp","title":"Гидроксипролин","unit":"г","group":"aa","jr":"etc"},
 {"key":"pol","title":"Сахарные спирты","unit":"г","group":"carb","jr":"etc"},
 {"key":"orga","title":"Органические кислоты","unit":"г","group":"carb","jr":"etc"},
 {"key":"fa4_0","title":"Масляная 4:0","unit":"г","group":"fat","sub":1},
 {"key":"fa6_0","title":"Капроновая 6:0","unit":"г","group":"fat","sub":1},
 {"key":"fa8_0","title":"Каприловая 8:0","unit":"г","group":"fat","sub":1},
 {"key":"fa10_0","title":"Каприновая 10:0","unit":"г","group":"fat","sub":1},
 {"key":"fa12_0","title":"Лауриновая 12:0","unit":"г","group":"fat","sub":1},
 {"key":"fa13_0","title":"Тридекановая 13:0","unit":"г","group":"fat","sub":1},
 {"key":"fa14_0","title":"Миристиновая 14:0","unit":"г","group":"fat","sub":1},
 {"key":"fa15_0","title":"Пентадекановая 15:0","unit":"г","group":"fat","sub":1},
 {"key":"fa16_0","title":"Пальмитиновая 16:0","unit":"г","group":"fat","sub":1},
 {"key":"fa17_0","title":"Маргариновая 17:0","unit":"г","group":"fat","sub":1},
 {"key":"fa18_0","title":"Стеариновая 18:0","unit":"г","group":"fat","sub":1},
 {"key":"fa20_0","title":"Арахиновая 20:0","unit":"г","group":"fat","sub":1},
 {"key":"fa22_0","title":"Бегеновая 22:0","unit":"г","group":"fat","sub":1},
 {"key":"fa24_0","title":"Лигноцериновая 24:0","unit":"г","group":"fat","sub":1},
 {"key":"fa14_1","title":"Миристолеиновая 14:1","unit":"г","group":"fat","sub":1},
 {"key":"fa15_1","title":"Пентадеценовая 15:1","unit":"г","group":"fat","sub":1},
 {"key":"fa16_1","title":"Пальмитолеиновая 16:1, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa16_1c","title":"Пальмитолеиновая 16:1, цис","unit":"г","group":"fat","sub":1},
 {"key":"fa17_1","title":"Гептадеценовая 17:1","unit":"г","group":"fat","sub":1},
 {"key":"fa18_1","title":"Олеиновая 18:1, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa18_1c","title":"Олеиновая 18:1, цис","unit":"г","group":"fat","sub":1},
 {"key":"fa20_1","title":"Гадолеиновая 20:1","unit":"г","group":"fat","sub":1},
 {"key":"fa22_1","title":"Эруковая 22:1, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa22_1c","title":"Эруковая 22:1, цис","unit":"г","group":"fat","sub":1},
 {"key":"fa24_1c","title":"Нервоновая 24:1, цис","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2","title":"Линолевая 18:2, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2cla","title":"Конъюгированная линолевая (CLA)","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2i","title":"Изомеры 18:2","unit":"г","group":"fat","sub":1},
 {"key":"fa18_3","title":"Линоленовая 18:3, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa18_3n6","title":"Гамма-линоленовая 18:3 n-6","unit":"г","group":"fat","sub":1},
 {"key":"fa18_3i","title":"Изомеры 18:3","unit":"г","group":"fat","sub":1},
 {"key":"fa18_4","title":"Стеаридоновая 18:4","unit":"г","group":"fat","sub":1},
 {"key":"fa20_2n6","title":"Эйкозадиеновая 20:2 n-6","unit":"г","group":"fat","sub":1},
 {"key":"fa20_3","title":"Эйкозатриеновая 20:3, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa20_3n3","title":"Эйкозатриеновая 20:3 n-3","unit":"г","group":"fat","sub":1},
 {"key":"fa20_3n6","title":"Дигомо-гамма-линоленовая 20:3 n-6","unit":"г","group":"fat","sub":1},
 {"key":"fa20_4","title":"Арахидоновая 20:4, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"fa20_4n6","title":"Арахидоновая 20:4 n-6","unit":"г","group":"fat","sub":1},
 {"key":"fa21_5","title":"Генэйкозапентаеновая 21:5","unit":"г","group":"fat","sub":1},
 {"key":"fa22_4","title":"Адреновая 22:4","unit":"г","group":"fat","sub":1},
 {"key":"fat1m","title":"Трансжиры моноеновые, всего","unit":"г","group":"fat","sub":1},
 {"key":"fat1p","title":"Трансжиры полиеновые, всего","unit":"г","group":"fat","sub":1},
 {"key":"fa16_1t","title":"Транс 16:1","unit":"г","group":"fat","sub":1},
 {"key":"fa18_1t","title":"Транс 18:1","unit":"г","group":"fat","sub":1},
 {"key":"fa18_1t11","title":"Вакценовая, транс 18:1 n-7","unit":"г","group":"fat","sub":1},
 {"key":"fa22_1t","title":"Транс 22:1","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2t","title":"Транс 18:2","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2tt","title":"Транс, транс 18:2","unit":"г","group":"fat","sub":1},
 /* Foundation Foods. Единицы — из таблицы источника. */
 {"key":"density_rel","title":"Относительная плотность","unit":"отн.","group":"etc"},
 {"key":"citric","title":"Лимонная кислота","unit":"мг","group":"etc"},
 {"key":"malic","title":"Яблочная кислота","unit":"мг","group":"etc"},
 {"key":"oxalic","title":"Щавелевая кислота","unit":"мг","group":"etc"},
 {"key":"pyruvic","title":"Пировиноградная кислота","unit":"мг","group":"etc"},
 {"key":"quinic","title":"Хинная кислота","unit":"мг","group":"etc"},
 {"key":"carb_sum","title":"Углеводы по сумме компонентов","unit":"г","group":"carb"},
 {"key":"sta_resistant","title":"Резистентный крахмал","unit":"г","group":"carb"},
 {"key":"raffinose","title":"Раффиноза","unit":"г","group":"carb"},
 {"key":"stachyose","title":"Стахиоза","unit":"г","group":"carb"},
 {"key":"fat_nlea","title":"Жир (для маркировки США)","unit":"г","group":"fat"},
 {"key":"sulfur","title":"Сера","unit":"мг","group":"min"},
 {"key":"cobalt","title":"Кобальт","unit":"мкг","group":"min"},
 {"key":"vD25OH","title":"25-гидроксихолекальциферол","unit":"мкг","group":"vit","sub":1},
 {"key":"phytoene","title":"Фитоен","unit":"мкг","group":"phy","sub":1},
 {"key":"phytofluene","title":"Фитофлуен","unit":"мкг","group":"phy","sub":1},
 {"key":"gcar","title":"Гамма-каротин","unit":"мкг","group":"phy","sub":1},
 {"key":"zeaxanthin","title":"Зеаксантин","unit":"мкг","group":"phy","sub":1},
 {"key":"lutein","title":"Лютеин","unit":"мкг","group":"phy","sub":1},
 {"key":"boron","title":"Бор","unit":"мкг","group":"min"},
 {"key":"nickel","title":"Никель","unit":"мкг","group":"min"},
 {"key":"bcar_cis","title":"Цис-бета-каротин","unit":"мкг","group":"phy","sub":1},
 {"key":"lyc_cis","title":"Цис-ликопин","unit":"мкг","group":"phy","sub":1},
 {"key":"lutz_cis","title":"Цис-лютеин / цис-зеаксантин","unit":"мкг","group":"phy","sub":1},
 {"key":"folate_5m","title":"5-метилтетрагидрофолат","unit":"мкг","group":"vit","sub":1},
 {"key":"folate_10f","title":"10-формилфолиевая кислота","unit":"мкг","group":"vit","sub":1},
 {"key":"folate_5f","title":"5-формилтетрагидрофолиевая кислота","unit":"мкг","group":"vit","sub":1},
 {"key":"cho_free","title":"Холин свободный","unit":"мг","group":"vit","after":"cho"},
 {"key":"cho_phospho","title":"Холин из фосфохолина","unit":"мг","group":"vit"},
 {"key":"cho_phosphatidyl","title":"Холин из фосфатидилхолина","unit":"мг","group":"vit"},
 {"key":"cho_glycero","title":"Холин из глицерофосфохолина","unit":"мг","group":"vit"},
 {"key":"cho_sphingo","title":"Холин из сфингомиелина","unit":"мг","group":"vit"},
 {"key":"cystine","title":"Цистин","unit":"г","group":"aa"},
 {"key":"fa14_1t","title":"Транс 14:1","unit":"г","group":"fat","sub":1},
 {"key":"ergosterol","title":"Эргостерин","unit":"мг","group":"phy","sub":1},
 {"key":"brassicasterol","title":"Брассикастерин","unit":"мг","group":"phy","sub":1},
 {"key":"campestanol","title":"Кампестанол","unit":"мг","group":"phy","sub":1},
 {"key":"bsitostanol","title":"Бета-ситостанол","unit":"мг","group":"phy","sub":1},
 {"key":"avenasterol","title":"Дельта-5-авенастерин","unit":"мг","group":"phy","sub":1},
 {"key":"phst_other","title":"Прочие фитостерины","unit":"мг","group":"phy","sub":1},
 {"key":"fat1d","title":"Трансжиры диеновые, всего","unit":"г","group":"fat","sub":1},
 {"key":"fa22_2","title":"Докозадиеновые кислоты 22:2","unit":"г","group":"fat","sub":1},
 {"key":"fa11_0","title":"Ундекановая 11:0","unit":"г","group":"fat","sub":1},
 {"key":"daidzein","title":"Даидзеин","unit":"мг","group":"phy","after":"isof"},
 {"key":"genistein","title":"Генистеин","unit":"мг","group":"phy"},
 {"key":"fa20_4n3","title":"Эйкозатетраеновая 20:4 n-3","unit":"г","group":"fat","sub":1},
 {"key":"fa18_1c11","title":"Цис-вакценовая 18:1 c n-7","unit":"г","group":"fat","sub":1},
 {"key":"fa20_3n9","title":"Мидовая 20:3 n-9","unit":"г","group":"fat","sub":1},
 {"key":"fa5_0","title":"Валериановая 5:0","unit":"г","group":"fat","sub":1},
 {"key":"fa7_0","title":"Гептановая 7:0","unit":"г","group":"fat","sub":1},
 {"key":"fa9_0","title":"Пеларгоновая 9:0","unit":"г","group":"fat","sub":1},
 {"key":"fa21_0","title":"Генэйкозановая 21:0","unit":"г","group":"fat","sub":1},
 {"key":"fa23_0","title":"Трикозановая 23:0","unit":"г","group":"fat","sub":1},
 {"key":"fa12_1","title":"Додеценовые кислоты 12:1","unit":"г","group":"fat","sub":1},
 {"key":"fa14_1c","title":"Цис 14:1","unit":"г","group":"fat","sub":1},
 {"key":"fa17_1c","title":"Цис 17:1","unit":"г","group":"fat","sub":1},
 {"key":"fa20_1c","title":"Цис 20:1","unit":"г","group":"fat","sub":1},
 {"key":"fa20_1t","title":"Транс 20:1","unit":"г","group":"fat","sub":1},
 {"key":"fa22_1n9","title":"Докозеновая 22:1 n-9","unit":"г","group":"fat","sub":1},
 {"key":"fa22_1n11","title":"Докозеновая 22:1 n-11","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2c","title":"Цис 18:2","unit":"г","group":"fat","sub":1},
 {"key":"fa18_2t2017","title":"Транс 18:2 (код 2017)","unit":"г","group":"fat","sub":1},
 {"key":"fa18_3c","title":"Цис 18:3","unit":"г","group":"fat","sub":1},
 {"key":"fa18_3t","title":"Транс 18:3","unit":"г","group":"fat","sub":1},
 {"key":"fa20_3c","title":"Цис 20:3","unit":"г","group":"fat","sub":1},
 {"key":"fa22_3","title":"Докозатриеновые кислоты 22:3","unit":"г","group":"fat","sub":1},
 {"key":"fa20_4c","title":"Цис 20:4","unit":"г","group":"fat","sub":1},
 {"key":"fa20_5c","title":"Цис 20:5","unit":"г","group":"fat","sub":1},
 {"key":"fa22_5c","title":"Цис 22:5","unit":"г","group":"fat","sub":1},
 {"key":"fa22_6c","title":"Цис 22:6","unit":"г","group":"fat","sub":1},
 {"key":"fa20_2c","title":"Цис 20:2","unit":"г","group":"fat","sub":1},
 {"key":"bcar_trans","title":"Транс-бета-каротин","unit":"мкг","group":"phy","sub":1},
 {"key":"lyc_trans","title":"Транс-ликопин","unit":"мкг","group":"phy","sub":1},
 {"key":"acry","title":"Альфа-криптоксантин","unit":"мкг","group":"phy","sub":1},
 {"key":"fib_aoac2011","title":"Клетчатка (AOAC 2011.25)","unit":"г","group":"carb"},
 {"key":"fib_hmw","title":"Клетчатка высокомолекулярная","unit":"г","group":"carb"},
 {"key":"daidzin","title":"Даидзин","unit":"мг","group":"phy"},
 {"key":"genistin","title":"Генистин","unit":"мг","group":"phy"},
 {"key":"glycitin","title":"Глицитин","unit":"мг","group":"phy"},
 {"key":"stigmastenol","title":"Дельта-7-стигмастенол","unit":"мг","group":"phy","sub":1},
 {"key":"stigmastadiene","title":"Стигмастадиен","unit":"мг","group":"phy","sub":1},
 {"key":"ergothioneine","title":"Эрготионеин","unit":"мг","group":"etc"},
 {"key":"betaglucan","title":"Бета-глюкан","unit":"г","group":"carb"},
 {"key":"vD4","title":"Витамин Д4","unit":"мкг","group":"vit","sub":1},
 {"key":"ergosta7enol","title":"Эргоста-7-енол","unit":"мг","group":"phy","sub":1},
 {"key":"ergosta722dienol","title":"Эргоста-7,22-диенол","unit":"мг","group":"phy","sub":1},
 {"key":"ergosta57dienol","title":"Эргоста-5,7-диенол","unit":"мг","group":"phy","sub":1},
 {"key":"verbascose","title":"Вербаскоза","unit":"г","group":"carb"},
 {"key":"fib_lmw","title":"Клетчатка низкомолекулярная","unit":"г","group":"carb"},
 {"key":"vA_unqualified","title":"Витамин А (форма не уточнена)","unit":"мг","group":"vit","sub":1},
 {"key":"vE_unqualified","title":"Витамин Е (форма не уточнена)","unit":"мг","group":"vit","sub":1},
 {"key":"glutathione","title":"Глутатион","unit":"мг","group":"etc"},
 /* CoFID: отдельные определения, формы и фракции */
 {"key":"cofid_star","title":"Крахмал в моносахаридных эквивалентах","unit":"г","group":"carb","sub":1},
 {"key":"cofid_oligo","title":"Олигосахариды в моносахаридных эквивалентах","unit":"г","group":"carb","sub":1},
 {"key":"cofid_totsug","title":"Сахара в моносахаридных эквивалентах","unit":"г","group":"carb","sub":1},
 {"key":"cofid_sucr","title":"Сахароза в моносахаридных эквивалентах","unit":"г","group":"carb","sub":1},
 {"key":"cofid_malt","title":"Мальтоза в моносахаридных эквивалентах","unit":"г","group":"carb","sub":1},
 {"key":"cofid_lact","title":"Лактоза в моносахаридных эквивалентах","unit":"г","group":"carb","sub":1},
 {"key":"cofid_engfib","title":"Некрахмальные полисахариды (по Энглисту)","unit":"г","group":"carb","sub":1},
 {"key":"cofid_monofodc","title":"Цис-мононенасыщенные жирные кислоты","unit":"г","group":"fat","sub":1},
 {"key":"cofid_polyfodc","title":"Цис-полиненасыщенные жирные кислоты","unit":"г","group":"fat","sub":1},
 {"key":"cofid_satfodx6","title":"Насыщенные жирные кислоты без разветвлённых","unit":"г","group":"fat","sub":1},
 {"key":"cofid_totbrfod","title":"Разветвлённые насыщенные жирные кислоты","unit":"г","group":"fat","sub":1},
 {"key":"cofid_ret","title":"Активность форм ретинола в эквивалентах транс-ретинола","unit":"мкг","group":"vit","sub":1},
 {"key":"cofid_vitd","title":"Витамин D (по CoFID)","unit":"мкг","group":"vit","sub":1},
 {"key":"cofid_13cisret","title":"13-цис-ретинол","unit":"мкг","group":"vit","sub":1},
 {"key":"cofid_dehyret","title":"Дегидроретинол","unit":"мкг","group":"vit","sub":1},
 {"key":"cofid_retald","title":"Ретиналь","unit":"мкг","group":"vit","sub":1},
 {"key":"cofid_crypt","title":"Криптоксантины, сумма форм","unit":"мкг","group":"phy","sub":1},
 {"key":"cofid_fod11_0xb","title":"Жирная кислота C11:0, без разветвлённых изомеров","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod19_0","title":"Жирная кислота C19:0, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod25_0xb","title":"Жирная кислота C25:0, без разветвлённых изомеров","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod10_1","title":"Жирная кислота C10:1, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod18_1n9","title":"Жирная кислота C18:1, цис- и транс-формы, n-9","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod18_1n7","title":"Жирная кислота C18:1, цис- и транс-формы, n-7","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod16_2","title":"Жирная кислота C16:2, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod16_3","title":"Жирная кислота C16:3, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod16_4","title":"Жирная кислота C16:4, все изомеры","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod16_poly","title":"Неидентифицированные полиненасыщенные жирные кислоты C16","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod18_poly","title":"Неидентифицированные полиненасыщенные жирные кислоты C18","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod20_poly","title":"Неидентифицированные полиненасыщенные жирные кислоты C20","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod22_3cn6","title":"Жирная кислота C22:3, цис, n-6","unit":"г","group":"fat","sub":1},
 {"key":"cofid_fod22_poly","title":"Неидентифицированные полиненасыщенные жирные кислоты C22","unit":"г","group":"fat","sub":1},
 {"key":"cofid_d7aven","title":"Дельта-7-авенастерол","unit":"мг","group":"phy","sub":1},
 {"key":"afcd_v","title":"Свободные сахара","unit":"г","group":"carb","sub":1},
 {"key":"afcd_x","title":"Декстрин","unit":"г","group":"carb","sub":1},
 {"key":"afcd_y","title":"Глицерин","unit":"г","group":"carb","sub":1},
 {"key":"afcd_z","title":"Гликоген","unit":"г","group":"carb","sub":1},
 {"key":"afcd_aa","title":"Инулин","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ab","title":"Эритрит","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ac","title":"Мальтит","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ad","title":"Маннит","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ae","title":"Ксилит","unit":"г","group":"carb","sub":1},
 {"key":"afcd_af","title":"Мальтодекстрин","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ag","title":"Олигосахариды","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ah","title":"Полидекстроза","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ak","title":"Сорбит","unit":"г","group":"carb","sub":1},
 {"key":"afcd_am","title":"Доступные углеводы без сахарных спиртов","unit":"г","group":"carb","sub":1},
 {"key":"afcd_ao","title":"Уксусная кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_aq","title":"Фумаровая кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_ar","title":"Молочная кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_au","title":"Пропионовая кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_aw","title":"Шикимовая кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_ax","title":"Янтарная кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_ay","title":"Винная кислота","unit":"г","group":"etc","sub":1},
 {"key":"afcd_az","title":"Алюминий","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_ba","title":"Сурьма","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_bb","title":"Мышьяк","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_bc","title":"Кадмий","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_bl","title":"Свинец","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_bo","title":"Ртуть","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_bw","title":"Олово","unit":"мкг","group":"min","sub":1},
 {"key":"afcd_cb","title":"Криптоксантин (AFCD)","unit":"мкг","group":"vit","sub":1},
 {"key":"afcd_cc","title":"Эквиваленты бета-каротина (AFCD)","unit":"мкг","group":"vit","sub":1},
 {"key":"afcd_cg","title":"Ксантофилл","unit":"мкг","group":"vit","sub":1},
 {"key":"afcd_cy","title":"25-гидроксиэргокальциферол","unit":"мкг","group":"vit","sub":1},
 {"key":"afcd_cz","title":"Эквиваленты витамина D3 (AFCD)","unit":"мкг","group":"vit","sub":1},
 {"key":"afcd_di","title":"Эквиваленты альфа-токоферола (AFCD)","unit":"мг","group":"vit","sub":1},
 {"key":"afcd_gs","title":"Жирная кислота 20:1 n-11","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_gv","title":"Жирная кислота 24:1","unit":"г","group":"fat","sub":1},
 {"key":"afcd_gx","title":"Жирная кислота 12:2","unit":"г","group":"fat","sub":1},
 {"key":"afcd_gy","title":"Жирная кислота 16:2 n-4","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_hc","title":"Жирная кислота 18:3 n-4","unit":"г","group":"fat","sub":1},
 {"key":"afcd_he","title":"Жирная кислота 18:4 n-1","unit":"г","group":"fat","sub":1},
 {"key":"afcd_hf","title":"Жирная кислота 18:4 n-3","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_hg","title":"Жирная кислота 20:2","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_hp","title":"Жирная кислота 21:5 n-3","unit":"г","group":"fat","sub":1},
 {"key":"afcd_hr","title":"Жирная кислота 22:4 n-6","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_ht","title":"Жирная кислота 22:2 n-6","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_hu","title":"Жирная кислота 22:5 n-6","unit":"г","group":"fat","sub":1},
 {"key":"afcd_hx","title":"Длинноцепочечные омега-3 (ЭПК, ДПК и ДГК)","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_hy","title":"Недифференцированные жирные кислоты","unit":"мг","group":"fat","sub":1},
 {"key":"afcd_ix","title":"Цистин и цистеин, сумма","unit":"мг","group":"aa","sub":1}
];
const groups={main:'Калории и БЖУ',vit:'Витамины',min:'Минералы',aa:'Аминокислоты',fat:'Липиды и жирные кислоты',carb:'Углеводы и клетчатка',phy:'Каротиноиды',etc:'Другие вещества'};
const aliases={b3:['витамин b3','витамин pp','ниацин','niacin'],b3ne:['ниациновый эквивалент','niacin equivalent'],se:['selenium','селен элементарный'],cre:['creatine'],caf:['caffeine'],cho:['choline'],mg:['магний','magnesium','элементарный магний'],fat:['липиды','жиры','fat'],epa:['EPA','ЭПК','эйкозапентаеновая кислота','омега 3'],dha:['DHA','ДГК','докозагексаеновая кислота','омега 3'],dpa:['DPA','ДПК','омега 3'],n3:['omega 3','омега 3','омега-3 всего'],n6:['omega 6','омега 6'],prot:['протеин','белок','protein'],kcal:['энергия','калорийность'],vD:['витамин d3','витамин d2','холекальциферол','эргокальциферол'],vK:['витамин k2','витамин k1','менахинон'],vC:['аскорбиновая кислота'],b12:['цианокобаламин','метилкобаламин'],zn:['zinc','цинк элементарный'],ca:['calcium','кальций элементарный'],fe:['iron','железо элементарное'],leu:['leucine','лейцин','bcaa'],ile:['isoleucine','изолейцин','bcaa'],val:['valine','валин','bcaa']};
const byKey=Object.fromEntries(fields.concat(journal).map(x=>[x.key,x]));
const norm=s=>String(s||'').toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]+/g,' ').trim();
const weight={'г':1,'мг':.001,'мкг':.000001};
function get(key){return byKey[key]||null;}
function units(key){const x=get(key);return x&&weight[x.unit]?['г','мг','мкг'].concat(key==='vD'?['МЕ']:[]):x?[x.unit]:[];}
function convert(amount,from,key){const x=get(key);if(!x)return null;if(amount===null||amount===undefined||amount==='')return null;if(typeof amount!=='number'||!Number.isFinite(amount)||amount<0)return null;if(from===x.unit)return amount;if(weight[from]&&weight[x.unit])return amount*weight[from]/weight[x.unit];if(key==='vD'&&from==='МЕ')return amount*.025;return null;}
function exact(q){const n=norm(q);return fields.find(x=>[x.title,x.key,...(aliases[x.key]||[])].some(a=>norm(a)===n))||null;}
function search(q,limit=30){const tokens=norm(q).split(' ').filter(Boolean);return fields.filter(x=>{const hay=norm(x.title+' '+x.key+' '+groups[x.group]+' '+(aliases[x.key]||[]).join(' '));return tokens.every(t=>hay.includes(t));}).slice(0,limit);}
function values(components){const values={},statuses={},unmapped=[],issues=[],seen=new Set();for(const c of components||[]){const x=get(c.substanceId);if(!x){unmapped.push(c);continue;}if(seen.has(x.key)){values[x.key]=null;statuses[x.key]='conflict';issues.push('Повтор вещества: '+x.title);continue;}seen.add(x.key);const v=convert(c.amount,c.unit,x.key);values[x.key]=v;statuses[x.key]=v===null?'missing':'value';if(c.amount!==null&&c.amount!==undefined&&c.amount!==''&&v===null)issues.push('Не удалось пересчитать '+x.title+' из '+c.unit);}
return {values,statuses,unmapped,issues};}
const api={fields,journal,groups,get,units,convert,search,exact,values,norm};root.HappySubstances=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
