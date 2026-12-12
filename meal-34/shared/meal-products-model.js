/* Happy Meal product composition v1. Pure, shared with future Day/Sport readers. */
(function(root){
'use strict';
var MACRO={kcal:'k',prot:'p',fat:'f',carb:'c'},UNITS={'г':1,'мг':0.001,'мкг':0.000001};
var ORIGINS=['copied','laboratory','calculated','user'],STATES=['value','missing','not_detected'];
var MAC_FIELDS=[['kcal','Калории','ккал'],['prot','Белки','г'],['fat','Жиры','г'],['carb','Углеводы','г']];
function clone(x){return x==null?x:JSON.parse(JSON.stringify(x))}
function uid(prefix){return prefix+(root.crypto&&root.crypto.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))}
function norm(s){return String(s||'').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ').trim()}
function finite(x){return typeof x==='number'&&Number.isFinite(x)?x:null}
function number(s){var t=String(s).trim().replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(t))throw Error('Введи неотрицательное число');var n=Number(t);if(!Number.isFinite(n))throw Error('Число слишком большое');return n}
function unitFactor(from,to){if(from===to)return 1;if(UNITS[from]&&UNITS[to])return UNITS[from]/UNITS[to];return null}
function canonical(field){if(field.status!=='value')return null;var n=finite(field.value),factor=unitFactor(field.unit,field.canonicalUnit||field.unit);return n==null||factor==null?null:n*factor}
/* Вещества, которые каталог отдаёт «своим» свойством (prop:usda:1057 — кофеин USDA), а журнал ведёт обычной строкой (Астамур, 02.12.2026).
   Одна таблица: строка журнала → её единица и свойства каталогов; третьим числом — множитель, если единицу источника не перевести обычным образом («мг NE» у MEXT).
   Читается при расчёте, а не при загрузке каталога, поэтому работает и на записях дневника, сделанных раньше. Числа берутся из базы как есть. */
var ALIAS={
 /* Ciqual (10.12.2026): клетчатка AOAC, хлорид и этанол — те же величины, что у строк журнала «Клетчатка», «Хлорид», «Алкоголь»: без вторых строк */
 fib:['г',[['prop:ciqual:34100']]],cl:['мг',[['prop:ciqual:10170'],['prop:cofid:CL']]],alc:['г',[['prop:ciqual:60000'],['prop:cofid:ALCO']]],
 ciqual_41819:['г',[['prop:ciqual:41819']]],
 ciqual_51104:['мкг',[['prop:ciqual:51104']]],
 ciqual_52100:['мкг',[['prop:ciqual:52100']]],
 ciqual_53100:['мг',[['prop:ciqual:53100']]],
 ciqual_56700:['мкг',[['prop:ciqual:56700'],['prop:cofid:FOLT']]],
 caf:['мг',[['prop:usda:1057']]],theo:['мг',[['prop:usda:1058']]],cho:['мг',[['prop:usda:1180']]],
 se:['мкг',[['prop:ciqual:10340'],['prop:usda:1103'],['prop:kfct:B11000'],['prop:mext:selenium'],['prop:cofid:SE']]],
 trans:['г',[['prop:usda:1257'],['prop:kfct:E10900'],['prop:dessert:trans_fat'],['prop:cofid:FODTRANS']]],
 lyc:['мг',[['prop:usda:1122'],['prop:cofid:LYCO']]],lut:['мг',[['prop:usda:1123']]],phst:['мг',[['prop:usda:1283'],['prop:cofid:Total PHYTO'],['prop:cofid:PHYTO']]],
 b3ne:['мг',[['prop:kfct:C20301'],['prop:mext:niacin_equiv',1],['prop:cofid:NIACEQU']]],
 /* порция 2 (02.12.2026): вещества без своей строки журнала — витамеры, жирные кислоты, стерины; цистин USDA и MEXT идёт в «Метионин + цистеин» (как цистеин KFCT и BLS) */
 vArae:['мкг',[['prop:usda:1106'],['prop:kfct:C10100'],['prop:mext:vitamin_a_rae',1]]],
 ret:['мкг',[['prop:ciqual:51200'],['prop:usda:1105'],['prop:kfct:C10102'],['prop:mext:retinol'],['prop:cofid:ALTRET']]],vD2:['мкг',[['prop:ciqual:52200'],['prop:usda:1111'],['prop:kfct:C10201']]],
 vD3:['мкг',[['prop:ciqual:52300'],['prop:usda:1112'],['prop:kfct:C10202'],['prop:cofid:VITD3']]],atoc:['мг',[['prop:ciqual:71010'],['prop:usda:1109'],['prop:kfct:C10301'],['prop:mext:alpha_tocopherol'],['prop:cofid:ATOPH']]],
 btoc:['мг',[['prop:usda:1125'],['prop:mext:beta_tocopherol'],['prop:cofid:BTOPH']]],gtoc:['мг',[['prop:usda:1126'],['prop:mext:gamma_tocopherol'],['prop:cofid:GTOPH']]],
 dtoc:['мг',[['prop:usda:1127'],['prop:mext:delta_tocopherol'],['prop:cofid:DTOPH']]],at3:['мг',[['prop:usda:1128'],['prop:cofid:ATOTR']]],bt3:['мг',[['prop:usda:1129']]],
 gt3:['мг',[['prop:usda:1130'],['prop:cofid:GTOTR']]],dt3:['мг',[['prop:usda:1131']]],vK1:['мкг',[['prop:ciqual:54101'],['prop:usda:1185'],['prop:kfct:C10401'],['prop:cofid:VITK1']]],
 vK2:['мкг',[['prop:ciqual:54104'],['prop:usda:1183'],['prop:kfct:C10402']]],vKd:['мкг',[['prop:usda:1184']]],fdfe:['мкг',[['prop:ciqual:56702'],['prop:usda:1190'],['prop:kfct:C20900']]],
 ffood:['мкг',[['prop:ciqual:56704'],['prop:usda:1187']]],fola:['мкг',[['prop:ciqual:56708'],['prop:usda:1186'],['prop:kfct:C20902'],['prop:dessert:folic_acid']]],hyp:['г',[['prop:usda:1228']]],
 acar:['мг',[['prop:usda:1108'],['prop:mext:alpha_carotene'],['prop:cofid:ACAR']]],bcry:['мг',[['prop:usda:1120'],['prop:mext:beta_cryptoxanthin']]],
 bceq:['мг',[['prop:mext:beta_carotene_equiv'],['prop:cofid:CAREQU']]],camp:['мг',[['prop:usda:1286'],['prop:cofid:CAMPHYTO']]],stig:['мг',[['prop:usda:1285'],['prop:cofid:STIGPHYTO']]],bsit:['мг',[['prop:usda:1288'],['prop:cofid:BSITPHYTO']]],
 adds:['г',[['prop:dessert:added_sugars']]],pol:['г',[['prop:ciqual:34000'],['prop:mext:polyols']]],
 orga:['г',[['prop:ciqual:65000'],['prop:mext:organic_acids'],['prop:preserve:organic_acids_source_g']]],taur:['мг',[['prop:kfct:D10309']]],bet:['мг',[['prop:usda:1198']]],
 fa4_0:['г',[['prop:ciqual:40400'],['prop:usda:1259'],['prop:cofid:FOD4:0']]],fa6_0:['г',[['prop:ciqual:40600'],['prop:usda:1260'],['prop:cofid:FOD6:0']]],fa8_0:['г',[['prop:ciqual:40800'],['prop:usda:1261'],['prop:cofid:FOD8:0']]],fa10_0:['г',[['prop:ciqual:41000'],['prop:usda:1262'],['prop:cofid:FOD10:0']]],
 fa12_0:['г',[['prop:ciqual:41200'],['prop:usda:1263'],['prop:cofid:FOD12:0']]],fa13_0:['г',[['prop:usda:1332'],['prop:cofid:FOD13:0']]],fa14_0:['г',[['prop:ciqual:41400'],['prop:usda:1264'],['prop:cofid:FOD14:0']]],fa15_0:['г',[['prop:usda:1299'],['prop:cofid:FOD15:0']]],
 fa16_0:['г',[['prop:ciqual:41600'],['prop:usda:1265'],['prop:cofid:FOD16:0']]],fa17_0:['г',[['prop:usda:1300'],['prop:cofid:FOD17:0']]],fa18_0:['г',[['prop:ciqual:41800'],['prop:usda:1266'],['prop:cofid:FOD18:0']]],fa20_0:['г',[['prop:usda:1267'],['prop:cofid:FOD20:0']]],
 fa22_0:['г',[['prop:usda:1273'],['prop:cofid:FOD22:0']]],fa24_0:['г',[['prop:usda:1301'],['prop:cofid:FOD24:0']]],fa14_1:['г',[['prop:usda:1274'],['prop:cofid:FOD14:1']]],fa15_1:['г',[['prop:usda:1333'],['prop:cofid:FOD15:1']]],
 fa16_1:['г',[['prop:usda:1275'],['prop:cofid:FOD16:1']]],fa16_1c:['г',[['prop:usda:1314'],['prop:cofid:FOD16:1c']]],fa17_1:['г',[['prop:usda:1323'],['prop:cofid:FOD17:1']]],fa18_1:['г',[['prop:usda:1268'],['prop:cofid:FOD18:1']]],
 fa18_1c:['г',[['prop:usda:1315'],['prop:cofid:FOD18:1c']]],fa20_1:['г',[['prop:usda:1277'],['prop:cofid:FOD20:1']]],fa22_1:['г',[['prop:usda:1279'],['prop:cofid:FOD22:1']]],fa22_1c:['г',[['prop:usda:1317'],['prop:cofid:FOD22:1c']]],
 fa24_1c:['г',[['prop:usda:1312'],['prop:cofid:FOD24:1c']]],fa18_2:['г',[['prop:usda:1269'],['prop:cofid:FOD18:2']]],fa18_2cla:['г',[['prop:usda:1311']]],fa18_2i:['г',[['prop:usda:1307']]],
 fa18_3:['г',[['prop:usda:1270'],['prop:cofid:FOD18:3']]],fa18_3n6:['г',[['prop:usda:1321'],['prop:cofid:FOD18:3cn6']]],fa18_3i:['г',[['prop:usda:1409']]],fa18_4:['г',[['prop:usda:1276'],['prop:cofid:FOD18:4']]],
 fa20_2n6:['г',[['prop:usda:1313'],['prop:cofid:FOD20:2cn6']]],fa20_3:['г',[['prop:usda:1325'],['prop:cofid:FOD20:3']]],fa20_3n3:['г',[['prop:usda:1405']]],fa20_3n6:['г',[['prop:usda:1406'],['prop:cofid:FOD20:3cn6']]],
 fa20_4:['г',[['prop:usda:1271'],['prop:cofid:FOD20:4']]],fa20_4n6:['г',[['prop:ciqual:42046'],['prop:usda:1408'],['prop:cofid:FOD20:4cn6']]],fa21_5:['г',[['prop:usda:1410'],['prop:cofid:FOD21:5']]],fa22_4:['г',[['prop:usda:1411'],['prop:cofid:FOD22:4']]],
 fat1m:['г',[['prop:usda:1329'],['prop:cofid:MONOFODtr']]],fat1p:['г',[['prop:usda:1331'],['prop:cofid:POLYFODtr']]],fa16_1t:['г',[['prop:usda:1303']]],fa18_1t:['г',[['prop:usda:1304']]],
 fa18_1t11:['г',[['prop:usda:1412']]],fa22_1t:['г',[['prop:usda:1305']]],fa18_2t:['г',[['prop:usda:1306']]],fa18_2tt:['г',[['prop:usda:1310']]],
 cys_:['г',[['prop:usda:1232'],['prop:usda:1216'],['prop:mext:cystine']]],
 /* Foundation Foods */
 density_rel:['отн.',[['prop:usda:1024']]],
 citric:['мг',[['prop:usda:1032'],['prop:cofid:CITA']]],
 malic:['мг',[['prop:usda:1039'],['prop:cofid:MALA']]],
 oxalic:['мг',[['prop:usda:1041']]],
 pyruvic:['мг',[['prop:usda:1043']]],
 quinic:['мг',[['prop:usda:1044']]],
 carb_sum:['г',[['prop:usda:1050']]],
 sta_resistant:['г',[['prop:usda:1071']]],
 raffinose:['г',[['prop:usda:1076']]],
 stachyose:['г',[['prop:usda:1077']]],
 fbs:['г',[['prop:usda:1082']]],
 fbi:['г',[['prop:usda:1084']]],
 fat_nlea:['г',[['prop:usda:1085']]],
 sulfur:['мг',[['prop:usda:1094']]],
 cobalt:['мкг',[['prop:usda:1097']]],
 i:['мкг',[['prop:ciqual:10530'],['prop:usda:1100']]],
 mo:['мкг',[['prop:usda:1102']]],
 vD25OH:['мкг',[['prop:usda:1113'],['prop:cofid:25OHD3']]],
 phytoene:['мкг',[['prop:usda:1116']]],
 phytofluene:['мкг',[['prop:usda:1117']]],
 gcar:['мкг',[['prop:usda:1118']]],
 zeaxanthin:['мкг',[['prop:usda:1119']]],
 lutein:['мкг',[['prop:usda:1121'],['prop:cofid:LUT']]],
 boron:['мкг',[['prop:usda:1137']]],
 nickel:['мкг',[['prop:usda:1146']]],
 bcar_cis:['мкг',[['prop:usda:1159']]],
 lyc_cis:['мкг',[['prop:usda:1160']]],
 lutz_cis:['мкг',[['prop:usda:1161']]],
 b7:['мкг',[['prop:usda:1176']]],
 folate_5m:['мкг',[['prop:usda:1188'],['prop:cofid:5METHF']]],
 folate_10f:['мкг',[['prop:usda:1191']]],
 folate_5f:['мкг',[['prop:usda:1192']]],
 cho_free:['мг',[['prop:usda:1194']]],
 cho_phospho:['мг',[['prop:usda:1195']]],
 cho_phosphatidyl:['мг',[['prop:usda:1196']]],
 cho_glycero:['мг',[['prop:usda:1197']]],
 cho_sphingo:['мг',[['prop:usda:1199']]],
 cystine:['г',[['prop:usda:1216',null,'foundation']]],
 fa14_1t:['г',[['prop:usda:1281']]],
 ergosterol:['мг',[['prop:usda:1284']]],
 brassicasterol:['мг',[['prop:usda:1287'],['prop:cofid:BRASPHYTO']]],
 campestanol:['мг',[['prop:usda:1289']]],
 bsitostanol:['мг',[['prop:usda:1294']]],
 avenasterol:['мг',[['prop:usda:1296'],['prop:cofid:D5AVEN']]],
 phst_other:['мг',[['prop:usda:1298']]],
 fat1d:['г',[['prop:usda:1330']]],
 fa22_2:['г',[['prop:usda:1334'],['prop:cofid:FOD22:2']]],
 fa11_0:['г',[['prop:usda:1335']]],
 daidzein:['мг',[['prop:usda:1340']]],
 genistein:['мг',[['prop:usda:1341']]],
 fa20_4n3:['г',[['prop:usda:1407']]],
 fa18_1c11:['г',[['prop:usda:1413']]],
 fa20_3n9:['г',[['prop:usda:1414']]],
 fa5_0:['г',[['prop:usda:2003']]],
 fa7_0:['г',[['prop:usda:2004']]],
 fa9_0:['г',[['prop:usda:2005']]],
 fa21_0:['г',[['prop:usda:2006']]],
 fa23_0:['г',[['prop:usda:2007']]],
 fa12_1:['г',[['prop:usda:2008'],['prop:cofid:FOD12:1']]],
 fa14_1c:['г',[['prop:usda:2009'],['prop:cofid:FOD14:1c']]],
 fa17_1c:['г',[['prop:usda:2010'],['prop:cofid:FOD17:1c']]],
 fa20_1c:['г',[['prop:usda:2012'],['prop:cofid:FOD20:1c']]],
 fa20_1t:['г',[['prop:usda:2013']]],
 fa22_1n9:['г',[['prop:usda:2014'],['prop:cofid:FOD22:1n9']]],
 fa22_1n11:['г',[['prop:usda:2015'],['prop:cofid:FOD22:1n11']]],
 fa18_2c:['г',[['prop:usda:2016']]],
 fa18_2t2017:['г',[['prop:usda:2017']]],
 fa18_3c:['г',[['prop:usda:2018']]],
 fa18_3t:['г',[['prop:usda:2019']]],
 fa20_3c:['г',[['prop:usda:2020']]],
 fa22_3:['г',[['prop:usda:2021']]],
 fa20_4c:['г',[['prop:usda:2022']]],
 fa20_5c:['г',[['prop:usda:2023']]],
 fa22_5c:['г',[['prop:usda:2024']]],
 fa22_6c:['г',[['prop:usda:2025']]],
 fa20_2c:['г',[['prop:usda:2026']]],
 bcar_trans:['мкг',[['prop:usda:2028']]],
 lyc_trans:['мкг',[['prop:usda:2029']]],
 acry:['мкг',[['prop:usda:2032']]],
 fib_aoac2011:['г',[['prop:usda:2033']]],
 fib_hmw:['г',[['prop:usda:2038']]],
 daidzin:['мг',[['prop:usda:2049']]],
 genistin:['мг',[['prop:usda:2050']]],
 glycitin:['мг',[['prop:usda:2051']]],
 stigmastenol:['мг',[['prop:usda:2052'],['prop:cofid:D7STIG']]],
 stigmastadiene:['мг',[['prop:usda:2053']]],
 ergothioneine:['мг',[['prop:usda:2057']]],
 betaglucan:['г',[['prop:usda:2058']]],
 vD4:['мкг',[['prop:usda:2059']]],
 ergosta7enol:['мг',[['prop:usda:2060']]],
 ergosta722dienol:['мг',[['prop:usda:2061']]],
 ergosta57dienol:['мг',[['prop:usda:2062']]],
 verbascose:['г',[['prop:usda:2063']]],
 fib_lmw:['г',[['prop:usda:2065']]],
 vA_unqualified:['мг',[['prop:usda:2066']]],
 vE_unqualified:['мг',[['prop:usda:2068']]],
 glutathione:['мг',[['prop:usda:2069']]],
 /* CoFID · значения из книги, единицы переводит aliasField */
 cofid_star:['г',[['prop:cofid:STAR']]],
 cofid_oligo:['г',[['prop:cofid:OLIGO']]],
 cofid_totsug:['г',[['prop:cofid:TOTSUG']]],
 glc:['г',[['prop:cofid:GLUC']]],
 gal:['г',[['prop:cofid:GALACT']]],
 fru:['г',[['prop:cofid:FRUCT']]],
 cofid_sucr:['г',[['prop:cofid:SUCR']]],
 cofid_malt:['г',[['prop:cofid:MALT']]],
 cofid_lact:['г',[['prop:cofid:LACT']]],
 cofid_engfib:['г',[['prop:cofid:ENGFIB']]],
 cofid_monofodc:['г',[['prop:cofid:MONOFODc']]],
 cofid_polyfodc:['г',[['prop:cofid:POLYFODc']]],
 cofid_satfodx6:['г',[['prop:cofid:SATFODx6']]],
 cofid_totbrfod:['г',[['prop:cofid:TOTBRFOD']]],
 cofid_ret:['мкг',[['prop:cofid:RET']]],
 cofid_vitd:['мкг',[['prop:cofid:VITD']]],
 cofid_13cisret:['мкг',[['prop:cofid:13CISRET']]],
 cofid_dehyret:['мкг',[['prop:cofid:DEHYRET']]],
 cofid_retald:['мкг',[['prop:cofid:RETALD']]],
 bcar:['мг',[['prop:cofid:BCAR']]],
 cofid_crypt:['мкг',[['prop:cofid:CRYPT']]],
 cofid_fod11_0xb:['г',[['prop:cofid:FOD11:0xb']]],
 
 
 
 
 
 
 
 cofid_fod19_0:['г',[['prop:cofid:FOD19:0']]],
 
 
 
 cofid_fod25_0xb:['г',[['prop:cofid:FOD25:0xb']]],
 cofid_fod10_1:['г',[['prop:cofid:FOD10:1']]],
 
 
 
 cofid_fod18_1n9:['г',[['prop:cofid:FOD18:1n9']]],
 cofid_fod18_1n7:['г',[['prop:cofid:FOD18:1n7']]],
 
 cofid_fod16_2:['г',[['prop:cofid:FOD16:2']]],
 
 cofid_fod16_3:['г',[['prop:cofid:FOD16:3']]],
 cofid_fod16_4:['г',[['prop:cofid:FOD16:4']]],
 
 cofid_fod16_poly:['г',[['prop:cofid:FOD16 poly']]],
 
 cofid_fod18_poly:['г',[['prop:cofid:FOD18 poly']]],
 
 
 cofid_fod20_poly:['г',[['prop:cofid:FOD20 poly']]],
 
 
 cofid_fod22_3cn6:['г',[['prop:cofid:FOD22:3cn6']]],
 
 
 
 cofid_fod22_poly:['г',[['prop:cofid:FOD22 poly']]],
 cofid_d7aven:['мг',[['prop:cofid:D7AVEN']]],
 /* AFCD Release 3. Отдельные строки журнала. */
 afcd_v:['г',[['prop:afcd:V']]],
 afcd_x:['г',[['prop:afcd:X']]],
 afcd_y:['г',[['prop:afcd:Y']]],
 afcd_z:['г',[['prop:afcd:Z']]],
 afcd_aa:['г',[['prop:afcd:AA']]],
 afcd_ab:['г',[['prop:afcd:AB']]],
 afcd_ac:['г',[['prop:afcd:AC']]],
 afcd_ad:['г',[['prop:afcd:AD']]],
 afcd_ae:['г',[['prop:afcd:AE']]],
 afcd_af:['г',[['prop:afcd:AF']]],
 afcd_ag:['г',[['prop:afcd:AG']]],
 afcd_ah:['г',[['prop:afcd:AH']]],
 afcd_ak:['г',[['prop:afcd:AK']]],
 afcd_am:['г',[['prop:afcd:AM']]],
 afcd_ao:['г',[['prop:afcd:AO']]],
 afcd_aq:['г',[['prop:afcd:AQ']]],
 afcd_ar:['г',[['prop:afcd:AR']]],
 afcd_au:['г',[['prop:afcd:AU']]],
 afcd_aw:['г',[['prop:afcd:AW']]],
 afcd_ax:['г',[['prop:afcd:AX']]],
 afcd_ay:['г',[['prop:afcd:AY']]],
 afcd_az:['мкг',[['prop:afcd:AZ']]],
 afcd_ba:['мкг',[['prop:afcd:BA']]],
 afcd_bb:['мкг',[['prop:afcd:BB']]],
 afcd_bc:['мкг',[['prop:afcd:BC']]],
 afcd_bl:['мкг',[['prop:afcd:BL']]],
 afcd_bo:['мкг',[['prop:afcd:BO']]],
 afcd_bw:['мкг',[['prop:afcd:BW']]],
 afcd_cb:['мкг',[['prop:afcd:CB']]],
 afcd_cc:['мкг',[['prop:afcd:CC']]],
 afcd_cg:['мкг',[['prop:afcd:CG']]],
 afcd_cy:['мкг',[['prop:afcd:CY']]],
 afcd_cz:['мкг',[['prop:afcd:CZ']]],
 afcd_di:['мг',[['prop:afcd:DI']]],
 afcd_gs:['мг',[['prop:afcd:GS']]],
 afcd_gv:['г',[['prop:afcd:GV']]],
 afcd_gx:['г',[['prop:afcd:GX']]],
 afcd_gy:['мг',[['prop:afcd:GY']]],
 afcd_hc:['г',[['prop:afcd:HC']]],
 afcd_he:['г',[['prop:afcd:HE']]],
 afcd_hf:['мг',[['prop:afcd:HF']]],
 afcd_hg:['мг',[['prop:afcd:HG']]],
 afcd_hp:['г',[['prop:afcd:HP']]],
 afcd_hr:['мг',[['prop:afcd:HR']]],
 afcd_ht:['мг',[['prop:afcd:HT']]],
 afcd_hu:['г',[['prop:afcd:HU']]],
 afcd_hx:['мг',[['prop:afcd:HX']]],
 afcd_hy:['мг',[['prop:afcd:HY']]],
 afcd_ix:['мг',[['prop:afcd:IX']]]
},ALIAS_OF={},DATASET_ALIAS_OF={};
/* Совпадающие определения AFCD дополняют существующие строки до построения обратного индекса. */
Object.entries({
 adds:'prop:afcd:U',
 raffinose:'prop:afcd:AI',
 stachyose:'prop:afcd:AJ',
 sta_resistant:'prop:afcd:AL',
 citric:'prop:afcd:AP',
 malic:'prop:afcd:AS',
 oxalic:'prop:afcd:AT',
 quinic:'prop:afcd:AV',
 cobalt:'prop:afcd:BG',
 nickel:'prop:afcd:BQ',
 se:'prop:afcd:BT',
 sulfur:'prop:afcd:BV',
 ret:'prop:afcd:BY',
 acar:'prop:afcd:BZ',
 ciqual_51104:'prop:afcd:CD',
 lutein:'prop:afcd:CE',
 lyc:'prop:afcd:CF',
 b3ne:'prop:afcd:CL',
 ffood:'prop:afcd:CQ',
 fola:'prop:afcd:CR',
 ciqual_56700:'prop:afcd:CS',
 fdfe:'prop:afcd:CT',
 vD3:'prop:afcd:CV',
 vD2:'prop:afcd:CW',
 vD25OH:'prop:afcd:CX',
 atoc:'prop:afcd:DA',
 at3:'prop:afcd:DB',
 btoc:'prop:afcd:DC',
 bt3:'prop:afcd:DD',
 dtoc:'prop:afcd:DE',
 dt3:'prop:afcd:DF',
 gtoc:'prop:afcd:DG',
 gt3:'prop:afcd:DH',
 fa4_0:'prop:afcd:FR',
 fa6_0:'prop:afcd:FS',
 fa8_0:'prop:afcd:FT',
 fa10_0:'prop:afcd:FU',
 fa11_0:'prop:afcd:FV',
 fa12_0:'prop:afcd:FW',
 fa13_0:'prop:afcd:FX',
 fa14_0:'prop:afcd:FY',
 fa15_0:'prop:afcd:FZ',
 fa16_0:'prop:afcd:GA',
 fa17_0:'prop:afcd:GB',
 fa18_0:'prop:afcd:GC',
 cofid_fod19_0:'prop:afcd:GD',
 fa20_0:'prop:afcd:GE',
 fa21_0:'prop:afcd:GF',
 fa22_0:'prop:afcd:GG',
 fa23_0:'prop:afcd:GH',
 fa24_0:'prop:afcd:GI',
 fa12_1:'prop:afcd:GK',
 fa14_1:'prop:afcd:GL',
 fa15_1:'prop:afcd:GM',
 fa16_1:'prop:afcd:GN',
 fa17_1:'prop:afcd:GO',
 fa18_1:'prop:afcd:GP',
 cofid_fod18_1n7:'prop:afcd:GQ',
 fa20_1:'prop:afcd:GR',
 fa22_1:'prop:afcd:GT',
 fa22_1n11:'prop:afcd:GU',
 cofid_fod16_3:'prop:afcd:GZ',
 fa18_3n6:'prop:afcd:HD',
 fa20_2n6:'prop:afcd:HH',
 fa20_3:'prop:afcd:HI',
 fa20_3n3:'prop:afcd:HJ',
 fa20_3n6:'prop:afcd:HK',
 fa20_4:'prop:afcd:HL',
 fa20_4n3:'prop:afcd:HM',
 fa20_4n6:'prop:afcd:HN',
 fa22_2:'prop:afcd:HS',
 trans:'prop:afcd:HZ',
 caf:'prop:afcd:IA'
}).forEach(function(pair){ALIAS[pair[0]][1].push([pair[1]])});
/* Для Foundation у цистина своя строка. Прежние карточки USDA и MEXT продолжают читать свою строку. */
Object.keys(ALIAS).forEach(function(k){
 ALIAS[k][1].forEach(function(x){
  if(x[2])DATASET_ALIAS_OF[x[2]+':'+x[0]]=k;
  else ALIAS_OF[x[0]]=k;
 });
});
function aliasOf(customKey,food){return food&&DATASET_ALIAS_OF[food.catalogDataset+':'+customKey]||ALIAS_OF[customKey]||null}
/* Те же показатели в других единицах и служебные суммы каталогов (кДж, зола, углеводы «по разности», МЕ): в журнал не выносятся, остаются в карточке продукта */
var TECH={};
["prop:afcd:E","prop:afcd:F","prop:afcd:I","prop:afcd:K","prop:afcd:CK","prop:afcd:DJ","prop:afcd:DK","prop:afcd:DL","prop:afcd:DM","prop:afcd:DN","prop:afcd:DO","prop:afcd:DP","prop:afcd:DQ","prop:afcd:DR","prop:afcd:DS","prop:afcd:DT","prop:afcd:DU","prop:afcd:DV","prop:afcd:DW","prop:afcd:DX","prop:afcd:DY","prop:afcd:DZ","prop:afcd:EA","prop:afcd:EB","prop:afcd:EC","prop:afcd:ED","prop:afcd:EE","prop:afcd:EF","prop:afcd:EG","prop:afcd:EH","prop:afcd:EI","prop:afcd:EJ","prop:afcd:EK","prop:afcd:EL","prop:afcd:EM","prop:afcd:EN","prop:afcd:EO","prop:afcd:EP","prop:afcd:EQ","prop:afcd:ER","prop:afcd:ES","prop:afcd:ET","prop:afcd:EU","prop:afcd:EV","prop:afcd:EW","prop:afcd:EX","prop:afcd:EY","prop:afcd:EZ","prop:afcd:FA","prop:afcd:FB","prop:afcd:FC","prop:afcd:FD","prop:afcd:FE","prop:afcd:FF","prop:afcd:FG","prop:afcd:FH","prop:afcd:FI","prop:afcd:FJ","prop:afcd:FK","prop:afcd:FL","prop:afcd:FM","prop:afcd:FN","prop:afcd:FO","prop:afcd:FP","prop:afcd:FQ","prop:afcd:IC","prop:afcd:ID","prop:afcd:IE","prop:afcd:IF","prop:afcd:IG","prop:afcd:IH","prop:afcd:II","prop:afcd:IJ","prop:afcd:IK","prop:afcd:IL","prop:afcd:IM","prop:afcd:IN","prop:afcd:IO","prop:afcd:IP","prop:afcd:IQ","prop:afcd:IR","prop:afcd:IS","prop:afcd:IT"].forEach(function(k){TECH[k]=true});
["prop:cofid:FOD12:0xb","prop:cofid:FOD13:0xb","prop:cofid:FOD14:0xb","prop:cofid:FOD15:0xb","prop:cofid:FOD16:0xb","prop:cofid:FOD17:0xb","prop:cofid:FOD18:0xb","prop:cofid:FOD20:0xb","prop:cofid:FOD22:0xb","prop:cofid:FOD24:0xb","prop:cofid:FOD12:1c","prop:cofid:FOD15:1c","prop:cofid:FOD18:4cn3","prop:cofid:FOD20:2","prop:cofid:FOD21:5cn3","prop:cofid:FOD22:2cn6","prop:cofid:FOD22:4cn6","prop:cofid:FOD24:1","prop:cofid:FOD20:5","prop:cofid:FOD22:5","prop:cofid:FOD22:6","prop:cofid:FOD10:1c","prop:cofid:FOD16:2c","prop:cofid:FOD16:4c","prop:cofid:KJ","prop:cofid:TOTNIT","prop:cofid:TRYP60","prop:cofid:Other CHOL and PHYTO","prop:ciqual:327","prop:ciqual:332","prop:ciqual:333","prop:ciqual:10000","prop:ciqual:25000","prop:usda:1005","prop:usda:1007","prop:usda:1062","prop:usda:1104","prop:usda:1110","prop:usda:1242","prop:usda:1246","prop:usda:1002","prop:usda:2047","prop:usda:2048","prop:mext:protein_aa","prop:mext:fat_tag","prop:mext:carb_monosaccharide_equiv","prop:mext:carb_difference_available","prop:mext:carb_total_by_difference","prop:mext:ash","prop:kfct:A10600","prop:kfct:A10600_fiber","prop:kfct:A10500","prop:kfct:E10200","prop:preserve:ash_g","prop:dessert:energy_kj","prop:dessert:carbohydrate"].forEach(function(k){TECH[k]=1});
function technical(customKey){return !!TECH[customKey]}
function aliasField(c,key,food){
 var a=ALIAS[key];if(!a)return null;
 for(var i=0;i<a[1].length;i++){
   var src=a[1][i];if(aliasOf(src[0],food)!==key)continue;
   var f=c.fields.find(function(x){return x.kind==='custom'&&x.key===src[0]});if(!f||f.status==='missing')continue;
   var factor=unitFactor(f.unit,a[0]);if(factor==null)factor=src[1]==null?null:src[1];if(factor==null)continue;
   var out=clone(f);out.aliasOf=f.key;out.unit=a[0];out.canonicalUnit=a[0];if(out.status==='value')out.value=Number((out.value*factor).toPrecision(12));return out;
 }
 return null;
}
function fieldFor(food,key){
 var c=food&&food.composition;if(!c||c.version!==1)return null;
 var own=c.fields.find(function(f){return f.kind==='standard'&&f.key===key})||c.fields.find(function(f){return f.kind==='custom'&&f.mapsTo===key})||null;
 if(own&&own.status!=='missing')return own;
 return aliasField(c,key,food)||own;
}
function value(food,key,readBls){
 if(!food)return null;
 if(food.composition){var f=fieldFor(food,key);if(!f)return null;var v=canonical(f);return v==null?null:v*(100/food.composition.basisGrams)}
 if(food.counterValues&&Object.prototype.hasOwnProperty.call(food.counterValues,key))return finite(food.counterValues[key]);
 if(MACRO[key])return finite(food[MACRO[key]]);
 return food.b&&readBls?finite(readBls(food.b,key)):null;
}
/* Сумма по ингредиентам блюда — правило Астамура 05.12.2026 (AGENTS.md, «Состав продуктов и своих блюд Meal»).
   values — показатель у каждого ингредиента (null — в базе пусто), weights — с каким весом он входит в сумму.
   Пусто у всех — value null: «нет данных». Есть хотя бы у одного — сумма известных; partial — у кого-то пусто, это не полный итог
   (пометка — в данных и во внутренней библиотеке, на экране её нет — решение Астамура 05.12.2026). Пустое — не ноль: в сумму не входит, номера таких ингредиентов — в missing. */
function sumKnown(values,weights){
 var sum=0,known=0,missing=[];
 values.forEach(function(v,i){if(finite(v)==null)missing.push(i);else{sum+=v*weights[i];known++}});
 var zero=known>0&&missing.length>0&&sum===0;   // известна только нулевая часть (вода, соль) — сумма 0 не показывается: «нет данных» (Астамур 05.12.2026)
 return {value:known&&!zero?sum:null,known:known,missing:missing,partial:known>0&&missing.length>0&&!zero};
}
/* Число показателя — неполная сумма блюда. Отметку partial ставит расчёт блюда; её хранят копия продукта и снимок записи дневника. */
function partial(food,key){var f=fieldFor(food,key);if(f)return !!(f.partial&&f.status==='value');return !!(food&&Array.isArray(food.pt)&&food.pt.indexOf(key)>=0)}   // строка каталога по рецепту (домашние блюда): ключи неполных сумм — в pt
function fromFood(food,fields,readBls,options){
 options=options||{};var at=options.at||new Date().toISOString(),out=clone(food||{}),copy=!!options.copy;
 if(out.composition&&out.composition.version!==1)throw Error('Этот продукт сохранён в более новой версии Happy Meal. Обнови приложение.');
 if(!out.composition){
   out.composition={version:1,basisGrams:100,fields:(fields||MAC_FIELDS.map(function(x){return {key:x[0],title:x[1],unit:x[2],group:'main'}})).map(function(f){
     var v=value(food,f.key,readBls);
     return {key:f.key,kind:'standard',name:f.title,unit:f.unit,canonicalUnit:f.unit,category:f.group,value:v,status:v==null?'missing':'value',origin:copy?'copied':'user',source:options.sourceInfo?String(options.sourceInfo.source||'')+(food.b?' · '+food.b:''):food?(food.src==='BLS'?'BLS 4.0 · Max Rubner-Institut (2025)'+(food.b?' · '+food.b:''):food.src||''):'',notes:''};
   })};
 }
 if(copy){
   out.copiedFrom={id:food.id,name:food.n,source:food.src||'',code:food.catalogCode||food.b||'',at:at,sourceInfo:clone(options.sourceInfo)||null};
   out.id=uid('u:');out.n=(food.n||'Продукт')+' — моя копия';out.revision=0;out.history=[];out.createdAt=at;
   out.composition.fields.forEach(function(f){f.copiedFrom={productId:food.id,productName:food.n,field:clone(f)};f.origin='copied'});
 }else if(!out.id){out.id=uid('u:');out.n=options.name||'';out.revision=0;out.history=[];out.createdAt=at}
 delete out.b;delete out.tmp;delete out.fromBls;delete out.kav;delete out.req;delete out.catalogSource;delete out.catalogCode;delete out.catalogFamily;delete out.catalogVariant;delete out.names;delete out.sourceInfo;delete out.sourceNotes;delete out.ediblePortion;delete out.recipe;
 out.src='Мои';out.por=out.por||{};out.variety=out.variety||'';out.region=out.region||'';out.state=out.state||'';out.description=out.description||'';out.notes=out.notes||'';
 return project(out);
}
function project(food){Object.keys(MACRO).forEach(function(k){food[MACRO[k]]=value(food,k)});food.w=norm([food.n,food.variety,food.region,food.state].join(' ')).split(/[^a-zа-я0-9%]+/).filter(Boolean);return food}
function rebase(food,grams){
 if(!(grams>0)||!Number.isFinite(grams))throw Error('Масса основы должна быть больше нуля');
 var out=clone(food),c=out.composition,ratio=grams/c.basisGrams;
 c.fields.forEach(function(f){if(f.status==='value')f.value=Number((f.value*ratio).toPrecision(12))});c.basisGrams=grams;return project(out);
}
function validate(food){
 if(!food.id||!String(food.n||'').trim())throw Error('Укажи название продукта');
 if(food.n.length>200)throw Error('Название: не более 200 символов');
 Object.entries(food.por||{}).forEach(function(x){if(!x[0].trim()||x[0].length>80||x[0]==='г'||!(x[1]>0)||!Number.isFinite(x[1]))throw Error('Проверь название и массу порции');});
 var c=food.composition;if(!c||c.version!==1||!(c.basisGrams>0)||!Number.isFinite(c.basisGrams))throw Error('Проверь массу основы');
 var keys=new Set(),targets=new Set();
 c.fields.forEach(function(f){
   if(!f.key||keys.has(f.key))throw Error('Одно свойство добавлено дважды');keys.add(f.key);
   if(f.kind!=='standard'&&f.kind!=='custom')throw Error('Это свойство не поддерживается. Убери его строку.');
   if(f.kind==='custom'&&!f.key.startsWith('prop:'))throw Error('У своего свойства должен быть собственный идентификатор');
   if(!String(f.name||'').trim()||!String(f.unit||'').trim()||!String(f.category||'').trim())throw Error('Укажи название, единицу и категорию свойства');
   if(!ORIGINS.includes(f.origin)||!STATES.includes(f.status))throw Error('Проверь происхождение и состояние показателя');
   if(f.status==='value'&&(finite(f.value)==null||f.value<0))throw Error('Проверь значение «'+f.name+'»');
   if(f.status!=='value'&&f.value!==null)throw Error('Без результата числовое значение должно быть пустым');
   var target=f.kind==='standard'?f.key:f.mapsTo;
   if(target){if(targets.has(target))throw Error('«'+f.name+'»: стандартный нутриент уже есть. Сначала убери его строку.');targets.add(target);if(unitFactor(f.unit,f.canonicalUnit||f.unit)==null)throw Error('Несовместимые единицы у «'+f.name+'»')}
   if(f.measuredAt){var date=new Date(f.measuredAt+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(f.measuredAt)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==f.measuredAt)throw Error('Проверь дату измерения')}
 });return true;
}
function changes(before,after){
 var out=[];['n','variety','region','state','description','notes','drink','por'].forEach(function(k){if(JSON.stringify(before&&before[k])!==JSON.stringify(after[k]))out.push({path:k,before:clone(before&&before[k])??null,after:clone(after[k])??null})});
 var a=before&&before.composition,b=after.composition;
 if(!a||a.basisGrams!==b.basisGrams)out.push({path:'basisGrams',before:a?a.basisGrams:null,after:b.basisGrams});
 var old={},fresh={};(a?a.fields:[]).forEach(function(f){old[f.key]=f});b.fields.forEach(function(f){fresh[f.key]=f});
 Array.from(new Set(Object.keys(old).concat(Object.keys(fresh)))).forEach(function(k){if(JSON.stringify(old[k])!==JSON.stringify(fresh[k]))out.push({path:'field:'+k,before:clone(old[k])||null,after:clone(fresh[k])||null})});return out;
}
function upsert(db,draft,options){
 options=options||{};validate(draft);var next=clone(db),list=next.foods||(next.foods=[]),i=list.findIndex(function(f){return f.id===draft.id}),prev=i<0?null:list[i];
 if(prev&&(prev.revision||0)!==(options.expectedRevision??draft.revision??0))throw Error('Продукт изменён в другом окне. Открой его заново.');
 if(list.some(function(f){return f.id!==draft.id&&norm(f.n)===norm(draft.n)}))throw Error('Продукт с таким названием уже есть в «Моих продуктах»');
 var out=project(clone(draft)),diff=changes(prev,out),at=options.at||new Date().toISOString();
 if(prev&&!diff.length)return {db:next,food:prev,changed:false};
 out.n=out.n.trim();out.revision=(prev&&prev.revision||0)+1;out.createdAt=prev&&prev.createdAt||out.createdAt||at;out.updatedAt=at;
 out.history=clone(prev&&prev.history||[]);out.history.push({id:uid('rev:'),revision:out.revision,at:at,operation:prev?'update':out.copiedFrom?'copy':'create',changes:diff});
 if(i<0)list.push(out);else list[i]=out;
 var defs=next.propertyDefs||(next.propertyDefs=[]);
 out.composition.fields.filter(function(f){return f.kind==='custom'}).forEach(function(f){if(!defs.some(function(d){return d.key===f.key}))defs.push({key:f.key,kind:'custom',name:f.name,unit:f.unit,category:f.category})});
 next.productsVersion=1;return {db:next,food:out,changed:true};
}
function coefficient(food,keys,factor){
 if(!(factor>=0)||!Number.isFinite(factor))throw Error('Коэффициент должен быть неотрицательным числом');
 if(!keys.length)throw Error('Отметь показатели для пересчёта');
 var out=clone(food),count=0;
 out.composition.fields.forEach(function(f){if(keys.includes(f.key)&&f.status==='value'){var before=f.value;f.value=Number((before*factor).toPrecision(12));f.origin='calculated';f.calculation={operation:'coefficient',factor:factor,before:before};count++}});
 if(!count)throw Error('У выбранных показателей нет числовых значений');validate(out);return project(out);
}
function snapshot(food){var out=clone(food);delete out.history;delete out.w;return out}
function forItem(item,foods,db){var f=item.counterFood||item.productSnapshot||(db&&db.productSnapshots&&db.productSnapshots[item.productRevision])||foods[item.fid]||null;return root.MealCatalog&&root.MealCatalog.normalizeReference?root.MealCatalog.normalizeReference(f):f}
function snapshotItems(db,foods){
 var changed=false;
 Object.keys(db.days||{}).forEach(function(d){((db.days[d]||{}).items||[]).forEach(function(x){
   var f=x.counterFood||x.productSnapshot||foods[x.fid];if(!f||!f.composition||x.productRevision)return;
   var key=f.id+'@'+(f.revision||0),snapshots=db.productSnapshots||(db.productSnapshots={});
   if(!snapshots[key])snapshots[key]=snapshot(f);x.productRevision=key;delete x.productSnapshot;changed=true;
 })});return changed;
}
function migrate(db){
 if(db.productsVersion>1)return {db:clone(db),changed:false,readOnly:true};
 var out=clone(db),changed=false;
 // Meal 29: продукт-добавка счётчика (supplement-counters.js) хранит состав этикетки в counterValues — не переводить
 (out.foods||[]).forEach(function(f,i){if(!f.composition&&!f.b&&!f.supplement){out.foods[i]=fromFood(f);out.foods[i].revision=f.revision||0;changed=true}});
 if(out.productsVersion!==1){out.productsVersion=1;changed=true}if(!Array.isArray(out.propertyDefs)){out.propertyDefs=[];changed=true}
 return {db:out,changed:changed};
}
function exchange(db,foods,fields,readBls){
 var days={},products={};
 Object.keys(db.days||{}).forEach(function(date){
   var items=(db.days[date]||{}).items||[];if(!items.length)return;
   var standard={},custom={};
   fields.forEach(function(def){standard[def.key]={value:null,unit:def.unit,known:0,missing:0,notDetected:0}});
   items.forEach(function(item){var food=forItem(item,foods,db),mass=finite(item.g);if(food&&food.composition)products[food.id+'@'+(food.revision||0)]={id:food.id,name:food.n,revision:food.revision||0};
     fields.forEach(function(def){var a=standard[def.key],v=value(food,def.key,readBls),f=fieldFor(food,def.key);if(v!=null&&mass!=null){a.value=(a.value||0)+v*mass/100;a.known++}else if(f&&f.status==='not_detected')a.notDetected++;else a.missing++});
     if(food&&food.composition)food.composition.fields.filter(function(f){return f.kind==='custom'}).forEach(function(f){
       // Same property may use different display units; exchange uses its definition unit.
       var key=f.key+'|'+f.unit,a=custom[key]||(custom[key]={id:f.key,name:f.name,unit:f.unit,category:f.category,mapsTo:f.mapsTo||null,aliasOf:aliasOf(f.key,food),value:null,known:0,missing:items.length,notDetected:0});
       if(f.status==='value'&&mass!=null){a.value=(a.value||0)+f.value*mass/food.composition.basisGrams;a.known++;a.missing--}else if(f.status==='not_detected'){a.notDetected++;a.missing--}
     });
   });days[date]={standard:standard,custom:Object.values(custom)};
 });return {schema:'happy.meal.nutrition.v1',products:Object.values(products),days:days};
}
root.MealProducts={version:1,macro:MACRO,origins:ORIGINS,clone:clone,uid:uid,norm:norm,number:number,unitFactor:unitFactor,canonical:canonical,fieldFor:fieldFor,aliases:ALIAS,aliasOf:aliasOf,technical:technical,value:value,sumKnown:sumKnown,partial:partial,fromFood:fromFood,project:project,rebase:rebase,validate:validate,changes:changes,upsert:upsert,coefficient:coefficient,snapshot:snapshot,forItem:forItem,snapshotItems:snapshotItems,migrate:migrate,exchange:exchange};
})(globalThis);
