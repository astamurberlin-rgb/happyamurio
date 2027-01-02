(() => {
  const chat=document.querySelector('#day-chat');
  const thread=chat.querySelector('.dc-thread');
  const field=chat.querySelector('textarea');   // строка ввода как в Meal: поле растёт с текстом (Астамур 21.12.2026)
  const send=chat.querySelector('[type=submit]');
  // Кнопки «Очистить» в шапке нет (21.12.2026, чат как в Meal): «Очистить переписку» — в выборе сообщений; прежний код пишет в заглушку.
  const clear={hidden:true};
  let pending=null, turn=0, lastMark=null, saidDay=null, lastSaved=null;
  let saidWhole=null;   // вся фраза человека, когда часть её уже записана, а остальное разбирается отдельно
  let saidPills=false;  // названо, сколько таблеток: строка под отметкой лекарства (28.12.2026)
  let saidLate=false;   // «вчера работал 8 часов, сейчас выпил кофе»: сегодняшнее сказано последним, и «нет, два» — о кофе
  // Раздел и день, из которых открыт чат (микрофон в открытом разделе, Астамур 03.12.2026): фраза без раздела и дня
  // пишется туда. Раздел, названный во фразе, главнее; шкалы в разделе нет — прежние правила.
  let home=null;
  DayLive.openDay.past=()=>!!home&&home.date!==todayISO();
  const copy=x=>JSON.parse(JSON.stringify(x));
  /* 16.12 (Астамур «Да, на языке фразы»): ответы и кнопки бота — на языке фразы человека. Написал по-русски —
     пузыри бота не переводятся, даже если экран на другом языке; остальной экран — на своём языке.
     Свои слова человека не переводятся никогда. Нажатие кнопки язык не меняет. */
  let ownRu=false;
  // Ответ на сообщение (Астамур 24.12.2026): quoted — цитата над полем, said — последняя фраза человека, noted — запись, у которой уже есть облачко.
  let quoted=null, said=null, noted=null;
  function bubble(content,mine=false,fromStart=false){
    const box=document.createElement('div');box.className=mine?'dc-msg dc-mine':'dc-msg';box.textContent=content;
    if(mine||ownRu)box.setAttribute('translate','no');
    thread.append(box);thread.scrollTop=thread.scrollHeight;if(fromStart)showStart(box);return box;
  }
  /* Длинный ответ помощи открывается с первой строки (28.12.2026): облачко выше видимой части переписки — она встаёт
     на его начало, остальное листается вниз. Облачко помещается — как раньше, виден конец переписки. Текст ответа прежний.
     last — до какого места должно поместиться: справка вместе с вопросом под ней (factAbove). spare — на сколько точек верх облачка
     может зайти в верхний отступ: первая строка и так видна, а кнопки под вопросом не уходят под поле ввода. */
  function showStart(box,last=box,spare=0){
    if(!box||typeof getComputedStyle!=='function')return;
    const cs=getComputedStyle(thread),top=parseFloat(cs.paddingTop)||0,room=thread.clientHeight-top-(parseFloat(cs.paddingBottom)||0);
    if(!(room>0)||!(last.offsetTop+last.offsetHeight-box.offsetTop>room+spare))return;
    stickToEnd=false;thread.scrollTop=box.offsetTop-top;
  }
  /* Подсказки ответа (Астамур, 21.12.2026, макеты «Чат Day · подсказки и отмена»): кнопки — пилюли-стекло 36 под облачком,
     не внутри него, строкой во всю ширину переписки по ширине текста; что не влезло — на новую строку. Нажал ответ —
     его пилюли уходят: выбор (data-choice) гаснет при следующей фразе, а если нажатие переписало облачко («Отменено …»),
     уходит вся строка. «Открыть …» и выгрузки остаются. */
  function button(box,text,action){
    const b=document.createElement('button');b.type='button';b.textContent=text;if(text==='Отменить')b.className='dc-undo';
    if(text==='Отменить'&&lastSaved&&lastSaved!==noted&&lastSaved.kind!=='text')keep(box,lastSaved);
    let group=box.dcOptions;
    if(!group){group=document.createElement('div');group.className='dc-options';box.dcOptions=group;box.after(group);}
    b.onclick=(...args)=>{
      const was=box.textContent,done=()=>{if(box.textContent===was)return;group.hidden=true;if(box.dcBack)box.dcBack();else if(box.dcSaved)box.dcSaved.gone=true;};
      const r=action(...args);
      if(r&&typeof r.then==='function')r.then(done,done);else done();
      return r;
    };
    group.append(b);thread.scrollTop=thread.scrollHeight;return b;
  }
  // Запись сменила другая (другая оценка, другой раздел): кнопки прежнего облачка уходят, чтобы «Отменить» не сработало второй раз.
  function replaced(box, text) { box.textContent = text; if (box.dcOptions) box.dcOptions.hidden = true; }
  function ask(prompt, options, lines = []) {
    const box = bubble(prompt);
    // Строки пояснения под вопросом, до кнопок (удалить шкалу: два варианта).
    for (const t of lines) { const line = document.createElement('strong'); line.textContent = t; box.append(line); }
    pending = options;
    options.prompt = prompt; options.lines = lines;   // повторить вопрос после дела, сказанного вместо ответа (live.js)
    // Вопрос помнит своё облачко, пилюли и фразу, после которой задан: на него можно ответить и позже, цитатой (24.12.2026).
    options.box = box; options.turn = turn; options.after = said; options.done = false; box.dcAsk = options;
    options.pills = options.map(opt => {
      const b = button(box, opt.name, () => { if (options.turn === turn) submit(opt.name, opt, false, {ask:options}); });
      b.dataset.choice = ''; return b;
    });
    return box;
  }
  /* Запись помнит облачко бота и фразу человека, из которой вышла. */
  function keep(box, item) {
    noted = item; box.dcSaved = item; delete box.dcBack;
    if (said) (said.dcItems ||= []).push(item);
  }
  /* 16.12 (Астамур «Да»): помощь — на языке фразы человека. Написал по-русски — пузырь не переводится, даже если экран на другом языке. */
  function ownLanguage(box, said) {
    if (box && /[А-Яа-яЁё]/u.test(String(said || ''))) box.setAttribute('translate', 'no');
    return box;
  }

  // Помощь при беде: текст по её виду, первые шаги, если о ней есть карточка, и где остались слова человека.
  const sayHelp = said => ownLanguage(bubble(DayScaleWords.helpFor(said) + '\n\nТвои слова пока в чате.', false, true), said);
  const inTrouble = said => DayScaleWords.inDistress(saidWhole || said);
  // Строка «Если кому-то плохо прямо сейчас…» под ответом, в котором бот фразу не понял. from — последний пузырь до неё.
  function painLine(said, from) {
    const line = globalThis.HappyKnow?.pain?.(said);
    if (!line) return;
    for (let box = thread.lastElementChild; box && box !== from; box = box.previousElementSibling)
      if (box.matches('.dc-msg:not(.dc-mine)') && DayScaleWords.lost.test(box.textContent)) { const end = atEnd(); box.append('\n\n' + line); if (end) thread.scrollTop = thread.scrollHeight; return; }
  }

  // Что значит число (отчёт проверки, 09.12.2026): «5 из 10», «−1 (от −2 до 2)», у подписанного деления — «5 · полон сил».
  function meaning(metric, label) {
    if (!Number.isInteger(metric.lo) || !Number.isInteger(metric.hi)) return label;
    const value = DaySpeech.choices(metric).find(o => o.label === label)?.value;
    const n = x => String(x).replace('-', '−');
    if (value == null) return label;
    if (label !== String(value)) return n(value) + ' · ' + label;
    return metric.lo >= 0 ? n(value) + ' из ' + metric.hi : n(value) + ' (от ' + n(metric.lo) + ' до ' + metric.hi + ')';
  }
  let savedTurn = -1, seenSaved = null, tapSame = null;   // tapSame — «нет, кофе в 8»: время этой записи, а не новая чашка
  function commit(context, rows) {
    const {date, section} = context;
    const momentWas = context.moment, receipt = DayChatMarks.save(date, section, rows, context.moment);
    if (receipt.moment) context.moment = receipt.moment;
    if (receipt.undo && rows.length === 1) lastMark = {date, key:rows[0].metric.k, section:section.k};
    if (receipt.undo) lastSaved = {kind:'marks', date, section, moment:receipt.moment ? copy(receipt.moment) : null,
      rows:rows.map(r => ({key:r.metric.k, value:r.value}))};
    const added = context.added;
    if (added) { context.added = null; context.addedNote = null; }
    const addedText = context.addedText;
    if (added) context.addedText = null;
    const box = bubble((added ? (addedText || 'Шкала «' + rows[0].metric.t + '» добавлена в «' + section.t + '».') + ' ' : '') +
      (receipt.undo ? 'Сохранено' : 'Уже отмечено') + ' · ' + ruDate(date));
    for (const {metric, label} of rows) {
      const line = document.createElement('strong');
      line.textContent = section.t + ' → ' + metric.t + ' → ' + meaning(metric, label);
      box.append(line);
    }
    if (receipt.undo) savedTurn = turn;
    const links = context.links;
    if (added) context.links = null;
    if (receipt.undo || added) button(box, 'Отменить', () => {
      try {
        receipt.undo?.(); context.moment = momentWas;   // на этот же вопрос можно ответить снова
        added?.undo();
        box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + section.t + (added ? (added.metric ? ' · шкала «' + added.metric.t + '» удалена' : ' · шкала убрана из раздела') : '');
        if (pending?.context === context) {
          pending = null;
          thread.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });
        }
      } catch (e) { bubble(e.message); }
    });
    // «Другая оценка» (отчёт проверки, 09.12.2026): все деления этой шкалы, выбранное заменяет отметку.
    if (receipt.undo && rows.length === 1 && !added) {
      const metric = rows[0].metric, B = DayScaleWords.more;
      button(box, B.other, () => {
        const old = box.dcSaved, choices = DaySpeech.choices(metric).filter(o => o.value !== rows[0].value);
        ask(B.otherPrompt.replace('%s', metric.t), choices.map(o => ({name:o.label, run:() => {
          try { receipt.undo(); } catch (e) { bubble(e.message); return; }
          replaced(box, 'Заменено · ' + ruDate(date) + ' · ' + section.t + ' → ' + metric.t);
          commit({date, section}, [o]);
          if (old && lastSaved !== old) { old.gone = true; old.next = lastSaved; }
        }})).concat([{name:B.keep, run:() => bubble(B.kept)}]));
        pending.level = {metric};
      });
    }
    // Раздел бот выбрал сам (Астамур, 24.12.2026): рядом с «Отменить» — остальные разделы с этой шкалой.
    if (context.others?.length && rows.length === 1 && !added) otherSection(box, context.others, s => {
      receipt.undo?.();
      replaced(box, 'Перенесено в «' + s.t + '» · ' + ruDate(date) + ' · ' + rows[0].metric.t);
      commit({date, section:s}, rows);
    });
    // После новой шкалы — куда идти дальше (сценарий Астамура, 03.12.2026).
    if (links && added) {
      button(box, 'Открыть настройки', () => { if (typeof go === 'function') go('sections'); });
      button(box, 'Открыть «' + section.t + '»', () => { if (typeof openSection === 'function') openSection(section.k); });
    }
  }

  /* Раздел не назван, а подходит несколько (Астамур, 24.12.2026: «записать самое вероятное, дать «Отменить» и другие варианты»).
     Привычный раздел человека, потом тот, что идёт сейчас, потом последний начавшийся, иначе первый. */
  function likelySection(what, date, list) {
    const usual = DayChatMarks.usualSection(what, date, list);
    if (usual) return usual;
    const all = DayChatMarks.sections(date).map(s => s.k), now = all.indexOf(nowSectionKey(todayISO(), DayChatMarks.sections(todayISO())));
    return list.find(s => all.indexOf(s.k) === now) || [...list].reverse().find(s => all.includes(s.k) && all.indexOf(s.k) <= now) || list[0];
  }
  function otherSection(box, list, move) {
    const W = DayScaleWords.likely, owner = DayData.account.current()?.uid;
    button(box, W.other, () => ask(W.which, list.map(s => ({name:s.t, run:() => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      try { move(s); } catch (e) { bubble(e.message); }
    }})).concat([{name:W.keep, run:() => bubble(W.kept)}])));
  }
  // Лекарства и добавки бот по догадке не отмечает: сначала вопрос (Астамур, 24.12.2026).
  const isMedicine = tag => DaySpeech.clean(tag).split(' ').some(w => DayScaleWords.tags.genericDose.includes(w) || (DayScaleWords.tags.medicine || []).some(m => w.startsWith(m))) || DayChatMarks.doseChosen().has(tag);

  function offerNote(name, date, answer, done, prompt = 'В твоих разделах нет шкалы «' + name + '». Сохранить фразу в заметку дня?', first = []) {
    const owner = DayData.account.current()?.uid;
    ask(ruDate(date) + ' · ' + prompt, [...first,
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
    const groups = new Map(), questions = [], missings = [];
    for (const intent of intents) {
      if (intent.unconfigured) { bubble('В профиле нет шкалы «' + intent.unconfigured + '».'); continue; }
      if (intent.missing) {
        if (intent.phrase && intent.missingKey && DB.sections.some(s => s.k === context.section.k) && !context.moment) { missings.push(intent); continue; }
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

    // Шкалы нет в этом разделе, остальное из фразы уже записано: предложить добавить её сюда (03.12.2026).
    function offerMissing(intent) {
      const {date, section} = context;
      const others = [...DayChatMarks.sections(date), ...(date === todayISO() ? [DayChatMarks.current()] : [])]
        .filter(s => s.k !== section.k && s.scales?.includes(intent.missingKey));
      const where = others.length ? 'Шкала «' + intent.missing + '» есть здесь: ' + others.map(s => '«' + s.t + '»').join(', ') + '. ' : '';
      const read = target => DaySpeech.parse(intent.phrase, DayChatMarks.sections(date), DayChatMarks.current(), DB.metrics, DayScaleWords, {selected:target}).intents;
      ask(ruDate(date) + ' · В разделе «' + section.t + '» нет шкалы «' + intent.missing + '». ' + where +
        (others.length ? 'Добавить её сюда или отметить там?' : 'Добавить её сюда?'),
        [{name:'Добавить в «' + section.t + '»',run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          const added = DayChatMarks.addScale(section.k, intent.missingKey);
          const live = DB.sections.find(s => s.k === section.k);
          choose({date, section:live, added, addedNote:'Шкала «' + intent.missing + '» добавлена в «' + section.t + '».'}, read(live) || [], next);
        }}].concat(others.map(s => ({name:s.t,run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          choose({date, section:s}, read(s) || [], next);
        }}))).concat([{name:'Не записывать',run:() => { bubble('Этот вариант пропущен.'); next(); }}]));
    }

    function next() {
      const intent = questions.shift();
      if (!intent) { const left = missings.shift(); if (left) offerMissing(left); else done(); return; }
      const options = intent.options;
      const metrics = new Map(options.map(o => [o.metric.k, o.metric]));
      function show(prompt, actions) {
        ask(prompt, actions);
        pending.context = context;
        // Ответ словом или числом («три», «нет, средне»): одна шкала — её подпись, кнопка для этого не нужна (levelSaid, 23.12.2026).
        if (metrics.size === 1) pending.level = {metric:[...metrics.values()][0], pick:o => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          commit(context, [o]); next();
        }, at:context.added ? null : (section, date) => {   // «нет, в обед», «нет, вчера»: этот вопрос и оставшиеся от той же фразы — о другом разделе и дне (noPlace)
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          const there = i => { const m = i.options[0].metric, here = i.options.filter(o => section.scales?.includes(o.metric.k)); return here.length ? {...i, options:here} : {missing:m.t, missingKey:m.k, phrase:m.t}; };
          choose({date, section}, [intent, ...questions.splice(0)].map(there), next);
        }};
      }
      function select(list) {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        if (list.length === 1 && !intent.needsValue) { commit(context, list); next(); return; }
        const prompt = (context.addedNote ? context.addedNote + ' ' : '') + (context.valuePrompt || ruDate(context.date) + ' · ' + context.section.t + '. Как отметить шкалу «' + list[0].metric.t + '»?');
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
          // «Энергия три» — деление по счёту: пишем сразу, рядом «Отменить» и «Другая оценка» (Астамур, 24.12.2026).
          if (proposed >= 0) { actions[proposed].run(); return; }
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

  /* Личные слова (more-words.js, схема Астамура 18–19.12.2026): фразу с «выпил», «принял», «отметь» бот не понял —
     спрашивает кнопками, какой тег (лекарства и теги идущей части дня первыми), отмечает и предлагает «Запомнить?».
     Второй такой же выбор подряд запоминается сам, с «Забыть». Общие слова («таблетку») не запоминаются. */
  function unknownTag(date, result, sections) {
    const said = result.said || '', W = typeof DayMyWords !== 'undefined' ? DayMyWords : null;
    const k = W && W.keyOf(said);
    const scope = result.location ? [result.location] : sections;
    const rows = scope.flatMap(s => (s.tags || []).map(tag => ({tag, section:s})));
    if (!k) { bubble('Не нашёл подходящий тег среди твоих. Фраза осталась в чате.'); return; }
    const nowKey = result.location ? null : nowSectionKey(date, sections);
    // «выпил вечерние таблетки»: кнопки — только теги-лекарства (Астамур, 21.12.2026). Подходящих тегов нет —
    // бот не показывает все подряд, а предлагает создать тег из сказанного, «да» или «нет» (его решение, 21.12.2026).
    const dose = DaySpeech.clean(said).split(' ').some(w => DayScaleWords.tags.genericDose.includes(w));
    const medWords = DayScaleWords.tags.medicine || [];
    const med = r => DaySpeech.clean(r.tag).split(' ').some(w => DayScaleWords.tags.genericDose.includes(w) || medWords.some(m => w.startsWith(m))) ? 1 : 0;
    const here = r => r.section.k === nowKey ? 1 : 0;
    const fit = dose ? rows.filter(r => med(r)) : [];
    if (!fit.length) { offerNewTag(date, result, sections, k, nowKey); return; }
    const order = fit.map((r, i) => ({r, i})).sort((a, b) => here(b.r) - here(a.r) || a.i - b.i).map(x => x.r);
    const targets = new Map();
    for (const r of order) { if (!targets.has(r.tag)) targets.set(r.tag, []); targets.get(r.tag).push(r); }
    const names = [...targets.keys()].slice(0, 6);
    const owner = DayData.account.current()?.uid;
    const pick = tag => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      let learn = null;
      try { learn = W.picked(said, [tag]); } catch (e) { learn = null; }
      W.remember(said, [tag]);
      const after = !learn ? null : learn.auto ? () => ({
        note:'Ты второй раз так выбираешь — запомнил: «' + learn.w + '» — это ' + W.quote(learn.tags) + '.',
        undo:() => { try { learn.undo(); } catch (e) { return null; } return 'Слово «' + learn.w + '» не запомнено.'; },
        box:box => button(box, 'Забыть', () => { try { learn.undo(); bubble('Забыл «' + learn.w + '». Отметка осталась.'); } catch (e) { bubble(e.message); } })
      }) : () => ({
        note:'Запомнить «' + learn.w + '» как ' + W.quote(learn.tags) + '?',
        box:box => {
          let done = false;
          const yes = () => { if (done) return; done = true; try { const memo = W.put(learn.key, learn.w, learn.tags);
            undoButton(bubble('Запомнил: «' + learn.w + '» — это ' + W.quote(learn.tags) + ', только для тебя. В следующий раз отмечу сразу.'), [memo], 'Отменено · слово не запомнено'); }
            catch (e) { bubble(e.message); } };
          const no = () => { if (done) return; done = true; try { W.refuse(learn.key, learn.w); } catch (e) {} bubble('Хорошо, «' + learn.w + '» не запоминаю.'); };
          button(box, 'Запомнить', yes);
          button(box, 'Не запоминать', no);
          const opts = [{name:'Запомнить', also:['да', 'запомни', 'ага'], run:yes}, {name:'Не запоминать', also:['нет', 'не надо'], run:no}];
          pending = opts;
        }
      });
      chooseTags(date, {groups:[{choices:targets.get(tag)}], badTime:result.badTime}, sections, after);
    };
    const day = date === todayISO() ? '' : ruDate(date) + ' · ';
    ask(day + (dose ? DayScaleWords.dose.which : 'Не понял, какой тег отметить. Выбери:'),
      names.map(name => ({name, run:() => pick(name)})).concat([{name:'Не отмечать', run:() => bubble('Хорошо, фраза осталась в чате.')}]));
    pending.reply = text => {
      const hit = names.filter(t => DaySpeech.clean(t) === DaySpeech.clean(text));
      if (hit.length !== 1) return false;
      pick(hit[0]);
      return true;
    };
  }

  // Подходящего тега нет: «Тега «Вечерние таблетки» нет. Создать и отметить?» — да / нет (Астамур, 21.12.2026).
  // Раздел — названный во фразе, иначе тот, что идёт сейчас, иначе первый.
  function offerNewTag(date, result, sections, k, nowKey) {
    // «выпил белую таблетку» → «Белая таблетка»: винительный падеж в именительный, только частые окончания.
    const base = k.w.split(' ').map(w => w.replace(/ую$/u, 'ая').replace(/юю$/u, 'яя').replace(/([бвгдзклмнпрстфхцчшщ])у$/u, '$1а')).join(' ');
    const name = (base.charAt(0).toLocaleUpperCase('ru') + base.slice(1)).slice(0, 40);
    // Пропуск, время, число или «его» — это не название тега: создавать не предлагаем (прогон 720 фраз, 21.12.2026).
    if (/(?:^|\s)(?:забыл\S*|пропустил\S*|его|ее|её|их|полчаса|час\S*|минут\S*|один|одна|одно|нормальн\S*|зачем|почему|отчего|сколько|когда|куда)(?=\s|$)/u.test(DaySpeech.clean(result.said || k.w))) {
      bubble('Не нашёл подходящий тег среди твоих. Фраза осталась в чате.'); return;
    }
    const section = result.location || sections.find(s => s.k === nowKey) || sections[0];
    if (!section) { bubble('Не нашёл подходящий тег среди твоих. Фраза осталась в чате.'); return; }
    const owner = DayData.account.current()?.uid;
    const day = date === todayISO() ? '' : ruDate(date) + ' · ';
    let done = false;
    const yes = () => {
      if (done) return; done = true;
      if (DayData.account.current()?.uid !== owner) { bubble('Аккаунт изменился. Повтори фразу.'); return; }
      let made, marked;
      try { made = DayChatMarks.createTag(section.k, name); } catch (e) { bubble(e.message); return; }
      const live = DB.sections.find(s => s.k === section.k) || section;
      try { marked = DayChatMarks.saveTags(date, [{section:live, tag:made.tag}]); }
      catch (e) { try { made.undo(); } catch (x) {} bubble(e.message); return; }
      const box = bubble('Отметка «' + made.tag + '» добавлена в «' + live.t + '» и поставлена · ' + ruDate(date));
      button(box, 'Отменить', () => {
        try { marked.undo?.(); made.undo(); box.textContent = 'Отменено · отметка «' + made.tag + '» убрана из «' + live.t + '»'; }
        catch (e) { bubble(e.message); }
      });
    };
    const no = () => { if (done) return; done = true; bubble('Хорошо, не создаю. Фраза осталась в чате.'); };
    ask(day + 'Тега «' + name + '» нет. Создать его в «' + section.t + '» и отметить?', [{name:'Да', run:yes}, {name:'Нет', run:no}]);
    pending.reply = text => {
      const t = DaySpeech.clean(text);
      if (['да','создай','создать','ага','давай'].includes(t)) { yes(); return true; }
      if (['нет','не надо','не создавай'].includes(t)) { no(); return true; }
      return false;
    };
  }

  // Единственный тег-препарат человека в этих разделах; нет или несколько разных — null.
  function doseTag(scope) {
    const rows = scope.flatMap(s => (s.tags || []).map(tag => ({tag, section:s})));
    const dose = DayTagSpeech.named(DayScaleWords.tags.genericDose[0], rows);
    return dose.length ? dose : null;
  }

  function chooseTags(date, result, sections, after = null) {
    const owner = DayData.account.current()?.uid;
    if (result.nameNeeded) {
      const D = DayScaleWords.dose, said = result.dose || null;
      const scope = result.location ? [result.location] : sections;
      const rowsOf = list => list.flatMap(s => (s.tags || []).map(tag => ({tag, section:s})));
      function mark(choices, wide, extra) {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        chooseTags(date,{groups:[wide ? {choices, elsewhere:true, location:result.location} : {choices}], badTime:result.badTime},sections,extra);
      }
      // Лекарства человека (Астамур, 19.12.2026) — теги-препараты по названию («Лекарство», «Таблетки»). Одно в части дня,
      // которая идёт сейчас (или в названном разделе), — отмечаем. Сейчас его нет, а на весь день оно одно — тоже; раздел назван,
      // а лекарство в другом — «Где отметить?». Несколько — вопрос, прошлый выбор первой кнопкой. Выбор сам ничего не отмечает.
      const last = said && DayChatMarks.doseName(said.key);
      const named = new Set(rowsOf(sections).filter(r => doseTag([{tags:[r.tag]}])).map(r => r.tag));
      const meds = list => rowsOf(list).filter(r => named.has(r.tag));
      const nowKey = result.location ? null : nowSectionKey(date, sections);
      const here = result.location ? meds(scope) : nowKey ? meds(sections.filter(s => s.k === nowKey)) : [];
      const pool = here.length ? here : meds(sections);
      let wide = !!result.location && !here.length && pool.length > 0;
      if (pool.length && pool.every(r => r.tag === pool[0].tag)) { mark(pool, wide); return; }
      // «Не понятно, какое именно лекарство»: кнопками — лекарства, а если их нет, теги раздела.
      let rows = pool.length ? pool : rowsOf(scope);
      if (!rows.length && result.location) { rows = rowsOf(sections); wide = true; }
      if (!rows.length) { bubble('В этом разделе нет настроенных тегов.'); return; }
      // Лекарств среди тегов нет: чужие теги кнопками не ставим, названное лекарство предлагаем создать (проба сайта 01.01.2027)
      const kinds = tag => DaySpeech.clean(tag).split(' ').some(w => DayScaleWords.tags.medicineKinds.some(m => w.startsWith(m)));
      const known = pool.length ? [] : rowsOf(sections).filter(r => isMedicine(r.tag) || kinds(r.tag));   // «Антидепрессант» — тоже лекарство: его кнопкой (02.01.2027)
      if (known.length) { rows = known; wide = !!result.location && !known.some(r => scope.some(x => x.k === r.section.k)); }
      // Названо лекарство, которого среди тегов нет: предлагаем создать
      const fresh = text => {
        const name = DaySpeech.without(DaySpeech.clean(text), ['это','был','была','было','выпил','выпила','принял','приняла','таблетку','лекарство','ну','просто']);
        if (!name || /\d|\?/u.test(text) || name.split(' ').length > 3 || /^(?:(?:да|нет|не|от|для|как|так|та|ту|тот|те|еще)(?: |$)|пропус|отмен|хватит|остав|никак|обычн|утренн|вечерн|дневн)/u.test(name) || /(?:^| )(?:болит|болел|болела|устал|устала|плохо|тошнит|кружится|(?:по|с|вы|про|при)?(?:гулял|спал|ходил|ездил|бегал|читал|работал|обедал|ужинал|завтракал)[аи]?|(?:по|съ)ел[аи]?|[а-я]+(?:лся|лась|лись))(?: |$)/u.test(name) || readable(text)) return false;
        offerNewTag(date, result, sections, {w:name}, nowSectionKey(date, sections)); return true;
      };
      if (!pool.length && !known.length) {
        ask((date === todayISO() ? '' : ruDate(date) + ' · ') + D.which, [{name:D.skip, run:() => bubble(D.left)}]);
        pending.reply = fresh;
        return;
      }
      const ordered = [...rows.filter(r => r.tag === last), ...rows.filter(r => r.tag !== last && named.has(r.tag)),
        ...rows.filter(r => r.tag !== last && !named.has(r.tag))];
      const targets = new Map();
      for (const r of ordered) {
        if (!targets.has(r.tag)) targets.set(r.tag, []);
        targets.get(r.tag).push(r);
      }
      // Выбор помнится только как прошлый — первой кнопкой в следующий раз; записывается после галочки.
      const pick = tag => mark(targets.get(tag), wide, said ? () => {
        try { const memo = DayChatMarks.rememberDose(said.key, tag); return {undo:() => { memo.undo(); return null; }}; }
        catch (e) { return null; }
      } : null);
      const day = date === todayISO() ? '' : ruDate(date) + ' · ';
      ask(day + D.which, [...targets.keys()].map(name => ({name, run:() => pick(name)}))
        .concat([{name:D.skip, run:() => bubble(D.left)}]));
      pending.reply = text => {
        const matches = [...targets.keys()].filter(tag => DaySpeech.clean(tag) === DaySpeech.clean(text));
        if (matches.length !== 1) return !!known.length && fresh(text);
        pick(matches[0]);
        return true;
      };
      return;
    }
    if (result.prompt) { bubble(result.prompt); return; }
    if (result.unknown) { unknownTag(date, result, sections); return; }
    const picked = [];
    let guessed = null;   // раздел тега бот выбрал сам: остальные — кнопкой «Другой раздел»
    function next(index) {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      const group = result.groups[index];
      if (!group) {
        const rows = picked.filter((r,i) => !picked.slice(0,i).some(p => p.section.k === r.section.k && p.tag === r.tag));
        const receipt = DayChatMarks.saveTags(date,rows);
        if (receipt.undo) lastSaved = {kind:'tags', date, rows:rows.map(({section,tag}) => ({section,tag}))};
        const more = after ? after() : null;   // запомненный выбор лекарства: строка под отметкой и что забыть при отмене
        const box = bubble((receipt.undo ? 'Отмечено' : 'Уже отмечено') + ' · ' + ruDate(date));
        const late = result.badTime ? DayScaleWords.tags.badTime.replace('%s', result.badTime) : null;
        const some = saidPills && rows.some(r => isMedicine(r.tag)) ? [DayLive.SAY.tablets] : [];   // «две таблетки»: число тег не хранит (28.12.2026)
        for (const text of [...rows.map(({section,tag}) => section.t+' → '+tag), ...(more?.note ? [more.note] : []), ...some, ...(late ? [late] : [])]) {
          const line=document.createElement('strong');
          line.textContent=text;
          box.append(line);
        }
        if (more?.box) more.box(box);   // личные слова: «Запомнить?» под отметкой (more-words.js)
        if (receipt.undo) button(box,'Отменить',() => {
          try {
            receipt.undo(); box.textContent='Отменено · '+ruDate(date);
            let note = null;
            try { note = more?.undo?.(); } catch (e) { note = null; }
            if (note) { const line=document.createElement('strong'); line.textContent=note; box.append(line); }
          }
          catch (e) { bubble(e.message); }
        });
        if (guessed && rows.length === 1) otherSection(box, guessed.map(r => r.section), s => {
          receipt.undo?.();
          replaced(box, 'Перенесено в «' + s.t + '» · ' + ruDate(date) + ' · ' + rows[0].tag);
          chooseTags(date, {groups:[{choices:[guessed.find(r => r.section.k === s.k)]}]}, sections);
        });
        return;
      }
      const select = row => { picked.push(row); next(index+1); };
      const {choices} = group;
      if (choices.length === 1 && !group.confirm && !group.elsewhere) { select(choices[0]); return; }
      const sameTag = choices.every(r => r.tag === choices[0].tag);
      // Как отмечал раньше (08.12.2026): тег в нескольких разделах, раздел не назван — в привычный.
      if (sameTag && !group.confirm && !group.elsewhere && !group.location) {
        const usual = DayChatMarks.usualSection({tag:choices[0].tag}, date, choices.map(r => r.section));
        const row = usual && choices.find(r => r.section.k === usual.k);
        if (row) { select(row); return; }
        if (!isMedicine(choices[0].tag)) {
          const near = likelySection({tag:choices[0].tag}, date, choices.map(r => r.section)), hit = choices.find(r => r.section.k === near.k);
          guessed = choices.filter(r => r !== hit); select(hit); return;
        }
      }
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

  let lastCounter = null, chatSession = 0, savingQuantity = false, savingDone = Promise.resolve();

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
      let finish; savingDone = new Promise(resolve => { finish = resolve; });
      try {
        const receipt = await DayChatMarks.addQuantity(day,{...counter},count,owner,result.at);
        if (!active()) return;
        const reference = {key:counter.k,name:counter.t,date:day,owner};
        lastCounter = reference;
        lastSaved = {kind:'tap', date:day, counter:{...counter}, count, said:count, total:receipt.total, ids:receipt.ids, at:receipt.at, named:!!result.at};
        const box = bubble('Сохранено · ' + ruDate(day));
        const line = document.createElement('strong');
        line.textContent = counter.t + ' +' + count + (result.at ? ' (' + result.at + ')' : '') + ' · стало ' + receipt.total;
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
      finally { if (session === chatSession) savingQuantity = false; finish(); }
      if (active()) done();
    }
    function waterStep(list, count, day, note = '') {
      if (!active()) throw Error('Аккаунт изменился. Повтори фразу.');
      if (!list.length) { lastCounter = null; toApp('meal', DayScaleWords.mealSport.water); done(); return; }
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
      if (!result.counters.length) { toApp('meal', DayScaleWords.mealSport.water); done(); }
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
          bubble((date === todayISO() ? '' : ruDate(date) + ' · ') + c.t + ': ' + tapTotal(DB.days[date],c.k));
          done();
        } else add(c,result.matches.find(m => m.counter === c).n);
      };
      if (!result.total && tag?.groups && !result.matches.some(m => m.explicit)) {
        ask('Что отметить?',[
          {name:'Прибавить к счётчику',run:() => select(options,apply,result.alternatives)},
          {name:'Поставить тег',run:() => { if (active()) { chooseTags(date,tag,sections); done(); } }}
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
      // Раздел части не ясен — самый вероятный, остальные кнопкой «Другой раздел» (Астамур, 24.12.2026).
      const list = plan.choices.map(row => row.section), key = plan.choices[0].intent.options?.[0]?.metric.k;
      const near = likelySection({key}, date, list), hit = plan.choices.find(row => row.section.k === near.k);
      choose({date,section:near,others:list.filter(s => s.k !== near.k)},[hit.intent],next);
    }
    next();
  }

  function spokenDate(hint, clock = new Date()) {
    const day = new Date(clock);
    if (hint === 'yesterday') day.setDate(day.getDate() - 1);
    return isoOf(day);
  }

  // Деление шкалы, названное своей подписью или словом той же степени.
  const namesOf = m => [m.t, ...(DayScaleWords.metrics[m.k] || [])];
  const optionFor = (metric, phrase) => {
    const rest = DaySpeech.without(DaySpeech.without(phrase, namesOf(metric)), DayScaleWords.edit.fillers);
    const options = DaySpeech.choices(metric);
    const exact = options.filter(o => [o.label, ...(DayScaleWords.labels[o.label] || [])].some(l => DaySpeech.clean(l) === rest));
    if (exact.length === 1) return exact[0];
    const degree = DayScaleWords.degreeForms.find(forms => forms.includes(rest));
    const same = degree ? options.filter(o => degree.includes(DaySpeech.clean(o.label))) : [];
    return same.length === 1 ? same[0] : null;
  };
  /* Поправка уже сохранённой записи: шкала, нажатие счётчика или тег.
     Бот меняет только найденную запись; две подходящие — вопрос; ни одной — новую сам не создаёт. */
  function justMarked(date, key) {
    return lastSaved?.kind === 'marks' && lastSaved.date === date && turn - savedTurn <= 3 && lastSaved.rows?.some(r => r.key === key) && fresh(lastSaved);
  }
  /* Оценка словом или числом у этой шкалы: «три», «нет, средне», «наверное, двойка» (DayLive.level, перепроверка 23.12.2026). */
  function levelOf(metric, answer) {
    const w = DayScaleWords, clean = DaySpeech.clean, options = DaySpeech.choices(metric);
    const n = DayLive.level(DaySpeech.repairDictation(answer, w), options.map(o => [o.label, ...(w.labels[o.label] || []), ...(w.degreeForms.find(f => f.includes(clean(o.label))) || [])].map(clean)),
      {names:[metric.t, ...(w.metrics[metric.k] || [])].map(clean), numbers:w.ordinals, first:Number.isInteger(metric.lo) ? metric.lo : 1});
    return n === 'skip' ? n : options[n] || null;
  }
  // Есть ли во фразе своя отметка, счётчик, вопрос или просьба: иначе остаток ответа не разбираем и вопросом не мучаем.
  function readable(text) {
    const date = todayISO(), sections = DayChatMarks.sections(date), current = DayChatMarks.current();
    return /\?\s*$/u.test(text) || !!DayLive.first(text) || text.split(DayScaleWords.join).map(p => p.trim()).filter(Boolean).some(p => mixedPart(p, null, sections, current, false) || countPart(p, date, sections));
  }
  /* «Помедитировал десять минут, тревога три» (проба сайта 01.01.2027): шкала записана, а дело рядом терялось молча. Понятное боту он разбирает следом,
     об остальном говорит, что не разобрал. */
  // Дело рядом со шкалой, о котором спросит besideScale; остальное спрашивает разбор частей
  const besideDid = did => /(?:^| )(?:[а-я]{3,}(?:л|ла|ли|лся|лась)|зарядка|медитация|йога|душ|растяжка|дыхание|упражнения)(?= |$)/u.test(did) && !/(?:^| )(?:был[аои]?|стал[аои]?|снизил\S*|не|\S*устал\S*|спал\S*|выспал\S*|проснул\S*|встал\S*|поел\S*|съел\S*|\S*ужинал\S*|\S*обедал\S*|\S*завтракал\S*|перекусил\S*)(?= |$)/u.test(did);
  function besideScale(answer, before) {
    if (!lastSaved || lastSaved === before || DayLive.asks(answer)) return false;
    // «Утром тревога была 4, сейчас 2»: утреннее записано, вторая оценка той же шкалы за тот же день — отдельно
    // Шкала в обеих частях одна и та же: «встал в 7, сейчас энергия 3» записано целиком, второй раз не отправляем
    const both = /(?:^|\s)([а-яё]+) (?:был[ао]? )?([1-5]), (сейчас \1(?: ([1-5]))?)[.!]?$/iu.exec(DayLive.reword(answer));
    if (both && (both[2] !== both[4] || /утр|дн[её]м|вечер|ноч|обед/iu.test(answer)) && !/(?:вчера|понедельник|вторник|сред[ау]|четверг|пятниц|суббот|воскресень|назад|\d\s+(?:январ|феврал|март|апрел|ма[яй]|июн|июл|август|сентябр|октябр|ноябр|декабр))/iu.test(answer)) { submit('в разделе ' + both[3], null, false, SHOWN); return true; }
    // «Вчера тревога была 5, сейчас прошла»: вчерашняя записана, о «Сейчас» спрашиваем отдельно
    const eased = /(?:вчера|позавчера).*?(?<![а-яё])(тревог[аи]|тревожность)\s.*[1-5а-яё][\s,]+(?:а\s+|но\s+)?(?:сейчас|теперь)\s+(?:(?:уже|совсем|почти|вроде|меня)\s+)*(?:прошл[ао]|ушл[ао]|отпустил[ао]|стихл[ао]|спал[ао]|исчезл[ао])\s*[.!]?$/iu.exec(saidWhole || answer);
    if (eased) { submit('сейчас тревога', null, false, SHOWN); return true; }
    const ONE = '(?:тревог|тревожност|энерги|мотиваци)[а-яё]*\\s+(?:(?:на|сейчас|теперь|стал[аои]?)\\s+)?(?:[1-5]|один|одна|два|две|три|четыре|пять|единичк[ауе]|единиц[ауе])(?:\\s+из\\s+(?:5|пяти))?';
    const line = answer.trim(), SCALES = ONE + '(?:\\s*,\\s*(?:а\\s+|и\\s+)?' + ONE + ')*';
    const m = new RegExp('^([^,]{4,}),\\s*(?:и\\s+|а\\s+)?' + SCALES + '\\s*[.!]?$', 'iu').exec(line) || new RegExp('^' + SCALES + ',\\s*(?:и\\s+|а\\s+|потом\\s+)?([^,]{4,}?)\\s*[.!]?$', 'iu').exec(line);
    if (!m) return false;
    const did = DaySpeech.without(DaySpeech.clean(m[1]), ['сейчас','сегодня','вчера','утром','днем','вечером','ночью','уже','потом','вот','ну','так','в общем','короче','итак']);
    if (!besideDid(did)) return false;
    const said = DayLive.first(m[1]), timed = said?.kind === 'timed';
    // «Работал три часа, тревога четыре»: часы уже записаны вместе со шкалой, второй раз не отправляем
    if (timed ? countPart(m[1], todayISO(), DayChatMarks.sections(todayISO())) : readable(m[1]) || ownMark(m[1]) || missedPill(m[1], m[1], todayISO(), false) || missedPart(m[1], m[1], todayISO(), false)) return false;   // «забыл выпить таблетку» уже в заметке дня, «пропустил тренировку» — «не отмечаю»
    if (timed) submit(m[1], null, false, SHOWN);
    else if (!/в дневник\?/u.test(pending?.prompt || '')) offerRest(saidWhole || answer);   // «мама звонила, тревога 4»: разбор частей уже спросил
    return true;
  }
  function offerRest(text) {
    const owner = DayData.account.current()?.uid;
    ask(DayScaleWords.mixed.rest, [{name:'Да', run:() => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      DayChatText.diary(todayISO(), text, {ask, bubble, button});
    }}, {name:'Нет', run:() => bubble('Фраза осталась в чате.')}]);
  }
  const PART = /\s*[,;.]\s+/u, MORE_SAID = /^(?:а|и|но|да|ещё|еще)(?:\s+(?:ещё|еще))?\s+/iu;
  // «Да, и выпил кофе», «нет, выпил кофе» на вопрос с кнопками: сначала ответ на него, потом названное дальше. Раньше «да» терялось.
  function yesAnd(prior, answer) {
    const names = prior.map(o => o.name), [head, ...tail] = answer.split(PART), rest = tail.join(', ').replace(MORE_SAID, '');
    // Вопрос, где ждут название или выбор, — только если на нём есть кнопка «Да».
    if (!rest || !/^(?:да|ага|угу|верно|точно|нет|не надо)$/iu.test(head) || ((prior.reply || prior.flow) && !names.includes('Да'))) return false;
    const n = DayLive.yesNo(answer, names, prior.prompt) === null && readable(rest) ? DayLive.yesNo(head, names, prior.prompt) : null;
    // «Создать новую отметку» спросит название — остальное попало бы туда.
    if (!Number.isInteger(n) || !/^(?:да(?:$|[\s,])|нет|не |отметить$|записать$|пропустить$|создать «)/iu.test(names[n])) return false;
    accept(prior, () => { prior[n].run(); }); sayRest(rest, prior); return true;
  }
  // Ответ на вопрос о шкале. «Не знаю» — кнопка «Пропустить».
  function levelSaid(prior, answer) {
    const said = levelOf(prior.level.metric, answer);
    if (!said) {
      // «Бодро, тревога слегка», «четыре, выпил кофе»: первая часть — ответ, остальное — своя фраза. Раньше терялось и то и другое.
      const parts = answer.split(PART), restOf = i => parts.slice(i).join(', ').replace(MORE_SAID, '');
      // «Нет, тревога слегка» на вопрос об энергии — не поправка, а другая отметка.
      if (parts.length > 1 && /^(?:нет|не то|не это|не надо)$/iu.test(parts[0]) && readable(restOf(1))) { sayRest(restOf(1), prior); return true; }
      if (yesAnd(prior, answer)) return true;
      for (let i = 1; i < parts.length; i++) {
        const text = parts.slice(0, i).join(', '), head = levelOf(prior.level.metric, text), rest = restOf(i);
        if (!head || head === 'skip') continue;
        const more = levelOf(prior.level.metric, rest);
        if (more && more !== 'skip') {   // «средне, точнее бодро» — последнее; «средне, бодро» — неясно, вопрос остаётся
          if (DayScaleWords.edit.again.test(rest)) return levelSaid(prior, rest);
          LIVE_API.again(prior); return true;
        }
        if (/^\d/u.test(rest) || !levelSaid(prior, text)) return false;
        if (readable(rest)) sayRest(rest, prior);
        else if (rest.split(/\s+/u).length >= 3) offerRest(answer);
        return true;
      }
      return false;
    }
    const {pick} = prior.level, name = said === 'skip' ? null : said.label;
    const hit = name === null ? prior.find(o => ['Пропустить','Не записывать','Не надо',DayScaleWords.more.keep].includes(o.name)) : pick ? {run:() => pick(said)} : prior.find(o => o.name === name);
    if (!hit) return false;
    accept(prior, () => { hit.run(); }); return true;
  }
  // «Нет, три», «исправь на двойку», «точнее бодро» сразу после отметки — о ней. Подпись без слова поправки («бодро») разбирают правила ниже.
  function levelFix(answer) {
    if (lastSaved?.kind !== 'marks' || lastSaved.rows?.length !== 1 || !fresh(lastSaved) || turn - savedTurn > 3) return false;
    const {date, section, moment} = lastSaved, live = DB.metrics.find(m => m.k === lastSaved.rows[0].key);
    answer = answer.trim().replace(/^(?:(?:нет|ой),?\s+)?(?:ошиб(?:ся|лась)|на самом деле|вообще-то)[\s,]+(?=\S+$)/iu, 'нет, ').replace(/^(\S+),?\s+а\s+не\s+\S+$/iu, 'нет, $1');   // «ошибся, 2», «2, а не 4» (Пр179)
    // «Вчера тревога 4», следом «а сейчас 2», «а сегодня утром 2»: это вторая оценка, вчерашнюю и утреннюю не трогаем (Пр152)
    const other = live && /^(?:(?:а|ну|но|и)\s+)?((?:вот\s+)?(?:сейчас|щас|теперь|сегодня|вчера|позавчера)(?:\s+(?:утром|дн[её]м|в обед|вечером|ночью))?)(?:\s+(?:уже|стало|стала|где-то|примерно))*\s+(.+)$/iu.exec(answer.trim()), next = other && levelOf(live, other[2]);
    const past = other && /вчера/iu.test(other[1]);
    if (next && next !== 'skip' && (past ? date !== dayIn(other[1]).iso : date !== todayISO() || !/сегодня/iu.test(other[1]) && (moment || section.k !== DayChatMarks.current().k) || /\s(?:утром|дн|в обед|вечером|ночью)/iu.test(other[1]))) {
      submit(other[1].replace(/^вот\s+/iu, '').replace(/^(?:теперь|щас)/iu, 'сейчас') + ' ' + live.t + ' ' + (next.label.includes(' ') ? DaySpeech.choices(live).findIndex(o => o.label === next.label) + (Number.isInteger(live.lo) ? live.lo : 1) : next.label), null, false, SHOWN); return true;   // «скорее лёгкий» словом читался как «лёгкий»
    }
    const option = live && levelOf(live, answer);
    if (!option || option === 'skip') return false;
    const said = DaySpeech.clean(answer), bareNumber = DayQuantity.number(said) !== null || DayScaleWords.ordinals.some(f => f.includes(said));
    if (bareNumber ? turn - savedTurn > 1 : [option.label, ...(DayScaleWords.labels[option.label] || [])].some(l => DaySpeech.clean(l) === said)) return false;
    const item = lastSaved, {value} = item.rows[0];
    if (value === option.value) { bubble('Уже так и отмечено · ' + section.t + ' → ' + live.t + ' → ' + option.label); return true; }
    fixMark(date, {section, moment, value}, option, section.t);
    if (lastSaved !== item) item.next = lastSaved;   // ответят на прежнее облачко — речь уже о новой оценке
    return true;
  }
  function editPhrase(answer) {
    const w = DayScaleWords, e = w.edit, clean = DaySpeech.clean;
    // «Утреннюю тревогу» — та же, что «тревога утром».
    const raw = e.parts.reduce((s, [re, to]) => s.replace(re, to), DaySpeech.repairDictation(answer, w));
    const said = raw.replace(e.verbTail, ''), oops = e.oops.test(raw);
    const bare = said.replace(e.oops, '');   // «нет, энергия не 3, а 5»
    let swap = e.swap.exec(bare), lead = null;
    if (!swap) {
      const m = e.swapLead.exec(bare);
      if (m) { swap = [m[0], m[2], m[3]]; lead = m[1]; }
    }
    if (!swap) {
      // «Вчерашняя энергия была 4, а не 3»: шкала названа в первой части — это «энергия не 3, а 4».
      const m = e.swapBack.exec(bare), now = m && DaySpeech.target(DaySpeech.without(clean(m[1]), [...e.yesterday, ...e.was, ...w.introductions]), DB.sections, w).text;
      const at = m ? DB.metrics.filter(x => namesOf(x).some(n => DaySpeech.has(now, n))) : [];
      if (at.length === 1) { swap = [m[0], m[2], DaySpeech.without(now, namesOf(at[0]))]; lead = at[0].t; }
    }
    let text = clean(raw.replace(e.oops, ''));
    const verb = e.verbs.find(v => DaySpeech.has(text, v));
    const zero = e.zero.some(v => DaySpeech.has(text, v));
    const removing = zero || e.remove.some(v => DaySpeech.has(text, v));
    // «…за 07:58» в просьбе удалить — время отметки, а не число.
    const clock = removing && e.clock.exec(raw);
    if (clock) text = clean(raw.replace(e.clock, ' ').replace(e.oops, ''));
    const nowSaid = removing && w.now.some(v => DaySpeech.has(text, v));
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
    const dupe = removing && e.dupes.some(v => DaySpeech.has(text, v));
    if (dupe) {
      text = DaySpeech.without(text, e.dupes);
      if (!DaySpeech.without(text, [...e.fillers, ...e.removeFillers]).trim()) return removeDupes(date, dayName, place);
    }
    if (removing || absent) return removeByPhrase(text, date, dayName, absent, zero, place, {now:nowSaid, time:clock ? clock[1].padStart(2, '0') + ':' + clock[2] : null, dupe:dupe});

    let metric = null, option = null, from = null;
    if (swap) {
      const [was, now] = [clean(swap[1]), clean(swap[2])];
      // Перед «не» — только день, раздел и название одной шкалы; иначе это не поправка шкалы.
      let only = null;
      if (lead !== null) {
        const rest = DaySpeech.target(DaySpeech.without(clean(lead), [...e.verbs, ...e.yesterday, ...w.introductions, ...e.fillers]), DB.sections, w).text.trim();
        only = rest ? DB.metrics.filter(m => namesOf(m).some(n => clean(n) === rest)) : null;
        if (only && only.length !== 1) return false;
      }
      // Число у шкалы со словами — её деление по счёту, только у названной или только что отмеченной шкалы (22.12.2026).
      const optionOf = (m, phrase) => {
        const found = optionFor(m, phrase);
        if (found || !(only ? m.k === only[0].k : m.k === lastMark?.key)) return found;
        const n = DayQuantity.number(DaySpeech.without(DaySpeech.without(phrase, namesOf(m)), e.points));
        return m.w?.length && n > 0 ? DaySpeech.choices(m)[n - 1] || null : null;
      };
      const candidates = DB.metrics.filter(m => (!only || m.k === only[0].k) && optionOf(m, was) && optionOf(m, now));
      const preferred = candidates.filter(m => m.k === lastMark?.key);
      const list = preferred.length ? preferred : candidates;
      if (list.length !== 1) return false;
      metric = list[0]; option = optionOf(metric, now); from = optionOf(metric, was);
    } else {
      const named = DB.metrics.filter(m => namesOf(m).some(n => DaySpeech.has(text, n)));
      if (named.length === 1) {
        metric = named[0]; option = optionFor(metric, text);
        // «Тревогу поправь на 2»: число у шкалы со словами — её деление по счёту, как в «не 3, а 5» (карта ситуаций 211, 23.12.2026).
        const n = !option && verb && metric.w?.length ? DayQuantity.number(DaySpeech.without(DaySpeech.without(text, namesOf(metric)), e.points)) : 0;
        if (n > 0) option = DaySpeech.choices(metric)[n - 1] || null;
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
    const all = marks;
    const wordOf = value => labelOf(live, value);
    if (from) marks = marks.filter(m => wordOf(m.value) === from.label);
    // Отметка, которую бот только что записал, — о ней и поправка.
    if (marks.length > 1 && !place && !from && justMarked(date, live.k)) {
      const just = marks.filter(m => lastSaved.moment ? m.moment?.id === lastSaved.moment.id : !m.moment && m.section.k === lastSaved.section?.k);
      if (just.length === 1) marks = just;
    }
    if (marks.length > 1 && !place && lastMark?.date === date && lastMark.key === live.k) {
      const last = marks.filter(m => !m.moment && m.section.k === lastMark.section);
      if (swap && last.length === 1) marks = last;
    }
    const other = !marks.length;
    if (other) marks = all;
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
      if (wordOf(mark.value) === option.label) { bubble('Уже так и отмечено · ' + nameOf(mark) + ' → ' + live.t + ' → ' + option.label); return; }
      fixMark(date, mark, option, nameOf(mark));
    };
    // Отметка есть, но другая: «не 3», а стоит «вяло». Одна — спрашиваем о ней, несколько — «Какую поправить?».
    if (other && marks.length === 1 && wordOf(marks[0].value) !== option.label) {
      const mark = marks[0], owner = DayData.account.current()?.uid;
      ask(dayName + ' «' + live.t + '» — «' + wordOf(mark.value) + '», а не «' + from.label + '». Исправить на «' + option.label + '»?', [
        {name:'Исправить', run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          apply(mark);
        }}, {name:'Не надо', run:() => bubble('Ничего не изменил.')}]);
      return true;
    }
    if (marks.length === 1) { apply(marks[0]); return true; }
    const owner = DayData.account.current()?.uid;
    ask('Какую поправить?', [...marks.map(mark => ({
      name:nameOf(mark) + ' · ' + wordOf(mark.value), run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        apply(mark);
      }
    })), {name:'Не надо', run:() => bubble('Ничего не поправил.')}]);
    return true;
  }

  // Новая оценка вместо прежней у одной отметки. rows — остальные шкалы той же записи чата.
  function fixMark(date, mark, option, place, rows = []) {
    const metric = option.metric, receipt = DayChatMarks.save(date, mark.section, [option], mark.moment);
    if (!mark.moment) lastMark = {date, key:metric.k, section:mark.section.k};
    if (receipt.undo) lastSaved = {kind:'marks', date, section:mark.section, moment:receipt.moment ? copy(receipt.moment) : null, rows:[...rows, {key:metric.k, value:option.value}]};
    const box = bubble('Исправлено · ' + ruDate(date));
    const line = document.createElement('strong');
    line.textContent = place + ' → ' + metric.t + ': ' + labelOf(metric, mark.value) + ' → ' + option.label;
    box.append(line);
    if (receipt.undo) button(box, 'Отменить', () => {
      try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + place; }
      catch (err) { bubble(err.message); }
    });
  }

  /* «Удали дубль»: шкала, отмеченная за день дважды. Сначала — с одной и той же оценкой. Вопрос кнопками, потом «Отменить». */
  function removeDupes(date, dayName, place) {
    const groups = new Map();
    for (const m of DayChatMarks.allMarks(date)) groups.set(m.metric.k, [...(groups.get(m.metric.k) || []), m]);
    const twice = [...groups.values()].filter(list => list.length > 1);
    const same = twice.map(list => list.filter(m => list.some(o => o !== m && o.value === m.value))).filter(list => list.length);
    let marks = (same.length ? same : twice).flat();
    if (place && marks.some(m => m.section.k === place.k)) marks = marks.filter(m => m.section.k === place.k);
    if (!marks.length) { bubble(DayScaleWords.edit.noDupes.replace('%s', dayName)); return true; }
    askMark('Какую удалить?', marks, mark => dropMarks(date, mark, [mark]), new Set(marks.map(m => m.metric.k)).size > 1);
    return true;
  }

  function removeByPhrase(text, date, dayName, marksOnly = false, zero = false, place = null, pick = {}) {
    const e = DayScaleWords.edit, clean = DaySpeech.clean;
    const stem = word => word.length > 4 ? word.slice(0, -1) : word;
    const stems = phrase => clean(phrase).split(' ').filter(Boolean).map(stem);
    // «кофе минус два»: число — сколько убрать, а не часть названия.
    const tokens = clean(text).split(' ').filter(Boolean);
    const amounts = tokens.filter(t => !e.fillers.includes(t) && DayQuantity.number(t) > 0);
    const count = zero ? 'all' : amounts.length === 1 ? DayQuantity.number(amounts[0]) : 1;
    const wanted = stems(DaySpeech.without(DaySpeech.without(text, amounts), [...e.fillers, ...e.removeFillers]));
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
      const named = DB.metrics.filter(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => DaySpeech.has(text, n)));
      if (named.length === 1) {
        const metric = named[0];
        let marks = DayChatMarks.allMarks(date).filter(m => m.metric.k === metric.k && (!place || m.section.k === place.k));
        // «…из «Сейчас»» и время отметки выбирают одну из нескольких; не подошло — вопрос кнопками, как раньше.
        const timeOf = m => m.moment ? m.moment.time : DB.days[date]?.cp?.[m.section.k]?.at?.[metric.k]?.t;
        // «Удали дубль тревожности», а отметка одна — единственную не трогаем.
        if (pick.dupe && marks.length < 2) { bubble(e.noDupes.replace('%s', dayName)); return true; }
        if (pick.now && marks.some(m => m.moment)) marks = marks.filter(m => m.moment);
        if (pick.time && marks.some(m => timeOf(m) === pick.time)) marks = marks.filter(m => timeOf(m) === pick.time);
        if (!marks.length) {
          bubble(dayName + (place ? ' в разделе «' + place.t + '»' : '') + ' отметки «' + metric.t + '» нет. Ничего не удалил.');
          return true;
        }
        if (marks.length === 1) { dropMarks(date, marks[0], [marks[0]]); return true; }
        askMark('Какую удалить?', marks, mark => dropMarks(date, mark, [mark]), false);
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

  /* Удалить и перенести запись. «Последняя» — последнее, что бот записал в этом чате.
     Непонятно, какую запись трогать, — вопрос кнопками. После удаления и переноса всегда «Отменить». */
  // Кольцом ставят и между делениями (5,87) — подпись та же, что на экране дня.
  const labelOf = (metric, value) => DaySpeech.choices(metric).find(o => o.value === value)?.label ?? (jWord(metric, value) || String(value));
  const placeOf = (mark, list = []) => mark.section.t + (mark.moment && list.filter(m => m.moment).length > 1 ? ' ' + mark.moment.time : '');
  function undoButton(box, receipts, done) {
    button(box, 'Отменить', () => {
      try { for (const r of [...receipts].reverse()) r.undo(); box.textContent = done; }
      catch (err) { bubble(err.message); }
    });
  }
  function openDiary(box) {
    button(box, 'Открыть дневник', () => { if (window.SelfCare?.open) SelfCare.open('diary'); else go('day'); });
  }
  function askMark(prompt, marks, action, withMetric = true) {
    const owner = DayData.account.current()?.uid;
    ask(prompt, marks.map(mark => ({
      name:placeOf(mark, marks) + (withMetric ? ' → ' + mark.metric.t : '') + ' · ' + labelOf(mark.metric, mark.value),
      run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        action(mark);
      }
    })).concat([{name:'Не надо', run:() => bubble('Ничего не изменил.')}]));
  }
  /* Удалить отметки одного места (раздела или отметки «Сейчас»). */
  function dropMarks(date, mark, marks) {
    const receipt = DayChatMarks.removeMarks(date, mark, marks.map(m => m.metric.k));
    const box = bubble('Удалено · ' + ruDate(date));
    for (const m of marks) {
      const line = document.createElement('strong');
      line.textContent = placeOf(m) + ' → ' + m.metric.t + ' → ' + labelOf(m.metric, m.value);
      box.append(line);
    }
    undoButton(box, [receipt], 'Отменено · ' + ruDate(date) + ' · ' + placeOf(mark));
  }
  /* Отметки последней записи бота, если они ещё на месте. */
  function savedMarks(item) {
    if (item?.kind !== 'marks') return [];
    const all = DayChatMarks.allMarks(item.date);
    const found = item.rows.map(r => all.find(m => m.metric.k === r.key && m.value === r.value &&
      m.section.k === item.section.k && (item.moment ? m.moment?.id === item.moment.id : !m.moment)));
    return found.every(Boolean) ? found : [];
  }
  function fresh(item) {
    if (!item) return false;
    const entry = DB.days[item.date] || {};
    if (item.kind === 'marks') return savedMarks(item).length > 0;
    if (item.kind === 'tags') return item.rows.every(r => DayChatMarks.tagsOf(item.date).some(x => x.section.k === r.section.k && x.tag === r.tag));
    if (item.kind === 'tap') return tapTotal(entry, item.counter.k) === item.total;
    if (item.kind === 'time') return cntVal(entry, item.counter.k) === item.total;
    return item.kind === 'text';
  }
  /* Сон, практику, порцию Meal помнит только «Отменить» под ответом (dcOwn — ход, на котором записал), в lastSaved их нет.
     «Выпил кофе», «запиши практику…», «удали последнюю запись» снимало кофе, а после сна бот отвечал «Сегодня записей нет» (24.12.2026). */
  const undoUnder = box => !box?.dcOptions || box.dcOptions.hidden ? null : Array.from(box.dcOptions.querySelectorAll('button')).find(b => b.className === 'dc-undo' && !b.disabled) || null;
  const lineOf = box => Array.from(box?.querySelectorAll('strong') || []).map(x => x.textContent.replace(/ · (?:стало|всего) .*$/u, '')).join(', ');
  const lastOwn = () => { const box = Array.from(thread.children).reverse().find(b => b.dcOwn ? undoUnder(b) : fresh(b.dcSaved)); return box?.dcOwn ? box : null; };
  // Нажать «Отменить» за человека. say — что сказать, когда запись снята; next — что сделать потом.
  function pressUndo(undo, box, say, next = () => {}) {
    const told = () => { const ok = /^Отменено/u.test(box?.textContent || ''); if (ok) bubble(say); if (ok) next(); return ok; };
    undo.click();
    // Нажатие счётчика отменяется не сразу. Не вышло — кнопка сама скажет почему.
    if (box && !told() && typeof MutationObserver !== 'undefined') {
      const watch = new MutationObserver(() => { if (told()) watch.disconnect(); });
      watch.observe(box, {childList:true, characterData:true, subtree:true});
      setTimeout(() => watch.disconnect(), 5000);
    }
    return true;
  }
  // Снять такую запись целиком. «Встал в восемь» и «встал в девять» — одна ночь (dcKey): «удали» убирает её, а не возвращает прежние часы.
  function dropOwn(own, say, next = () => {}) {
    const same = Array.from(thread.children).filter(b => b === own || own.dcKey && b.dcKey === own.dcKey && undoUnder(b)), last = same.pop();
    return pressUndo(undoUnder(last), last, say + ': ' + lineOf(last) + '.', () => { for (const b of same.reverse()) undoUnder(b)?.click(); next(); });
  }
  // quoted — запись из цитаты: снимаем именно её, что бы ни записали после.
  function removeLast(quoted) {
    const own = quoted ? null : lastOwn();
    if (own) { dropOwn(own, DayLive.SAY.undone.replace(/\.$/u, '')); return; }
    const item = fresh(lastSaved) ? lastSaved : null;
    eraseItem(item);
    if (!item || item.kind === 'text') return;
    item.gone = true;
    const box = lastBox(); box.dcSaved = item; box.dcBack = () => { item.gone = false; };   // «Отменить» удаление — запись снова на месте
  }
  const lastBox = () => Array.from(thread.children).reverse().find(n => /(?:^| )dc-msg(?: |$)/u.test(n.className) && !n.className.includes('dc-mine'));
  function eraseItem(item) {
    if (item?.kind === 'text') {
      const box = bubble('Запись дневника удаляется в самом дневнике.');
      openDiary(box);
      return;
    }
    if (item?.kind === 'marks') { const marks = savedMarks(item); dropMarks(item.date, marks[0], marks); return; }
    if (item?.kind === 'tags') {
      const receipts = [], date = item.date;
      const rows = DayChatMarks.tagsOf(date).filter(x => item.rows.some(r => r.section.k === x.section.k && r.tag === x.tag));
      for (const row of rows) receipts.push(DayChatMarks.removeTag(date, row));
      const box = bubble('Снято · ' + ruDate(date));
      for (const row of rows) { const line = document.createElement('strong'); line.textContent = row.section.t + ' → ' + row.tag; box.append(line); }
      undoButton(box, receipts, 'Отменено · ' + ruDate(date));
      return;
    }
    if (item?.kind === 'tap') {
      const {date, counter} = item;
      const receipt = DayChatMarks.removeTap(date, counter, item.count, item.ids);
      const box = bubble('Удалено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = counter.t + ' −' + receipt.removed + ' · стало ' + receipt.total;
      box.append(line);
      undoButton(box, [receipt], 'Отменено · ' + ruDate(date) + ' · ' + counter.t);
      return;
    }
    if (item?.kind === 'time') {
      const {date, counter} = item;
      const receipt = DayChatMarks.removeDuration(date, counter, false, item.id);
      const box = bubble('Удалено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = counter.t + ' −' + durRu(receipt.removed) + ' · всего ' + durRu(receipt.total);
      box.append(line);
      undoButton(box, [receipt], 'Отменено · ' + ruDate(date) + ' · ' + counter.t);
      return;
    }
    const date = todayISO(), marks = DayChatMarks.allMarks(date).slice(0, 3);
    if (!marks.length) { bubble('Сегодня записей нет. Удалять нечего.'); return; }
    askMark('Какую удалить?', marks, mark => dropMarks(date, mark, [mark]));
  }
  /* Перенос: в другой раздел («на вечер», «это было утром») или на вчера. */
  function movePhrase(spoken) {
    const x = DayScaleWords.erase, w = DayScaleWords;
    const was = x.was.exec(spoken);
    let text = was ? was[1] : DaySpeech.without(spoken, x.move);
    const fromText = was?.[2] || '';
    if (!was && !x.move.some(v => DaySpeech.has(spoken, v))) return false;
    const toYesterday = x.yesterday.some(v => DaySpeech.has(text, v));
    text = DaySpeech.without(text, [...x.yesterday, ...x.today]);
    const namesOf = m => [m.t, ...(w.metrics[m.k] || [])];
    const named = DB.metrics.filter(m => namesOf(m).some(n => DaySpeech.has(text, n)));
    text = DaySpeech.without(text, named.flatMap(namesOf));
    const date = todayISO(), toDate = toYesterday ? spokenDate('yesterday') : date;
    const to = DaySpeech.target(text, DayChatMarks.sections(toDate), w);
    const from = fromText ? DaySpeech.target(fromText, DayChatMarks.sections(date), w) : {targets:[], text:''};
    const rest = DaySpeech.without(to.text, x.fillers);
    // «это было тяжело» — не перенос: после «это было» должны быть только день или раздел.
    if (was && (rest || (!to.targets.length && !toYesterday) || from.text && DaySpeech.without(from.text, x.fillers))) return false;
    if (rest || named.length > 1 || to.targets.length > 1 || from.targets.length > 1) {
      bubble('Не понял, что и куда перенести. Например: «перенеси энергию на вечер».');
      return true;
    }
    const toSection = to.targets[0] || null, fromSection = from.targets[0] || null;
    let marks = DayChatMarks.allMarks(date);
    if (named.length) marks = marks.filter(m => m.metric.k === named[0].k);
    if (fromSection) marks = marks.filter(m => m.section.k === fromSection.k && !m.moment);
    if (toSection && !toYesterday) marks = marks.filter(m => m.moment || m.section.k !== toSection.k);
    if (!named.length && !fromSection) {
      const last = fresh(lastSaved) ? savedMarks(lastSaved) : [];
      marks = marks.filter(m => last.some(l => l.metric.k === m.metric.k && l.section.k === m.section.k && l.moment?.id === m.moment?.id));
    }
    if (!marks.length) {
      const what = named.length ? 'отметки «' + named[0].t + '»' : 'такой отметки';
      bubble('Сегодня ' + (fromSection ? 'в разделе «' + fromSection.t + '» ' : '') + 'нет ' + what + '. Ничего не перенёс.');
      return true;
    }
    const pick = mark => moveTo(date, mark, toDate, toSection || (mark.moment ? null : mark.section));
    if (marks.length === 1) pick(marks[0]);
    else askMark('Какую перенести?', marks.slice(0, 4), pick);
    return true;
  }
  function moveTo(date, mark, toDate, toSection, replace = false) {
    const metric = mark.metric;
    if (!toSection) { bubble('Отметку «Сейчас» перенести на другой день не могу. Ничего не перенёс.'); return; }
    if (date === toDate && !mark.moment && mark.section.k === toSection.k) { bubble('Отметка уже в разделе «' + toSection.t + '».'); return; }
    const live = DayChatMarks.sections(toDate).find(s => s.k === toSection.k);
    if (!live?.scales.includes(metric.k)) {
      bubble('В разделе «' + toSection.t + '» нет шкалы «' + metric.t + '». Ничего не перенёс.');
      return;
    }
    const blocked = DayChatMarks.available(toDate);
    if (blocked) { bubble(ruDate(toDate) + ' · ' + blocked); return; }
    const receipt = DayChatMarks.moveMark(date, mark, metric.k, toDate, live, replace);
    if (receipt.taken !== undefined) {
      const where = date === toDate ? 'В разделе «' + live.t + '»' : (toDate === spokenDate('yesterday') ? 'Вчера' : ruDate(toDate));
      const owner = DayData.account.current()?.uid;
      ask(where + ' уже «' + labelOf(metric, receipt.taken) + '». Заменить?', [
        {name:'Заменить', run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          moveTo(date, mark, toDate, toSection, true);
        }},
        {name:'Не надо', run:() => bubble('Ничего не перенёс.')}
      ]);
      return;
    }
    const box = bubble('Перенесено');
    const line = document.createElement('strong');
    line.textContent = date === toDate
      ? metric.t + ': ' + placeOf(mark) + ' → ' + live.t
      : live.t + ' → ' + metric.t + ' → ' + labelOf(metric, mark.value) + ': ' + ruDate(date) + ' → ' + ruDate(toDate);
    box.append(line);
    const from = lastSaved;
    lastSaved = {kind:'marks', date:toDate, section:live, moment:null, rows:[{key:metric.k, value:mark.value}]};
    if (from?.rows?.length === 1 && from.kind === 'marks' && from.rows[0].key === metric.k && from.date === date) from.next = lastSaved;
    undoButton(box, [receipt], 'Отменено · перенос «' + metric.t + '»');
  }
  /* «Удали всё за сегодня», «очисти день», «удали все отметки утра», «удали все теги», «обнули все счётчики»
     (Астамур, 05.12.2026): показать, что удалится, спросить, удалить с «Отменить». Дневник и заметки не трогаем. */
  function wipePhrase(spoken) {
    const W = DayScaleWords.erase.wipe;
    if (W.many.test(spoken)) { bubble(W.many_say); return true; }
    let m, scope = null, section = null, when = null;
    if ((m = spoken.match(W.all))) { scope = 'all'; when = m[1] || m[2]; }
    else if ((m = spoken.match(W.tags))) { scope = 'tags'; when = m[1]; }
    else if ((m = spoken.match(W.counters))) { scope = 'counters'; when = m[1]; }
    else if ((m = spoken.match(W.section))) {
      const word = m[1], all = [...DB.sections, DayChatMarks.current()];
      section = all.find(s => { const t = DaySpeech.clean(s.t); return t === word || (t.length > 3 && word.slice(0, t.length - 1) === t.slice(0, t.length - 1)); });
      if (!section) return false;
      scope = 'section'; when = m[2];
    }
    if (!scope) return false;
    const back = W.days[when || 'сегодня'] || 0, clock = new Date();
    clock.setDate(clock.getDate() - back);
    const date = isoOf(clock), owner = DayData.account.current()?.uid;
    const what = DayChatMarks.wipeWhat(date, scope, section?.k);
    const parts = [];
    const n = (k, one, few, many) => k + ' ' + (k % 10 === 1 && k % 100 !== 11 ? one : k % 10 >= 2 && k % 10 <= 4 && (k % 100 < 10 || k % 100 >= 20) ? few : many);
    if (what.scales) parts.push(n(what.scales, 'отметка шкалы', 'отметки шкал', 'отметок шкал'));
    if (what.tags) parts.push(n(what.tags, 'тег', 'тега', 'тегов'));
    for (const t of what.taps) parts.push(t.t + ' — ' + t.n);
    for (const t of what.times) parts.push(t.t + ' — ' + durRu(t.m));
    const place = section ? '«' + section.t + '»: ' : '';
    if (!parts.length) { bubble((date === todayISO() ? 'Сегодня ' : ruDate(date) + ': ') + (section ? 'в «' + section.t + '» ' : '') + W.empty); return true; }
    const head = ruDate(date) + ' · ' + (section ? 'В ' + place.slice(0, -2) + ' отмечено: ' : 'Записано: ') + parts.join(', ') + '. ';
    ask(head + (scope === 'all' ? W.ask : 'Удалить?'), [
      {name:scope === 'all' ? W.yes : W.yesPart, run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        const receipt = DayChatMarks.wipeDay(date, scope, section?.k);
        lastSaved = null;
        const box = bubble((scope === 'all' ? 'Удалено всё' : scope === 'tags' ? 'Удалены все теги' : scope === 'counters' ? 'Удалены все счётчики' : 'Удалено всё в «' + section.t + '»') + ' за ' + ruDate(date) + '.');
        button(box, 'Отменить', () => {
          try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · всё вернул как было'; }
          catch (e) { bubble(e.message); }
        });
      }},
      {name:W.no, run:() => bubble(W.kept)}
    ]);
    return true;
  }

  /* Ранний разбор: «удали последнюю запись», «удали из дневника», «удали всё», перенос. Остальное «удали …» — в editPhrase. */
  function eraseOrMove(answer) {
    const x = DayScaleWords.erase;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords));
    if (x.keep.test(spoken)) { bubble(x.kept); return true; }
    const erasing = x.verbs.some(v => DaySpeech.has(spoken, v));
    if (erasing) {
      if (x.last.test(spoken)) { removeLast(); return true; }
      if (x.diary.test(spoken)) {
        const box = bubble('Запись дневника удаляется в самом дневнике.');
        openDiary(box);
        return true;
      }
      const rest = DaySpeech.without(spoken, [...x.verbs, ...x.today, ...x.fillers, 'за', 'записи', 'отметки']);
      if (x.all.includes(rest)) { bubble('Удалять всё сразу не умею. Скажи, что именно: например, «удали энергию».'); return true; }
      return false;
    }
    return movePhrase(spoken);
  }

  /* «работал не 2 часа, а 3»: меняется последняя строка с этим временем за сегодня. */
  /* Поправки (Астамур, 07.12.2026): число у счётчика или времени, шкала вместо шкалы, тег на другой день. */
  const fuzzy = (a, b) => {
    if (a === b) return true;
    if (Math.min(a.length, b.length) < 4) return false;
    let n = 0; while (n < a.length && a[n] === b[n]) n++;
    return n >= Math.max(a.length, b.length) - 2;
  };
  // Сколько длинных слов названия есть во фразе (формы слов — по началу).
  const nameScore = (text, name) => {
    const said = DaySpeech.clean(text).split(' '), parts = DaySpeech.clean(name).split(/[\s-]+/u).filter(w => w.length >= 4);
    const hit = parts.filter(w => said.some(t => fuzzy(t, w))).length;
    return parts.length && hit ? hit / parts.length + hit / 10 : 0;
  };
  /* Новое число у счётчика («Исправлено», с «Отменить»). said — какое число назвал человек: к нему относится следующая поправка,
     count — сколько теперь в последней записи: для «удали последнюю», last — запись, которую поправляют: её нажатия и час. */
  function setTap(date, counter, target, said, count = said, last = null) {
    const current = tapTotal(DB.days[date] || {}, counter.k);
    if (target === current) { bubble(counter.t + ': уже ' + current + '.'); return; }
    if (savingQuantity) return;
    const owner = DayData.account.current()?.uid;
    const show = receipt => {
      const ids = last?.ids && [...last.ids.filter(id => (DB.days[date]?.taps?.[counter.k] || []).some(x => x.id === id)), ...(receipt.ids || [])];
      lastSaved = {kind:'tap', date, counter:{...counter}, count, said, total:receipt.total, ids, at:last?.at};
      if (last) last.next = lastSaved;
      const box = bubble('Исправлено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = counter.t + ': ' + current + ' → ' + receipt.total;
      box.append(line);
      button(box, 'Отменить', async () => {
        try { await receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + counter.t + ' · ' + tapTotal(DB.days[date] || {}, counter.k); }
        catch (e) { bubble(e.message); }
      });
    };
    if (target < current) { show(DayChatMarks.removeTap(date, counter, current - target, last?.ids)); return; }
    savingQuantity = true;
    savingDone = DayChatMarks.addQuantity(date, {...counter}, target - current, owner, last?.at).then(show, e => bubble(e.message)).finally(() => { savingQuantity = false; });
  }
  function setTime(date, counter, from, to, unit = null, last = null) {
    if (from === to) { bubble(counter.t + ': уже ' + durRu(to) + '.'); return; }
    const receipt = DayChatMarks.fixDuration(date, counter, from, to, last?.id);
    if (!receipt) { bubble('«' + counter.t + '»: ' + (date === todayISO() ? 'сегодня' : ruDate(date)) + ' нет записи на ' + durRu(from) + '. Ничего не изменено.'); return; }
    lastSaved = {kind:'time', date, counter:{...counter}, said:to, unit, total:receipt.total, id:receipt.id};
    if (last) last.next = lastSaved;
    const box = bubble('Исправлено · ' + ruDate(date));
    const line = document.createElement('strong');
    line.textContent = counter.t + ': ' + durRu(from) + ' → ' + durRu(to) + ' · всего ' + durRu(receipt.total);
    box.append(line);
    undoButton(box, [receipt], 'Отменено · ' + ruDate(date) + ' · ' + counter.t);
  }
  // Единица, которой человек назвал время: «массаж 15 минут» → «нет, 20» — тоже минуты.
  function saidUnit(text) {
    const units = new Set(DaySpeech.clean(text).split(' ').map(x => DayScaleWords.quantity.durationUnits[x]).filter(Boolean));
    return units.size === 1 ? [...units][0] : null;
  }
  /* Новое число у записи счётчика или времени: «нет, два», «точнее полтора часа», «исправь на три», «три». null — не поправка. */
  function amountSaid(last, answer) {
    const {kind, said:was, unit} = last, now = was ? DayLive.amount(DaySpeech.repairDictation(answer, DayScaleWords)) : null;
    if (!now) return null;
    if (kind === 'tap') return Number.isInteger(now.n) && now.n <= 30 ? {last, n:now.n, bare:now.bare} : null;
    // Без единицы — та же, что была: «работал три часа» — «нет, четыре», «чтение 30 минут» — «нет, сорок». Половины — часы.
    const by = !Number.isInteger(now.n) ? 60 : unit === 1 || now.n > 16 ? 1 : unit || (was >= 60 ? 60 : 1), n = now.min || Math.round(now.n * by);
    return n <= 1440 ? {last, n, unit:now.min ? null : by, bare:now.bare} : null;
  }
  // Запись и её новое число: последняя (countFix) или из цитаты (aboutItem).
  function amountFix({last, n, unit}) {
    const {kind, date, counter} = last;
    if (kind === 'tap') setTap(date, counter, tapTotal(DB.days[date] || {}, counter.k) - last.said + n, n, n, last);
    else setTime(date, counter, last.said, n, unit, last);
    return true;
  }
  /* «Выпил кофе, работал 8 часов» — «нет, 6»: из записей одной фразы поправляют сказанную последней (part), а «нет, 6 часов» — ту, что с часами. */
  function lastCount(answer) {
    const all = itemsOf(saidBefore()).map(current).filter(i => i.part != null && stateOf(i) === 'ok'), hours = !!DayLive.amount(DaySpeech.repairDictation(answer, DayScaleWords))?.min;
    const fit = all.length > 1 && all.includes(lastSaved) ? all.filter(i => !hours || i.kind === 'time').sort((a, b) => b.part - a.part) : [];
    return fit[0] || lastSaved;
  }
  /* Поправка числа сразу после счётчика или времени: меняется то, что бот только что записал, прежние нажатия этого дня остаются (23.12.2026). */
  function countFix(answer) {
    const last = lastCount(answer), {kind, date, counter, total, said:was} = last || {};
    if (kind !== 'tap' && kind !== 'time' || !was || !fresh(last) || turn - savedTurn > 3) return false;
    const now = amountSaid(last, answer);
    if (!now || (now.bare && turn - savedTurn > 1)) return false;
    // «Выпил два кофе» (стало 3) — «нет, два»: число то же, значит речь обо всём дне.
    if (kind === 'tap' && now.n === was) { setTap(date, counter, was, was, Math.abs(total - was)); return true; }
    // «Полтора часа» после «чтение 30 минут» — скорее другое дело, чем поправка.
    if (kind === 'time' && now.bare && !now.unit && (now.n >= 60) !== (was >= 60)) return false;
    return amountFix(now);
  }
  /* День, о котором говорил человек (25.12.2026): облачко помнит, куда разбор вёл фразу, а не дошло до разбора — день, названный словом.
     Вопрос дня не задаёт. */
  const saidBefore = () => Array.from(thread.children).filter(n => String(n.className || '').includes('dc-mine')).at(-2);   // прошлая фраза человека
  function dayOf(box) {
    const text = box?.dcText || '';
    return !text || /\?\s*$/u.test(text) || DayLive.asks(text) ? null : box.dcDay || dayIn(text).iso;
  }
  // Те же слова, но со своим днём: «кофе» → «вчера кофе», «вчера прогулка» → «20 декабря прогулка». Попадут туда и сами — без изменений.
  function inDay(text, iso) {
    const W = DayScaleWords.dates, hint = DaySpeech.dateHints(text, DayScaleWords)[0];
    if (DaySpeech.days(text, DayScaleWords).length || (hint ? spokenDate(hint) : home?.date || todayISO()) === iso) return text;
    const bare = text.replace(new RegExp('(?<![а-яё])(?:' + Object.values(W).flat().join('|') + ')(?![а-яё])[\\s,]*', 'giu'), '').trim();
    return (iso === todayISO() ? W.today[0] : iso === spokenDate('yesterday') ? W.yesterday[0] : ruDate(iso)) + ' ' + bare;
  }
  // Продолжение разговора («нет, кофе», «да, и выпил кофе») без своего дня — о дне прошлой фразы box.
  function sameTalk(text, box) {
    const w = DayScaleWords, iso = [...w.now, ...w.text.tomorrow].some(x => DaySpeech.has(DaySpeech.clean(text), x)) || DaySpeech.dateHints(text, w).length || DaySpeech.days(text, w).length ? null : dayOf(box);
    return iso ? inDay(text, iso) : text;
  }
  // Разобрать другими словами: день уже в них, а в дневник идут слова человека.
  function inWords(words, run) { const whole = saidWhole; saidWhole = whole || saidDay || words; try { return run(); } finally { saidWhole = whole; } }
  // Остаток ответа на вопрос бота: вопрос был о вчера — и остаток о вчера.
  function sayRest(rest, prior) { const text = sameTalk(rest, prior.after); if (text === rest) submit(rest, null, false, SHOWN); else inWords(rest, () => submit(text, null, false, SHOWN)); }
  // Слово из прошлой фразы остаётся: «выпил кофе» — «выпил чай».
  const drankIn = text => DaySpeech.clean(text).split(' ').find(w => /^(?:вы|по|до|с)?(?:пил|пила|ел|ела|курил|курила)$/u.test(w)) || '';
  /* «Выпил кофе» — «ой, это был чай»: кофе снимаем, а о чае спрашиваем или пишем обычным путём. Только сразу после записи (23.12.2026). */
  /* Что эти слова значат для записи item: someone — чужое, снять; phrase — что записать вместо снятого, пусто — только снять. null — не поправка.
     before — фраза, из которой запись вышла. */
  function otherThing(item, answer, before) {
    const {kind, counter, count, rows, said:minutes} = item || {}, name = counter?.t || (rows?.length === 1 ? rows[0].tag : ''), X = DayLive.wrongThing(saidWhole || answer);   // «ой» уже отрезано от начала фразы
    // «Ой, это не я, это жена»: чужое снимаем, что бы это ни было (карта ситуаций 220, 24.12.2026).
    if (X?.other) return kind === 'text' ? null : {someone:true};
    if (!X || !name || !['tap', 'time', 'tags'].includes(kind)) return null;
    // «Нет, не кофе», «нет, не гулял» — снимаем и ничего не спрашиваем. «Не гулял вчера» после сегодняшней прогулки — о другом дне.
    if (X.was && !X.now) {
      const day = dayIn(answer).iso;
      if (day && day !== item.date) return null;
      const same = nameScore(X.was, name) || kind === 'tags' && (DayTagSpeech.parse(X.was, DB.sections, DayChatMarks.current())?.groups || []).some(g => (g.choices || []).some(r => r.tag === name));
      return same ? {phrase:''} : null;
    }
    if (kind === 'tags' && X.was) return null;   // «не прогулка, а тренировка» у тегов — своя замена (tagMove)
    const mine = ownMark(X.now) || ownMark(X.now + ' 2 часа'), sure = X.sure || DayLive.drink(X.now) && DayLive.drink(DaySpeech.clean(name).replace(/^(?:шот|чашка|стакан|кружка) /u, ''));
    if (X.was ? !nameScore(X.was, name) : !sure && !mine) return null;
    // Запись была за другой день — новая встаёт туда же: «вчера выпил кофе», «ой, это был чай» — тоже вчера.
    const day = item.date === MORE_API.day() ? '' : item.date === todayISO() ? 'сегодня ' : ruDate(item.date) + ' ';
    return {phrase:day + (kind === 'tags' ? 'отметь ' + X.now : kind === 'time' && minutes ? X.now + ' ' + durRu(minutes) : [drankIn(before), X.now, mine && count > 1 ? count : ''].filter(Boolean).join(' '))};
  }
  const TOOK = /^(?:(?:вы|по)?пил[аи]?|приня(?:л|ла|ли)|принимал[аи]?)$/u;
  /* «Выпил таблетку» — «ой, ещё не выпил», «поправка: не выпил, она кончилась», «нет, таблетку не пил»: запись снимаем (диктовки, 28.12.2026).
     Вещь не названа, а во фразе было две записи («выпил кофе и таблетку») — о какой речь, неясно: остаётся прежний вопрос.
     Причина о лекарстве — в заметку дня, как у «пропустил таблетку»; своё дело после запятой записываем. */
  function takeBack(answer) {
    const whole = saidWhole || answer, back = DayLive.takeBack(whole.replace(DayScaleWords.mixed.notMarked, ''));
    if (!back || !lastSaved || turn - savedTurn > 1 || lastOwn()) return false;
    const deed = back.verb + (back.thing ? ' ' + back.thing : ''), day = dayIn(whole).iso, pills = item => item.kind === 'tags' && !!doseTag([{tags:[item.rows[0].tag]}]);
    const fits = item => {
      const name = item.counter?.t || (item.rows?.length === 1 ? item.rows[0].tag : '');
      if (!name || !['tap', 'time', 'tags'].includes(item.kind) || !fresh(item) || day && day !== item.date) return false;
      if (TOOK.test(back.verb) && (back.thing ? pills(item) && !!DayTagSpeech.doseKey(back.thing) : pills(item) || DayLive.drink(DaySpeech.clean(name).replace(/^(?:шот|чашка|стакан|кружка) /u, '')))) return true;
      return nameScore(back.thing || back.verb, name) > 0 || item.kind === 'tags' && (DayTagSpeech.parse(deed, DB.sections, DayChatMarks.current())?.groups || []).some(g => (g.choices || []).some(r => r.tag === name));
    };
    // «Выпил таблетку, погулял» — «ой, не гулял»: две галочки записаны вместе, снимаем одну.
    const all = [...new Set([...itemsOf(saidBefore()).map(current), lastSaved])].filter(i => i.kind !== 'text' && stateOf(i) === 'ok');
    const found = all.flatMap(i => i.kind === 'tags' && i.rows.length > 1 ? i.rows.map(r => ({...i, rows:[r]})) : [i]).filter(fits);
    if (found.length !== 1) return false;
    const item = found[0], pill = pills(item), next = () => {
      if (!back.why) return;
      if (readable(back.why)) submit(back.why, null, true);
      else if (!pill || !skipTag('пропустил таблетку', undefined, whole)) submit(whole, null, true);
    };
    if (item === lastSaved) return LIVE_API.undoLast(null, next);
    lastSaved = noted = item; removeLast(item); next();
    return true;
  }
  function thingFix(answer) {
    const own = lastOwn(), fix = own ? turn - own.dcOwn <= 1 && otherThing({kind:'own'}, answer, '') : fresh(lastSaved) && turn - savedTurn <= 1 && otherThing(lastSaved, answer, LIVE_API.said());
    return fix ? LIVE_API.undoLast(null, () => { if (fix.someone) bubble(DayLive.SAY.someone); else if (fix.phrase) submit(fix.phrase, null, true); }) : false;
  }
  /* «Вчера утром умывание» — «Уже отмечено», «Где отметить?», «Записать это в дневник?»: снимать нечего, а «ой, это был кофе» всё равно
     о вчера. Раньше кофе вставал в сегодня. «Муж пил чай» — «ой, это был кофе»: тоже о муже (25.12.2026). День тот же, что и без
     поправки, — фраза идёт обычным путём. */
  function talkFix(answer) {
    const X = DayLive.wrongThing(saidWhole || answer), before = saidBefore(), text = before?.dcText || '';
    if (!X?.now || !text) return false;
    const near = (a, b) => fuzzy(a, b) || Math.min(a.length, b.length) >= 3 && Math.abs(a.length - b.length) < 2 && a.slice(0, 3) === b.slice(0, 3);
    if (X.was && !X.was.split(' ').some(w => DaySpeech.clean(text).split(' ').some(t => near(t, w)))) return false;   // поправка не к этой фразе
    if (liveMemo.away?.kind === 'other' && turn - liveMemo.away.turn <= 1) { bubble(DayLive.SAY.someone); return true; }
    const mine = ownMark(X.now) || ownMark(X.now + ' 2 часа'), verb = drankIn(text);
    if (!mine && !X.sure) return false;
    const what = mine || verb ? [verb, X.now].filter(Boolean).join(' ') : answer, say = sameTalk(what, before);
    if (say === what) return false;
    inWords(answer, () => submit(say, null, true));
    return true;
  }
  /* Какие записи прошлой фразы переезжают в день iso. В ней было два дня («выпил кофе, а вчера гулял») — записи названного дня:
     «нет, позавчера» — о прогулке, а не о кофе. */
  function toMove(iso) {
    const phrase = [...new Set(itemsOf(saidBefore()).map(current))].filter(i => i.kind !== 'text' && stateOf(i) === 'ok');
    if (!phrase.includes(lastSaved)) return [lastSaved];
    const here = home ? home.date : todayISO(), away = phrase.filter(i => i.date !== iso), named = away.filter(i => i.date !== here);
    const list = named.length ? named : away.length ? away : phrase;
    return list.filter(i => i.date === list[0].date);
  }
  /* «Кофе» — «ой, это было вчера», «нет, позавчера», «не сегодня, а вчера»: последняя запись переезжает, как в ответе на сообщение.
     Раньше бот искал отметку шкалы, а «ой, это было позавчера» снимало запись совсем (25.12.2026). */
  function dayMove(answer) {
    const said = DaySpeech.clean(saidWhole || answer), plain = answer.replace(/^(.*?)(?<![а-яё])не\s+[^,]+,?\s+а\s+/iu, '$1');
    if (!lastSaved || lastSaved.kind === 'text' || turn - savedTurn > 1 || !fresh(lastSaved) || lastOwn() || !/^(?:ой|нет|не|это|точнее|вернее|ошиб\S*|перепутала?|оговорил\S*)(?: |$)/u.test(said)) return false;
    if (/^не /u.test(said) && dayIn(answer.split(/,| а /u)[0]).rest !== 'не') return false;   // «не гулял вчера» — о прогулке, а не о дне записи
    const place = newPlace(lastSaved, plain);
    if (!place || place.section) return false;
    // «Кофе и прогулка» — «ой, это было вчера»: переезжает вся фраза, а не последняя запись. Две шкалы сразу — прежний вопрос «Какую перенести?».
    const all = toMove(place.iso);
    if (place.iso === all[0].date || all.flatMap(i => i.kind === 'marks' ? savedMarks(i) : []).length > 1) return false;
    if (all.length < 2) return aboutItem(all[0], plain);
    (async () => { for (const item of all) await moveItem(item, place); })().catch(e => bubble(e.message));
    return true;
  }
  /* «Нет, в обед», «нет, вечером», «не вечером, а в обед», «нет, сегодня» — поправка раздела или дня, а не отметка. Раньше «нет» рядом с разделом писалось
     как «Тревожность → нет» и могло заменить прежнюю оценку (25.12.2026). Первым идёт открытый вопрос, потом запись, потом вопрос человека
     («какая была энергия утром?» — «нет, в обед»). Поправлять нечего — так и говорим и ничего не пишем. */
  function noPlace(answer, prior, quote) {
    if (prior?.textReply) return false;
    const unclear = () => { bubble('Не понял, что и куда перенести. Например: «перенеси энергию на вечер».'); return true; };
    const plain = answer.replace(/^(.*?)(?<![а-яё])не\s+[^,]+,?\s+а\s+/iu, '$1'), said = DaySpeech.clean(saidWhole || answer);
    const no = plain !== answer || /^(?:(?:ой|ну|а|да|ай|так) )*(?:нет|неа) /u.test(said);
    const open = Array.isArray(prior) && prior.after && !prior.idle && !prior.links ? prior : null, wondering = /\?\s*$/u.test(answer);   // after нет только у приветствия
    if (!no && !open) return false;
    const words = DaySpeech.clean(plain).replace(/^(?:(?:ой|ну|а|да|ай|так|нет|неа) )+/u, ''), now = /^(?:прямо |вот |именно )?(?:сейчас|щас)$/u.test(words);
    const date = open?.context?.date || lastSaved?.date || todayISO(), day = dayIn(plain).iso;
    const place = now ? {iso:todayISO(), section:DayChatMarks.current()} : newPlace({date}, plain);
    if (!place || wondering && open) return false;
    const to = place.section;
    if (open) {
      const name = DaySpeech.clean(!to ? ruDate(place.iso) : day ? '' : to.t), hit = open.filter(o => DaySpeech.clean(o.name) === name);
      if (hit.length === 1) { accept(open, () => { hit[0].run(); }); return true; }   // «Где отметить?» — «нет, в обед», «в обед»
      if (!no) return false;
      if (open.reply && accept(open, () => open.reply(answer) || false)) return true;
      const at = open.level && open.context, there = at && (to || DayChatMarks.sections(place.iso).find(s => s.k === at.section.k));
      if (there && place.iso <= todayISO()) {
        const same = there.k === at.section.k && place.iso === at.date, none = same && to ? open.find(o => DaySpeech.clean(o.name) === 'нет') : null;   // «вечером тревога» — «нет, вечером»: это оценка
        if (none) { accept(open, () => { none.run(); }); return true; }
        if (!same && open.level.at) { accept(open, () => { open.level.at(there, place.iso); }); return true; }
      }
      LIVE_API.again(open); return true;
    }
    if (quote) return wondering ? false : unclear();   // цитата, где нет ни вопроса, ни записи: последнюю запись вместо неё не трогаем
    const before = saidBefore(), asked = !!before?.dcText && (/\?\s*$/u.test(before.dcText) || DayLive.asks(before.dcText));
    const near = lastSaved && lastSaved.kind !== 'text' && !now && fresh(lastSaved) && !lastOwn() ? turn - savedTurn : Infinity;
    if (asked && (near > 1 || wondering)) { submit('а ' + words + '?', null, false, {shown:true}); return true; }
    if (wondering) return false;
    if (near > 3) return unclear();
    // Переезжает всё, что записала та фраза; у счётчика раздела нет, поэтому раздел меняем только у шкал и тегов.
    const other = to ? null : toMove(place.iso), from = (other ? other[0] : lastSaved).date, phrase = [...new Set(itemsOf(before).map(current))];
    if (!to && place.iso === from) { bubble('Запись и так за ' + ruDate(place.iso) + '.'); return true; }
    const all = other || (phrase.includes(lastSaved) ? phrase : [lastSaved]).filter(i => i.kind !== 'text' && i.date === from && stateOf(i) === 'ok');
    const placed = place.iso === from ? all.filter(i => ['marks', 'tags'].includes(i.kind)) : all, there = i => place.iso === from && (i.kind === 'tags' ? i.rows.every(r => r.section.k === to.k) : !i.moment && i.section.k === to.k);
    const able = placed.filter(i => !there(i)), list = able.length ? able : [placed[0] || lastSaved];
    const marks = list.flatMap(i => i.kind === 'marks' ? savedMarks(i) : []);
    if (marks.length > 1) { askMark('Какую перенести?', marks.slice(0, 4), mark => moveTo(from, mark, place.iso, to || (mark.moment ? null : mark.section))); return true; }
    if (list.length < 2) return aboutItem(list[0], plain);
    (async () => { for (const item of list) await moveItem(item, place); })().catch(e => bubble(e.message));
    return true;
  }
  const HOUR_SAID = /(?<![а-яё])(?:во?|к|до|после|с|перед)\s+(?:\d|один|два|две|три|четыр|пят|шест|сем|вос[еь]м|девят|десят|одиннадцат|двенадцат|полдень|полночь|пол)|\d\s*(?:утра|вечера|ночи|дня)(?![а-яё])|(?<![а-яё])раза?\s+(?:больше|меньше)/iu;
  function numberFix(answer) {
    if (notToday(answer)) return false;   // «должен был работать 8 часов» — не поправка
    const W = DayScaleWords.fix, Q = DayScaleWords.quantity;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[.!]+$/u, '').trim();
    let m, head = '', was = '', now = '', form = '';
    if ((m = W.numberSwap.exec(spoken))) { [, head, was, now] = m; form = 'swap'; }
    else if ((m = W.numberSet.exec(spoken))) { [, head, now] = m; form = 'set'; }
    else if ((m = W.numberWas.exec(spoken))) { [, head, now] = m; form = 'was'; }
    else if ((m = W.numberLead.exec(spoken))) { now = m[1]; form = 'lead'; }
    else return false;
    // «Кофе был в 8 и в 11», «нет, кофе в 8», «кофе исправь на 9 утра»: названо время, а не число чашек (24.12.2026).
    if (form !== 'swap' && (HOUR_SAID.test(now) || /(?:час|мин)[а-яё]* назад(?![а-яё])/u.test(now) || /(?<![а-яё])время(?![а-яё])/u.test(head) && !/экран/u.test(head))) {
      // «Выпил кофе», потом «нет, кофе в 8» — время этой же чашки. «Нет, в 8» без названия — вопрос о дневнике, как и раньше.
      const hour = form === 'lead' && fresh(lastSaved) && lastSaved.kind === 'tap' && turn - savedTurn <= 1 && lastSaved.date === todayISO() && /^(.*?)(?:^|\s)(в \S+(?: [0-5]\d)?(?: (?:утра|дня|вечера|ночи))?)$/u.exec(now);
      if (hour && nameScore(hour[1], lastSaved.counter.t)) { tapSame = lastSaved; submit('последний ' + lastSaved.counter.t + ' был ' + hour[2].replace(/^(в \d{1,2}) (?=[0-5]\d)/u, '$1:'), null, true); return true; }
      return false;
    }
    const amount = text => {
      const t = text.split(' ').filter(Boolean);
      for (let i = 0; i < t.length; i++) for (const n of [2, 1]) {
        if (i + n > t.length) continue;
        const v = DayQuantity.number(t.slice(i, i + n).join(' '));
        if (v != null && v > 0) return v;
      }
      return null;
    };
    const unitOf = text => text.split(' ').map(x => Q.durationUnits[x]).find(Boolean) || null;
    const nNow = amount(now), nWas = was ? amount(was) : null;
    if (!nNow || (form === 'swap' && !nWas)) return false;
    const date = todayISO(), entry = DB.days[date] || {};
    const all = [...DayChatMarks.counters().map(c => ({kind:'tap', c})), ...(DB.counters || []).map(c => ({kind:'time', c}))];
    const has = x => x.kind === 'tap' ? tapTotal(entry, x.c.k) > 0 : (cntVal({...entry, screen:entry.screen || {}}, x.c.k) || 0) > 0;
    const text = [head, was, now].join(' ');
    const scored = all.map(x => ({...x, score:nameScore(text, x.c.t)})).filter(x => x.score > 0);
    let pick = null;
    if (scored.length) {
      const best = Math.max(...scored.map(x => x.score)), top = scored.filter(x => x.score === best);
      pick = top.length === 1 ? top[0] : top.filter(has).length === 1 ? top.filter(has)[0] : null;
      if (!pick) return false;
    } else {
      // Без названия — только «не 2, а 3»: последняя запись чата или единственный счётчик с записью за сегодня.
      if (form !== 'swap') return false;
      // Названо что-то другое («энергия не 3, а 5») или последней была отметка шкалы — счётчик не трогаем (22.12.2026).
      if (fresh(lastSaved) && lastSaved.kind === 'marks') return false;
      const E = DayScaleWords.edit;
      const known = [...W.plain, ...W.fillers, ...E.verbs, ...E.fillers, ...Q.lead, ...Q.actions, ...Q.water.actions, ...Q.total, ...Q.times, ...Q.servings,
        ...Object.entries(Q.forms).flat(2), ...Object.keys(Q.durationUnits), ...Object.values(DayScaleWords.dates).flat()];
      const rest = DaySpeech.without(DaySpeech.target(text, DB.sections, DayScaleWords).text, known);
      if (rest.split(' ').some(t => t && DayQuantity.number(t) === null && !Q.tens.includes(t))) return false;
      const last = fresh(lastSaved) && (lastSaved.kind === 'tap' || lastSaved.kind === 'time') ? all.find(x => x.kind === lastSaved.kind && x.c.k === lastSaved.counter.k) : null;
      const used = all.filter(has);
      pick = last || (used.length === 1 ? used[0] : null);
      if (!pick) return false;
    }
    const {kind, c:counter} = pick;
    if (!has(pick)) { bubble('«' + counter.t + '»: сегодня записей нет. Ничего не изменено.'); return true; }
    // Последняя запись чата об этом же счётчике: «не два, а три» и «нет, три кофе» — о ней, а не обо всём дне («выпил два кофе» при одном утреннем).
    const own = fresh(lastSaved) && lastSaved.kind === kind && lastSaved.counter.k === counter.k && lastSaved.date === date ? lastSaved : null;
    if (kind === 'tap') {
      const current = tapTotal(entry, counter.k);
      // Поправка последней записи не трогает нажатия, сделанные раньше: было 3, «+1», «нет, два кофе» — станет 4. «Всего два» — обо всём дне.
      const last = own?.said && !Q.total.some(x => DaySpeech.has(spoken, x)) &&
        (form === 'swap' && nWas === own.said || form === 'lead' && nNow !== own.said && turn - savedTurn <= 3) ? own : null;
      const target = last ? current - own.said + nNow : nNow;
      setTap(date, counter, target, nNow, last || (own && current === own.said) ? nNow : Math.abs(target - current), last);
      return true;
    }
    // «Не три, а четыре» после «работал три часа»: единица — прежняя.
    const unit = unitOf(now) || unitOf(was) || (nWas && own?.said ? [60, 1].find(u => nWas * u === own.said) : null);
    if (!unit) return false;
    const to = nNow * unit, rows = cntLogOf(entry, counter.k);
    let from = nWas ? nWas * (unitOf(was) || unit) : null;
    if (from == null) {
      if (rows.length !== 1 && own?.said) from = own.said;
      else if (rows.length !== 1) { bubble('У «' + counter.t + '» сегодня несколько записей. Скажи, какую поправить: «не 2, а 3 часа».'); return true; }
      else from = rows[0].m;
    }
    setTime(date, counter, from, to, unit, own && from === own.said ? own : null);
    return true;
  }
  function scaleSwap(answer) {
    const W = DayScaleWords.fix;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[.!]+$/u, '').trim();
    let m = W.scaleSwap.exec(spoken), wasText, nowText;
    if (m) [, wasText, nowText] = m;
    else if ((m = W.scaleBack.exec(spoken))) [, nowText, wasText] = m;
    else return false;
    const metricOf = text => {
      const t = DaySpeech.without(text, W.fillers);
      const found = DB.metrics.filter(x => [x.t, ...(DayScaleWords.metrics[x.k] || [])].some(n => DaySpeech.clean(n) === t || (t.split(' ').length === 1 && fuzzy(t, DaySpeech.clean(n)))));
      return found.length === 1 ? found[0] : null;
    };
    const from = metricOf(wasText), to = metricOf(nowText);
    if (!from || !to || from === to) return false;
    const date = todayISO();
    let marks = DayChatMarks.allMarks(date).filter(x => x.metric.k === from.k);
    const last = fresh(lastSaved) ? savedMarks(lastSaved).filter(x => x.metric.k === from.k) : [];
    if (last.length) marks = marks.filter(x => last.some(l => l.section.k === x.section.k && l.moment?.id === x.moment?.id));
    if (!marks.length) { bubble('Сегодня нет отметки «' + from.t + '». Ничего не изменил.'); return true; }
    const mark = marks[0];
    const section = mark.moment ? DayChatMarks.current() : DayChatMarks.sections(date).find(s => s.k === mark.section.k);
    if (!section?.scales?.includes(to.k)) { bubble('В «' + mark.section.t + '» нет шкалы «' + to.t + '». Ничего не изменил.'); return true; }
    const owner = DayData.account.current()?.uid, oldLabel = labelOf(from, mark.value);
    ask('Уберу «' + from.t + ' — ' + oldLabel + '». Как отметить «' + to.t + '»?', DaySpeech.choices(to).map(option => ({name:option.label, run:() => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      const removed = DayChatMarks.removeMarks(date, mark, [from.k]);
      let saved;
      try { saved = DayChatMarks.save(date, section, [option]); } catch (e) { removed.undo(); throw e; }
      if (saved.undo) lastSaved = {kind:'marks', date, section, moment:saved.moment ? copy(saved.moment) : null, rows:[{key:to.k, value:option.value}]};
      const box = bubble('Исправлено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = section.t + ': ' + from.t + ' — ' + oldLabel + ' → ' + to.t + ' — ' + option.label;
      box.append(line);
      undoButton(box, [removed, saved].filter(r => r.undo), 'Отменено · ' + ruDate(date) + ' · ' + section.t);
    }})).concat([{name:'Не надо', run:() => bubble('Ничего не изменил.')}]));
    pending.level = {metric:to};
    return true;
  }
  function tagMove(answer) {
    const W = DayScaleWords.fix, x = DayScaleWords.erase;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[.!]+$/u, '').trim();
    const said = spoken.split(' ');
    if (!x.yesterday.some(v => DaySpeech.has(spoken, v))) return false;
    if (!x.move.some(v => DaySpeech.has(spoken, v)) && !W.tagWas.some(v => said.includes(v))) return false;
    const date = todayISO(), yd = spokenDate('yesterday');
    const rows = DayChatMarks.tagsOf(date).map(r => ({...r, score:nameScore(spoken, r.tag)})).filter(r => r.score >= 1);
    if (!rows.length) return false;
    const best = Math.max(...rows.map(r => r.score)), top = rows.filter(r => r.score === best);
    if (new Set(top.map(r => r.tag)).size > 1) return false;
    // «Вчера была тренировка», «тоже была вчера» — рассказ о вчерашнем дне, сегодняшнюю отметку не трогаем; перенос — только поправка:
    // «тренировка была вчера», «нет, вчера была тренировка», «перенеси» (Астамур «Да», 22.12.2026). «Не было» — не перенос.
    const asked = W.tagFix.includes(said[0]) || DaySpeech.has(spoken, 'не сегодня') || x.move.some(v => DaySpeech.has(spoken, v));
    const dayAt = said.findIndex(w => x.yesterday.includes(w)), wasAt = said.findIndex(w => W.tagWas.includes(w));
    if (said.some((w, i) => w === 'не' && W.tagWas.includes(said[i + 1])) || !asked && (dayAt < wasAt || said.some(w => W.tagAlso.includes(w)))) return false;
    const row = top.at(-1);
    const to = DaySpeech.target(spoken, DayChatMarks.sections(yd), DayScaleWords).targets;
    const toSection = to.length === 1 ? to[0] : row.moment ? DayChatMarks.current() : DayChatMarks.sections(yd).find(s => s.k === row.section.k);
    if (!toSection?.tags?.includes(row.tag)) { bubble('Вчера в «' + (toSection?.t || row.section.t) + '» нет тега «' + row.tag + '». Ничего не перенёс.'); return true; }
    const removed = DayChatMarks.removeTag(date, row);
    let added;
    try { added = DayChatMarks.saveTags(yd, [{section:toSection, tag:row.tag}]); } catch (e) { removed.undo(); throw e; }
    lastSaved = null;
    const box = bubble('Перенесено · ' + row.tag);
    const line = document.createElement('strong');
    line.textContent = ruDate(date) + ' → ' + ruDate(yd) + ' · ' + toSection.t;
    box.append(line);
    undoButton(box, [removed, added].filter(r => r.undo), 'Отменено · ' + row.tag + ' · ' + ruDate(date));
    return true;
  }
  function fixDurationPhrase(answer) {
    const date = todayISO();
    const found = DayQuantity.durationSwap(answer, DB.counters, DayChatMarks.sections(date));
    if (!found) return false;
    const {counter, from, to} = found;
    const receipt = DayChatMarks.fixDuration(date, counter, from, to);
    if (!receipt) { bubble('«' + counter.t + '»: сегодня нет записи на ' + durRu(from) + '. Ничего не изменено.'); return true; }
    const was = lastSaved?.kind === 'time' && lastSaved.id === receipt.id ? lastSaved : null;
    lastSaved = {kind:'time', date, counter:{...counter}, said:to, total:receipt.total, id:receipt.id};
    if (was) was.next = lastSaved;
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

  // Один узнаватель своих названий (Астамур, 08.12.2026). Работает, когда обычный разбор ничего не нашёл.
  let saidOwn = null;
  function ownFind(original) {
    const now = DayChatMarks.current();
    return DaySpeech.ownNames(DaySpeech.repairDictation(original, DayScaleWords), {
      scales:DB.metrics, tags:[...DB.sections, now].flatMap(s => s.tags || []), taps:DayChatMarks.counters(), times:DB.counters || [],
      sections:[...DB.sections, now].flatMap(s => [s.t, s.w, ...(DayScaleWords.sections[s.k] || [])].filter(Boolean))
    }, DayScaleWords);
  }
  function ownNames(original, date) {
    if (saidOwn) return false;
    const O = DayScaleWords.own, found = ownFind(original);
    if (!found) return false;
    const owner = DayData.account.current()?.uid;
    const again = text => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      // «Вчера был кофе» вставал в сегодня, «20 декабря прагулка» — во вчера: день фразы не теряем (25.12.2026).
      inWords(original, () => { saidOwn = original; try { submit(inDay(text, date), null, true); } finally { saidOwn = null; } });
    };
    if (found.confirm && isMedicine(found.confirm)) ask(O.ask.replace('%s', found.confirm), [{name:O.yes, run:() => again(found.confirm)}, {name:O.no, run:() => bubble(O.left)}]);
    else again(found.confirm || found.text);   // «йога» — «Йога для спины»: отмечаем сразу, есть «Отменить» (Астамур, 24.12.2026)
    return true;
  }
  // Бот понял из фразы одну шкалу и собрался спросить её деление, а с точными названиями фраза читается целиком (23.12.2026).
  function ownMore(original, parsed, sections, options, date) {
    const one = parsed.intents?.length === 1 ? parsed.intents[0] : null;
    if (saidOwn || !(one ? one.needsValue || one.missing : parsed.needsSection)) return false;
    const found = ownFind(original);
    if (!found || found.confirm) return false;
    const text = DaySpeech.clean(found.text);
    if (DB.metrics.filter(m => DaySpeech.has(text, m.t)).length < 2) return false;
    const whole = DaySpeech.parse(found.text, sections, DayChatMarks.current(), DB.metrics, DayScaleWords, options);
    // Рядом назван тег («…, третиноин») — шкалы и теги раскладывает общий разбор.
    const clear = whole.intents ? whole.intents.length > 1 && whole.intents.some(i => i.options && !i.needsValue)
      : whole.needsSection ? !whole.metricKey : sections.some(s => (s.tags || []).some(t => DaySpeech.has(text, t)));
    return clear && ownNames(original, date);
  }
  /* Лишние слова рядом с понятным фактом (Астамур, 20.12.2026): обычные слова, которые не совпали ни с одной
     отметкой и ни с одним словом человека, бот отбрасывает молча и пишет факт с «Отменить». Только простой случай:
     одно название, без другого дня, без лишнего числа, без чужого человека и без вопроса. Сложное («Понял так»)
     сюда не попадает и идёт по прежним правилам. */
  /* Вопрос, который никто не разобрал (Астамур, 20.12.2026): «Не понял вопрос» и два-три примера на названиях человека.
     Кнопок «Создать отметку» и «В дневник» на вопрос нет. */
  /* Записи соседей (Астамур, 21.12.2026: «видны все отметки всех 3 приложений»): еда и добавки Meal, тренировки Sport и весь
     день из трёх приложений — из витрин (shared/happy-journal.js). Связь с соседом выключена — его записей бот не называет.
     Только читает; про записи самого Day отвечают свои правила выше. */
  function journalAnswer(original) {
    const J = window.HappyJournal;
    if (!J || !DayData.signedIn() || typeof jEvents !== 'function') return null;
    const read = f => { try { return f(); } catch (e) { return null; } };
    const sport = read(() => DayBoot.store.neighbor('sport', 'summary').all()) || [];
    const links = window.DayAppLinks ? DayAppLinks.list() : null;
    const meal = DB.mealLink && DB.mealLink.days ? {days:DB.mealLink.days, secs:DB.mealLink.secs || []} : null;
    const at = t => { const m = /^(\d{2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : 1e4; };
    const events = d => (read(() => jEvents(d).filter(DayFeed.own).map(J.event).filter(Boolean).map(x => Object.assign({app:'day', kind:'mark'}, x))) || [])
      .concat(J.day(d, {meal, sport}, links, 'day')).sort((a, b) => at(a.t) - at(b.t));
    return J.answer(original, {self:'day', lang:ownRu ? 'ru' : null, today:todayISO(), hour:new Date().getHours(), events, linked:a => !window.DayAppLinks || DayAppLinks.on(a), mealDay:d => mealDay(d)});
  }
  /* Знание правил и вопрос, которого правила не знают (Астамур, 21.12.2026, shared/happy-know.js): «как недосып влияет
     на тренировку» — ответ с источниками; вопрос вне знаний — без записи, ответ модели (если страница её дала) или «пока не знаю».
     Вопрос о своих записях («как у меня…») остаётся «Связям» и правилам Day. Язык — как у остальных ответов Day. */
  function knowLang() { return ownRu ? 'ru' : null; }
  let lastFact = null;   // последняя справка и когда она была: «не понял, объясни проще» (live.js)
  function knowRule(original) {
    const K = window.HappyKnow;
    // Тревожные фразы — свой текст помощи Day (правила distress), не база знаний.
    if (!K || K.personal(original) || DayScaleWords.inDistress(original)) return false;
    // «Хочу убрать кофеин во второй половине дня» — решение человека, а не вопрос: справку на него не читаем (карта ситуаций 167).
    if (!/\?/u.test(original) && DayScaleWords.know.plan.test(DaySpeech.clean(original))) return false;
    const k = K.answer(original, 'day', knowLang()), was = lastFact;
    if (!k) return false;
    sayFact(k);
    if (was && globalThis.HappyKnowledge?.whence?.(original)) lastFact = {...was, turn};   // «откуда это?», потом «объясни проще» — о самой справке, а не о списке источников
    return true;
  }
  function sayFact(k) {
    lastFact = {turn, text:factText(k), sources:factSources(k).trim()};
    return bubble([k.title].concat(k.lines).join('\n') + factSources(k));
  }
  /* Вопрос записан в базе знаний слово в слово — её ответ раньше своих правил: «чем лечить кашель» получало «к врачу», «сколько раз в день
     чистить зубы» — «Записей пока нет», «ребёнка ударило током» — «Записать это в дневник?» (24.12.2026). Что с чем связано, показывают
     записи: человек отмечает и то и другое — отвечают «Связи», нет — справка. Вид ответа прежний: о кофе и сне — со «Сравнить». */
  function baseFirst(original) {
    const K = window.HappyKnow;
    if (!K?.first || !ownRu || DayChatText.isCommand(original) || DayScaleWords.inDistress(original)) return false;
    const ownPair = () => { const q = linksRead(original)?.q; return !!q && !!marked(q).length && !!(q.mk || q.scales?.length); };
    const k = K.first(original, 'day', 'ru') || !ownPair() && K.first(original, 'day', 'ru', false);
    if (!k) return false;
    if (didAsk(original, k)) return true;   // «спал 5 часов, это мало» — и ответ базы, и сон (25.12.2026)
    if (relate(original, k.topic)) return true;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(original, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    linksCtx = null;
    if (DayScaleWords.advise.form.test(spoken) || DayLive.first(original)?.kind === 'fact') sayAdvice(k, original, spoken); else sayFact(k);
    besidePill(K.missed?.(original));   // «пропустил таблетку, что делать» — справка и сам пропуск
    return true;
  }
  /* Слова без вопроса, записанные в базе слово в слово: «туман в голове после ковида», «закончились таблетки». Справку на них дают и Meal, и Sport, а Day
     предлагал один дневник или говорил «Не разобрал, какую отметку поставить». Теперь сразу под словами человека справка, ниже прежний ответ
     (28.12.2026). Фраза сначала проходит прежний путь целиком: записалось своё (отметка, счётчик, заметка о пропуске) — справки нет. */
  let baseCard = null;
  function baseStory(original) {
    const K = window.HappyKnow, B = globalThis.HappyKnowledge;
    // У «мне одиноко» свой ответ. Последним стоит уже не она, а ответ — читаем часть фразы.
    if (!K?.first || !B?.same || !ownRu || DayChatText.isCommand(original) || DayScaleWords.inDistress(original) || DayLive.last(original)?.kind === 'low' || Array.from(thread.children).at(-1) !== said) return;
    const about = original.replace(/(?<![а-яё])(?:у меня|я|мне|меня|сегодня|вчера)(?![а-яё])\s?/giu, '');
    const text = [saidWhole, original, about].find(x => x && B.same(x));
    if (text) baseCard = () => K.first(text, 'day', 'ru', true, true);
  }
  // «Не разобрал…» и «к врачу» (unread) справка заменяет: под ней «Записать это в дневник?». Просьбу и вопрос о здоровье («посмотри мои анализы») записать не предлагаем.
  function factAbove(original) {
    const all = Array.from(thread.children), replies = all.slice(all.indexOf(said) + 1), k = replies.some(n => n.querySelector('.dc-undo')) ? null : baseCard();
    if (!k) return;
    linksCtx = null;
    const fact = sayFact(k);
    said.after(fact);
    const unread = replies.filter(n => DayScaleWords.unread.test(n.textContent));
    if (unread.includes(pending?.box)) pending = null;
    for (const n of unread) { n.dcOptions?.remove(); n.remove(); }
    const hints = DaySpeech.dateHints(original, DayScaleWords), date = hints.length === 1 ? spokenDate(hints[0]) : home && !hints.length ? home.date : todayISO();
    if (unread.length && !medicalAsk(original) && !DayLive.asks(original) && !DayChatMarks.available(date)) { said.dcDay = date; offerDiary(date, saidWhole || original); }
    if (pending) pending.underFact = true;
    showStart(fact, thread.lastElementChild, 24);
  }
  /* Ответ на «Записать это в дневник?» словами (01.01.2027): «не два часа, а час» правит фразу и спрашивает о новой,
     «убери каток, мы не пошли» — не пишем. Раньше бот предлагал записать и саму поправку. */
  function diaryFix(answer, prior) {
    const last = prior?.diary; if (!last) return false;
    const said = DaySpeech.clean(answer), flat = said.replace(/,/g, ' ').replace(/\s+/g, ' ').trim(), own = last.own.toLowerCase().replace(/ё/g, 'е');
    const again = (date, text, note) => { pending = null; bubble(note); offerDiary(date, text); if (pending) pending.fixed = true; return true; };
    const LEAD = '^(?:(?:ой|нет|точнее|вернее|только|а) )*', no = new RegExp(LEAD + 'не (.+?) а (.+)$', 'u').exec(flat), yes = new RegExp(LEAD + '(.+?) а не (.+)$', 'u').exec(flat);
    const old = no ? no[1] : yes?.[2], fresh = no ? no[2] : yes?.[1];
    const at = old ? (' ' + own).indexOf(' ' + old) : -1;   // слово целиком, у длинного можно другое окончание: «час» — не «часто», «велосипед» — «велосипеде»
    if (at >= 0 && /^[а-я]*/u.exec(own.slice(at + old.length))[0].length <= (old.length > 4 ? 2 : 0)) { const text = last.own.slice(0, at) + fresh + last.own.slice(at + old.length); return again(last.date, text, 'Поправил: «' + text + '»'); }
    const day = new RegExp(LEAD + '(?:это )?(?:(?:все )?(?:было|случилось) )?(вчера|позавчера)(?: (?:было|случилось))?$', 'u').exec(flat);
    if (day) { const date = isoAdd(todayISO(), day[1] === 'вчера' ? -1 : -2); return again(date, last.own, 'Запись будет за ' + ruDate(date) + '.'); }
    if (/^(?:нет|ой|а) (?:(?:я|мы|это|все|так) )*не (?:было|был[аи]?|\S+(?:л|ла|ли|лся|лась|лись))$/u.test(flat)) { pending = null; bubble('Фраза осталась в чате.'); return true; }
    if (/^(?:(?:нет|ой|лучше|а) )*(?:убери|удали|сотри|не (?:надо|нужно)|не записывай|не пиши)(?: |$)/u.test(said) && (/(?:^| )не (?:пошли|пошел|пошла|поехали|стали|стал|стала|было|был|получилось|состоял\S+)(?: |$)/u.test(said) || said.split(' ').slice(1).some(w => w.length > 3 && own.includes(w.slice(0, 4))))) { pending = null; bubble('Фраза осталась в чате.'); return true; }
    return false;
  }
  function offerDiary(date, own, done = () => {}) {
    const owner = DayData.account.current()?.uid;
    ask('Записать это в дневник?', [
      {name:'Да', run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        DayChatText.diary(date, own, {ask, bubble, button});
        done();
      }},
      {name:'Нет', run:() => { bubble('Фраза осталась в чате.'); done(); }}
    ]);
    if (pending) pending.diary = {date, own};
  }
  /* Личный вопрос о здоровье («почему у меня третий день болит голова», «холестерин 6,2 это плохо?», «сколько мелатонина
     мне пить»): диагнозов и доз бот не называет, отвечает общий текст shared/happy-know.js — «к врачу» (карта ситуаций 135–137,
     23.12.2026). Запись («запиши: болит голова»), своё название во фразе и вопрос о своих записях идут прежним путём. */
  const medicalAsk = text => !!window.HappyKnow?.medical?.(text);
  function medicalRule(original) {
    const K = window.HappyKnow, said = K?.medical ? K.medical(original) : null;
    if (!said || !ownRu || DayChatText.isCommand(original) || DayScaleWords.inDistress(original)) return false;
    const read = linksRead(original);
    if (read && read.q.ask === 'med') return false;   // «стоит ли мне бросить таблетки» — прежний ответ о записях и враче
    linksCtx = null;
    ownLanguage(bubble([said.title].concat(said.lines).join('\n')), original);
    // «Выпил кофе, у меня диабет, пропустил таблетку, что делать» — вопрос к врачу, а кофе записываем (28.12.2026)
    const x = K.beside?.(original), did = x && !x.habit ? x.did.split(/[;!?\n]+|[.,](?!\d)/).map(p => p.trim()).filter(p => SICK_DID.test(DaySpeech.clean(p)) && ownMark(p)).join(', ') : '';
    if (did) submit(did, null, false, SHOWN);
    return true;
  }
  /* О лекарстве, которое человек пьёт, — справка базы, а не «Про лекарства не подскажу» (Астамур, «Показывать справку», 25.12.2026): «пропустил таблетку,
     это опасно?», «стоит ли мне бросить таблетки». Какие справки о лекарстве есть, знает shared/happy-know.js; нет такой — прежние ответы. */
  function medicineRule(original, twice = false) {
    if (!ownRu || DayChatText.isCommand(original) || DayScaleWords.inDistress(original)) return false;
    const k = window.HappyKnow?.medicine?.(original, 'day', 'ru');
    if (!k || twice && (k.missed || !/^kb:(?:extra-dose|missed-birth-pill)-med$/.test(k.topic))) return false;
    const read = k.topic === 'kb:med-stop-med' && linksRead(original);
    linksCtx = null;
    sayFact(k);
    besidePill(k);
    // под «стоит ли мне бросить таблетки» остаётся предложение выгрузить записи для врача (Астамур, 22.12.2026)
    if (read && read.q.ask === 'med') { linksNow = read.layer; linksSay({ask:'med', card:true}); }
    return true;
  }
  /* Сам пропуск и сделанное в той же фразе («выпил кофе, пропустил таблетку, что делать?») пишутся, как сказанные отдельно; делит фразу shared/happy-know.js */
  function besidePill(k) {
    if (!k) return;
    if (k.missed) skipTag(k.missed, undefined, k.missed);
    // «жим 60 на 10», «банан 100 г» без глагола — тоже сделанное: Day скажет, куда это записать
    const did = k.rest.filter(x => { const c = DaySpeech.clean(x); return SICK_DID.test(c) || DID_LEVEL.test(c) || /\d\s*(?:на\s*\d|(?:к?г|гр|грамм\S*|мл|л|км)(?![а-яё]))/iu.test(x); }).join(', ');
    if (did) submit(did, null, false, SHOWN);
  }
  /* «Выпил кофе пропустил таблетку» без запятой, как в диктовке: Day искал один тег на всю фразу, и кофе терялся. Пропуск — отдельная её часть (28.12.2026) */
  function pillApart(original) {
    const k = ownRu && !/[,.;!?\n]/u.test(original) && window.HappyKnow?.missed?.(original, true);
    const at = k?.missed ? original.toLowerCase().indexOf(k.missed.toLowerCase()) : -1;
    if (at < 0) return original;
    const end = at + k.missed.length, before = original.slice(0, at).replace(/\s+(?:и|а|но)\s*$/iu, ''), after = original.slice(end).replace(/^\s*(?:и|а|но)\s+/iu, '');
    return k.rest.length || ownMark(before.trim()) ? [before, original.slice(at, end), after].map(x => x.trim()).filter(Boolean).join(', ') : original;
  }
  /* Вопрос с названной болезнью, беременностью или лечением: «у меня больное сердце, сколько спать», «я беременна, можно ли кофе», «во сколько ложиться
     при гипертонии». Совет для здоровых здесь не подходит (карта ситуаций 218, 24.12.2026): отвечает справка именно об этом или «к врачу».
     Рассказ («у меня диабет, сахар 7»), вопрос о своих записях и о приложении идут прежним путём. Сделанное в той же фразе
     («у меня мигрень, спал 5 часов, что делать») записывается, как сказанное отдельно. */
  const SICK_ASK = /^(?:(?:а|и|то|так|скажи|подскажи) )*(?:сколько(?! раз(?: |$)| (?:дней|недель|месяцев) (?:я|уже|подряд))|(?:во|до|со?) скольк[ио]|можно|нельзя|что (?:мне )?(?:делать|можно|нельзя|лучше|есть|поесть|съесть|пить|попить|выпить|приготовить|помогает|поможет)|как(?!(?: будто| бы| только| и| раз| же)?$| (?:будто|бы|только|и|раз|же|всегда|обычно) | (?:хорошо|здорово|классно|круто|приятно|тяжело|трудно|страшно|обидно|жаль|плохо|рада?|я устал[аи]?)(?: |$))|как(?:ой|ая|ое|ие|ую|им|ими) (?!же )|чем (?:(?:ее|его|их|это) )?(?:лечить|снять|помочь|заменить|можно)|когда (?:можно|лучше|нужно|надо|стоит|начинать|ложиться|вставать|мне можно|мне лучше)|(?:стоит|надо|нужно|можно|следует|полезн[аоы]|вредн[аоы]|опасн[аоы]|безопасн[аоы]|помогает|помогут|поможет) ли)(?: |$)/u;
  const SICK_TAIL = /(?:^| )(?:при|если|после|во время|на фоне|с|со|когда) (?=[а-я])/u;
  const SICK_DID = /(?:^| )(?<!(?:^| )(?:не|если|когда|чтобы|бы) )(?:(?:(?:по|про)?спал|уснул|заснул|встал|пил|выпил|съел|поел|(?:по|вы)?гулял|ходил|прош(?:ел|ла)|(?:по|про)?бегал|пробежал|работал|читал|(?:вы)?курил|медитировал|плавал)[аи]?|лег|легла|легли|проснул(?:ся|ась|ись)|(?:по)?занимал(?:ся|ась)|(?:по)?тренировал(?:ся|ась))(?= |$)|^[а-я]+(?: [а-я]+)? \d{1,2}(?: из \d+)?$/u, SICK_IF = /^(?:если|когда|чтобы|при|после|перед|вдруг) /u;
  function sickAsk(original) {
    const K = window.HappyKnow, B = globalThis.HappyKnowledge;
    if (!K || !ownRu || !B?.health?.(original) || DayScaleWords.inDistress(original) || DayChatText.isCommand(original)) return false;
    const spoken = DaySpeech.clean(original), words = spoken.split(' ');
    if (DayScaleWords.links.adviseApp.test(spoken)) return false;
    let ask = null;
    if (SICK_ASK.test(spoken)) { const at = spoken.search(SICK_TAIL); if (at > 0 && B.health(spoken.slice(at)) && !K.personal(original)) ask = spoken; }
    else for (let i = 1; i < words.length && i < 9 && !ask; i++) {
      const rest = words.slice(i).join(' ');
      if (SICK_ASK.test(rest) && B.health(words.slice(0, i).join(' ')) && !K.personal(rest)) ask = rest;
    }
    if (!ask) return false;
    const did = original.split(/[;!?\n]+|[.,](?!\d)/).map(x => x.trim()).filter(x => { const c = DaySpeech.clean(x); return c && !B.health(x) && !SICK_ASK.test(c) && !SICK_IF.test(c) && SICK_DID.test(c); }).join(', ');
    if (!did && SICK_DID.test(spoken) && /\d/.test(spoken)) return false;   // «у меня мигрень спал 5 часов что делать» одной фразой: сделанное отделить нельзя, разберёт прежний путь
    // «Выпил кофе, сколько нурофена можно в день» — справка о таблетке и сам кофе. «С какими лекарствами нельзя магний» без «?» записано в базе
    const pill = K.medicine?.(original, 'day', 'ru'), k = pill || K.answer(original, 'day', 'ru') || baseCard?.();
    linksCtx = null;
    if (k) { lastFact = {turn, text:factText(k), sources:factSources(k).trim()}; bubble([k.title].concat(k.lines).join('\n') + factSources(k)); }
    else { B.miss(original, 'day'); bubble(K.SAY.ru.doctor); }
    const skip = pill || k && K.missed?.(original);   // «пропустил таблетку от давления, что делать» — справка и сам пропуск
    if (skip) besidePill(skip); else if (did) submit(did, null, false, SHOWN);
    return true;
  }
  /* Сделанное и вопрос рядом: «я выпил две чашки кофе, как уснуть», «спал 5 часов, как взбодриться», «тревога 4, как мне успокоиться». Отвечала либо
     справка, и кофе молча терялся, либо запись, и терялся вопрос (карта ситуаций 127, 24.12.2026). Сначала справка, потом запись: её уточнение остаётся
     последним. Состояние словами («тревога сильная, что делать?») — просьба о совете, а не отметка; чужое, привычка и план идут прежним путём. */
  const DID_ASK = /^(?:(?:а|и|но|то) )?(?:почему|отчего|зачем)(?: |$)/u, DID_RATE = /^(?:(?:а|и|но) )?это (?:не )?(?:много|мало|нормально|хорошо|плохо|вредно|полезно|опасно|поздно|рано)(?: |$)/u;
  const DID_LEVEL = /^[а-я]+(?: [а-я]+)? (?:ноль|один|два|три|четыре|пять|шесть|семь|восемь|девять|десять)$/u;
  function didAsk(original, known) {
    const K = window.HappyKnow, B = globalThis.HappyKnowledge, W = DayScaleWords, spoken = DaySpeech.clean(original), asks = [], did = [];
    if (!K || !ownRu || W.inDistress(original) || medicalAsk(original) || B?.health?.(original) || DayChatText.isCommand(original) || WRITES.test(original)) return false;
    if (!known && B?.sure?.(original)) return false;   // записан в базе слово в слово: «проснулся в 4 утра, как снова уснуть» — вопрос, а не подъём
    const date = todayISO(), sections = DayChatMarks.sections(date), writes = x => {
      const live = DayLive.first(x);
      if (/(?:^| )(?:проснул|встал)/u.test(DaySpeech.clean(x))) return live?.kind === 'sleep';   // «вес встал», «проснулся среди ночи» — подъёма со временем нет
      return ownMark(x) && !/(?:^| )(?:плюс|минус) /u.test(DaySpeech.clean(x)) || x.split(W.join).some(p => p && countPart(p, date, sections)) || ['sleep', 'slept_for'].includes(live?.kind)
        || live?.kind === 'timed' && (beside || /^(?:(?:я|вчера|сегодня|ночью|днем|всего|только|почти) )*(?:по|про)?спал[аи]?(?: (?:вчера|сегодня|ночью|днем|всего|только|почти))*$/u.test(live.what));
    };
    // Без знаков препинания, как в диктовке («спал 5 часов это мало»), где кончается сделанное, знает общий разбор. «Это плохо» — вопрос, если стоит «?» или он узнал вопрос.
    const beside = K.beside(original), cut = original.split(/[;!?\n]+|[.,](?!\d)/).map(t => t.trim()).filter(Boolean), rate = /\?\s*$/u.test(original) || beside || known;
    if (beside?.habit) return false;
    for (const x of cut.length === 1 && beside ? [beside.did, beside.ask] : cut) {
      const c = DaySpeech.clean(x);
      if (SICK_ASK.test(c) || DID_ASK.test(c) || DayLive.asks(x) || rate && DID_RATE.test(c) || beside && c === DaySpeech.clean(beside.ask)) asks.push(x);
      else if ((SICK_DID.test(c) || DID_LEVEL.test(c)) && !SICK_IF.test(c) && !DayLive.aside(x)) did.push(x);
      else return false;
    }
    if (asks.length !== 1 || !did.some(writes) || K.personal(asks[0].replace(/(?<![а-яё])мне(?![а-яё])\s?/iu, ''))) return false;
    // «Стоит ли», «это влияет на сон», «как отметить»: у этих ответов свои кнопки. «Проснулся в четыре, как уснуть» — ещё не подъём.
    const ask = DaySpeech.clean(asks[0]).replace(/настроени\S*/gu, '');
    if (W.advise.decide.test(spoken) || W.links.adviseApp.test(ask) || W.relate.verb.test(spoken) && W.relate.things.some(t => t.re.test(spoken))) return false;
    if (/(?:^| )(?:проснул|встал)/u.test(spoken) && /(?:^| )(?:уснуть|заснуть|засыпать)(?: |$)/u.test(spoken)) return false;
    // О себе («я выпил», «мне», «сегодня») база молчит: запись важнее. Спрашиваем её без этих слов, потом — одним вопросом.
    const about = original.replace(/(?<![а-яё])(?:у меня|я|мне|меня|сегодня|вчера)(?![а-яё])\s?/giu, '').replace(/(?<![а-яё])поспал/giu, 'спал');
    const find = text => K.answer(text, 'day', 'ru');
    const k = known || [original, about, asks[0]].reduce((was, text) => was || find(text), null) || beside && K.besideFind(about, beside, find);
    if (!k && !beside) return false;
    linksCtx = null;
    if (k) { lastFact = {turn, text:factText(k), sources:factSources(k).trim()}; bubble([k.title].concat(k.lines).join('\n') + factSources(k)); }
    else { B?.miss?.(asks[0], 'day'); bubble(K.SAY.ru.none.split(/(?<=\.)\s/u)[0]); }   // «выпил кофе, это заменит завтрак»: справки нет, а сделанное пишем
    submit(did.join(', '), null, false, SHOWN);
    return true;
  }
  /* Рассказ и вопрос рядом, а отметить нечего: «работал до ночи, как теперь уснуть», «съел рыбу, как часто её можно есть». Отвечаем на вопрос,
     а не предлагаем записать его в дневник (25.12.2026). Рассказ с отметкой разбирает didAsk. ask — что осталось от фразы после еды и тренировки. */
  function storyAsk(original, ask) {
    const K = window.HappyKnow, x = ownRu && K?.beside ? K.beside(original) : null;
    if (!x || ask && DaySpeech.clean(ask) !== DaySpeech.clean(x.ask) || K.personal(x.ask) || DayScaleWords.inDistress(original) || globalThis.HappyKnowledge?.health?.(original) || DayChatText.isCommand(original) || WRITES.test(original)) return false;
    const k = K.besideFind(original, x, text => K.answer(text, 'day', 'ru'));
    if (!k) return false;
    linksCtx = null;
    return sayFact(k);
  }
  /* Просьба о совете («стоит ли мне бросить кофе», «что делать с тревогой») — общая справка из базы знаний, а не отказ
     (Астамур, «Да» 22.12.2026). Справка не про этого человека: «Да,» и «Нет,» в начале убираем, чтобы ответ не звучал решением
     за него. Своя отметка из вопроса — кнопкой, записи со справкой не смешиваем. Лекарства, беда и вопрос о записях
     идут прежними путями. Нет в базе — false: отвечают прежние правила и noInfo. */
  function adviceTopic(original) {
    const K = window.HappyKnow, W = DayScaleWords.advise, S = DayScaleWords.links;
    if (!K || !ownRu || DayScaleWords.inDistress(original)) return false;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(original, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    // Привычка или обычный вопрос со словом «плохо» (Астамур, «Да» 22.12.2026): справка известна или известно, что её нет.
    const known = globalThis.HappyKnowledge?.direct(original);
    if (known !== undefined) {
      const said = known && K.answer(original, 'day', 'ru');
      linksCtx = null;
      if (said) sayAdvice(said, original, spoken);
      else { globalThis.HappyKnowledge.miss(original, 'day'); refuse(W.noInfoShort, original); }
      return true;
    }
    if (!W.form.test(spoken) || (W.asked.test(spoken) && !/\?\s*$/u.test(original)) || S.adviseApp.test(spoken) || S.unwell.test(spoken)) return false;
    // О лекарстве и лечении справки нет: отвечает прежний отказ со словами про врача.
    if (S.med.test(spoken)) { const read = linksRead(original); return !!read && read.q.ask === 'med' && linksAsk(original); }
    const same = !W.symptom.test(spoken) && !globalThis.HappyKnowledge?.health?.(original) && W.same.find(r => r[0].test(spoken));   // «можно ли спать днём при диабете»: без болезни в вопросе ответ был бы для здоровых
    const topic = (same ? same[1] : spoken.replace(W.worth[0], W.worth[1]).replace(W.strip, ' ').replace(/\s+/g, ' ').trim()) + '?';
    if (W.alarm.test(spoken) || (W.symptom.test(spoken) && !globalThis.HappyKnowledge?.exact(topic))) { noAdvice(spoken); return true; }
    const k = K.answer(topic, 'day', 'ru');
    if (!k) return false;
    linksCtx = null;
    sayAdvice(k, original, spoken);
    return true;
  }
  // «Стоит ли …», на что справки не нашлось: прежний поиск её тоже не даёт — он принял бы «стоит» за «вес стоит».
  function adviceMissed(original) {
    const said = DaySpeech.clean(original), W = DayScaleWords.advise;
    return ownRu && W.form.test(said) && W.decide.test(said);
  }
  // Справка одним абзацем: без «Да,» в начале и без строки «Отметить можно …».
  function factText(k) {
    // У тем happy-know.js заголовок отдельный («Сколько спать»), у базы первая строка — начало ответа.
    const text = (String(k.topic).startsWith('kb:') ? [k.title] : []).concat(k.lines).filter(x => !/^Отметить можно /u.test(x)).join(' ');
    return text.replace(/^(?:Да|Нет)[,.] (.)/u, (_, x) => x.toLocaleUpperCase('ru'));
  }
  const factSources = k => k.sources.length ? '\n\n' + k.sourcesWord + ': ' + k.sources.map(x => x.t).join('; ') : '';
  /* «Мне кажется, кофе вызывает тревожность, стоит ли мне бросить?» (Астамур, «Да» 22.12.2026): общая справка, а как это
     у человека — смотрит он сам. Отмечает и то и другое — «Сравнить» и «Начать наблюдение»; чего-то не отмечает — завести.
     Без кнопки ничего не создаётся. Слова и пары — words.js, relate. На «влияет ли» о своих отметках отвечают «Связи». */
  function relate(original, card = null) {   // card — справка, записанная ровно на этот вопрос: о другом («кофе без кофеина мешает спать?») — отвечает она одна
    const K = window.HappyKnow, R = DayScaleWords.relate, L = DayScaleWords.links;
    if (!K || !ownRu || DayScaleWords.inDistress(original)) return false;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(original, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    if (L.unwell.test(spoken) || L.med.test(spoken) || DayScaleWords.advise.alarm.test(spoken) || R.command.test(spoken) || DayChatText.isCommand(original)) return false;
    const asked = /\?\s*$/u.test(original) || R.li.test(spoken) || K.isQuestion(original, true);
    if (!(R.claim.test(spoken) || (R.verb.test(spoken) && (asked || R.guess.test(spoken))) || (R.from.test(spoken) && asked && !R.past.test(spoken)))) return false;
    const thing = R.things.map(t => ({t, m:t.re.exec(spoken)})).find(x => x.m);
    if (!thing) return false;
    const rest = (' ' + spoken + ' ').replace(thing.m[1], ' ').replace(R.skip, ' ');
    const effect = R.effects.map(e => ({e, at:rest.search(e.re)})).filter(x => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.e;
    if (!effect) return false;
    if (card && 'kb:' + globalThis.HappyKnowledge?.find(R.facts[thing.t.k]?.[effect.k] || '')?.id !== card) return false;
    const t = thing.t, own = linksRead(original);
    if (own?.q.period) return false;   // «как кофе влиял на сон за месяц» — вопрос о записях
    // Что из этого человек отмечает, решает разбор «Связей»: его названия, формы слов, несколько похожих отметок.
    const read = [thing.m[1], t.ask || t.name].map(w => linksRead('как ' + w + ' влияет на ' + effect.on)).find(r => r && marked(r.q).length) || linksRead('как ' + t.name + ' влияет на ' + effect.on);
    if (typeof dayLinks !== 'function') return false;
    const q = read?.q || {}, mark = id => read?.layer.data.marks().find(f => f.id === id), scale = k => DB.metrics.find(m => m.k === k);
    // own — «телефон перед сном» не то же, что «Сразу в телефон» утром: здесь названию нужно своё слово.
    const marks = marked(q).filter(id => !t.own || t.own.test(DaySpeech.clean(mark(id).name))), scales = (q.mk ? [q.mk] : q.scales?.length ? q.scales : q.near || (effect.k === 'sleep' ? DayScaleWords.period.sleepScales : [effect.k])).filter(scale);
    if (own?.q.ask === 'pair' && R.direct.test(spoken)) return false;
    const fact = R.facts[t.k]?.[effect.k], k = fact && globalThis.HappyKnowledge?.answer(fact, {app:'day'});
    const head = k ? factText({topic:'kb:', title:k.text.split('\n')[0], lines:[]}) + factSources({sources:k.sources, sourcesWord:R.sources}) : '';
    // Речь о другом человеке («у подруги кофе вызывает тревожность»): справку даём, а его записей здесь нет.
    if (R.other.test(spoken)) { if (!head) return false; linksCtx = null; ownLanguage(bubble(head), original); return true; }
    const quote = list => list.map(x => '«' + x + '»').join(', ').replace(/, (?=«[^»]*»$)/u, ' и '), options = [];
    let line;
    if (marks.length && scales.length) {
      line = R.both.replace('%s', quote([...marks.map(id => mark(id).name), ...scales.map(x => scale(x).t)]));
      const say = (fid, mk) => () => { linksNow = read.layer; linksSay({ask:'pair', fid, mk}); };
      if (marks.length > 1) for (const id of marks) options.push({name:mark(id).name, run:say(id, scales[0])});
      else if (scales.length > 1) for (const x of scales) options.push({name:scale(x).t, run:say(marks[0], x)});
      else options.push({name:R.compare, run:say(marks[0], scales[0])});
      if (globalThis.DayObsOption) options.push(DayObsOption({mk:scales[0], fids:marks, scales:scales.slice(1)}));
    } else {
      const scaleFlow = () => submit('создай шкалу ' + effect.name.toLocaleLowerCase('ru'), null, true);
      const thingFlow = () => t.make === 'tag' ? createFlow({name:t.name, date:todayISO(), section:null, only:'tag', noMark:true, original})
        : counterAdd('создай счётчик ' + t.name.toLocaleLowerCase('ru'), {now:true});
      const no = {name:R.no, run:() => bubble(R.noSay)};
      // Форма наблюдения заведёт недостающее сама, по «Начать» (day-obs.js).
      const ready = scales.length ? null : JSON.parse(DB_DEFAULTS).metrics.find(m => m.k === effect.k), key = 'p' + Date.now().toString(36);
      const watch = globalThis.DayObsOption && (scales.length || ready) ? [DayObsOption({mk:scales[0] || ready.k, scales:scales.slice(1),
        fids:marks.length ? marks : [t.make === 'tag' ? 't:' + t.name : 'p:' + key],
        fresh:{...(ready ? {m:ready} : {}), ...(marks.length ? {} : t.make === 'tag' ? {tag:t.name} : {tap:{k:key, t:t.name, step:1}})}})] : [];
      if (marks.length) { line = R.noScale.replace('%s', quote(marks.map(id => mark(id).name))).replace('%n', effect.name); options.push({name:R.create.replace('%s', effect.name), run:scaleFlow}, ...watch, no); }
      else if (scales.length) { line = R.noThing.replace('%s', t.say).replace('%k', R.kinds[t.make]).replace('%a', effect.and); options.push({name:R.create.replace('%s', t.name), run:thingFlow}, ...watch, no); }
      else { line = R.noBoth.replace('%s', t.say).replace('%n', effect.name); options.push({name:R.create.replace('%s', t.name), run:thingFlow}, {name:R.create.replace('%s', effect.name), run:scaleFlow}, ...watch, no); }
    }
    linksCtx = null;
    // «Да» нажимает первую кнопку, если выбирать не из чего; «нет» — «Хорошо.».
    ownLanguage(ask((head && head + '\n\n') + line, Object.assign(options, {links:true, more:[], asks:true, offer:true, yes:marks.length > 1 || (marks.length && scales.length > 1) || (!marks.length && !scales.length) ? null : options[0].run})), original);
    return true;
  }
  const marked = q => q.fid ? [q.fid] : (q.marks || []).slice(0, 3);
  function sayAdvice(k, original, spoken) {
    const W = DayScaleWords.advise, decide = W.decide.test(spoken);
    let text = factText(k);
    const options = [], read = decide && linksRead(original);
    if (read && read.q.ask === 'advise' && read.q.fid) {
      const mark = read.layer.data.marks().find(f => f.id === read.q.fid);
      if (mark) options.push({name:mark.name, run:() => { linksNow = read.layer; linksSay({ask:'mark', fid:read.q.fid, period:read.q.period}); }});
    }
    const metric = !decide && saidMetric(spoken);
    if (metric) options.push({name:'Отметить', run:() => processPhrase(metric.t)});
    const full = text + factSources(k);
    lastFact = {turn, text, sources:factSources(k).trim()};
    ownLanguage(options.length ? ask(full, options) : bubble(full), original);
  }
  function saidMetric(spoken) {
    return DB.metrics.find(m => [m.t,...(DayScaleWords.metrics[m.k] || [])]
      .some(n => new RegExp('(?:^|\\s)' + DaySpeech.clean(n) + '(?=\\s|$)','u').test(spoken)));
  }
  function knowGap(original, quiet) {
    const K = window.HappyKnow;
    if (!K || !K.isQuestion(original, true) || K.personal(original) || DayScaleWords.inDistress(original)) return false;
    if (quiet && typeof window.HappyKnowModel !== 'function') return false;
    let box = null;
    const first = K.gap(original, 'day', r => {
      if (!box) return;
      box.textContent = r.lines.join('\n') + (r.sources && r.sources.length ? '\n\n' + r.sourcesWord + ': ' + r.sources.map(x => x.t).join('; ') : '') + (r.note ? '\n\n' + r.note : '');
      thread.scrollTop = thread.scrollHeight;
    }, knowLang());
    box = bubble(first.lines.join('\n'));
    return true;
  }
  // «Стоит ли мне уволиться» — просьба о совете, а справки нет: не «Не понял вопрос» и не дневник, а честный ответ (22.12.2026).
  function adviceNone(original) {
    const said = DaySpeech.clean(original).replace(/[?.!]+$/u, '').trim(), L = DayScaleWords.links;
    if (!adviceMissed(said) || L.med.test(said) || L.adviseApp.test(said)) return false;
    globalThis.HappyKnowledge?.miss(original, 'day');
    refuse(DayLinksAnswers.TEXT.noInfo, original);
    return true;
  }
  /* Вопрос о записях Meal и Sport («сколько я съел в пятницу», «был ли я в зале»): ниже его забирали свой тег «Тренировка»,
     «Калории считает Meal» и предложение записать вопрос в дневник (карта ситуаций, 23.12.2026). «А в субботу?» — тот же вопрос
     о другом дне. early — до своих отметок: о тренировке и вопрос вдогонку; о еде и добавках — после них, свой тег «Креатин» главнее. */
  let lastJournal = null;
  const TRAINING = /(?:^| )(?:тренир|спорт|фитнес|зал(?: |$))/u, shiftDate = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
  function journalSay(text, day = null) {
    const a = journalAnswer(text);
    if (!a) return false;
    lastJournal = {text, turn}; linksCtx = null;
    // В Sport тренировки нет, а в Day её отметили тегом — говорим и об этом.
    const own = day && !a.lines.length ? DayChatMarks.tagsOf(day).filter(r => TRAINING.test(DaySpeech.clean(r.tag))) : [];
    bubble([a.title].concat(a.lines, own.length ? ['В Day отмечено: ' + own.map(r => r.section.t + ' → ' + r.tag).join(', ') + '.'] : []).join('\n'));
    return true;
  }
  function neighbourAsk(original, early) {
    const J = window.HappyJournal, today = todayISO();
    if (!J || typeof J.again !== 'function' || DayChatText.isCommand(original) || WRITES.test(original)) return false;
    const near = lastJournal && turn - lastJournal.turn <= 2 && !(liveMemo.own?.turn > lastJournal.turn) ? J.again(lastJournal.text, original, 'day', today) : null;
    // «Какие добавки нельзя пить вместе», «какие тренировки снимают стресс» — вопрос, на который есть справка, а не о записях (24.12.2026).
    if (!near && window.HappyKnow && !window.HappyKnow.personal(original) && globalThis.HappyKnowledge?.find?.(original)) return false;
    const text = near || original, q = J.topicOf(text, 'day', today);
    if (!q || q.topic === 'all' || early && !near && (q.topic !== 'sport' || [...(DB.counters || []), ...DayChatMarks.counters()].some(c => TRAINING.test(DaySpeech.clean(c.t))))) return false;
    // «Какая сегодня тренировка» — и план из Sport, это умеет d1; день недели и дату он не узнаёт.
    const d1 = q.topic === 'sport' && (q.ago === 0 || /вчера/u.test(DaySpeech.clean(text))) && (globalThis.DayBotMore || []).find(m => m.id === 'd1'), plan = d1 && d1.match(text);
    if (plan?.kind === 'd1_sport_plan' && d1.run(plan, MORE_API, text) !== false) { lastJournal = {text, turn}; return true; }
    return journalSay(text, q.topic === 'sport' ? shiftDate(today, q.ago || (beforeMorning() ? -1 : 0)) : null);
  }
  function askedSomething(original) {
    if (journalSay(original)) return true;
    // вопрос вне знаний: при модели страницы — к ней; без модели — прежний «Не понял вопрос» с примерами
    if (knowGap(original, true)) return true;
    if (adviceNone(original)) return true;
    // Болезнь или лекарство названы, а справки нет («сколько ходить после инфаркта») — к врачу, как в Meal и Sport, а не «Не понял вопрос» (24.12.2026).
    const K = window.HappyKnow;
    if (ownRu && K && globalThis.HappyKnowledge?.health?.(original) && K.isQuestion(original, true) && !K.personal(original)) { linksCtx = null; globalThis.HappyKnowledge.miss(original, 'day'); ownLanguage(bubble(K.SAY.ru.doctor), original); return true; }
    const S = DayScaleWords.salvage, text = DaySpeech.clean(original);
    if (!/\?\s*$/u.test(original.trim()) && !S.question.test(text)) return false;
    const metric = DB.metrics[0], time = (DB.counters || [])[0], tag = [...DB.sections].flatMap(s => s.tags || [])[0];
    const examples = [
      time ? '«Сколько ' + time.t.toLocaleLowerCase('ru') + ' за неделю?»' : null,
      metric ? '«' + metric.t + ' за месяц?»' : null,
      tag ? '«Как часто ' + tag.toLocaleLowerCase('ru') + ' за 30 дней?»' : null,
      '«Что я отметил вчера?»'
    ].filter(Boolean).slice(0, 3);
    // Вопрос о знаниях без ответа в базе — в список на устройстве, по нему учим базу и правила (21.12.2026).
    globalThis.HappyKnowledge?.miss(original, 'day');
    bubble(S.notUnderstood.replace('%s', examples.join(', ')));
    return true;
  }
  let saidSalvage = false;
  // Та же фраза без лишних слов — или null, когда отбрасывать нечего или случай сложный.
  function shorter(original) {
    // До 05:00 речь часто о прошедшем дне — это не простой случай.
    if (saidSalvage || saidOwn || new Date().getHours() < 5) return null;
    const S = DayScaleWords.salvage, clean = DaySpeech.clean, text = clean(DaySpeech.repairDictation(original, DayScaleWords));
    const tokens = text.split(' ').filter(Boolean);
    if (tokens.length < 3 || /\?/u.test(original) || liveOn() && DayLive.asks(original) || S.question.test(text) || S.person.test(text) || S.month.test(text)) return null;
    if (tokens.some(t => S.otherDay.includes(t))) return null;
    const now = DayChatMarks.current(), all = [...DB.sections, now];
    const names = [...DB.metrics.map(m => m.t), ...all.flatMap(s => s.tags || []), ...DayChatMarks.counters().map(c => c.t), ...(DB.counters || []).map(c => c.t)];
    const words = [...DB.metrics.flatMap(m => m.w || []), ...all.flatMap(s => [s.t, s.w, ...(DayScaleWords.sections[s.k] || [])].filter(Boolean))];
    // Слова из нескольких слов («так себе», «У мамы») — только целиком; одно слово — и в своих формах.
    const phrases = list => [...new Set(list.map(x => clean(x)).filter(x => x.includes(' ')))];
    const singles = list => [...new Set(list.map(x => clean(x)).filter(x => x && !x.includes(' ')))];
    const nameTokens = singles(names), wordTokens = singles(words);
    // «Гулял перед работой 20 минут»: название после «перед», «после», «до» — обстоятельство, время не его (карта ситуаций 166, 23.12.2026).
    const aside = i => S.aside.includes(tokens[i - 1]);
    const like = (t, list) => list.some(v => t === v || (t.length >= 5 && v.length >= 5 && (t.slice(0, 5) === v.slice(0, 5) || (t.length >= 8 && t.includes(v.slice(0, 5))))) || (v.length >= 3 && t.length >= v.length && t.length <= v.length + 3 && t.startsWith(v.slice(0, Math.max(3, v.length - 1)))));
    const hit = new Set(), keep = tokens.map((t, i) => {
      if (aside(i) && like(t, nameTokens)) return false;
      if (like(t, nameTokens)) { hit.add(nameTokens.find(v => like(t, [v]))); return true; }
      return like(t, wordTokens) || S.keep.includes(t) || S.cardinal.includes(t) || /^\d+(?:[.,:]\d+)?$/u.test(t);
    });
    const mark = (list, name) => {
      for (const p of list) {
        const parts = p.split(' ');
        for (let i = 0; i + parts.length <= tokens.length; i++) {
          if (!(name && aside(i)) && parts.every((x, j) => tokens[i + j] === x)) { parts.forEach((x, j) => { keep[i + j] = true; }); if (name) hit.add(p); }
        }
      }
    };
    mark(phrases(names), true); mark(phrases(words), false);
    // «не» держится, только если следующее слово тоже остаётся.
    tokens.forEach((t, i) => { if (keep[i] && S.negation.includes(t) && !keep[i + 1]) keep[i] = false; });
    const dropped = tokens.filter((t, i) => !keep[i]), kept = tokens.filter((t, i) => keep[i]);
    if (!dropped.length || kept.length < 2 || hit.size !== 1) return null;
    // Лишнее число или название в отброшенном делает фразу сложной.
    if (dropped.some(t => /\d/u.test(t) || S.numbers.includes(t))) return null;
    // «минут пятнадцать» — «пятнадцать минут».
    return kept.join(' ').replace(/(?:^| )(минут|минуток|час|часа|часов) (\d+|[а-я]+)(?= |$)/u, (all, unit, n) => S.cardinal.includes(n) || /^\d+$/u.test(n) ? ' ' + n + ' ' + unit : all).trim();
  }
  // «Опять тревога 4», «ребёнок болеет, тревога 4», «тревога 4 из-за работы»: шкала узнана, а число рядом с её названием терялось (24.12.2026).
  function numberOf(original, intent, sections, hints) {
    const metric = intent.missingKey ? DB.metrics.find(m => m.k === intent.missingKey) : intent.needsValue && !intent.candidate ? intent.options?.[0]?.metric : null;
    if (!metric || /\?/u.test(original)) return null;
    for (const part of original.split(/[,;.!]+|\s(?:но|а|и)\s/u)) {
      const said = DayLive.numbered(part, [metric.t, ...(DayScaleWords.metrics[metric.k] || [])]);
      if (!said) continue;
      const place = DaySpeech.target(DaySpeech.clean(part), sections, DayScaleWords).targets[0];
      // Раздел назван в этой же части, а шкалы в нём нет: где отметить, спросит обычный путь.
      if (place && intent.missingKey) return null;
      return [hints[0] ? DayScaleWords.dates[hints[0]][0] : '', place ? place.w || place.t : '', said].filter(Boolean).join(' ');
    }
    return null;
  }
  // «Ребёнок болеет, тревога слегка»: в одной из частей шкала названа вместе с подписью. Ответ — эта часть или null.
  function labelSaid(original, intent, sections, hints) {
    const metric = intent.missingKey ? DB.metrics.find(m => m.k === intent.missingKey) : intent.needsValue && !intent.candidate ? intent.options?.[0]?.metric : null, parts = original.split(/[,;.!]+/u).map(p => p.trim()).filter(Boolean);
    if (!metric || /\?/u.test(original) || parts.length < 2 || notToday(original)) return null;
    // «Настроение плохое, поругался с женой»: шкала стоит не в «Сейчас». «Было плохое, потом наладилось» — оценок две, спросим; «…, как поднять» — вопрос.
    if (intent.missingKey && (parts.some(p => /^(?:(?:и|а|но|ну) )?(?:как|почему|зачем|отчего|от чего|из-за чего|что|сколько|когда|можно|стоит)(?![а-яё-])/iu.test(p)) || /(?:^|[^а-яё])(?:потом|затем|наладил\S*|отпустил\S*|прошл[ои]|стал[ои]?|улучшил\S*|ухудшил\S*|изменил\S*)(?![а-яё])/iu.test(original))) return null;
    const now = DayChatMarks.current(), here = {...now, scales:[...new Set([...(now?.scales || []), metric.k])]};
    for (const part of parts) {
      const own = DaySpeech.parse(part, sections, here, DB.metrics, DayScaleWords, {yesterday:hints[0] === 'yesterday'}).intents || [];
      if (own.length === 1 && !own[0].missing && !own[0].needsValue && own[0].options?.length && own[0].options.every(o => o.metric.k === metric.k)) return (hints[0] && !DaySpeech.dateHints(part, DayScaleWords).length ? DayScaleWords.dates[hints[0]][0] + ' ' : '') + part;
    }
    return null;
  }
  function salvage(original) {
    const reduced = shorter(original);
    if (!reduced) return false;
    saidSalvage = true;
    try { submit(reduced, null, true); } finally { saidSalvage = false; }
    return true;
  }
  /* Фраза из частей через запятую или «и»: хотя бы одна — шкала, хотя бы одна — тег. Каждая часть должна
     читаться сама; иначе null, и фраза идёт по прежним правилам. Слово дня и раздел из фразы достаются частям без своих. */
  function mixedPart(dated, place, sections, current, yesterday) {
    if (notToday(dated)) return null;
    for (const text of place ? [dated + ' ' + (place.w || place.t), dated] : [dated]) {
      const scale = DaySpeech.parse(text, sections, current, DB.metrics, DayScaleWords, {yesterday});
      if (scale.intents?.length && scale.intents.every(i => i.options?.length && !i.missing)) return {kind:'scale', text, asks:scale.intents.some(i => i.options.length > 1)};
      if (scale.intents?.length || scale.conflict || scale.unconfigured) continue;
      const tag = DayTagSpeech.parse(text, sections, current);
      if (tag?.nameNeeded) return {kind:'tag', text, direct:false, dose:true, one:liveOn() && !!doseTag(tag.location ? [tag.location] : sections)};   // one — лекарство одно, спрашивать не о чем
      if (tag?.groups?.length && !tag.groups.some(g => g.elsewhere)) {
        return {kind:'tag', text, direct:tag.groups.every(g => g.choices.length === 1 && !g.confirm), name:tag.groups[0].choices[0].tag};
      }
    }
    return scaleNeedsSection(dated, sections, current, yesterday) ? {kind:'scale', text:dated, asks:true} : null;
  }
  // То же, когда своего тега лекарства нет: слова человека — в заметку дня, как «пропустил таблетку» одной фразой (01.01.2027).
  function missedPill(part, dated, date, yesterday) {
    const w = DayScaleWords, M = w.mixed, said = DaySpeech.clean(part);
    if (!M.forgot.test(said) && !M.skipped.test(said) && !w.skip.verb.test(said)) return null;
    const pill = DayTagSpeech.doseKey(DaySpeech.without(said, [...w.skip.fillers, ...w.skip.verbs, ...M.not, 'забыл', 'забыла', ...Object.values(w.dates).flat()]));
    if (!pill) return null;
    const miss = missedPart(part, dated, date, yesterday);
    return {...(miss || {kind:'state', state:null, skip:{dated:(yesterday ? w.dates.yesterday[0] + ' ' : '') + 'пропустил ' + pill.said, part}}), pill:true};
  }
  // «Забыл выпить таблетку», «таблетку пропустил», «лекарство не принял» среди других дел: что стоит в записях про этот тег.
  function missedPart(part, dated, date, yesterday) {
    const w = DayScaleWords, M = w.mixed, said = DaySpeech.clean(part);
    if (!M.forgot.test(said) && !M.skipped.test(said)) return null;
    const state = tagState(DaySpeech.without(DaySpeech.clean(dated), liveOn() ? [...w.skip.verbs, ...M.not] : M.not), date, yesterday);
    return state && {kind:'state', state, refused:M.skipped.test(said), skip:w.skip.verb.test(said) ? {dated, part} : null};
  }
  /* Лекарство рядом с другим делом, и обычный план такую фразу не читает: «вечером умылся, выпил таблетку» (умывание стоит утром),
     «еду на работу, выпил таблетку», «вчера забыл выпить таблетку, умылся». Раньше слова двух дел склеивались в новый тег
     «Умылся таблетка» или вся фраза уходила в дневник. Каждое дело идёт своим обычным путём (01.01.2027). */
  function pillPlan(answer, date, sections, hints) {
    const w = DayScaleWords, clean = DaySpeech.clean, whole = clean(answer);
    if (!liveOn() || answer.includes('?') || w.blocked.test(whole) || hints.length > 1 || !['today', 'yesterday', undefined].includes(hints[0])) return null;
    const parts = answer.split(w.join).map(p => p.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 4) return null;
    const route = DaySpeech.target(whole, sections, w);
    if (route.targets.length > 1 || (route.targets.length && !route.targets[0])) return null;
    const place = route.targets[0] || null, yesterday = hints[0] === 'yesterday', current = DayChatMarks.current(), day = hints[0] ? w.dates[hints[0]][0] + ' ' : '';
    const plan = parts.map(part => {
      const dated = DaySpeech.dateHints(part, w).length ? part : day + part, said = clean(part), M = w.mixed;
      if (notToday(dated)) return {kind:'text', text:part};
      if (M.skipped.test(said) || w.skip.verb.test(said)) {
        return missedPill(part, dated, date, yesterday) || {kind:'text', text:part};
      }
      const own = DaySpeech.target(said, sections, w).targets.length || w.now.some(h => DaySpeech.has(said, h)), text = !own && place ? dated + ' ' + (place.w || place.t) : dated;
      for (const x of text === dated ? [dated] : [text, dated]) {
        const tag = DayTagSpeech.parse(x, sections, current);
        if (tag?.nameNeeded) return {kind:'tag', text:x, direct:!!doseTag(tag.location ? [tag.location] : sections), pill:true};
        const where = !!tag?.groups?.some(g => g.elsewhere);
        if (tag?.groups?.length && (x === dated || !where)) return {kind:'tag', text:x, where, direct:!where && tag.groups.every(g => g.choices.length === 1 && !g.confirm), name:tag.groups[0].choices?.[0]?.tag};
      }
      // «Плохо спал, выпил таблетку, тревога 3»: шкала пишется, даже если соседнее дело в тег не ложится
      const scale = mixedPart(dated, own ? null : place, sections, current, yesterday);
      return scale?.kind === 'scale' ? scale : {kind:'text', text:part};
    });
    /* «Болит голова, выпил таблетку»: своего тега лекарства нет, а рядом сказано то, чего в разделах нет. Вопрос «какое лекарство» терял эту часть,
       поэтому вся фраза предлагается в дневник (проба сайта 01.01.2027). */
    const unnamed = p => p.pill && p.kind === 'tag' && !p.direct;
    if (plan.some(unnamed) && plan.some(p => p.kind === 'text')) return plan.map(p => unnamed(p) ? {kind:'text', text:p.text} : p);
    // «Забыл выпить таблетку, погулял», а тега прогулки нет: в заметку идёт вся фраза, иначе второе дело терялось молча.
    const skipped = plan.find(p => p.pill && p.skip);
    if (skipped && plan.some(p => p.kind === 'text')) skipped.skip = {...skipped.skip, part:saidWhole || saidDay || saidOwn || answer};
    return plan.some(p => p.pill) ? plan : null;
  }
  function mixedPlan(answer, date, sections, hints) {
    const w = DayScaleWords, M = w.mixed, clean = DaySpeech.clean, whole = clean(answer);
    if (answer.includes('?') || w.blocked.test(whole)) return null;
    const parts = answer.split(w.join).map(p => p.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 4) return null;
    if (liveOn() && parts.some(p => DayLive.first(p)?.kind === 'sleep')) return null;   // «проснулся в 9:40» — час, а не оценка подъёма: это countPlan
    const route = DaySpeech.target(whole, sections, w);
    if (route.targets.length > 1 || (route.targets.length && !route.targets[0])) return null;
    const place = route.targets[0] || null, yesterday = hints[0] === 'yesterday', current = DayChatMarks.current();
    const day = hints[0] ? w.dates[hints[0]][0] + ' ' : '';
    const plan = [];
    let beside = false;
    for (const part of parts) {
      const dated = DaySpeech.dateHints(part, w).length ? part : day + part;
      const own = DaySpeech.target(clean(part), sections, w).targets.length || w.now.some(h => DaySpeech.has(clean(part), h));
      let item = mixedPart(dated, own ? null : place, sections, current, yesterday);
      if (!item && liveOn() && isNot(part) && undone(part, date)) item = {kind:'not', text:part};   // «не выпил кофе, тревога слегка»: тревогу не теряем (28.12.2026)
      if (!item) item = missedPart(part, dated, date, yesterday);
      // «Помедитировал 10 минут, тревога три, энергия четыре»: обе шкалы пишем, о медитации спросит besideScale
      if (!item && liveOn() && parts.length > 2 && !/(?<![а-яё])(?:был|стал|сейчас|теперь)/iu.test(answer) && DayLive.first(part)?.kind === 'timed' && !countPart(part, date, sections)) {
        // одно дело возьмёт besideScale; «массаж час», «спал час», два дела сразу — вопросом об остальном
        if (!beside && parts.filter(p => DayLive.first(p)?.kind === 'timed').length === 1 && besideDid(clean(part))) beside = true; else item = {kind:'text', text:part};
        if (!item) continue;
      }
      if (!item) return null;
      plan.push(item);
    }
    // «Вчера выпил таблетку, умылся»: вопрос «какое лекарство» касается одной части, остальные отмечаем (28.12.2026).
    return plan.some(p => p.kind === 'scale') && (plan.some(p => p.kind !== 'scale') || beside) || liveOn() && plan.some(p => p.dose) && plan.some(p => !p.dose) ? plan : null;
  }
  // Названная часть дня идёт сейчас?
  const readTime = ([, from, to], now) => { const m = now ? +now.slice(0, 2) * 60 + +now.slice(3) : -1; return m >= from && m < to; };
  // У нажатия счётчика своё время: «кофе в 15:30» — 15:30, «кофе утром», сказанное вечером, — без времени, а не «сейчас».
  function readCount(text, date, sections) {
    const counters = DayChatMarks.counters(), today = date === todayISO(), now = today ? nowHM() : null, found = DayQuantity.read(text, counters, sections);
    if (!liveOn()) return found;
    if (found) return found.matches && !found.total && now && DayScaleWords.mixed.parts.some(p => p[0].test(DaySpeech.clean(text)) && !readTime(p, now)) ? {...found, at:null} : found;
    const at = DayLive.tapTime(text, now), timed = at && DayQuantity.read(at.rest, counters, sections);
    if (timed) return timed.matches && !timed.total ? {...timed, at:at.time} : null;
    // «Кофе днём»: такого раздела может и не быть.
    const part = DayScaleWords.mixed.parts.find(([re]) => re.test(DaySpeech.clean(text))), rest = part && DaySpeech.clean(text).replace(part[0], ' ').trim();
    const said = rest && DayQuantity.read(rest, counters, sections);
    return said?.matches && !said.total ? {...said, ...(readTime(part, now) ? {} : {at:null})} : null;
  }
  // План, «обычно» и чужое — не отметка за этот день (DayLive.aside, 23.12.2026).
  const notToday = text => liveOn() && !/\?\s*$/u.test(text) ? DayLive.aside(text) : null;
  function countPart(text, date, sections) {
    if (notToday(text)) return null;
    const q = readCount(text, date, sections);
    if (q && !q.total && (q.matches || q.water || q.waterVolume)) return {kind:'tap', text, name:q.matches?.length === 1 ? q.matches[0].counter.t : ''};
    const d = DayQuantity.duration(text, DB.counters || [], sections);
    return d ? {kind:'time', text, name:d.length === 1 ? d[0].counter.t : ''} : null;
  }
  /* Счётчик или время среди других дел: «выпил кофе и гулял», «работал два часа, экран час», «кофе 2 экран 4 часа» (карта ситуаций 22,
     23.12.2026). Раньше часть терялась молча. Каждая часть идёт своим обычным путём; то, что не читается, — вопросом в конце. */
  /* Несколько часов у одного счётчика — по одному на каждый: «два кофе в 8 и в 11», «три кофе: в 8, в 11 и в 15», «кофе два раза, в 8 и в 11»,
     «два кофе: утром и днём». «Кофе в 8, 11 и 15» — тоже часы, а не 11 и 15 чашек. Число и часы не сошлись («три кофе в 8 и в 11») — не делим (24.12.2026).
     Рядом может стоять другое дело: «два кофе в 8 и в 11, погулял». */
  const ONE_HOUR = '(?:(?:[01]?\\d|2[0-3])(?:[:.][0-5]\\d)?|час|два|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать)(?:\\s+(?:утра|дня|вечера|ночи))?', AND_HOUR = '(?:\\s*,\\s*(?:и\\s+)?|\\s+и\\s+)';
  const HOUR_ROW = new RegExp('(?<![а-яё\\d])((?:в|около)\\s+' + ONE_HOUR + ')((?:' + AND_HOUR + ONE_HOUR + '(?=\\s*(?:[,.!]|$)|\\s+и\\s))+)', 'giu'), ROW_STEP = new RegExp('(' + AND_HOUR + ')(?=' + ONE_HOUR + ')', 'giu');
  const AT_HOUR = '(?:(?:в|около)\\s+(?:\\d{1,2}(?:[:.]\\d{2})?|[а-яё]+)(?:\\s+(?:утра|дня|вечера|ночи))?|утром|дн[её]м|вечером|ночью)', AT_HOURS = '\\s*[:,—–-]?\\s*(?<![а-яё])(' + AT_HOUR + '(?:' + AND_HOUR + AT_HOUR + '){1,5})(?=(?:\\s+час(?:а|ов)?)?\\s*(?:$|[,;.!]|(?:и|а|но)\\s))';
  const MANY = {'два':2, 'две':2, 'три':3, 'четыре':4, 'пять':5, 'шесть':6, 'дважды':2, 'трижды':3}, MANY_WORD = 'два|две|три|четыре|пять|шесть|[2-6]';
  const EVEN = new RegExp('^(.*?)(?<![а-яё\\d]|(?:^|\\s)(?:в|во|к|с|со|до|после|около)\\s)(' + MANY_WORD + ')\\s+(?!(?:час|мин|раз|сек|дн|ноч|нед|мес|год|лет))([а-яё ]+?)' + AT_HOURS, 'iu'), TIMES = new RegExp('^(.*?[а-яё]{3}.*?)\\s+(?:(' + MANY_WORD + ')\\s+раза?|(дважды|трижды))' + AT_HOURS, 'iu');
  // «Кофе был в 8» — время прежней чашки, а «кофе был в 8 и в 11» — две чашки, каждая в своё время (24.12.2026).
  const WAS_AT = new RegExp('(?<![а-яё])был[аои]?\\s+(?=(?:[а-яё]+\\s+)?' + AT_HOUR + AND_HOUR + AT_HOUR + ')', 'iu');
  function evenHours(answer) {
    answer = answer.replace(HOUR_ROW, (m, first, rest) => first + rest.replace(ROW_STEP, '$1в ')).replace(WAS_AT, '');
    const t = TIMES.exec(answer), m = t || EVEN.exec(answer);
    if (!m) return answer;
    const n = (m[2] || m[3]).toLocaleLowerCase('ru');
    if (m[4].split(new RegExp(AND_HOUR + '(?=' + AT_HOUR + ')', 'iu')).length !== (MANY[n] || +n)) return null;
    return (t ? m[1] + ' ' + m[4] : m[1] + m[3] + ' ' + m[4]) + answer.slice(m[0].length);
  }
  /* День действует со своей части фразы: «выпил кофе, а вчера работал 8 часов» — кофе сегодня. День без своего дела — обо всём сказанном:
     «выпил кофе, погулял вчера», «выпил кофе, вчера вечером». Номер части, с которой начинается прошлый день, или 0. */
  function dayFrom(parts, sections) {
    const M = DayScaleWords.mixed, i = parts.findIndex(p => DaySpeech.dateHints(p, DayScaleWords).length), m = i > 0 && M.dayOpens.exec(DaySpeech.clean(parts[i]));
    return m && DaySpeech.target(m[1].replace(M.dayClock, ' ').trim(), sections, DayScaleWords).text.split(' ').some(t => t && !M.dayTail.test(t)) ? i : 0;
  }
  // own — только фраза, где прошлый день начинается не с первой части: сказанное до него — о сегодня (now).
  function countPlan(answer, date, sections, hints, own = false) {
    if (own && (hints[0] !== 'yesterday' || nightOf('') === 'tail') || (answer = evenHours(answer)) === null) return null;
    const w = DayScaleWords, M = w.mixed, clean = DaySpeech.clean, whole = clean(answer);
    if (!liveOn() || answer.includes('?') || w.blocked.test(whole) || w.correction.test(answer) || countPart(answer, date, sections) || ['slept_for', 'nap_for'].includes(DayLive.last(answer)?.kind)) return null;   // «спал семь часов и двадцать минут»
    if (DayQuantity.mixedDrinks(answer, DayChatMarks.counters(), sections)) return null;
    const current = DayChatMarks.current();
    let day = hints[0] ? w.dates[hints[0]][0] + ' ' : '', yesterday = hints[0] === 'yesterday', last = '', place = null;
    // Дневной сон — обычная отметка с временем, за день фразы: «вчера выпил кофе, поспал днём полчаса». Нет такой отметки — обычный путь предложит её создать.
    // Ночью «спал с 14 до 15» — о вчерашнем дне, а план этой фразы о сегодняшнем.
    const napPart = a => { if (a.kind === 'nap' && a.day && !yesterday) return {kind:'text'}; const text = day + 'дневной сон ' + (a.kind === 'nap' ? 'с ' + a.from + ' до ' + a.to : a.min + ' минут'); return countPart(text, date, sections) || {kind:'tag', text, direct:false}; };
    const read = said => {
      // «Проснулся в 7»: сказано время, а не оценка подъёма.
      const rise = DayLive.first(said.replace(M.after, ''));
      if (rise?.kind === 'sleep' && !rise.rest) return {kind:'night', text:said.replace(M.after, ''), action:rise};
      if (rise?.kind === 'nap') return napPart(rise);
      const own = DaySpeech.target(clean(said), sections, w).targets, bare = said.replace(M.after, ''), dated = t => DaySpeech.dateHints(t, w).length ? t : day + t;
      if (own.length === 1 && own[0]) place = own[0];
      // Раздел, названный раньше, действует и дальше: «утром кофе, тревога слегка». Нет в нём этой шкалы — об этом спросит сам разбор.
      const here = !own.length && place ? dated(bare) + ' ' + (place.w || place.t) : dated(bare);
      const mark = mixedPart(here, null, sections, current, yesterday);
      if (mark) return mark;
      if (here !== dated(bare)) {
        if (DaySpeech.parse(here, sections, current, DB.metrics, w, {yesterday}).intents?.some(i => i.missing)) return {kind:'scale', text:here};
        const tag = mixedPart(dated(bare), null, sections, current, yesterday);
        if (tag?.kind === 'tag') return tag;
      }
      // «Вечером гулял», а тег стоит в другом разделе: спросит обычный путь.
      if (DayTagSpeech.parse(here, sections, current)?.groups?.length) return {kind:'tag', text:here, direct:false};
      const count = countPart(dated(bare), date, sections) || (last && countPart(dated(last + ' ' + bare), date, sections));
      if (count) return count;
      // «Гулял сорок минут»: тег есть, а минуты он не хранит.
      const timed = DayLive.first(bare), tag = timed?.kind === 'timed' ? mixedPart(dated(timed.what), null, sections, current, yesterday) : null;
      if (tag?.direct && tag.name) return {...tag, note:DayLive.SAY.minutes.replace('%s', tag.name)};
      if (isNot(bare)) return {kind:'not', text:bare};
      const miss = missedPart(bare, dated(bare), date, yesterday);
      if (miss) return miss;
      const night = [timed, DayLive.last(bare)].find(a => ['sleep', 'nap_for', 'slept_for'].includes(a?.kind));
      return !night ? null : night.kind === 'nap_for' ? napPart(night) : {kind:'night', text:bare, action:night};
    };
    // Диктовка без запятых: режем там, где слева читается счётчик или время, а справа — отметка.
    const cut = (tokens, depth = 0) => {
      if (tokens.length < 2 || tokens.length > 14 || depth > 4 || tokens.includes('не')) return null;
      for (let i = tokens.length - 1; i > 0; i--) {
        const said = tokens.slice(0, i).join(' '), left = countPart(day + said, date, sections);
        if (!left) continue;
        const own = DaySpeech.target(clean(said), sections, w).targets, before = place;
        if (own.length === 1 && own[0]) place = own[0];
        const right = read(tokens.slice(i).join(' ')), more = right ? [right] : cut(tokens.slice(i), depth + 1);
        if (more) return [left, ...more];
        place = before;
      }
      return null;
    };
    const said = answer.replace(/(\d),(?=\d)/gu, '$1.').split(w.join).map(p => p.trim().replace(/[.!…]+$/u, '')).filter(p => p && !M.filler.test(p));
    if (!said.length || said.length > 10) return null;
    const from = own ? dayFrom(said, sections) : 0;
    if (own && !from) return null;
    const lay = said => {
      const plan = [];
      // «В семь кофе, в час ещё кофе»: у нажатий счётчика время по порядку рассказа, остальные части — словами человека.
      const timed = DayLive.inOrder(said, date === todayISO() ? nowHM() : null);
      const parts = said.map((p, i) => timed[i] !== p && (countPart(day + timed[i], date, sections)?.kind === 'tap' || i && /^(?:потом |еще )*в \d\d:\d\d$/u.test(timed[i])) ? timed[i] : p);
      // «Прилёг в два, проспал до трёх, выпил кофе»: две первые части — один дневной сон, а не подъём в три.
      for (let i = 0; i + 1 < parts.length; i++) if (DayLive.first(parts[i] + ', ' + parts[i + 1])?.kind === 'nap') parts.splice(i, 2, parts[i] + ', ' + parts[i + 1]);
      let away = null;
      for (const part of parts) {
        away = DayLive.aside(part, away);
        const found = away ? [{kind:'text', away}] : (!countPart(day + part, date, sections) && cut(part.split(/\s+/u))) || [read(part) || {kind:'text'}];
        plan.push(...found);
        last = found.at(-1).kind === 'text' ? '' : found.at(-1).name && isCount(found.at(-1)) ? found.at(-1).name : last;
      }
      // «Лёг в час, встал в восемь, кофе в девять…»: отбой и подъём — одна ночь, «лёг в 14, выпил кофе, встал в 15» — дневной сон.
      // Годятся оба чтения («лёг в одиннадцать, встал в час») — часы не угадываем, это «Остальное не разобрал» (24.12.2026).
      const nights = plan.filter(p => p.kind === 'night' && p.action.kind === 'sleep'), both = nights.length === 2 && nights[0].action.bed && !nights[1].action.bed;
      if (both || nights.length === 2 && date === todayISO()) {
        const text = nights.map(p => p.text).join(', '), action = DayLive.first(text);
        const one = action?.kind === 'nap' ? napPart(action) : action?.kind === 'sleep' && action.bed && action.rise && !action.rest ? {kind:'night', text, action} : null;
        if (one) { plan[plan.indexOf(nights[0])] = one; plan.splice(plan.indexOf(nights[1]), 1); }
        else if (both) for (const p of nights) plan[plan.indexOf(p)] = {kind:'text'};
      }
      return plan;
    };
    if (from) {
      const past = [day, date, sections, yesterday], iso = home ? home.date : todayISO();
      [day, date, sections, yesterday] = ['', iso, DayChatMarks.sections(iso), iso !== todayISO()];
      const now = lay(said.slice(0, from)).map(p => ({...p, now:iso}));
      [day, date, sections, yesterday] = past; place = null;
      return now.some(p => p.kind !== 'text' && p.kind !== 'not') ? [...now, ...lay(said.slice(from))] : null;
    }
    const plan = lay(said);
    // «Планирую работать 8 часов, тревога слегка»: план не отметка, а тревогу отмечаем. «Спал семь часов, энергия бодро» — и сон, и энергия.
    return plan.length > 1 && (plan.some(isCount) || plan.some(p => p.kind === 'night' && p.action.kind === 'slept_for') || plan.some(p => p.away) && plan.some(p => p.kind !== 'text' && p.kind !== 'not')
      || plan.length > 2 && plan.some(p => p.kind === 'night') && plan.every(p => p.kind !== 'text')) ? plan : null;   // «встал в 9, умылся, вставать тяжело, погулял»: понятна каждая часть
  }
  const isCount = p => p.kind === 'tap' || p.kind === 'time';
  /* Реплика или «спал семь часов» — без других отметок во фразе. on — день, который человек назвал и подтвердил карточкой, и вчера для «сегодня»
     после полуночи: туда идёт только сон, остальным ответам live.js прошлый день не нужен. */
  function lastSay(text, on) {
    const action = DayLive.last(text), slept = action?.kind === 'slept_for';
    return (slept || !saidDay) && liveSay(slept && on ? {...action, on} : action, text);
  }
  const isNot = said => DayScaleWords.text.notDone.test(DaySpeech.clean(said)) || DayScaleWords.text.notDoneTail.test(DaySpeech.clean(said));
  // Шкала с оценкой названа, а раздел надо уточнить — часть всё равно читается сама.
  function scaleNeedsSection(text, sections, current, yesterday) {
    const scale = DaySpeech.parse(text, sections, current, DB.metrics, DayScaleWords, {yesterday});
    return !!(scale.needsSection && scale.metricKey);
  }

  /* Замер, для которого в Day нет графика: слова человека — в заметку дня, и бот говорит об этом прямо. */
  function vitals(original, spoken, date) {
    const V = DayScaleWords.vitals, text = saidDay || original;
    if (/\?\s*$/u.test(text) || !V.name.test(spoken) || !V.number.test(spoken)) return false;
    const dated = Object.values(DayScaleWords.dates).flat().reduce((t, w) => DaySpeech.without(t, [w]), spoken);
    if (!V.only.test(dated)) return false;
    const own = [...DB.metrics.map(m => m.t), ...(DB.tags || []), ...DayChatMarks.counters().map(c => c.t)].map(t => DaySpeech.clean(t));
    if (own.some(t => V.names.some(([re]) => re.test(t) && re.test(spoken)))) return false;
    DayChatText.handle('Запиши в заметку дня ' + date + ': ' + text, ask, bubble, null, null, button);
    const box = Array.from(thread.children).reverse().find(n => !/dc-mine|dc-options/u.test(String(n.className || '')));
    const line = document.createElement('strong');
    line.textContent = V.say.replace('%s', V.names.filter(([re]) => re.test(spoken)).map(([, t]) => t).join(' и '));
    box?.append(line);
    lastSaved = {kind:'text'};
    return true;
  }

  function processPhrase(answer, clock = new Date(), retry = null, done = () => {}, scalesOnly = false, piece = false) {
    // Фраза с подставленным своим названием: в заметку и дневник идут слова человека.
    const original = saidOwn || answer, owner0 = DayData.account.current()?.uid, forDiary = saidWhole || saidDay || original;
    const asksHere = () => /\?\s*$/u.test(original) || liveOn() && DayLive.asks(original);   // вопрос, а не рассказ
    answer = DaySpeech.repairDictation(answer,DayScaleWords);
    // «Работал два часа, нет, три» — три часа.
    const amended = !scalesOnly && liveOn() ? DayLive.amend(answer) : null;
    if (amended && countPart(amended, todayISO(), DayChatMarks.sections(todayISO()))) answer = amended;
    // «Да, лекарство принял» — «да» тут начало фразы; «…, не отметил» — хвост о том, что отметки ещё нет (пилот Олега, 18.12.2026).
    if (!piece) {
      const M = DayScaleWords.mixed, bare = answer.replace(M.yesLead, '').replace(M.notMarked, '');
      if (bare.trim() && bare !== answer && !DayScaleWords.tags.noFact.test(DaySpeech.clean(bare))) answer = bare;
    }
    const spoken = DaySpeech.clean(answer);
    if (/^не (?:записывай|запиши|отмечай|ставь)(?: |$)/u.test(spoken)) { bubble('Хорошо, ничего не записываю.'); done(); return; }
    // «Она ушла от меня месяц назад» — это о самом человеке (карта ситуаций 169, 23.12.2026).
    if (/^(?:у (?:друга|подруги|него|нее)|он|она) /u.test(spoken) && !/ (?:я|меня|мной|мною|мы|нас)(?: |$)/u.test(spoken)) { liveMemo.away = {text:original, kind:'other', turn}; bubble(DayLive.SAY.someone); done(); return; }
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
        // Два дня в одной фразе — сложная фраза (Астамур, 21.12.2026): сначала «Понял так», запись по нажатию или слову.
        const U = DayScaleWords.understood, lines = parts.map(part => ruDate(spokenDate(DaySpeech.dateHints(part, DayScaleWords)[0], clock)) + ' — ' + part.trim());
        ask(U.prompt, [
          {name:U.yes, also:U.yesWords, run:() => {
            if (DayData.account.current()?.uid !== owner0) throw Error('Аккаунт изменился. Повтори фразу.');
            const next = () => parts.length ? processPhrase(parts.shift(),clock,null,next,true) : done();
            next();
          }},
          {name:U.fix, also:U.fixWords, run:() => { bubble(U.fixSay); done(); }}
        ], lines);
        return;
      }
      bubble('Во фразе два дня. Пришли отдельную фразу для каждого дня. Ничего не записано.');
      return;
    }
    const atHome = !!home && !hints.length && !saidDay;
    const date = atHome ? home.date : spokenDate(hints[0],clock), sections = DayChatMarks.sections(date);
    if (said) said.dcDay = date;   // следующая поправка — о том же дне (dayOf)
    const homeSection = atHome && home.key ? sections.find(s => s.k === home.key) || null : null;
    const yesterday = hints.includes('yesterday') || (atHome && date !== todayISO());
    // Вопрос словами («когда у меня была хорошая энергия») ничего не отмечает и отметить не предлагает.
    const onlyAsks = !piece && !scalesOnly && liveOn() && DayLive.asks(original.replace(/[?\s]+$/u, ''));
    const quantity = scalesOnly || onlyAsks ? null : readCount(answer,date,sections);
    const continues = quantity?.pick && quantity.again && !hints.length &&
      lastCounter && lastCounter.owner === DayData.account.current()?.uid && counters.some(c => c.k === lastCounter.key && c.t === lastCounter.name);
    const message = DayChatMarks.available(continues ? lastCounter.date : date);
    if (message) { bubble(message + ' Фраза осталась в чате.'); done(); return; }

    const owner = DayData.account.current()?.uid;
    if (!scalesOnly && !piece && vitals(original, spoken, date)) { done(); return; }
    // Про завтра отметки не ставим, даже если во фразе есть шкала, тег или счётчик (отчёт проверки, 09.12.2026).
    if (!original.trim().endsWith('?') && DayScaleWords.text.tomorrow.some(w => DaySpeech.has(spoken, w))) {
      // «Завтра экзамен, тревога 5»: про завтра только одна часть, а оценка — о сейчас (24.12.2026).
      const parts = answer.split(/\s*[,;.]+\s*/u).filter(Boolean), now = parts.filter(p => !DayScaleWords.text.tomorrow.some(w => DaySpeech.has(DaySpeech.clean(p), w)));
      if (liveOn() && !piece && now.length && now.length < parts.length && now.every(p => !notToday(p) && (DaySpeech.parse(p, sections, DayChatMarks.current(), DB.metrics, DayScaleWords, {yesterday}).intents || DayLive.did(p) && ownMark(p)))) {
        processPhrase(now.join(', '), clock, retry, done, scalesOnly, piece); return;
      }
      const F = DayScaleWords.text.futureAsk, own = forDiary;
      ask(F.tomorrow, [
        {name:F.yes,run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          DayChatText.diary(todayISO(),own,{ask,bubble,button});
          done();
        }},
        {name:F.no,run:() => { bubble(F.left); done(); }}
      ]);
      return;
    }
    // Галочка и шкала в одной фразе (пилот Олега, 18.12.2026): каждая часть идёт своим обычным путём.
    if (!scalesOnly && !piece && !onlyAsks) {
      const plan = countPlan(answer, date, sections, hints, true) || (!retry && mixedPlan(answer, date, sections, hints)) || countPlan(answer, date, sections, hints) || (!retry && pillPlan(answer, date, sections, hints));
      if (plan) {
        lastCounter = null;
        const turned = saidLate, place = p => plan.indexOf(p) + (turned && p.now ? plan.length : 0);   // порядок, в котором это сказано
        // Часть фразы о сегодня (now) идёт без названного дня и от настоящих часов.
        const say = (p, next, scales = false) => {
          const day = saidDay, was = lastSaved, after = () => { if (isCount(p) && lastSaved !== was) lastSaved.part = place(p); next(); };
          if (p.now) saidDay = null;
          try { processPhrase(p.text, p.now ? new Date() : clock, null, after, scales, true); } finally { saidDay = day; }
        };
        // «Выпил таблетку, вставать тяжелее»: вопрос о шкале может остаться без ответа, поэтому единственное лекарство отмечаем до него (28.12.2026).
        const waits = plan.some(p => p.kind === 'scale' && p.asks), early = p => p.direct || waits && p.one;
        const queue = [...plan.filter(p => p.kind === 'tag' && early(p)), ...plan.filter(p => p.kind === 'time'), ...plan.filter(p => p.kind === 'tap'), ...plan.filter(p => p.kind === 'scale')];
        const late = plan.filter(p => p.kind === 'state' || (p.kind === 'tag' && !early(p)));
        let rest = plan.some(p => p.kind === 'text');
        // Время подъёма и сон записываются сразу, а вопрос о подъёме — в конце. У прошлого дня подъём без отбоя записать некуда — это «остальное».
        // Прошлый день назван словом — on; без слова (страница прошлого дня, ночь после полуночи) — page: ночь этого дня.
        const named = saidDay || original, past = date === todayISO() ? {} : DaySpeech.dateHints(named, DayScaleWords).length || DaySpeech.days(named, DayScaleWords).length ? {on:date} : {page:date};
        const dayOfPart = p => !p.now ? past : p.now === todayISO() ? {} : {page:p.now};
        const nights = plan.filter(p => {
          if (p.kind !== 'night' || p.action.kind !== 'sleep') return p.kind === 'night';
          const done = liveSay({...p.action, ...dayOfPart(p), part:true}, p.text);
          if (!done) rest = true;
          return done === 'later';
        });
        const finish = () => {
          // «Вечером умылся, выпил таблетку»: два вопроса подряд — второй после ответа на первый, иначе он терялся (01.01.2027).
          const runLate = list => { for (const [i, p] of list.entries()) {
            const open = pending, more = list.slice(i + 1);
            if (p.kind === 'state') { if (!(p.skip && skipTag(p.skip.dated, clock, p.skip.part))) p.state && sayTagState(p.state, p.refused); }
            else say(p, () => {});
            if (p.where && more.length && pending && pending !== open) {
              const go = () => { if (DayData.account.current()?.uid === owner) runLate(more); };
              for (const o of pending) { const run = o.run; o.run = () => { run(); go(); }; }
              return;
            }
          } };
          runLate(late);
          let left = rest;
          for (const p of plan) if (p.kind === 'not' && !notDone(p.text, p.now || date)) left = true;
          const slept = nights.length && nights.every(p => p.action.kind === 'slept_for' && !DayLive.lastNight({...p.action, ...dayOfPart(p)}));   // «Спал 5 часов, весь день хотелось есть»: сон записан, остальное — вопросом
          for (const p of nights) liveSay({...p.action, ...dayOfPart(p), ...(slept && left ? {part:true} : {})}, p.text);
          if (!left || late.length || nights.length && !slept) { done(); return; }
          const own = forDiary, day = plan.find(p => p.now && p.kind === 'text')?.now || date;
          ask(plan.every(p => p.kind === 'text') ? 'Записать это в дневник?' : DayScaleWords.mixed.rest, [
            {name:'Да',run:() => {
              if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
              DayChatText.diary(day,own,{ask,bubble,button});
              done();
            }},
            {name:'Нет',run:() => { bubble('Фраза осталась в чате.'); done(); }}
          ]);
        };
        const next = () => {
          const p = queue.shift();
          if (!p) { finish(); return; }
          if (p.kind === 'tag' || p.kind === 'time') {
            const was = lastSaved;
            say(p, () => {});
            if (p.kind === 'time' && lastSaved !== was) lastSaved.part = place(p);
            if (p.note) bubble(p.note);
            next();
          }
          else say(p, next, p.kind === 'scale');
        };
        next();
        return;
      }
    }
    // Рассказ, а не отметка: предложить дневник, текст — слово в слово. plan — о том, чего ещё не было.
    const story = plan => {
      if (!plan) { offerDiary(date, forDiary, done); return; }
      const F = DayScaleWords.text.futureAsk, own = forDiary, soon = DayScaleWords.text.tomorrow.some(w => DaySpeech.has(DaySpeech.clean(original), w));
      ask(soon ? F.tomorrow : F.plan, [
        {name:F.yes,run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          DayChatText.diary(date,own,{ask,bubble,button});
          done();
        }},
        {name:F.no,run:() => { bubble(F.left); done(); }}
      ]);
    };
    const away = !scalesOnly && !onlyAsks ? notToday(original) : null;
    if (away && !piece) liveMemo.away = {text:original, kind:away, turn};   // «уже отработал», «и у меня» — о том же деле
    if (away && !piece && (ownMark(answer) || shorter(original) || away === 'other' && DayTagSpeech.parse(answer,sections,DayChatMarks.current())?.unknown)) {
      if (away === 'other') { bubble(DayLive.other(original)); done(); } else story(away === 'plan');
      return;
    }
    if (!scalesOnly && !onlyAsks && !DayScaleWords.tags.noFact.test(spoken)) {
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
          lastSaved = {kind:'time', date, counter:{...counter}, said:minutes, unit:saidUnit(answer), total:receipt.total, id:receipt.id};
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
      // Тег без времени с таким названием уже стоит: «гулял 30 минут» отмечает его и прямо говорит, что минуты не хранятся (23.12.2026).
      if (activity && !scalesOnly && (date === todayISO() || yesterday) && sections.some(s => (s.tags || []).some(t => DaySpeech.clean(t) === DaySpeech.clean(activity)))) {
        bubble(DayScaleWords.tags.noMinutes.replace('%s', activity));
        processPhrase((yesterday ? 'вчера ' : '') + activity.toLocaleLowerCase('ru'), clock, null, done);
        return;
      }
      if (activity) {
        // Новый тег с временем (Астамур, 04.12.2026): создать и сразу записать минуты; одна «Отменить» убирает и то, и другое.
        const probe = DayQuantity.duration(answer,[...DB.counters,{k:'?',t:activity}],sections)?.find(x => x.counter.k === '?');
        if (!probe) { offerNote(activity,date,original,done,'Тега с временем «' + activity + '» нет. В заметку дня?'); return; }
        offerNote(activity,date,original,done,'Тега с временем «' + activity + '» нет. Создать и записать ' + durRu(probe.minutes) + '?',[{name:'Создать «' + activity + '»',run:() => {
          if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
          const made = DayChatMarks.createCounter('time',activity);
          let receipt;
          try { receipt = DayChatMarks.addDuration(date,made.counter,probe.minutes,owner,{s:probe.s,e:probe.e}); }
          catch (e) { made.undo(); throw e; }
          lastSaved = {kind:'time', date, counter:{...made.counter}, said:probe.minutes, unit:saidUnit(answer), total:receipt.total, id:receipt.id};
          const box = bubble('Создал «' + activity + '» на главной. Записано: ' + activity + ' +' + durRu(probe.minutes) + '.');
          button(box,'Отменить',() => {
            try { receipt.undo(); made.undo(); box.textContent = 'Отменено · «' + activity + '» больше нет на главной'; }
            catch (e) { bubble(e.message); }
          });
          done();
        }}]);
        return;
      }
    }

    function offerSections(metricName, eligible, from = null, metricKey = null) {
      const names = eligible.map(s => '«' + s.t + '»').join(', ');
      const prefix = from ? 'В разделе «' + from.t + '» нет шкалы «' + metricName + '». ' : '';
      // Шаг 1 (Астамур, 03.12.2026): шкалу можно добавить в этот раздел готовой — с её настройками.
      const addable = from && metricKey && DB.sections.some(s => s.k === from.k);
      const where = eligible.length ? 'Шкала «' + metricName + '» есть здесь: ' + names + '. ' : 'Шкала «' + metricName + '» не стоит ни в одном разделе. ';
      const prompt = ruDate(date) + ' · ' + prefix + where +
        (addable ? (eligible.length ? 'Добавить её сюда или отметить там?' : 'Добавить её сюда?') :
          eligible.length === 1 ? 'Отметить там?' : 'Где отметить?');
      const add = addable ? [{name:'Добавить в «' + from.t + '»',run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        const added = DayChatMarks.addScale(from.k, metricKey);
        route(DB.sections.find(s => s.k === from.k), {added, addedNote:'Шкала «' + metricName + '» добавлена в «' + from.t + '».'});
      }}] : [];
      ask(prompt,add.concat(eligible.map(s=>({name:s.t,run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        route(s);
      }}))).concat([{name:'Не записывать',run:() => { bubble('Этот вариант пропущен.'); done(); } }]));
    }

    function route(selected = null, extra = null) {
      let tag = selected || scalesOnly || onlyAsks ? null : DayTagSpeech.parse(answer,sections,DayChatMarks.current());
      // «Принял» без названия при теге-препарате или уже сделанном выборе — «какое именно лекарство» (Астамур, 18.12.2026).
      const bare = tag?.unknown && DaySpeech.clean(DaySpeech.without(spoken, Object.values(DayScaleWords.dates).flat())).replace(/[.!]+$/u, '').trim();
      if (bare && DayScaleWords.dose.bare.test(bare)) {
        const verb = bare.replace(/^(?:я )?(?:уже )?/u, ''), dose = {key:verb.replace(/а$/u, ''), said:verb};
        const scopeTags = new Set((yesterday ? sections : [...sections,DayChatMarks.current()]).flatMap(s => s.tags || []));
        if ([...DayChatMarks.doseChosen()].some(t => scopeTags.has(t)) || doseTag(yesterday ? sections : [...sections,DayChatMarks.current()])) {
          tag = {nameNeeded:true, prompt:'', location:null, dose};
        }
      }
      if (tag?.exact) {
        lastCounter = null;
        chooseTags(date,tag,sections);
        return;
      }
      const parsed = onlyAsks ? {} : DaySpeech.parse(answer, sections, DayChatMarks.current(), DB.metrics, DayScaleWords, {yesterday, selected, home:homeSection});
      const said = !selected && !saidSalvage && !onlyAsks && liveOn() && parsed.intents?.length === 1 ? numberOf(original, parsed.intents[0], sections, hints) : null;
      if (said) { saidSalvage = true; try { submit(inDay(said, date), null, true); } finally { saidSalvage = false; } return; }
      if (!selected && quantity) {
        routeQuantity(date,quantity,tag,sections,hints.length > 0,piece ? done : undefined);
        return;
      }
      lastCounter = null;
      // «Сухость слегка, раздражения нет»: вторая шкала названа в другой форме — записаны обе, без вопроса о первой (23.12.2026).
      if (!scalesOnly && !selected && ownMore(original, parsed, sections, {yesterday, home:homeSection}, date)) return;
      const labelled = !selected && !saidSalvage && !onlyAsks && liveOn() && parsed.intents?.length === 1 ? labelSaid(original, parsed.intents[0], sections, hints) : null;
      if (labelled) { saidSalvage = true; try { submit(inDay(labelled, date), null, true); } finally { saidSalvage = false; } return; }
      const unconfigured = parsed.unconfigured || parsed.intents?.find(intent=>intent.unconfigured)?.unconfigured;
      // Своё человека главнее словаря (Астамур, 08.12.2026): «нет сил» при своей шкале «Силы» — это она, а не «Энергия».
      if (unconfigured && !scalesOnly && !selected && ownNames(original, date)) return;
      // «Зачем человеку сон» — вопрос, а не запись о сне.
      if (unconfigured && asksHere()) { askedSomething(original.replace(/[?.!…\s]*$/u, '?')); return; }
      if (unconfigured) { offerNote(unconfigured,date,original,done); return; }
      const missing = !selected && parsed.intents?.length === 1 && parsed.intents[0].missingKey ? parsed.intents[0] : null;
      if (missing) {
        const eligible = yesterday ? sections : [...sections,DayChatMarks.current()];
        const alternatives = eligible.filter(s => s.k !== parsed.section.k && s.scales?.includes(missing.missingKey));
        // Раздел не назван, а шкала стоит в одном разделе (Астамур, 20.12.2026) — пишем туда сразу, с «Отменить».
        const unnamed = parsed.section?.k === DayChatMarks.current()?.k && !DaySpeech.has(DaySpeech.clean(answer), 'сейчас');
        if (unnamed && alternatives.length === 1 && eligible.filter(s => s.scales?.includes(missing.missingKey)).length === 1) { route(alternatives[0]); return; }
        if (unnamed && !homeSection && alternatives.length > 1) {
          const near = likelySection({key:missing.missingKey}, date, alternatives);
          route(near, {others:alternatives.filter(s => s.k !== near.k)}); return;
        }
        if (alternatives.length) { offerSections(missing.missing,alternatives,parsed.section,missing.missingKey); return; }
        if (!scalesOnly && !DB.metrics.some(m => m.k === missing.missingKey) && ownNames(original, date)) return;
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
        bubble('Во фразе несколько разделов. Пришли отдельную фразу для каждого. Ничего не записано.');
      } else if (parsed.missingHere) {
        offerSections(parsed.metricName,parsed.sectionChoices,parsed.missingHere,parsed.metricKey);
      } else if (parsed.needsSection) {
        const eligible = parsed.sectionChoices ?? sections;
        const usual = parsed.shortSectionQuestion && parsed.metricKey ? DayChatMarks.usualSection({key:parsed.metricKey}, date, eligible) : null;
        if (usual) route(usual);
        // Подходит несколько разделов — самый вероятный, остальные кнопкой «Другой раздел» (Астамур, 24.12.2026).
        else if (eligible.length && (parsed.shortSectionQuestion || parsed.metricName)) {
          const near = likelySection({key:parsed.metricKey}, date, eligible);
          route(near, {others:eligible.filter(s => s.k !== near.k)});
        }
        else if (eligible.length) ask(ruDate(date) + ' · В каком разделе отметить?', eligible.map(s => ({name:s.t, run:() => route(s)})));
        else bubble('Не нашёл раздел с этой шкалой. Ничего не записано.');
      } else if (parsed.section && parsed.intents) {
        choose({date, section:parsed.section, ...(extra || {})}, copy(parsed.intents),done);
      } else if (!scalesOnly && !selected && ownNames(original, date)) {
        // Своё название в другой форме, по части или с одной неверной буквой — фраза разобрана заново.
      } else if (linksNone(original)) {
        // Явный вопрос о «Связях» про то, чего у человека нет: бот сказал это прямо и дал его шкалы или отметки.
      } else if (!scalesOnly && !selected && salvage(original)) {
        // Факт внутри фразы с лишними словами — записан по короткой фразе.
      } else if (!scalesOnly && !selected && !piece && liveOn() && lastSay(original, (hints.length || saidDay) && date < todayISO() ? date : null)) {
        // Реплика, просьба о помощи или «спал шесть часов»: своих отметок во фразе нет (live.js, 23.12.2026).
      } else if (!scalesOnly && !selected && !piece && storyAsk(original)) {
        // Вопрос рядом с рассказом: на него есть справка.
      } else if (!scalesOnly && !selected && knowGap(original, true)) {
        // Вопрос, а не рассказ (21.12.2026): при модели страницы — её ответ, в дневник не предлагаем; без модели — как раньше.
      } else if (!scalesOnly && !selected && adviceNone(original)) {
        // «Стоит ли худеть» без вопросительного знака — тоже вопрос, а не рассказ для дневника.
      } else if (!original.trim().endsWith('?') && original.trim().split(/\s+/u).length >= 3 &&
          !DayScaleWords.text.future.some(w => DaySpeech.has(DaySpeech.clean(original), w))) {
        // Рассказ без шкалы, тега и счётчика.
        story(false);
      } else if (away === 'plan' || DayScaleWords.text.future.some(w => DaySpeech.has(DaySpeech.clean(original), w))) {
        // Про будущее отметок не ставим; мысль — в дневник словами человека, если он скажет (08.12.2026).
        story(true);
      } else if (away === 'other') {
        bubble(DayLive.other(original)); done();
      } else if (scaleAsked && scaleAsked.turn === turn - 1 && original.trim().split(/\s+/u).length <= 3) {
        scaleAsked.again();
      } else if (!scalesOnly && !selected && askedSomething(original)) {
        // Вопрос, который не разобрали правила, не уходит в запись (Астамур, 20.12.2026).
      } else {
        // Тупика нет (Астамур, 03.12.2026): уточнить или создать новую отметку.
        const w = DayScaleWords.newScale;
        const section = parsed.section || (home?.key ? DayChatMarks.sections(date).find(s => s.k === home.key) : null);
        ask('Не разобрал, какую отметку поставить. Уточни, пожалуйста. Или хочешь создать новую отметку?', [
          {name:w.createNew, run:() => {
            if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
            createFlow({name:'', value:null, date, section, original, scaleFirst:false, tagAllowed:true});
          }},
          {name:w.note, run:() => DayChatText.handle('Запиши в заметку дня ' + date + ': ' + original, ask, bubble, null, null, button)},
          {name:w.no, run:() => bubble('Хорошо, фраза осталась в чате.')}
        ]);
      }
    }
    // Устойчивые фразы — из словаря (Астамур, 08.12.2026): шкала ищется у человека, кнопки — только из его шкал.
    for (const rule of DayScaleWords.sayings.scale) {
      if (!rule.re.test(spoken)) continue;
      const metric = DB.metrics.find(m => rule.names.includes(DaySpeech.clean(m.t)));
      if (!metric && asksHere()) continue;   // «зачем человеку сон» — вопрос, а не запись о сне
      if (!metric) { offerNote(rule.title,date,original,done); return; }
      answer = metric.t + (rule.add || '');
    }
    for (const rule of DayScaleWords.sayings.choice) {
      if (!rule.re.test(spoken)) continue;
      const options = rule.options.map(o => {
        if (o.note) return {name:o.name, note:true, run:() => offerNote(o.note,date,original,done)};
        const metric = DB.metrics.find(m => m.k === o.key);
        return metric ? {name:o.name, run:() => processPhrase(o.say.replace('%s', metric.t),clock,null,done,true)} : null;
      }).filter(Boolean);
      // Ни одной подходящей шкалы у человека нет — фраза идёт обычным путём.
      if (!options.some(o => !o.note)) break;
      ask(rule.prompt, options.concat([{name:rule.skip,run:() => { bubble(rule.left); done(); }}]));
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
    // Вопрос об одной шкале или разделе за сегодня — без даты (Астамур, 23.12.2026); у сводки дня дата остаётся заголовком.
    if (lines.length) return (date === todayISO() && (metric || period) ? lines : [ruDate(date),...lines]).join('\n');
    if (metric || period) return (date === todayISO() ? 'Сегодня нет отметок' : ruDate(date) + '. Нет отметок') + (metric ? ' по шкале «'+metric.t+'»' : '') + (period ? ' в разделе «'+period.t+'»' : '') + '.';
    return 'За сегодня в журнале пока нет отметок';
  }

  /* 02.12 (Астамур): голое «мне плохо» — что именно плохо, кнопками по шкалам «Сейчас», и путь к специалисту. */
  function askUnwell(answer) {
    const date = todayISO(), now = DayChatMarks.current();
    const scales = DB.metrics.filter(m => now.scales?.includes(m.k));
    ownLanguage(ask(DayScaleWords.unwellAsk, [
      ...scales.map(m => ({name:m.t, run:() => processPhrase(m.t)})),
      {name:'В дневник', run:() => DayChatText.diary(date, answer, {ask,bubble,button})}
    ]), answer);
  }
  /* Отказ в совете и оценке (Астамур, 16–17.12.2026): тот же текст, что в «Связях» (DayLinksAnswers.TEXT), во всём боте.
     Решать за человека бот не может, а собрать данные для специалиста — может: под ответом «Скачать данные», на «да»,
     «выгрузи» — то же окно. Шкала из фразы («что делать с тревогой») — предложение её отметить, на «да» — отметить. */
  function refuse(first, spoken, extra) {
    const T = DayLinksAnswers.TEXT;
    const options = extra ? [extra.button] : [];
    options.links = true; options.more = []; options.offer = true;
    options.yes = extra ? extra.button.run : linksExport;
    options.exportRun = linksExport;
    const box = ask([first, T.pro, ...(extra ? [extra.line] : [])].join('\n'), options);
    button(box, T.exportBtn, () => { linksExport(); });
    ownLanguage(box, spoken);
  }
  function noAdvice(spoken) {
    const W = DayScaleWords.advise, T = DayLinksAnswers.TEXT, metric = saidMetric(spoken);
    // Просьба без темы («что мне делать», «дай совет») — о чём рассказать; тема есть, а справки нет — так и говорим.
    if (!metric && (!W.form.test(spoken) || W.noTopic.test(spoken))) {
      const box = ask(W.about, Object.assign(W.topics.map(([name, q]) => ({name, run:() => {
        const k = window.HappyKnow && window.HappyKnow.answer(q + '?', 'day', 'ru');
        if (k) sayAdvice(k, q, q);
      }})), {links:true, more:[], asks:true, exportRun:linksExport}));
      button(box, T.exportBtn, () => { linksExport(); });
      ownLanguage(box, spoken);
      return;
    }
    globalThis.HappyKnowledge?.miss(spoken + '?', 'day');
    refuse(W.noInfoShort, spoken, metric && {line:'Отметить «' + metric.t + '»?', button:{name:'Отметить', run:() => processPhrase(metric.t)}});
  }
  /* «Это плохо?», «это нормально?», «мне нужна помощь», «спасибо» (Астамур, «Да» 17.12.2026). Слова беды и «мне плохо»
     идут своим путём (помощь со 112), здесь их не трогаем. Ничего не записывается. */
  function refusal(answer) {
    if (DayScaleWords.inDistress(answer)) return false;
    const W = DayScaleWords.refuse, T = DayLinksAnswers.TEXT;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[.!?]+$/u, '').trim();
    if (DayScaleWords.unwell.test(spoken)) return false;
    if (W.thanks.test(spoken)) { ownLanguage(bubble(W.thanksSay), answer); return true; }
    if (W.judge.test(spoken)) { refuse(T.whyNoJudge, answer); return true; }
    if (W.norm.test(spoken)) { refuse(T.norm, answer); return true; }
    if (W.advice.test(spoken) || DayScaleWords.advice.test(spoken)) { noAdvice(spoken); return true; }
    if (W.needHelp.test(spoken)) {
      const box = ask(W.needHelpSay + '\n' + T.pro, Object.assign([], {links:true, more:[], offer:true, yes:linksExport, exportRun:linksExport}));
      button(box, 'Примеры фраз', () => go('day-chat-rules'));
      button(box, T.exportBtn, () => { linksExport(); });
      ownLanguage(box, answer);
      return true;
    }
    return false;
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
    if (found.length > 1) return {message:'Во фразе два дня. Пришли отдельную фразу для каждого дня. Ничего не записано.'};
    const [f] = found;
    // «Сдаём релиз в пятницу» — будущая пятница, а не прошедшая (карта ситуаций 168, 23.12.2026): дальше фраза идёт как рассказ.
    if (DayScaleWords.days.weekdays.flat().some(w => DaySpeech.has(DaySpeech.clean(answer.slice(f.start, f.end)), w)) && (ahead(answer) || planned(answer))) return null;
    // «Отпуск с 28 декабря» — план: отметить нечего, но мысль можно сохранить (карта ситуаций 162–173, 23.12.2026).
    if (f.iso > today && !ownMark(rest([f]))) return {plan:true};
    if (f.iso > today) return {message:'Будущий день отметить нельзя. Фраза осталась в чате.'};
    return {...said(f, f.iso), iso:f.iso};
  }

  /* «Выпил кофе, как вчера», «тревога сильнее, чем в пятницу», «со вчера болит голова»: день тут для сравнения, а запись — о сегодня.
     Фраза идёт дальше без сравнения, а отметки в ней нет — прежней, только без самого дня: дневник тоже за сегодня. */
  function likeDay(answer) {
    const {days:{like}, mixed:M, ahead:A, join} = DayScaleWords, words = text => DaySpeech.clean(text).split(' ').filter(Boolean);
    const bare = answer.replace(like, (m, day, at) => {
      const left = words(answer.slice(0, at).split(join).at(-1)), next = answer.slice(at + m.length).split(join)[0], right = words(next);
      if (!left.length || !right.length) return '';
      // «Работал больше, чем вчера, 9 часов», «выпил, как вчера, два кофе» — одно дело, «тревога сильная со вчера, выпил кофе» — два.
      const same = DayLive.amount(next) || !words(DaySpeech.clean(next).replace(M.dayClock, ' ')).some(t => !M.dayTail.test(t)) || left.length < 2 && !right.some(t => A.past.test(t));
      return /,\s*$/u.test(m) && !same ? ', ' : ' ';
    }).trim();
    if (bare === answer || !words(bare).length) return false;   // «как вчера» — и больше ничего
    const today = todayISO(), mine = bare.split(join).some(part => part && ownMark(part)) || countPlan(bare, today, DayChatMarks.sections(today), DaySpeech.dateHints(bare, DayScaleWords)) || ['sleep', 'slept_for', 'nap', 'nap_for', 'timed'].includes((DayLive.first(bare) || DayLive.last(bare))?.kind);
    inWords(answer, () => mine ? submit(bare, null, false, SHOWN) : submit(answer.replace(like, (m, day) => m.replace(day, 'тогда')), null, true));
    return true;
  }
  /* «Вчера работал 8 часов, час назад выпил кофе», «только что погулял» на странице прошлого дня: «час назад», «только что» и «сейчас» — всегда сегодня,
     иначе кофе уходил во вчера. Что вернуть, сказано у DayLive.ago (25.12.2026). */
  function dayNow({before, here, word, part, said, many}) {
    const now = /^(?:сейчас|щас)$/iu.test(word), own = ownMark(part);
    if (/назад$/iu.test(word)) {
      // «Последний раз пил кофе час назад», «кофе был час назад»: чашка могла уже стоять. Одна такая фраза идёт к вопросу о времени чашки (more-d1.js), рядом с другим делом — как раньше.
      const last = /(?<![а-яё])последн/iu.test(part), was = /(?<![а-яё])был[аои]?(?![а-яё])/iu.test(part);
      if (!many && last !== was && before.trim() && DaySpeech.clean(before + word) !== DaySpeech.clean(said) && (last || !(fresh(lastSaved) && lastSaved.kind === 'tap')) && DayChatMarks.counters().some(c => nameScore(part, c.t) > 0)) return null;
      // «Вернулся с прогулки час назад»: тег без минут прежний разбор ставит сам.
      const short = !own && shorter(said), found = short && ownFind(short);
      if (found && DayQuantity.missingActivity(found.text, DB.counters || [], DB.sections)) return null;
    }
    const W = DayScaleWords, dated = said => {
      const text = said.replace(W.days.like, ' ');
      return DaySpeech.dateHints(text, W).some(h => h !== 'today') || DaySpeech.days(text, W).length > 0 && !ahead(text) && !planned(text);
    }, other = dated(before);
    if (nowHM() < '05:00') return other ? null : '';   // после полуночи «сегодня» — ещё прошедший день
    if (!other && (now || !home || home.date === todayISO())) return '';
    if (!own) return null;
    return (saidLate = other && !dated(here) && (!home || home.date === todayISO())) ? DayLive.FIRST : 'сегодня ';
  }
  // Есть ли во фразе отметка, которую бот записал бы: шкала, тег, счётчик или время.
  function ownMark(text) {
    if (!text) return false;
    const sections = DB.sections, current = DayChatMarks.current(), p = DaySpeech.parse(text, sections, current, DB.metrics, DayScaleWords, {});
    return !!(p.intents || p.missingHere || p.needsSection || ownFind(text) || DayQuantity.read(text, DayChatMarks.counters(), sections) || DayQuantity.duration(text, DB.counters || [], sections) || DayTagSpeech.parse(text, sections, current)?.groups?.length);
  }
  // Глагол только настоящего или будущего времени («сдаём», «едем», «выхожу»); с «гулял» и «было» день прошедший.
  function ahead(answer) {
    const A = DayScaleWords.ahead, own = [...DB.metrics.map(m => m.t), ...(DB.tags || []), ...DB.sections.flatMap(s => s.tags || [])].flatMap(t => DaySpeech.clean(t).split(' '));
    const text = DaySpeech.clean(answer), said = text.split(' ').filter(t => !own.includes(t));
    if (A.booked.test(text) && !/(?:^| )прошл/u.test(text) && !ownMark(answer)) return true;
    if (said.some(t => A.past.test(t))) return false;
    return said.some(t => A.verb.test(t) && !A.not.test(t)) || A.plan.test(text) && !ownMark(answer);
  }
  // «В пятницу еду к маме, выпил кофе»: пятница — о поездке, а кофе — о сегодня. «В пятницу встреча, тревога была сильная» — о прошедшей.
  function planned(answer) {
    const A = DayScaleWords.ahead, part = answer.split(DayScaleWords.join).find(p => p && DaySpeech.days(p, DayScaleWords).length);
    return !!part && ahead(part) && (DaySpeech.clean(part).split(' ').some(t => A.verb.test(t) && !A.not.test(t)) || !A.was.test(DaySpeech.clean(answer)));
  }

  function onDay(iso, text) {
    const clock = new Date(iso + 'T12:00:00');
    clock.setDate(clock.getDate() + 1);
    processPhrase(text, iso === todayISO() ? new Date() : clock);
  }


  /* Несколько тегов одной фразой, снять, заменить, «какие теги отмечены» (Астамур, 03.12.2026).
     Чат открыт из раздела — теги этого раздела; раздел назван во фразе — его теги; иначе теги всех разделов дня. */

  /* Теги по частям (Астамур, 07.12.2026): без раздела — сначала теги раздела, который идёт сейчас, короткими пилюлями;
     после отметки — «Ещё?» с остальными тегами этого раздела, «Другой раздел» и «Хватит». */
  /* Ночь после полуночи (Астамур, 21.12.2026: «зависит от переключателя»). tail — у последнего раздела «через полночь»
     и сейчас его хвост после 00:00: день ещё вчерашний. early — раздел «до полуночи», а сейчас раньше 05:00. Фраза с днём — null. */
  function nightOf(answer) {
    if (DaySpeech.dateHints(answer, DayScaleWords).length || DaySpeech.days(answer, DayScaleWords).length) return null;
    const clock = new Date(), m = clock.getHours() * 60 + clock.getMinutes();
    let spans = [];
    try { if (window.DayPeriods?.rows) spans = DayPeriods.rows().map(r => ({a:r.a, b:r.b})); } catch (e) { spans = []; }
    if (!spans.length) spans = DB.sections.filter(s => typeof s.a === 'number' && typeof s.b === 'number').map(s => ({a:s.a, b:s.b}));
    const end = Math.max(0, ...spans.map(x => x.b));
    if (end > 1440 && m < end - 1440) return 'tail';
    if (end <= 1440 && m < DayScaleWords.night.early) return 'early';
    return null;
  }
  /* До утра «сегодня» и раздел, который ещё не наступил («вечером тревога была 3» в 00:30), — это прошедший день (карта ситуаций 188,
     Астамур, 23.12.2026). Возвращает фразу без «сегодня»; «тревога 3» и «сейчас …» — null: новый день и кнопка «Это за вчера». */
  const beforeMorning = () => new Date().getHours() * 60 + new Date().getMinutes() < DayScaleWords.night.early;
  function pastEvening(answer) {
    if (!beforeMorning() || DaySpeech.days(answer, DayScaleWords).length || ahead(answer)) return null;
    const text = DaySpeech.clean(answer), hints = DaySpeech.dateHints(answer, DayScaleWords);
    if (hints.some(h => h !== 'today') || DayScaleWords.now.some(w => DaySpeech.has(text, w))) return null;
    if (hints.length) return answer.replace(/(^|[\s,])сегодня(?=[\s,.!:]|$)/iu, '$1').replace(/\s+/gu, ' ').trim() || null;
    const said = DaySpeech.target(text, DB.sections, DayScaleWords).targets.filter(Boolean), now = nowSectionKey(todayISO(), DB.sections);
    // «Утром» в 00:30 — прошедшее утро, даже если раздел «Утро» уже начался; своя «Ночь», которая идёт сейчас, — новый день.
    return said.length && said.every(s => s.k !== now || !/ноч/u.test(DaySpeech.clean(s.t + ' ' + (s.w || '')))) ? answer : null;
  }
  // Вопрос о «сегодня» до утра — о прошедшем дне: «что я отметил сегодня», «как прошёл день».
  function pastDayAsk(answer) {
    if (!beforeMorning()) return null;
    const text = DaySpeech.clean(answer).replace(/[?.!]+$/u, '').trim(), hints = DaySpeech.dateHints(answer, DayScaleWords);
    if (DayScaleWords.period.daySummary.test(text) || DayScaleWords.night.day.test(text)) return 'что было вчера';
    if (hints.length !== 1 || hints[0] !== 'today' || !DayScaleWords.salvage.question.test(text) || ahead(answer)) return null;
    return answer.replace(/сегодня/iu, 'вчера');
  }
  function nowSectionKey(date, list) {
    if (date !== todayISO()) return null;
    const clock = new Date(), m = clock.getHours() * 60 + clock.getMinutes();
    let spans = [];
    try { if (window.DayPeriods?.rows) spans = DayPeriods.rows().map(r => ({k:r.s.k, a:r.a, b:r.b})); } catch (e) { spans = []; }
    if (!spans.length) spans = list.filter(s => typeof s.a === 'number' && typeof s.b === 'number').map(s => ({k:s.k, a:s.a, b:s.b}));
    // Со связью с Meal окна приёмов пищи лежат поверх своих разделов: берём самое узкое окно, в котором сейчас.
    const hit = spans.filter(x => typeof x.a === 'number' && typeof x.b === 'number' && ((x.a <= m && m < x.b) || (x.a <= m + 1440 && m + 1440 < x.b)))
      .sort((x, y) => (x.b - x.a) - (y.b - y.a))[0];
    return hit ? hit.k : null;
  }
  function tagsByParts(date, title = '', key = null, marked = false) {
    const owner = DayData.account.current()?.uid, W = DayScaleWords.tagParts;
    const list = DayChatMarks.sections(date).filter(s => (s.tags || []).length);
    const on = DayChatMarks.tagsOf(date);
    const freeOf = s => (s.tags || []).filter(tag => !on.some(r => r.section.k === s.k && r.tag === tag));
    const open = list.filter(s => freeOf(s).length);
    if (!open.length) {
      if (marked) { if (title) more(date); }
      else bubble(list.length ? W.allDone : 'Тегов в разделах нет.');
      return;
    }
    const nowKey = key || nowSectionKey(date, list);
    const section = list.find(s => s.k === nowKey) || open[0];
    const free = freeOf(section), others = open.filter(s => s !== section);
    const check = () => { if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.'); };
    const pickSection = () => ask(W.which, others.map(s => ({name:s.t, run:() => { check(); tagsByParts(date, title, s.k); }})));
    if (!free.length) {
      if (!marked) { bubble(W.done.replace('%s', section.t)); pickSection(); return; }
      ask(W.more, [{name:W.other, run:pickSection}, {name:W.enough, run:() => bye()}]);
      return;
    }
    const prompt = marked ? W.more : W.title.replace('%s', section.t);
    ask(prompt, [
      ...free.map(tag => ({name:tag, run:() => {
        check();
        chooseTags(date, {groups:[{choices:[{section, tag}]}]}, DayChatMarks.sections(date));
        tagsByParts(date, title, section.k, true);
      }})),
      ...(others.length ? [{name:W.other, run:pickSection}] : []),
      ...(marked ? [{name:W.enough, run:() => bye()}] : [])
    ]);
    if (marked) {
      const prior = pending;
      prior.reply = answer => {
        if (!DayScaleWords.more.stop.test(DaySpeech.clean(answer))) return false;
        bye();
        return true;
      };
    }
  }

  function tagList(answer, title = '') {
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const hints = DaySpeech.dateHints(spoken, DayScaleWords);
    // «Какие теги отмечены вчера?» (Астамур, 19.12.2026): вчера — только для вопроса, команды остаются за сегодня.
    if (hints.some(h => h !== 'today' && h !== 'yesterday') || hints.length > 1) return false;
    // «В субботу спал семь часов, гулял» — о субботе: день записи назовёт карточка, а не сегодняшняя отметка (24.12.2026).
    if (liveOn() && !answer.includes('?') && !DayLive.asks(answer) && answer.split(DayScaleWords.join).some(p => p && DaySpeech.days(p, DayScaleWords).length && !ahead(p))) return false;
    const past = hints[0] === 'yesterday';
    const date = past ? spokenDate('yesterday') : (home?.date || todayISO());
    if (DayChatMarks.available(date)) return false;
    const all = [...DayChatMarks.sections(date), DayChatMarks.current()];
    const route = DaySpeech.target(spoken, DayChatMarks.sections(date), DayScaleWords);
    if (route.targets.length > 1 || (route.targets.length && !route.targets[0])) return false;
    const place = route.targets[0] || (home ? (home.key ? all.find(s => s.k === home.key) : DayChatMarks.current()) : null);
    const scope = place ? [place] : all;
    const rows = scope.flatMap(section => (section.tags || []).map(tag => ({section, tag})));
    const text = DaySpeech.without(route.text, [...DayScaleWords.dates.today, ...DayScaleWords.dates.yesterday]);
    const plan = DayTagSpeech.command(text, rows);
    if (!plan) return !past && !route.targets.length && !answer.includes('?') && unknownInList(answer, date, place, rows);
    if (past && plan.action !== 'marked') return false;
    if (answer.trim().endsWith('?') && !['marked','available'].includes(plan.action)) return false;
    const owner = DayData.account.current()?.uid;
    const marked = DayChatMarks.tagsOf(date).filter(r => scope.some(s => s.k === r.section.k));
    const isOn = row => marked.filter(m => m.section.k === row.section.k && m.tag === row.tag);
    const lines = (box, list, prefix = '') => {
      for (const row of list) { const line = document.createElement('strong'); line.textContent = prefix + row.section.t + ' → ' + row.tag; box.append(line); }
    };
    // «Какие теги отмечены?» — вопрос, не запись (Астамур, 19.12.2026): что отмечено в этот день, простой фразой, без «Отмечено ·».
    if (plan.action === 'marked') {
      if (!marked.length) { bubble(ruDate(date) + ' · ' + (place ? '«' + place.t + '»: теги' : 'Теги') + ' не отмечены.'); return true; }
      const T = DayScaleWords.tagList, names = [...new Set(marked.map(r => r.tag))];
      const where = place ? T.inPlace.replace('%s', place.t) : '';
      bubble(names.length === 1 ? T.onOne.replace('%d', ruDate(date)).replace('%p', where).replace('%t', names[0])
        : T.onMany.replace('%d', ruDate(date)).replace('%p', where).replace('%t', names.join(', ')));
      return true;
    }
    if (plan.action === 'available') {
      if (!rows.length) { bubble(place ? 'В «' + place.t + '» нет тегов.' : 'Тегов в разделах нет.'); return true; }
      if (!place) { tagsByParts(date, title); return true; }
      const free = rows.filter(r => !isOn(r).length);
      const names = rows.map(r => r.tag + (isOn(r).length ? ' ✓' : ''));
      const prompt = 'Теги «' + place.t + '»: ' + names.join(', ') + '.' + (free.length ? ' Нажми, чтобы отметить.' : '');
      if (!free.length) { bubble(prompt); return true; }
      ask(title || prompt, free.map(row => ({name:row.tag, run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        chooseTags(date, {groups:[{choices:[row]}]}, DayChatMarks.sections(date));
        if (title) more(date);
      }})));
      return true;
    }
    // Одно название в нескольких разделах без открытого раздела — прежние правила с вопросом.
    const pick = (groups, onlyMarked) => {
      const out = [];
      for (const group of groups) {
        const list = onlyMarked ? group.filter(r => isOn(r).length) : group;
        if (list.length > 1 || (!onlyMarked && group.length > 1)) return null;
        if (list.length) out.push(list[0]);
      }
      return out;
    };
    if (!place) {
      const counters = [...DayChatMarks.counters(), ...DB.counters].map(c => DaySpeech.clean(c.t));
      if (plan.action !== 'mark' && rows.some(r => counters.some(c => c.includes(DaySpeech.clean(r.tag)) && DaySpeech.has(text, r.tag)))) return false;
    }
    const drop = list => {
      const receipts = [];
      for (const row of list) for (const one of isOn(row)) receipts.push(DayChatMarks.removeTag(date, one));
      return receipts;
    };
    if (plan.action === 'mark') {
      const list = pick(plan.groups, false);
      if (!list) return false;
      lastCounter = null;
      chooseTags(date, {groups:list.map(row => ({choices:[row]}))}, DayChatMarks.sections(date));
      return true;
    }
    if (plan.action === 'unmark' || plan.action === 'clear') {
      const list = plan.action === 'clear' ? marked : pick(plan.groups, true);
      if (!list) return false;
      const missing = plan.action === 'clear' ? [] : plan.groups.filter(g => !g.some(r => isOn(r).length)).map(g => g[0].tag);
      if (!list.length) {
        bubble(plan.action === 'clear' ? ruDate(date) + ' · ' + (place ? '«' + place.t + '»: теги' : 'Теги') + ' не отмечены.' :
          'Сегодня ' + (missing.length > 1 ? 'не отмечены: ' : 'не отмечен тег ') + missing.map(t => '«' + t + '»').join(', ') + '. Ничего не снял.');
        return true;
      }
      const receipts = plan.action === 'clear' ? list.map(row => DayChatMarks.removeTag(date, row)) : drop(list);
      lastSaved = null;
      const box = bubble('Снято · ' + ruDate(date));
      lines(box, list);
      if (missing.length) { const line = document.createElement('strong'); line.textContent = 'Не было отмечено: ' + missing.join(', '); box.append(line); }
      undoButton(box, receipts, 'Отменено · ' + ruDate(date));
      return true;
    }
    if (plan.action === 'swap') {
      const off = pick(plan.remove, true), on = pick(plan.add, false);
      if (!off || !on) return false;
      if (!off.length) {
        ask('Сегодня не отмечено: ' + plan.remove.map(g => '«' + g[0].tag + '»').join(', ') + '. Отметить ' + on.map(r => '«' + r.tag + '»').join(', ') + '?', [
          {name:'Отметить', run:() => chooseTags(date, {groups:on.map(row => ({choices:[row]}))}, DayChatMarks.sections(date))},
          {name:'Не надо', run:() => bubble('Ничего не записал.')}
        ]);
        return true;
      }
      const receipts = drop(off);
      try {
        const saved = DayChatMarks.saveTags(date, on);
        if (saved.undo) receipts.push(saved);
      } catch (e) { for (const r of [...receipts].reverse()) r.undo(); throw e; }
      lastSaved = {kind:'tags', date, rows:on.map(({section,tag}) => ({section,tag}))};
      const box = bubble('Заменено · ' + ruDate(date));
      lines(box, off, 'Снято: ');
      lines(box, on, 'Отмечено: ');
      undoButton(box, receipts, 'Отменено · ' + ruDate(date));
      return true;
    }
    return false;
  }

  /* Список с незнакомой частью (Астамур, 19.12.2026, «Да»): свои теги — в их разделы, как обычно; на то, чего нет, —
     «Не нашёл, где это отметить. Можно создать новую отметку…». Незнакомая часть похожа на шкалу, счётчик, число,
     будущее или чужое — не трогаем, работают прежние правила. */
  function unknownInList(answer, date, place, rows) {
    const raw = DaySpeech.repairDictation(answer, DayScaleWords);
    // «Гулял и выпил кофе»: кофе — свой счётчик, а не «не нашёл» (карта ситуаций 22, 23.12.2026).
    if (countPlan(raw, date, DayChatMarks.sections(date), DaySpeech.dateHints(raw, DayScaleWords))) return false;
    const found = DayTagSpeech.listParts(raw, rows);
    if (!found) return false;
    const T = DayScaleWords.tags;
    const names = [...DB.metrics.flatMap(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])]), ...(DB.taps || []).map(c => c.t), ...(DB.counters || []).map(c => c.t)]
      .map(n => DaySpeech.clean(n)).filter(Boolean);
    // «Выпил таблетку, умылся»: таблетка — лекарство человека, а не новая отметка «Выпил таблетку». Оно одно — отмечаем вместе с остальным,
    // несколько — спросим, какое, когда остальное записано. «Нет сил, умылся»: часть, которую бот читает как шкалу, тоже не новая отметка.
    // Понятны все части — их разберёт обычный план (28.12.2026).
    const all = DayChatMarks.sections(date), now = DayChatMarks.current(), hints = DaySpeech.dateHints(raw, DayScaleWords), scales = [], wide = found.unknown.length + found.groups.length > 4;
    let dose = null;
    if (liveOn()) found.unknown = found.unknown.filter(piece => {
      const mark = mixedPart(hints[0] && !DaySpeech.dateHints(piece, DayScaleWords).length ? DayScaleWords.dates[hints[0]][0] + ' ' + piece : piece, place, all, now, hints[0] === 'yesterday');
      if (mark?.kind === 'scale') { scales.push(mark.text); return false; }
      const pill = DayTagSpeech.parse(piece, all, now);
      if (!pill?.nameNeeded) return true;
      const one = !pill.location && doseTag(place ? [place] : all);
      if (one) found.groups.push(one); else dose = {...pill, location:pill.location || place || null};
      return false;
    });
    if (scales.length && !found.unknown.length && !dose && !wide) return false;
    for (const piece of found.unknown) {
      const said = DaySpeech.clean(piece);
      if (/\d/u.test(said) || DayScaleWords.blocked.test(said) || /(?:^| )(?:завтра|послезавтра|хочу|хотел|хотела|надо|нужно|собираюсь|планирую|он|она|они|друг|подруга)(?: |$)/u.test(said)) return false;
      if (names.some(n => DaySpeech.has(said, n))) return false;
      if (DaySpeech.dateHints(said, DayScaleWords).length) return false;
    }
    // «Умылся, сил больше, чем вчера»: сравнение — рассказ, а не имя новой отметки; спросим о дневнике (01.01.2027).
    const tale = liveOn() && /(?<![а-яё])чем (?:вчера|обычно|раньше|позавчера|на прошлой|в прошл)/iu.test(saidWhole || saidDay || saidOwn || answer);
    const than = piece => tale && /(?:^| )(?:больше|меньше|лучше|хуже|легче|тяжелее|выше|ниже|спокойнее|бодрее)(?: |$)/u.test(DaySpeech.clean(piece));
    const told = found.unknown.filter(than), whole = saidWhole || saidDay || saidOwn || answer;
    if (told.length) found.unknown = found.unknown.filter(piece => !than(piece));
    const owner = DayData.account.current()?.uid;
    // «Погулял, но устал»: «но» — связка, а не начало имени (28.12.2026).
    if (liveOn()) found.unknown = found.unknown.map(piece => piece.replace(/^(?:но|а|зато|однако)\s+(?=\S)/iu, ''));
    const name = piece => piece[0].toLocaleUpperCase('ru') + piece.slice(1);
    const offer = () => {
      if (DayData.account.current()?.uid !== owner) return;
      if (scales.length) { processPhrase(scales.shift(), new Date(), null, offer, true, true); return; }
      if (dose) {
        const which = dose; dose = null;
        chooseTags(date, which, all);
        if (found.unknown.length && pending) { bubble(DayLive.SAY.later.replace('%s', found.unknown.join(', '))); return; }
      }
      // «Кофе не пил, гулял», «умылся, забыл выпить таблетку»: несделанное новой отметкой не предлагаем.
      if (liveOn()) found.unknown = found.unknown.filter(piece => !(isNot(piece) && notDone(piece, date)) && !missed(piece, date));
      if (told.length && !found.unknown.length) { offerDiary(date, whole); return; }
      if (!found.unknown.length) return;
      const section = place && DB.sections.some(s => s.k === place.k) ? place : null;
      const create = piece => createFlow({name:name(piece), value:null, date, section, original:piece, scaleFirst:false, tagAllowed:true});
      if (found.unknown.length === 1) { create(found.unknown[0]); return; }
      ask(ruDate(date) + ' · Не нашёл, где отметить: ' + found.unknown.map(p => '«' + p + '»').join(', ') + '. Можно создать новую отметку. Какую?',
        found.unknown.map(p => ({name:name(p), run:() => create(p)})).concat([{name:DayScaleWords.newScale.no, run:() => bubble('Хорошо, фраза осталась в чате.')}]));
    };
    lastCounter = null;
    chooseTags(date, {groups:found.groups.map(g => ({choices:g}))}, DayChatMarks.sections(date), () => { Promise.resolve().then(offer); return null; });
    return true;
  }

  // «Умылся, пропустил таблетку», «умылся, таблетку забыл» — как эта часть, сказанная отдельно.
  function missed(piece, date) {
    const past = date !== todayISO(), dated = (past ? DayScaleWords.dates.yesterday[0] + ' ' : '') + piece, miss = missedPart(piece, dated, date, past) || missedPill(piece, dated, date, past);
    if (miss && !(miss.skip && skipTag(miss.skip.dated, new Date(), piece)) && miss.state) sayTagState(miss.state, miss.refused);
    return !!miss;
  }

  /* Вопрос об одном теге читает день и ничего не пишет (пилот Олега, 18.12.2026): «Я принял лекарство?», «Лекарство сегодня?»,
     «А вчера лекарство?», «Принял ли я лекарство», «Не помню, принял лекарство или нет». Название — только из тегов человека;
     «таблетку» — его единственный тег-препарат. Отметки нет — кнопка «Отметить». Лишние слова во фразе — прежние правила. */
  /* Что стоит в записях про один тег: день, раздел (если назван и тег в нём есть), отмечен ли. */
  function tagState(spoken, date, past) {
    const W = DayScaleWords.tagAsk;
    const sections = DayChatMarks.sections(date);
    const all = past ? sections : [...sections, DayChatMarks.current()];
    const route = DaySpeech.target(spoken, sections, DayScaleWords);
    if (route.targets.length > 1 || (route.targets.length && !route.targets[0])) return null;
    const rest = DaySpeech.without(route.text, [...W.fillers, ...W.verbs, ...Object.values(DayScaleWords.dates).flat()]);
    if (!rest) return null;
    const rows = all.flatMap(section => (section.tags || []).map(tag => ({section, tag})));
    let named = DayTagSpeech.named(rest, rows);
    // «Я выпил таблетку?»: тег, выбранный раньше на «таблетку» (Астамур, 18.12.2026).
    const chosen = !named.length && DayChatMarks.doseName(DayTagSpeech.doseKey(rest)?.key);
    if (chosen) named = rows.filter(r => r.tag === chosen);
    if (!named.length || named.some(r => r.tag !== named[0].tag)) return null;
    const tag = named[0].tag;
    // Назван раздел, где этого тега нет («лекарство вечером?»): отвечаем за весь день.
    const place = route.targets[0] && named.some(r => r.section.k === route.targets[0].k) ? route.targets[0] : null;
    const on = DayChatMarks.tagsOf(date).filter(r => r.tag === tag && (!place || r.section.k === place.k));
    return {tag, place, named, on, sections, date};
  }
  function sayTagState(state, refused = false, lead = '') {
    const W = DayScaleWords.tagAsk, {tag, place, named, on, sections, date} = state;
    // За сегодня — без даты (Астамур, 23.12.2026), тогда ответ начинается с «Тег».
    const before = lead + (date === todayISO() ? '' : ruDate(date) + ' · ') + (place ? '«' + place.t + '»: ' : '');
    const say = text => before ? before + text : text[0].toLocaleUpperCase('ru') + text.slice(1);
    if (on.length) {
      const where = [...new Set(on.map(r => r.section.t + (r.moment?.time ? ' ' + r.moment.time : '')))];
      bubble(say(W.on.replace('%s', tag) + (place ? '' : ': ' + where.join(', ')) + '.'));
      return;
    }
    // «Не принял», «пропустил» — человек сам сказал, что отмечать нечего.
    if (refused) { bubble(DayScaleWords.text.notDoneSay.replace('%s', tag)); return; }
    const owner = DayData.account.current()?.uid;
    ask(say(W.off.replace('%s', tag) + '.'), [{name:W.mark, also:W.yes, run:() => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      lastCounter = null;
      chooseTags(date, {groups:[{choices:place ? named.filter(r => r.section.k === place.k) : named, location:place}]}, sections);
    }}]);
  }
  function tagAsk(answer) {
    const W = DayScaleWords.tagAsk, clean = DaySpeech.clean;
    let spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords));
    // «Забыл отметить лекарство»: без «принял», «выпил» это вопрос к записям, а не новая галочка.
    const forgot = W.unmarked.test(spoken);
    if (!answer.trim().endsWith('?') && !W.doubt.test(spoken) && !(forgot && !W.did.some(w => DaySpeech.has(spoken, w)))) return false;
    if (forgot) spoken = spoken.replace(W.unmarked, ' ').replace(/\s+/gu, ' ').trim();
    if (DayScaleWords.text.tomorrow.some(w => DaySpeech.has(spoken, w))) return false;
    const hints = DaySpeech.dateHints(spoken, DayScaleWords);
    if (hints.length > 1) return false;
    const past = hints[0] === 'yesterday';
    const date = past ? spokenDate('yesterday') : (home?.date || todayISO());
    if (DayChatMarks.available(date)) return false;
    const state = tagState(spoken, date, past);
    if (!state) return false;
    sayTagState(state);
    return true;
  }

  /* «Работал с 10 до обеда», «с обеда до 18» (Астамур, 04.12.2026): у разделов нет своих часов, поэтому время раздела —
     его отметка сегодня. Нет отметки — спросить время. Дальше фраза идёт как «с 10 до 13:20». */
  function sectionSpan(answer) {
    if (answer.includes('?')) return false;
    const W = DayScaleWords.sectionSpan, clean = DaySpeech.clean, date = todayISO();
    const text = clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const m = W.span.exec(text);
    if (!m) return false;
    const forms = s => {
      const t = clean(s.t), soft = /[ое]$/u.test(t), stem = soft ? t.slice(0, -1) : t;
      return [t, stem + 'а', stem + 'е'].map(clean);
    };
    const sectionOf = w => w ? DB.sections.find(s => forms(s).includes(w.replace(/^(?:самого|раннего) /u, ''))) || null : null;
    const from = sectionOf(m[1]), to = sectionOf(m[2]);
    if (!from && !to) return false;
    const sections = DayChatMarks.sections(date);
    const build = (a, b) => text.replace(m[0], (m[0].startsWith(' ') ? ' ' : '') + 'с ' + a + ' до ' + b);
    if (!DayQuantity.duration(build('10', '12'), DB.counters, sections)) return false;
    const hm = t => /^\d{1,2}:\d{2}$/u.test(t || '') ? t : null;
    const timeOf = s => {
      const day = DB.days[date] || {};
      const times = [hm(day.cp?.[s.k]?.time), ...(day.care?.checkins || []).filter(c => (c.sectionKey || c.sourceSectionKey) === s.k).map(c => hm(c.time))].filter(Boolean);
      return times.sort((a, b) => a.padStart(5, '0').localeCompare(b.padStart(5, '0')))[0] || null;
    };
    const marked = s => /[ое]$/u.test(clean(s.t)) ? 'отмечено' : /[ая]$/u.test(clean(s.t)) ? 'отмечена' : 'отмечен';
    const verb = W.verbs.exec(text)?.[1] || 'занимался';
    const clockOf = reply => {
      const said = clean(reply), c = W.clock.exec(said);
      if (c) return +c[1] < 24 && (!c[2] || +c[2] < 60) ? c[1] + (c[2] ? ':' + c[2] : '') : null;
      const n = DayQuantity.number(said.replace(/^(?:с|до|в) /u, ''));
      return Number.isInteger(n) && n >= 0 && n < 24 ? String(n) : null;
    };
    const run = (a, b) => processPhrase(build(a, b));
    const askTime = (prompt, then) => {
      ask(prompt, [{name:'Не надо', run:() => bubble('Хорошо, фраза осталась в чате.')}]);
      pending.flow = true;
      pending.reply = reply => {
        const t = clockOf(reply);
        if (!t) return false;
        pending = null; then(t); return true;
      };
    };
    // «Работал с утра до шести»: утро отмечено в 07:40, а шесть — вечера. Ноль впереди читался как точное время: 22 часа (23.12.2026).
    const start = m[1] ? (from ? timeOf(from)?.replace(/^0/u, '') : m[1]) : null;
    const end = to ? timeOf(to) : m[2];
    if (to && !end) {
      askTime(to.t + ' сегодня ещё не ' + marked(to) + '. До скольки ' + verb + '? Напиши, например: «до 13».', t => {
        if (start) run(start, t);
        else askTime('С какого времени ' + verb + '? Напиши, например: «с 9».', a => run(a, t));
      });
      return true;
    }
    if (!m[1]) {
      askTime('С какого времени ' + verb + '? ' + to.t + ' ' + marked(to) + ' в ' + end + '.', a => run(a, end));
      return true;
    }
    if (from && !start) {
      askTime(from.t + ' сегодня ещё не ' + marked(from) + '. С какого времени ' + verb + '? Напиши, например: «с 9».', a => run(a, end));
      return true;
    }
    run(start, end);
    return true;
  }

  /* Новый счётчик и тег с временем из чата (Астамур, 04.12.2026). Названия форм — из словаря; нет в словаре — спросить.
     Таймера в Day пока нет: на «засекай» честно сказать и предложить записывать время словами. */
  /* Вводные фразы (Астамур, 04.12.2026): «Запишешь настроение?» → «Да. Какое настроение?» и подписи; «привет, запишем
     настроение» — приветствие не мешает; «отметь теги дня» → теги кнопками; «сделаем запись» → «Что записать?». */
  // «Какая энергия?», «Какой фокус?» — вопрос по роду названия шкалы.
  function whichOf(metric) {
    const W = DayScaleWords.intro, clean = DaySpeech.clean;
    const first = clean(metric.t).split(' ')[0];
    const kind = /(?:ая|яя)$/u.test(first) ? 'f' : /(?:ое|ее)$/u.test(first) ? 'n' : /(?:ые|ие)$/u.test(first) && first !== clean(metric.t) ? 'p'
      : /(?:ый|ий|ой)$/u.test(first) ? 'm' : /[ая]$/u.test(first) ? 'f' : /[еоё]$/u.test(first) ? 'n' : /[иы]$/u.test(first) ? 'p' : 'm';
    return W.which[kind] + ' ' + metric.t.toLocaleLowerCase('ru') + '?';
  }
  /* «Что ещё отметим?» (Астамур, 07.12.2026): после отметки или пропуска в разговоре, который начал вопрос бота,
     бот предлагает дальше: первую неотмеченную сегодня шкалу «Сейчас» (кроме пропущенной), теги (если есть неотмеченные), дневник, «Хватит».
     Молчание — ничего; «хватит», «больше не хочу» — короткое «Хорошо»; другая фраза разбирается как обычно. */
  function more(date, skipped = null) {
    const W = DayScaleWords.more, current = DayChatMarks.current();
    const done = new Set(DayChatMarks.allMarks(date).map(m => m.metric.k));
    const scale = (current.scales || []).map(k => DB.metrics.find(m => m.k === k)).find(m => m && !done.has(m.k) && m.k !== skipped);
    const on = DayChatMarks.tagsOf(date);
    const freeTags = [...DayChatMarks.sections(date), current].some(s => (s.tags || []).some(tag => !on.some(r => r.section.k === s.k && r.tag === tag)));
    const options = [
      scale && {name:scale.t, run:() => { if (!askScale(scale, whichOf(scale), date)) bubble('Шкалы «' + scale.t + '» нет в разделах.'); }},
      freeTags && {name:W.tags, run:() => { if (!tagList('какие у меня теги', DayScaleWords.intro.tagsPrompt)) bubble('Тегов в разделах нет.'); }},
      {name:W.diary, run:() => DayChatText.handle('Хочу записать в дневник', ask, bubble, null, null, button, home)},
      {name:W.enough, run:() => bye()}
    ].filter(Boolean);
    ask((skipped ? W.skipped : '') + W.prompt, options);
    pending.reply = answer => {
      if (!W.stop.test(DaySpeech.clean(answer))) return false;
      bye();
      return true;
    };
    pending.idle = true;   // ответа не ждёт: «нет, три» под этим вопросом — о сделанной отметке (levelFix)
  }
  // «Хватит» (отчёт проверки, 09.12.2026): разговор не обрывается — «Чем ещё помочь?» и кнопки начала.
  function bye() { ask(DayScaleWords.more.bye, startOptions()); }
  // Ответ не по подписи на вопрос шкалы («хорошо» на «Какой фокус?») — тот же вопрос с подсказкой, один раз.
  let scaleAsked = null;
  function askScale(metric, prompt, date, after = null) {
    scaleAsked = {turn, again:() => {
      const example = DaySpeech.choices(metric)[Math.floor((DaySpeech.choices(metric).length - 1) / 2)]?.label;
      askScale(metric, DayScaleWords.more.hint.replace('%p', prompt.replace(/^Да\. /u, '')).replace('%e', example || ''), date, after);
      scaleAsked = null;
    }};
    const owner = DayData.account.current()?.uid, current = DayChatMarks.current();
    const sections = [current, ...DayChatMarks.sections(date)].filter(s => s.scales?.includes(metric.k));
    const options = DaySpeech.choices(metric);
    if (!sections.length || !options.length) return false;
    const W = DayScaleWords.intro, skip = {name:W.skip, run:() => more(date, metric.k)};
    ask(prompt, [...options.map(option => ({name:option.label, run:() => {
      const save = section => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        commit({date, section}, [option]);
        after?.();
        more(date);
      };
      if (sections.length === 1 || sections[0].k === current.k) save(sections[0]);
      else ask('В каком разделе отметить «' + metric.t + '»?', [...sections.map(section => ({name:section.t, run:() => save(section)})), skip]);
    }})), skip]);
    pending.scale = metric.k;
    pending.level = {metric};
    return true;
  }
  function intro(answer) {
    const W = DayScaleWords.intro, clean = DaySpeech.clean;
    let spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const hello = spoken.match(W.greeting);
    if (hello) spoken = spoken.slice(hello[0].length).trim();
    if (hello && W.smalltalk.test(spoken)) { bubble(W.morning.test(hello[0]) ? W.helloMorning : W.hello); return true; }
    const date = todayISO();
    const scaleOf = said => DB.metrics.find(m => {
      const name = clean(m.t);
      return name === said || (name.length > 4 && said.length === name.length && said.slice(0, -1) === name.slice(0, -1));
    });
    const which = whichOf;
    const can = spoken.match(W.can), let_ = spoken.match(W.let);
    const said = (can || let_)?.[1];
    const metric = said && scaleOf(said);
    if (metric) return askScale(metric, (can ? 'Да. ' : '') + which(metric), date);
    // Такой шкалы у человека нет («Настроение» в демо-аккаунте): прежний путь «отметь …» скажет об этом прямо.
    const known = said && (DayScaleWords.knownScales || []).find(k => clean(k.name) === said || (k.aliases || []).includes(said));
    if (known) { processPhrase('Отметь ' + known.name.toLocaleLowerCase('ru')); return true; }
    if (W.tags.test(spoken)) return tagList('какие у меня теги', W.tagsPrompt);
    if (W.start.test(spoken)) {
      const current = DayChatMarks.current();
      const scales = (current.scales || []).map(k => DB.metrics.find(m => m.k === k)).filter(Boolean);
      ask(W.whatPrompt, [
        ...scales.map(m => ({name:m.t, run:() => { if (!askScale(m, which(m), date)) bubble('Шкалы «' + m.t + '» нет в разделах.'); }})),
        {name:W.tagsButton, run:() => { if (!tagList('какие у меня теги', W.tagsPrompt)) bubble('Тегов в разделах нет.'); }},
        {name:W.diaryButton, run:() => DayChatText.handle('Хочу записать в дневник', ask, bubble, null, null, button, home)}
      ]);
      return true;
    }
    return false;
  }

  /* Время у занятия (Астамур, 05.12.2026): «не с 9, а с 10», «не до 17, а до 18», «поправь работу: с 10 до 17»,
     «начал в 10, а не в 9», «во сколько я начал работать». Меняется уже записанная строка дня; не ясно какая — вопрос. */
  function clockFix(answer) {
    const W = DayScaleWords.clockFix, clean = DaySpeech.clean;
    let said = String(answer).toLowerCase().replaceAll('ё', 'е').replace(/[!?;«»"]/gu, ' ').replace(/[.]+\s*$/u, '')
      .replace(/\s*,\s*/gu, ', ').replace(/\s+/gu, ' ').trim().replace(/,$/u, '');
    const re = r => new RegExp(r.source.replaceAll('T', W.time), 'u');
    const hm = t => { const [h, m = '0'] = t.split(/[:.]/u); return +h > 23 || +m > 59 ? null : String(+h).padStart(2, '0') + ':' + String(+m).padStart(2, '0'); };
    const date = todayISO(), names = DayScaleWords.quantity.durationNames;
    const counterIn = text => {
      const t = ' ' + clean(text) + ' ';
      return (DB.counters || []).find(c => {
        const alias = names.find(x => x.names.includes(clean(c.t)));
        return [c.t, ...(alias?.forms || [])].some(n => t.includes(' ' + clean(n) + ' '));
      }) || null;
    };
    const span = r => r.s && r.e ? r.s + '–' + r.e : durRu(r.m || 0);
    const all = () => DayChatMarks.spansOf(date);
    const apply = (item, start, end) => {
      const receipt = DayChatMarks.setSpan(date, item.counter, item.row.id, start, end);
      if (!receipt) { bubble('Эта запись уже изменилась. Ничего не изменено.'); return; }
      const box = bubble('Сохранено · ' + ruDate(date));
      const line = document.createElement('strong');
      line.textContent = item.counter.t + ': ' + (item.row.s && item.row.e ? span(item.row) + ' → ' + start + '–' + end
        : durRu(receipt.from) + ' → ' + durRu(receipt.to) + ' (' + start + '–' + end + ')') + ' · всего ' + durRu(receipt.total);
      box.append(line);
      button(box, 'Отменить', () => {
        try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + item.counter.t; }
        catch (e) { bubble(e.message); }
      });
    };
    const pick = (list, missing, then) => {
      if (!list.length) { bubble(missing + ' Ничего не изменено.'); return true; }
      if (list.length === 1) { then(list[0]); return true; }
      const owner = DayData.account.current()?.uid;
      ask('Какую запись поправить?', list.map(item => ({name:item.counter.t + ' ' + span(item.row), run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        then(item);
      }})));
      return true;
    };
    // Начало или конец: «не с 9, а с 10», «с 10, а не с 9», «начал в 10, а не в 9».
    const edge = (head, kind, was, now) => {
      const counter = counterIn(head);
      const end = kind === 'до' || kind === 'end';
      const list = all().filter(x => (!counter || x.counter === counter) && x.row.s && x.row.e && (end ? x.row.e : x.row.s) === was);
      const missing = 'Сегодня нет записи, которая ' + (end ? 'заканчивалась' : 'начиналась') + ' в ' + was + '.';
      return pick(list, missing, item => apply(item, end ? item.row.s : now, end ? now : item.row.e));
    };
    const ask_ = said.match(W.ask);
    if (ask_) {
      const counter = counterIn(ask_[2] || '');
      if (!counter) return false;
      const rows = all().filter(x => x.counter === counter);
      if (!rows.length) { bubble(ruDate(date) + ' · «' + counter.t + '»: сегодня нет записей.'); return true; }
      bubble(counter.t + ' сегодня: ' + rows.map(x => span(x.row)).join(', ') + (rows.some(x => x.row.s) ? '' : ', время не записано') + '. Ничего не записываю.');
      return true;
    }
    let m = said.match(re(W.set));
    if (m) {
      const counter = counterIn(m[1]), start = hm(m[2]), end = hm(m[3]);
      if (!counter || !start || !end) return false;
      const rows = all().filter(x => x.counter === counter);
      return pick(rows.slice(-1), '«' + counter.t + '»: сегодня нет записей.', item => apply(item, start, end));
    }
    m = said.match(re(W.span));
    if (m) {
      const head = said.slice(0, m.index), start = hm(m[1]), end = hm(m[2]), was = hm(m[4]);
      if (!start || !end || !was) return false;
      const counter = counterIn(head), isEnd = m[3] === 'до';
      const list = all().filter(x => (!counter || x.counter === counter) && x.row.s && x.row.e && (isEnd ? x.row.e : x.row.s) === was);
      return pick(list, 'Сегодня нет записи, которая ' + (isEnd ? 'заканчивалась' : 'начиналась') + ' в ' + was + '.', item => apply(item, start, end));
    }
    for (const [key, kind] of [['start', 'с'], ['end', 'end']]) {
      m = said.match(re(W[key]));
      if (m) { const now = hm(m[1]), was = hm(m[2]); if (!now || !was) return false; return edge(said, kind, was, now); }
    }
    m = said.match(re(W.swap));
    if (m && (m[1] === m[3] || (m[1] === 'в' || m[3] === 'в'))) {
      const was = hm(m[2]), now = hm(m[4]);
      if (!was || !now) return false;
      return edge(said.slice(0, m.index), m[1] === 'в' ? m[3] : m[1], was, now);
    }
    m = said.match(re(W.swapBack));
    if (m && m[1] === m[3]) {
      const now = hm(m[2]), was = hm(m[4]);
      if (!was || !now) return false;
      return edge(said.slice(0, m.index), m[1], was, now);
    }
    return false;
  }

  /* Новичок (Астамур, 10.12.2026): знакомство одной репликой, объяснение слова и список своего. Ничего не записывает. */
  /* «Где тут можно отметить лекарство?», «как отметить психиатра» (пилот Олега, 18.12.2026) — вопрос о своём теге:
     где он стоит и что в записях сегодня. Это не вопрос о лечении, поэтому идёт раньше отказа про лекарства. Ничего не записывает. */
  function whereMark(answer) {
    const W = DayScaleWords.newcomer;
    const m = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)).match(W.whereMark);
    if (!m) return false;
    const date = home?.date || todayISO();
    const state = DayChatMarks.available(date) ? null : tagState(m[1], date, false);
    if (!state) return false;
    const homes = [...new Set(state.named.map(r => '«' + r.section.t + '»'))];
    linksCtx = null;
    sayTagState(state, false, (homes.length > 1 ? W.whereTags : W.whereTag).replace('%s', state.tag).replace('%s', homes.join(', ')).replace('%s', state.tag) + '\n');
    return true;
  }
  function newcomer(answer) {
    const W = DayScaleWords.newcomer, clean = DaySpeech.clean;
    let spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const hello = spoken.match(W.hello);
    if (hello) spoken = spoken.slice(hello[0].length).trim();
    const bare = text => { let t = text, m; while ((m = t.match(W.lead))) t = t.slice(m[0].length).trim(); return t; };
    const core = bare(spoken);
    const list = kind => kind === 'scale' ? DB.metrics.filter(m => [DB.selfCare?.checkinSection, ...DB.sections].some(x => x?.scales?.includes(m.k))).map(m => m.t)
      : kind === 'section' ? DB.sections.map(x => x.t)
      : kind === 'tag' ? [...new Set(DB.sections.flatMap(x => x.tags || []))]
      : kind === 'tap' ? (DB.taps || []).map(x => x.t)
      : kind === 'time' ? (DB.counters || []).map(x => x.t)
      : (DB.selfCare?.books || []).map(x => x.name);
    const line = kind => { const names = list(kind); return names.length ? W.have[kind].replace('%s', names.join(', ')) : W.have.none[kind]; };
    const haveAll = () => bubble(['scale','section','tag','tap','time','book'].map(line).filter(Boolean).join('\n'));
    const askName = (prompt, command, lead = '') => {
      ask(lead + prompt, [{name:W.no, run:() => bubble(W.dropped)}]);
      pending.flow = true;
      pending.reply = text => {
        const said = clean(text);
        if (!said || said.split(' ').length > 4 || /\?/u.test(text) || DayScaleWords.settings.notName.includes(said.split(' ')[0])) return false;
        pending = null; submit(command + ' ' + text.trim().replace(/[.!]+$/u, ''), null, true); return true;
      };
    };
    const scale = lead => askName(W.askScale, 'создай шкалу', lead), tag = lead => askName(W.askTag, 'добавь тег', lead);
    const can = /^(?:а )?(?:ты )?(?:можно|можешь|могу|сможешь)/u.test(core) ? W.yes : '';
    if (W.ownScale.test(core)) { scale(can); return true; }
    if (W.ownTag.test(core)) { tag(can); return true; }
    if (W.haveAll.test(core)) { haveAll(); return true; }
    const setup = core.match(W.setup);
    if (setup) {
      const rest = setup[1] || '';
      const named = DB.metrics.filter(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => DaySpeech.has(rest, n)));
      if (!named.length) { bubble(W.setupSay + '\n' + ['scale','section','tag','tap','time','book'].map(line).filter(Boolean).join('\n')); return true; }
      const homes = m => DB.sections.filter(x => (x.scales || []).includes(m.k));
      const where = m => {
        const h = homes(m);
        if (h.length) return W.setupIn.replace('%s', m.t).replace('%s', h.map(x => '«' + x.t + '»').join(', '));
        return (DB.selfCare?.checkinSection?.scales || []).includes(m.k) ? W.setupNow.replace('%s', m.t) : W.setupNowhere.replace('%s', m.t);
      };
      // Раздел, где уже стоит больше всего названных шкал: остальные предлагаем добавить туда же.
      const best = DB.sections.map(x => ({x, n:named.filter(m => (x.scales || []).includes(m.k)).length})).sort((a, b) => b.n - a.n)[0];
      const missing = best?.n ? named.filter(m => !(best.x.scales || []).includes(m.k)) : [];
      const text = named.map(where).join('\n');
      if (!missing.length) { bubble(text); return true; }
      ask(text + '\n' + W.setupAsk.replace('%s', best.x.t), [
        ...missing.slice(0, 3).map(m => ({name:m.t, run:() => submit('добавь шкалу ' + m.t + ' в раздел ' + best.x.t, null, true)})),
        {name:W.no, run:() => bubble(W.setupNo)}
      ]);
      return true;
    }
    const have = core.match(W.haveAsk);
    if (have) { bubble(line(W.haveKinds[have[1]])); return true; }
    const termOf = said => W.terms.find(t => t.forms.includes(said))?.kind;
    const differ = core.match(W.differ);
    if (differ) {
      const parts = (differ[1] || differ[2] || differ[3]).split(/ (?:отличается от|отличаются от|от|и) /u).map(x => termOf(x.trim()));
      if (parts.length === 2 && parts.every(Boolean)) { bubble(W.explain.differ); return true; }
    }
    const explain = core.match(W.explainAsk), kind = explain && termOf(explain[1]);
    if (kind) {
      const E = W.explain, names = list(kind);
      let text;
      if (kind === 'scale') {
        const m = DB.metrics.find(x => x.t === names[0]);
        const marks = m ? DaySpeech.choices(m).map(o => o.label) : [];
        text = m && marks.length > 1 ? E.scale.replace('%s', m.t).replace('%s', 'от «' + marks[0] + '» до «' + marks.at(-1) + '»') : E.scaleNone;
      } else if (kind === 'section') text = E.section.replace('%s', names.map(n => '«' + n + '»').join(', '));
      else if (kind === 'book') text = E.book.replace('%s', names.map(n => '«' + n + '»').join(', '));
      else if (kind === 'now') text = E.now;
      else text = names.length ? E[kind].replace('%s', names[0]) : E[kind + 'None'];
      bubble(text); return true;
    }
    const parts = [core, ...core.split(W.split).map(bare)];
    if (!parts.some(part => W.what.some(re => re.test(part)))) return false;
    const B = W.buttons;
    ask(W.say, [
      {name:B.now, run:() => startOptions()[0].run()},
      {name:B.scale, run:() => scale('')},
      {name:B.tag, run:() => tag('')},
      {name:B.counter, run:() => submit('создай счётчик', null, true)},
      {name:B.have, run:haveAll}
    ]);
    return true;
  }

  /* Цель словами (Астамур, 10.12.2026): «хочу отмечать сухость кожи», «хочу считать стаканы воды» — просьба завести.
     Что у человека уже есть — работаем с ним; нового без кнопки не создаём. */
  function wish(answer) {
    const W = DayScaleWords.wish, B = DayScaleWords.newcomer.buttons, N = DayScaleWords.newScale, clean = DaySpeech.clean;
    const spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    if (/\?\s*$/u.test(answer)) return false;
    const cap = t => t[0].toLocaleUpperCase('ru') + t.slice(1);
    const drop = () => bubble(W.dropped);
    // «сухость кожи», «тревогу», «боль в спине» — название в именительном, как в «создай шкалу …».
    const nameOf = text => {
      const words = text.split(' ');
      const adjective = words.map(x => N.accusative.find(([from]) => x.endsWith(from)));
      return cap(words.map((x, i) => {
        const a = adjective[i];
        if (a) return x.slice(0, -a[0].length) + a[1];
        const n = (i > 0 && adjective[i - 1]) || words.length === 1 ? N.nounAccusative.find(([from]) => x.endsWith(from) && x.length > 3) : null;
        return n ? x.slice(0, -n[0].length) + n[1] : x;
      }).join(' '));
    };
    const same = (name, text) => {
      const a = clean(name).split(' '), b = text.split(' ');
      return a.length > 0 && a.every(x => b.some(y => DaySpeech.sameWord(x, y, DayScaleWords.own)));
    };
    const tagNames = () => [...new Set(DB.sections.flatMap(x => x.tags || []))];
    const existing = text => {
      const scale = DB.metrics.find(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => same(n, text)));
      if (scale) return {kind:'scale', name:scale.t};
      const tap = (DB.taps || []).find(c => same(c.t, text));
      if (tap) return {kind:'tap', name:tap.t};
      const time = (DB.counters || []).find(c => same(c.t, text));
      if (time) return {kind:'time', name:time.t};
      const tag = tagNames().find(t => same(t, text));
      return tag ? {kind:'tag', name:tag} : null;
    };
    const have = old => {
      if (old.kind === 'scale') return false;
      if (old.kind === 'tap') ask(W.haveTap.replace('%s', old.name), [{name:W.tap, run:() => submit(old.name, null, true)}, {name:W.no, run:() => bubble('Хорошо.')}]);
      else if (old.kind === 'tag') ask(W.haveTag.replace('%s', old.name), [{name:W.mark, run:() => submit(old.name, null, true)}, {name:W.no, run:() => bubble('Хорошо.')}]);
      else bubble(W.haveTime.replace('%s', old.name).replace('%s', old.name.toLocaleLowerCase('ru')));
      return true;
    };
    const sectionOf = word => word ? DB.sections.find(x => clean(x.t) === word) || null : null;
    const scale = (text, section) => submit('создай шкалу ' + text + (section ? ' в ' + clean(section.t) : ''), null, true);
    const counter = (kind, text) => counterAdd((kind === 'time' ? 'создай тег с временем ' : 'создай счётчик ') + text, {confirm:true});
    const rename = again => {
      ask(W.askName, [{name:W.no, run:drop}]);
      pending.flow = true;
      pending.reply = text => {
        const said = clean(text);
        if (!said || said.split(' ').length > 4 || /\?/u.test(text) || DayScaleWords.settings.notName.includes(said.split(' ')[0])) return false;
        pending = null; again(said); return true;
      };
    };
    const tag = (text, section) => {
      const name = nameOf(text);
      ask(W.askTag.replace('%s', name), [
        {name:W.create.replace('%s', name), run:() => createFlow({name, date:todayISO(), section, only:'tag', noMark:true, original:answer})},
        {name:W.other, run:() => rename(said => tag(said, section))},
        {name:W.no, run:drop}
      ]);
    };
    const offer = (text, section) => {
      const name = nameOf(text);
      const options = [
        {name:W.kinds.scale, run:() => scale(text, section)},
        {name:W.kinds.tag, run:() => createFlow({name, date:todayISO(), section, only:'tag', noMark:true, original:answer})},
        {name:W.kinds.tap, run:() => counter('tap', text)},
        {name:W.no, run:drop}
      ];
      ask(W.offer.replace('%s', name), options);
      pending.reply = said => {
        const word = clean(said);
        const pick = W.sayScale.includes(word) ? options[0] : W.sayTag.includes(word) ? options[1] : W.sayTap.includes(word) ? options[2] : null;
        if (!pick) return false;
        pending = null; pick.run(); return true;
      };
    };
    const what = () => {
      ask(W.askWhat, [
        {name:B.scale, run:() => submit('создай шкалу', null, true)},
        {name:B.tag, run:() => submit('добавь тег', null, true)},
        {name:B.counter, run:() => submit('создай счётчик', null, true)}
      ]);
      pending.flow = true;
      pending.reply = text => {
        const said = clean(text);
        if (!said || said.split(' ').length > 3 || /\?/u.test(text) || DayScaleWords.settings.notName.includes(said.split(' ')[0])) return false;
        pending = null;
        const old = existing(said);
        if (old) { if (!have(old)) submit(old.name, null, true); } else offer(said, null);
        return true;
      };
    };
    const made = spoken.match(W.make);
    if (made) {
      const kind = W.makeKinds[made[1]], text = made[2], old = existing(text);
      if (old && old.kind !== 'scale') return have(old);
      if (kind === 'scale') scale(text, null);
      else if (kind === 'tag') tag(text, null);
      else counter(kind, text);
      return true;
    }
    const m = spoken.match(W.re);
    if (!m) return false;
    let text = m[2], section = null;
    if (W.skip.test(text)) return false;
    const period = text.match(W.period);
    if (period) { section = sectionOf(W.periodSection[period[0].trim()]); text = text.slice(0, period.index).trim(); }
    if (!text) return false;
    const timed = text.match(W.time), when = text.match(W.when);
    const core = timed ? timed[1] : when ? when[1] : text;
    if (W.follow.includes(m[1]) || W.vague.test(core) || core.split(' ').length > 3 || /\d/u.test(core)) {
      // «следить за кожей»: названия в нужной форме нет. Своё человека во фразе — работаем с ним.
      const old = existing(core);
      if (old) return have(old);
      what(); return true;
    }
    const old = existing(core);
    if (old) return have(old);
    if (timed) counter('time', core);
    else if (when) tag(core, section);
    else if (W.count.includes(m[1])) counter('tap', core);
    else offer(core, section);
    return true;
  }

  /* Не по теме (Астамур, 05.12.2026): короткий ответ без записи. «Не ко мне», «о боте» и «пока не умею» — разные. */
  function offTopic(answer) {
    const W = DayScaleWords.offTopic;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const rule = W.rules.find(r => r.re.test(spoken));
    if (!rule) return false;
    const box = bubble(W.say[rule.kind]);
    if (rule.kind === 'about') button(box, 'Примеры фраз', () => go('day-chat-rules'));
    return true;
  }

  /* «Не умывался», «не пил кофе» (08.12.2026): тег или счётчик назван с «не» — ничего не пишем и говорим это. Галочку смотрим за названный день. */
  function notDone(answer, date = spokenDate(DaySpeech.dateHints(answer, DayScaleWords)[0]), solo = false) {
    const all = undone(answer, date);
    if (!all) return false;
    if (solo && liveOn() && all.length === 1 && all[0].tap && tapNotDone(all[0].tap, answer, date)) return true;
    // Галочка уже стоит — говорим, что в записях, а не «не отмечаю».
    for (const x of all.filter(x => x.on.length)) sayTagState({tag:x.name, place:null, named:[], on:x.on, sections:DayChatMarks.sections(date), date});
    const none = all.filter(x => !x.on.length).map(x => x.name);
    if (!none.length) return true;
    const name = none.length > 1 ? none.slice(0, -1).join('», «') + '» и «' + none.at(-1) : none[0];
    bubble(DayScaleWords.text.notDoneSay.replace('%s', name));
    return true;
  }
  /* «Не пил кофе», а чашки за этот день записаны: бот говорил «не отмечаю», и чашка оставалась. Теперь спрашивает, убрать ли;
     сам ничего не убирает (01.01.2027). «Больше не пил кофе», «после обеда не пил» — не о записанных. */
  function tapNotDone(counter, answer, date) {
    const count = () => (DB.days[date]?.taps?.[counter.k] || []).length, n = count(), owner = DayData.account.current()?.uid;
    if (!n || counter.mealCounterId || DayChatMarks.available(date) || /(?:^| )(?:больше|потом|затем|после|с (?:утра|обеда|вечера)|утром|днем|вечером|ночью)(?: |$)/u.test(DaySpeech.clean(answer))) return false;
    const drop = k => () => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      if (count() !== n) { bubble('Записи уже изменились. Ничего не убираю.'); return; }
      const receipt = DayChatMarks.removeTap(date, counter, k), box = bubble('Сохранено · ' + ruDate(date)), line = document.createElement('strong');
      line.textContent = counter.t + ' −' + receipt.removed + ' · стало ' + receipt.total;
      box.append(line); lastCounter = null;
      button(box, 'Отменить', () => { try { receipt.undo(); box.textContent = 'Отменено · ' + ruDate(date) + ' · ' + counter.t; } catch (e) { bubble(e.message); } });
    };
    ask('«' + counter.t + '» ' + (date === todayISO() ? 'сегодня' : ruDate(date)) + ' — ' + n + '. Убрать?', [
      ...(n > 1 ? [{name:'Убрать 1', also:['последний', 'один', 'убери один', 'убери последний'], run:drop(1)}, {name:'Убрать все', also:['все', 'да', 'убери', 'убери все'], run:drop(n)}] : [{name:'Убрать', also:['да', 'убери'], run:drop(1)}]),
      {name:'Оставить', also:['нет', 'не надо', 'оставь'], run:() => bubble('Хорошо, запись осталась.')}]);
    return true;
  }
  // Фразы по очереди. Первая спросила («В каком разделе?») — следующая ждёт ответа, а не затирает вопрос.
  let rowLeft = false;   // ждёт следующая фраза: «Что ещё отметим?» пока не говорим
  function inTurn(list, whole) {
    const [first, ...more] = list, before = pending;
    saidWhole = whole; rowLeft = more.length > 0; try { submit(first, null, false, SHOWN); } finally { saidWhole = null; rowLeft = false; }
    if (!more.length) return;
    if (pending && pending !== before && pending.after && !pending.idle && !pending.links) for (const o of pending) { const run = o.run; o.run = () => { const out = run(); inTurn(more, whole); return out; }; }
    else inTurn(more, whole);
  }
  /* «Сделал зарядку, не умывался», «не умывался, принял душ»: об отказе говорим, а сделанное идёт своим путём. Раньше терялось молча (Пр158, 02.01.2027).
     «Не умывался, потому что болел», «…, торопился» — причина, а не второе дело. */
  function notAndDid(answer) {
    if (!liveOn() || answer.includes('?')) return false;
    const w = DayScaleWords, parts = answer.split(w.join).map(p => p.trim().replace(/[.!…]+$/u, '')).filter(Boolean), own = parts.map(p => DaySpeech.dateHints(p, w)[0]);
    // День относится к своей части и к тем, что после неё: «умылся, а вчера не умывался» — умылся сегодня.
    const dayOf = p => { for (let i = parts.indexOf(p); i >= 0; i--) if (own[i]) return own[i]; };
    const not = parts.filter(p => isNot(p) && undone(p, spokenDate(dayOf(p)))), did = parts.filter(p => !not.includes(p));
    if (!not.length || !did.length || parts.length > 4 || !did.every(p => { const t = DaySpeech.clean(p); return !isNot(p) && besideDid(t) && !/(?:^| )(?:потому|так как|ведь|из за|\S*бол(?:ел|ела|ит)|лежал\S*|забыл\S*|ленил\S*|опазд\S*|опоздал\S*|тороп\S*|спешил\S*|хотел\S*|решил\S*|мог|могла|успел\S*|простыл\S*)(?= |$)/u.test(t); })) return false;
    for (const p of not) notDone(p, spokenDate(dayOf(p)));
    submit(did.map(p => { const day = dayOf(p); return day && !own[parts.indexOf(p)] ? w.dates[day][0] + ' ' + p : p; }).join(', '), null, false, SHOWN);
    return true;
  }
  // Что названо с «не»: [{name, on}] или null, если это не своя отметка. Ничего не говорит.
  function undone(answer, date) {
    // «Таблетку не выпил, не отметил»: хвост про галочку ничего не добавляет.
    const T = DayScaleWords.text, spoken = DaySpeech.clean(DaySpeech.repairDictation(answer.replace(DayScaleWords.mixed.notMarked, ''), DayScaleWords)).replace(/[.!]+$/u, '').trim().replace(/ (?:сегодня|пока|еще)$/u, '');
    if (/ а /u.test(' ' + spoken + ' ') || answer.includes('?')) return null;
    const sections = DayChatMarks.sections(date);
    const find = spoken => {
      const m = T.notDone.exec(spoken), tail = !m && T.notDoneTail.exec(spoken);
      if (!m && !tail) return null;
      const said = m ? m[1] : tail[2] + ' ' + tail[1];
      const found = DayTagSpeech.parse(said, sections, DayChatMarks.current());
      const names = [...new Set((found?.groups || []).flatMap(g => g.choices || []).map(r => r.tag))];
      let name = names.length === 1 ? names[0] : null;
      // «Не выпил таблетку»: названия нет — тег, выбранный раньше на ту же фразу, или единственный тег-препарат.
      if (!name && !names.length && found?.nameNeeded) {
        name = DayChatMarks.doseName(found.dose?.key) || doseTag(found.location ? [found.location] : sections)?.[0].tag || null;
      }
      if (name) return {name, on:DayChatMarks.tagsOf(date).filter(r => r.tag === name)};
      if (names.length) return null;
      const taps = DayChatMarks.counters().filter(c => nameScore(m ? m[1] : tail[1], c.t) > 0);
      // «Не работал»: тег с временем.
      const item = taps.length === 1 ? taps[0] : !taps.length && liveOn() ? DayQuantity.durationQuestion('сколько ' + said, DB.counters || []) : null;
      return item ? {name:item.t, on:[], tap:taps[0] || null} : null;
    };
    // «Не работал и не гулял» — об обоих сразу.
    const parts = liveOn() && /^(?:(?:еще|пока|так и) )*не /u.test(spoken) ? spoken.split(/ (?:и )?(?:(?:еще|пока|так и) )*(?=не )/u).filter(x => /^(?:.* )?не /u.test(x)) : [], all = parts.length > 1 && parts.length < 5 ? parts.map(find) : [find(spoken)];
    return all.some(x => !x) ? null : all;
  }
  /* «Не выпил таблетку, потому что погулял»: рассказ о пропуске с причиной, а не вопрос к врачу — то же, что «не выпил таблетку, забыл».
     Самочувствие и страх в причине («потому что тошнит») остаются «к врачу» (01.01.2027). */
  const SKIP_WHY = /^((?:(?:я|сегодня|вчера|опять|снова|утром|днем|вечером) )*)(?:не (?:выпил|принял|пил|принимал)[аи]?|пропустил[аи]?|забыл[аи]? (?:выпить|принять)) (.+?) (?:потому что|так как|ведь) (.+)$/u;
  const BODY_WHY = /(?:^| )(?:тошн|рвот|вырвал|бол[ьие]|забол|плох|хуж|кружи|аллерг|врач|доктор|побоч|беремен|давлен|сердц|температур|бою|страш|опас|вредн|сып|зуд|понос|живот|желуд|печен|алкогол|пьян|выпивал|пил|бросил|бросаю|решил|надоел|не хочу|не помога|смысл)/u;
  function skipWhy(answer) {
    if (!liveOn() || answer.includes('?')) return false;
    const m = SKIP_WHY.exec(DaySpeech.clean(answer));
    if (!m || BODY_WHY.test(m[3]) || globalThis.HappyKnowledge?.health?.(m[3]) || !DayTagSpeech.doseKey(m[2])) return false;
    return skipTag((/вчера/u.test(m[1]) ? 'вчера ' : '') + 'пропустил ' + m[2], undefined, saidWhole || answer);
  }
  /* «Лекарство сегодня точно пропустил» (Астамур, 19.12.2026). Свой тег пропуска («Пропустил лекарство», «Пропуск лекарства») —
     отмечаем его. Нет такого тега — слова человека в заметку дня, а тег не отмечается: в «Связях» день виден без галочки.
     Галочка уже стоит — говорим это и ничего не пишем. said — слова для заметки (часть фразы из двух частей). */
  function skipTag(answer, clock = new Date(), said = null) {
    const S = DayScaleWords.skip, clean = DaySpeech.clean;
    if (answer.includes('?')) return false;
    // «Не выпил таблетку, она кончилась»: названа причина — это тот же пропуск, слова идут в заметку (28.12.2026). Своё дело после запятой — не причина.
    const back = liveOn() && DayLive.takeBack(answer.replace(DayScaleWords.mixed.notMarked, ''));
    if (back && back.why && TOOK.test(back.verb) && DayTagSpeech.doseKey(back.thing) && !readable(back.why)) {
      const day = DaySpeech.dateHints(answer, DayScaleWords)[0];
      return skipTag((day === 'yesterday' ? 'вчера ' : '') + 'пропустил ' + back.thing, clock, said || saidWhole || answer);
    }
    const spoken = clean(DaySpeech.repairDictation(answer.replace(DayScaleWords.mixed.notMarked, ''), DayScaleWords)).replace(/[.!]+$/u, '').trim();
    if (!S.verb.test(spoken) || / а /u.test(' ' + spoken + ' ') || /(?:^| )не пропустил/u.test(spoken)) return false;
    if (DayScaleWords.tagAsk.doubt.test(spoken) || DayScaleWords.text.tomorrow.some(w => DaySpeech.has(spoken, w))) return false;
    const hints = DaySpeech.dateHints(spoken, DayScaleWords);
    if (hints.length > 1) return false;
    const date = hints.length ? spokenDate(hints[0], clock) : (home?.date || todayISO());
    const sections = DayChatMarks.sections(date), all = date === todayISO() ? [...sections, DayChatMarks.current()] : sections;
    const route = DaySpeech.target(spoken, sections, DayScaleWords);
    if (route.targets.length > 1 || (route.targets.length && !route.targets[0])) return false;
    const rest = DaySpeech.without(route.text, [...S.fillers, ...DayScaleWords.tagAsk.fillers, ...S.verbs, ...Object.values(DayScaleWords.dates).flat()]);
    if (!rest) return false;
    const rows = all.flatMap(section => (section.tags || []).map(tag => ({section, tag})));
    const plain = rows.filter(r => !S.tag.test(clean(r.tag))), skips = rows.filter(r => S.tag.test(clean(r.tag)));
    let named = DayTagSpeech.named(rest, plain);
    const chosen = !named.length && DayChatMarks.doseName(DayTagSpeech.doseKey(rest)?.key);
    if (chosen) named = plain.filter(r => r.tag === chosen);
    const base = named.length && named.every(r => r.tag === named[0].tag) ? named[0].tag : null;
    if (!base && !DayTagSpeech.doseKey(rest)) return false;
    // Тег пропуска: «Пропустил лекарство» на «лекарство пропустил», и на «таблетку пропустил», если «таблетка» — «Лекарство».
    const object = r => DaySpeech.without(clean(r.tag), S.tagWords);
    const own = skips.filter(r => {
      const o = object(r);
      return o && (DayTagSpeech.named(rest, [{tag:o}]).length || (base && DayTagSpeech.named(o, [{tag:base}]).length));
    });
    if (own.length && own.every(r => r.tag === own[0].tag)) {
      lastCounter = null;
      const place = route.targets[0] && own.some(r => r.section.k === route.targets[0].k) ? route.targets[0] : null;
      chooseTags(date, {groups:[{choices:place ? own.filter(r => r.section.k === place.k) : own, location:place}]}, sections);
      return true;
    }
    if (base) {
      const on = DayChatMarks.tagsOf(date).filter(r => r.tag === base);
      if (on.length) { sayTagState({tag:base, place:null, named:[], on, sections, date}); return true; }
    }
    const blocked = DayChatMarks.available(date);
    if (blocked) { bubble(blocked + ' Фраза осталась в чате.'); return true; }
    let text = String(said || saidOwn || answer).trim();
    text = text.charAt(0).toLocaleUpperCase('ru') + text.slice(1);
    lastCounter = null;
    DayChatText.note(date, text, {ask, bubble, button});
    if (base) bubble(DayScaleWords.text.notDoneSay.replace('%s', base));
    return true;
  }
  /* Вопросы о «Связях» (Астамур, 15.12.2026). Бот только узнаёт вопрос (links.js); ответ собирает общий слой
     links-answers.js — тот же, что рисует экран «Связи», поэтому экран и бот говорят одно и то же. Вопрос ничего не записывает.
     linksCtx — о чём шёл разговор: по нему отвечают уточнения («почему», «а за месяц»). Фраза не о «Связях» его сбрасывает. */
  let linksCtx = null, linksNow = null;
  function linksSay(q) {
    const r = linksNow && linksNow.answers.answer(q, linksCtx);
    if (!r) return false;
    linksCtx = r.ctx;
    // Кнопки ответа — продолжение разговора; «Открыть «Связи»» остаётся под ответом и открывает экран на том же месте.
    const options = r.buttons.filter(b => !b.q.open).map(b => ({name:b.name, run:() => { linksSay(b.q); }}));
    // Метка для ответа словами: «про энергию» — кнопка «Энергия» (submit). Вариантов бывает больше, чем кнопок:
    // остальные (more) на экране не показаны, но назвать их словами можно.
    options.links = true;
    options.more = (r.more || []).map(b => ({name:b.name, run:() => { linksSay(b.q); }}));
    // Ответ кончается предложением: на «да» бот нажимает его кнопку (submit). Обычно она одна («Могу показать…»); после отказа
    // в оценке и совете это «Скачать данные» (yes:'export'): слова о выгрузке стоят в ответе последними.
    options.offer = !!r.offer;
    options.yes = !r.offer ? null : r.yes === 'export' ? linksExport : options.length === 1 ? options[0].run : null;
    // Под ответом есть кнопка выгрузки: на «выгрузи», «скачай» бот открывает то же окно (submit).
    options.exportRun = r.buttons.some(b => b.q.open === 'export') ? linksExport : null;
    // Ответ кончается вопросом человеку («О какой шкале рассказать?»): на «нет», «не надо» бот отвечает «Хорошо.» (submit).
    options.asks = !!r.asks;
    const box = options.length || options.offer ? ask(r.lines.join('\n'), options) : bubble(r.lines.join('\n'));
    // Кнопки-переходы стоят под ответом после кнопок разговора: «Открыть «Связи»» и «Скачать данные».
    for (const b of r.buttons.filter(x => x.q.open))
      button(box, b.name, b.q.open === 'export' ? () => { linksExport(); } : () => { if (typeof openLinks === 'function') openLinks(b.q); else if (typeof go === 'function') go('links'); });
    globalThis.DayObsPair?.(r.ctx, (t, f) => button(box, t, f));
    return true;
  }
  /* «Скачать данные» под отказом в оценке и совете (Астамур, 16.12.2026): бот предлагает выгрузить записи, чтобы показать их
     специалисту. Кнопка, «да» после такого предложения и слова «выгрузи», «скачай» открывают окно выгрузки из профиля:
     таблица за всё время, что включить, человек выбирает сам. Бот ничего не выгружает и не записывает. */
  function linksExport() {
    const T = DayScaleWords.links;
    if (typeof dayExportAll !== 'function') { bubble(T.exportWhere); return; }
    dayExportAll();
    bubble(T.exportSay);
  }
  function linksRead(answer) {
    if (typeof dayLinks !== 'function' || typeof DayLinksSpeech === 'undefined') return null;
    // Слои собираются из нынешних записей на каждую фразу о «Связях»; кнопки под ответом отвечают по ним же.
    let fresh = null;
    const layer = () => fresh || (fresh = dayLinks());
    // «Почему нет сил»: шкалу, названную словами её отметок, узнаёт тот же разбор, что записывает («нет сил» — «Энергия»).
    const stated = text => {
      const got = DaySpeech.parse(text, [], {k:'', t:'', scales:DB.metrics.map(m => m.k)}, DB.metrics, DayScaleWords).intents || [];
      const keys = new Set(got.flatMap(i => (i.options || []).map(o => o.metric.k)));
      return got.length === 1 && keys.size === 1 ? [...keys][0] : null;
    };
    const q = DayLinksSpeech.read(answer, {words:DayScaleWords, ctx:linksCtx, today:todayISO(), sections:DB.sections,
      scales:() => layer().data.metrics, marks:() => layer().data.marks(), stated});
    return q ? {q, layer:layer()} : null;
  }
  function linksAsk(answer) {
    const read = linksRead(answer);
    if (!read) { if (typeof dayLinks === 'function' && typeof DayLinksSpeech !== 'undefined') linksCtx = null; return false; }
    const q = read.q;
    // Сначала беда: человеку плохо — «Связи» не разбираем, отвечают правила помощи.
    if (inTrouble(answer)) { linksCtx = null; sayHelp(answer); return true; }
    if (DayScaleWords.links.unwell.test(DaySpeech.clean(answer))) { linksCtx = null; askUnwell(answer); return true; }
    linksNow = read.layer;
    if (q.should && q.fid) q.fact = oftenFact(answer, q.fid);
    if (linksSay(q)) return true;
    linksCtx = null;
    return false;
  }
  /* «Как часто надо тренироваться» (Астамур, «Да» 22.12.2026): справка общей базы знаний перед записями. Ищем по словам
     вопроса, потом по названию отметки. Нет её — вопрос уходит в список
     «чего не знаем», а слова об этом ставит links-answers.js. */
  function oftenFact(original, fid) {
    const L = DayScaleWords.links, A = DayScaleWords.advise, spoken = DaySpeech.clean(original).replace(/[?.!]+$/u, '');
    const mark = linksNow.data.marks().find(f => f.id === fid), name = mark ? DaySpeech.clean(mark.name) : '';
    if (!ownRu || L.med.test(spoken) || L.med.test(name)) return null;
    // Боль, беременность, болезнь: справки нет.
    if ([L.oftenNot, A.alarm, A.symptom].some(re => re.test(spoken))) return A.noInfoShort;
    const row = [spoken, name].map(t => L.oftenFacts.find(r => r[0].test(t))).find(Boolean);
    const k = row && !L.adviseApp.test(spoken) && globalThis.HappyKnowledge?.answer(row[1], {app:'day'});
    if (!k) { globalThis.HappyKnowledge?.miss(original, 'day'); return null; }
    const text = factText({topic:'kb:', title:k.text.split('\n')[0], lines:[]});
    const said = row[2] ? text.split(/(?<=\.) (?=\p{Lu})/u).slice(0, row[2]).join(' ') : text;
    // Первые предложения справки держатся на её главном источнике, остальные — о том, что мы не сказали.
    const from = row[2] ? k.sources.slice(0, 1) : k.sources;
    return said + (from.length ? '\n' + (from.length > 1 ? DayScaleWords.relate.sources : 'Источник') + ': ' + from.map(x => x.t).join('; ') : '');
  }
  /* Явный вопрос о «Связях» про то, чего у человека нет («как погода влияет на давление», «как часто у меня давление»).
     Зовут там, где остальные правила своего ответа не нашли: вместо «Записать это в дневник?» бот говорит прямо,
     что такого нет, и даёт шкалы или отметки человека. Беду и «мне плохо» решают правила помощи, не «Связи». */
  function linksNone(answer) {
    if (typeof dayLinks !== 'function' || typeof DayLinksSpeech === 'undefined') return false;
    if (DayScaleWords.inDistress(answer) || DayScaleWords.links.unwell.test(DaySpeech.clean(answer))) return false;
    let fresh = null;
    const layer = () => fresh || (fresh = dayLinks());
    const q = DayLinksSpeech.none(answer, {words:DayScaleWords, today:todayISO(), sections:DB.sections,
      scales:() => layer().data.metrics, marks:() => layer().data.marks()});
    if (!q) return false;
    linksNow = layer();
    return linksSay(q);
  }

  /* Функции Day вне бота (Астамур, 08.12.2026): цели, кольцо, время раздела, внешний вид — честный ответ и кнопка. */
  function appInfo(answer) {
    const W = DayScaleWords.appInfo;
    const spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    if (W.diary.test(spoken)) return false;
    const tag = W.newTag.exec(spoken);
    if (tag) return newScale('отметь ' + tag[1]);
    const rule = W.rules.find(r => r.re.test(spoken));
    if (!rule) return false;
    const box = bubble(W.say[rule.kind]);
    const [label, screen] = W.open[rule.kind];
    button(box, label, () => { if (globalThis.DayGuide && DayGuide.show(rule.kind)) return; if (typeof go === 'function') go(screen); });   // открывает под чатом и обводит место
    return true;
  }

  /* Еду ведёт Meal, тренировки — Sport (Астамур, 04.12.2026): бот не пишет их в Day, а говорит, куда идти,
     и даёт кнопку «Открыть». Своё человека во фразе (тег, счётчик, шкала, подпись) главнее — фраза идёт дальше. */
  function openApp(box, app) {
    const A = DayScaleWords.mealSport.apps[app];
    return button(box, 'Открыть ' + A.name, () => { if (typeof window.open === 'function') window.open(A.href, '_blank', 'noopener'); });
  }
  function toApp(app, text) { const box = bubble(text); openApp(box, app); return box; }
  function neighborRule(answer) {
    const W = DayScaleWords.mealSport, clean = DaySpeech.clean;
    const spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const rule = W.rules.find(r => r.re.test(spoken));
    if (!rule) return null;
    const has = name => name && (' ' + spoken + ' ').includes(' ' + clean(name) + ' ');
    const own = [...(DB.tags || []), ...(DB.taps || []).map(c => c.t), ...(DB.counters || []).map(c => c.t),
      ...(DB.metrics || []).flatMap(m => [m.t, ...(m.w || [])]),
      ...(DB.tags || []).flatMap(t => DayScaleWords.tags.forms[clean(t)] || [])];
    if (!rule.ask && own.some(has)) return null;   // вопрос «сколько» о еде и тренировках — всегда Meal или Sport
    // Свой счётчик или тег в другой форме слова тоже главнее: «съел леденец» при счётчике «Леденцы» (08.12.2026).
    if (!rule.ask) { const found = ownFind(answer); if (found && !found.confirm) return null; }
    return rule;
  }
  // lead — о какой части фразы речь: «Пробежал 5 километров»: тренировки ведёт Sport (live.js, две записи в одной фразе).
  function mealSport(answer, lead = '') {
    const rule = neighborRule(answer);
    if (!rule) return false;
    if (!rule.note) { toApp(rule.app, lead ? lead + rule.say[0].toLocaleLowerCase('ru') + rule.say.slice(1) : rule.say); if (!lead) storyAsk(answer); return true; }
    const owner = DayData.account.current()?.uid, date = todayISO();
    const box = ask(rule.say, [{name:'В заметку дня', run:() => {
      if (owner !== DayData.account.current()?.uid) throw Error('Аккаунт изменился. Повтори фразу.');
      DayChatText.handle('Запиши в заметку дня ' + date + ': ' + answer, ask, bubble, null, null, button);
      lastSaved = {kind:'text'};
    }}]);
    openApp(box, rule.app);   // в ту же строку пилюль под облачком: последним в переписке теперь стоит сама строка (21.12.2026)
    return true;
  }

  function counterAdd(answer, opts) {
    const W = DayScaleWords.counterAdd, S = DayScaleWords.settings, clean = DaySpeech.clean;
    const spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    const owner = DayData.account.current()?.uid, date = todayISO();
    const same = run => () => { if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.'); run(); };
    const cap = t => t[0].toLocaleUpperCase('ru') + t.slice(1);
    const word = (a, b) => {
      if (a === b) return true;
      if (Math.min(a.length, b.length) < 4) return false;
      let n = 0; while (n < a.length && a[n] === b[n]) n++;
      return n >= Math.max(a.length, b.length) - 2;
    };
    const listOf = kind => kind === 'time' ? DB.counters || [] : DB.taps;
    const existing = (kind, text) => {
      const said = clean(text).split(' ');
      return listOf(kind).find(c => clean(c.t) === clean(text) || clean(c.t).split(' ').some(w => w.length >= 4 && said.some(x => word(x, w)))) || null;
    };
    const kindName = kind => kind === 'time' ? 'Тег с временем' : 'Счётчик';
    const already = (kind, c) => {
      const say = W.already[clean(c.t)];
      bubble(kindName(kind) + ' «' + c.t + '» уже есть.' + (say ? ' Говори, например: «' + say + '».' : ''));
    };
    const create = (kind, name) => {
      const made = DayChatMarks.createCounter(kind, name), say = W.say[clean(name)];
      const box = bubble((kind === 'time' ? 'Создал «' : 'Создал счётчик «') + name + '» на главной.' + (say ? ' Говори, например: «' + say + '».' : ''));
      button(box, 'Отменить', () => {
        try { made.undo(); box.textContent = 'Отменено · «' + name + '» больше нет на главной'; }
        catch (e) { bubble(e.message); }
      });
    };
    const start = (kind, name) => { const old = existing(kind, name); if (old) already(kind, old); else create(kind, name); };
    const askName = kind => {
      ask('Как назвать ' + (kind === 'time' ? 'тег с временем' : 'счётчик') + '? Напиши или продиктуй.', [{name:'Не надо', run:() => bubble('Хорошо, ничего не создаю.')}]);
      pending.flow = true;
      pending.reply = text => {
        const said = clean(text);
        if (S.keep.includes(said)) { pending = null; bubble('Хорошо, ничего не создаю.'); return true; }
        if (!said || said.split(' ').length > 4 || /\?/u.test(text) || S.notName.includes(said.split(' ')[0])) return false;
        pending = null; same(() => start(kind, W.names[said] || cap(text.trim().replace(/[.!]+$/u, ''))))(); return true;
      };
    };

    for (const [kind, re] of [['tap', W.tap], ['time', W.time]]) {
      const m = re.exec(spoken);
      if (!m) continue;
      if (!m[1]) { askName(kind); return true; }
      const old = existing(kind, m[1]) || (W.names[m[1]] && existing(kind, W.names[m[1]]));
      if (old) { already(kind, old); return true; }
      // Из «хочу считать сигареты» — сначала вопрос: без кнопки не создаём (10.12.2026).
      // now — человек уже нажал «Завести «Кофе»» под справкой: второй раз не спрашиваем (22.12.2026).
      if ((W.names[m[1]] || opts?.now) && !opts?.confirm) { same(() => create(kind, W.names[m[1]] || cap(m[1])))(); return true; }
      // Название сказано, но его нет в словаре («заведи счётчик чай») — предложить его, а не спрашивать заново (09.12.2026).
      const offered = W.names[m[1]] || cap(m[1]);
      if (m[1].split(' ').length <= 3 && !/\d/u.test(m[1])) {
        ask('Создать ' + (kind === 'time' ? 'тег с временем' : 'счётчик') + ' «' + offered + '»?', [
          {name:'Создать «' + offered + '»', run:same(() => start(kind, offered))},
          {name:'Другое название', run:() => askName(kind)},
          {name:'Не надо', run:() => bubble('Хорошо, ничего не создаю.')}
        ]);
        return true;
      }
      askName(kind);
      return true;
    }
    let m = W.timer.exec(spoken);
    if (m) {
      const name = W.names[m[1]] || null, old = existing('time', m[1]) || (name && existing('time', name));
      const say = W.say[clean(old?.t || name || '')] || 'читал полчаса';
      if (old || !name) { bubble('Секундомера у меня нет. Время записывай словами, например: «' + say + '».'); return true; }
      ask('Секундомера у меня нет. Создать «' + name + '», чтобы записывать время словами: «' + say + '»?', [
        {name:'Создать «' + name + '»', run:same(() => create('time', name))},
        {name:'Не надо', run:() => bubble('Хорошо, ничего не создаю.')}
      ]);
      return true;
    }
    for (const entry of W.missing) {
      m = entry.re.exec(spoken);
      if (!m || existing('tap', entry.name)) continue;
      const n = m[1] ? DayQuantity.number(m[1]) : 1;
      if (!Number.isInteger(n) || n < 1) return false;
      ask('Счётчика «' + entry.name + '» нет. Создать и прибавить ' + n + '?', [
        {name:'Создать «' + entry.name + '»', run:same(() => {
          const made = DayChatMarks.createCounter('tap', entry.name);
          DayChatMarks.addQuantity(date, {...made.counter}, n, owner).then(receipt => {
            lastSaved = {kind:'tap', date, counter:{...made.counter}, count:n, said:n, total:receipt.total, ids:receipt.ids, at:receipt.at};
            const box = bubble('Создал счётчик «' + entry.name + '» на главной. Сохранено · ' + entry.name + ' +' + n + ' · стало ' + receipt.total);
            button(box, 'Отменить', async () => {
              try { await receipt.undo(); made.undo(); box.textContent = 'Отменено · «' + entry.name + '» больше нет на главной'; }
              catch (e) { bubble(e.message); }
            });
          }, e => { try { made.undo(); } catch (x) { /* счётчик уже изменён */ } bubble(e.message + ' Фраза осталась в чате.'); });
        })},
        {name:'В заметку дня', run:same(() => DayChatText.handle('Запиши в заметку дня ' + date + ': ' + answer, ask, bubble, null, null, button))},
        {name:'Не надо', run:() => bubble('Хорошо, фраза осталась в чате.')}
      ]);
      return true;
    }
    return false;
  }

  /* Сводка за период и сравнение дней (Астамур, 04.12.2026): только чтение, сухие цифры из записей, без оценок.
     «На этой неделе» — с понедельника по сегодня, «за неделю» — последние 7 дней. Период всегда в ответе. */
  // mode: 'read' — только прочитать период и вернуть его, 'compare' — только «сравни энергию в декабре и ноябре» (оба — для live.js),
  // 'late' — вопрос о записях, который не взяли правила выше.
  function periodAsk(answer, mode = '') {
    const P = DayScaleWords.period, clean = DaySpeech.clean;
    const spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords)).replace(/[?.!]+$/u, '').trim();
    const today = isoOf(new Date());
    const shift = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
    const days = (from, to) => { const out = []; for (let d = from; d <= to; d = shift(d, 1)) out.push(d); return out; };
    const weekday = iso => new Date(iso + 'T12:00:00').getDay();
    const monday = iso => shift(iso, -((weekday(iso) + 6) % 7));
    const MONTHS = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
    const SHORT = ['вс','пн','вт','ср','чт','пт','сб'], WD = ['воскресенье','понедельник','вторник','среда','четверг','пятница','суббота'];
    const plural = (n, f) => { const a = n % 10, b = n % 100; return f[a === 1 && b !== 11 ? 0 : a >= 2 && a <= 4 && (b < 10 || b >= 20) ? 1 : 2]; };
    const count = n => n + ' ' + plural(n, ['отметка','отметки','отметок']);
    const dayWord = n => plural(n, ['день','дня','дней']);
    const span = (a, b) => {
      if (a === b) return ruDate(a);
      const [ya, ma, da] = a.split('-').map(Number), [yb, mb, db] = b.split('-').map(Number);
      return ya === yb && ma === mb ? da + '–' + db + ' ' + MONTHS[mb - 1] : ruDate(a) + ' – ' + ruDate(b);
    };
    const cap = s => s[0].toLocaleUpperCase('ru') + s.slice(1);
    const has = (text, list) => list.find(x => (' ' + text + ' ').includes(' ' + x + ' '));
    const cut = (text, part) => (' ' + text + ' ').replace(' ' + part + ' ', ' ').trim();
    // Одно слово в другой форме: «энергией» = «Энергия», «работал» = «Работа».
    const word = (a, b) => {
      if (a === b) return true;
      if (Math.min(a.length, b.length) < 4) return false;
      let n = 0; while (n < a.length && a[n] === b[n]) n++;
      return n >= Math.max(a.length, b.length) - 2;
    };
    const mentions = (text, name) => {
      const said = text.split(' ');
      return clean(name).split(' ').filter(w => w.length >= 4).some(w => said.some(t => word(t, w)));
    };
    const metricIn = text => DB.metrics.find(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => mentions(text, n))) || null;
    const allTags = () => [...new Set([...(DB.tags || []), ...DB.sections.flatMap(s => s.tags || []), ...(DayChatMarks.current().tags || [])])];
    const tagIn = text => allTags().find(t => mentions(text, t) || (DayScaleWords.tags.forms[clean(t)] || []).some(f => (' ' + text + ' ').includes(' ' + f + ' '))) || null;

    // Записи дня: шкалы по порядку, теги, нажатия, минуты.
    const marks = (date, metric) => DayChatMarks.allMarks(date).filter(r => !metric || r.metric.k === metric.k).reverse()
      .map(r => ({...r, label:jWord(markM(r.metric, date), r.value)}));
    const tagsOn = date => new Set(DayChatMarks.tagsOf(date).map(r => r.tag));
    const entry = date => { const e = DB.days[date] || {}; return {...e, screen:e.screen || {}}; };
    const taps = (date, c) => tapTotal(DB.days[date] || {}, c.k);
    const minutes = (date, c) => { const v = cntVal(entry(date), c.k); return Number.isFinite(v) ? v : 0; };
    const top = labels => {
      const n = new Map(); for (const l of labels) n.set(l, (n.get(l) || 0) + 1);
      const max = Math.max(...n.values()), win = [...n].filter(([, v]) => v === max).map(([l]) => '«' + l + '»');
      return {text:win.join(' и '), full:win.join(' и ') + ': ' + (win.length > 1 ? 'по ' : '') + max + ' из ' + labels.length};
    };

    const often = ls => (ls.length > 1 ? ', чаще ' : ', ') + top(ls).text;

    function periodOf(text) {
      let x;
      if ((x = has(text, P.thisMonth))) return {from:today.slice(0, 8) + '01', to:today, kind:'month', said:x, name:'этот месяц'};
      if ((x = has(text, P.lastMonth))) { const to = shift(today.slice(0, 8) + '01', -1); return {from:to.slice(0, 8) + '01', to, kind:'month', said:x, name:'прошлый месяц'}; }
      if ((x = has(text, P.month))) return {from:shift(today, -29), to:today, kind:'month', said:x, name:'месяц'};
      if ((x = has(text, P.sevenDays))) return {from:shift(today, -6), to:today, kind:'week', said:x, name:'последние 7 дней'};
      if ((x = has(text, P.lastWeek))) { const m = shift(monday(today), -7); return {from:m, to:shift(m, 6), kind:'week', said:x, name:'прошлая неделя'}; }
      if ((x = has(text, P.thisWeek))) return {from:monday(today), to:today, kind:'week', said:x, name:'эта неделя'};
      return periodSaid(text);
    }
    /* Периоды словами (Астамур, 20.12.2026): «за последние семь дней», «за 30 дней» — сегодня входит; «в декабре», «за ноябрь» —
       месяц целиком, идущий месяц — до сегодня; «с 16 сентября по 15 декабря», «с 1 декабря», «с шестнадцатого по сегодня». */
    function weekdayFilter(text) {
      const W = DayScaleWords.period.weekdays;
      for (const r of W) {
        const m = new RegExp('(?:^| )(' + r.re + ')(?= |$)', 'u').exec(text);
        if (!m) continue;
        const not = /^(?:без|кроме)/u.test(m[1]);
        return {said:m[1], keep:wd => not ? !r.days.includes(wd) : r.days.includes(wd), label:m[1]};
      }
      return null;
    }
    function periodSaid(text) {
      const N = DayScaleWords.period.numbers, M = DayScaleWords.period.months;
      const num = t => /^\d+$/u.test(t) ? +t : (N[t] ?? null);
      let m = / (?:за|в) (?:последние |прошедшие )?(\S+(?: \S+)?) (?:дня|дней|суток)(?= |$)/u.exec(' ' + text);
      if (m) {
        const parts = m[1].split(' '), n = parts.length === 2 && num(parts[0]) != null && num(parts[1]) != null ? num(parts[0]) + num(parts[1]) : num(m[1]) ?? num(parts.at(-1));
        if (n >= 1 && n <= 366) return {from:shift(today, -(n - 1)), to:today, kind:n <= 14 ? 'week' : 'month', said:m[0].trim(), name:'последние ' + n + ' ' + dayWord(n)};
      }
      const monthOf = w => { for (const [i, forms] of M.entries()) if (forms.includes(w)) return i; return -1; };
      const dateOf = (dayWord_, monthWord) => {
        const d = num(dayWord_) ?? N[dayWord_.replace(/(?:ого|его)$/u, 'ое')] ?? DayScaleWords.period.ordinals[dayWord_];
        if (!(d >= 1 && d <= 31)) return null;
        const mi = monthWord ? monthOf(monthWord) : +today.slice(5, 7) - 1;
        if (mi < 0) return null;
        let y = +today.slice(0, 4); const iso = y + '-' + String(mi + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        return iso > today ? (y - 1) + iso.slice(4) : iso;
      };
      m = / с (\S+)(?: (\S+))? по (?:(сегодня|сейчас)|(\S+)(?: (\S+))?)(?= |$)/u.exec(' ' + text);
      if (m) {
        const a = dateOf(m[1], m[2] && monthOf(m[2]) >= 0 ? m[2] : (m[5] && monthOf(m[5]) >= 0 ? m[5] : null));
        const b = m[3] ? today : dateOf(m[4], m[5] && monthOf(m[5]) >= 0 ? m[5] : null);
        if (a && b && a <= b) return {from:a, to:b > today ? today : b, kind:'month', said:m[0].trim(), name:span(a, b > today ? today : b)};
      }
      m = / с (\S+) (\S+)(?= |$)/u.exec(' ' + text);
      if (m && monthOf(m[2]) >= 0) { const a = dateOf(m[1], m[2]); if (a) return {from:a, to:today, kind:'month', said:m[0].trim(), name:span(a, today)}; }
      m = / (?:в|за) (\S+)(?= |$)/u.exec(' ' + text);
      if (m && monthOf(m[1]) >= 0) {
        const mi = monthOf(m[1]); let y = +today.slice(0, 4); const mm = String(mi + 1).padStart(2, '0');
        if (y + '-' + mm + '-01' > today) y--;
        const from = y + '-' + mm + '-01', last = new Date(y, mi + 1, 0).getDate(), end = y + '-' + mm + '-' + String(last).padStart(2, '0');
        return {from, to:end > today ? today : end, kind:'month', said:m[0].trim(), name:span(from, end > today ? today : end)};
      }
      return null;
    }
    function dayOf(text) {
      text = text.trim();
      if (P.today.includes(text)) return {date:today, name:'сегодня'};
      if (P.yesterday.includes(text)) return {date:shift(today, -1), name:'вчера'};
      if (P.beforeYesterday.includes(text)) return {date:shift(today, -2), name:'позавчера'};
      // «Три дня назад», «19 декабря», «19 числа» (карта ситуаций, 23.12.2026).
      const ago = /^(\S+(?: \S+)?) (?:день|дня|дней) назад$/u.exec(text), n = ago && (DayScaleWords.period.numbers[ago[1]] ?? (/^\d+$/u.test(ago[1]) ? +ago[1] : null));
      if (n > 0 && n < 400) return {date:shift(today, -n), name:ruDate(shift(today, -n))};
      const found = DaySpeech.days(text, DayScaleWords);
      if (found.length === 1 && found[0].iso && found[0].iso <= today && !(text.slice(0, found[0].start) + text.slice(found[0].end)).replace(/(?:^|\s)(?:за|в|во)(?=\s|$)/gu, '').trim())
        return {date:found[0].iso, name:ruDate(found[0].iso)};
      const m = P.weekday.exec(text);
      if (!m) return null;
      const wd = WD.indexOf(m[2].replace(/у$/u, 'а'));
      if (wd < 0) return null;
      let date;
      if (m[1]) date = shift(shift(monday(today), -7), (wd + 6) % 7);
      else { date = shift(today, -1); while (weekday(date) !== wd) date = shift(date, -1); }
      return {date, name:ruDate(date)};
    }

    // Подряд одинаковые подписи — одной: «полон сил ×4» (07.12.2026).
    const runs = ls => { const out = []; for (const l of ls) { const last = out.at(-1); if (last && last.l === l) last.n++; else out.push({l, n:1}); } return out.map(x => x.l + (x.n > 1 ? ' ×' + x.n : '')).join(', '); };
    // Шкала за период: неделя — по дням, месяц — по неделям.
    function scaleSpan(metric, p) {
      const list = days(p.from, p.to), labels = d => marks(d, metric).map(r => r.label);
      const all = list.flatMap(labels), head = metric.t + ', ' + span(p.from, p.to) + ': ';
      if (!all.length) return head + 'отметок нет.';
      const parts = [];
      if (p.kind === 'month') {
        for (let i = 0; i < list.length; i += 7) {
          const chunk = list.slice(i, i + 7), ls = chunk.flatMap(labels);
          parts.push(span(chunk[0], chunk.at(-1)) + ' — ' + (ls.length ? count(ls.length) + often(ls) : 'нет отметок'));
        }
      } else for (const d of list) parts.push(SHORT[weekday(d)] + ' — ' + (runs(labels(d)) || 'нет отметок'));
      return head + parts.join(' · ') + (all.length > 1 ? '. Чаще всего ' + top(all).full : '') + '.';
    }
    // Полная сводка (Астамур, 07.12.2026): строка на шкалу, тег, счётчик и дневник; в скобках — такой же период перед ним.
    // Только цифры и совпадения подписей, без оценок.
    const avg = (n, k) => { const v = Math.round(n / k * 10) / 10; return String(v).replace('.', ','); };
    function labelsDesc(ls) {
      const n = new Map(); for (const l of ls) n.set(l, (n.get(l) || 0) + 1);
      const sorted = [...n].sort((a, b) => b[1] - a[1]);
      if (sorted.length === 1) return (ls.length > 1 ? 'все ' : '') + '«' + sorted[0][0] + '»';
      return 'чаще ' + top(ls).full;
    }
    function overview(p, asked = false) {
      const list = days(p.from, p.to), k = list.length;
      // Неделя рядом с прошлой: у начатой — те же дни прошлой недели.
      const week = [P.sevenDays, P.lastWeek, P.thisWeek].some(w => w.includes(p.said)) || !p.said && p.kind === 'week', back = week ? 7 : k;
      const before = days(shift(p.from, -back), shift(p.to, -back));
      const lines = [];
      const scaleLabels = (ds, metric) => ds.flatMap(d => marks(d, metric).map(r => r.label));
      for (const metric of DB.metrics) {
        const ls = scaleLabels(list, metric), lp = scaleLabels(before, metric);
        if (!ls.length && !lp.length) continue;
        let line = metric.t + ' — ' + (ls.length ? count(ls.length) + ', ' + labelsDesc(ls) : 'нет отметок');
        if (ls.length) {
          const rest = [...new Set(ls)].filter(l => !top(ls).text.includes('«' + l + '»'));
          if (rest.length && rest.length <= 3) line += ', ещё ' + rest.map(l => '«' + l + '»').join(', ');
        }
        line += ' (' + (lp.length ? lp.length + ', ' + labelsDesc(lp) : 'нет отметок') + ')';
        lines.push(line);
        if (p.kind !== 'month') {
          const per = list.map(d => marks(d, metric).at(-1)?.label || null), seen = per.filter(Boolean);
          if (new Set(seen).size > 1) lines.push('   по дням: ' + list.map((d, i) => SHORT[weekday(d)] + ' ' + (per[i] || '—')).join(' · '));
        }
      }
      const tagDays = ds => { const n = new Map(); for (const d of ds) for (const t of tagsOn(d)) n.set(t, (n.get(t) || 0) + 1); return n; };
      const ta = tagDays(list), tb = tagDays(before);
      for (const t of new Set([...ta.keys(), ...tb.keys()])) { const x = ta.get(t) || 0; lines.push(t + ' — ' + x + ' ' + dayWord(x) + ' из ' + k + ' (' + (tb.get(t) || 0) + ')'); }
      for (const c of DB.taps) {
        const x = list.reduce((s, d) => s + taps(d, c), 0), y = before.reduce((s, d) => s + taps(d, c), 0);
        if (x || y) lines.push(c.t + ' — ' + x + (x ? ', в день ' + avg(x, k) : '') + ' (' + y + ')');
      }
      for (const c of DB.counters || []) {
        const x = list.reduce((s, d) => s + minutes(d, c), 0), y = before.reduce((s, d) => s + minutes(d, c), 0);
        if (x || y) lines.push(c.t + ' — ' + (x ? durRu(x) + ', в день ' + durRu(x / k) : '0') + ' (' + (y ? durRu(y) : '0') + ')');
      }
      const entries = ds => (DB.selfCare?.entries || []).filter(e => ds.includes(e.date)).length;
      const notes = ds => ds.filter(d => DB.days[d]?.note).length;
      const ex = entries(list), ey = entries(before), nx = notes(list), ny = notes(before);
      if (ex || ey || nx || ny) lines.push('Дневник — ' + ex + ' ' + plural(ex, ['запись','записи','записей']) + ', заметок дня — ' + nx + ' (' + ey + ' и ' + ny + ')');
      if (!lines.length) return 'За ' + span(p.from, p.to) + ' отметок нет.';
      const head = asked ? cap(p.name) + (p.name === span(p.from, p.to) ? '' : ', ' + span(p.from, p.to)) + '. В скобках — столько же дней до этого, ' + span(before[0], before.at(-1)) + '.' : !week
        ? (p.said && !P.month.includes(p.said) ? cap(span(p.from, p.to)) + '. В скобках — ' + k + ' ' + dayWord(k) + ' до этого, ' : 'Последние 30 дней, ' + span(p.from, p.to) + '. В скобках — 30 дней до них, ') + span(before[0], before.at(-1)) + '.'
        : 'Неделя, ' + span(p.from, p.to) + '. В скобках — прошлая, ' + span(before[0], before.at(-1)) + '.';
      return head + '\n' + lines.join('\n');
    }
    function compareDays(a, b) {
      const lines = [];
      for (const metric of DB.metrics) {
        const la = marks(a.date, metric).at(-1)?.label, lb = marks(b.date, metric).at(-1)?.label;
        if (la || lb) lines.push(metric.t + ': ' + a.name + ' — ' + (la || 'нет') + ', ' + b.name + ' — ' + (lb || 'нет'));
      }
      const ta = tagsOn(a.date), tb = tagsOn(b.date);
      for (const t of new Set([...ta, ...tb])) lines.push(t + ': ' + a.name + ' — ' + (ta.has(t) ? 'да' : 'нет') + ', ' + b.name + ' — ' + (tb.has(t) ? 'да' : 'нет'));
      for (const c of DB.taps) { const x = taps(a.date, c), y = taps(b.date, c); if (x || y) lines.push(c.t + ': ' + a.name + ' ' + x + ', ' + b.name + ' ' + y); }
      for (const c of DB.counters || []) { const x = minutes(a.date, c), y = minutes(b.date, c); if (x || y) lines.push(c.t + ': ' + a.name + ' ' + (x ? durRu(x) : '0') + ', ' + b.name + ' ' + (y ? durRu(y) : '0')); }
      const head = cap(a.name) + (a.name === ruDate(a.date) ? '' : ' (' + ruDate(a.date) + ')') + ' и ' + b.name + (b.name === ruDate(b.date) ? '' : ' (' + ruDate(b.date) + ')');
      return lines.length ? head + ':\n' + lines.join('\n') : head + ': отметок нет.';
    }
    function compareSpans(a, b) {
      const la = days(a.from, a.to), lb = days(b.from, b.to), lines = [];
      const scale = (list, m) => { const ls = list.flatMap(d => marks(d, m).map(r => r.label)); return ls.length ? count(ls.length) + often(ls) : 'нет отметок'; };
      for (const m of DB.metrics) {
        if (![...la, ...lb].some(d => marks(d, m).length)) continue;
        lines.push(m.t + ': ' + a.name + ' — ' + scale(la, m) + '; ' + b.name + ' — ' + scale(lb, m));
      }
      const tagDays = list => { const n = new Map(); for (const d of list) for (const t of tagsOn(d)) n.set(t, (n.get(t) || 0) + 1); return n; };
      const ta = tagDays(la), tb = tagDays(lb);
      for (const t of new Set([...ta.keys(), ...tb.keys()])) { const x = ta.get(t) || 0, y = tb.get(t) || 0; lines.push(t + ': ' + a.name + ' — ' + x + ' ' + dayWord(x) + ', ' + b.name + ' — ' + y + ' ' + dayWord(y)); }
      for (const c of DB.taps) { const x = la.reduce((s, d) => s + taps(d, c), 0), y = lb.reduce((s, d) => s + taps(d, c), 0); if (x || y) lines.push(c.t + ': ' + a.name + ' ' + x + ', ' + b.name + ' ' + y); }
      for (const c of DB.counters || []) { const x = la.reduce((s, d) => s + minutes(d, c), 0), y = lb.reduce((s, d) => s + minutes(d, c), 0); if (x || y) lines.push(c.t + ': ' + a.name + ' ' + (x ? durRu(x) : '0') + ', ' + b.name + ' ' + (y ? durRu(y) : '0')); }
      const dated = p => p.name === span(p.from, p.to) ? p.name : p.name + ' (' + span(p.from, p.to) + ')';
      const head = cap(dated(a)) + ' и ' + dated(b);
      return lines.length ? head + ':\n' + lines.join('\n') : head + ': отметок нет.';
    }
    // Только прочитать период («что я писал три дня назад», «покажи заметки за декабрь», live.js): день или промежуток.
    if (mode === 'read') {
      const text = spoken.replace(/^за /u, ''), day = dayOf(text) || dayOf(spoken);
      return day ? {from:day.date, to:day.date, name:day.name} : (p => p && !cut(spoken, p.said) ? {from:p.from, to:p.to, name:span(p.from, p.to)} : null)(periodOf(spoken));
    }
    // Последний день с тегом или отметкой шкалы, не дальше года назад.
    const lastDay = (has, from = today) => { for (let d = from, i = 0; i < 400; d = shift(d, -1), i++) if (has(d)) return d; return null; };

    /* Одна шкала, тег или счётчик за два периода или дня (карта ситуаций 66, 23.12.2026): «сравни энергию в декабре и ноябре»
       прочитало месяцы как промежуток с прошлого года, а «за эту неделю и прошлую» отвечало сводкой обо всём. */
    // «Ноябрь», «с ноябрём», «за ноябрь» — «в ноябре»; у «5 ноября» месяц остаётся при числе.
    const months = text => text.split(' ').reduce((out, w) => {
      const i = P.months.findIndex(f => f.includes(w) || f.includes(w.replace(/(?:ем|ом)$/u, 'е')));
      if (i < 0 || /^\d+$/u.test(out.at(-1) || '')) return [...out, w];
      return [...(/^(?:в|за|с|со)$/u.test(out.at(-1) || '') ? out.slice(0, -1) : out), 'в', P.months[i][2]];
    }, []).join(' ');
    function compareOne(left, right) {
      const read = (said, lend) => {
        // «За эту неделю и прошлую»: вторая половина берёт слово «неделя» из первой.
        const own = months(said), alone = periodOf(own), lent = !alone && lend ? periodOf(own + ' ' + lend) : null, p = alone || lent, text = lent ? own + ' ' + lend : own;
        if (p) return {from:p.from, to:p.to, rest:cut(text, p.said).replace(/(?:^| )(?:за|в|на|с|со)$/u, '').trim(), name:p.name === span(p.from, p.to) ? p.name : p.name + ' (' + span(p.from, p.to) + ')'};
        const words = text.split(' ');
        for (let i = 0; i < words.length; i++) { const d = dayOf(words.slice(i).join(' ')); if (d) return {from:d.date, to:d.date, rest:words.slice(0, i).join(' '), name:d.name === ruDate(d.date) ? d.name : d.name + ' (' + ruDate(d.date) + ')'}; }
        return null;
      };
      const a = read(left), b = read(right, left.split(' ').at(-1)), what = a ? DaySpeech.without(a.rest, [...P.fillers, 'мою', 'по', 'про']) : '';
      if (!a || !b || !what || b.rest || a.from === b.from && a.to === b.to) return false;
      const metric = metricIn(what), tag = metric ? null : tagIn(what), own = list => list.filter(c => mentions(what, c.t));
      const tap = metric || tag ? null : own(DB.taps || [])[0], time = metric || tag || tap ? null : own(DB.counters || [])[0];
      if (!metric && !tag && !tap && !time) return false;
      const value = p => {
        const list = days(p.from, p.to), n = list.length;
        if (metric) { const ls = list.flatMap(d => marks(d, metric).map(r => r.label)); return ls.length ? count(ls.length) + ', ' + (ls.length === 1 ? '«' + ls[0] + '»' : labelsDesc(ls)) : 'нет отметок'; }
        if (tag) { const x = list.filter(d => tagsOn(d).has(tag)).length; return n === 1 ? (x ? 'отмечено' : 'не отмечено') : x + ' ' + dayWord(x) + ' из ' + n; }
        const x = list.reduce((s, d) => s + (tap ? taps(d, tap) : minutes(d, time)), 0), show = v => tap ? avg(v, 1) : durRu(v);
        return x ? show(x) + (n > 1 ? ', в день ' + show(x / n) : '') : 'нет записей';
      };
      const box = bubble((metric || tap || time)?.t || tag);
      for (const p of [a, b]) { const line = document.createElement('strong'); line.textContent = cap(p.name) + ' — ' + value(p); box.append(line); }
      return true;
    }

    /* Вопрос о своих записях, который не взяли правила выше (Астамур, 23.12.2026: «спрашиваешь про одно, отвечает про другое»).
       Находим день, раздел и название (шкала, счётчик, тег с временем, тег) и отвечаем именно на вопрос: сколько, когда, в какие дни,
       где стоит, есть ли. Лишние слова во фразе — это рассказ, он идёт дальше по прежним правилам. Ничего не пишет. */
    function recordAsk() {
      const W = DayScaleWords.recordAsk, S = W.say, Q = DayScaleWords.quantity, U = DaySpeech;
      const marked = answer.trim().endsWith('?');
      let text = spoken.replaceAll('ё', 'е').replace(W.lead, '');
      if (!marked && !W.ask.test(text) || W.story.test(text)) return false;
      if (DayScaleWords.inDistress(answer) || DayScaleWords.text.tomorrow.some(w => U.has(text, w))) return false;
      if (W.date.test(text)) { bubble(S.today.replace('%s', WD[weekday(today)] + ', ' + ruDate(today))); return true; }

      // Дни: «вчера», «позавчера», «28 ноября», «в среду»; два дня сразу — ответ по каждому.
      const dates = [];
      for (const f of U.days(text, DayScaleWords).slice().reverse()) {
        if (!f.iso || f.iso > today) return false;
        dates.unshift(f.iso); text = clean(text.slice(0, f.start) + ' ' + text.slice(f.end));
      }
      for (const [list, n] of [[P.beforeYesterday, -2], [P.yesterday, -1], [P.today, 0]]) {
        const x = has(text, list); if (x) { dates.push(shift(today, n)); text = cut(text, x); }
      }
      const span_ = periodOf(text); if (span_) text = cut(text, span_.said);
      const other = span_ && periodOf(text); if (other) text = cut(text, other.said);
      const asked = [...new Set(dates)].sort(), date = asked[0] || home?.date || today, one = asked.length < 2;
      const tell = d => d === today ? S.now : ruDate(d), lead = d => d === today ? '' : ruDate(d) + ' · ';

      // Дневник и заметки: показать записи дня, найти по слову, посчитать.
      const entries = DB.selfCare?.entries || [];
      if (W.diaryCount.test(text) && !asked.length) {
        bubble(entries.length ? 'В дневнике ' + entries.length + ' ' + plural(entries.length, ['запись', 'записи', 'записей']) + '.' : S.diaryNone);
        return true;
      }
      const about = W.about.exec(text);
      if (about) { submit('найди в дневнике ' + about[1], null, true); return true; }
      if (W.note.test(text) && !DayScaleWords.text.readNote.test(answer)) {
        const at = U.target(text, DB.sections, DayScaleWords), sect = at.targets.length === 1 ? at.targets[0] : null;
        if (U.without(at.text, [...W.filler, ...W.noteFiller])) return false;
        const saved = DB.days[date] || {}, rows = [...(sect ? [sect] : DB.sections).map(x => [x.t, saved.cp?.[x.k]?.note]), ...(sect ? [] : [[S.noteDay, saved.note]])].filter(r => r[1]);
        const box = bubble((date === today ? 'Сегодня' : ruDate(date)) + (sect ? ', «' + sect.t + '»' : '') + (rows.length ? ':' : ' ' + S.noteNone + '.'));
        for (const r of rows) { const line = document.createElement('strong'); line.textContent = (sect ? '' : r[0] + ': ') + r[1]; box.append(line); }
        return true;
      }
      if (W.diary.test(text) && !W.place.test(text) && !U.without(text, [...W.filler, 'о чем', 'про что', 'писал', 'писала', 'дневник', 'дневнике', 'дневника'])) {
        DayChatText.handle('что в дневнике ' + (date === today ? '' : ruDate(date)), ask, bubble, null, null, button, home);
        return true;
      }
      if (W.left.test(text)) { bubble(S.left + '\n' + todayMarks(date, {})); return true; }

      const means = W.means.exec(text);
      const byLabel = l => DB.metrics.filter(x => U.choices(x).some(o => clean(o.label) === clean(l)));
      const scaleLine = x => x.t + ': ' + U.choices(x).map(o => o.label).join(', ') + '.';
      if (means) {
        const found = byLabel(means[1]);
        if (!found.length) return false;
        bubble(found.map(x => 'Подпись «' + means[1] + '» — у шкалы «' + x.t + '». Все подписи: ' + U.choices(x).map(o => o.label).join(', ') + '.').join('\n'));
        return true;
      }

      // Сон («во сколько я проснулся») — не шкала «Подъём»: его ведут другие правила.
      if (W.when.test(text) && W.sleep.some(w => U.has(text, w))) return false;

      // Раздел, потом слова вокруг названия; что осталось — название.
      const place = U.target(text, DB.sections, DayScaleWords);
      const around = [...W.filler, ...W.hard, ...Q.water.actions, ...Q.actions, ...DayScaleWords.tagAsk.verbs];
      const whole = U.without(text, around);
      const pick = core => {
        if (!core) return {metrics:[], taps:[], timed:[], tag:null};
        const said = core.split(' ');
        const fits = name => { const own = clean(name).split(' '); return said.every(w => own.some(x => word(w, x) || U.sameWord(w, x, DayScaleWords.own))); };
        const metrics = DB.metrics.filter(x => [x.t, ...(DayScaleWords.metrics[x.k] || [])].some(n => clean(n) === core) || fits(x.t));
        let own = DB.taps.filter(c => fits(c.t));
        if (!own.length) { const r = DayQuantity.read(core, DB.taps, DayChatMarks.sections(date)); own = r?.matches?.length === 1 && !r.alternatives ? [r.matches[0].counter] : []; }
        const timed = (DB.counters || []).filter(c => (Q.durationNames.find(x => x.names.includes(clean(c.t)))?.forms || []).some(f => clean(f) === core) || fits(c.t));
        const rows = [...DB.sections, DayChatMarks.current()].flatMap(section => (section.tags || []).map(tag => ({section, tag})));
        const named = DayTagSpeech.named(core, rows), tag = named.length && named.every(r => r.tag === named[0].tag) ? named[0].tag : tagIn(core) && fits(tagIn(core)) ? tagIn(core) : null;
        return {metrics, taps:own, timed, tag};
      };
      const size = o => o.metrics.length + o.taps.length + o.timed.length + (o.tag ? 1 : 0);
      // Название раздела бывает частью названия отметки («Плотный завтрак»): сначала вся фраза, потом без раздела.
      let core = whole, own = pick(core), section = null;
      if (!size(own) && place.targets.length === 1 && place.targets[0]) {
        section = place.targets[0];
        core = U.without(place.text, around); own = pick(core);
      }
      // «Когда энергия была вяло»: подпись шкалы рядом с её названием.
      let label = null;
      if (!size(own) && core) for (const x of DB.metrics) for (const o of U.choices(x)) {
        const l = clean(o.label);
        if (!label && U.has(core, l) && core !== l) { const rest = pick(U.without(core, [l])); if (rest.metrics.includes(x)) { own = {...rest, metrics:[x]}; label = o.label; } }
      }
      // «Тревожность сильно?» — прежний вопрос «посмотреть или поставить».
      if (label && !W.ask.test(text)) return false;
      if (own.metrics.length > 1 || own.taps.length > 1 || own.timed.length > 1) return false;
      const metric = own.metrics[0] || null, tap = own.taps[0] || null, timed = own.timed[0] || null, tag = metric || tap || timed ? null : own.tag;
      const name = metric?.t || tap?.t || timed?.t || tag, hard = W.hard.some(w => U.has(text, w));
      const kind = W.kind.exec(text)?.[1] || '';

      // «Сколько у меня шкал», «есть ли счётчик воды», «где стоит тег» — вопросы о том, что человек завёл.
      if (/^сколько/u.test(text) && kind && !core) {
        const list = /^шк/u.test(kind) ? DB.metrics.map(x => x.t) : /^сч/u.test(kind) ? DB.taps.map(x => x.t) : /^те/u.test(kind) ? allTags() : DB.sections.map(x => x.t);
        const forms = /^шк/u.test(kind) ? ['шкала', 'шкалы', 'шкал'] : /^сч/u.test(kind) ? ['счётчик', 'счётчика', 'счётчиков'] : /^те/u.test(kind) ? ['тег', 'тега', 'тегов'] : ['раздел', 'раздела', 'разделов'];
        bubble('У тебя ' + list.length + ' ' + plural(list.length, forms) + (list.length ? ': ' + list.join(', ') : '') + '.');
        return true;
      }
      if (metric && W.steps.test(text)) { const n = U.choices(metric).length; bubble(n + ' ' + plural(n, ['деление', 'деления', 'делений']) + '. ' + scaleLine(metric)); return true; }
      const stands = () => {
        if (metric || tag) return [...DB.sections, DayChatMarks.current()].filter(s => metric ? (s.scales || []).includes(metric.k) : (s.tags || []).includes(tag)).map(s => '«' + s.t + '»');
        return [];
      };
      const kindName = metric ? 'Шкала' : tap ? 'Счётчик' : timed ? 'Тег с временем' : 'Тег';
      if (name && !hard && (W.place.test(text) || W.exists.test(text) && kind)) {
        const where = stands();
        bubble(kindName + ' «' + name + '» — ' + (tap || timed ? 'на главной' : where.length ? 'в ' + plural(where.length, ['разделе', 'разделах', 'разделах']) + ' ' + where.join(', ') : 'сейчас ни в одном разделе не стоит') + '.');
        return true;
      }

      const amount = d => tap ? taps(d, tap) : minutes(d, timed);
      const on = d => metric ? marks(d, metric).some(r => !label || r.label === label) : tag ? tagsOn(d).has(tag) : amount(d) > 0;
      const head = name + (label ? ' «' + label + '»' : '');
      if (name && !hard && W.dayList.test(text)) {
        // Дни подряд — промежутком: «14–23 декабря», а не десять дат.
        const p = span_ || {from:shift(today, -29), to:today}, all = days(p.from, p.to), list = all.filter(on), parts = [];
        for (const d of list) { const last = parts.at(-1); if (last && shift(last[1], 1) === d) last[1] = d; else parts.push([d, d]); }
        bubble(head + ', ' + span(p.from, p.to) + ': ' + (!list.length ? S.none : list.length === all.length && all.length > 1 ? 'каждый день' :
          list.length + ' ' + dayWord(list.length) + ' из ' + all.length + '. ' + (parts.length > 8 ? 'Последние: ' : '') + parts.slice(-8).map(r => span(...r)).join(', ')) + '.');
        return true;
      }
      if (name && !hard && !span_ && one && W.when.test(text)) {
        const d = asked[0] ? (on(asked[0]) ? asked[0] : null) : lastDay(on);
        if (!d) { bubble(asked[0] ? lead(asked[0]) + head + ': ' + S.none : 'Отметок «' + name + '»' + (label ? ' с подписью «' + label + '»' : '') + ' пока нет.'); return true; }
        let when = '';
        if (tap) when = (DB.days[d]?.taps?.[tap.k] || []).map(r => r.t).filter(Boolean).sort().filter((t, i, a) => a.indexOf(t) === i).join(', ') || S.noTime;
        else if (timed) when = cntLogOf(DB.days[d] || {}, timed.k).filter(r => r.s).map(r => r.s + (r.e ? '–' + r.e : '')).join(', ') || durRu(amount(d)) + ', ' + S.noTime;
        else if (metric) when = marks(d, metric).filter(r => !label || r.label === label).map(r => '«' + r.section.t + '»' + (r.moment?.time ? ' ' + r.moment.time : '') + ': ' + r.label).join('; ');
        else when = DayChatMarks.tagsOf(d).filter(r => r.tag === tag).map(r => '«' + r.section.t + '»' + (r.moment?.time ? ' ' + r.moment.time : '')).join(', ');
        bubble(name + ' — ' + tell(d) + ', ' + when + '.');
        return true;
      }
      if (name && !hard && !span_) {
        if (tag && one) { const state = tagState(tag + (section ? ' ' + (section.w || section.t) : ''), date, date !== today); if (state) { sayTagState(state); return true; } }
        const line = d => metric ? todayMarks(d, {metric, section}) : lead(d) + (tag ? tag + ': ' + (tagsOn(d).has(tag) ? 'отмечено' : S.none) : name + ': ' + (!amount(d) ? S.none : tap ? amount(d) : durRu(amount(d))));
        bubble((one ? [date] : asked).map(line).join('\n'));
        return true;
      }
      // Два дня и «больше» — числа обоих дней, сравнит сам человек.
      if ((tap || timed) && !one && !span_) { bubble(name + ': ' + asked.map(d => (d === today ? S.now : d === shift(today, -1) ? 'вчера' : ruDate(d)) + ' ' + (amount(d) ? tap ? amount(d) : durRu(amount(d)) : 0)).join(', ')); return true; }
      if ((tap || timed) && other) {
        const sum = p => days(p.from, p.to).reduce((n, d) => n + amount(d), 0), put = p => p.name + ' (' + span(p.from, p.to) + ') — ' + (sum(p) ? tap ? sum(p) : durRu(sum(p)) : 0);
        bubble(name + ': ' + [span_, other].sort((a, b) => a.from < b.from ? -1 : 1).map(put).join(', ') + '.');
        return true;
      }
      if (name) {
        const show = tail => () => submit((metric ? 'как ' : tag ? 'как часто ' : 'сколько ') + name.toLocaleLowerCase('ru') + ' ' + tail, null, true);
        if (span_ && !hard && metric) { bubble(scaleSpan(metric, span_)); return true; }
        if (span_ && !hard) { show(span_.said)(); return true; }
        ask(S.hard.replace('%s', name), [...(tag ? [] : [{name:S.day, run:show('сегодня')}]), {name:S.week, run:show('за неделю')}, {name:S.month, run:show('за месяц')}]);
        return true;
      }

      // Еда и тренировки — из записей соседей, если они видны.
      const topic = window.HappyJournal?.topicOf?.(answer, 'day')?.topic;
      if (topic && !['all', 'marks', 'sleep'].includes(topic)) { const j = journalAnswer(answer); if (j) { bubble([j.title].concat(j.lines).join('\n')); return true; } }
      const words = core.split(' ').filter(Boolean);
      if (words.some(w => W.sleep.includes(w))) return false;
      // «Что я делал вчера», «что было вчера в обед», «какой у меня день» — отметки дня или раздела.
      if (!words.length && !hard && !kind && !W.when.test(text) && !W.dayList.test(text)) {
        if (span_) { bubble(overview(span_, true)); return true; }
        // Одно «что было», «где я был» без дня и слов о записях — не вопрос к дневнику.
        if (!asked.length && !section && !/(?:запис|отме|сохран|чувств|состояни|со мной)/u.test(text)) return false;
        for (const d of one ? [date] : asked) {
          const said = todayMarks(d, {section});
          bubble(said.startsWith('За сегодня') && d !== today ? 'За ' + ruDate(d) + ' отметок нет.' : said);
        }
        return true;
      }
      // «Когда было хуже всего», «какой день был самым бодрым» — сравнивать дни бот не умеет, показывает шкалу.
      if (hard && (!words.length || words.every(w => DB.metrics.some(x => U.choices(x).some(o => word(clean(o.label), w)))))) {
        if (!marked && !W.dayList.test(text) && !/(?:^| )(?:был|была|было|были|день)(?= |$)/u.test(text)) return false;
        ask(S.hardAny, DB.metrics.slice(0, 4).map(x => ({name:x.t, run:() => bubble(scaleSpan(x, span_ || {from:shift(today, -6), to:today, kind:'week'}))})));
        return true;
      }
      // «Сколько я работал и сколько пил кофе» — строка на каждое название.
      const several = words.length > 1 && words.length < 5 && !hard && !span_ && one ? words.map(pick) : [];
      if (several.length && several.every(o => size(o) === 1 && !o.metrics.length)) {
        bubble(several.map(o => {
          const c = o.taps[0] || o.timed[0], n = c ? o.taps[0] ? taps(date, c) : minutes(date, c) : 0;
          return lead(date) + (c ? c.t + ': ' + (!n ? S.none : o.taps[0] ? n : durRu(n)) : o.tag + ': ' + (tagsOn(date).has(o.tag) ? 'отмечено' : S.none));
        }).join('\n'));
        return true;
      }
      // Такого человек не отмечает: прямо сказать, а не заводить тег из слов вопроса.
      if (words.length && words.length <= 2 && !hard && !W.advice.test(text) && (/^(?:сколько|во сколько|есть)(?= )|(?:^| )ли(?= |$)/u.test(text) || W.dayList.test(text))) {
        if (/^сколько/u.test(text) && (DayQuantity.countQuestion(answer, DayChatMarks.counters(), DayChatMarks.sections(date)) || DayQuantity.durationQuestion(answer, DB.counters))) return false;
        // Без «?», без дня и без «я» это скорее рассказ («сколько всего навалилось») — как раньше, предложить дневник.
        if (!marked && !asked.length && !span_ && !kind && !/(?:^| )(?:я|у меня)(?= |$)/u.test(text)) return false;
        // Прошлое, которого в отметках не бывает («был ли я у врача в субботу»), — записи дневника за тот день (live.js).
        const past = liveOn() ? DayLive.last(answer) : null;
        if (past?.kind === 'diary_list' && liveSay(past, answer)) return true;
        ask(S.unknown.replace('%s', core), [{name:S.btnToday, run:() => bubble(todayMarks(today, {}))},
          {name:S.btnDiary, run:() => DayChatText.diary(today, answer, {ask, bubble, button})}]);
        return true;
      }
      return false;
    }
    if (mode === 'late') return recordAsk();

    let m = P.compare.exec(spoken);
    if (m && compareOne(m[1], m[2])) return true;
    if (mode === 'compare') return false;
    if (m) {
      const a = dayOf(m[1]), b = dayOf(m[2]);
      if (a && b) { bubble(compareDays(a, b)); return true; }
      // «эту неделю и прошлую» — вторая половина без «неделю» берёт это слово из первой.
      const tail = m[1].trim().split(' ').at(-1);
      const pa = periodOf(months(m[1])), pb = periodOf(months(m[2])) || (pa && !m[2].trim().includes(' ') ? periodOf(m[2].trim() + ' ' + tail) : null);
      if (pa && pb && (pa.from !== pb.from || pa.to !== pb.to)) { bubble(compareSpans(pa, pb)); return true; }
    }
    if (P.compareAny.test(spoken)) {
      // Пример со шкалой — только с названием шкалы самого человека.
      const own = DB.metrics[0]?.t;
      bubble([P.compareHelp, own ? P.compareScale.replace('%s', own) : '', P.compareNone].filter(Boolean).join(' '));
      return true;
    }
    m = P.last.exec(spoken);
    if (m) {
      const tag = tagIn(m[1]), metric = !tag && metricIn(m[1]);
      if (tag) {
        const d = lastDay(x => tagsOn(x).has(tag));
        if (!d) { bubble('Отметок «' + tag + '» пока нет.'); return true; }
        const row = DayChatMarks.tagsOf(d).filter(r => r.tag === tag).at(-1);
        bubble(tag + ' — ' + (d === today ? 'сегодня' : ruDate(d)) + ', «' + row.section.t + '».');
        return true;
      }
      if (metric) {
        const d = lastDay(x => marks(x, metric).length);
        if (!d) { bubble('Отметок «' + metric.t + '» пока нет.'); return true; }
        const row = marks(d, metric).at(-1);
        bubble(metric.t + ' — ' + (d === today ? 'сегодня' : ruDate(d)) + ', «' + row.section.t + '»: ' + row.label + '.');
        return true;
      }
      // Тег с временем и счётчик: «когда последний раз читал», «… пил кофе» (отчёт проверки, 09.12.2026).
      const rest = DaySpeech.without(m[1], DayScaleWords.period.lastSkip);
      const timed = rest && DayQuantity.durationQuestion('сколько ' + rest, DB.counters || []);
      const O = DayScaleWords.own, fits = name => {
        const want = DaySpeech.clean(name).split(' ').filter(x => x && !O.skip.includes(x)), have = rest.split(' ');
        return want.length > 0 && want.every(x => have.some(y => DaySpeech.sameWord(x, y, O)));
      };
      const tap = !timed && rest && DayChatMarks.counters().find(c => fits(c.t) || DayQuantity.read(rest, [c], DayChatMarks.sections(today))?.matches?.length);
      if (timed || tap) {
        const amount = x => timed ? (cntVal(DB.days[x] || {}, timed.k) || 0) : (DB.days[x]?.taps?.[tap.k] || []).reduce((n, r) => n + (r.n || 1), 0);
        const times = n => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? 'раз' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'раза' : 'раз');
        const name = timed ? timed.t : tap.t, d = lastDay(x => amount(x) > 0);
        if (!d) { bubble('Отметок «' + name + '» пока нет.'); return true; }
        bubble(name + ' — ' + (d === today ? 'сегодня' : ruDate(d)) + ', ' + (timed ? durRu(amount(d)) : times(amount(d))) + '.');
        return true;
      }
      if (rest) { bubble('Не нашёл «' + m[1] + '» среди твоих шкал, тегов и счётчиков.'); return true; }
      return false;
    }
    m = P.streak.exec(spoken);
    if (m) {
      const tag = tagIn(m[1]), metric = !tag && metricIn(m[1]);
      // Счётчик и тег с временем — тоже: «сколько дней подряд я пил кофе», «… работал» (23.12.2026).
      const rest = DaySpeech.without(m[1], P.lastSkip), counted = !tag && !metric && rest ? DayQuantity.durationQuestion('сколько ' + rest, DB.counters || []) : null;
      const read = !tag && !metric && !counted && rest ? DayQuantity.read(rest, DB.taps, DayChatMarks.sections(today)) : null, tap = read?.matches?.length === 1 ? read.matches[0].counter : null;
      if (!tag && !metric && !counted && !tap) return false;
      const name = tag || (metric || counted || tap).t, on = d => tag ? tagsOn(d).has(tag) : metric ? marks(d, metric).length > 0 : counted ? minutes(d, counted) > 0 : taps(d, tap) > 0;
      const end = on(today) ? today : shift(today, -1);
      let n = 0, start = end;
      while (on(start) && n < 400) { n++; start = shift(start, -1); }
      start = shift(start, 1);
      if (!n) {
        const last = lastDay(on, shift(today, -2));
        bubble(name + ': вчера и сегодня не отмечено.' + (last ? ' Последний раз — ' + ruDate(last) + '.' : ''));
        return true;
      }
      const [, ma, da] = start.split('-').map(Number), [, mb] = end.split('-').map(Number);
      const range = n === 1 ? ruDate(end) : ma === mb ? 'с ' + da + ' по ' + ruDate(end) : 'с ' + ruDate(start) + ' по ' + ruDate(end);
      bubble(name + ' — ' + n + ' ' + dayWord(n) + ' подряд, ' + range + '.' + (end === today ? '' : ' Сегодня ещё нет.'));
      return true;
    }
    m = P.dayAsk.exec(spoken);
    if (m) {
      const d = dayOf(m[1]);
      if (d && d.date !== today) {
        const text = todayMarks(d.date, {});
        bubble(text.startsWith('За сегодня') ? 'За ' + ruDate(d.date) + ' отметок нет.' : text);
        return true;
      }
      // «что было за неделю», «что я отметил за месяц» — та же сводка, что «сводка за неделю» (пилот Олега, 18.12.2026).
      const asked = periodOf(m[1]);
      if (asked && !cut(m[1], asked.said)) { bubble(overview(asked)); return true; }
      // «покажи день» — дальше, к вопросу об одном дне (07.12.2026); остальное — как раньше.
      if (!P.daySummary.test(spoken)) return false;
    }
    m = P.overview.exec(spoken);
    if (m) {
      const month = (m[1] || m[2] || m[3]).startsWith('месяц');
      bubble(overview(month ? {from:shift(today, -29), to:today, kind:'month'} : {from:shift(today, -6), to:today, kind:'week'}));
      return true;
    }
    function dayQuestion() {
      let date = today, rest = spoken;
      for (const [list, n] of [[P.today, 0], [P.yesterday, -1], [P.beforeYesterday, -2]]) {
        const x = has(spoken, list);
        if (x) { date = shift(today, n); rest = cut(spoken, x); break; }
      }
      const show = req => {
        const text = todayMarks(date, req);
        bubble(text.startsWith('За сегодня') && date !== today ? 'За ' + ruDate(date) + ' отметок нет.' : text);
        return true;
      };
      if (P.daySummary.test(rest)) return show({});
      let m = P.sectionAsk.exec(rest);
      if (m) {
        const section = DB.sections.find(s => [s.t, s.w, ...(DayScaleWords.sections[s.k] || [])].filter(Boolean).some(n => mentions(m[1], n)));
        if (section) return show({section});
      }
      m = P.howScale.exec(rest);
      if (!m) return false;
      // «как бодро», «как же я устал» — это не вопрос о записях.
      const said = m[1].split(' ');
      if (DB.metrics.some(x => (x.w || []).some(l => l && said.includes(clean(l))))) return false;
      const metric = metricIn(m[1]);
      if (metric) return show({metric});
      if (said.some(w => P.sleep.includes(w))) {
        const scales = P.sleepScales.map(k => DB.metrics.find(x => x.k === k)).filter(Boolean);
        if (!scales.length) return false;
        ask('Шкалы «Сон» нет. Есть ' + scales.map(x => '«' + x.t + '»').join(' и ') + '.', scales.map(x => ({name:x.t, run:() => show({metric:x})})));
        return true;
      }
      return false;
    }
    // «Сколько воды сегодня», «сколько минут массажа вчера», «сколько я выпил воды» — число за день (Астамур «Да», 23.12.2026).
    // Без дня и без «я выпил» («сколько воды») — вопрос о норме, на него отвечает справка. Подходят два названия — прежний разбор.
    function amountOnDay() {
      if (!spoken.startsWith('сколько ')) return false;
      const Q = DayScaleWords.quantity, D = P.dayAmount, self = [...Q.water.actions, ...Q.actions];
      const hints = DaySpeech.dateHints(spoken, DayScaleWords);
      if (hints.length > 1 || !hints.length && !self.some(w => DaySpeech.has(spoken, w)) && !D.mine.test(spoken)) return false;
      const said = DaySpeech.without(spoken, ['сколько', ...D.skip, ...self]).split(' ').filter(w => w && !D.unit.test(w));
      if (!said.length) return false;
      const forms = c => (Q.durationNames.find(x => x.names.includes(clean(c.t)))?.forms || []).map(clean);
      const fits = name => said.every(w => clean(name).split(' ').some(x => word(w, x) || DaySpeech.sameWord(w, x, DayScaleWords.own)));
      const own = [...DB.taps.filter(c => fits(c.t)).map(c => ({c, tap:true})),
        ...(DB.counters || []).filter(c => forms(c).includes(said.join(' ')) || fits(c.t)).map(c => ({c}))];
      if (own.length !== 1) return false;
      const date = hints[0] === 'yesterday' ? shift(today, -1) : today, {c, tap} = own[0], n = tap ? taps(date, c) : minutes(date, c);
      bubble((date === today ? '' : ruDate(date) + ' · ') + c.t + ': ' + (!n ? 'не отмечено' : tap ? n : durRu(n)));
      return true;
    }
    // Вопрос об одном дне (Астамур, 07.12.2026): «как у меня с энергией», «как энергия вчера», «сводка за день». Ничего не пишет.
    if (!periodOf(spoken) && dayQuestion()) return true;
    let p = periodOf(spoken);
    if (!p) return amountOnDay();
    const rest = cut(spoken, p.said);
    m = P.howMuch.exec(rest);
    if (m) {
      // Дни недели в сумме (Астамур, 20.12.2026): «без вторников», «кроме выходных», «по вторникам», «только по будням».
      const wf = weekdayFilter(rest), text = wf ? cut(m[1], wf.said) : m[1], list = days(p.from, p.to).filter(d => !wf || wf.keep(weekday(d)));
      if (wf) p = {...p, name:p.name, wfLabel:wf.label};
      const formsOf = c => (DayScaleWords.quantity.durationNames.find(x => x.names.includes(clean(c.t)))?.forms || []).map(clean);
      const tap = DB.taps.find(c => mentions(text, c.t)), timed = !tap && (DB.counters || []).find(c => mentions(text, c.t) || formsOf(c).some(f => (' ' + text + ' ').includes(' ' + f + ' ')));
      if (tap) {
        const per = list.map(d => taps(d, tap)), sum = per.reduce((s, x) => s + x, 0), on = per.filter(Boolean).length;
        bubble(tap.t + ', ' + span(p.from, p.to) + (p.wfLabel ? ', ' + p.wfLabel : '') + ': ' + (sum ? sum + ', в ' + on + ' ' + plural(on, ['дне','днях','днях']) + ' из ' + list.length + '.' : 'не отмечено.'));
        return true;
      }
      if (timed) {
        const sum = list.reduce((s, d) => s + minutes(d, timed), 0);
        bubble(timed.t + ', ' + span(p.from, p.to) + (p.wfLabel ? ', ' + p.wfLabel : '') + ': ' + (sum ? durRu(sum) : 'не отмечено') + '.');
        return true;
      }
      return false;
    }
    m = P.howScale.exec(rest);
    if (!m) return false;
    const metric = metricIn(m[1]);
    if (metric) { bubble(scaleSpan(metric, p)); return true; }
    if (m[1].split(' ').some(w => P.sleep.includes(w))) {
      const scales = P.sleepScales.map(k => DB.metrics.find(x => x.k === k)).filter(Boolean);
      if (!scales.length) return false;
      ask('Шкалы «Сон» нет. Есть ' + scales.map(x => '«' + x.t + '»').join(' и ') + '.', scales.map(x => ({name:x.t, run:() => bubble(scaleSpan(x, p))})));
      return true;
    }
    return false;
  }

  /* Поменять настройки из чата, шаг 1 (Астамур, 04.12.2026): переименовать шкалу и тег, убрать их из раздела,
     спросить, какие шкалы в разделе и какие подписи у шкалы. Раздел переименовать пока нельзя. Прошлые отметки остаются. */
  function settings(answer) {
    const w = DayScaleWords.settings, clean = DaySpeech.clean;
    let spoken = clean(DaySpeech.repairDictation(answer, DayScaleWords));
    const date = home?.date || todayISO(), owner = DayData.account.current()?.uid;
    const same = run => () => { if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.'); run(); };
    const split = x => clean(x).split(' ').filter(Boolean);
    // Одно слово в другой форме: «энергию» = «Энергия», «подъёма» = «Подъём».
    const like = (a, b) => {
      const x = split(a), y = split(b);
      return x.length === y.length && x.every((p, i) => {
        const q = y[i];
        if (p === q) return true;
        if (Math.min(p.length, q.length) < 4) return false;
        let n = 0; while (n < p.length && p[n] === q[n]) n++;
        return n >= Math.max(p.length, q.length) - 2;
      });
    };
    // «утро» → «утра», «утре», «утром»; «завтрак» → «завтрака», «завтраке».
    const forms = s => {
      const t = clean(s.t), soft = /[ое]$/u.test(t), stem = soft ? t.slice(0, -1) : t;
      return [t, s.w, stem + 'а', stem + 'е'].filter(Boolean).map(clean);
    };
    const sectionOf = text => DB.sections.find(s => forms(s).includes(clean(text))) || null;
    const metricOf = text => text ? DB.metrics.find(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => like(n, text))) || null : null;
    const allTags = () => [...new Set([...(DB.tags || []), ...DB.sections.flatMap(s => s.tags || [])])];
    const tagOf = (text, list = allTags()) => text ? list.find(t => like(t, text)) || null : null;
    const lead = (text, list) => {
      for (const x of list) if (text.startsWith(x + ' ')) return {kind:x, rest:text.slice(x.length + 1)};
      return {kind:null, rest:text};
    };

    /* Подписи шкалы, шаг 2 (Астамур, 04.12.2026): переименовать подпись, выбрать её кнопкой, вернуть обычные.
       Число делений — только в «Настройках»: новое деление сдвинуло бы прошлые отметки. */
    function labels() {
      const L = DayScaleWords.labelEdit;
      const toks = split(spoken);
      const metricIn = list => { for (let n = 2; n >= 1; n--) for (let i = 0; i + n <= list.length; i++) { const m = metricOf(list.slice(i, i + n).join(' ')); if (m) return {m, i, n}; } return null; };
      const names = metric => DaySpeech.choices(metric).map(o => o.label);
      const of = metric => {
        const t = String(metric.t), x = t.toLocaleLowerCase('ru');
        if (/\s/u.test(t)) return 'шкалы «' + t + '»';
        const g = /ия$/u.test(x) ? t.slice(0, -1) + 'и' : /ь$/u.test(x) ? t.slice(0, -1) + 'и' : /[гкхжшчщ]а$/u.test(x) ? t.slice(0, -1) + 'и' :
          /а$/u.test(x) ? t.slice(0, -1) + 'ы' : /я$/u.test(x) ? t.slice(0, -1) + 'и' : /[бвгджзклмнпрстфхцчшщ]$/u.test(x) ? t + 'а' : null;
        return g ? '«' + g + '»' : 'шкалы «' + t + '»';
      };
      const settingsButton = (box, metric) => button(box, 'Открыть настройки', () => {
        if (typeof openScaleEd === 'function') openScaleEd(metric.k); else if (typeof go === 'function') go('settings');
      });
      const write = (metric, i, name) => {
        const list = names(metric), old = list[i];
        if (list.some((l, j) => j !== i && clean(l) === clean(name))) { bubble('У ' + of(metric) + ' уже есть подпись «' + name + '».'); return; }
        const next = list.slice(); next[i] = name;
        const receipt = DayChatMarks.setLabels(metric.k, next);
        const box = bubble('У ' + of(metric) + ' подпись «' + old + '» теперь «' + name + '».');
        button(box, 'Отменить', () => {
          try { receipt.undo(); box.textContent = 'Отменено · снова «' + old + '»'; }
          catch (e) { bubble(e.message); }
        });
      };
      // Новое название без кнопок: ответ текстом или голосом, вопрос и новая просьба — не название.
      const askNew = (metric, i) => {
        ask('Как назвать «' + names(metric)[i] + '»? Напиши или продиктуй.', [{name:'Не надо', run:() => bubble('Хорошо, подпись не меняю.')}]);
        pending.flow = true;
        pending.reply = text => {
          const said = clean(text);
          if (w.keep.includes(said)) { pending = null; bubble('Хорошо, подпись не меняю.'); return true; }
          if (!said || said.split(' ').length > 4 || /\?/u.test(text) || w.notName.includes(said.split(' ')[0])) return false;
          pending = null; same(() => write(metric, i, said))(); return true;
        };
      };

      let m = L.reset.exec(spoken);
      if (m) {
        const metric = metricOf(m[1]);
        if (!metric) return false;
        const base = typeof DB_DEFAULTS === 'string' ? JSON.parse(DB_DEFAULTS).metrics?.find(x => x.k === metric.k)?.w : null;
        if (!base) { settingsButton(bubble('У ' + of(metric) + ' нет обычных подписей: это твоя шкала. Подписи меняются в «Настройках».'), metric); return true; }
        if (base.join('|') === (metric.w || []).join('|')) { bubble('У ' + of(metric) + ' и так обычные подписи: ' + base.join(', ') + '.'); return true; }
        ask('Вернуть обычные подписи ' + of(metric) + ': ' + base.join(', ') + '?', [
          {name:'Вернуть', run:same(() => {
            const receipt = DayChatMarks.setLabels(metric.k, base);
            const box = bubble('Подписи ' + of(metric) + ' снова обычные: ' + base.join(', ') + '.');
            button(box, 'Отменить', () => { try { receipt.undo(); box.textContent = 'Отменено · подписи как были'; } catch (e) { bubble(e.message); } });
          })},
          {name:'Не надо', run:() => bubble('Хорошо, подписи не меняю.')}
        ]);
        return true;
      }
      if (L.count.test(spoken) || L.change.test(spoken)) {
        const hit = metricIn(toks);
        if (!hit) return false;
        settingsButton(bubble('Число делений пока меняется только в «Настройках».'), hit.m);
        return true;
      }
      m = L.pick.exec(spoken);
      if (m) {
        const metric = metricOf(m[1]);
        if (!metric) return false;
        ask('Какую подпись поменять?', names(metric).map((label, i) => ({name:label, run:same(() => askNew(metric, i))})));
        return true;
      }

      // Старая подпись, новое название и шкала, если названа.
      let scaleText = null, old = null, name = null;
      m = L.instead.exec(spoken);
      if (m) { scaleText = m[1] || m[4] || null; old = m[2]; name = m[3]; }
      else {
        // «поменяй бодро на средне» — поправка отметки, не подписи: нужно слово «подпись» или «переименуй», «назови».
        if (!toks.some(t => L.verbs.includes(t)) || !toks.some(t => L.word.includes(t) || L.strong.includes(t))) return false;
        let rest = toks.filter(t => !L.verbs.includes(t) && !L.word.includes(t));
        // «у энергии» в любом месте фразы
        for (let i = 0; i < rest.length; i++) {
          if (!L.of.includes(rest[i])) continue;
          for (const n of [2, 1]) {
            const part = rest.slice(i + 1, i + 1 + n);
            if (part.length === n && metricOf(part.join(' '))) { scaleText = part.join(' '); rest = [...rest.slice(0, i), ...rest.slice(i + 1 + n)]; i = rest.length; break; }
          }
        }
        // старая подпись (или «верх», «низ») → [шкала] → [в/на] → новое название
        for (let i = 1; i < rest.length && !old; i++) {
          const head = rest.slice(0, i).join(' ');
          let j = i, sc = scaleText;
          if (!sc && j < rest.length && metricOf(rest[j])) { sc = rest[j]; j++; }
          if (j < rest.length && L.into.includes(rest[j])) j++;
          const tail = rest.slice(j).join(' ');
          if (!tail) continue;
          const pos = L.top.includes(head) ? 'top' : L.bottom.includes(head) ? 'bottom' : null;
          const hasLabel = DB.metrics.some(x => (!sc || x === metricOf(sc)) && names(x).some(l => clean(l) === head));
          if (pos || hasLabel) { old = pos || head; name = tail; scaleText = sc; }
        }
        if (!old) return false;
      }
      const metric = scaleText ? metricOf(scaleText) : null;
      if (scaleText && !metric) return false;
      if (old === 'top' || old === 'bottom') {
        if (!metric) return false;
        const i = old === 'top' ? names(metric).length - 1 : 0;
        same(() => write(metric, i, name))();
        return true;
      }
      const owners = (metric ? [metric] : DB.metrics).filter(x => names(x).some(l => clean(l) === clean(old)));
      if (!owners.length) {
        if (!metric) return false;
        bubble('У ' + of(metric) + ' нет подписи «' + old + '». Подписи: ' + names(metric).join(', ') + '.');
        return true;
      }
      const run = x => same(() => write(x, names(x).findIndex(l => clean(l) === clean(old)), name));
      if (owners.length === 1) { run(owners[0])(); return true; }
      ask('У какой шкалы?', owners.map(x => ({name:x.t, run:run(x)})));
      return true;
    }

    if (labels()) return true;

    /* «Удалить шкалу совсем» (Астамур, 05.12.2026): прошлые отметки не стираем — шкала уходит из всех разделов. */
    function gone() {
      const G = DayScaleWords.scaleGone, T = G.texts;
      const say = (t, name, list = '') => t.replace(/%s/g, name).replace(/%l/g, list);
      const cap = x => x ? x[0].toLocaleUpperCase('ru') + x.slice(1) : x;
      const no = {name:T.no, run:() => bubble(T.keep)};
      let m = G.back.exec(spoken);
      if (m) {
        const metric = metricOf(m[1]);
        if (!metric) return false;
        const free = DB.sections.filter(s => !s.scales?.includes(metric.k));
        if (!free.length) { bubble(say(T.full, metric.t)); return true; }
        ask(say(T.where, metric.t), free.map(s => ({name:s.t, run:same(() => {
          const receipt = DayChatMarks.addScale(s.k, metric.k);
          const box = bubble(say(T.back, metric.t, s.t));
          button(box, 'Отменить', () => { try { receipt.undo(); box.textContent = say(T.backUndone, metric.t, s.t); } catch (e) { bubble(e.message); } });
        })})).concat([no]));
        return true;
      }
      let text = spoken.replace(/[?!.]+$/u, '').trim(), yes = false, how = false, mode = null, rest;
      // «ты можешь / можно …?» — «Да.» и сразу к делу; «хочу …», «как удалить …» — то же действие.
      for (let n = 0; n < 2; n++) {
        const p = G.polite.exec(text) || G.want.exec(text);
        if (p) { yes = yes || G.polite.test(text); text = text.slice(p[0].length); }
      }
      const h = G.howTo.exec(text); if (h) { how = true; text = text.slice(h[0].length); }
      m = G.notNeeded.exec(text) || G.noLonger.exec(text);
      if (m) { mode = 'forever'; rest = m[1] || m[2]; }
      else {
        m = G.verb.exec(text);
        if (!m) return false;
        if (G.hide.test(text)) mode = 'all';
        rest = m[1];
        if (G.screen.test(rest)) { mode = 'all'; rest = rest.replace(G.screen, ''); }
        for (const k of ['all', 'forever', 'withMarks']) if (G[k].test(' ' + rest)) { mode = mode || k; rest = (' ' + rest).replace(G[k], '').trim(); break; }
        if (G.history.test(rest + ' ')) { mode = mode || 'forever'; rest = (rest + ' ').replace(G.history, '').trim(); }
      }
      if (G.tag.test(rest)) { bubble(T.tagHint); return true; }
      if (rest === 'шкалу' || rest === 'шкала' || rest === 'шкалы') rest = 'шкалу ';
      const word = G.word.test(rest + ' ');
      rest = (rest + ' ').replace(G.word, '').trim();
      // «из утра сонливость» — как «сонливость из утра».
      const front = /^(?:из|с|со) (\S+(?: \S+)?) (.+)$/u.exec(rest);
      // «удали из утра сонливость» — дальше как «удали сонливость из утра».
      if (front && sectionOf(front[1]) && metricOf(front[2]) && !mode && !yes && !how) { spoken = text.slice(0, text.length - m[1].length) + (word ? 'шкалу ' : '') + front[2] + ' из ' + front[1]; return false; }
      if (front && sectionOf(front[1]) && metricOf(front[2])) { rest = front[2] + ' из ' + front[1]; }
      const fromM = /^(.*?)\s*(?:^|\s)(?:из|с|со) (.+)$/u.exec(rest);
      const fromSec = fromM ? (G.general.test(fromM[2]) ? 'any' : sectionOf(fromM[2])) : null;
      const pre = yes ? T.yes : '';
      const scaleList = list => list.map(k => DB.metrics.find(x => x.k === k)).filter(Boolean);
      const allScales = () => DB.metrics.filter(x => DB.sections.some(s => s.scales?.includes(x.k)));
      // Шкала не названа: кнопки шкал.
      if (fromM && !fromM[1] && fromSec) {
        if (fromSec === 'any') {
          ask(T.yesWhich, allScales().map(x => ({name:x.t, run:same(() => whereFrom(x))})).concat([no]));
          return true;
        }
        const list = scaleList(fromSec.scales || []);
        if (!list.length) { bubble(say(T.sectionEmpty, '', fromSec.t)); return true; }
        ask(pre + say(T.whichFrom, '', fromSec.t), list.map(x => ({name:x.t, run:same(() => dropOne(x, fromSec))})).concat([no]));
        return true;
      }
      if (!rest && (word || mode || how || yes)) {
        ask(how ? T.whichHow : pre + T.which, allScales().map(x => ({name:x.t, run:same(() => act(x, 'forever', ''))})).concat([no]));
        return true;
      }
      if (!mode && !word && !yes && !how) return false;
      // «… из утра» с названием — убрать из одного раздела, как раньше.
      if (!mode && fromM && fromSec && fromSec !== 'any') {
        const x = metricOf(fromM[1]);
        if (x && (yes || how || front)) { dropOne(x, fromSec); return true; }
        return false;
      }
      if (!mode && fromM && fromSec === 'any') { const x = metricOf(fromM[1]); if (x) { whereFrom(x); return true; } }
      const metric = metricOf(rest);
      if (!metric) {
        if (!word || !rest) return false;
        bubble(say(T.none, cap(rest)));
        return true;
      }
      act(metric, mode || ((yes || how) ? 'forever' : null), pre);
      return true;

      function dropOne(x, s) {
        if (!s.scales?.includes(x.k)) { bubble('Шкалы «' + x.t + '» в «' + s.t + '» нет.'); return; }
        const receipt = DayChatMarks.dropScale(s.k, x.k);
        const box = bubble(say(T.sectionDone, x.t, s.t));
        button(box, 'Отменить', () => { try { receipt.undo(); box.textContent = say(T.sectionUndone, x.t, s.t); } catch (e) { bubble(e.message); } });
      }
      function whereFrom(x) {
        const secs = DB.sections.filter(s => s.scales?.includes(x.k));
        ask(say(T.fromWhere, x.t), secs.map(s => ({name:s.t, run:same(() => dropOne(x, s))}))
          .concat([{name:T.fromAll, run:same(() => act(x, 'all', ''))}, no]));
      }
    }
    function act(metric, mode, pre) {
      const G = DayScaleWords.scaleGone, T = G.texts;
      const say = (t, name, list = '') => t.replace(/%s/g, name).replace(/%l/g, list);
      const no = {name:T.no, run:() => bubble(T.keep)};
      if (!DB.sections.some(s => s.scales?.includes(metric.k))) { bubble(say(T.nowhere, metric.t)); return true; }
      const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c;
      const n3 = (n, forms) => n + ' ' + plural(n, ...forms);
      const drop = () => {
        const receipt = DayChatMarks.dropScaleAll(metric.k), list = receipt.from.join(', ');
        const box = bubble(say(T.done, metric.t, list));
        button(box, 'Отменить', () => { try { receipt.undo(); box.textContent = say(T.undone, metric.t, list); } catch (e) { bubble(e.message); } });
      };
      // Удалить с историей: шкала уходит из разделов и все её отметки стираются; одна «Отменить» возвращает всё.
      const dropAll = () => {
        const first = DayChatMarks.dropScaleAll(metric.k);
        let second;
        try { second = DayChatMarks.eraseScaleHistory(metric.k); } catch (e) { first.undo(); throw e; }
        const k = second.count, done = n3(k, ['отметка', 'отметки', 'отметок']) + (k % 10 === 1 && k % 100 !== 11 ? ' удалена' : ' удалены');
        const box = bubble(say(T.erased, metric.t).replace('%n', done));
        button(box, 'Отменить', () => { try { second.undo(); first.undo(); box.textContent = say(T.eraseUndone, metric.t); } catch (e) { bubble(e.message); } });
      };
      // Один вопрос, два варианта: убрать с экрана или удалить с историей (Астамур, 05.12.2026).
      const askHow = (extra = []) => {
        const h = DayChatMarks.scaleHistory(metric.k);
        if (!h.count) { ask(pre + say(T.howNone, metric.t), [...extra, {name:T.screen, run:same(drop)}, no]); return; }
        const marks = n3(h.count, ['отметка', 'отметки', 'отметок']);
        const one = h.count === 1, days = n3(h.days.length, ['день', 'дня', 'дней']);
        const lines = [
          T.howScreen.replace('а %n останутся', one ? 'а её отметка останется' : 'а ' + n3(h.count, ['прошлая отметка', 'прошлые отметки', 'прошлых отметок']) + ' останутся'),
          (one ? T.howErase.replace('все %n за %d пропадут', 'её отметка пропадёт').replace('не будут', 'не будет') : T.howErase.replace('%n', marks).replace('%d', days)) +
            (h.locked.length ? T.locked.replace('%d', h.locked.length) : '')];
        ask(pre + say(T.how, metric.t), [...extra, {name:T.screen, run:same(drop)}, {name:T.withHistory, run:same(dropAll)}, no], lines);
      };
      if (mode === 'all') { same(drop)(); return true; }
      if (mode === 'forever' || mode === 'withMarks') { askHow(); return true; }
      // «удали шкалу сонливость» без раздела: есть отметка сегодня — ещё кнопка «Удалить сегодняшнюю отметку».
      const today = DayChatMarks.marksOf(date, metric.k).length ? [{name:T.today, run:same(() => { if (!editPhrase('удали ' + clean(metric.t))) bubble('Не нашёл отметку. Ничего не удалил.'); })}] : [];
      askHow(today);
      return true;
    }
    if (gone()) return true;

    let m = w.scalesAsk.exec(spoken);
    if (m) {
      const s = sectionOf(m[1]);
      if (!s) return false;
      const names = (s.scales || []).map(k => DB.metrics.find(x => x.k === k)?.t).filter(Boolean);
      bubble('В «' + s.t + '»: ' + (names.length ? names.join(', ') : 'шкал нет') + '.' + (s.tags?.length ? ' Теги: ' + s.tags.join(', ') + '.' : ''));
      return true;
    }
    m = w.labelsAsk.exec(spoken);
    if (m) {
      const metric = metricOf(m[1]);
      if (!metric) return false;
      bubble(metric.t + ': ' + DaySpeech.choices(metric).map(o => o.label).join(', ') + '.');
      return true;
    }

    const verb = w.rename.find(v => spoken === v || spoken.startsWith(v + ' '));
    if (verb) {
      const {kind, rest} = lead(spoken.slice(verb.length).trim(), [...w.scale, ...w.tag, ...w.section]);
      const resolve = text => {
        if (w.section.includes(kind)) { const s = sectionOf(text); return s && {section:s}; }
        const metric = !w.tag.includes(kind) && metricOf(text);
        if (metric) return {metric};
        const tag = !w.scale.includes(kind) && tagOf(text);
        if (tag) return {tag};
        const s = !kind && sectionOf(text);
        return s ? {section:s} : null;
      };
      const toks = rest.split(' ').filter(Boolean);
      let found = null;
      for (let i = 1; i <= toks.length && !found; i++) {
        const right = toks.slice(i);
        if (right.length && !w.into.includes(right[0])) continue;
        const target = resolve(toks.slice(0, i).join(' '));
        if (target) found = {target, name:right.slice(1).join(' ')};
      }
      if (!found) return false;
      const {target} = found;
      if (target.section) {
        const box = bubble('Раздел переименовать пока не умею. Это в «Настройки» → «Разделы дня».');
        button(box, 'Открыть настройки', () => { if (globalThis.DayGuide && DayGuide.show('name')) return; if (typeof go === 'function') go('sections'); });
        return true;
      }
      const what = target.metric ? 'шкалу «' + target.metric.t + '»' : 'тег «' + target.tag + '»';
      const rename = name => {
        const t = name[0].toLocaleUpperCase('ru') + name.slice(1);
        const clash = DB.metrics.some(x => clean(x.t) === clean(t)) ? 'Шкала' : allTags().some(x => clean(x) === clean(t)) ? 'Тег' : null;
        if (clash) { askName(clash + ' «' + t + '» уже есть. Как назвать иначе?'); return; }
        const old = target.metric ? target.metric.t : target.tag;
        const receipt = target.metric ? DayChatMarks.renameMetric(target.metric.k, t) : DayChatMarks.renameTag(target.tag, t);
        const box = bubble(target.metric ? 'Шкала «' + old + '» теперь «' + t + '». Отметки остались.' : 'Тег «' + old + '» теперь «' + t + '». Отметки перенесены.');
        button(box, 'Отменить', () => {
          try { receipt.undo(); box.textContent = 'Отменено · снова «' + old + '»'; }
          catch (e) { bubble(e.message); }
        });
      };
      // Без нового названия — спросить; ответ текстом или голосом.
      function askName(prompt) {
        ask(prompt, [{name:'Не надо', run:() => bubble('Хорошо, название не меняю.')}]);
        pending.flow = true;
        pending.reply = text => {
          const said = clean(text);
          if (w.keep.includes(said)) { pending = null; bubble('Хорошо, название не меняю.'); return true; }
          if (!said || said.split(' ').length > 4 || /\?/u.test(text) || w.notName.includes(said.split(' ')[0])) return false;
          pending = null; same(() => rename(said))(); return true;
        };
      }
      if (!found.name) { askName('Как назвать ' + what + '? Напиши или продиктуй.'); return true; }
      rename(found.name);
      return true;
    }

    const rm = w.remove.find(v => spoken.startsWith(v + ' '));
    if (!rm) return false;
    const toks = spoken.slice(rm.length + 1).split(' ');
    let at = -1, section = null;
    for (let i = toks.length - 2; i >= 1 && !section; i--) {
      if (w.from.includes(toks[i])) { section = sectionOf(toks.slice(i + 1).join(' ')); at = i; }
    }
    if (!section) return false;
    const {kind, rest} = lead(toks.slice(0, at).join(' '), [...w.scale, ...w.tag]);
    const metric = !w.tag.includes(kind) ? metricOf(rest) : null;
    const tag = !metric && !w.scale.includes(kind) ? tagOf(rest, section.tags || []) : null;
    const no = {name:'Не надо', run:() => bubble('Хорошо, ничего не меняю.')};
    if (metric) {
      if (!section.scales?.includes(metric.k)) { bubble('Шкалы «' + metric.t + '» в «' + section.t + '» нет.'); return true; }
      const drop = () => {
        const receipt = DayChatMarks.dropScale(section.k, metric.k);
        const box = bubble('Шкала «' + metric.t + '» убрана из «' + section.t + '». Прошлые отметки остались.');
        button(box, 'Отменить', () => {
          try { receipt.undo(); box.textContent = 'Отменено · шкала «' + metric.t + '» снова в «' + section.t + '»'; }
          catch (e) { bubble(e.message); }
        });
      };
      if (kind) { drop(); return true; }
      const marked = DayChatMarks.marksOf(date, metric.k).some(x => x.section.k === section.k);
      if (!marked) {
        ask('Сегодня отметки «' + metric.t + '» нет. Убрать шкалу из «' + section.t + '»?', [{name:'Убрать из «' + section.t + '»', run:same(drop)}, no]);
        return true;
      }
      ask('Убрать сегодняшнюю отметку или саму шкалу из «' + section.t + '»?', [
        {name:'Удалить отметку', run:same(() => { if (!editPhrase('удали ' + clean(metric.t) + ' ' + (section.w || clean(section.t)))) bubble('Не нашёл отметку. Ничего не удалил.'); })},
        {name:'Убрать шкалу', run:same(drop)}, no]);
      return true;
    }
    if (!tag) {
      if (w.tag.includes(kind)) { bubble('Тега «' + rest + '» в «' + section.t + '» нет.'); return true; }
      return false;
    }
    const drop = () => {
      const receipt = DayChatMarks.dropTag(section.k, tag);
      const box = bubble('Тег «' + tag + '» убран из «' + section.t + '». Прошлые отметки остались.');
      button(box, 'Отменить', () => {
        try { receipt.undo(); box.textContent = 'Отменено · тег «' + tag + '» снова в «' + section.t + '»'; }
        catch (e) { bubble(e.message); }
      });
    };
    if (kind) { drop(); return true; }
    const row = DayChatMarks.tagsOf(date).find(r => r.section.k === section.k && r.tag === tag);
    if (!row) {
      ask('Сегодня тег «' + tag + '» не отмечен. Убрать его из «' + section.t + '»?', [{name:'Убрать из «' + section.t + '»', run:same(drop)}, no]);
      return true;
    }
    ask('Снять сегодняшнюю отметку или убрать тег из «' + section.t + '»?', [
      {name:'Снять отметку', run:same(() => {
        const receipt = DayChatMarks.removeTag(date, row);
        const box = bubble('Снято · ' + ruDate(date));
        const line = document.createElement('strong'); line.textContent = section.t + ' → ' + tag; box.append(line);
        undoButton(box, [receipt], 'Отменено · ' + ruDate(date));
      })},
      {name:'Убрать тег', run:same(drop)}, no]);
    return true;
  }

  // «добавь энергию в утро», «добавь сюда фокус»: готовая шкала встаёт в раздел без отметки (Астамур, 03.12.2026).
  function scaleAdd(answer) {
    const w = DayScaleWords.scaleAdd, spoken = DaySpeech.clean(answer);
    const verb = w.verbs.find(v => spoken.startsWith(v + ' '));
    if (!verb) return false;
    const date = home?.date || todayISO(), sections = DayChatMarks.sections(date);
    const routed = DaySpeech.target(DaySpeech.without(spoken.slice(verb.length), w.extra), sections, DayScaleWords);
    const rest = DaySpeech.clean(routed.text || '');
    const metric = DB.metrics.find(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(n => DaySpeech.clean(n) === rest));
    if (!metric || routed.targets.length > 1) return false;
    const section = routed.targets[0] || (home?.key ? sections.find(s => s.k === home.key) : null);
    const put = s => {
      if (s.scales?.includes(metric.k)) { bubble('Шкала «' + metric.t + '» уже есть в разделе «' + s.t + '».'); return; }
      const added = DayChatMarks.addScale(s.k, metric.k);
      const box = bubble('Шкала «' + metric.t + '» добавлена в «' + s.t + '».');
      button(box, 'Отменить', () => {
        try { added.undo(); box.textContent = 'Отменено · шкала «' + metric.t + '» убрана из раздела «' + s.t + '»'; }
        catch (e) { bubble(e.message); }
      });
    };
    if (section) { put(section); return true; }
    const free = sections.filter(s => !s.scales?.includes(metric.k));
    if (!free.length) { bubble(w.full.replace('%s', metric.t)); processPhrase(metric.t); return true; }
    ask('В какой раздел добавить шкалу «' + metric.t + '»?', free.map(s => ({name:s.t, run:() => put(s)})));
    return true;
  }

  // «от нуля до пяти», «с 1 до 10», «до семи» (от нуля), «от середины» — любое число до 10.
  function readScaleRange(text) {
    const w = DayScaleWords.newScale;
    const said = DaySpeech.clean(text).replace(/[−–—]/gu, '-');
    if (w.sayMiddle.some(x => DaySpeech.has(said, x))) return [-2, 2];
    const num = x => /^\d+$/u.test(x) ? +x : w.numbers[x];
    const m = said.match(/^(?:(?:от|с)\s+(\S+)\s+)?до\s+(\S+)$/u) || said.match(/^(\S+)\s*-\s*(\S+)$/u);
    if (!m) return null;
    const lo = m[1] == null ? 0 : num(m[1]), hi = num(m[2]);
    if (!(lo === 0 || lo === 1) || !Number.isInteger(hi) || hi > 10 || hi <= lo) return null;
    return [lo, hi];
  }

  // Шаг 2 (Астамур, 03.12.2026): шкалы нет совсем — создать её по шагам, на тех же настройках, что окно «Новая шкала».
  function newScale(answer) {
    const w = DayScaleWords.newScale, spoken = DaySpeech.clean(answer);
    const command = w.commands.find(c => spoken.startsWith(c + ' '));
    if (!command || /[?]/u.test(answer)) return false;
    let rest = spoken.slice(command.length).trim();
    if (Object.values(DayScaleWords.dates).flat().some(d => DaySpeech.has(rest, d)) || DayScaleWords.blocked.test(rest)) return false;
    const date = home?.date || todayISO(), sections = DayChatMarks.sections(date);
    const routed = DaySpeech.target(rest, sections, DayScaleWords);
    if (routed.targets.length > 1) return false;
    rest = DaySpeech.clean(routed.text || '');
    let value = null, range = null;
    const spanned = rest.match(w.range);
    if (spanned) { range = readScaleRange(spanned[1]); if (!range) return false; rest = rest.slice(0, spanned.index).trim(); }
    const number = range ? null : rest.match(w.value);
    if (number) { value = {number:+number[1]}; rest = rest.slice(0, number.index).trim(); }
    else {
      const words = rest.split(' '), last = words.at(-1);
      const degree = DayScaleWords.degreeForms.find(forms => forms.includes(last));
      if (degree && words.length > 1) { value = {word:degree[0]}; rest = words.slice(0, -1).join(' '); }
    }
    const named = w.named.some(n => command.includes(n));
    if (!rest || rest.split(' ').length > 3) return false;
    // Без отметки и без слова «шкала» — только если такого тега нет: тогда развилка «тег или шкала».
    if (!named && !value) {
      if (w.noTag.test(rest)) return false;
      const tag = DayTagSpeech.parse(answer, DayChatMarks.sections(home?.date || todayISO()), DayChatMarks.current());
      if (tag && !tag.unknown) return false;
    }
    // Слово из словаря («сна», «настроения») — его обычное название, если такой шкалы у человека нет (07.12.2026).
    const known = DayScaleWords.knownScales.find(k => [k.name, ...k.aliases].some(n => DaySpeech.clean(n) === rest));
    if (known) rest = DaySpeech.clean(known.name);
    // Своё человека важнее: шкала, тег или счётчик с таким словом — не новая шкала.
    const hit = n => { const x = DaySpeech.clean(n); return x && (DaySpeech.has(rest, x) || DaySpeech.has(x, rest)); };
    const mine = DB.metrics.find(m => [m.t, ...(DayScaleWords.metrics[m.k] || [])].some(hit));
    // «создай шкалу энергия», а «Энергия» уже есть — сказать и предложить отметить (07.12.2026).
    if (mine && named && !value && !range) { bubble('Шкала «' + mine.t + '» у тебя уже есть.'); return false; }
    // Со словом «шкала» тег мешает, только если его название целиком во фразе: тег «Дневной сон» не мешает шкале «Сон».
    const whole = n => { const x = DaySpeech.clean(n); return x && DaySpeech.has(rest, x); };
    // Без слова «шкала» слово из словаря («отметь настроение: нет сил») — прежний ответ, не новая шкала.
    if (!named && DayScaleWords.knownScales.some(k => [k.name, ...k.aliases].some(hit))) return false;
    if (mine || (DB.tags || []).some(named ? whole : hit) || DayChatMarks.counters().map(c => c.t).some(hit)) return false;
    const message = DayChatMarks.available(date);
    if (message) { bubble(message + ' Фраза осталась в чате.'); return true; }
    const words = rest.split(' ');
    const adjective = words.map(x => w.accusative.find(([from]) => x.endsWith(from)));
    const nominative = words.map((x, i) => {
      const a = adjective[i];
      if (a) return x.slice(0, -a[0].length) + a[1];
      const n = (i > 0 && adjective[i - 1]) || words.length === 1 ? w.nounAccusative.find(([from]) => x.endsWith(from) && x.length > 3) : null;
      return n ? x.slice(0, -n[0].length) + n[1] : x;
    }).join(' ');
    const name = nominative[0].toLocaleUpperCase('ru') + nominative.slice(1);
    const section = routed.targets[0] || (home?.key ? sections.find(s => s.k === home.key) : null);
    createFlow({name, value, range, date, section, original:answer, asked:w.create.some(x => command.includes(x)), scaleFirst:named || !!value || !!range, tagAllowed:!named && !range});
    return true;
  }

  // Создать новую отметку из чата — сценарий Астамура (03.12.2026), живыми словами на «ты»:
  // не нашёл → шкала или просто отметка → с чего и до скольки → подписи по порядку → в какие разделы → отметка.
  function createFlow(plan) {
    const w = DayScaleWords.newScale, owner = DayData.account.current()?.uid, spec = {t:plan.name, kind:'step', good:'more'};
    const same = run => () => {
      if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
      run();
    };
    const no = {name:w.no, run:() => bubble('Хорошо, фраза осталась в чате.')};
    // Ответили «чуть не так» — тот же вопрос с подсказкой, второй раз — отпускаем (Астамур, 03.12.2026).
    // Шаги диалога по порядку: «Назад» кнопкой или словом возвращает на прошлый шаг (отчёт проверки, 09.12.2026).
    const trail = [];
    let ranged = false;
    function back() {
      trail.pop();
      const previous = trail.pop();
      pending = null;
      if (previous) previous(); else no.run();
    }
    // «нет, пять», «нет, от нуля до десяти» после выбора делений — поправить деления и спросить дальше заново.
    function correctRange(said) {
      const m = said.match(w.correction);
      if (!m || !ranged) return false;
      const n = /^\d+$/u.test(m[1]) ? +m[1] : w.numbers[m[1]];
      const lo = spec.lo ?? 0;
      const range = readRange(m[1]) || (Number.isInteger(n) && n > lo && n <= 10 ? [lo, n] : null);
      if (!range) return false;
      while (trail.length && trail.at(-1).kind !== 'range') trail.pop();
      pending = null; spec.lo = range[0]; spec.hi = range[1];
      bubble('Хорошо, от ' + String(spec.lo).replace('-', '−') + ' до ' + spec.hi + '.');
      askLabels();
      return true;
    }
    function step(prompt, options, hint, read = null, missed = 0, kind = '') {
      const again = () => step(prompt, options, hint, read, 0, kind);
      again.kind = kind;
      if (!missed) trail.push(again);
      const shown = trail.length > 1 ? options.filter(o => o !== no).concat([{name:w.back, run:back}], options.includes(no) ? [no] : []) : options;
      ask(prompt, shown);
      pending.flow = true;
      pending.reply = text => {
        const said = DaySpeech.clean(text);
        const hit = shown.find(o => DaySpeech.clean(o.name) === said);
        if (hit) { pending = null; hit.run(); return true; }
        if (trail.length > 1 && w.sayBack.includes(said)) { back(); return true; }
        if (correctRange(said)) return true;
        // Новая просьба создать («создай шкалу сон») посреди вопроса — разбираем её заново, без «Не понял»
        // и до разбора ответа: команда не становится названием или подписью (09.12.2026).
        if (w.commands.some(c => c.includes('шкал') && said.startsWith(c + ' '))) { pending = null; return false; }
        if (read && read(text)) return true;
        if (missed >= 1) return false;
        step(hint + ' ' + prompt, options, hint, read, missed + 1, kind);
        return true;
      };
    }
    // Название уже спросили в начале (фраза без зацепки) — второй раз не спрашиваем.
    const named = !plan.name;
    const toTag = () => plan.section ? makeTag(plan.section) : askTagSection();
    const scale = {name:w.kinds.scale, run:same(() => named ? askRange() : askName('шкалу', askRange))};
    const tag = {name:w.kinds.tag, run:same(() => named ? toTag() : askName('отметку', toTag))};
    // Название не пропускаем молча (Астамур, 03.12.2026): «Как назовём? Скажи название».
    function askName(what, then) {
      const keep = {name:'Оставить «' + spec.t + '»', run:same(then)};
      const prompt = spec.t ? 'Как назовём ' + what + '? Предлагаю «' + spec.t + '». Напиши или продиктуй своё название, или оставь это.' :
        'Как назовём ' + what + '? Напиши или продиктуй название.';
      step(prompt, spec.t ? [keep, no] : [no], 'Не понял.', text => {
        const said = DaySpeech.clean(text);
        if (spec.t && ['да','оставь','так','так и назови','пусть так'].includes(said)) { pending = null; then(); return true; }
        if (w.sayNo.includes(said)) { pending = null; no.run(); return true; }
        let t = text.trim().replace(/^(?:назови|название|пусть будет|давай)\s+/iu, '').replace(/^[«"]|[»"]$/gu, '').trim();
        if (!t || t.split(/\s+/u).length > 4) return false;
        t = t[0].toLocaleUpperCase('ru') + t.slice(1);
        if (DB.metrics.some(m => String(m.t).trim().toLowerCase() === t.toLowerCase()) || (DB.tags || []).some(x => x.toLowerCase() === t.toLowerCase())) {
          pending = null; bubble('«' + t + '» у тебя уже есть.'); askName(what, then); return true;
        }
        pending = null; spec.t = t; plan.name = t; then(); return true;
      });
    }
    const kinds = !plan.tagAllowed ? [scale] : plan.scaleFirst ? [scale, tag] : [tag, scale];
    // Формула реплики (Астамур, 03.12.2026): есть такие возможности → предлагаю так → скажи или выбери.
    const note = {name:w.note, run:same(() => DayChatText.handle('Запиши в заметку дня ' + plan.date + ': ' + plan.original, ask, bubble, null, null, button))};
    const offer = !plan.tagAllowed ? 'Можно создать шкалу «' + plan.name + '», она покажет, насколько сильно. Создать? Скажи «да» или выбери.' :
      'Можно создать новую отметку «' + plan.name + '»: шкалу — насколько сильно, или просто отметку — было или нет. Предлагаю ' +
      (plan.scaleFirst ? 'шкалу' : 'просто отметку') + '. Скажи «шкала» или «отметка», или выбери.';
    const offerKinds = (intro, text) => step(intro + text, kinds.concat(named ? [no] : [note, no]),
      'Не понял.', text => {
        const said = DaySpeech.clean(text);
        const pick = w.sayScale.includes(said) || (!plan.tagAllowed && said === 'да') ? scale : plan.tagAllowed && w.sayTag.includes(said) ? tag :
          !named && w.sayNote.includes(said) ? note : w.sayNo.includes(said) ? no : null;
        if (!pick) return false;
        pending = null; pick.run(); return true;
      });
    // «хочу отмечать, когда пью витамины»: вид уже выбран — сразу раздел, тег не ставим (10.12.2026).
    if (plan.only === 'tag') { if (plan.section) same(() => makeTag(plan.section))(); else askTagSection(); }
    else if (named) askName('новую отметку', () => offerKinds('', '«' + plan.name + '» можно сделать шкалой — насколько сильно, или просто отметкой — было или нет. ' +
      'Предлагаю просто отметку. Скажи «шкала» или «отметка», или выбери.'));
    // «добавь шкалу сон»: название сказано, шкала попрошена — сразу деления, коротко (отчёт проверки, 09.12.2026).
    else if (plan.asked && !plan.tagAllowed) askRange(w.start.replace('%s', plan.name) + ' ');
    // Сам попросил создать («создай шкалу сон») — без «не нашёл».
    else offerKinds(ruDate(plan.date) + ' · ' + (plan.asked ? '' : 'Не нашёл, где это отметить. '), offer);
    function askTagSection() {
      ask(plan.only === 'tag' ? DayScaleWords.wish.askSection : 'В какой раздел её добавить?', DayChatMarks.sections(plan.date).map(s => ({name:s.t, run:same(() => makeTag(s))})).concat([plan.only === 'tag' ? {name:DayScaleWords.wish.no, run:() => bubble(DayScaleWords.wish.dropped)} : no]));
    }
    function makeTag(target) {
      const made = DayChatMarks.createTag(target.k, plan.name);
      const section = DB.sections.find(s => s.k === target.k);
      let marked;
      if (plan.noMark) {
        const made0 = bubble(DayScaleWords.wish.madeTag.replace('%s', made.tag).replace('%s', section.t).replace('%s', made.tag.toLocaleLowerCase('ru')));
        button(made0, 'Отменить', () => {
          try { made.undo(); made0.textContent = 'Отменено · тег «' + made.tag + '» убран из «' + section.t + '»'; }
          catch (e) { bubble(e.message); }
        });
        return;
      }
      try { marked = DayChatMarks.saveTags(plan.date, [{section, tag:made.tag}]); }
      catch (e) { made.undo(); throw e; }
      const box = bubble('Отметка «' + made.tag + '» добавлена в «' + section.t + '» и поставлена · ' + ruDate(plan.date));
      button(box, 'Отменить', () => {
        try { marked.undo?.(); made.undo(); box.textContent = 'Отменено · отметка «' + made.tag + '» убрана из «' + section.t + '»'; }
        catch (e) { bubble(e.message); }
      });
    }
    function askRange(intro = '') {
      ranged = true;
      if (plan.range) { spec.lo = plan.range[0]; spec.hi = plan.range[1]; askLabels(intro); return; }
      step(intro ? intro + w.rangeShort : 'Шкала может начинаться с 0, с 1 или с середины. Предлагаю от 0 до 5. Скажи, например, «от нуля до пяти», или выбери.',
        w.ranges.map(([name, lo, hi]) => ({name, run:same(() => { spec.lo = lo; spec.hi = hi; askLabels(); })})).concat([no]),
        'Не понял.', text => {
          const range = readRange(text);
          if (!range) return false;
          pending = null; spec.lo = range[0]; spec.hi = range[1]; askLabels(); return true;
        }, 0, 'range');
    }
    function askLabels(intro = '') {
      delete spec.words;
      const example = spec.lo === 0 ? '«0 не болит, 1 чуть-чуть, 2 терпимо…»' : spec.lo < 0 ? '«−2 очень плохо, −1 плохо, 0 нормально…»' : '«1 чуть-чуть, 2 терпимо, 3 мешает…»';
      step(intro + 'Каждое деление можно подписать словами, например: ' + example + '. Перечисли свои по порядку через запятую или оставь цифры.', [{name:w.keepNumbers, run:same(askSections)}, no],
        'Не понял.', text => {
          if (w.sayKeep.includes(DaySpeech.clean(text))) { pending = null; askSections(); return true; }
          const words = readLabels(text);
          if (!words) return false;
          pending = null;
          if (Array.isArray(words)) fitLabels(words); else { spec.words = words; askSections(); }
          return true;
        });
    }
    // Подписей меньше или больше, чем делений (Астамур, 03.12.2026): попросить назвать ещё или выбрать, какую убрать.
    function fitLabels(list) {
      const n = spec.hi - spec.lo + 1, span = ' (от ' + String(spec.lo).replace('-', '−') + ' до ' + spec.hi + ')';
      const save = () => { spec.words = Object.fromEntries(list.slice(0, n).map((x, i) => [spec.lo + i, x])); askSections(); };
      if (list.length === n) { save(); return; }
      if (list.length > n) {
        step('Подписей ' + list.length + ', а делений ' + n + span + '. Какую подпись убрать? Скажи или выбери.',
          list.map((x, i) => ({name:x, run:same(() => fitLabels(list.filter((_, j) => j !== i)))})).concat([no]), 'Не понял.');
        return;
      }
      const left = Array.from({length:n - list.length}, (_, i) => String(spec.lo + list.length + i).replace('-', '−'));
      const one = left.length === 1;
      step('Делений ' + n + span + ', а подписей ' + list.length + '. Назови ещё ' + (one ? 'одну, для ' + left[0] : left.length + ', для ' + left.join(', ')) +
        ', или оставь там ' + (one ? 'цифру' : 'цифры') + '.', [{name:one ? w.keepNumber : w.keepNumbers, run:same(save)}, no], 'Не понял.', text => {
          if (w.sayKeep.includes(DaySpeech.clean(text))) { pending = null; save(); return true; }
          const more = text.split(/[,;\n]+/u).map(x => x.trim().slice(0, 28)).filter(Boolean);
          if (!more.length || more.some(x => x.split(/\s+/u).length > 5)) return false;
          pending = null; fitLabels(list.concat(more)); return true;
        });
    }
    const readRange = readScaleRange;
    // «0 не болит, 1 чуть-чуть, 2 терпимо» или просто «не болит, чуть-чуть, терпимо» — по порядку с начала шкалы.
    function readLabels(text) {
      const parts = text.split(/[,;\n]+/u).map(x => x.trim()).filter(Boolean);
      if (parts.length < 2) return null;
      // Без чисел — подписи по порядку: число подписей сверяем с делениями.
      if (!parts.some(part => part.match(w.labelItem)?.[2])) return parts.map(x => x.slice(0, 28));
      const words = {};
      parts.forEach((part, i) => {
        const m = part.match(w.labelItem);
        const v = m && m[2] ? +m[1].replace('−', '-') : spec.lo + i;
        const word = (m && m[2] ? m[2] : part).trim().slice(0, 28);
        if (v >= spec.lo && v <= spec.hi && word) words[v] = word;
      });
      return Object.keys(words).length ? words : null;
    }
    function askSections() {
      const all = DayChatMarks.sections(plan.date);
      const options = [];
      if (plan.section) options.push({name:'Только в «' + plan.section.t + '»', run:same(() => create([plan.section]))});
      options.push({name:'Во все разделы', run:same(() => create(all))});
      if (plan.section) options.push({name:'Другой раздел', run:same(() => ask('В какой раздел?', all.map(s => ({name:s.t, run:same(() => create([s]))})).concat([no])))});
      else options.push(...all.map(s => ({name:'Только в «' + s.t + '»', run:same(() => create([s]))})));
      const offerWhere = plan.section ? 'Шкалу можно добавить только в «' + plan.section.t + '» или во все разделы. Предлагаю только в «' + plan.section.t + '». Скажи «только тут», «во все» или выбери.' :
        'Шкалу можно добавить в один раздел или во все. Скажи «во все» или выбери раздел.';
      step(offerWhere, options.concat([no]), 'Не понял.', text => {
        const said = DaySpeech.clean(text);
        const pick = w.sayAll.includes(said) ? options.find(o => o.name === 'Во все разделы') :
          plan.section && w.sayHere.includes(said) ? options[0] : w.sayNo.includes(said) ? no :
          options.find(o => DaySpeech.has(said, DaySpeech.clean(o.name.replace(/^Только в /u, '').replace(/[«»]/gu, ''))));
        if (!pick) return false;
        pending = null; pick.run(); return true;
      });
    }
    function create(targets) {
      const first = plan.section && targets.some(s => s.k === plan.section.k) ? plan.section : targets[0];
      const made = DayChatMarks.createScale(first.k, spec);
      const extra = [];
      try { for (const s of targets) if (s.k !== first.k) extra.push(DayChatMarks.addScale(s.k, made.metric.k)); }
      catch (e) { extra.reverse().forEach(x => x.undo()); made.undo(); throw e; }
      if (spec.words) {
        made.metric.w = made.metric.w.map((x, i) => spec.words[spec.lo + i] || x);
        saveNow();
      }
      const undoAll = {metric:made.metric, undo() { for (const x of [...extra].reverse()) x.undo(); made.undo(); }};
      const section = DB.sections.find(s => s.k === first.k);
      const names = targets.length === DayChatMarks.sections(plan.date).length ? 'во всех разделах' : 'в ' + targets.map(s => '«' + s.t + '»').join(', ');
      const text = 'Готово, «' + made.metric.t + '» есть ' + names + '. Изменить можно на странице «Настройки», в разделе «Разделы дня».';
      const options = DaySpeech.choices(made.metric);
      const said = plan.value?.number != null ? options.filter(o => o.value === plan.value.number) :
        plan.value?.word ? options.filter(o => DaySpeech.clean(o.label) === plan.value.word) : [];
      // Отметка — туда, где человек её увидит (09.12.2026): один раздел — называем его; несколько — сначала спросить раздел.
      if (targets.length > 1 && said.length !== 1) {
        const box = bubble(text);
        button(box, 'Отменить', () => { try { undoAll.undo(); box.textContent = 'Отменено · шкалы «' + made.metric.t + '» больше нет'; } catch (e) { bubble(e.message); } });
        ask(made.metric.t + ' — ' + targets.map(s => s.w || s.t).join(' или ') + '?', targets.map(s => ({name:s.t, run:same(() => {
          const live = DB.sections.find(x => x.k === s.k) || s;
          choose({date:plan.date, section:live, valuePrompt:ruDate(plan.date) + ' · ' + live.t + '. Как отметить шкалу «' + made.metric.t + '»?'}, [{options, needsValue:true}]);
        })})).concat([{name:'Пропустить', run:() => bubble('Отметка пропущена.')}]));
        return;
      }
      const context = {date:plan.date, section, added:undoAll, addedText:text, addedNote:text, links:true, valuePrompt:'Отметим в «' + section.t + '»? Скажи или выбери.'};
      if (said.length === 1) { choose(context, [{options:said}]); return; }
      choose(context, [{options, needsValue:true}]);
    }
  }

  /* MORE_API — функции чата для модулей day-bot/more-*.js (19.12.2026). Модули дописывают сюда строки вида MORE_API.имя = выражение; */
  const MORE_API = {bubble, ask, button, undoButton, submit: raw => submit(raw, null, true),
    // Нажатие, записанное прошлой фразой без названного времени: «кофе был час назад» может быть о нём (29.12.2026).
    justTap(counter, date) { const item = lastSaved, same = tapSame === item; tapSame = null; return item?.kind === 'tap' && item.counter.k === counter.k && item.date === date && (same || !item.named && turn - savedTurn <= 1) && fresh(item) ? item.ids : null; },
    own(box, key) { box.dcOwn = turn; box.dcKey = key; return box; },
    // День, в который пишет чат: страница, с которой он открыт, а «сегодня» словом — сегодня.
    day:(said = '') => DaySpeech.dateHints(said, DayScaleWords).includes('today') ? todayISO() : home?.date || todayISO(),
    // дорога (guide.js) идёт дальше без слов человека: прежний вопрос закрыт, его пилюли гаснут
    settle(){pending = null; turn++; thread.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });}};
  /* MORE_API: дописывать ниже */
  MORE_API.period = text => periodAsk(text, 'read');
  /* Живая речь (day-bot/live.js, карта ситуаций, Астамур 23.12.2026: «исправляй, и ты можешь это без меня делать»). Модуль узнаёт
     вопрос, просьбу или замечание, которые бот предлагал записать в дневник, и отвечает; чаще всего — той же просьбой в словах,
     которые бот уже понимал (submit с again: блокноты и сам live.js второй раз не спрашиваются). Здесь — всё, что ему нужно от чата. */
  const liveMemo = {};   // «лёг в час» до «встал в восемь»: живёт до очистки переписки
  const SHOWN = {shown:true};   // submit: слова человека уже в чате
  let phraseNo = 0;   // которая по счёту фраза человека: части одной фразы и кнопки под ней номер не меняют
  const LIVE_API = {...MORE_API, memo:liveMemo, accept,
    again:prior => { if (typeof prior.retry === 'function') prior.retry(); else ask(prior.prompt, prior, prior.lines || []); },
    // Счётчик пишется не сразу, а пока он пишется, новая фраза не принимается: вторую часть начинаем после него.
    after(run) { const session = chatSession; savingDone.then(() => { if (session === chatSession) run(); }); },
    say:raw => submit(raw, null, false, SHOWN),   // та же фраза человека по частям: её слова уже в чате
    // Своя отметка, счётчик или шкала в этих словах — название; named — хватит и названия без отметки («экранное время вчера»).
    ownIn(text, named = false) {
      const metric = saidMetric(DaySpeech.clean(DaySpeech.repairDictation(text, DayScaleWords)));
      if (named) {
        const head = t => DaySpeech.clean(t).split(' ').filter(w => w.length > 3).map(w => w.slice(0, 4)), said = head(text);
        return metric ? metric.t : (DB.counters || []).map(c => c.t).find(t => head(t).some(w => said.includes(w))) || '';
      }
      const date = todayISO(), sections = DayChatMarks.sections(date), count = countPart(text, date, sections);
      if (count) return count.name || ' ';
      const mark = mixedPart(text, null, sections, DayChatMarks.current(), false);
      return mark ? mark.name || metric?.t || ' ' : /^(?:sleep|bed|wake)/u.test(DayLive.first(text)?.kind || '') ? ' ' : '';
    },
    asking:() => !!pending && !pending.reply, last:() => Array.from(thread.querySelectorAll('.dc-msg')).at(-1),
    askScale:(metric, prompt = '', after = null) => askScale(metric, prompt || whichOf(metric), todayISO(), after),
    level:(metric, text) => levelOf(metric, text),
    scaleSaid:text => saidMetric(DaySpeech.clean(DaySpeech.repairDictation(text, DayScaleWords))), label:labelOf,
    fact(q, original) {
      const k = window.HappyKnow?.answer(q, 'day', 'ru');
      if (!k) return false;
      linksCtx = null; sayAdvice(k, original, DaySpeech.clean(original));
      return true;
    },
    noFact(original, extra) { globalThis.HappyKnowledge?.miss(original, 'day'); linksCtx = null; refuse(DayScaleWords.advise.noInfoShort, original, extra); },
    lastFact:() => lastFact && turn - lastFact.turn <= 2 ? lastFact.text : null, lastSources:() => lastFact && turn - lastFact.turn <= 2 ? lastFact.sources : null, turn:() => turn, phrase:() => phraseNo,
    offTopic(kind) { const box = bubble(DayScaleWords.offTopic.say[kind]); if (kind === 'about') button(box, 'Примеры фраз', () => go('day-chat-rules')); },
    exportData:linksExport, toApp, neighbor:mealSport, storyAsk, isNeighbor:text => !!neighborRule(text),
    justSaved() { const own = lastOwn(); return own ? turn - own.dcOwn <= 2 : !!lastSaved && lastSaved.kind !== 'text' && turn - savedTurn <= 2 && fresh(lastSaved); }, removeLast,
    saved:() => !!fresh(lastSaved), savedDay:() => fresh(lastSaved) && lastSaved.date || todayISO(), forget() { lastSaved = null; }, own:MORE_API.own,
    said:() => saidBefore()?.dcText || '',
    // «Записал?» о сне, практике и дневнике: их нет в списке отметок дня, повторяем сам ответ о записи («Сохранено · 30 ноября», «Сон 8 ч · …»).
    savedSay() {
      const all = Array.from(thread.children), mine = all.flatMap((n, i) => String(n.className || '').includes('dc-mine') ? [i] : []);
      const box = all.slice((mine.at(-4) ?? -1) + 1, mine.at(-1)).filter(undoUnder).at(-1);
      if (!box || box.dcSaved && box.dcSaved.kind !== 'text') return null;
      const lines = Array.from(box.querySelectorAll('strong')).map(x => x.textContent), text = box.textContent, rows = lines.join('');
      return [text.endsWith(rows) ? text.slice(0, text.length - rows.length) : text, ...lines].filter(Boolean).join('\n');
    },
    // «Отмени» — та же кнопка «Отменить» под последней записью этого разговора. next — что сделать, когда запись снята.
    undoLast(prior, next = () => {}) {
      // Под записью может стоять ещё вопрос («Какой подъём?», «Что ещё отметим?»): ищем во всём последнем ответе бота.
      // Там записи нет и вопрос не открыт («выпил кофе» — «сколько кофе за неделю» — «отмени»): на две фразы раньше, и говорим, что отменили.
      const all = Array.from(thread.children), mine = all.flatMap((n, i) => String(n.className || '').includes('dc-mine') ? [i] : []);
      const undoOf = g => g.hidden ? null : Array.from(g.querySelectorAll('button')).find(b => b.className === 'dc-undo' && !b.disabled);
      const find = back => all.slice((mine.at(-1 - back) ?? -1) + 1, mine.at(-1)).filter(undoOf).at(-1);
      const near = find(1), group = near || (prior ? null : find(3)), undo = group && undoOf(group), box = group && (String(group.className).includes('dc-options') ? all[all.indexOf(group) - 1] : group);
      if (!undo) return false;
      const what = lineOf(box);
      // «Верни» после «убери»: отменяем само удаление, поэтому называем, что вернулось.
      const gone = /^(?:Удалено|Снято)/u.test(box?.textContent || '');
      return pressUndo(undo, box, gone && what ? DayLive.SAY.back.replace('%s', what.replace(/ −\d+$/u, '')) : near || !what ? DayLive.SAY.undone : DayLive.SAY.undone.replace(/\.$/u, ': ' + what + '.'), next);
    },
    // «Лёг в два, как теперь уснуть»: сам по себе вопрос базе неизвестен, а вместе со сказанным на него есть справка.
    rest(text, whole) { const before = saidWhole; saidWhole = before || whole; try { if (globalThis.HappyKnowledge?.find?.(text) || !storyAsk(saidWhole, text)) submit(text, null, true); } finally { saidWhole = before; } },
    pastDay:pastDayAsk, period:text => periodAsk(text, 'read'), compare:text => periodAsk(text, 'compare'), span:text => periodAsk(text),
    dayMarks(date, req) { const text = todayMarks(date, req); bubble(text.startsWith('За сегодня') && date !== todayISO() ? 'За ' + ruDate(date) + ' отметок нет.' : text); },
    sectionTime:(section, time) => globalThis.DayBotSectionTime ? DayBotSectionTime(MORE_API, section, time) : false,
    newTag:name => createFlow({name, date:todayISO(), section:null, only:'tag', noMark:true, original:name})
  };
  const liveOn = () => typeof DayLive !== 'undefined' && ownRu;
  // Вопрос об отметке, который был открыт: после дела, сказанного вместо ответа, бот его повторяет.
  const openMark = prior => prior && !prior.reply && (prior.scale || prior.retry) ? prior : null;
  function liveSay(action, answer, prior = null) {
    // Чат открыт со страницы прошлого дня («Пишу в … · 21 декабря»): сон без названного дня — тоже за этот день (24.12.2026).
    if (action && home && home.date !== todayISO() && !action.on && !action.page && ['sleep', 'slept_for'].includes(action.kind) && !DaySpeech.dateHints(answer, DayScaleWords).length) action = {...action, page:home.date};
    return action ? DayLive.run(action, LIVE_API, answer, {prior, open:openMark(prior)}) : false;
  }
  function moreSay(answer, early = false) {
    for (const mod of (globalThis.DayBotMore || [])) {
      if ((mod.early || false) !== early) continue;   // early — раньше вопросов о «Связях» (наблюдение, 19.12.2026); 'app' — «где это в приложении», ещё и раньше справки (23.12.2026)
      let action = null;
      try { action = mod.match(answer); } catch (e) { action = null; }
      if (action && mod.run(action, MORE_API, answer) !== false) return true;
    }
    return false;
  }
  // Вопрос о прошлом дне, на который не ответили правила выше («почему в субботу было тяжело», «какое давление было вчера»), — не запись за этот день.
  function askedPast(answer) {
    const a = DayLive.last(answer);
    return ['own_none', 'asked', 'diary_list'].includes(a?.kind) && liveSay(a, answer);
  }
  const WRITES = /^\s*(?:запиши|записать|запишем|добавь|внеси|допиши|сделай запись|заметка|дневник)(?=[\s:,])/iu;
  // «Амурио» может быть и своим тегом или счётчиком («Амурио 3 часа»): тогда обращение — только с запятой.
  const ownNamed = word => [...DB.metrics.map(m => m.t), ...(DB.tags || []), ...DB.sections.flatMap(s => s.tags || []), ...(DB.taps || []).map(c => c.t), ...(DB.counters || []).map(c => c.t)].some(t => DaySpeech.clean(t).split(' ').includes(word));
  /* ── Ответ на сообщение (Астамур 24.12.2026) ──
     Цитата решает, о чём фраза: вопрос бота, на который ещё не ответили, или запись из этого сообщения. Без цитаты всё как прежде.
     Прежний вопрос, если отвечают не на него, продолжает ждать. Слова о беде (inDistress) главнее цитаты. */
  // Вопрос закрыт ответом. Пропустили его или запись по ответу отменили — на него снова можно ответить.
  const closed = ask => ask.done && !DayScaleWords.reply.skipped.test(DaySpeech.clean(ask.by?.dcText || '')) && !itemsOf(ask.by).some(i => current(i).gone);
  function itemsOf(message, seen = new Set()) {
    if (!message || seen.has(message)) return [];
    seen.add(message);
    if (message.dcSaved) return [message.dcSaved];
    const asks = Array.from(thread.children).map(n => n.dcAsk).filter(a => a && a.done && (a === message.dcAsk || a.after === message));
    return message.dcItems?.length ? message.dcItems : [...new Set(asks.flatMap(a => itemsOf(a.by, seen)))];
  }
  const openAsk = box => box.dcAsk && !box.dcAsk.guide && !closed(box.dcAsk) ? box.dcAsk : null;
  // Последний вид записи: её могли поправить, а поправку отменить.
  function current(item) { while (item.next && !item.next.gone) item = item.next; return item; }
  /* 'ok' — запись на месте, 'gone' — её нет, 'changed' — на её месте другое. */
  function stateOf(item) {
    if (item.gone) return 'gone';
    const entry = DB.days[item.date] || {};
    if (item.kind === 'marks') return savedMarks(item).length ? 'ok'
      : DayChatMarks.allMarks(item.date).some(m => m.section.k === item.section.k && !item.moment === !m.moment && item.rows.some(r => r.key === m.metric.k)) ? 'changed' : 'gone';
    if (item.kind === 'tap') {
      const total = tapTotal(entry, item.counter.k), rows = entry.taps?.[item.counter.k] || [];
      if (item.ids && !item.counter.mealCounterId ? !item.ids.every(id => rows.some(r => r.id === id)) : total < item.count) return total ? 'changed' : 'gone';
      item.total = total; return 'ok';
    }
    if (item.kind === 'time' && item.id) {
      const row = cntLogOf(entry, item.counter.k).find(x => x.id === item.id);
      if (!row) return 'gone';
      if (row.m !== item.said) return 'changed';
      item.total = cntVal(entry, item.counter.k); return 'ok';
    }
    return fresh(item) ? 'ok' : 'gone';
  }
  function linesOf(item) {
    if (item.kind === 'marks') return savedMarks(item).map(m => placeOf(m) + ' → ' + m.metric.t + ' → ' + labelOf(m.metric, m.value));
    if (item.kind === 'tags') return item.rows.map(r => r.section.t + ' → ' + r.tag);
    if (item.kind === 'tap') return [item.counter.t + ' +' + item.count];
    if (item.kind === 'time') return [item.counter.t + ' +' + durRu(item.said)];
    return ['Запись дневника'];
  }
  function withLines(text, lines) {
    const box = bubble(text);
    for (const t of lines) { const line = document.createElement('strong'); line.textContent = t; box.append(line); }
    return box;
  }
  const nameOfItem = item => item.counter ? [item.counter.t] : (item.rows || []).map(r => r.tag || DB.metrics.find(m => m.k === r.key)?.t).filter(Boolean);
  // День из фразы и слова без него: «это было позавчера» → {iso, rest:'это было'}.
  function dayIn(answer) {
    const found = DaySpeech.days(answer, DayScaleWords), clean = DaySpeech.clean;
    if (found.length === 1 && found[0].iso) return {iso:found[0].iso, rest:clean(answer.slice(0, found[0].start) + ' ' + answer.slice(found[0].end))};
    const x = DayScaleWords.erase, spoken = clean(answer), hit = [[x.yesterday, 'yesterday'], [x.today, null]].filter(([list]) => list.some(v => DaySpeech.has(spoken, v)));
    return hit.length === 1 ? {iso:spokenDate(hit[0][1]), rest:DaySpeech.without(spoken, hit[0][0])} : {iso:null, rest:spoken};
  }
  /* Число из поправки: «два», «нет, 2», «не один, а два кофе», «7 часов». Осталось что-то ещё — это не поправка. */
  function newAmount(item, answer) {
    const Q = DayScaleWords.quantity, W = DayScaleWords.reply;
    const m = /(?:^|\s)не\s+.+?[\s,]+а\s+(.+)$/iu.exec(answer), spoken = DaySpeech.clean(m ? m[1] : answer);
    const units = [...new Set(spoken.split(' ').map(x => Q.durationUnits[x]).filter(Boolean))];
    if (units.length > 1 || item.kind === 'tap' && units.length) return null;
    const names = DaySpeech.clean(item.counter.t).split(/[\s-]+/u);
    const rest = DaySpeech.without(spoken, [...W.filler, ...(item.kind === 'tap' ? [...Q.times, ...Q.servings] : Object.keys(Q.durationUnits))])
      .split(' ').filter(t => !names.some(n => fuzzy(t, n))).join(' ');
    const n = DayQuantity.number(rest);
    if (!(n > 0) || item.kind === 'tap' && !Number.isInteger(n)) return null;
    if (item.kind === 'tap') return {last:item, n};
    const unit = units[0] || item.unit || (item.said < 60 ? 1 : 60);
    return {last:item, n:n * unit, unit};
  }
  /* Новая оценка из поправки: подпись деления или его число — у шкалы этой записи. */
  function newOption(item, answer) {
    const W = DayScaleWords.reply, m = /(?:^|\s)не\s+.+?[\s,]+а\s+(.+)$/iu.exec(answer);
    const spoken = DaySpeech.clean(m ? m[1] : answer);
    const marks = savedMarks(item), found = item.rows.filter(r => DB.metrics.some(m => m.k === r.key)).map(row => {
      const metric = DB.metrics.find(x => x.k === row.key), mark = marks.find(m => m.metric.k === row.key), bare = DaySpeech.without(spoken, W.filler);
      const n = DayQuantity.number(DaySpeech.without(DaySpeech.without(bare, namesOf(metric)), DayScaleWords.edit.points));
      const all = DaySpeech.choices(metric), numeric = Number.isInteger(metric.lo) && Number.isInteger(metric.hi);
      const option = optionFor(metric, spoken) || optionFor(metric, bare) || (n === null ? null : numeric ? all.find(o => o.value === n) : all[n - 1]) || null;
      return {mark, option, n, all, metric};
    });
    const hit = found.filter(f => f.option);
    if (hit.length === 1) return hit[0];
    if (found.length !== 1) return null;
    const live = liveOn() ? levelOf(found[0].metric, answer) : null;   // «исправь на двойку», «наверное, средне»
    if (live && live !== 'skip') return {...found[0], option:live};
    return found[0].n !== null ? found[0] : null;   // число есть, а такого деления нет — скажем об этом
  }
  /* «Это было вчера», «вечером», «перенеси на утро»: день и раздел, больше ничего. */
  function newPlace(item, answer) {   // у записи дневника даты нет: она меняется в дневнике
    const x = DayScaleWords.erase, W = DayScaleWords.reply, day = dayIn(answer);
    const to = DaySpeech.target(DaySpeech.without(day.rest, x.move), DayChatMarks.sections(day.iso || item.date || todayISO()), DayScaleWords);
    if (!day.iso && !to.targets.length || to.targets.length > 1) return null;
    if (DaySpeech.without(to.text.replace(/(?:^| )а? ?не .*$/u, ''), [...W.filler, ...x.fillers])) return null;
    return {iso:day.iso || item.date, section:to.targets[0] || null};
  }
  async function moveItem(item, place) {
    const {date} = item, {iso, section} = place;
    if (iso > todayISO()) { bubble('Будущий день отметить нельзя. Ничего не изменил.'); return; }
    if (item.kind === 'marks') {
      for (const mark of savedMarks(item)) moveTo(date, mark, iso, section || (mark.moment ? null : mark.section));
      return;
    }
    if (iso === date && !(item.kind === 'tags' && section)) { bubble(section ? 'У счётчика нет раздела, только день. Ничего не изменил.' : 'Запись и так за ' + ruDate(date) + '.'); return; }
    const blocked = DayChatMarks.available(iso);
    if (blocked) { bubble(ruDate(iso) + ' · ' + blocked); return; }
    const owner = DayData.account.current()?.uid, receipts = [];
    let next, line;
    if (item.kind === 'tags') {
      const rows = item.rows.map(r => ({tag:r.tag, section:section || (r.section.k === 'care_current' ? DayChatMarks.current() : DayChatMarks.sections(iso).find(s => s.k === r.section.k)) || r.section}));
      const bad = rows.find(r => !r.section.tags?.includes(r.tag));
      if (bad) { bubble('В «' + bad.section.t + '» нет тега «' + bad.tag + '». Ничего не перенёс.'); return; }
      if (iso === date && item.rows.every(r => r.section.k === section.k)) { bubble('Отметка уже в разделе «' + section.t + '».'); return; }
      const on = DayChatMarks.tagsOf(date).filter(t => item.rows.some(r => r.section.k === t.section.k && r.tag === t.tag));
      try {
        for (const row of on) receipts.push(DayChatMarks.removeTag(date, row));
        const added = DayChatMarks.saveTags(iso, rows); if (added.undo) receipts.push(added);
      } catch (e) { for (const r of receipts.reverse()) r.undo(); throw e; }
      next = {kind:'tags', date:iso, rows}; line = rows.map(r => r.section.t + ' → ' + r.tag).join(', ');
    } else {
      if (savingQuantity) return;
      savingQuantity = true;
      try {
        const tap = item.kind === 'tap', row = tap ? null : cntLogOf(DB.days[date], item.counter.k).find(x => x.id === item.id);
        receipts.push(tap ? DayChatMarks.removeTap(date, item.counter, item.count, item.ids) : DayChatMarks.removeDuration(date, item.counter, false, item.id));
        try {
          receipts.push(tap ? await DayChatMarks.addQuantity(iso, {...item.counter}, item.count, owner)
            : DayChatMarks.addDuration(iso, item.counter, item.said, owner, {s:row?.s, e:row?.e}));
        } catch (e) { receipts[0].undo(); throw e; }
        const added = receipts[1];
        next = {...item, date:iso, total:added.total, ids:added.ids, at:added.at, id:added.id, next:null, gone:false};
        line = linesOf(next)[0];
      } finally { savingQuantity = false; }
    }
    item.next = lastSaved = next;
    const box = withLines('Перенесено · ' + ruDate(date) + ' → ' + ruDate(iso), [line]);
    button(box, 'Отменить', async () => {
      try { for (const r of [...receipts].reverse()) await r.undo(); box.textContent = 'Отменено · снова за ' + ruDate(date); }
      catch (e) { bubble(e.message); }
    });
  }
  /* Фраза с цитатой записи. true — разобрана; false — это обычная фраза, идёт обычным путём. */
  function aboutItem(item, answer) {
    const W = DayScaleWords.reply, E = DayScaleWords.edit, spoken = DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords));
    item = current(item);
    const state = stateOf(item), names = nameOfItem(item);
    const withoutName = t => t.split(' ').filter(x => !names.some(n => DaySpeech.clean(n).split(/[\s-]+/u).some(p => fuzzy(x, p)))).join(' ');
    // «А вчера сколько?», «за какой день?» — ответ о том же, ничего не пишется.
    if (/\?\s*$/u.test(answer) || W.question.test(spoken)) {
      const day = dayIn(answer);
      if (item.kind === 'text' || DaySpeech.without(withoutName(day.rest), W.ask)) return false;
      if (!day.iso || day.iso === item.date) {
        if (state === 'ok') withLines('Записано за ' + ruDate(item.date), linesOf(item)).dcSaved = item; else bubble(state === 'gone' ? 'Этой записи уже нет.' : 'Эту запись после этого уже меняли.');
        return true;
      }
      const entry = DB.days[day.iso] || {}, head = (day.iso === spokenDate('yesterday') ? 'Вчера, ' : '') + ruDate(day.iso);
      let lines = [];
      if (item.kind === 'marks') lines = DayChatMarks.allMarks(day.iso).filter(m => item.rows.some(r => r.key === m.metric.k)).reverse().map((m, i, list) => placeOf(m, list) + ' → ' + m.metric.t + ' → ' + labelOf(m.metric, m.value));
      else if (item.kind === 'tags') lines = DayChatMarks.tagsOf(day.iso).filter(t => names.includes(t.tag)).map(t => t.section.t + ' → ' + t.tag);
      else { const v = item.kind === 'tap' ? tapTotal(entry, item.counter.k) : cntVal(entry, item.counter.k) || 0; if (v) lines = [item.counter.t + ' → ' + (item.kind === 'tap' ? v : durRu(v))]; }
      if (lines.length) withLines(head, lines); else bubble(head + ' · «' + names.join('», «') + '» — записей нет.');
      return true;
    }
    const erasing = !DaySpeech.without(withoutName(DaySpeech.without(spoken, [...W.drop, ...DayScaleWords.erase.verbs, ...E.remove, ...E.absent])), [...W.filler, ...DayScaleWords.erase.fillers])
      && [...W.drop, ...DayScaleWords.erase.verbs, ...E.remove, ...E.absent].some(v => DaySpeech.has(spoken, v));
    const counted = item.kind === 'tap' || item.kind === 'time';
    const place = erasing ? null : newPlace(item, answer);
    const amount = !erasing && !place && counted ? liveOn() && amountSaid(item, answer) || newAmount(item, answer) : null;
    const option = !erasing && !place && item.kind === 'marks' ? newOption(item, answer) : null;
    const phrases = Array.from(thread.children).filter(n => n.dcItems?.some(i => current(i) === item)).map(n => n.dcText);   // из каких слов эта запись
    const thing = !erasing && !place && !amount && !option && liveOn() ? otherThing(item, answer, phrases.join(' ')) : null;
    if (!erasing && !place && !amount && !option && !thing) {
      if (item.kind === 'tap' && state === 'ok') lastCounter = {key:item.counter.k, name:item.counter.t, date:item.date, owner:DayData.account.current()?.uid};   // «ещё один» — к счётчику из цитаты
      return false;
    }
    if (state !== 'ok') { bubble(state === 'gone' ? W.gone : W.changed); return true; }
    if (erasing) { lastSaved = noted = item; removeLast(item); return true; }
    if (place && item.kind === 'text') { openDiary(bubble('Запись дневника переносится в самом дневнике.')); return true; }
    if (place) { lastSaved = noted = item; moveItem(item, place).catch(e => bubble(e.message + ' Ничего не изменил.')); return true; }
    if (amount) { lastSaved = noted = item; return amountFix(amount); }
    if (thing) {
      lastSaved = noted = item; removeLast(item);
      if (thing.someone) bubble(DayLive.SAY.someone);
      else if (thing.phrase) { submit(thing.phrase, null, true); if (lastSaved !== item) item.next = lastSaved; }
      return true;
    }
    const {mark, option:to} = option;
    if (!to) { bubble('У шкалы «' + mark.metric.t + '» такого деления нет: ' + option.all.map(o => o.label).join(', ') + '. Ничего не изменил.'); return true; }
    if (to.value === mark.value) { bubble('Уже так и отмечено · ' + linesOf(item).join(', ')); return true; }
    fixMark(item.date, mark, to, placeOf(mark), item.rows.filter(r => r.key !== mark.metric.k));
    item.next = lastSaved;
    return true;
  }
  function aboutMessage(box, answer) {
    const W = DayScaleWords.reply, items = [...new Set(itemsOf(box).map(current))];
    const here = items.filter(i => stateOf(i) === 'ok'), list = here.length ? here : items.slice(-1);
    if (list.length === 1) return aboutItem(list[0], answer);
    const spoken = DaySpeech.clean(answer), number = DayQuantity.number(DaySpeech.without(spoken, W.filler)) !== null;
    const verbs = [...DayScaleWords.erase.verbs, ...DayScaleWords.edit.remove, ...DayScaleWords.erase.move], bare = !DaySpeech.without(spoken, [...verbs, ...W.filler, ...DayScaleWords.erase.fillers]) && verbs.some(v => DaySpeech.has(spoken, v));
    if (list.length) {
      const place = newPlace({date:list[0].date}, answer);
      const named = list.filter(i => nameScore(answer, nameOfItem(i).join(' ')) > 0);
      if (named.length === 1) return aboutItem(named[0], answer);
      if (!number && !bare && !place) return false;
      ask(W.which, list.slice(-4).map(i => ({name:linesOf(i).join(', '), run:() => { if (!aboutItem(i, answer)) bubble('Не понял, что поменять в этой записи. Ничего не изменил.'); }})));
      return true;
    }
    if (box.dcAsk && box.dcAsk.some(o => DaySpeech.clean(o.name) === spoken) || box.dcAsk && number) { bubble(W.closed); return true; }
    const moved = !bare && newPlace({date:todayISO()}, answer);
    // Сон, практика, порция Meal: такую запись снимает её «Отменить», поправить ответом нельзя — так и говорим.
    const isMine = n => String(n.className || '').includes('dc-mine'), all = Array.from(thread.children), at = all.indexOf(box), next = all.findIndex((n, i) => i > at && isMine(n));
    const own = liveOn() && (isMine(box) ? all.slice(at + 1, next < 0 ? all.length : next) : [box]).find(b => b.dcOwn && undoUnder(b));
    if (own) {
      const someone = otherThing({kind:'own'}, answer, '')?.someone;
      if (bare && /(?:^| )отмени(?:ть)?(?: |$)/u.test(spoken)) return pressUndo(undoUnder(own), own, 'Отменил: ' + lineOf(own) + '.');
      if (someone || bare && !DayScaleWords.erase.move.some(v => DaySpeech.has(spoken, v))) return dropOwn(own, 'Отменил', () => { if (someone) bubble(DayLive.SAY.someone); });
      if (number || moved) { bubble(W.whole); return true; }
    }
    if (number || bare || moved) { bubble(W.none); return true; }
    return false;
  }
  /* Запись раньше конца сна (more-night.js, Астамур 28.12.2026): до фразы помним, какие дела уже есть, а когда она вся записана — смотрим,
     не попало ли новое внутрь сна. Части фразы и счётчик, который пишется позже, — внутри того же круга: спрашиваем один раз, последними.
     Запись вопроса не ждёт, и вопрос её тоже: человек отмечает дальше, а кнопки под «Как было?» живые, пока он не ответил. */
  let nightAsk = null, nightWas = null;
  const NIGHT_API = {...LIVE_API, live:(action, answer) => liveSay(action, answer),
    taps:text => countPart(text, todayISO(), DayChatMarks.sections(todayISO()))?.kind === 'tap',   // счётчик с часом нажатия, а не время («работал час»)
    say(text, whole) { const before = saidWhole; saidWhole = before || whole; try { submit(text, null, false, SHOWN); } finally { saidWhole = before; } },
    ask(prompt, options) { const box = ask(prompt, options); nightAsk = options; return box; },
    // «Что ещё отметим?» рядом с вопросом о ночи — второй вопрос подряд: убираем.
    quiet() { if (!pending?.idle) return; pending.box.dcOptions?.remove(); pending.box.remove(); pending = null; }};
  const nightFree = () => !pending || !!(pending.idle || pending.hello);
  const nightOpen = () => nightAsk && !nightAsk.done && DayNight.waits(nightAsk.night) ? nightAsk : null;
  const nightSaid = said => nightOpen()?.some(o => DaySpeech.clean(o.name) === DaySpeech.clean(said)) ? nightAsk : null;   // название живой кнопки голосом
  function nightPills() {
    const q = (nightFree() || pending.offer) && nightOpen();   // «Скачать данные» под справкой — предложение, а не вопрос: ответа не ждёт
    if (!q) return;
    q.turn = turn;
    for (const b of q.pills) b.disabled = false;
  }
  function nightLook(text) {
    const was = nightWas;
    savingDone.then(() => {
      if (nightWas !== was) return;
      if (savingQuantity && was.session === chatSession) { nightLook(text); return; }
      nightWas = null;
      if (was.session !== chatSession) return;
      DayNight.after(was.acts, NIGHT_API, {text, busy:!nightFree() || DayScaleWords.inDistress(text)});
      nightPills();
    });
  }
  // from: shown — слова человека уже в чате, quote — сообщение, на которое он отвечает, ask — вопрос, чью кнопку нажал.
  function submit(text, chosen = null, again = false, from = null) {
    if (!globalThis.DayNight || nightWas?.session === chatSession) return submitWhole(text, chosen, again, from);
    nightWas = {session:chatSession, acts:DayNight.before()};
    try { return submitWhole(text, chosen, again, from); } finally { nightLook(chosen ? '' : text); }
  }
  let parsing = false;   // фразу уже разбираем: дальше submit зовёт сам себя для её частей
  function submitWhole(text, chosen, again, from) {
    if (parsing || chosen || again || from) return take(text, chosen, again, from);
    // Беду решает вся фраза, а не кусок, который submit передаёт сам себе (shared/happy-knowledge.js: hear).
    const last = thread.lastElementChild, B = globalThis.HappyKnowledge, run = () => take(text, null, false, null);
    globalThis.HappySecond?.next();   // прошлую фразу ещё читает Haiku — её прежний ответ встаёт на место
    const open = quoted || pending?.flow || pending?.textReply, before = said;
    parsing = true;
    try { return B?.hear ? B.hear(text, run) : run(); } finally { parsing = false; painLine(text, last); if (!open && said !== before) secondLook(text); }
  }
  /* Второй слой (Астамур, «Только непонятые», 28.12.2026): правила фразу не поняли — её читает Haiku, показывает бот (shared/happy-second.js).
     Ответ на вопрос бота, просьба записать в дневник, помощь и справка сюда не попадают. Что уже записано, второй раз не пишем. */
  const since = box => { const all = Array.from(thread.children); return all.slice(all.indexOf(box) + 1); };
  const unheard = (nodes, what = DayScaleWords.unheard) => nodes.filter(n => n.matches('.dc-msg:not(.dc-mine)') && what.test(n.textContent)).flatMap(n => n.dcOptions ? [n, n.dcOptions] : [n]);
  function secondLook(text) {
    const S = globalThis.HappySecond;
    if (!S?.on('day')) return;
    const mine = said, news = since(mine), long = S.long(text), session = chatSession;
    const half = long ? unheard(news, DayScaleWords.halfHeard) : [], old = half.length ? half : unheard(news);
    if (pending?.fixed || !old.length || !ownRu || savingQuantity || DayChatText.isCommand(text) || DayScaleWords.inDistress(text)) return;
    const drop = nodes => { if (nodes.includes(pending?.box)) pending = null; for (const n of nodes) n.remove(); };
    return S.look({app:'day', text, old, part:!!half.length || news.length > old.length, account:DayData.account, drop,
      names:() => [...DB.metrics.map(m => m.t), ...DB.sections.flatMap(s => s.tags || []), ...DayChatMarks.counters().map(c => c.t)],
      wait:line => bubble(line), alive:() => session === chatSession,
      help(kind, raw) {
        const k = window.HappyKnow.card('crisis', 'day', 'ru', {help:kind, raw});
        if (k) { linksCtx = null; ownLanguage(bubble([k.title, ...k.lines].join('\n\n') + '\n\nТвои слова пока в чате.', false, true), raw); }
      },
      card(id, raw) { const k = window.HappyKnow.card(id, 'day', 'ru', {raw}); if (k) { linksCtx = null; sayFact(k); } },
      say(phrase, rest) {
        const from = thread.lastElementChild, kept = pending, whole = saidWhole, at = turn;
        pending = null; saidWhole = text;
        try { submit(phrase, null, false, SHOWN); } finally { saidWhole = whole; }
        if (savingQuantity) return true;   // счётчик пишется — ответ появится следом
        // «Не нашёл «Магний» среди твоих шкал…» на вопрос — ответ, а не «не понял»
        const fresh = since(from), lost = rest ? [] : unheard(fresh).filter((n, i, all) => !/\?$/.test(phrase) || !/^Не нашёл «/.test((n.matches('.dc-msg') ? n : all[i - 1]).textContent));
        if (fresh.length > lost.length) { if (lost.includes(pending?.box)) pending = null; for (const n of lost) n.remove(); return true; }
        for (const n of fresh) n.remove();
        pending = kept;   // не понял и так: прежний вопрос «Записать это в дневник?» снова ждёт ответа
        if (kept?.turn === at) { kept.turn = turn; for (const b of kept.pills || []) b.disabled = false; }
        return false;
      }});
  }
  function take(text, chosen, again, from) {
    let answer = text.trim();
    if (!answer || savingQuantity) return;
    // Одно число («3» на вопрос об энергии) — тот же язык, что и раньше.
    if (!again && !chosen && /\p{L}/u.test(answer)) ownRu = /[А-Яа-яЁё]/u.test(answer);
    const fromPerson = !chosen && !again && liveOn();
    const quote = again ? null : from?.quote || (from ? null : quoted), told = {shown:true, quote}, waiting = again ? null : pending;
    const calm = !DayScaleWords.inDistress(answer);
    const asked = from?.ask || (quote ? calm ? openAsk(quote) : null : fromPerson ? nightSaid(answer) : null);
    const prior = again ? null : quote ? asked : asked || pending;
    let shown = !!from?.shown;
    const heardNo = phraseNo, newPhrase = fromPerson && !shown;
    if (newPhrase) phraseNo++;
    // «Подожди, сейчас скажу»: ничего не пишем и не спрашиваем, открытый вопрос и его кнопки остаются (карта ситуаций 206).
    // «Амурио» без дела — отклик, «Амурио, …» — та же фраза без имени (193); в тексте для дневника имя не трогаем.
    if (fromPerson && !prior?.textReply) {
      const plain = DayLive.unname(answer, ownNamed('амурио'));
      if (!plain || DayLive.waits(plain)) {
        phraseNo = heardNo;
        clear.hidden = false; field.value = ''; fitField(); send.disabled = true;
        const day = dayOf(said);
        showPhrase(answer); said.dcDay = day; bubble(plain ? DayLive.SAY.wait : DayLive.SAY.hello);   // цитата остаётся над полем
        return;
      }
      if (plain !== answer) { showPhrase(answer, quote); shown = true; answer = text = plain; }
    }
    // Беда — раньше всех правил и раньше уборки слов: «съела пачку парацетамола» получало «Еду ведёт Meal». Запись в дневник остаётся записью.
    const trouble = fromPerson && !prior?.flow && !prior?.textReply && inTrouble(answer) && !DayChatText.isCommand(answer) && !WRITES.test(answer);
    if (fromPerson && !trouble && !prior?.textReply) {
      // Бот сам спросил «во сколько был подъём» — «в семь» и есть ответ (24.12.2026).
      const rise = newPhrase && !quote && !pending && liveMemo.night?.asked === heardNo ? DayLive.riseSaid(answer, liveMemo.night.turn === turn) : null;
      if (rise) {
        if (!shown) showPhrase(answer, quote);
        saidWhole = answer; try { submit(rise, null, false, told); } finally { saidWhole = null; }
        return;
      }
      const more = lastSaved?.kind === 'tap' && !quote && fresh(lastSaved) && (lastSaved !== seenSaved || turn - savedTurn <= 1) ? DayLive.tapWords(answer, lastSaved.count) : null;
      if (more && more !== answer) {
        if (!shown) showPhrase(answer, quote);
        saidWhole = answer; try { submit(more, null, false, told); } finally { saidWhole = null; }
        return;
      }
      // «Вчера тревога 4, сегодня 2», «по тревоге 4, по энергии 2»: каждая оценка — своей фразой (02.01.2027).
      const marks = prior && !prior.idle && prior.level ? null : DayLive.spread(answer, DB.metrics.map(m => ({key:m.k, title:m.t, forms:[m.t, ...(DayScaleWords.metrics[m.k] || [])]})));
      if (marks && !(marks.length === 1 && marks[0] === answer.toLowerCase())) {
        if (!shown) showPhrase(answer, quote);
        inTurn(marks, answer);
        return;
      }
      // «Ой, кофе»: разбору пауза мешает, а в дневник идёт вся фраза.
      const plain = neighborRule(answer) || DayChatText.isCommand(answer) ? {text:answer} : DayLive.plainly(DayLive.ago(DayLive.pauses(answer), nowHM(), dayNow), {   // «Съел борщ. Компот.» — целиком в Meal, «Вчера запиши в дневник. …» — слово в слово
        now:nowHM(), own:ownMark, place:text => DaySpeech.target(DaySpeech.clean(text), DB.sections, DayScaleWords).targets.length > 0, today:!home || home.date === todayISO()});
      const start = plain.text === answer && DayChatText.isCommand(answer) ? DayLive.lead(plain.text) : DayLive.reword((/только что|недавно/iu.test(saidWhole || answer) ? x => x : DayLive.sleepWords)(DayLive.lead(plain.text)), DayChatMarks.sections(todayISO()).some(s => (s.tags || []).some(t => /^прогулк/iu.test(t))));
      if (start !== answer) {
        if (!shown) showPhrase(answer, quote);
        const counted = saidPills;
        saidPills = counted || !!plain.pills;
        saidWhole = answer; try { submit(start, null, false, told); } finally { saidWhole = null; saidLate = false; saidPills = counted; }
        return;
      }
      // «Как всегда гулял час», «успел погулять», «уже отработал» после «планирую работать 8 часов»: своё дело названо, в дневник идёт вся фраза (24.12.2026).
      const was = liveMemo.away?.turn === turn ? DayLive.afterAway(answer, liveMemo.away) : null;
      // «Гулял час»: тег есть, а минут он не хранит — такую фразу понимает live.js.
      const mine = text => { const timed = DayLive.first(text); text = timed?.kind === 'timed' ? timed.what : text; return ownMark(text) || ownMark(text.replace(/(?<=^| )по(?=[а-я]{4,}л(?:а|и|ся|ась|ись)?(?= |$))/u, '')); };   // «поработал» — «работал»
      // «В целом тревога слегка»: шкала узнана и так, а оценка — только без этих слов. «Мне кажется, кофе вызывает тревожность» — мысль о связи, не отметка.
      const reads = text => { const p = DaySpeech.parse(text, DB.sections, DayChatMarks.current(), DB.metrics, DayScaleWords, {}); return p.intents ? p.intents.every(i => !i.needsValue || i.candidate) : ownMark(text); };
      const near = was || DayLive.nowIs(answer) || DayScaleWords.relate.verb.test(DaySpeech.clean(answer)) ? null : DayLive.around(answer), plainer = was || DayLive.nowIs(answer) || (near && (!reads(answer) || DayLive.asks(answer)) && reads(near) ? near : null);   // «энергия как обычно» — свой ответ: без этих слов оценки нет
      if (plainer && mine(plainer)) {
        if (!shown) showPhrase(answer, quote);
        liveMemo.away = null; saidWhole = answer; try { submit(plainer, null, false, told); } finally { saidWhole = null; }
        return;
      }
    }
    // Вопрос, который ждал и дальше ждёт: отвечают не на него.
    const left = again ? null : waiting && waiting !== prior ? waiting : prior?.left || null;
    if (!again) setQuote(null);
    if (prior) prior.left = null;
    if (lastSaved !== seenSaved) { seenSaved = lastSaved; savedTurn = turn; }   // запись появилась после прошлой фразы
    if (!again) baseCard = null;
    const fact = lastFact, prevSaved = lastSaved;
    hear(answer, text, chosen, again, prior, quote, asked, left, shown, trouble);
    if (lastSaved?.kind === 'text' && lastSaved !== noted) { const box = lastBox(); if (box) keep(box, lastSaved); }
    if (again || !calm) return;
    if (fromPerson && !quote && !trouble && !savingQuantity && besideScale(answer, prevSaved)) return;
    if (baseCard && lastFact === fact) factAbove(answer);   // справку уже дали — вторая не нужна
    // «Откуда это?», «объясни проще» — о справке: вопрос под ней ждёт дальше.
    const aside = prior?.underFact && !prior.done && (globalThis.HappyKnowledge?.whence?.(answer) || ['source', 'simpler'].includes(DayLive.first(answer)?.kind));
    const wait = left && left.box && !left.done ? left : aside || quote && asked && !asked.done ? prior : null;
    if (!wait) return;
    if (pending) { if (pending !== wait) pending.left = wait; return; }
    pending = wait; wait.turn = turn;
    for (const b of wait.pills) b.disabled = false;
  }
  function setQuote(box) {
    if (quoted === box) return;
    quoted = box;
    if (picking) picking.quote(box);
  }
  // Слова человека в чате; с цитатой — над ними сообщение, на которое он отвечает.
  function showPhrase(answer, quote = null) {
    said = bubble(answer, true); said.dcText = answer;
    if (quote && picking) said.prepend(picking.block(quote, quote.className.includes('dc-mine') ? 'Ты' : 'Amurio Day'));
  }
  // Ответ принят: вопрос закрыт и помнит, какой фразой. Не вышло (ошибка записи) — ждёт дальше.
  function accept(q, action) {
    if (q) { q.done = true; q.by = said; }
    try { const r = action(); if (q && r === false) q.done = false; return r; } catch (e) { if (q) q.done = false; throw e; }
  }
  function hear(answer, text, chosen, again, prior, quote, asked, left, shown, trouble) {
    const fromPerson = !chosen && !again && liveOn(), use = action => accept(prior, action);
    pending = null; turn++;
    thread.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });
    clear.hidden = false; field.value = ''; fitField(); send.disabled = true;
    // again — та же фраза ещё раз, мимо блокнотов («Нет, это отметка»).
    if (!again && !shown) showPhrase(answer, quote);
    if (chosen && prior?.after && !shown) said.dcDay = dayOf(prior.after);   // нажатая кнопка — о дне вопроса
    if (fromPerson && !trouble && globalThis.DayNight) {
      try { if (DayNight.reply(answer, prior, NIGHT_API, quote)) return; } catch (e) { bubble(e.message); return; }
    }
    if (quote && !asked && !DayScaleWords.inDistress(answer)) {
      try { if (aboutMessage(quote, answer)) return; } catch (e) { bubble(e.message + ' Ничего не изменил.'); return; }
    }
    let day = null;
    if (trouble) { linksCtx = null; sayHelp(answer); return; }
    if (fromPerson && Array.isArray(prior) && !prior.links && !prior.level) {
      try { if (yesAnd(prior, answer)) return; } catch (e) { bubble(e.message); return; }
    }
    // Идёт диалог создания отметки: сначала ответ на его вопрос.
    if (!chosen && prior?.flow) {
      try { if (use(() => prior.reply(answer) || false)) return; } catch (e) { bubble(e.message); return; }
    }
    // Ответ голосом ровно названием кнопки («Удалить всё», «Не надо») — это нажатие, а не новая просьба.
    if (!chosen && Array.isArray(prior)) {
      // also — слова, которыми ту же кнопку называют голосом («да» на «Отметить»).
      const hit = prior.filter(o => DaySpeech.clean(o.name) === DaySpeech.clean(answer) || (o.also || []).includes(DaySpeech.clean(answer)));
      if (hit.length === 1) { try { use(() => { hit[0].run(); }); } catch (e) { bubble(e.message); } return; }
    }
    // Чат показывает дорогу (guide.js): название и время нового раздела, «не вижу», «сделай сам», «готово». Другой вопрос бота главнее.
    if (!chosen && !again && !quote && globalThis.DayGuide && (!prior || prior.guide || DayGuide.lost(answer)) && !DayScaleWords.inDistress(answer)) {
      try { if (DayGuide.hears(answer)) return; } catch (e) { bubble(e.message); return; }
    }
    // Оценка словом или числом — раньше «да» и «нет»: «нет, средне» записывалось как «нет» (перепроверка 23.12.2026).
    if (fromPerson && Array.isArray(prior) && prior.level) {
      try { if (levelSaid(prior, answer)) return; } catch (e) { bubble(e.message); return; }
    }
    if (fromPerson) { try { if (noPlace(answer, prior, quote)) return; } catch (e) { bubble(e.message); return; } }
    if (fromPerson && !quote) {
      try { if ((!prior || prior.idle) && (levelFix(answer) || countFix(answer) || dayMove(answer) || takeBack(answer) || thingFix(answer)) || !prior?.textReply && talkFix(answer)) return; } catch (e) { bubble(e.message); return; }
    }
    // «Да» и «нет» словами на вопрос с кнопками (карта ситуаций 194 и 196, 23.12.2026).
    if (fromPerson && Array.isArray(prior) && !prior.links && (!prior.reply && !prior.flow || prior.some(o => o.name === 'Да'))) {
      const n = DayLive.yesNo(answer, prior.map(o => o.name), prior.prompt);
      if (n === 'again') { LIVE_API.again(prior); return; }
      if (n !== null) { try { use(() => { prior[n].run(); }); } catch (e) { bubble(e.message); } return; }
      // «Ты молодец», «ну всё, пока» — не ответ на вопрос: откликаемся на слова, вопрос не повторяем (законы бота, 23.12.2026).
      const said = DayLive.last(answer) || DayLive.first(answer);
      if (['praise', 'bye'].includes(said?.kind) && liveSay(said, answer, prior)) return;
    }
    // Вопрос бота о «Связях» с кнопками-названиями («О какой шкале рассказать?»): ответ «про энергию» — кнопка «Энергия».
    if (!chosen && Array.isArray(prior) && prior.links && typeof DayLinksSpeech !== 'undefined') {
      // «Выгрузи», «скачай записи» под ответом с кнопкой «Скачать данные» — эта кнопка.
      if (prior.exportRun && DayScaleWords.links.exportAsk.test(DaySpeech.clean(answer))) { try { prior.exportRun(); } catch (e) { bubble(e.message); } return; }
      // «Да», «покажи» в ответ на предложение бота («Могу показать…») — его единственная кнопка. После слов о выгрузке «да» — «Скачать данные».
      if (prior.offer && prior.yes && (prior.yes === linksExport ? DayScaleWords.links.exportYes : DayScaleWords.links.yes).includes(DaySpeech.clean(answer))) {
        try { prior.yes(); } catch (e) { bubble(e.message); } return; }
      // «Нет» на предложение: бот ничего не показывает. Разговор остаётся о прежнем, если он был (отказ после ответа о паре или шкале).
      if (prior.offer && DayScaleWords.links.no.includes(DaySpeech.clean(answer))) { bubble(DayScaleWords.links.noSay); return; }
      // «Покажи» под отказом с выгрузкой — не «да» на выгрузку, а кнопка разговора: одна («Показать дни») — нажимаем её,
      // несколько — спрашиваем какую; кнопок разговора нет — остаётся выгрузка.
      if (prior.yes === linksExport && DayScaleWords.links.show.includes(DaySpeech.clean(answer))) {
        if (!prior.length) { try { prior.yes(); } catch (e) { bubble(e.message); } return; }
        if (prior.length === 1) { try { prior[0].run(); } catch (e) { bubble(e.message); } return; }
        const options = prior.slice(0, 4); options.links = true; options.more = []; ask(DayScaleWords.links.pickMany, options); return;
      }
      // «Нет», «не надо», «никакой» в ответ на вопрос бота («О какой шкале рассказать?»): отметку в этих словах не ищем. Разговор остаётся о прежнем.
      if (prior.asks && [...DayScaleWords.links.no, ...DayScaleWords.links.none].includes(DaySpeech.clean(answer))) { bubble(DayScaleWords.links.noSay); return; }
      const all = [...prior, ...(prior.more || [])], fit = DayLinksSpeech.pick(answer, all.map(o => o.name), DayScaleWords).map(i => all[i]);
      if (fit.length === 1) { try { fit[0].run(); } catch (e) { bubble(e.message); } return; }
      // Подошло несколько («завтрак» при четырёх завтраках): тот же вопрос, только с подходящими вариантами.
      if (fit.length > 1) { const options = fit.slice(0, 4); options.links = true; options.more = fit.slice(4); ask(DayScaleWords.links.pickMany, options); return; }
    }
    // «Как добавить раздел», «где сменить язык» — вопрос о месте в приложении: дорогу показывает more-where.js, живая речь его не перехватывает (23.12.2026).
    const place = (globalThis.DayBotMore || []).some(m => m.early === 'app' && m.match(answer));
    if (fromPerson && !prior?.textReply && !place) {
      try { if (globalThis.DayNight && !DayChatText.isCommand(answer) && !WRITES.test(answer) && DayNight.hears(answer, NIGHT_API)) return; } catch (e) { bubble(e.message); return; }
      if (!prior?.reply) baseStory(answer);
      try { if (!prior?.reply && skipWhy(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (!prior?.reply && (!medicalAsk(answer) && sickAsk(answer) || baseFirst(answer))) return; } catch (e) { bubble(e.message); return; }
      // «Съел банан, выпил таблетку дважды», «встал в 7, случайно выпил две таблетки»: разбор по частям отвечал о еде и подъёме, а о лишней дозе предлагал тег. Сначала справка (29.12.2026)
      try { if ((!prior?.reply || prior.idle) && medicineRule(answer, true)) return; } catch (e) { bubble(e.message); return; }
      try { if (neighbourAsk(answer, true) || liveSay(DayLive.first(answer), answer, prior) || neighbourAsk(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (!prior?.reply && medicalRule(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if ((!prior?.reply || prior.idle) && (medicineRule(answer) || didAsk(answer))) return; } catch (e) { bubble(e.message); return; }
      const about = pastDayAsk(answer);
      if (about) {
        try { if (liveSay(DayLive.first(about), about)) { if (liveMemo.own) liveMemo.own.late = true; return; } } catch (e) { bubble(e.message); return; }
        submit(about, null, true); return;
      }
      const plain = linksCtx ? answer : DayLive.plainAsk(answer); if (plain !== answer) { submit(plain, null, true); return; }
      const apart = prior?.reply ? answer : pillApart(answer); if (apart !== answer) { submit(apart, null, true); return; }
    }
    if (!chosen) {
      // Вопрос о «Связях» раньше остальных правил; когда бот ждёт от человека текст (запись дневника), вопросом его слова не считаем.
      if (!prior?.guide && (prior?.textReply || prior?.reply)) {
        linksCtx = null;
        // «Что ещё отметим?» — просьба о наблюдении («заведи наблюдение на месяц») это не отметка и не запись дневника.
        if (!prior.textReply) try { if (moreSay(answer, true) || !DayScaleWords.inDistress(answer) && moreSay(answer, 'app')) return; } catch (e) { bubble(e.message); return; }
      }
      else { try { if (diaryFix(answer, prior) || DayScaleWords.period.streak.test(DaySpeech.clean(answer)) && periodAsk(answer) || DayScaleWords.offTopic.early.test(DaySpeech.clean(answer)) && offTopic(answer) || relate(answer) || !DayScaleWords.inDistress(answer) && moreSay(answer, 'app') || adviceTopic(answer) || (!adviceMissed(answer) && knowRule(answer)) || moreSay(answer, true) || whereMark(answer) || linksAsk(answer)) return; } catch (e) { bubble(e.message); return; } }
      try { if (newcomer(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (wish(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (intro(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (refusal(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (offTopic(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (appInfo(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (skipTag(answer, undefined, saidWhole && saidWhole.split(DayScaleWords.join).filter(Boolean).length < 2 ? saidWhole : null)) return; } catch (e) { bubble(e.message); return; }   // в заметку — слова человека
      // «Не пил кофе, работал три часа»: сделанное не теряем, фразу разберём по частям.
      try { if (!(fromPerson && [countPlan, mixedPlan].some(plan => plan(answer, todayISO(), DayChatMarks.sections(todayISO()), DaySpeech.dateHints(answer, DayScaleWords)))) && (notAndDid(answer) || notDone(answer, undefined, true))) return; } catch (e) { bubble(e.message); return; }
      // Новые умения пачками (day-bot/more-*.js, решение Астамура 19.12.2026): модуль узнаёт свою фразу (match) и делает (run).
      try { if (moreSay(answer)) return; } catch (e) { bubble(e.message); return; }
      // Свой блокнот по названию (05.12.2026): «запиши в сны: …», «какие у меня блокноты».
      try { if (!again && DayChatText.book(answer, {ask, bubble, button}, raw => submit(raw, null, true))) { const r = Array.from(thread.children).at(-1); if (r && Array.from(r.querySelectorAll('button')).some(b => b.textContent === 'Отменить')) lastSaved = {kind:'text'}; return; } } catch (e) { bubble(e.message); return; }
      try { if (!answer.trim().endsWith('?') && wipePhrase(DaySpeech.clean(DaySpeech.repairDictation(answer, DayScaleWords)))) return; } catch (e) { bubble(e.message); return; }
      try { if (settings(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (periodAsk(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (counterAdd(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (clockFix(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (sectionSpan(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (mealSport(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (periodAsk(answer, 'late')) return; } catch (e) { bubble(e.message); return; }
      try { if (tagAsk(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (tagList(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (scaleAdd(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (newScale(answer)) return; } catch (e) { bubble(e.message); return; }
    }
    if (!chosen && !answer.endsWith('?') && !DayChatText.isCommand(answer)) {
      try { if (tagMove(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (eraseOrMove(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (liveOn() && !DayLive.asks(answer) && likeDay(answer)) return; } catch (e) { bubble(e.message); return; }
      try { day = otherDay(answer); } catch (e) { day = null; }
    }
    if (day?.message) { bubble(day.message); return; }
    if (day?.plan) {
      const F = DayScaleWords.text.futureAsk, owner = DayData.account.current()?.uid;
      ask(F.plan, [{name:F.yes, run:() => {
        if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори фразу.');
        DayChatText.diary(todayISO(), answer, {ask, bubble, button});
      }}, {name:F.no, run:() => bubble(F.left)}]);
      return;
    }
    if (day?.choices) {
      ask('За какой день записать?', day.choices.map(c => ({name:ruDate(c.iso), run:() => onDay(c.iso, c.text)})));
      return;
    }
    try {
      if (prior?.textReply ? use(() => DayChatText.handle(text,ask,bubble,prior,chosen,button,home) || false) : DayChatText.handle(text,ask,bubble,prior,chosen,button,home)) {
        lastCounter=null;
        const reply = Array.from(thread.children).at(-1);   // HTMLCollection и NodeList в браузере без .at/.some
        if (reply && Array.from(reply.querySelectorAll('button')).some(b => b.textContent === 'Отменить')) lastSaved = {kind:'text'};
        return;
      }
    } catch (e) { bubble(e.message); return; }
    if (inTrouble(answer)) {
      sayHelp(answer);
      return;
    }
    try {
      if (chosen && prior?.includes(chosen)) { use(() => { chosen.run(); }); return; }
      if (day?.clock) {
        if (fromPerson && askedPast(answer)) return;
        // Другой день идёт как «вчера»; в дневник уходят слова человека, а не подставленные.
        // Пишем сразу, дата стоит в ответе (Астамур, 24.12.2026; вместо карточки «Понял так» от 21.12.2026).
        saidDay = answer; try { processPhrase(day.text, day.clock); } finally { saidDay = null; }
        return;
      }
      const spoken = DaySpeech.clean(answer);
      if (/^(?:привет|здравствуй|добрый день)$/u.test(spoken)) { bubble('Привет! Расскажи, как ты. Например: «нет сил» или «кофе утром».'); return; }
      if (DayScaleWords.askHelp.test(spoken)) {
        const box = bubble('Чем помочь? Например: «нет сил» или «кофе утром».');
        button(box,'Примеры фраз',() => go('day-chat-rules'));
        return;
      }
      if (DayScaleWords.unwell.test(spoken)) { askUnwell(answer); return; }
      if (DayScaleWords.advice.test(spoken)) { noAdvice(spoken); return; }
      if (DayScaleWords.wellNote.test(spoken)) {
        DayChatText.handle('Запиши в заметку дня ' + todayISO() + ': ' + answer, ask, bubble, null, null, button);
        lastSaved = {kind:'text'};
        return;
      }
      if (DayScaleWords.weatherSaid.test(spoken)) { bubble('Я помогаю вести дневник самочувствия.'); return; }
      if (DayScaleWords.weather.test(spoken)) {
        bubble('Я помогаю вести дневник самочувствия. Погоду здесь посмотреть нельзя.');
        return;
      }
      if (!answer.endsWith('?') && fixDurationPhrase(answer)) return;
      try { if (!answer.endsWith('?') && numberFix(answer)) return; } catch (e) { bubble(e.message); return; }
      try { if (!answer.endsWith('?') && scaleSwap(answer)) return; } catch (e) { bubble(e.message); return; }
      if (!answer.endsWith('?') && editPhrase(answer)) return;
      if (DayScaleWords.moodAsk.test(spoken)) {
        askMood(text,todayISO());
        return;
      }
      const countDate = spokenDate(DaySpeech.dateHints(answer,DayScaleWords)[0]);
      const countSections = DayChatMarks.sections(countDate);
      const timed = DayQuantity.durationQuestion(answer,DB.counters);
      if (timed) {
        const minutes = cntVal(DB.days[countDate] || {},timed.k) || 0;
        bubble((countDate === todayISO() ? '' : ruDate(countDate) + ' · ') + timed.t + ': ' + (minutes ? durRu(minutes) : 'не отмечено'));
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
      // «Что порадовало сегодня…», «что приготовить на ужин»: об отметках не спрошено — «Уточни название шкалы» было тупиком (23.12.2026).
      const vague = request?.message && liveOn() && !/(?:^| )(?:отме[тч]|запис|журнал|шкал|раздел|тег|счетчик|покаж|напомн)/u.test(DaySpeech.clean(answer)) && (!saidMetric(DaySpeech.clean(answer)) || DayLive.asks(answer));
      if (request && !vague) {
        const clock = new Date(), date = isoOf(clock), owner = DayData.account.current()?.uid;
        if (request.message) bubble(request.message);
        else if (request.week) {
          ask('За неделю пока не умею. Показать за сегодня?', [{name:'Показать за сегодня',run:() => {
            if (DayData.account.current()?.uid !== owner) throw Error('Аккаунт изменился. Повтори вопрос.');
            bubble(todayMarks(date,request));
          }}]);
        } else if (request.choice) {
          const when = !request.section ? 'отметки по шкале «'+request.metric.t+'»'
            : request.section.t === 'Утро' ? 'утреннюю отметку' : 'отметку в разделе «'+request.section.t+'»';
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
      if (matches.length === 1) use(() => { matches[0].run(); });
      else if (matches.length > 1) ask('Какой вариант выбрать?', matches);
      else if (!prior?.reply || !use(() => prior.reply(answer) || false)) {
        const startTurn = turn, night = nightOf(answer), evening = night === 'tail' ? null : pastEvening(answer);
        // Ночь после полуночи (Астамур, 21.12.2026): у последнего раздела стоит «через полночь» — до его конца запись идёт во вчера.
        // «Какое было давление вчера»: такого в записях нет — это ответ, а не запись за вчера.
        if (fromPerson && DaySpeech.dateHints(answer, DayScaleWords).length === 1 && askedPast(answer)) return;
        if (night === 'tail' || evening) { saidDay = answer; try { processPhrase('вчера ' + (evening || answer), new Date()); } finally { saidDay = null; } }
        else processPhrase(answer,undefined,prior?.retry);
        // «До полуночи» и раньше 05:00 — запись в новый день и кнопка «Это за вчера» (переносит отметку шкалы).
        if (night === 'early' && savedTurn === startTurn && lastSaved?.kind === 'marks' && fresh(lastSaved) && lastSaved.date === todayISO()) {
          const box = Array.from(thread.children).reverse().find(n => !String(n.className || '').includes('dc-mine') && Array.from(n.querySelectorAll('button')).some(b => b.textContent === 'Отменить'));
          if (box) button(box, DayScaleWords.night.yesterday, () => { if (!movePhrase('перенеси на вчера')) bubble(DayScaleWords.night.cant); });
        }
        // Отметка фразой — разговор не обрывается: «Что ещё отметим?» (отчёт проверки, 09.12.2026).
        if (savedTurn === startTurn && turn === startTurn && !pending && !left && !rowLeft && lastSaved?.kind === 'marks') more(lastSaved.date);
      }
    } catch (e) { bubble(e.message + ' Фраза осталась в чате.'); }
  }
  chat.querySelector('form').onsubmit=e=>{e.preventDefault();submit(field.value);};
  field.oninput=()=>{send.disabled=!field.value.trim();};
  // Enter отправляет, Shift+Enter — новая строка (как в Meal); пока набор не закончен (японская клавиатура и т. п.) — не трогаем.
  if(field.addEventListener)field.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!send.disabled)chat.querySelector('form').requestSubmit();}});
  const fitField=()=>{if(window.HappyKeyboard&&HappyKeyboard.fit)HappyKeyboard.fit(field);};
  // Переписка встаёт над строкой ввода: высота строки растёт с полем — пишем её в --dc-bar (спрятанную строку не считаем).
  if(window.ResizeObserver){const form=chat.querySelector('.dc-compose');new ResizeObserver(()=>{if(form.offsetHeight)chat.style.setProperty('--dc-bar',form.offsetHeight+'px');}).observe(form);}
  // «Правила бота» — строкой в настройках, как в Meal (21.12.2026); видна, когда бот дня включён. Закрыл правила — назад в настройки.
  const rulesBtn=document.getElementById('openDayBotRules'),rulesRow=document.getElementById('dayBotRulesRow');
  const rulesPaint=()=>{if(rulesRow)rulesRow.hidden=!(window.DayBotSwitch&&DayBotSwitch.on());};
  if(rulesBtn)rulesBtn.onclick=()=>go('day-chat-rules');
  document.addEventListener('pointerdown',rulesPaint,true);document.addEventListener('change',rulesPaint);setTimeout(rulesPaint,0);
  // Приветствие убрано 03.12.2026 (занимало пол экрана); 06.12.2026 Астамур вернул короткое: одна строка и кнопки.
  // Кнопки начала разговора: в приветствии и после «Хватит» (09.12.2026).
  function startOptions(){
    const G=DayScaleWords.greet,date=home?.date||todayISO();
    const scale=()=>{
      const cur=DayChatMarks.current(),secs=[cur,...DayChatMarks.sections(date)];
      const has=k=>secs.some(s=>s.scales?.includes(k));
      return DB.metrics.find(m=>m.k===G.scale&&has(m.k))||DB.metrics.find(m=>(cur.scales||[]).includes(m.k))||DB.metrics.find(m=>has(m.k));
    };
    return [
      {name:G.now,run:()=>{const m=scale();if(!m||!intro('запишем '+m.t))bubble('Шкал в разделах нет. Скажи своими словами, как ты.');}},
      {name:G.tags,run:()=>{if(!tagList('какие у меня теги',DayScaleWords.intro.tagsPrompt))bubble('Тегов в разделах нет.');}},
      {name:G.diary,run:()=>DayChatText.handle('Хочу записать в дневник',ask,bubble,null,null,button,home)}
    ];
  }
  function greet(){
    if(thread.childElementCount||typeof DayChatMarks==='undefined')return;
    const G=DayScaleWords.greet;let date;
    try{date=home?.date||todayISO();}catch(e){return;}
    // Что уже отмечено сегодня: последняя отметка каждой шкалы и теги.
    let said=[];
    try{
      const last={};for(const m of DayChatMarks.allMarks(date))last[m.metric.k]=m;
      for(const m of Object.values(last)){const w=typeof jWord==='function'?jWord(m.metric,m.value):'';said.push(m.metric.t+(w?' — '+w:''));}
      for(const t of DayChatMarks.tagsOf(date))if(!said.includes(t.tag))said.push(t.tag);
    }catch(e){said=[];}
    const more=said.length>G.max?' и ещё '+(said.length-G.max):'';
    const prompt=said.length?G.marked.replace('%s',said.slice(0,G.max).join(', ')+more):G.first;
    const scale=()=>{
      const cur=DayChatMarks.current(),secs=[cur,...DayChatMarks.sections(date)];
      const has=k=>secs.some(s=>s.scales?.includes(k));
      return DB.metrics.find(m=>m.k===G.scale&&has(m.k))||DB.metrics.find(m=>(cur.scales||[]).includes(m.k))||DB.metrics.find(m=>has(m.k));
    };
    ask(prompt,[
      ...startOptions(),
      {name:G.can,run:()=>{
        const box=bubble(G.canPrompt);
        for(const x of G.examples)button(box,x.endsWith(': ')?x+'…':x,()=>{if(x.endsWith(': '))DayChatText.handle('Хочу записать в дневник',ask,bubble,null,null,button,home);else submit(x);});
      }}
    ]);
    pending.hello=true;   // приветствие ответа не ждёт
  }
  function reset(){
    setQuote(null);said=null;noted=null;lastCounter=null;lastMark=null;lastSaved=null;linksCtx=null;linksNow=null;lastFact=null;lastJournal=null;delete liveMemo.night;delete liveMemo.own;delete liveMemo.day;globalThis.DayNight?.reset();chatSession++;savingQuantity=false;pending=null;turn++;thread.replaceChildren();field.value='';fitField();send.disabled=true;clear.hidden=true;
  }
  function clearChat(){
    const messages=Array.from(thread.children),question=pending,previousTurn=turn,previousCounter=lastCounter,previousSaved=lastSaved,previousSession=chatSession,previousLinks=[linksCtx,linksNow];
    if(savingQuantity)return;
    reset();greet();
    const clearedAt=turn;
    toast('Переписка очищена',()=>{
      if(turn!==clearedAt)return;
      turn=previousTurn;pending=question;lastCounter=previousCounter;lastSaved=previousSaved;chatSession=previousSession;[linksCtx,linksNow]=previousLinks;thread.replaceChildren(...messages);
      clear.hidden=false;thread.scrollTop=thread.scrollHeight;
    });
  }
  /* Выбор сообщений и время свайпом, как в Meal (общий shared/happy-chat-select.js, Астамур 21.12.2026): подержал сообщение —
     «Ответить» или «Выбрать несколько» (24.12.2026); в выборе кружки, «Копировать», «Выбрать всё», корзина; сверху «Очистить переписку · Готово». Приветствие (первое сообщение) не выбирается;
     с сообщением бота уходит и строка его кнопок. Удаление убирает только из переписки — отметки дня остаются. */
  const picking=window.HappyChatSelect&&HappyChatSelect.attach({
    thread,host:chat,bar:chat,hide:()=>[chat.querySelector('.dc-compose')],
    rows:()=>Array.from(thread.querySelectorAll(':scope>.dc-msg')).slice(1),
    extra:row=>row.dcOptions?[row.dcOptions]:[],
    skip:'button,a,input,textarea,select,label,.dc-options',
    open:()=>chat.classList.contains('on'),
    clear:clearChat,
    toast:(text,undo)=>toast(text,undo),
    // Ответ на сообщение (Астамур 24.12.2026): цитата над полем, разбор — submit(), aboutMessage()
    reply:{
      form:chat.querySelector('.dc-compose'),field,
      mine:row=>row.classList.contains('dc-mine'),
      title:row=>row.classList.contains('dc-mine')?'Ответ себе':openAsk(row)?'Ответ на вопрос':itemsOf(row).length?'Про эту запись':'Ответ Amurio Day',
      text:row=>{
        const parts=Array.from(row.childNodes).filter(n=>n.nodeType===3||n.tagName==='STRONG'),strong=parts.filter(n=>n.tagName==='STRONG');
        return (itemsOf(row).length&&strong.length?strong:parts).map(n=>n.textContent.trim()).filter(Boolean).join(', ').replace(/^[^.?]* · [^.?]*\. (?=.*\?$)/,'');   // у вопроса — сам вопрос, без «24 декабря · Сейчас.»: в строку он иначе не входит
      },
      options:row=>{const q=openAsk(row);return q?q.map(opt=>({name:opt.name,run:()=>submit(opt.name,opt,false,{ask:q,quote:row})})):[];},
      change:row=>{quoted=row;}
    }
  });
  /* Из выбора можно выйти, ничего не удаляя и не копируя (Астамур, 23.12.2026): снята последняя галочка — выбор закрыт;
     провёл слева направо — тоже. «Готово» сверху работает как раньше. Делается здесь, а не в общем файле: он один с Sport. */
  if(picking){
    const atEnd=()=>thread.scrollHeight-thread.scrollTop-thread.clientHeight<4;
    const leave=end=>{if(picking.on())picking.stop();if(end)thread.scrollTop=thread.scrollHeight;};   // был виден конец переписки — он и остаётся над строкой ввода
    chat.addEventListener('click',()=>{if(!picking.on())return;const end=atEnd();
      setTimeout(()=>{if(!picking.on()||!thread.querySelector('.hcsPick'))leave(end);},0);},true);
    let from=null;
    thread.addEventListener('pointerdown',e=>{from=picking.on()?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;},{passive:true});
    thread.addEventListener('pointermove',e=>{
      if(!from||e.pointerId!==from.id)return;
      const dx=e.clientX-from.x,dy=Math.abs(e.clientY-from.y);
      if(dx>=56&&dx>dy*2){from=null;leave(atEnd());}   // 56 — как у свайпа времени (--happy-size-chat-time)
    },{passive:true});
    for(const type of ['pointerup','pointercancel'])thread.addEventListener(type,()=>{from=null;},{passive:true});
  }
  // Клавиатура открылась, а до этого был виден конец переписки — держим последнее сообщение над строкой ввода.
  // (Общий код клавиатуры делает то же, но в Day экран сжимается раньше, чем он успевает это заметить.)
  let stickToEnd=false;
  const atEnd=()=>thread.scrollHeight-thread.scrollTop-thread.clientHeight<8;
  if(field.addEventListener&&window.ResizeObserver){
    field.addEventListener('focus',()=>{stickToEnd=atEnd();});
    field.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==field)stickToEnd=false;},1500));
    for(const name of ['touchmove','wheel'])thread.addEventListener(name,()=>{stickToEnd=false;},{passive:true});
    new ResizeObserver(()=>{if(stickToEnd)thread.scrollTop=thread.scrollHeight;}).observe(thread);
  }
  let chatOwner=null;
  function navigate(name,previous){
    const inChat=name==='day-chat',inRules=name==='day-chat-rules';
    // Клавиатура телефона — общий shared/happy-keyboard.js (с Day 62.10): главный экран подогнан под видимую часть,
    // строка ввода стоит над клавиатурой, переписка (data-happy-kb-end) держится у последнего сообщения.
    // После входа фокус мог прокрутить внешнюю страницу под закреплённым чатом.
    if(inChat)document.body.scrollTo(0,0);
    if(inChat||inRules){
      // Другой аккаунт или другой день — переписка прежняя не нужна: начинаем заново.
      let who=null;try{who=(DayData.account.current()?.uid||'')+'|'+todayISO();}catch(e){}
      if(thread.childElementCount&&who!==chatOwner)reset();
      chatOwner=who;
      if(!thread.childElementCount)greet();
      if(inChat&&globalThis.DayNight)DayNight.after(null,NIGHT_API,{busy:!nightFree()});   // ночь пришла из трекера, пока чат был закрыт
      if(inChat)thread.scrollTop=thread.scrollHeight;
    }else if((previous==='day-chat'||previous==='day-chat-rules')&&!(window.DayChatLow&&DayChatLow.on())){   // чат остался внизу над страницей — разговор и раздел прежние
      // Ушёл из чата и вернулся — переписка на месте, пока открыта страница; стирает её «Очистить» (09.12.2026).
      from(null);
    }
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    if(chat.classList.contains('on'))go('day');
    else if(document.querySelector('[data-screen="day-chat-rules"].on'))go('settings');
  });
  const homeLine=document.createElement('p');homeLine.className='dc-home';homeLine.hidden=true;
  // Строку «Правила бота» под заголовком заменил кружок «i» в заголовке (Астамур, 07.12.2026).
  // Шапки нет (21.12.2026): строка встаёт под чёрточкой, переписка начинается ниже неё (chat.css).
  chat.querySelector('.grip')?.after(homeLine);
  function from(context){
    home=context&&context.date?{date:context.date,key:context.key||null}:null;
    if(home){
      const section=home.key?DayChatMarks.sections(home.date).find(s=>s.k===home.key):null;
      if(home.key&&!section)home=null;
      else homeLine.textContent='Пишу в «'+(section?section.t:'Сейчас')+'» · '+ruDate(home.date);
    }
    homeLine.hidden=!home;
  }
  window.DayScaleChat={navigate,from,talk:MORE_API,quote:setQuote,clear:clearChat,focusInput(){field.focus();}};   // clear — «Очистить переписку» (тот же путь, что у выбора сообщений); им же пользуются прогоны бота
})();
