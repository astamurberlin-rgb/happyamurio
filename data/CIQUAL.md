# Ciqual 2025

Anses. Table de composition nutritionnelle des aliments Ciqual 2025. Данные от 19 ноября 2025 года. Licence Ouverte / Open Licence 2.0. Сопоставление показателей и русские названия — Amurio Meal; Anses их не проверяло и не одобряло. [Официальный набор](https://doi.org/10.57745/RDMHWY).

## Сборка

Скачай пять XML в одну папку. Из корня ветки каталогов выполни `python3 -I tools/ciqual_build.py --source <папка-XML> --out <результат>`.

| XML | SHA-256 |
|---|---|
| [alim_2025_11_03.xml](https://entrepot.recherche.data.gouv.fr/api/access/datafile/666252) | e0b1de25b3039028205e9d54a96892e403e1b313c2efeb41180fabe132627478 |
| [alim_grp_2025_11_03.xml](https://entrepot.recherche.data.gouv.fr/api/access/datafile/666250) | e216928be1001aed15ba1b120405b70a98145da2a1a76026d6e33542bd5e39dc |
| [compo_2025_11_03.xml](https://entrepot.recherche.data.gouv.fr/api/access/datafile/666249) | 8c46a9032ece4eab4ffccc9dfcb0c490ec2f416aa664cc1ee013b241c6bdd4af |
| [const_2025_11_03.xml](https://entrepot.recherche.data.gouv.fr/api/access/datafile/666246) | 3a231ea3e9836e4ac0b6ff94511e010210b2523d1b8b486c6b29e211066ba3f3 |
| [sources_2025_11_03.xml](https://entrepot.recherche.data.gouv.fr/api/access/datafile/666248) | 73e6a0c573f88c23f23b4670a016c616edea806b3d92340942cdbdb9b4323137 |

## Состав на 100 г съедобной части

3 484 продукта, 74 показателя. Числовых ячеек 151 981. Пропусков 83 246, следов 2 514, верхних границ 20 075.

| Исходное значение | Хранение | Отображение |
|---|---|---|
| Число, включая ноль | sourceNutrients | Число |
| Прочерк или пусто | Поле отсутствует | Нет данных |
| traces | sourceMarks, trace | Следы |
| < X | sourceMarks, less_than, bound | < X |

| Код | Определение источника | Русское название | Поле | Единица источника | Множитель | Продуктов с числом |
|---|---|---|---|---|---:|---:|
| 10000 | Cendres (g/100 g) | Зола | prop:ciqual:10000 | g | 1 | 3338 |
| 10004 | Sel chlorure de sodium (g/100 g) | Соль в пересчёте на хлорид натрия | salt | g | 1 | 3141 |
| 10110 | Sodium (mg/100 g) | Натрий | na | mg | 1 | 2929 |
| 10120 | Magnésium (mg/100 g) | Магний | mg | mg | 1 | 2566 |
| 10150 | Phosphore (mg/100 g) | Фосфор | p | mg | 1 | 2488 |
| 10170 | Chlorure (mg/100 g) | Хлорид | prop:ciqual:10170 | mg | 1 | 1389 |
| 10190 | Potassium (mg/100 g) | Калий | k | mg | 1 | 2604 |
| 10200 | Calcium (mg/100 g) | Кальций | ca | mg | 1 | 2676 |
| 10251 | Manganèse (mg/100 g) | Марганец | mn | mg | 1 | 2071 |
| 10260 | Fer (mg/100 g) | Железо | fe | mg | 1 | 2459 |
| 10290 | Cuivre (mg/100 g) | Медь | cu | mg | 1 | 2130 |
| 10300 | Zinc (mg/100 g) | Цинк | zn | mg | 1 | 2361 |
| 10340 | Sélénium (µg/100 g) | Селен | prop:ciqual:10340 | µg | 1 | 1131 |
| 10530 | Iode (µg/100 g) | Йод | prop:ciqual:10530 | µg | 1 | 1291 |
| 25000 | Protéines, N x facteur de Jones (g/100 g) | Белок по коэффициентам Джонса | prop:ciqual:25000 | g | 1 | 3451 |
| 25003 | Protéines, N x 6.25 (g/100 g) | Белок по азоту с коэффициентом 6,25 | prot | g | 1 | 3451 |
| 31000 | Glucides (g/100 g) | Углеводы | carb | g | 1 | 3272 |
| 32000 | Sucres (g/100 g) | Сахара | sug | g | 1 | 2996 |
| 32210 | Fructose (g/100 g) | Фруктоза | fru | g | 1 | 1249 |
| 32220 | Galactose (g/100 g) | Галактоза | gal | g | 1 | 306 |
| 32250 | Glucose (g/100 g) | Глюкоза | glc | g | 1 | 1415 |
| 32410 | Lactose (g/100 g) | Лактоза | lac | g | 1 | 788 |
| 32430 | Maltose (g/100 g) | Мальтоза | mal | g | 1 | 896 |
| 32480 | Saccharose (g/100 g) | Сахароза | suc | g | 1 | 1330 |
| 327 | Energie, Règlement UE N° 1169/2011 (kJ/100 g) | Энергия по Регламенту ЕС № 1169/2011, кДж | prop:ciqual:327 | kJ | 1 | 3339 |
| 328 | Energie, Règlement UE N° 1169/2011 (kcal/100 g) | Энергия по Регламенту ЕС № 1169/2011, ккал | kcal | kcal | 1 | 3339 |
| 33110 | Amidon (g/100 g) | Крахмал | sta | g | 1 | 2094 |
| 332 | Energie, N x facteur Jones, avec fibres (kJ/100 g) | Энергия с учётом клетчатки и коэффициентов Джонса, кДж | prop:ciqual:332 | kJ | 1 | 3339 |
| 333 | Energie, N x facteur Jones, avec fibres (kcal/100 g) | Энергия с учётом клетчатки и коэффициентов Джонса, ккал | prop:ciqual:333 | kcal | 1 | 3339 |
| 34000 | Polyols totaux (g/100 g) | Полиолы, всего | prop:ciqual:34000 | g | 1 | 2402 |
| 34100 | Fibres alimentaires (g/100 g) | Пищевые волокна | prop:ciqual:34100 | g | 1 | 3239 |
| 400 | Eau (g/100 g) | Вода | water | g | 1 | 2934 |
| 40000 | Lipides (g/100 g) | Жир | fat | g | 1 | 3283 |
| 40302 | AG saturés (g/100 g) | Насыщенные жирные кислоты | sfa | g | 1 | 3093 |
| 40303 | AG monoinsaturés (g/100 g) | Мононенасыщенные жирные кислоты | mufa | g | 1 | 2567 |
| 40304 | AG polyinsaturés (g/100 g) | Полиненасыщенные жирные кислоты | pufa | g | 1 | 2554 |
| 40400 | AG 4:0, butyrique (g/100 g) | Масляная кислота (4:0) | prop:ciqual:40400 | g | 1 | 1403 |
| 40600 | AG 6:0, caproïque (g/100 g) | Капроновая кислота (6:0) | prop:ciqual:40600 | g | 1 | 1403 |
| 40800 | AG 8:0, caprylique (g/100 g) | Каприловая кислота (8:0) | prop:ciqual:40800 | g | 1 | 1522 |
| 41000 | AG 10:0, caprique (g/100 g) | Каприновая кислота (10:0) | prop:ciqual:41000 | g | 1 | 1509 |
| 41200 | AG 12:0, laurique (g/100 g) | Лауриновая кислота (12:0) | prop:ciqual:41200 | g | 1 | 1772 |
| 41400 | AG 14:0, myristique (g/100 g) | Миристиновая кислота (14:0) | prop:ciqual:41400 | g | 1 | 2030 |
| 41600 | AG 16:0, palmitique (g/100 g) | Пальмитиновая кислота (16:0) | prop:ciqual:41600 | g | 1 | 2189 |
| 41800 | AG 18:0, stéarique (g/100 g) | Стеариновая кислота (18:0) | prop:ciqual:41800 | g | 1 | 2179 |
| 41819 | AG 18:1 9c (n-9), oléique (g/100 g) | Олеиновая кислота (18:1, цис-9) | prop:ciqual:41819 | g | 1 | 1812 |
| 41826 | AG 18:2 9c,12c (n-6), linoléique (g/100 g) | Линолевая кислота (18:2, цис-9,12) | la | g | 1 | 1898 |
| 41833 | AG 18:3 c9,c12,c15 (n-3), alpha-linolénique (g/100 g) | Альфа-линоленовая кислота (18:3, цис-9,12,15) | ala3 | g | 1 | 1892 |
| 42046 | AG 20:4 5c,8c,11c,14c (n-6), arachidonique (g/100 g) | Арахидоновая кислота (20:4, цис-5,8,11,14) | prop:ciqual:42046 | g | 1 | 976 |
| 42053 | AG 20:5 5c,8c,11c,14c,17c (n-3) EPA (g/100 g) | Эйкозапентаеновая кислота (ЭПК) | epa | g | 1000 | 1636 |
| 42263 | AG 22:6 4c,7c,10c,13c,16c,19c (n-3) DHA (g/100 g) | Докозагексаеновая кислота (ДГК) | dha | g | 1000 | 1560 |
| 51104 | Activité vitaminique A, équivalents rétinol (µg/100 g) | Активность витамина A в ретиноловых эквивалентах | prop:ciqual:51104 | µg | 1 | 1922 |
| 51200 | Rétinol (µg/100 g) | Ретинол | prop:ciqual:51200 | µg | 1 | 2223 |
| 51330 | Beta-Carotène (µg/100 g) | Бета-каротин | bcar | µg | 0.001 | 1641 |
| 52100 | Vitamine D (µg/100 g) | Витамин D | prop:ciqual:52100 | µg | 1 | 1437 |
| 52200 | Vitamine D2 (ergocalciférol) (µg/100 g) | Витамин D2 (эргокальциферол) | prop:ciqual:52200 | µg | 1 | 899 |
| 52300 | Vitamine D3 (cholécalciférol) (µg/100 g) | Витамин D3 (холекальциферол) | prop:ciqual:52300 | µg | 1 | 1483 |
| 53100 | Vitamine E (mg/100 g) | Витамин E | prop:ciqual:53100 | mg | 1 | 587 |
| 54101 | Vitamine K1 (µg/100 g) | Витамин K1 | prop:ciqual:54101 | µg | 1 | 1296 |
| 54104 | Vitamine K2 (µg/100 g) | Витамин K2 | prop:ciqual:54104 | µg | 1 | 102 |
| 55100 | Vitamine C (mg/100 g) | Витамин C | vC | mg | 1 | 1803 |
| 56100 | Vitamine B1 ou Thiamine (mg/100 g) | Витамин B1 (тиамин) | b1 | mg | 1 | 2203 |
| 56200 | Vitamine B2 ou Riboflavine (mg/100 g) | Витамин B2 (рибофлавин) | b2 | mg | 1 | 2133 |
| 56310 | Vitamine B3 ou PP ou Niacine (mg/100 g) | Витамин B3 (ниацин) | b3 | mg | 1 | 2203 |
| 56400 | Vitamine B5 ou Acide pantothénique (mg/100 g) | Витамин B5 (пантотеновая кислота) | b5 | mg | 1 | 2280 |
| 56500 | Vitamine B6 (mg/100 g) | Витамин B6 | b6 | mg | 1 | 2357 |
| 56600 | Vitamine B12 (µg/100 g) | Витамин B12 | b12 | µg | 1 | 2030 |
| 56700 | Vitamine B9 ou Folates totaux (µg/100 g) | Фолаты, всего | prop:ciqual:56700 | µg | 1 | 1433 |
| 56702 | Vitamine B9 ou Folates totaux, équivalents folates alimentaires, DFE (µg/100 g) | Пищевые фолатные эквиваленты | prop:ciqual:56702 | µg | 1 | 908 |
| 56704 | Folates intrinsèques (µg/100 g) | Природные фолаты | prop:ciqual:56704 | µg | 1 | 874 |
| 56708 | Acide folique (enrichissement) (µg/100 g) | Добавленная фолиевая кислота | prop:ciqual:56708 | µg | 1 | 1457 |
| 60000 | Alcool (éthanol) (g/100 g) | Этанол | prop:ciqual:60000 | g | 1 | 3466 |
| 65000 | Acides organiques (g/100 g) | Органические кислоты | prop:ciqual:65000 | g | 1 | 2220 |
| 71010 | Alpha-tocophérol (vitamine E) (mg/100 g) | Альфа-токоферол | prop:ciqual:71010 | mg | 1 | 1563 |
| 75100 | Cholestérol (mg/100 g) | Холестерин | chol | mg | 1 | 2430 |

Без числового значения kcal — 145.

Без числового значения prot — 33.

Без числового значения fat — 201.

Без числового значения carb — 212.
