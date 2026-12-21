/* Лаборатория Day, Meal и Sport: вопрос, которого правила бота не знают, — к модели, и журнал таких вопросов
 * (Астамур, 21.12.2026: «на такие подхваты, где у нас нету знаний, хайку отправить… собирать эти все вопросы-ответы
 * и потом отрабатывать их»). Только для закрытой страницы лаборатории на claude.ai (вставляет scripts/lab/build-app-lab.py);
 * в приложения и на сайт не попадает.
 *
 * Модель. На сайте вопрос пойдёт к Haiku через сервер после экрана согласия на ИИ (его ещё нет). Страница лаборатории
 * на claude.ai в Supabase ходить не может, поэтому здесь отвечает Claude через саму страницу (capability sample): просим
 * Haiku 5.5, страница называет модель, которая ответила. Первый вопрос спросит разрешение — это и есть согласие в лаборатории.
 * Модели уходит только сам вопрос и название приложения: ни записей, ни аккаунта.
 *
 * Журнал. Каждый вопрос вне знаний и каждый ответ из знаний правил — документ bot_questions/<id> в базе страницы
 * (capability db): приложение, вопрос, ответ, кто ответил (правила, модель или никто), модель, источники, метка сборки.
 * Claude читает журнал (db_list) и переносит частые вопросы в знания правил (shared/happy-know.js). Старше 60 дней — удаляется.
 * Нет базы или модели (страница открыта не на claude.ai) — бот ведёт себя как на сайте: «пока не знаю», без записи.
 * — Claude · 21.12.2026 */
(function(){
'use strict';
if(!window.claude||typeof window.claude.use!=='function')return;
var COL='bot_questions',KEEP_DAYS=60,MODEL='claude-haiku-5-5';
var build=(document.querySelector('meta[name="amurio-lab-build"]')||{}).content||'';
var db=null,queue=[],sample=null,ready=null;
var LANG={ru:'русском',en:'английском',de:'немецком',es:'испанском'};
var APP={day:'Day — дневник самочувствия, сна, привычек и отметок',meal:'Meal — дневник питания',sport:'Sport — дневник тренировок'};
function id(){return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8)}
function save(e){
 if(!db){queue.push(e);return}
 db.collection(COL).doc(id()).set(Object.assign({build:build,status:'new'},e)).catch(function(){});
}
window.HappyKnowLog=function(e){save(e)};
function prompt(q,app,lang){
 return ['Ты отвечаешь в чате приложения Amurio '+(APP[app]||'')+'. Рядом ещё два приложения: Day (самочувствие, сон, отметки), Meal (питание), Sport (тренировки).',
  'Правила приложения не знают ответа на вопрос человека. Ответь сам, на '+(LANG[lang]||'русском')+' языке, на «ты», простыми словами, 2–4 коротких предложения, без списков и разметки.',
  'Темы, на которые отвечаешь: сон, еда и питание, тренировки и движение, самочувствие и привычки. Вопрос не про них — одной фразой скажи, что это вне тем приложений.',
  'Опирайся на то, что известно из исследований и признанных рекомендаций; если единого ответа нет, так и скажи.',
  'Не ставь диагнозов, не называй лекарств и доз, не советуй идти к врачу, если человек сам не спрашивает о лечении.',
  'Если человек описывает острое состояние прямо сейчас (боль в груди, обморок, сильное головокружение на нагрузке), скажи прекратить нагрузку и вызвать скорую по номеру экстренной службы.',
  'Ничего не записывай и не обещай записать: записи человек делает сам.',
  'Вопрос: «'+String(q).replace(/[«»]/g,'"')+'»'].join('\n');
}
window.HappyKnowModel=async function(q,app,lang){
 var s=await ready;if(!s)throw {code:'no_model'};
 var r=await s(prompt(q,app,lang),{model:MODEL,modelTier:'default',cache:false});
 return {text:String(r&&r.text||'').trim(),model:r&&(r.modelApplied||r.model)||MODEL};
};
ready=window.claude.use('sample').then(function(s){sample=s;return s},function(){return null});
/* без модели страница не обещает ответ: HappyKnow видит, что модели нет, и бот говорит «пока не знаю» */
ready.then(function(s){if(!s)delete window.HappyKnowModel});
window.claude.use('db').then(async function(d){
 if(!d)return;db=d;queue.splice(0).forEach(save);
 try{var old=new Date(Date.now()-KEEP_DAYS*864e5).toISOString(),snap=await db.collection(COL).where('at','<',old).limit(100).get();
  for(var i=0;i<snap.docs.length;i++)await db.collection(COL).doc(snap.docs[i].id).delete()}catch(e){}
},function(){});
})();
