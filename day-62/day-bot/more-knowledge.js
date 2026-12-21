/* Day-бот · общая база знаний (Астамур 21.12.2026): вопросы о том, как связаны сон, еда, тренировки и самочувствие
   («как недосып влияет на настроение?»). Ответ — один, самый подходящий, из shared/happy-knowledge.js; на «откуда это?»
   — его источники. Вопрос о своих записях («как я спал за неделю?») и о связях («как сон влияет на настроение?») сюда
   не попадают: в Day это «Связи» по записям человека. Модуль раньше «Связей» (early). — Claude · 21.12.2026 */
(function () {
  'use strict';
  // В проверке (node) общая база подключается здесь же; на странице её подключает index.html.
  if (typeof module !== 'undefined' && !globalThis.HappyKnowledge) { require('../shared/happy-knowledge-ru.js'); require('../shared/happy-knowledge.js'); }
  const M = {
    id: 'knowledge',
    early: true,
    match(answer) {
      const K = globalThis.HappyKnowledge;
      if (!K) return null;
      // «Как сон влияет на настроение?», «помогает ли тренировка от тревожности» — в Day это «Связи» по своим записям.
      // Записей ещё мало (меньше трёх дней) — «Связям» показывать нечего, тогда отвечает база знаний.
      const days = typeof DB !== 'undefined' && DB.days ? Object.keys(DB.days).length : 0;
      if (/влия|связ|завис|от чего|помога\S* .*от /iu.test(answer) && days >= 3) return null;
      const r = K.answer(answer, {app: 'day', emergency: globalThis.DayScaleWords?.emergencyNumber?.()});
      return r || null;
    },
    run(r, api) { api.bubble(r.text); return true; }
  };
  (globalThis.DayBotMore = globalThis.DayBotMore || []).push(M);
  if (typeof module !== 'undefined') module.exports = M;
})();
