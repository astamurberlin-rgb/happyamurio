'use strict';
// Проверяем реальные функции Haiku и Meal undo; MealBot.feed подменён, сеть и аккаунт не нужны.

function between(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<=i)throw Error('Не найден участок исходника: '+a);return s.slice(i,j)}
function runSuite(haiku,bot,test,assert){
 const code=between(haiku,'function esc(s)','function meta(j)')+'\n'+between(haiku,'function plain(h)','function sourcesHTML(list)')+'\n'+between(bot,'  function undo(S,c)','  function whenText(en)');
 const init=new Function('DB','FOODS','ADDED','NOTE','save','renderDay','MealBot','day','writeGuard','var saveB=save; // масло за продуктом (Meal 34.78) здесь не нужно\n'+code+'\nreturn {change,write,remove,undo}');
 const today='2026-12-06',past='2026-12-05',now=today+'T16:00:00';
 function setup(mode){
  const old={id:'old',fid:'rice',q:150,u:'г',g:150,t:'12:10',sec:'lunch',note:'вымышленное примечание'},other={id:'other',fid:'apple',q:80};
  const DB={days:{[today]:{items:[old,other]},[past]:{items:[]}}},snapshots=[],NOTE=[],chat={seq:0,bot:{commits:[],pend:[],ask:null}};
  let calls=0;const save=()=>snapshots.push(JSON.parse(JSON.stringify(DB)));
  if(mode==='prior-question')chat.bot.pend.push({line:{ask:'name'}});
  const api=init(DB,{rice:{n:'Рис'},apple:{n:'Яблоко'}},{},NOTE,save,()=>{}, {feed(chat,m){
   calls++;
   if(mode==='missing')return '<p>В базе нет: «рис»</p>';
   if(mode==='ask'){chat.bot.pend.push({line:{ask:'name'}});return '<p>Какой продукт?</p>'}
   if(mode==='guard')return '<p>Чтобы записывать, войди в аккаунт.</p>';
   if(mode==='throw')throw Error('сбой до записи');
   const date=m.at?past:today,item={id:'new',fid:'rice',q:200,u:'г',g:200,t:'12:10',sec:'lunch'};
   const d=mode==='wrong-day'?past:date;DB.days[d].items.push(item);
   if(mode==='throw-after-insert')throw Error('сбой после вставки');
   if(mode!=='no-commit')chat.bot.commits.push({id:'c1',add:[{date:d,item}],undone:false});
   save();
   if(mode==='throw-after-commit')throw Error('сбой после commit');
   if(mode==='partial')chat.bot.pend.push({line:{ask:'name'}});
   if(mode==='offer')chat.bot.offer={};
   if(mode==='partial-missing')return '<div data-food-receipt="c1"></div><p>В базе нет: «добавка» — не записал</p>';
   return '<div data-food-receipt="c1"></div>';
  }},d=>DB.days[d],()=>false);
  return {api,DB,old,other,NOTE,chat,snapshots,calls:()=>calls,ids:(d=today)=>DB.days[d].items.map(x=>x.id),change:(o={})=>api.change(chat,{target:'old',amount:200,unit:'г',...o},now)};
 }
 for(const mode of ['missing','ask','guard','throw','throw-after-insert','throw-after-commit','partial','partial-missing','offer','no-commit','wrong-day','prior-question']){
  test('Исходная запись сохраняется: '+mode,()=>{
   const s=setup(mode),h=s.change();
   assert(s.ids().includes('old')&&s.DB.days[today].items.find(x=>x.id==='old')===s.old,'исходная запись потеряна');
   assert(s.snapshots.every(x=>x.days[today].items.some(i=>i.id==='old')),'в сохранении потеряна исходная запись');
   assert(h.includes('Исходную запись оставил')&&!h.includes('Убрал «'),'ошибочное сообщение об успехе');
   if(mode==='prior-question')assert(s.calls()===0,'затронут чужой вопрос');
   if(['throw-after-insert','throw-after-commit','partial','partial-missing','offer','no-commit','wrong-day'].includes(mode))assert(h.includes('Часть новых записей'),'нет предупреждения о частичной записи');
  });
 }
 test('Успешная замена и штатная отмена возвращают все прежние поля',()=>{
  const s=setup('ok');assert(s.change().includes('Убрал «'));assert(s.ids().join()==='other,new');
  assert(s.DB.days[today].items[0]===s.other);assert(s.api.undo(s.chat.bot,s.chat.bot.commits[0]));
  assert(s.ids().sort().join()==='old,other');assert(s.DB.days[today].items.find(x=>x.id==='old')===s.old);
 });
 test('Перенос на другую дату с отменой',()=>{
  const s=setup('ok');s.change({date:past});assert(s.ids().join()==='other'&&s.ids(past).join()==='new');
  assert(s.api.undo(s.chat.bot,s.chat.bot.commits[0]));assert(s.ids().sort().join()==='old,other'&&s.ids(past).length===0);
 });
 test('Неизвестный ID не вызывает запись',()=>{const s=setup('ok');s.change({target:'absent'});assert(s.calls()===0&&s.ids().join()==='old,other')});
 test('Обычное добавление не меняется',()=>{const s=setup('ok');s.api.write(s.chat,{product:'Рис',amount:200,unit:'г',date:today},now);assert(s.ids().join()==='old,other,new')});
 test('Явное удаление не меняется',()=>{const s=setup('ok');s.api.remove('old');assert(s.ids().join()==='other')});
}

const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
const haiku=fs.readFileSync(path.join(root,'scripts/lab/haiku-chat.js'),'utf8');
const bot=fs.readFileSync(path.join(root,'try/meal-haiku/meal-34/bot.js'),'utf8');
runSuite(haiku,bot,require('node:test').test,require('node:assert/strict'));
