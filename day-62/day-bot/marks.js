/* Запись через те же функции Day, что использует колесо самочувствия. */
const DayChatMarks = (() => {
  const copy = HappyCare.copy;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  function available(date) {
    if (!DayData.signedIn() || RO || DayData.outdated()) return 'Чтобы записывать, войди в аккаунт.';
    if (DB.days[date]?.locked) return 'Этот день закрыт. Открой замок, чтобы изменить отметку.';
    if (date > todayISO()) return 'Будущий день пока нельзя отметить.';
    return '';
  }

  function check(date) {
    const message = available(date);
    if (message) throw Error(message);
  }

  function changeDay(date, change) {
    check(date);
    const original = DB.days[date];
    if (original) DB.days[date] = copy(original);
    try {
      change();
      if (!saveNow()) throw Error('Не удалось сохранить отметку.');
    } catch (e) {
      if (original) DB.days[date] = original;
      else delete DB.days[date];
      throw e;
    }
    renderDay();
  }

  function sections(date) {
    const weekday = new Date(date + 'T12:00:00').getDay();
    // свой раздел наблюдения — только в дни его срока (day-obs.js)
    const over = k => typeof DayObs !== 'undefined' && DayObs.hides && DayObs.hides(k, date);
    return DB.sections.filter(s => (!s.days?.length || s.days.includes(weekday)) && !over(s.k));
  }

  function current() {
    return {...DB.selfCare.checkinSection, t:'Сейчас'};
  }

  function saveSection(date, key, rows) {
    const before = copy(DB.days[date]?.cp?.[key] || {});
    const changed = rows.filter(r => before[r.metric.k] !== r.value);
    if (!changed.length) return {};
    const visit = {id:HappyCare.uid()}, now = {t:nowHM(), ms:Date.now()};
    const edited = {...before};
    for (const row of changed) edited[row.metric.k] = row.value;
    changeDay(date, () => {
      day(date).cp[key] = HappyCare.editSection(before, before, edited, visit, now);
    });
    return {undo() {
      changeDay(date, () => {
        const cp = day(date).cp, live = cp[key];
        if (changed.some(r => live?.[r.metric.k] !== r.value || live.at?.[r.metric.k]?.ms !== now.ms)) {
          throw Error('Эта отметка уже изменилась.');
        }
        const remaining = copy(live);
        for (const {metric} of changed) {
          if (Object.hasOwn(before, metric.k)) continue;
          delete remaining[metric.k];
          if (remaining.at) delete remaining.at[metric.k];
        }
        const restored = HappyCare.editSection(remaining, before, before, copy(visit), now);
        if (restored) cp[key] = restored;
        else delete cp[key];
      });
    }};
  }

  let lastMoment = null;

  function saveMoment(date, section, rows, receipt) {
    const list = HappyCare.readDay(DB, date).checkins;
    const latest = list.at(-1);
    if (!receipt && latest && latest.time === nowHM() && lastMoment?.date === date &&
        same(latest, lastMoment.record) && rows.length === Object.keys(latest.metricValues).length &&
        rows.every(r => latest.metricValues[r.metric.k] === r.value)) {
      return {moment:copy(latest)};
    }
    const id = receipt?.id || HappyCare.uid();
    const find = () => HappyCare.readDay(DB, date).checkins.find(x => x.id === id);
    const previous = find();
    if (receipt && !same(previous, receipt)) throw Error('Отметка «Сейчас» уже изменилась. Повтори фразу.');
    const before = previous && copy(previous);
    const checkpoint = {time:before?.time || nowHM(), ...before?.metricValues};
    for (const row of rows) checkpoint[row.metric.k] = row.value;
    let saved;
    changeDay(date, () => {
      saved = copy(HappyCare.saveSectionCheckin(DB, date, id, checkpoint, DB.metrics, section));
    });
    lastMoment = {date, record:saved};
    return {moment:saved, undo() {
      changeDay(date, () => {
        if (!same(find(), saved)) throw Error('Эта отметка уже изменилась. Сначала отмени более позднюю правку.');
        const list = HappyCare.dayData(DB, date).checkins;
        const index = list.findIndex(x => x.id === id);
        if (before) list[index] = copy(before);
        else list.splice(index, 1);
      });
    }};
  }

  function save(date, section, rows, receipt) {
    check(date);
    const moment = section.k === 'care_current';
    const live = moment ? current() : sections(date).find(s => s.k === section.k);
    if (!live || rows.some(({metric}) => !live.scales.includes(metric.k) ||
        !same(DB.metrics.find(m => m.k === metric.k), metric) || pastOf(metric, date))) {
      throw Error('Настройки шкалы изменились. Проверь её подписи в разделе.');
    }
    return moment ? saveMoment(date, live, rows, receipt) : saveSection(date, section.k, rows);
  }

  function saveTags(date, rows) {
    check(date);
    const owner = DayData.account.current()?.uid;
    const availableSections = [...sections(date), current()];
    const bySection = new Map();
    for (const {section,tag} of rows) {
      const live = availableSections.find(s => s.k === section.k);
      if (!live?.tags?.includes(tag) || Object.hasOwn(Object.prototype, tag)) {
        throw Error('Теги в настройках изменились. Повтори фразу.');
      }
      if (!bySection.has(live)) bySection.set(live, new Set());
      bySection.get(live).add(tag);
    }
    const now = {t:nowHM(), ms:Date.now()};
    const edits = [];
    for (const [section,tags] of bySection) {
      if (section.k === 'care_current') {
        const latest = HappyCare.readDay(DB,date).checkins?.at(-1);
        if (latest && latest.time === now.t && lastMoment?.date === date && same(latest,lastMoment.record) &&
            [...tags].every(t => latest.tags?.[t])) continue;
        edits.push({section,tags:[...tags],id:HappyCare.uid()});
      } else {
        const before = copy(DB.days[date]?.cp?.[section.k] || {});
        const missing = [...tags].filter(t => !before.tags?.[t]);
        if (missing.length) edits.push({section,tags:missing,before,visit:{id:HappyCare.uid()}});
      }
    }
    if (!edits.length) return {};
    changeDay(date, () => {
      for (const edit of edits) {
        const flags = Object.fromEntries(edit.tags.map(tag => [tag,true]));
        if (edit.id) {
          edit.record = copy(HappyCare.saveSectionCheckin(DB,date,edit.id,{time:now.t,tags:flags},DB.metrics,edit.section));
        } else {
          const updated = {...edit.before,tags:{...edit.before.tags,...flags}};
          day(date).cp[edit.section.k] = HappyCare.editSection(edit.before,edit.before,updated,edit.visit,now);
        }
      }
    });
    const moment = edits.find(e => e.id);
    if (moment) lastMoment = {date,record:moment.record};
    return {undo() {
      if (DayData.account.current()?.uid !== owner) throw Error('Эта отметка принадлежит другому аккаунту.');
      changeDay(date, () => {
        for (const edit of edits) {
          if (edit.id) {
            const list = HappyCare.dayData(DB,date).checkins, index = list.findIndex(r => r.id === edit.id);
            if (!same(list[index],edit.record)) throw Error('Эта отметка уже изменилась.');
            list.splice(index,1);
          } else {
            const cp = day(date).cp, live = cp[edit.section.k];
            if (!edit.tags.every(t => live?.tags?.[t] && live.tagAt?.[t] === now.t)) throw Error('Эта отметка уже изменилась.');
            const restored = HappyCare.editSection(live,edit.before,edit.before,copy(edit.visit),now);
            if (restored) cp[edit.section.k] = restored;
            else delete cp[edit.section.k];
          }
        }
      });
    }};
  }

  function counters() {
    return DB.taps.filter(c => !c.mealCounterId || !window.DayAppLinks || DayAppLinks.on('meal')).map(c => ({k:c.k,t:c.t,mealCounterId:c.mealCounterId}));
  }

  // at — своё время нажатия: из фразы («кофе в 15:30») или час первого нажатия, когда число поправляют ответом на запись;
  // null — без времени («кофе утром»); не передано — сейчас.
  async function addQuantity(date, counter, count, owner, at) {
    function live() {
      check(date);
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      const found = counters().find(c => c.k === counter.k);
      if (!found || found.t !== counter.t || found.mealCounterId !== counter.mealCounterId) {
        throw Error('Счётчик изменился. Проверь его название на главной.');
      }
    }
    live();
    if (!Number.isInteger(count) || count < 1 || count > 99) throw Error('За один раз можно прибавить от 1 до 99.');
    const time = at !== undefined ? at : date === todayISO() ? nowHM() : null;
    const key = counter.k;
    let undo, ids;
    if (counter.mealCounterId) {
      const food = HappyDayCounters.foods().find(f => f.id === counter.mealCounterId);
      const doc = DayData.store.doc(HappyFood.TAPS_NAME);
      if (!food || doc.newer || (window.DayAppLinks && !DayAppLinks.tapOn('day',date,time,Date.now()))) {
        throw Error('Этот счётчик Meal недоступен на выбранную дату.');
      }
      const batch = Array.from({length:count}, () => ({
        id:HappyFood.tapId('day'),value:HappyFood.tap(food,date,time)
      }));
      async function write(changes) {
        try { await doc.putMany(changes); }
        finally { if (DayData.account.current()?.uid === owner) HappyDayCounters.refresh(); }
      }
      ids = batch.map(r => r.id);
      await write(batch);
      undo = async () => {
        live();
        if (batch.some(r => !same(doc.get(r.id),r.value))) throw Error('Одно из этих нажатий уже изменилось.');
        await write(batch.map(r => ({id:r.id,deleted:true})));
      };
    } else {
      const records = Array.from({length:count}, () => ({id:HappyCare.uid(),t:time,n:1}));
      ids = records.map(r => r.id);
      changeDay(date, () => {
        const taps = day(date).taps ||= {};
        (taps[key] ||= []).push(...records);
      });
      undo = () => {
        live();
        changeDay(date, () => {
          const taps = day(date).taps, list = taps?.[key] || [];
          const added = new Set(records.map(r => r.id));
          if (records.some(r => !list.some(entry => entry.id === r.id && entry.n === 1 && entry.t === time))) {
            throw Error('Одно из этих нажатий уже изменилось.');
          }
          taps[key] = list.filter(r => !added.has(r.id));
          if (!taps[key].length) delete taps[key];
        });
      };
    }
    return {total:tapTotal(DB.days[date],key),undo,ids,at:time};
  }

  function addDuration(date, counter, minutes, owner, span = {}) {
    const key = counter.k;
    function checkCounter() {
      check(date);
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      if (!DB.counters.some(c => c.k === key && c.t === counter.t)) {
        throw Error('Счётчик изменился. Проверь его название на главной.');
      }
    }
    checkCounter();
    if (!Number.isSafeInteger(minutes) || minutes <= 0) throw Error('Укажи время в часах или минутах.');
    const record = {id:HappyCare.uid(),m:minutes,s:span.s || null,e:span.e || null};
    changeDay(date, () => {
      const entry = day(date);
      const logs = entry.cntLog ||= {};
      (logs[key] ||= []).push(record);
      cntSet(entry,key,(cntVal(entry,key) || 0) + minutes);
    });
    return {id:record.id,total:cntVal(DB.days[date],key),undo() {
      checkCounter();
      changeDay(date, () => {
        const entry = day(date);
        const rows = cntLogOf(entry,key);
        const index = rows.findIndex(row=>row.id===record.id);
        if (index < 0 || !same(rows[index],record)) throw Error('Эта запись времени уже изменилась.');
        rows.splice(index,1);
        if (!rows.length) delete entry.cntLog[key];
        cntPut(entry,key,(cntVal(entry,key) || 0) - minutes);
      });
    }};
  }

  /* Удалить и перенести отметку шкалы. Меняются только «места» отметки: раздел дня или список «Сейчас».
     «Отменить» возвращает их прежними, если с тех пор там ничего не поменялось. */
  const slotOf = (date, mark) => mark.moment ? {date, care:true} : {date, key:mark.section.k};
  function slotGet(slot) {
    return slot.care ? HappyCare.readDay(DB, slot.date).checkins || [] : DB.days[slot.date]?.cp?.[slot.key];
  }
  function slotSet(slot, value) {
    if (slot.care) { HappyCare.dayData(DB, slot.date).checkins = value || []; return; }
    if (value === undefined) { if (DB.days[slot.date]?.cp) delete DB.days[slot.date].cp[slot.key]; }
    else day(slot.date).cp[slot.key] = value;
  }
  function changeDays(dates, change) {
    dates = [...new Set(dates)];
    dates.forEach(check);
    const originals = dates.map(d => [d, DB.days[d]]);
    for (const [d, o] of originals) if (o) DB.days[d] = copy(o);
    try {
      change();
      if (!saveNow()) throw Error('Не удалось сохранить отметку.');
    } catch (e) {
      for (const [d, o] of originals) { if (o) DB.days[d] = o; else delete DB.days[d]; }
      throw e;
    }
    renderDay();
  }
  const keep = v => v === undefined ? undefined : copy(v);
  function changeSlots(slots, change) {
    const before = slots.map(s => keep(slotGet(s)));
    changeDays(slots.map(s => s.date), change);
    const after = slots.map(s => keep(slotGet(s)));
    const owner = DayData.account.current()?.uid;
    return {undo() {
      if (DayData.account.current()?.uid !== owner) throw Error('Эта отметка принадлежит другому аккаунту.');
      changeDays(slots.map(s => s.date), () => {
        if (slots.some((s, i) => !same(slotGet(s), after[i]))) throw Error('Эта отметка уже изменилась.');
        slots.forEach((s, i) => slotSet(s, keep(before[i])));
      });
    }};
  }
  const meaningful = c => Object.keys(c).some(k => !['time','tm','t0','at','tagAt','tags','log','note'].includes(k) && Number.isFinite(c[k])) ||
    Object.values(c.tags || {}).some(Boolean) || String(c.note || '').trim() || c.log?.length;
  /* Снять из раздела или из отметки «Сейчас» шкалы keys. Пустой раздел или пустая отметка «Сейчас» исчезают. */
  function cut(date, mark, keys) {
    if (mark.moment) {
      const list = HappyCare.dayData(DB, date).checkins, index = list.findIndex(m => m.id === mark.moment.id);
      const live = list[index];
      if (!live || keys.some(k => !Number.isFinite(live.metricValues?.[k]))) throw Error('Эта отметка уже изменилась.');
      for (const k of keys) { delete live.metricValues[k]; if (live.metricDefs) delete live.metricDefs[k]; }
      if (!Object.keys(live.metricValues).length && !Object.values(live.tags || {}).some(Boolean) && !String(live.note || '').trim()) list.splice(index, 1);
      return;
    }
    const cp = day(date).cp, live = cp[mark.section.k];
    if (!live || keys.some(k => !Number.isFinite(live[k]))) throw Error('Эта отметка уже изменилась.');
    for (const k of keys) { delete live[k]; if (live.at) { delete live.at[k]; if (!Object.keys(live.at).length) delete live.at; } }
    if (!meaningful(live)) delete cp[mark.section.k];
  }
  function removeMarks(date, mark, keys) {
    check(date);
    return changeSlots([slotOf(date, mark)], () => cut(date, mark, keys));
  }
  /* «Удали всё за сегодня» (Астамур, 05.12.2026): шкалы, теги, счётчики и время дня. Заметки и дневник остаются.
     scope: all | section | tags | counters. Отмена возвращает день, если его не меняли после удаления. */
  function wipeWhat(date, scope, sectionKey) {
    const e = DB.days[date] || {}, out = {scales:0, tags:0, taps:[], times:[]};
    const metricKeys = new Set(DB.metrics.map(m => m.k));
    const inScope = k => scope !== 'section' || k === sectionKey;
    if (scope !== 'counters') {
      for (const [k, c] of Object.entries(e.cp || {})) {
        if (!inScope(k) || !c) continue;
        if (scope !== 'tags') out.scales += Object.keys(c).filter(x => metricKeys.has(x) && Number.isFinite(c[x])).length;
        out.tags += Object.values(c.tags || {}).filter(Boolean).length;
      }
      if (inScope('care_current')) for (const m of e.care?.checkins || []) {
        if (scope !== 'tags') out.scales += Object.values(m.metricValues || {}).filter(Number.isFinite).length;
        out.tags += Object.values(m.tags || {}).filter(Boolean).length;
      }
    }
    if (scope === 'all' || scope === 'counters') {
      for (const c of DB.taps) if (!c.mealCounterId && tapTotal(e, c.k)) out.taps.push({t:c.t, n:tapTotal(e, c.k)});
      for (const c of DB.counters || []) { let v = 0; try { v = cntVal(e, c.k) || 0; } catch (err) { v = 0; } if (v) out.times.push({t:c.t, m:v}); }
    }
    return out;
  }
  function wipeDay(date, scope, sectionKey) {
    check(date);
    const before = copy(DB.days[date] || null), owner = DayData.account.current()?.uid;
    const metricKeys = new Set(DB.metrics.map(m => m.k));
    const inScope = k => scope !== 'section' || k === sectionKey;
    changeDay(date, () => {
      const e = day(date);
      if (scope !== 'counters') {
        for (const [k, c] of Object.entries(e.cp || {})) {
          if (!inScope(k) || !c) continue;
          if (scope !== 'tags') for (const x of Object.keys(c)) if (metricKeys.has(x)) delete c[x];
          if (scope !== 'tags' && c.at) delete c.at;
          if (c.tags) delete c.tags;
          if (c.tagAt) delete c.tagAt;
          if (!meaningful(c) && !String(c.note || '').trim()) delete e.cp[k];
        }
        if (inScope('care_current') && e.care?.checkins) {
          e.care.checkins = e.care.checkins.filter(m => {
            if (scope !== 'tags') { m.metricValues = {}; if (m.metricDefs) m.metricDefs = {}; }
            m.tags = {};
            return Object.keys(m.metricValues || {}).length || String(m.note || '').trim();
          });
        }
      }
      if (scope === 'all' || scope === 'counters') {
        for (const c of DB.taps) if (!c.mealCounterId && e.taps) delete e.taps[c.k];
        for (const c of DB.counters || []) { cntSet(e, c.k, null); if (e.cntLog) delete e.cntLog[c.k]; }
      }
    });
    const after = copy(DB.days[date] || null);
    return {undo() {
      if (DayData.account.current()?.uid !== owner) throw Error('Эти записи принадлежат другому аккаунту.');
      changeDay(date, () => {
        if (!same(DB.days[date] || null, after)) throw Error('День уже изменился после удаления.');
        if (before) DB.days[date] = copy(before); else delete DB.days[date];
      });
    }};
  }
  /* Перенести одну отметку в другой раздел или день. Занято там — {taken}, ничего не меняется, пока не replace. */
  function moveMark(date, mark, key, toDate, toSection, replace = false) {
    check(date); check(toDate);
    const live = sections(toDate).find(s => s.k === toSection.k);
    if (!live || !live.scales.includes(key)) throw Error('В разделе «' + toSection.t + '» нет этой шкалы.');
    const there = DB.days[toDate]?.cp?.[toSection.k]?.[key];
    if (Number.isFinite(there) && !replace) return {taken:there};
    const at = mark.moment ? {t:mark.moment.time, ms:mark.moment.createdAt || Date.now()}
      : copy(DB.days[date]?.cp?.[mark.section.k]?.at?.[key] || {t:DB.days[date]?.cp?.[mark.section.k]?.time || nowHM(), ms:Date.now()});
    const target = {date:toDate, key:toSection.k};
    return changeSlots([slotOf(date, mark), target], () => {
      cut(date, mark, [key]);
      const cp = day(toDate).cp, c = cp[toSection.k] || (cp[toSection.k] = {});
      c[key] = mark.value;
      c.at = {...c.at, [key]:at};
      if (!c.time) c.time = at.t;
    });
  }
  /* Все отметки шкал за день, свежие первыми. */
  function allMarks(date) {
    const found = [];
    for (const metric of DB.metrics) {
      for (const mark of marksOf(date, metric.k)) {
        const ms = mark.moment ? mark.moment.createdAt || 0 : DB.days[date]?.cp?.[mark.section.k]?.at?.[metric.k]?.ms || 0;
        found.push({...mark, metric, ms});
      }
    }
    return found.sort((a, b) => b.ms - a.ms);
  }

  /* Уже сохранённые отметки шкалы за день: разделы и отметки «Сейчас». */
  function marksOf(date, key) {
    const found = [];
    for (const section of sections(date)) {
      const value = DB.days[date]?.cp?.[section.k]?.[key];
      if (Number.isFinite(value)) found.push({section, value});
    }
    for (const moment of HappyCare.readDay(DB, date).checkins || []) {
      const value = moment.metricValues?.[key];
      if (Number.isFinite(value)) found.push({section:current(), value, moment:copy(moment)});
    }
    return found;
  }

  // Привычный раздел шкалы (key) или тега (tag) среди candidates: по отметкам за последние дни до date включительно.
  function usualSection(what, date, candidates) {
    const H = DayScaleWords.own.habit, counts = new Map();
    const day = new Date(date + 'T12:00:00');
    for (let i = 0; i < H.days; i++, day.setDate(day.getDate() - 1)) {
      const iso = isoOf(day);
      const rows = what.tag ? tagsOf(iso).filter(r => r.tag === what.tag) : marksOf(iso, what.key);
      for (const r of rows) counts.set(r.section.k, (counts.get(r.section.k) || 0) + 1);
    }
    const total = [...counts.values()].reduce((a, b) => a + b, 0);
    if (total < H.min) return null;
    const [key, n] = [...counts].sort((a, b) => b[1] - a[1])[0];
    return n / total >= H.share ? candidates.find(s => s.k === key) || null : null;
  }

  function tagsOf(date) {
    const found = [];
    for (const section of sections(date)) {
      for (const [tag, on] of Object.entries(DB.days[date]?.cp?.[section.k]?.tags || {})) if (on) found.push({section, tag});
    }
    for (const moment of HappyCare.readDay(DB, date).checkins || []) {
      for (const [tag, on] of Object.entries(moment.tags || {})) if (on) found.push({section:current(), tag, moment:copy(moment)});
    }
    return found;
  }

  function removeTag(date, row) {
    check(date);
    const owner = DayData.account.current()?.uid;
    const now = {t:nowHM(), ms:Date.now()}, visit = {id:HappyCare.uid()};
    if (row.moment) {
      const find = () => HappyCare.dayData(DB, date).checkins;
      let saved;
      changeDay(date, () => {
        const list = find(), index = list.findIndex(m => m.id === row.moment.id);
        if (index < 0 || !same(list[index], row.moment)) throw Error('Эта отметка уже изменилась.');
        const edited = copy(list[index]);
        delete edited.tags[row.tag];
        list[index] = saved = edited;
      });
      return {undo() {
        if (DayData.account.current()?.uid !== owner) throw Error('Эта отметка принадлежит другому аккаунту.');
        changeDay(date, () => {
          const list = find(), index = list.findIndex(m => m.id === row.moment.id);
          if (index < 0 || !same(list[index], saved)) throw Error('Эта отметка уже изменилась.');
          list[index] = copy(row.moment);
        });
      }};
    }
    const key = row.section.k, before = copy(DB.days[date]?.cp?.[key] || {});
    if (!before.tags?.[row.tag]) throw Error('Эта отметка уже изменилась.');
    const edited = {...before, tags:{...before.tags}};
    delete edited.tags[row.tag];
    changeDay(date, () => {
      const updated = HappyCare.editSection(before, before, edited, visit, now);
      if (updated) day(date).cp[key] = updated;
      else delete day(date).cp[key];
    });
    return {undo() {
      if (DayData.account.current()?.uid !== owner) throw Error('Эта отметка принадлежит другому аккаунту.');
      changeDay(date, () => {
        const cp = day(date).cp, live = cp[key];
        if (live?.tags?.[row.tag]) throw Error('Эта отметка уже изменилась.');
        if (!live) { cp[key] = copy(before); return; }
        const restored = copy(live);
        restored.tags = {...restored.tags, [row.tag]:true};
        if (before.tagAt?.[row.tag]) restored.tagAt = {...restored.tagAt, [row.tag]:before.tagAt[row.tag]};
        cp[key] = restored;
      });
    }};
  }

  /* Снимает последнее нажатие счётчика Day. Нажатия Meal убираются на главной. */
  /* Убрать нажатия с конца: count штук или все («обнули»). Нажатие «+2» при «минус один» становится «+1». */
  /* ids — нажатия одной записи чата: снимаются они, а не последние по счёту. */
  function removeTap(date, counter, count = 1, ids = null) {
    check(date);
    if (counter.mealCounterId) throw Error('Это счётчик Meal: убрать нажатие можно на главной.');
    const key = counter.k, list = DB.days[date]?.taps?.[key] || [];
    if (!list.length) return {total:0};
    const before = copy(list);
    let removed = 0;
    changeDay(date, () => {
      const taps = day(date).taps, rows = taps[key];
      const want = count === 'all' ? Infinity : count;
      for (let i = rows.length - 1; ids && i >= 0 && removed < want; i--) if (ids.includes(rows[i].id)) { removed += rows[i].n || 1; rows.splice(i, 1); }
      while (!ids && rows.length && removed < want) {
        const last = rows.at(-1), n = last.n || 1;
        if (removed + n <= want) { rows.pop(); removed += n; }
        else { last.n = n - (want - removed); removed = want; }
      }
      if (!rows.length) delete taps[key];
    });
    const after = copy(DB.days[date]?.taps?.[key] || []);
    return {total:tapTotal(DB.days[date], key), removed, undo() {
      changeDay(date, () => {
        const taps = day(date).taps ||= {};
        if (JSON.stringify(taps[key] || []) !== JSON.stringify(after)) throw Error('Это нажатие уже вернулось.');
        taps[key] = copy(before);
      });
    }};
  }

  /* Тег с временем: строки дня и сумма меняются вместе; «Отменить» возвращает обе как были. */
  function changeDuration(date, counter, change) {
    check(date);
    if (!DB.counters.some(c => c.k === counter.k && c.t === counter.t)) throw Error('Счётчик изменился. Проверь его название на главной.');
    const key = counter.k, snap = entry => ({v:entry?.cnt?.[key] ?? null, log:copy(entry?.cntLog?.[key] || [])});
    const before = snap(DB.days[date]);
    let result = null;
    changeDay(date, () => {
      const entry = day(date), rows = copy(cntLogOf(entry,key));
      result = change(rows, cntVal(entry,key) || 0);
      if (!result) return;
      (entry.cntLog ||= {})[key] = rows;
      if (!rows.length) delete entry.cntLog[key];
      cntPut(entry,key,result.total);
    });
    if (!result) return null;
    const after = snap(DB.days[date]);
    return {...result, undo() {
      changeDay(date, () => {
        const entry = day(date);
        if (JSON.stringify(snap(entry)) !== JSON.stringify(after)) throw Error('Эта запись времени уже изменилась.');
        if (before.log.length) (entry.cntLog ||= {})[key] = copy(before.log);
        else if (entry.cntLog) delete entry.cntLog[key];
        cntSet(entry,key,before.v);
      });
    }};
  }
  const clockMin = hm => { const [h,m] = String(hm).split(':').map(Number); return h*60+m; };
  const minClock = m => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m/60)).padStart(2,'0') + ':' + String(m%60).padStart(2,'0'); };
  // Убрать последнюю строку или все строки дня.
  function removeDuration(date, counter, all = false, id = null) {   // id — одна строка, на которую человек ответил
    return changeDuration(date, counter, (rows, total) => {
      if (!rows.length) return null;
      const at = id ? rows.findIndex(row => row.id === id) : rows.length - 1;
      if (at < 0) return null;
      const gone = all ? rows.splice(0) : rows.splice(at, 1);
      const removed = gone.reduce((sum,row) => sum + (row.m || 0),0);
      return {removed,total:all ? total - removed : total - removed};
    });
  }
  // «не 2 часа, а 3»: последняя строка с этим временем.
  function fixDuration(date, counter, from, to, id = null) {
    return changeDuration(date, counter, (rows, total) => {
      const index = rows.findLastIndex(row => row.m === from && (!id || row.id === id));
      if (index < 0) return null;
      const row = rows[index];
      row.m = to;
      if (row.s && row.e) row.e = minClock(clockMin(row.s) + to);
      return {total:total - from + to, id:row.id};
    });
  }

  // «Не с 9, а с 10» (Астамур, 05.12.2026): у одной строки дня меняются начало, конец и минуты; сумма — вместе с ними.
  function setSpan(date, counter, id, start, end) {
    const m = clockMin(end) - clockMin(start);
    if (!(m > 0)) throw Error('Конец получается раньше начала. Ничего не изменено.');
    return changeDuration(date, counter, (rows, total) => {
      const row = rows.find(r => r.id === id);
      if (!row) return null;
      const from = row.m || 0;
      row.m = m; row.s = start; row.e = end;
      return {total:total - from + m, from, to:m};
    });
  }
  function spansOf(date) {
    const entry = DB.days[date];
    return (DB.counters || []).flatMap(counter => cntLogOf(entry || {}, counter.k).map(row => ({counter, row:copy(row)})));
  }

  // Шаг 1 «шкалы нет в разделе» (Астамур, 03.12.2026): готовая шкала добавляется в раздел со всеми настройками,
  // как кнопка «Или взять готовую» в окне «Новая шкала». Отмена убирает её из раздела, если раздел не менялся.
  function addScale(sectionKey, metricKey) {
    const section = DB.sections.find(s => s.k === sectionKey), metric = DB.metrics.find(m => m.k === metricKey);
    if (!section || !metric) throw Error('Раздел или шкала не найдены.');
    if (!DayData.signedIn() || RO || DayData.outdated()) throw Error('Для изменения разделов нужен доступ к аккаунту в текущей версии Day.');
    if (section.scales?.includes(metricKey)) return {undo() {}};
    const before = copy(section.scales || []);
    section.scales = [...before, metricKey];
    const refresh = refreshScales;
    if (!saveNow()) { section.scales = before; throw Error('Не удалось сохранить раздел.'); }
    refresh();
    return {undo() {
      const live = DB.sections.find(s => s.k === sectionKey);
      if (!live || !same(live.scales, [...before, metricKey])) throw Error('Шкалы раздела уже изменились.');
      live.scales = before;
      if (!saveNow()) { live.scales = [...before, metricKey]; throw Error('Не удалось сохранить раздел.'); }
      refresh();
    }};
  }

  // Шаг 2 «шкалы нет совсем» (Астамур, 03.12.2026): новая шкала на тех же настройках, что окно «Новая шкала»:
  // spec = {t, kind:'step'|'smooth', lo, hi, good:'less'|'mid'|'more', mid}. Отмена убирает шкалу целиком, если её не отмечали.
  function createScale(sectionKey, spec) {
    const section = DB.sections.find(s => s.k === sectionKey);
    if (!section) throw Error('Раздел не найден.');
    if (!DayData.signedIn() || RO || DayData.outdated()) throw Error('Для изменения разделов нужен доступ к аккаунту в текущей версии Day.');
    const name = String(spec.t || '').trim();
    if (!name) throw Error('Нет названия шкалы.');
    if (DB.metrics.some(m => String(m.t).trim().toLowerCase() === name.toLowerCase())) throw Error('Шкала «' + name + '» уже есть.');
    const palette = typeof PALETTE !== 'undefined' ? PALETTE : ['#FFD166'];
    const metric = {k:'u' + Date.now(), t:name, built:false, c:palette[DB.metrics.length % palette.length]};
    metric.good = spec.good || 'more'; metric.neg = metric.good === 'less';
    if (metric.good === 'mid') metric.mid = typeof spec.mid === 'number' ? spec.mid : .5;
    if (spec.kind === 'step') { metric.lo = spec.lo; metric.hi = spec.hi; metric.w = Array(spec.hi - spec.lo + 1).fill(''); }
    else metric.w = (typeof DEFAULT_W !== 'undefined' ? DEFAULT_W : ['совсем нет','мало','средне','заметно','очень']).slice();
    const before = copy(section.scales || []);
    DB.metrics.push(metric);
    section.scales = [...before, metric.k];
    if (!saveNow()) {
      DB.metrics.splice(DB.metrics.indexOf(metric), 1); section.scales = before;
      throw Error('Не удалось сохранить шкалу.');
    }
    refreshScales();
    return {metric, undo() {
      const live = DB.sections.find(s => s.k === sectionKey), at = DB.metrics.findIndex(m => m.k === metric.k);
      if (!live || at < 0 || !same(live.scales, [...before, metric.k])) throw Error('Шкалы раздела уже изменились.');
      const used = Object.values(DB.days || {}).some(day => Object.values(day?.cp || {}).some(c => c && (Object.hasOwn(c, metric.k) || (c.log || []).some(x => x?.k === metric.k))));
      if (used) throw Error('Шкалу «' + name + '» уже отметили. Убрать её можно в настройках.');
      live.scales = before;
      DB.metrics.splice(at, 1);
      if (!saveNow()) { DB.metrics.splice(at, 0, metric); live.scales = [...before, metric.k]; throw Error('Не удалось сохранить раздел.'); }
      refreshScales();
    }};
  }

  // Развилка «тег или шкала» (Астамур, 03.12.2026): новый тег в раздел, как «＋ Тег» в настройках раздела.
  function createTag(sectionKey, name) {
    const section = DB.sections.find(s => s.k === sectionKey);
    if (!section) throw Error('Раздел не найден.');
    if (!DayData.signedIn() || RO || DayData.outdated()) throw Error('Для изменения разделов нужен доступ к аккаунту в текущей версии Day.');
    const t = String(name || '').trim().slice(0, 40);
    if (!t) throw Error('Нет названия тега.');
    const known = (DB.tags || []).find(x => x.toLowerCase() === t.toLowerCase()) || t;
    if ((section.tags || []).some(x => x.toLowerCase() === t.toLowerCase())) throw Error('Тег «' + known + '» в разделе уже есть.');
    const beforeTags = copy(DB.tags || []), before = copy(section.tags || []);
    if (!DB.tags.includes(known)) DB.tags.push(known);
    section.tags = [...before, known];
    if (!saveNow()) { DB.tags = beforeTags; section.tags = before; throw Error('Не удалось сохранить тег.'); }
    refreshScales();
    return {tag:known, section, undo() {
      const live = DB.sections.find(s => s.k === sectionKey);
      if (!live || !same(live.tags, [...before, known])) throw Error('Теги раздела уже изменились.');
      live.tags = before;
      if (!beforeTags.includes(known) && !DB.sections.some(s => s.tags?.includes(known))) DB.tags = DB.tags.filter(x => x !== known);
      if (!saveNow()) throw Error('Не удалось сохранить раздел.');
      refreshScales();
    }};
  }

  /* Поменять настройки из чата (шаг 1, Астамур, 04.12.2026). Снимок затронутых частей: отмена возвращает его,
     если с тех пор ничего не менялось. Прошлые отметки не удаляются. */
  function changeSettings(fields, change) {
    if (!DayData.signedIn() || RO || DayData.outdated()) throw Error('Для изменения настроек нужен доступ к аккаунту в текущей версии Day.');
    const now = DB.selfCare?.checkinSection;
    const take = () => ({...Object.fromEntries(fields.map(f => [f, DB[f] === undefined ? undefined : copy(DB[f])])), now:copy(now?.tags || [])});
    const put = snap => { for (const f of fields) { if (snap[f] === undefined) delete DB[f]; else DB[f] = copy(snap[f]); } if (now) now.tags = copy(snap.now); };
    const before = take();
    try { change(); if (!saveNow()) throw Error('Не удалось сохранить настройки.'); }
    catch (e) { put(before); throw e; }
    const after = take(), owner = DayData.account.current()?.uid;
    refreshScales();
    return {undo() {
      if (DayData.account.current()?.uid !== owner) throw Error('Эти настройки принадлежат другому аккаунту.');
      if (!same(take(), after)) throw Error('Настройки уже изменились. Поправь их на странице «Настройки».');
      put(before);
      if (!saveNow()) { put(after); throw Error('Не удалось сохранить настройки.'); }
      refreshScales();
    }};
  }
  const taken = name => {
    const x = String(name).trim().toLowerCase();
    return DB.metrics.some(m => String(m.t).trim().toLowerCase() === x) || (DB.tags || []).some(t => t.toLowerCase() === x);
  };
  function renameMetric(key, name) {
    const metric = DB.metrics.find(m => m.k === key);
    if (!metric) throw Error('Шкала не найдена.');
    if (taken(name)) throw Error('«' + name + '» уже есть.');
    return changeSettings(['metrics'], () => { DB.metrics.find(m => m.k === key).t = name; });
  }
  /* Новый счётчик (сколько раз) или тег с временем (сколько минут) из чата, как «＋» на главной (Астамур, 04.12.2026). */
  const redraw = () => {
    for (const name of ['renderTaps', 'renderCounters', 'renderDay', 'renderLinks']) {
      if (typeof globalThis[name] === 'function') try { globalThis[name](); } catch (e) { /* экран обновится при следующем открытии */ }
    }
  };
  function createCounter(kind, name) {
    const t = String(name || '').trim().slice(0, 40);
    if (!t) throw Error('Нет названия.');
    const field = kind === 'time' ? 'counters' : 'taps';
    if ((DB[field] || []).some(c => String(c.t).toLowerCase() === t.toLowerCase())) throw Error('«' + t + '» уже есть.');
    const counter = kind === 'time' ? {k:'n' + Date.now(), t, max:4} : {k:'p' + Date.now().toString(36), t, step:1};
    const receipt = changeSettings([field], () => { DB[field] = [...(DB[field] || []), counter]; });
    redraw();
    return {counter, undo() { receipt.undo(); redraw(); }};
  }
  /* Подписи шкалы (шаг 2, Астамур, 04.12.2026): отметка хранится числом, поэтому прошлые отметки не меняются. */
  function setLabels(key, labels) {
    if (!DB.metrics.some(m => m.k === key)) throw Error('Шкала не найдена.');
    return changeSettings(['metrics'], () => { DB.metrics.find(m => m.k === key).w = labels.slice(); });
  }
  // Тег хранится названием: переименование идёт по каталогу, разделам и всем записям, как в настройках Day.
  function renameTag(old, name) {
    if (taken(name)) throw Error('«' + name + '» уже есть.');
    const swap = obj => { if (obj && Object.hasOwn(obj, old)) { obj[name] = obj[old]; delete obj[old]; } };
    return changeSettings(['tags', 'sections', 'tagIc', 'days', 'doseNames', 'myWords', 'myWordsSeen'], () => {
      DB.tags = (DB.tags || []).map(t => t === old ? name : t);
      if (DB.doseNames) for (const k of Object.keys(DB.doseNames)) if (DB.doseNames[k] === old) DB.doseNames[k] = name;
      // Личные слова (more-words.js) идут за переименованным тегом.
      for (const box of [DB.myWords, DB.myWordsSeen]) if (box) for (const k of Object.keys(box)) {
        const v = box[k], list = Array.isArray(v) ? v : v?.tags;
        if (Array.isArray(list) && list.includes(old)) { const next = list.map(t => t === old ? name : t); if (Array.isArray(v)) box[k] = next; else v.tags = next; }
      }
      for (const s of DB.sections) if (s.tags) s.tags = s.tags.map(t => t === old ? name : t);
      const now = DB.selfCare?.checkinSection;
      if (now?.tags) now.tags = now.tags.map(t => t === old ? name : t);
      if (DB.tagIc) swap(DB.tagIc);
      for (const d of Object.values(DB.days || {})) {
        for (const c of Object.values(d?.cp || {})) { swap(c?.tags); swap(c?.tagAt); }
        for (const m of d?.care?.checkins || []) swap(m?.tags);
      }
    });
  }
  function dropScale(sectionKey, key) {
    return changeSettings(['sections'], () => {
      const s = DB.sections.find(x => x.k === sectionKey);
      if (!s?.scales?.includes(key)) throw Error('Шкалы в разделе уже нет.');
      s.scales = s.scales.filter(k => k !== key);
    });
  }
  // «Удалить шкалу совсем» (Астамур, 05.12.2026): шкала уходит из всех разделов, прошлые отметки остаются в Журнале.
  function dropScaleAll(key) {
    const from = DB.sections.filter(s => s.scales?.includes(key));
    if (!from.length) throw Error('Шкалы нет ни в одном разделе.');
    const receipt = changeSettings(['sections'], () => { for (const s of from) s.scales = s.scales.filter(k => k !== key); });
    return {...receipt, from:from.map(s => s.t)};
  }
  /* Отметки шкалы за все дни (Астамур, 05.12.2026): сколько и где. Закрытые замком дни не трогаем. */
  function scaleHistory(key) {
    let count = 0; const days = [], locked = [];
    for (const [d, e] of Object.entries(DB.days || {})) {
      let n = 0;
      for (const c of Object.values(e?.cp || {})) {
        if (!c) continue;
        if (Number.isFinite(c[key])) n++;
        n += (c.log || []).filter(x => x.k === key && Number.isFinite(x.v)).length;
      }
      for (const m of e?.care?.checkins || []) if (Number.isFinite(m.metricValues?.[key])) n++;
      if (!n) continue;
      if (e.locked) { locked.push(d); continue; }
      count += n; days.push(d);
    }
    return {count, days, locked};
  }
  /* Стереть все отметки шкалы из истории — только после вопроса с предупреждением. Теги, заметки, дневник не трогаем. */
  function eraseScaleHistory(key) {
    const {count, days} = scaleHistory(key);
    if (!days.length) throw Error('Отметок этой шкалы нет.');
    const before = Object.fromEntries(days.map(d => [d, copy(DB.days[d])]));
    changeDays(days, () => {
      for (const d of days) {
        const e = DB.days[d];
        for (const [k, c] of Object.entries(e.cp || {})) {
          if (!c) continue;
          delete c[key];
          if (c.at) { delete c.at[key]; if (!Object.keys(c.at).length) delete c.at; }
          if (c.log) { c.log = c.log.filter(x => x.k !== key); if (!c.log.length) delete c.log; }
          if (!meaningful(c) && !Object.values(c.tags || {}).some(Boolean) && !String(c.note || '').trim()) delete e.cp[k];
        }
        if (e.care?.checkins) e.care.checkins = e.care.checkins.filter(m => {
          if (m.metricValues) delete m.metricValues[key];
          if (m.metricDefs) delete m.metricDefs[key];
          return Object.keys(m.metricValues || {}).length || Object.values(m.tags || {}).some(Boolean) || String(m.note || '').trim();
        });
      }
    });
    refreshScales();
    const after = Object.fromEntries(days.map(d => [d, copy(DB.days[d])])), owner = DayData.account.current()?.uid;
    return {count, days:days.length, undo() {
      if (DayData.account.current()?.uid !== owner) throw Error('Эти записи принадлежат другому аккаунту.');
      changeDays(days, () => {
        if (days.some(d => !same(DB.days[d] || null, after[d] || null))) throw Error('Записи уже изменились после удаления. Отменить нельзя.');
        for (const d of days) DB.days[d] = copy(before[d]);
      });
      refreshScales();
    }};
  }
  function dropTag(sectionKey, tag) {
    return changeSettings(['sections'], () => {
      const s = DB.sections.find(x => x.k === sectionKey);
      if (!s?.tags?.includes(tag)) throw Error('Тега в разделе уже нет.');
      s.tags = s.tags.filter(t => t !== tag);
    });
  }

  /* «Выпил таблетку» → тег, который человек выбрал сам (Астамур, 18.12.2026). Ключ — слово фразы без окончания.
     Выбор лежит в настройках (doseNames) и действует, пока такой тег есть. */
  function doseName(key) {
    const tag = key && DB.doseNames && Object.hasOwn(DB.doseNames, key) ? DB.doseNames[key] : null;
    return typeof tag === 'string' && (DB.tags || []).includes(tag) ? tag : null;
  }
  // Теги, выбранные раньше на «таблетку», «принял» (19.12.2026): голое «Принял» спрашивает, если такой тег есть.
  function doseChosen() {
    return new Set(Object.values(DB.doseNames || {}).filter(t => typeof t === 'string' && (DB.tags || []).includes(t)));
  }
  function rememberDose(key, tag) {
    if (!key || !(DB.tags || []).includes(tag)) throw Error('Тега «' + tag + '» уже нет.');
    return changeSettings(['doseNames'], () => { DB.doseNames = {...(DB.doseNames || {}), [key]:tag}; });
  }
  function forgetDose(key) {
    if (!DB.doseNames || !Object.hasOwn(DB.doseNames, key)) return {undo() {}};
    return changeSettings(['doseNames'], () => {
      const next = {...DB.doseNames};
      delete next[key];
      if (Object.keys(next).length) DB.doseNames = next; else delete DB.doseNames;
    });
  }

  function refreshScales() {
    if (typeof renderSections === 'function') renderSections();
    if (typeof refreshRing === 'function') refreshRing();
    if (typeof renderTrends === 'function') renderTrends();
    if (typeof renderLinks === 'function') renderLinks();
    renderDay();
  }

  /* Личные слова человека (more-words.js): все правки — одним изменением настроек, с «Отменить». */
  function changeWords(change) { return changeSettings(['myWords', 'myWordsNo', 'myWordsSeen'], change); }
  return {available, sections, current, save, saveTags, changeWords, doseName, doseChosen, rememberDose, forgetDose, addScale, createScale, createTag, renameMetric, renameTag, setLabels, createCounter, dropScale, dropScaleAll, scaleHistory, eraseScaleHistory, dropTag, counters, addQuantity, addDuration, marksOf, allMarks, tagsOf, usualSection, removeTag, removeTap, removeDuration, fixDuration, setSpan, spansOf, removeMarks, moveMark, wipeWhat, wipeDay};
})();
