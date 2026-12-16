/* Каталог «Дичь» → Amurio Meal: адаптер game.js на файле каталога (11.12.2026; 1.1.0 — копчёная дичь, 16.12.2026).
   Файл: первый аргумент или data/game-1.1.0.json из ветки библиотек (HAPPY_LIBRARIES_REF, по умолчанию origin/meal-libraries).
   Проверяет: 141 позиция; позиции BLS, USDA и MEXT — отметки без второго продукта и без изменения состава; свои карточки
   HM-GAME; неизвестное — не ноль; зола и селен — своими строками; неполные поля расчётов помечены partial; пометки
   про трихинеллёз и печень на экран не выходят; каталог платный: без покупки выключен; список магазина совпадает с каталогом. */
import {readFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const here=new URL('./',import.meta.url),app=new URL('../',here),repo=new URL('../',app);
const REF=process.env.HAPPY_LIBRARIES_REF||'origin/meal-libraries';
const data=JSON.parse(process.argv[2]?await readFile(process.argv[2],'utf8'):execFileSync('git',['show',REF+':data/game-1.1.0.json'],{cwd:repo,maxBuffer:16*1024*1024}).toString('utf8'));
const win={};win.window=win;win.globalThis=win;for(const k of ['Intl','JSON','Number','Math','Object','Array','String','Set','Map','Promise','Error','RegExp','Date','console'])win[k]=globalThis[k];
const ctx=vm.createContext(win);
for(const f of ['shared/meal-products-model.js','report.js','sources.js','game.js','catalog-preview.js'])vm.runInContext(await readFile(new URL(f,app),'utf8'),ctx,{filename:f});
const {MealProducts:P,MealSources,MealGame:M}=win,plain=x=>JSON.parse(JSON.stringify(x));
const val=(f,k)=>{const x=f.composition.fields.find(y=>y.key===k);return x&&x.status==='value'?x.value:null};

// 1. Разбор
assert.equal(data.version,'1.1.0');assert.equal(data.cards.length,141);
assert.equal(M.ingest(structuredClone(data)),40,'40 своих карточек: Швеция, Норвегия, две статьи, CoFID, три расчёта по рецепту и 10 расчётов копчёной дичи');
assert.deepEqual(plain(M.counts()),{own:40,members:100,later:1,total:141});
const foods=M.foods(),ids=M.memberIds();
assert.equal(ids.filter(i=>i.startsWith('bls:')).length,70);assert.equal(ids.filter(i=>i.startsWith('usda:')).length,26);assert.equal(ids.filter(i=>i.startsWith('mext:')).length,4);
assert.deepEqual(plain(ids.filter(i=>i.startsWith('ciqual:'))),['ciqual:8245']);
for(const f of foods.concat(M.spare())){P.validate(f);assert.equal(f.catalogSource,'HM-GAME');assert.match(f.id,/^hmgame:\d{3}$/);assert.equal(MealSources.sourceOf(f),'GAME')}
assert.equal(new Set(foods.map(f=>f.n)).size,40);

// 2. Вальдшнеп: только то, что есть в статье
const w=foods.find(f=>f.n==='Вальдшнеп, грудка, сырая');assert.ok(w);
assert.equal(val(w,'prot'),22.19);assert.equal(val(w,'fat'),1.85);assert.equal(val(w,'kcal'),105.4);assert.equal(val(w,'carb'),null,'углеводов в статье нет: не ноль');
assert.equal(w.c,null);assert.equal(val(w,'prop:game:ash'),2.07);assert.equal(val(w,'vC'),null);
assert.ok(w.w.includes('вальдшнеп')&&w.w.includes('woodcock')&&w.w.includes('дичь'));
// 3. Белая куропатка: селен своей строкой
const r=foods.find(f=>f.n==='Белая куропатка, сырая');assert.equal(val(r,'prop:game:se'),20);assert.equal(val(r,'prot'),23.5);
// 4. Расчёт: неполные поля помечены только в данных
const ch=foods.find(f=>f.n==='Чахохбили из фазана'),iod=ch.composition.fields.find(x=>x.key==='i');
assert.equal(iod.partial,true);assert.equal(iod.origin,'calculated');assert.ok(!ch.composition.fields.find(x=>x.key==='prot').partial);
// 4б. Копчёная дичь (1.1.0): расчёт; витамины холодного — без потерь, кроме E (пусто, не ноль); горячего — с сохранностью; зола с солью; слова поиска
const sm=foods.find(f=>f.n==='Кабанина сырокопчёная');assert.ok(sm);
assert.equal(val(sm,'prot'),22.6);assert.equal(val(sm,'salt'),3.8);assert.equal(val(sm,'b1'),0.858);assert.equal(val(sm,'vE'),null,'витамин E холодного копчения: нет данных');assert.equal(val(sm,'prop:game:ash'),4.96);
const hs=foods.find(f=>f.n==='Кабанина горячего копчения');assert.equal(val(hs,'b1'),0.477);assert.equal(val(hs,'vE'),0.716);
assert.equal(sm.composition.fields.find(x=>x.key==='prot').origin,'calculated');
for(const w of ['кабан','копченый','кабанчик','кабанина'])assert.ok(sm.w.includes(w),'слово поиска '+w);
assert.equal(foods.filter(f=>/^копчение/.test(f.sourceInfo.method||'')).length,10);
assert.ok(!/трихинел/i.test(M.infoHTML(sm)),'пометка про трихинеллёз не на экране');
// 5. Экран: пометки про трихинеллёз и печень не выводятся; происхождение — выводится
const html=foods.concat(M.spare()).map(f=>M.infoHTML(f)+M.footer(f)).join('')+ids.map(id=>M.membershipHTML({id,n:'x'})).join('')+M.settingsHTML();
assert.ok(!/трихинел|витамина? А|печен[ьи] —/i.test(html),'пометок про трихинеллёз и витамин A на экране нет');
assert.ok(!/неполн/i.test(html),'пометки о неполных данных на экране нет');
assert.match(M.membershipHTML({id:'bls:V112100',n:'Конина, сырая'}),/Домашнее животное, не дичь\./);
assert.ok(foods.find(f=>f.n==='Печень северного оленя, сырая').sourceInfo.flag,'пометка остаётся в данных');
// 6. Отметка не создаёт второго продукта и не меняет состав
const bls={id:'bls:V212100',n:'Оленина, сырая',w:['оленина','сырая'],k:112},usda={id:'usda:174344',n:'Дичь, лось, сырая',names:{ru:'Дичь, лось, сырая'},catalogSource:'USDA',w:['дичь','лось','сырая'],k:102};
const dict={[bls.id]:bls,[usda.id]:usda},list=[bls,usda];
win.DB={purchases:{GAME:true}};win.HappyCollections={isPurchased:id=>win.DB.purchases[id]===true};
M.append(win.DB,dict,list);
assert.equal(list.length,2+40+1,'40 своих карточек и паштет Ciqual своей карточкой, пока Ciqual не подключён');
assert.equal(dict['usda:174344'].k,102);assert.ok(dict['usda:174344'].w.includes('лосятина'));assert.equal(dict['usda:174344'].n,'Дичь, лось, сырая');
assert.match(M.membershipHTML(dict['usda:174344']),/Входит в «Дичь» как «Лосятина, сырая»/);
const withCiqual={...dict,'ciqual:8245':{id:'ciqual:8245',n:'Паштет из дичи',w:[]}},l2=[];M.append(win.DB,withCiqual,l2);
assert.equal(l2.length,40,'Ciqual подключён — паштет остаётся его карточкой');assert.ok(withCiqual['ciqual:8245'].gameCollection);
// 7. Платный: без покупки выключен и ничего не добавляет
assert.equal(MealSources.paid('GAME'),true);assert.equal(MealSources.enabled(win.DB,'GAME'),true);
win.DB={purchases:{}};assert.equal(MealSources.enabled(win.DB,'GAME'),false);
const d3={},l3=[];M.append(win.DB,d3,l3);assert.equal(l3.length,0,'без покупки карточек нет');
assert.equal(M.membershipHTML({id:'bls:V212100',n:'x'}),'','без покупки отметок нет');
// 8. Список магазина совпадает с каталогом
const pv=win.MealCatalogPreview.game;assert.equal(pv.count,141);assert.equal(pv.version,data.version);
pv.foods.forEach((f,i)=>{const c=data.cards[i];assert.equal(f.name,c.name);assert.equal(f.kcal,c.nut.kcal);assert.equal(f.protein,c.nut.prot);assert.equal(f.fat,c.nut.fat);assert.equal(f.carb,c.nut.carb)});
// 9. Чужой файл не проходит
assert.throws(()=>M.ingest({...structuredClone(data),library:'desserts2'}),/Invalid game library/);
console.log('Passed: game catalog 1.1.0 — 141 positions (100 marks, 40 own cards incl. 10 smoked, 1 Ciqual fallback), paid, hidden flags, shop list.');
