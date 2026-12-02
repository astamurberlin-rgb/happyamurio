(() => {
  const chat=document.querySelector('#day-chat');
  const thread=chat.querySelector('.dc-thread');
  const field=chat.querySelector('input');
  const send=chat.querySelector('[type=submit]');
  const clear=chat.querySelector('.dc-clear');
  let pending=null, turn=0, lastMark=null, saidDay=null;
  const copy=x=>JSON.parse(JSON.stringify(x));
  function bubble(content,mine=false){
    const box=document.createElement('div');box.className=mine?'dc-msg dc-mine':'dc-msg';box.textContent=content;
    thread.append(box);thread.scrollTop=thread.scrollHeight;return box;
  }
  function button(box,text,action){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=action;let group=box.querySelector('.dc-options');if(!group){group=document.createElement('div');group.className='dc-options';box.append(group);}group.append(b);thread.scrollTop=thread.scrollHeight;return b;
  }
  function ask(prompt, options) {
    const box = bubble(prompt);
    pending = options;
    const marker = turn;
    for (const opt of options) {
      button(box, opt.name, () => { if (marker === turn) submit(opt.name, opt); }).dataset.choice = '';
    }
  }

  function commit(context, rows) {
    const {date, section} = context;
    const receipt = DayChatMarks.save(date, section, rows, context.moment);
    if (receipt.moment) context.moment = receipt.moment;
    if (receipt.undo && rows.length === 1) lastMark = {date, key:rows[0].metric.k, section:section.k};
    const box = bubble((receipt.undo ? 'Сохранено' : 'Уже отмечено') + ' · ' + ruDate(date));
    for (const {metric, label} of rows) {
      const line = document.createElement('strong');
      line.textContent = section.t + ' → ' + metric.t + ' → ' + label;
      box.append(line);
    }
    if (receipt.undo) button(box, 'Отменить', () => {
      try {
        receipt.undo();
        box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + section.t;
        if (pending?.context === context) {
          pending = null;
          thread.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });
        }
      } catch (e) { bubble(e.message); }
    });
  }

  function offerNote(name, date, answer, done, prompt = 'В твоих разделах нет шкалы «' + name + '». Сохранить фразу в заметку дня?') {
    const owner = DayData.account.current()?.uid;
    ask(ruDate(date) + ' · ' + prompt, [
      {name:'В заметку дня',run:() => {
        if (owner !== DayData.account.current()?.uid) throw Error('Аккаунт изменился. Повтори фразу.');
        DayChatText.handle('Запиши в заметку дня ' + date + ': ' + answer, ask, bubble, null, null, button);
        done();
      }},
      {name:'Пропустить',run:() => { bubble('Фраза осталась в чате.'); done(); }}
    ]);
  }

  function choose(context, intents, done = () => {}) {
    const owner = DayData.account.current()?.uid;
    const groups = new Map(), questions = [];
    for (const intent of intents) {
      if (intent.unconfigured) { bubble('В профиле нет шкалы «' + intent.unconfigured + '».'); continue; }
      if (intent.missing) {
        bubble('В разделе «' + context.section.t + '» нет шкалы «' + intent.missing + '». Это ощущение осталось в чате.');
        continue;
      }
      if (!intent.options.length) continue;
      const keys = new Set(intent.options.map(o => o.metric.k));
      if (keys.size > 1) { questions.push(intent); continue; }
      const key = intent.options[0].metric.k;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(intent);
    }
    const ready = [];
    for (const group of groups.values()) {
      const precise = group.filter(i => i.options.length === 1 && !i.confirm && !i.needsValue);
      const options = [...new Map(group.flatMap(i => i.options).map(o => [o.value, o])).values()];
      if (precise.length && options.length === 1) ready.push(options[0]);
      else questions.push({options, confirm:group[0].confirm, needsValue:group.some(i=>i.needsValue), candidate:group.length===1?group[0].candidate:null, position:group[0].position, suggested:group[0].suggested});
    }
    if (ready.length) commit(context, ready);

    function next() {
      const intent = questions.shift();
      if (!intent) { done(); return; }
      const options = intent.options;
      const metrics = new Map(options.map(o => [o.metric.k, o.metric]));
      function show(prompt, actions) {
        ask(prompt, actions);
        pending.context = context;
      }
      function select(list) {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        if (list.length === 1 && !intent.needsValue) { commit(context, list); next(); return; }
        const prompt = ruDate(context.date) + ' · ' + context.section.t + '. Как отметить шкалу «' + list[0].metric.t + '»?';
        const actions = list.map(o => ({
          name:o.label, run:() => {
            if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
            commit(context, [o]); next();
          }
        }));
        const question = () => {
          show(prompt, actions);
          pending.retry = question;
        };
        const skip = {name:'Пропустить',run:() => { bubble('Отметка пропущена.'); next(); }};
        actions.push(skip);
        if (intent.candidate) {
          const proposed = list.findIndex(o => o.value === intent.candidate.value);
          if (proposed >= 0) {
            show('Под «на ' + intent.position + '» ты имеешь в виду «' + intent.candidate.label + '»?', [
              {name:'Да, ' + intent.candidate.label,run:actions[proposed].run},
              {name:'Выбрать другую подпись',run:question},
              {name:'Не записывать',run:skip.run}
            ]);
            return;
          }
        }
        if (intent.suggested) {
          const short = actions.filter(a=>intent.suggested.includes(a.name));
          if (short.length) {
            show('Как отметить энергию?', [...short,{name:'Другой уровень',run:question},skip]);
            return;
          }
        }
        question();
      }
      if (intent.confirm) {
        show(intent.confirm + ' Энергия пока не записана.', [
          {name:'Да', run:() => select(options)},
          {name:'Нет', run:() => { bubble('Энергию пропустил.'); next(); }}
        ]);
      } else if (metrics.size > 1) {
        show('Какую шкалу ты имеешь в виду?', [...metrics.values()].map(m => ({
          name:m.t, run:() => select(options.filter(o => o.metric.k === m.k))
        })));
      } else select(options);
    }
    next();
  }

  function chooseTags(date, result, sections) {
    const owner = DayData.account.current()?.uid;
    if (result.nameNeeded) {
      const scope = result.location ? [result.location] : sections;
      const targets = new Map();
      for (const s of scope) for (const tag of s.tags || []) {
        if (!targets.has(tag)) targets.set(tag, []);
        targets.get(tag).push({tag,section:s});
      }
      if (!targets.size) { bubble('В этом разделе нет настроенных тегов.'); return; }
      function use(choices) {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        chooseTags(date,{groups:[{choices}]},sections);
      }
      const skip = {name:'Пропустить',run:() => bubble('Галочка не поставлена.')};
      ask('Какое название у твоего тега для этого препарата?', [
        {name:'Выбрать тег',run:() => ask('Какой из своих тегов отметить?', [...targets].map(([name,choices]) => ({
          name,run:() => use(choices)
        })).concat([skip]))}, skip
      ]);
      pending.reply = text => {
        const matches = [...targets].filter(([tag]) => DaySpeech.clean(tag) === DaySpeech.clean(text));
        if (matches.length !== 1) return false;
        use(matches[0][1]);
        return true;
      };
      return;
    }
    if (result.prompt) { bubble(result.prompt); return; }
    if (result.unknown) { bubble('Не нашёл подходящий тег среди твоих. Фраза осталась в чате.'); return; }
    const picked = [];
    function next(index) {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      const group = result.groups[index];
      if (!group) {
        const rows = picked.filter((r,i) => !picked.slice(0,i).some(p => p.section.k === r.section.k && p.tag === r.tag));
        const receipt = DayChatMarks.saveTags(date,rows);
        const box = bubble((receipt.undo ? 'Отмечено' : 'Уже отмечено') + ' · ' + ruDate(date));
        for (const {section,tag} of rows) {
          const line=document.createElement('strong');
          line.textContent=section.t+' → '+tag;
          box.append(line);
        }
        if (receipt.undo) button(box,'Отменить',() => {
          try { receipt.undo(); box.textContent='Отменено · '+ruDate(date); }
          catch (e) { bubble(e.message); }
        });
        return;
      }
      const select = row => { picked.push(row); next(index+1); };
      const {choices} = group;
      if (choices.length === 1 && !group.confirm && !group.elsewhere) { select(choices[0]); return; }
      const sameTag = choices.every(r => r.tag === choices[0].tag);
      let prompt = sameTag && !group.confirm ? 'В каком разделе отметить «'+choices[0].tag+'»?' : 'Какой тег отметить?';
      if (group.elsewhere) prompt = 'В разделе «'+group.location.t+'» такого тега нет. Где отметить?';
      const options = choices.map(row => ({
        name:sameTag && (!group.confirm || group.elsewhere) ? row.section.t :
             choices.some(other => other!==row && other.tag===row.tag) ? row.section.t+' → '+row.tag : row.tag,
        run:() => select(row)
      }));
      ask(prompt, options.concat([{name:'Отмена',run:() => bubble('Галочки не поставлены.')}]));
    }
    next(0);
  }

  let lastCounter = null, chatSession = 0, savingQuantity = false;

  function routeQuantity(date, result, tag, sections, explicitDate, done = () => {}) {
    const owner = DayData.account.current()?.uid, session = chatSession;
    const active = () => owner === DayData.account.current()?.uid && session === chatSession;
    function select(list, action, askEvenIfAlone = false, prompt = result.prompt) {
      if (!active()) throw Error('Аккаунт изменился. Повтори фразу.');
      if (list.length === 1 && !askEvenIfAlone) return action(list[0]);
      const choices = list.map((c,i) => ({
        name:list.some(other => other !== c && other.t === c.t) ? c.t + ' (' + (i+1) + ')' : c.t,
        run:() => action(c)
      }));
      if (result.alternatives) choices.push({name:'Пропустить',run:() => { bubble('Счётчик остался прежним.'); done(); }});
      if (result.water) choices.push({name:'Отмена',run:() => { bubble('Счётчик остался прежним.'); done(); }});
      ask(prompt || 'Какой счётчик выбрать?',choices);
    }
    async function add(counter, count, day = date) {
      if (!active() || savingQuantity) return;
      savingQuantity = true;
      try {
        const receipt = await DayChatMarks.addQuantity(day,{...counter},count,owner);
        if (!active()) return;
        const reference = {key:counter.k,name:counter.t,date:day,owner};
        lastCounter = reference;
        const box = bubble('Сохранено · ' + ruDate(day));
        const line = document.createElement('strong');
        line.textContent = counter.t + ' +' + count + ' · стало ' + receipt.total;
        box.append(line);
        const undo = button(box,'Отменить',async () => {
          if (!active() || undo.disabled) return;
          undo.disabled = true;
          try {
            await receipt.undo();
            if (!active()) return;
            if (lastCounter === reference) lastCounter = null;
            box.textContent = 'Отменено · ' + ruDate(day) + ' · ' + counter.t + ' · осталось ' + tapTotal(DB.days[day],counter.k);
          } catch (e) { if (active()) { undo.disabled = false; bubble(e.message); } }
        });
      } catch (e) { if (active()) bubble(e.message + ' Фраза осталась в чате.'); }
      finally { if (session === chatSession) savingQuantity = false; }
      if (active()) done();
    }
    function waterStep(list, count, day, note = '') {
      if (!active()) throw Error('Аккаунт изменился. Повтори фразу.');
      if (!list.length) { lastCounter = null; bubble('На главной нет счётчика воды.'); done(); return; }
      if (count !== null && (!Number.isInteger(count) || count < 1 || count > 99)) {
        count = null;
        note = 'Можно добавить от 1 до 99. ';
      }
      if (list.length === 1) {
        const [counter] = list;
        if (count !== null) { add(counter,count,day); return; }
        const unit = DayScaleWords.quantity.water.amounts[DayQuantity.waterUnit(counter)];
        const prompt = unit ? 'Сколько ' + unit + ' воды?' : 'Сколько порций добавить к «' + counter.t + '»?';
        ask(note + prompt, [
          ...[1,2,3].map(n => ({name:String(n),run:() => add(counter,n,day)})),
          {name:'Отмена',run:() => { bubble('Счётчик остался прежним.'); done(); }}
        ]);
      } else {
        select(list,c => waterStep([c],count,day),true,note + 'В какой счётчик записать воду?');
      }
      pending.reply = text => {
        const next = DayQuantity.waterReply(text);
        if (!next) return false;
        const nextDay = next.dateHint ? spokenDate(next.dateHint) : day;
        resolveWater(next.unit, next.count ?? count, nextDay, list);
        return true;
      };
      pending.retry = () => waterStep(list,count,day);
    }
    function resolveWater(unit, count, day, list) {
      if (!unit) { waterStep(list,count,day); return; }
      // Ответ может уточнить или исправить выбор. Считаем лишь названную единицу.
      const matches = result.counters.filter(c => DayQuantity.waterUnit(c) === unit);
      if (matches.length) {
        const chosen = list.length === 1 && matches.includes(list[0]) ? list : matches;
        waterStep(chosen,count,day);
      } else waterStep(result.counters,null,day,'Такой единицы на главной нет. ');
    }
    if (result.waterVolume) {
      if (!result.counters.length) { bubble('На главной нет счётчика воды.'); done(); }
      else waterStep(result.counters,null,date,'Объём в литрах не определяет число порций. ');
    } else if (result.water) {
      resolveWater(result.water.unit,result.water.count,date,result.counters);
    } else if (result.units) {
      select(result.units, c => {
        ask('Сколько добавить к счётчику «' + c.t + '»? Ответь числом.', [
          ...[1,2,3].map(n => ({name:String(n),run:() => add(c,n)})),
          {name:'Отмена',run:() => { bubble('Счётчик остался прежним.'); done(); }}
        ]);
        pending.reply = text => {
          const n = DayQuantity.amountReply(text,c.t);
          if (n === null) return false;
          add(c,n); return true;
        };
      });
    } else if (result.pick) {
      const counters = DayChatMarks.counters();
      const last = result.again && lastCounter && lastCounter.owner === owner && counters.find(c => c.k === lastCounter.key && c.t === lastCounter.name);
      if (last) add(last,result.n,explicitDate ? date : lastCounter.date);
      else select(counters,c => add(c,result.n),true);
    } else if (result.matches) {
      const options = result.matches.map(m => m.counter);
      const apply = c => {
        if (!active()) throw Error('Аккаунт изменился. Повтори фразу.');
        if (result.total) {
          bubble(ruDate(date) + ' · ' + c.t + ': ' + tapTotal(DB.days[date],c.k));
          done();
        } else add(c,result.matches.find(m => m.counter === c).n);
      };
      if (!result.total && tag?.groups && !result.matches.some(m => m.explicit)) {
        ask('Что отметить?',[
          {name:'Прибавить к счётчику',run:() => select(options,apply,result.alternatives)},
          {name:'Поставить тег',run:() => { if (active()) chooseTags(date,tag,sections); }}
        ]);
      } else select(options,apply,result.alternatives);
    } else bubble('Не разобрал название счётчика или количество. Фраза осталась в чате.');
  }

  function choosePeriods(date, plans) {
    const owner = DayData.account.current()?.uid;
    const waiting = [];
    for (const plan of plans) {
      const row = plan.choices[0];
      if (plan.direct && row.intent.options?.length === 1 && !row.intent.confirm && !row.intent.needsValue) {
        commit({date,section:row.section},row.intent.options);
      } else waiting.push(plan);
    }
    function next() {
      if (owner !== DayData.account.current()?.uid) throw Error('Аккаунт изменился. Повтори фразу.');
      const plan = waiting.shift();
      if (!plan) return;
      const use = row => {
        if (owner !== DayData.account.current()?.uid) throw Error('Аккаунт изменился. Повтори фразу.');
        choose({date,section:row.section},[row.intent],next);
      };
      if (plan.direct) return use(plan.choices[0]);
      if (!plan.choices.length) {
        bubble('«' + plan.phrase + '» осталось в чате. На этот день нет раздела с подходящей шкалой.');
        return next();
      }
      ask('«' + plan.phrase + '» · В какой раздел записать?',plan.choices.map(row => ({
        name:row.section.t,run:() => use(row)
      })).concat([{name:'Пропустить',run:() => { bubble('Эта часть осталась в чате.'); next(); }}]));
    }
    next();
  }

  function spokenDate(hint, clock = new Date()) {
    const day = new Date(clock);
    if (hint === 'yesterday') day.setDate(day.getDate() - 1);
    return isoOf(day);
  }

  /* Поправка уже сохранённой записи: шкала, нажатие счётчика или тег.
     Бот меняет только найденную запись; две подходящие — вопрос; ни одной — новую сам не создаёт. */
  function editPhrase(answer) {
    const w = DayScaleWords, e = w.edit, clean = DaySpeech.clean;
    const raw = DaySpeech.repairDictation(answer, w);
    const swap = e.swap.exec(raw), oops = e.oops.test(raw);
    let text = clean(raw.replace(e.oops, ''));
    const verb = e.verbs.find(v => DaySpeech.has(text, v));
    const zero = e.zero.some(v => DaySpeech.has(text, v));
    const removing = zero || e.remove.some(v => DaySpeech.has(text, v));
    // «Прогулки не было» снимает тег. Про шкалу («сил не было») это не поправка.
    const absent = !removing && !swap && !oops && !verb && e.absent.some(v => DaySpeech.has(text, v));
    if (!swap && !oops && !verb && !removing && !absent) return false;
    const yesterday = e.yesterday.some(v => DaySpeech.has(text, v));
    const date = spokenDate(yesterday ? 'yesterday' : null);
    const dayName = yesterday ? 'Вчера' : 'Сегодня';
    text = DaySpeech.without(text, [...e.verbs, ...e.remove, ...e.zero, ...e.absent, ...e.yesterday, ...w.introductions]);
    const route = DaySpeech.target(text, DB.sections, w);
    if (route.targets.length > 1) return false;
    const place = route.targets[0] || null;
    text = route.text;
    const namesOf = m => [m.t, ...(w.metrics[m.k] || [])];
    const optionFor = (metric, phrase) => {
      const rest = DaySpeech.without(DaySpeech.without(phrase, namesOf(metric)), e.fillers);
      const options = DaySpeech.choices(metric);
      const exact = options.filter(o => [o.label, ...(w.labels[o.label] || [])].some(l => clean(l) === rest));
      if (exact.length === 1) return exact[0];
      const degree = w.degreeForms.find(forms => forms.includes(rest));
      const same = degree ? options.filter(o => degree.includes(clean(o.label))) : [];
      return same.length === 1 ? same[0] : null;
    };

    if (removing || absent) return removeByPhrase(text, date, dayName, absent, zero);

    let metric = null, option = null, from = null;
    if (swap) {
      const [was, now] = [clean(swap[1]), clean(swap[2])];
      const candidates = DB.metrics.filter(m => optionFor(m, was) && optionFor(m, now));
      const preferred = candidates.filter(m => m.k === lastMark?.key);
      const list = preferred.length ? preferred : candidates;
      if (list.length !== 1) return false;
      metric = list[0]; option = optionFor(metric, now); from = optionFor(metric, was);
    } else {
      const named = DB.metrics.filter(m => namesOf(m).some(n => DaySpeech.has(text, n)));
      if (named.length === 1) {
        metric = named[0]; option = optionFor(metric, text);
      } else if (!named.length) {
        const found = DB.metrics.map(m => optionFor(m, text)).filter(Boolean);
        const preferred = found.filter(o => o.metric.k === lastMark?.key);
        const list = preferred.length ? preferred : found;
        if (list.length === 1) { option = list[0]; metric = option.metric; }
      }
      if (!metric || !option) return false;
    }
    const live = DB.metrics.find(m => m.k === metric.k);
    option = {...option, metric:live};
    let marks = DayChatMarks.marksOf(date, live.k);
    if (place) marks = marks.filter(m => m.section.k === place.k);
    if (from) marks = marks.filter(m => m.value === from.value);
    if (marks.length > 1 && !place && lastMark?.date === date && lastMark.key === live.k) {
      const last = marks.filter(m => !m.moment && m.section.k === lastMark.section);
      if (swap && last.length === 1) marks = last;
    }
    const labelOf = value => DaySpeech.choices(live).find(o => o.value === value)?.label ?? String(value);
    if (!marks.length) {
      const where = place ? ' в разделе «' + place.t + '»' : '';
      ask(dayName + where + ' отметки «' + live.t + '» ещё нет. Отметить «' + option.label + '»?', [
        {name:'Отметить', run:() => processPhrase((yesterday ? 'вчера ' : '') + (place ? place.w || place.t : '') + ' ' + live.t + ' ' + option.label)},
        {name:'Не надо', run:() => bubble('Ничего не записал.')}
      ]);
      return true;
    }
    const moments = marks.filter(m => m.moment).length;
    const nameOf = m => m.section.t + (m.moment && moments > 1 ? ' ' + m.moment.time : '');
    const apply = mark => {
      if (mark.value === option.value) { bubble('Уже так и отмечено · ' + nameOf(mark) + ' → ' + live.t + ' → ' + option.label); return; }
      const receipt = DayChatMarks.save(date, mark.section, [option], mark.moment);
      if (!mark.moment) lastMark = {date, key:live.k, section:mark.section.k};
      const box = bubble('Исправлено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = nameOf(mark) + ' → ' + live.t + ': ' + labelOf(mark.value) + ' → ' + option.label;
      box.append(line);
      if (receipt.undo) button(box, 'Отменить', () => {
        try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + nameOf(mark); }
        catch (err) { bubble(err.message); }
      });
    };
    if (marks.length === 1) { apply(marks[0]); return true; }
    const owner = DayData.account.current()?.uid;
    ask('Какую поправить?', [...marks.map(mark => ({
      name:nameOf(mark) + ' · ' + labelOf(mark.value), run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        apply(mark);
      }
    })), {name:'Не надо', run:() => bubble('Ничего не поправил.')}]);
    return true;
  }

  function removeByPhrase(text, date, dayName, marksOnly = false, zero = false) {
    const e = DayScaleWords.edit, clean = DaySpeech.clean;
    const stem = word => word.length > 4 ? word.slice(0, -1) : word;
    const stems = phrase => clean(phrase).split(' ').filter(Boolean).map(stem);
    // «кофе минус два»: число — сколько убрать, а не часть названия.
    const tokens = clean(text).split(' ').filter(Boolean);
    const amounts = tokens.filter(t => !e.fillers.includes(t) && DayQuantity.number(t) > 0);
    const count = zero ? 'all' : amounts.length === 1 ? DayQuantity.number(amounts[0]) : 1;
    const wanted = stems(DaySpeech.without(DaySpeech.without(text, amounts), e.fillers));
    if (!wanted.length || amounts.length > 1) return false;
    const fits = name => { const own = stems(name); return wanted.every(s => own.includes(s)); };
    // «Кофе не было» без «убери» счётчик не трогает.
    const timed = marksOnly ? [] : DB.counters.filter(c => fits(c.t));
    const counters = marksOnly ? [] : DayChatMarks.counters().filter(c => fits(c.t));
    if (timed.length === 1 && !counters.length && !amounts.length) {
      const counter = timed[0];
      const receipt = DayChatMarks.removeDuration(date, counter, zero);
      if (!receipt) { bubble('«' + counter.t + '»: ' + dayName.toLowerCase() + ' нет записей времени.'); return true; }
      const box = bubble('Сохранено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = counter.t + ' −' + durRu(receipt.removed) + ' · всего ' + durRu(receipt.total);
      box.append(line);
      button(box, 'Отменить', () => {
        try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + counter.t; }
        catch (err) { bubble(err.message); }
      });
      return true;
    }
    if (counters.length === 1) {
      const counter = counters[0];
      const receipt = DayChatMarks.removeTap(date, counter, count);
      if (!receipt.undo) { bubble(dayName + ' «' + counter.t + '» ещё не отмечен.'); return true; }
      const box = bubble('Сохранено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = counter.t + ' −' + receipt.removed + ' · стало ' + receipt.total;
      box.append(line);
      button(box, 'Отменить', () => {
        try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + counter.t; }
        catch (err) { bubble(err.message); }
      });
      return true;
    }
    const exact = tag => { const own = stems(tag); return own.length === wanted.length && fits(tag); };
    const tags = DayChatMarks.tagsOf(date).filter(r => exact(r.tag));
    const configured = [...DayChatMarks.sections(date), DayChatMarks.current()].some(s => (s.tags || []).some(exact));
    if (!tags.length) {
      if (configured) { bubble(dayName + ' этот тег не отмечен.'); return true; }
      if (marksOnly) return false;
      if (DB.metrics.some(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => DaySpeech.has(text, n)))) {
        const box = bubble('Удаление отметки по сообщению пока недоступно. Свежую отметку можно отменить кнопкой рядом с ней.');
        button(box, 'Открыть журнал', () => go('trends'));
        return true;
      }
      return false;
    }
    const drop = row => {
      const receipt = DayChatMarks.removeTag(date, row);
      const box = bubble('Снято · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = row.section.t + ' → ' + row.tag;
      box.append(line);
      button(box, 'Отменить', () => {
        try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + row.tag; }
        catch (err) { bubble(err.message); }
      });
    };
    if (tags.length === 1) { drop(tags[0]); return true; }
    ask('Какой снять?', tags.map(row => ({name:row.section.t + ' → ' + row.tag, run:() => drop(row)})));
    return true;
  }

  /* «работал не 2 часа, а 3»: меняется последняя строка с этим временем за сегодня. */
  function fixDurationPhrase(answer) {
    const date = todayISO();
    const found = DayQuantity.durationSwap(answer, DB.counters, DayChatMarks.sections(date));
    if (!found) return false;
    const {counter, from, to} = found;
    const receipt = DayChatMarks.fixDuration(date, counter, from, to);
    if (!receipt) { bubble('«' + counter.t + '»: сегодня нет записи на ' + durRu(from) + '. Ничего не изменено.'); return true; }
    const box = bubble('Сохранено · ' + ruDate(date));
    const line = document.createElement('strong');
    line.textContent = counter.t + ': ' + durRu(from) + ' → ' + durRu(to) + ' · всего ' + durRu(receipt.total);
    box.append(line);
    button(box, 'Отменить', () => {
      try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + counter.t; }
      catch (err) { bubble(err.message); }
    });
    return true;
  }

  function processPhrase(answer, clock = new Date(), retry = null, done = () => {}, scalesOnly = false) {
    const original = answer;
    answer = DaySpeech.repairDictation(answer,DayScaleWords);
    const spoken = DaySpeech.clean(answer);
    if (/^не (?:записывай|запиши|отмечай|ставь)(?: |$)/u.test(spoken)) { bubble('Хорошо, ничего не записываю.'); done(); return; }
    if (/^(?:у (?:друга|подруги|него|нее)|он|она) /u.test(spoken)) { bubble('Понял, речь о другом человеке.'); done(); return; }
    if (/^завтра (?:я )?(?:хочу|собираюсь|планирую) |^(?:я )?(?:хочу|собираюсь|планирую) .+ завтра$/u.test(spoken)) { bubble('Понял, это план на завтра.'); done(); return; }
    const namedTags = [...DB.sections,DayChatMarks.current()].flatMap(s => (s.tags || []).map(tag => ({tag})));
    const counters = DayChatMarks.counters();
    const outsideTag = DayTagSpeech.outsideTagName(answer,namedTags);
    const dateText = DayQuantity.outsideName(outsideTag,counters);
    const hints = DaySpeech.dateHints(dateText, DayScaleWords);
    if (hints.length > 1 && DayScaleWords.uncertainDate.test(answer)) {
      const plain = answer.replace(DayScaleWords.uncertainDate, '');
      ask('За какой день поставить отметку?', ['Сегодня', 'Вчера'].map(name => ({
        name, run:() => processPhrase(name + ' ' + plain, new Date(clock))
      })));
      return;
    }
    if (hints.length > 1) {
      const parts = answer.split(DayScaleWords.join).filter(Boolean);
      const independent = !DayScaleWords.blocked.test(spoken) && parts.length > 1 && parts.every(part => {
        const dates = DaySpeech.dateHints(part, DayScaleWords);
        if (dates.length !== 1) return false;
        const options = DayChatMarks.sections(spokenDate(dates[0],clock));
        return !!DaySpeech.parse(part, options, DayChatMarks.current(), DB.metrics, DayScaleWords, {yesterday:dates[0]==='yesterday'}).intents?.length;
      });
      if (independent) {
        const next = () => parts.length ? processPhrase(parts.shift(),clock,null,next,true) : done();
        next();
        return;
      }
      bubble('Ты назвал два дня. Пришли отдельную фразу для каждого дня. Ничего не записано.');
      return;
    }
    const yesterday = hints.includes('yesterday');
    const date = spokenDate(hints[0],clock), sections = DayChatMarks.sections(date);
    const quantity = scalesOnly ? null : DayQuantity.read(answer,counters,sections);
    const continues = quantity?.pick && quantity.again && !hints.length &&
      lastCounter && lastCounter.owner === DayData.account.current()?.uid && counters.some(c => c.k === lastCounter.key && c.t === lastCounter.name);
    const message = DayChatMarks.available(continues ? lastCounter.date : date);
    if (message) { bubble(message + ' Фраза осталась в чате.'); done(); return; }

    const owner = DayData.account.current()?.uid;
    if (!scalesOnly && !DayScaleWords.tags.noFact.test(spoken)) {
      const drinks = DayQuantity.mixedDrinks(answer,counters,sections);
      if (drinks) {
        const [first,second] = drinks;
        function logDrink({result,dateHint}, next) {
          const day = spokenDate(dateHint,clock);
          const blocked = DayChatMarks.available(day);
          if (blocked) { bubble(ruDate(day) + ' · ' + blocked); next(); return; }
          routeQuantity(day,result,null,DayChatMarks.sections(day),!!dateHint,next);
        }
        logDrink(first,() => logDrink(second,done));
        return;
      }
      const durations = DayQuantity.duration(answer,DB.counters,sections);
      if (durations) {
        function saveDuration({counter,minutes,s,e}) {
          const receipt = DayChatMarks.addDuration(date,counter,minutes,owner,{s,e});
          const box = bubble('Сохранено · ' + ruDate(date));
          const line = document.createElement('strong');
          line.textContent = counter.t + ' +' + durRu(minutes) + (s ? ' (' + s + '–' + e + ')' : '') + ' · всего ' + durRu(receipt.total);
          box.append(line);
          button(box,'Отменить',() => {
            try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + counter.t; }
            catch (e) { bubble(e.message); }
          });
        }
        if (durations.length === 1) saveDuration(durations[0]);
        else ask('В какой счётчик записать время?',durations.map(item=>({name:item.counter.t,run:()=>saveDuration(item)})));
        return;
      }
      const activity = DayQuantity.missingActivity(answer,DB.counters,sections);
      if (activity) { offerNote(activity,date,original,done,'Тега с временем «' + activity + '» нет. В заметку дня?'); return; }
    }

    function offerSections(metricName, eligible, from = null) {
      const names = eligible.map(s => '«' + s.t + '»').join(', ');
      const prefix = from ? 'В разделе «' + from.t + '» нет шкалы «' + metricName + '». ' : '';
      const prompt = ruDate(date) + ' · ' + prefix + 'Шкала «' + metricName + '» есть здесь: ' + names + '. ' +
        (eligible.length === 1 ? 'Отметить там?' : 'Где отметить?');
      ask(prompt,eligible.map(s=>({name:s.t,run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        route(s);
      }})).concat([{name:'Не записывать',run:() => { bubble('Этот вариант пропущен.'); done(); } }]));
    }

    function route(selected = null) {
      const tag = selected || scalesOnly ? null : DayTagSpeech.parse(answer,sections,DayChatMarks.current());
      if (tag?.exact) {
        lastCounter = null;
        chooseTags(date,tag,sections);
        return;
      }
      const parsed = DaySpeech.parse(answer, sections, DayChatMarks.current(), DB.metrics, DayScaleWords, {yesterday, selected});
      if (!selected && quantity) {
        routeQuantity(date,quantity,tag,sections,hints.length > 0);
        return;
      }
      lastCounter = null;
      const unconfigured = parsed.unconfigured || parsed.intents?.find(intent=>intent.unconfigured)?.unconfigured;
      if (unconfigured) { offerNote(unconfigured,date,original,done); return; }
      const missing = !selected && parsed.intents?.length === 1 && parsed.intents[0].missingKey ? parsed.intents[0] : null;
      if (missing) {
        const eligible = yesterday ? sections : [...sections,DayChatMarks.current()];
        const alternatives = eligible.filter(s => s.k !== parsed.section.k && s.scales?.includes(missing.missingKey));
        if (alternatives.length) { offerSections(missing.missing,alternatives,parsed.section); return; }
        offerNote(missing.missing,date,original,done); return;
      }
      const plans = !selected && !tag?.groups && DaySpeech.periods(answer,sections,DB.metrics,DayScaleWords);
      if (plans) { choosePeriods(date,plans); return; }
      const hasTag = tag?.groups && (!parsed.intents || !tag.groups.every(g => g.confirm));
      // Неразобранный ответ на вопрос оставляет вопрос открытым. Отдельную
      // команду, распознанную отметку или явно названный день обрабатываем заново.
      if (retry && (!tag || tag.unknown) && !parsed.intents && !parsed.conflict && !parsed.needsSection &&
          !hints.length && !DayScaleWords.tags.commands.some(w => DaySpeech.has(DaySpeech.clean(answer),w))) {
        retry(); return;
      }
      if (tag && (hasTag || (!parsed.intents && !parsed.conflict && !parsed.needsSection))) {
        chooseTags(date,tag,sections);
      } else if (parsed.conflict) {
        bubble('Ты назвал несколько разделов. Пришли отдельную фразу для каждого. Ничего не записано.');
      } else if (parsed.needsSection) {
        const eligible = parsed.sectionChoices ?? sections;
        if (eligible.length && parsed.shortSectionQuestion) {
          const when = eligible.map(s=>s.w || s.t.toLocaleLowerCase('ru')).join(' или ');
          const older = date < spokenDate('yesterday') ? ruDate(date) + '. ' : '';
          ask(older + parsed.metricName + ' — ' + when + '?',eligible.map(s=>({name:s.t,run:() => {
            if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
            route(s);
          }})));
        } else if (eligible.length && parsed.metricName) offerSections(parsed.metricName,eligible);
        else if (eligible.length) ask(ruDate(date) + ' · В каком разделе отметить?', eligible.map(s => ({name:s.t, run:() => route(s)})));
        else bubble('Не нашёл раздел с этой шкалой. Ничего не записано.');
      } else if (parsed.section && parsed.intents) {
        choose({date, section:parsed.section}, copy(parsed.intents),done);
      } else if (!original.trim().endsWith('?') && original.trim().split(/\s+/u).length >= 3 &&
          !DayScaleWords.text.future.some(w => DaySpeech.has(DaySpeech.clean(original), w))) {
        // Рассказ без шкалы, тега и счётчика: предложить дневник, текст — слово в слово.
        const own = saidDay || original;
        ask('Записать это в дневник?', [
          {name:'Да',run:() => {
            if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
            DayChatText.diary(date,own,{ask,bubble,button});
            done();
          }},
          {name:'Нет',run:() => { bubble('Фраза осталась в чате.'); done(); }}
        ]);
      } else {
        bubble('Не разобрал, какую отметку поставить. Фраза осталась в чате.');
      }
    }
    if (spoken === 'голова болит') {
      const headache = DB.metrics.find(m=>['головная боль','голова болит'].includes(DaySpeech.clean(m.t)));
      if (!headache) { offerNote('Головная боль',date,original,done); return; }
      answer = headache.t;
    }
    if (/^(?:спал|спала) плохо$/u.test(spoken)) {
      const sleep = DB.metrics.find(m=>DaySpeech.clean(m.t)==='качество сна');
      if (!sleep) { offerNote('Качество сна',date,original,done); return; }
      answer = sleep.t + ' плохо';
    }
    if (/^(?:после обеда вырубило|вырубило после обеда)$/u.test(spoken)) {
      ask('Что было после обеда?', [
        {name:'Сонливость',run:() => processPhrase('Сонливость после обеда',clock,null,done,true)},
        {name:'Сон',run:() => offerNote('Качество сна',date,original,done)},
        {name:'Упадок сил',run:() => processPhrase('Энергия после обеда',clock,null,done,true)},
        {name:'Пропустить',run:() => { bubble('Фраза осталась в чате.'); done(); }}
      ]);
      return;
    }
    route();
  }

  function todayMarks(date, {metric,section:period}) {
    const entry = DB.days[date] || {};
    const sections = new Map();
    function group(key, title) {
      if (!sections.has(key)) sections.set(key,{title,scales:new Map(),tags:new Set()});
      return sections.get(key);
    }
    function scale(section, key, name, label, time, timestamp = 0) {
      if ((metric && metric.k !== key) || label == null || label === '') return;
      const clock = time || '';
      const old = section.scales.get(key);
      if (!old || clock > old.clock || (clock === old.clock && timestamp >= old.timestamp)) {
        section.scales.set(key,{name,label,clock,timestamp});
      }
    }
    function tags(section, values) {
      if (!metric) for (const [name,on] of Object.entries(values || {})) if (on) section.tags.add(name);
    }

    for (const section of DB.sections) {
      if (period && section.k !== period.k) continue;
      const saved = entry.cp?.[section.k];
      if (!saved) continue;
      const dest = group(section.k,section.t);
      for (const old of saved.log || []) {
        const m = DB.metrics.find(m=>m.k === old.k);
        if (m && Number.isFinite(old.v)) scale(dest,m.k,m.t,jWord(markM(m,date),old.v),old.t || saved.time,old.ms);
      }
      for (const m of scalesOf(section.k)) {
        const at = saved.at?.[m.k];
        if (Number.isFinite(saved[m.k])) scale(dest,m.k,m.t,jWord(markM(m,date),saved[m.k]),at?.t || saved.time,at?.ms);
      }
      tags(dest,saved.tags);
    }
    const now = DayChatMarks.current();
    if (!period || period.k === now.k) {
      const current = group(now.k,now.t);
      for (const row of entry.now || []) {
        if (row.k) {
          const definition = DB.metrics.find(m=>m.k === row.k || m.t === row.n);
          scale(current,definition?.k || row.k,row.n || definition?.t || row.k,row.w,row.t);
        } else if (row.g) tags(current,{[row.g]:true});
      }
    }
    for (const row of entry.care?.checkins || []) {
      const key = row.sectionKey || row.sourceSectionKey || now.k;
      if (period && key !== period.k) continue;
      const title = DB.sections.find(s=>s.k === key)?.t || row.sectionTitle || row.sourceSectionTitle || now.t;
      const dest = group(key,title);
      for (const [key,value] of Object.entries(row.metricValues || {})) {
        const m = row.metricDefs?.[key] || DB.metrics.find(metric => metric.k === key);
        if (Number.isFinite(value)) scale(dest,key,m?.t || key,m ? jWord(m,value) : String(value),row.time,row.createdAt);
      }
      const names = {feeling:'Самочувствие',joy:'Радость',strain:'Напряжение'};
      for (const [key,value] of Object.entries(row.values || {})) {
        if (Number.isFinite(value)) scale(dest,key,names[key] || key,String(value),row.time,row.createdAt);
      }
      tags(dest,row.tags);
    }

    const lines = [];
    const ordered = [sections.get(now.k), ...[...sections].filter(([key])=>key !== now.k).map(([,value])=>value)];
    for (const dest of ordered.filter(Boolean)) {
      const values = [...dest.scales.values()].map(({name,label})=>name.toLocaleLowerCase('ru') + ' — ' + label);
      values.push(...dest.tags);
      if (values.length) lines.push(dest.title + ': ' + values.join(', '));
    }
    if (!period && !metric) {
      for (const counter of DB.taps) {
        if (entry.taps?.[counter.k]?.length) lines.push(counter.t + ': ' + tapTotal(entry,counter.k));
      }
      if (DB.days[date]) for (const counter of DB.counters || []) {
        const minutes = cntVal({...entry,screen:entry.screen || {}},counter.k);
        if (Number.isFinite(minutes) && minutes > 0) lines.push(counter.t + ': ' + durRu(minutes));
      }
    }
    if (lines.length) return [ruDate(date),...lines].join('\n');
    if (metric || period) return ruDate(date) + '. Нет отметок' + (metric ? ' по шкале «'+metric.t+'»' : '') + (period ? ' в разделе «'+period.t+'»' : '') + '.';
    return 'За сегодня в журнале пока нет отметок';
  }

  function askMood(text, date) {
    const owner = DayData.account.current()?.uid;
    const current = DayChatMarks.current();
    const configured = [current,...DayChatMarks.sections(date)];
    const moodMetrics = DB.metrics.filter(m => m.k === 'mood' || DaySpeech.clean(m.t) === 'настроение');
    const mood = moodMetrics.find(m => configured.some(s=>s.scales?.includes(m.k)));
    const sections = configured.filter(s=>s.scales?.includes(mood?.k));
    const options = mood ? DaySpeech.choices(mood) : [];
    if (!sections.length || !options.length) {
      offerNote(mood?.t || 'Настроение',date,text,()=>{});
      return;
    }
    const skip = {name:'Не записывать',run:() => bubble('Отметка пропущена.')};
    ask('Да. Какое настроение?', [...options.map(option=>({
      name:option.label, run:() => {
        function save(section) {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          commit({date,section},[option]);
        }
        if (sections.length === 1 || sections[0].k === current.k) save(sections[0]);
        else ask('В каком разделе отметить настроение?', [...sections.map(section=>({name:section.t,run:()=>save(section)})),skip]);
      }
    })),skip]);
  }

  /* Другой день: фраза идёт прежним путём «вчера», но от сдвинутых часов, так что «вчера» значит названный день.
     Дневник и заметки получают дату своим форматом. */
  function otherDay(answer) {
    const found = DaySpeech.days(answer, DayScaleWords);
    if (!found.length) return null;
    const today = todayISO();
    const rest = list => [...list].reverse().reduce((text, f) => text.slice(0, f.start) + ' ' + text.slice(f.end), answer)
      .replace(/\s+(?:или|,)\s+/u, ' ').replace(/\s+/g, ' ').trim();
    const said = (f, iso) => {
      const text = answer.slice(0, f.start) + (iso === today ? 'сегодня' : 'вчера') + answer.slice(f.end);
      const clock = new Date(iso + 'T12:00:00');
      clock.setDate(clock.getDate() + 1);
      return {text, clock:iso === today ? new Date() : clock};
    };
    if (found.some(f => !f.iso)) return {message:'Такой даты нет. Фраза осталась в чате.'};
    if (found.length === 2 && /\sили\s/u.test(answer.slice(found[0].end, found[1].start))) {
      const plain = rest(found);
      return {choices:found.map(f => f.iso)
        .map(iso => ({iso, text:(iso === today ? 'сегодня ' : 'вчера ') + plain}))};
    }
    if (found.length > 1) return {message:'Ты назвал два дня. Пришли отдельную фразу для каждого дня. Ничего не записано.'};
    const [f] = found;
    if (f.iso > today) return {message:'Будущий день отметить нельзя. Фраза осталась в чате.'};
    return {...said(f, f.iso), iso:f.iso};
  }

  function onDay(iso, text) {
    const clock = new Date(iso + 'T12:00:00');
    clock.setDate(clock.getDate() + 1);
    processPhrase(text, iso === todayISO() ? new Date() : clock);
  }

  function submit(text, chosen = null) {
    const answer = text.trim();
    if (!answer || savingQuantity) return;
    const prior = pending;
    pending = null; turn++;
    thread.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });
    clear.hidden = false; field.value = ''; send.disabled = true;
    bubble(answer, true);
    let day = null;
    if (!chosen && !answer.endsWith('?') && !DayChatText.isCommand(answer)) {
      try { day = otherDay(answer); } catch (e) { day = null; }
    }
    if (day?.message) { bubble(day.message); return; }
    if (day?.choices) {
      ask('За какой день записать?', day.choices.map(c => ({name:ruDate(c.iso), run:() => onDay(c.iso, c.text)})));
      return;
    }
    try {
      if (DayChatText.handle(text,ask,bubble,prior,chosen,button)) { lastCounter=null; return; }
    } catch (e) { bubble(e.message); return; }
    if (DayScaleWords.distress.test(answer)) {
      bubble(DayScaleWords.help + ' Твои слова пока в чате.');
      return;
    }
    try {
      if (chosen && prior?.includes(chosen)) { chosen.run(); return; }
      if (day?.clock) {
        // Другой день идёт как «вчера»; в дневник уходят слова человека, а не подставленные.
        saidDay = answer;
        try { processPhrase(day.text, day.clock); } finally { saidDay = null; }
        return;
      }
      const spoken = DaySpeech.clean(answer);
      if (/^(?:что ты умеешь|помощь)$/u.test(spoken)) {
        const box = bubble('Могу отметить самочувствие, записать текст в дневник или показать сегодняшние отметки.');
        button(box,'Примеры фраз',() => go('day-chat-rules'));
        button(box,'Отметки за сегодня',() => submit('Покажи отметки за сегодня'));
        return;
      }
      if (/^(?:привет|здравствуй|добрый день)$/u.test(spoken)) { bubble('Привет! Расскажи, как ты. Например: «нет сил» или «выпил кофе».'); return; }
      if (/^(?:какая погода|какая сегодня погода|покажи погоду)$/u.test(spoken)) {
        bubble('Я помогаю вести дневник самочувствия. Погоду здесь посмотреть нельзя.');
        return;
      }
      if (/^(?:удали|удалить) последнюю (?:запись|отметку)$/u.test(spoken)) {
        const box = bubble('Удаление по сообщению пока недоступно. Свежую отметку можно отменить кнопкой рядом с ней.');
        button(box,'Открыть журнал',() => go('trends'));
        return;
      }
      if (!answer.endsWith('?') && fixDurationPhrase(answer)) return;
      if (!answer.endsWith('?') && editPhrase(answer)) return;
      if (spoken === 'ты можешь записать настроение') {
        askMood(text,todayISO());
        return;
      }
      const countDate = spokenDate(DaySpeech.dateHints(answer,DayScaleWords)[0]);
      const countSections = DayChatMarks.sections(countDate);
      const timed = DayQuantity.durationQuestion(answer,DB.counters);
      if (timed) {
        const minutes = cntVal(DB.days[countDate] || {},timed.k) || 0;
        bubble(ruDate(countDate) + ' · ' + timed.t + ': ' + (minutes ? durRu(minutes) : 'не отмечено'));
        return;
      }
      const count = DayQuantity.countQuestion(answer,DayChatMarks.counters(),countSections);
      if (count?.missingDrink) {
        bubble('На главной нет подходящего счётчика для «' + count.missingDrink + '».');
        return;
      }
      if (count) {
        routeQuantity(countDate,count,null,countSections,true);
        return;
      }
      const request = dayMarksQuestion(answer,DB.metrics,[...DB.sections,DayChatMarks.current()]);
      if (request) {
        const clock = new Date(), date = isoOf(clock), owner = DayData.account.current()?.uid;
        if (request.message) bubble(request.message);
        else if (request.week) {
          ask('За неделю пока не умею. Показать за сегодня?', [{name:'Показать за сегодня',run:() => {
            if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори вопрос.');
            bubble(todayMarks(date,request));
          }}]);
        } else if (request.choice) {
          const when = request.section.t === 'Утро' ? 'утреннюю отметку' : 'отметку в разделе «'+request.section.t+'»';
          function sameAccount(action) {
            if (DayData.account.current()?.uid === owner) action();
            else bubble('Аккаунт изменился. Повтори вопрос.');
          }
          ask('Посмотреть '+when+' или поставить новую?', [
            {name:'Посмотреть', run:() => sameAccount(() => bubble(todayMarks(date,request)))},
            {name:'Поставить новую', run:() => sameAccount(() => processPhrase(answer.replace(/\?+$/,''),clock))}
          ]);
        } else bubble(todayMarks(date,request));
        return;
      }
      const matches = (prior || []).filter(o => DaySpeech.clean(o.name) === DaySpeech.clean(answer));
      if (matches.length === 1) matches[0].run();
      else if (matches.length > 1) ask('Какой вариант выбрать?', matches);
      else if (!prior?.reply?.(answer)) processPhrase(answer,undefined,prior?.retry);
    } catch (e) { bubble(e.message + ' Фраза осталась в чате.'); }
  }
  chat.querySelector('form').onsubmit=e=>{e.preventDefault();submit(field.value);};
  field.oninput=()=>{send.disabled=!field.value.trim();};
  chat.querySelector('.dc-rules').onclick=()=>go('day-chat-rules');
  function greet(){bubble('Это публичная бета. Для пробы используй вымышленные фразы. Например: «Утром было хорошее настроение».');}
  function reset(){
    lastCounter=null;lastMark=null;chatSession++;savingQuantity=false;pending=null;turn++;thread.replaceChildren();field.value='';send.disabled=true;clear.hidden=true;
  }
  clear.onclick=()=>{
    const messages=Array.from(thread.children),question=pending,previousTurn=turn,previousCounter=lastCounter,previousSession=chatSession;
    if(savingQuantity)return;
    reset();greet();
    const clearedAt=turn;
    toast('Переписка очищена',()=>{
      if(turn!==clearedAt)return;
      turn=previousTurn;pending=question;lastCounter=previousCounter;chatSession=previousSession;thread.replaceChildren(...messages);
      clear.hidden=false;thread.scrollTop=thread.scrollHeight;
    });
  };
  // iOS может уменьшить только видимую область страницы при появлении клавиатуры.
  const viewport=window.visualViewport;
  function fitKeyboard(){
    const inset=viewport?.scale===1?Math.max(0,window.innerHeight-viewport.height-viewport.offsetTop):0;
    document.body.style.setProperty('--dc-keyboard',inset+'px');
  }
  function navigate(name,previous){
    const inChat=name==='day-chat',inRules=name==='day-chat-rules';
    document.body.classList.toggle('dc-writing',inChat);
    if(inChat){
      // После входа фокус мог прокрутить внешнюю страницу под закреплённым чатом.
      document.body.scrollTo(0,0);
      fitKeyboard();
      viewport?.addEventListener('resize',fitKeyboard);
      viewport?.addEventListener('scroll',fitKeyboard);
    }else if(previous==='day-chat'){
      viewport?.removeEventListener('resize',fitKeyboard);
      viewport?.removeEventListener('scroll',fitKeyboard);
      document.body.style.removeProperty('--dc-keyboard');
    }
    if(inChat||inRules){
      if(!thread.childElementCount)greet();
      if(inChat)thread.scrollTop=thread.scrollHeight;
    }else if(previous==='day-chat'||previous==='day-chat-rules'){
      reset();
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(chat.classList.contains('on'))go('day');
    else if(document.querySelector('[data-screen="day-chat-rules"].on'))go('day-chat');
  });
  window.DayScaleChat={navigate,focusInput(){field.focus();}};
})();
