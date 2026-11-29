(() => {
  const chat=document.querySelector('#day-chat');
  const thread=chat.querySelector('.dc-thread');
  const field=chat.querySelector('input');
  const send=chat.querySelector('[type=submit]');
  const clear=chat.querySelector('.dc-clear');
  let pending=null, turn=0;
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

  function choose(context, intents, done = () => {}) {
    const groups = new Map(), questions = [];
    for (const intent of intents) {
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
      const precise = group.filter(i => i.options.length === 1 && !i.confirm);
      const options = [...new Map(group.flatMap(i => i.options).map(o => [o.value, o])).values()];
      if (precise.length && options.length === 1) ready.push(options[0]);
      else questions.push({options, confirm:group[0].confirm});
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
        if (list.length === 1) { commit(context, list); next(); return; }
        show('Как отметить шкалу «' + list[0].metric.t + '»?', list.map(o => ({
          name:o.label, run:() => { commit(context, [o]); next(); }
        })));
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

  function routeQuantity(date, result, tag, sections, explicitDate) {
    const owner = DayData.account.current()?.uid, session = chatSession;
    const active = () => owner === DayData.account.current()?.uid && session === chatSession;
    function select(list, action, askEvenIfAlone = false, prompt = result.prompt) {
      if (!active()) throw Error('Аккаунт изменился. Повтори фразу.');
      if (list.length === 1 && !askEvenIfAlone) return action(list[0]);
      const choices = list.map((c,i) => ({
        name:list.some(other => other !== c && other.t === c.t) ? c.t + ' (' + (i+1) + ')' : c.t,
        run:() => action(c)
      }));
      if (result.alternatives) choices.push({name:'Пропустить',run:() => bubble('Счётчик остался прежним.')});
      if (result.water) choices.push({name:'Отмена',run:() => bubble('Счётчик остался прежним.')});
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
    }
    function waterStep(list, count, day, note = '') {
      if (!active()) throw Error('Аккаунт изменился. Повтори фразу.');
      if (!list.length) { lastCounter = null; bubble('На главной нет счётчика воды.'); return; }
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
          {name:'Отмена',run:() => bubble('Счётчик остался прежним.')}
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
    if (result.water) {
      resolveWater(result.water.unit,result.water.count,date,result.counters);
    } else if (result.units) {
      select(result.units, c => {
        ask('Сколько добавить к счётчику «' + c.t + '»? Ответь числом.', [
          ...[1,2,3].map(n => ({name:String(n),run:() => add(c,n)})),
          {name:'Отмена',run:() => bubble('Счётчик остался прежним.')}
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
          bubble(ruDate(date) + ' · «' + c.t + '» сейчас ' + tapTotal(DB.days[date],c.k) + '. Чтобы прибавить, скажи «плюс» и количество.');
        } else add(c,result.matches.find(m => m.counter === c).n);
      };
      if (tag?.groups && !result.matches.some(m => m.explicit)) {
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
      if (plan.direct && row.intent.options.length === 1 && !row.intent.confirm) {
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

  function processPhrase(answer, clock = new Date(), retry = null) {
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
      bubble('Ты назвал два дня. Пришли отдельную фразу для каждого дня. Ничего не записано.');
      return;
    }
    const yesterday = hints.includes('yesterday');
    const date = spokenDate(hints[0],clock), sections = DayChatMarks.sections(date);
    const quantity = DayQuantity.read(answer,counters,sections);
    const continues = quantity?.pick && quantity.again && !hints.length &&
      lastCounter && lastCounter.owner === DayData.account.current()?.uid && counters.some(c => c.k === lastCounter.key && c.t === lastCounter.name);
    const message = DayChatMarks.available(continues ? lastCounter.date : date);
    if (message) { bubble(message + ' Фраза осталась в чате.'); return; }

    function route(selected = null) {
      const parsed = DaySpeech.parse(answer, sections, DayChatMarks.current(), DB.metrics, DayScaleWords, {yesterday, selected});
      const tag = selected ? null : DayTagSpeech.parse(answer,sections,DayChatMarks.current());
      if (!selected && quantity) {
        routeQuantity(date,quantity,tag,sections,hints.length > 0);
        return;
      }
      lastCounter = null;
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
      } else if (parsed.needsSection && sections.length) {
        ask(ruDate(date) + ' · В каком разделе отметить?', sections.map(s => ({name:s.t, run:() => route(s)})));
      } else if (parsed.section && parsed.intents) {
        choose({date, section:parsed.section}, copy(parsed.intents));
      } else {
        bubble('Не разобрал, какую отметку поставить. Фраза осталась в чате.');
      }
    }
    route();
  }

  function submit(text, chosen = null) {
    const answer = text.trim();
    if (!answer || savingQuantity) return;
    const prior = pending;
    pending = null; turn++;
    thread.querySelectorAll('[data-choice]').forEach(b => { b.disabled = true; });
    clear.hidden = false; field.value = ''; send.disabled = true;
    bubble(answer, true);
    try {
      if (DayChatText.handle(text,ask,bubble,prior,chosen)) { lastCounter=null; return; }
    } catch (e) { bubble(e.message); return; }
    if (DayScaleWords.distress.test(answer)) {
      bubble('Мне жаль, что тебе сейчас так тяжело. Если есть риск навредить себе, позвони в местную экстренную службу или попроси кого-то рядом побыть с тобой. Твои слова пока в чате.');
      return;
    }
    try {
      const matches = (prior || []).filter(o => DaySpeech.clean(o.name) === DaySpeech.clean(answer));
      if (chosen && prior?.includes(chosen)) chosen.run();
      else if (matches.length === 1) matches[0].run();
      else if (matches.length > 1) ask('Какой вариант выбрать?', matches);
      else if (!prior?.reply?.(answer)) processPhrase(answer,undefined,prior?.retry);
    } catch (e) { bubble(e.message + ' Фраза осталась в чате.'); }
  }
  chat.querySelector('form').onsubmit=e=>{e.preventDefault();submit(field.value);};
  field.oninput=()=>{send.disabled=!field.value.trim();};
  chat.querySelector('.dc-rules').onclick=()=>go('day-chat-rules');
  function greet(){bubble('Как ты себя чувствуешь? Например: «После обеда совсем нет сил».');}
  function reset(){
    lastCounter=null;chatSession++;savingQuantity=false;pending=null;turn++;thread.replaceChildren();field.value='';send.disabled=true;clear.hidden=true;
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
