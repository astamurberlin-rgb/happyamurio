'use strict';
/* Day · «Связи»: придуманный дневник для проверок links-data.js и links-answers.js.
   Все записи заданы формулами по номеру дня, настоящих записей здесь нет.
   Что заложено: «Зарядка» появляется на 80-й день и стоит три дня в неделю, в такие дни вечерняя «Энергия» на деление выше;
   после «Солёного на ночь» утренние «Отёки» на два деления выше; с «Лекарством от аллергии» дневная «Энергия» на деление выше;
   в дни, когда «Работы» больше пяти часов, вечерняя «Энергия» на деление выше; «Прогулка» и «Гости» со шкалами не связаны;
   «Чтение» отмечено всего четыре раза. Сама «Энергия» поднимается ступенями: 2, 3, 4, 5. */
const N = 300;
const dates = Array.from({ length: N }, (_, i) => new Date(Date.UTC(2025, 10, 1) + i * 864e5).toISOString().slice(0, 10));
const today = dates[N - 1];                                   // 2026-08-27
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const noise = i => ((i * 7 + 3) % 5) - 2;                     // 1, −2, 0, 2, −1 и снова
const bump = i => noise(i) === 2 ? 1 : noise(i) === -2 ? -1 : 0;

const mark = {
  zar: i => i >= 80 && [1, 3, 5].includes(i % 7),             // «Зарядка», раздел «Утро»
  walk: i => (i * 11 + 5) % 4 === 0,                          // «Прогулка», раздел «День»: каждый четвёртый день
  med: i => i >= 120 && i < 220 && i % 3 !== 0,               // «Лекарство от аллергии», раздел «День»: сто дней, два дня из трёх
  salt: i => i % 7 === 2 || i % 7 === 6,                      // «Солёное на ночь», раздел «Вечер»
  read: i => [30, 95, 170, 260].includes(i),                  // «Чтение», раздел «Вечер»: четыре отметки
  guests: i => i >= 105 && i <= 245 && i % 20 === 5           // «Гости», тег без раздела: восемь отметок
};
const work = i => i % 7 >= 5 ? null : (i < 150 ? 180 : 300) + 60 * (((i * 3) % 5) - 2);   // «Работа», минуты; в выходные записи нет
const level = i => i < 80 ? 2 : i < 120 ? 3 : i < 160 ? 4 : 5;
const noDay = i => i % 37 === 36;                             // дня нет в дневнике
const noPm = i => i % 10 === 9;                               // раздел «День» не заполнен
const rating = {
  eWake: i => clamp(level(i) + bump(i), 1, 7),
  ePm: i => clamp(level(i) + (mark.med(i) ? 1 : 0) + bump(i + 1), 1, 7),
  eEve: i => clamp(level(i) + (mark.zar(i) ? 1 : 0) + (work(i) != null && work(i) > 300 ? 1 : 0) + bump(i + 2), 1, 7),
  pWake: i => clamp(2 + (i > 0 && !noDay(i - 1) && mark.salt(i - 1) ? 2 : 0) + (noise(i) === 2 ? 1 : 0), 1, 5)
};
const TAG = { zar: 'Зарядка', walk: 'Прогулка', med: 'Лекарство от аллергии', salt: 'Солёное на ночь', read: 'Чтение', guests: 'Гости' };

function db() {
  const days = {};
  for (let i = 0; i < N; i++) {
    if (noDay(i)) continue;
    const tags = (keys) => { const o = {}; keys.forEach(k => { if (mark[k](i)) o[TAG[k]] = true; }); return o; };
    const cp = {
      wake: { e: rating.eWake(i), p: rating.pWake(i), time: '08:00', tags: tags(['zar']) },
      eve: { e: rating.eEve(i), time: '22:00', tags: tags(['salt', 'read']) }
    };
    if (!noPm(i)) cp.pm = { e: rating.ePm(i), time: '14:00', tags: tags(['walk', 'med']) };
    const day = { cp, tags: tags(['guests']), cnt: {}, taps: {} };
    if (work(i) != null) day.cnt.work = work(i);
    if (i % 3 === 0) day.taps.coffee = [{ t: '07:30' }];        // до утренней оценки
    if (i % 9 === 0) day.taps.coffee.push({ t: '07:40', n: 2 });  // ещё два разом: в такой день три нажатия
    if (i % 3 === 1) day.taps.coffee = [{ t: '16:00' }];        // после дневной, до вечерней
    days[dates[i]] = day;
  }
  return {
    sections: [
      { k: 'wake', t: 'Утро', scales: ['p', 'e'], tags: [TAG.zar] },
      { k: 'pm', t: 'День', scales: ['e'], tags: [TAG.walk, TAG.med] },
      { k: 'eve', t: 'Вечер', scales: ['e'], tags: [TAG.salt, TAG.read] }
    ],
    metrics: [
      { k: 'e', t: 'Энергия', w: ['нет сил', 'вяло', 'средне', 'бодро', 'полон сил'] },                    // плавная, 1–7
      { k: 'p', t: 'Отёки', w: ['нет', 'слегка', 'заметно', 'сильно', 'лицо-подушка'], lo: 1, hi: 5 },   // по делениям
      { k: 'z', t: 'Шкала без раздела', w: ['мало', 'много'] }
    ],
    tags: [TAG.zar, TAG.walk, TAG.med, TAG.salt, TAG.read, TAG.guests],
    counters: [{ k: 'work', t: 'Работа', max: 10 }],
    taps: [{ k: 'coffee', t: 'Кофе', step: 1 }],
    days
  };
}
/* то, что на странице Day приходит из index.html */
function helpers(DB, over) {
  return Object.assign({
    db: DB, today,
    cntVal: (e, k) => e.cnt && e.cnt[k] != null ? e.cnt[k] : null,
    mealMin: t => { const p = String(t || '').split(':'); return p.length === 2 ? (+p[0]) * 60 + (+p[1]) : null; },
    markV: (m, day, v) => v,
    secHasScale: (s, mk) => (s.scales || []).indexOf(mk) >= 0,
    mealFeats: () => [],
    mealSeries: () => []
  }, over || {});
}
const isMed = name => /лекарств|таблет|антидепрессант|терапи/i.test(name);
module.exports = { N, dates, today, mark, work, level, rating, noDay, noPm, TAG, db, helpers, isMed };
