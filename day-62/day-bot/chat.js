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
  function available(date){
    if(!DayData.signedIn()||RO||DayData.outdated())return 'Для записи нужен доступ к аккаунту в текущей версии Day.';
    if(DB.days[date]?.locked)return 'Этот день закрыт. Открой замок, чтобы изменить отметку.';
    if(date>todayISO())return 'Будущий день пока нельзя отметить.';
    return '';
  }
  function write(date,key,make){
    const message=available(date);if(message)throw Error(message);
    const cp=day(date).cp,old=cp[key],next=make(old||{});
    if(next)cp[key]=next;else delete cp[key];
    try{if(!saveNow())throw Error('Не удалось сохранить.');}
    catch(error){if(old)cp[key]=old;else delete cp[key];throw error;}
    renderDay();
  }
  function commit(date,row){
    const {section,metric,choice}=row,key=metric.k;
    const liveMetric=DB.metrics.find(m=>m.k===key),liveSection=DB.sections.find(s=>s.k===section.k);
    if(!liveSection?.scales.includes(key)||JSON.stringify(liveMetric)!==JSON.stringify(metric)||pastOf(liveMetric,date)){
      bubble('Настройка шкалы изменилась. Открой раздел и проверь её подписи.');return;
    }
    const visit={id:crypto.randomUUID()},now={t:nowHM(),ms:Date.now()};
    let before;
    const place=ruDate(date)+' · '+section.t+' · '+metric.t;
    try{
      if(DB.days[date]?.cp?.[section.k]?.[key]===choice.value){bubble(place+'\nУже отмечено: '+choice.label+'.');return;}
      write(date,section.k,current=>{
        before=copy(current);
        return HappyCare.editSection(current,before,{...before,[key]:choice.value},visit,now);
      });
      const box=bubble('Сохранено · '+ruDate(date));const line=document.createElement('strong');
      line.textContent=section.t+' → '+metric.t+' → '+choice.label;box.append(line);
      const undo=button(box,'Отменить',()=>{
        try{
          write(date,section.k,current=>{
            if(current[key]!==choice.value||current.at?.[key]?.ms!==now.ms)throw Error('Эта отметка уже изменилась.');
            const restored=copy(current);
            if(!Object.hasOwn(before,key)){
              delete restored[key];
              if(restored.at)delete restored.at[key];
            }
            return HappyCare.editSection(restored,before,before,visit,now);
          });
          undo.remove();box.firstChild.textContent='Отменено · '+ruDate(date);
          line.textContent=section.t+' → '+metric.t;bubble('Вернул прежнее состояние шкалы.');
        }catch(e){bubble(e.message);}
      });
    }catch(e){bubble(e.message+' Фраза осталась в чате.');}
  }
  function narrow(date,rows){
    for(const [group,prompt] of [['section','В каком разделе отметить?'],['metric','Какую шкалу выбрать?'],['choice','Какую отметку поставить?']]){
      const options=new Map();
      for(const r of rows){const k=r[group].k??r[group].value;if(!options.has(k))options.set(k,{name:r[group].t??r[group].label,rows:[]});options.get(k).rows.push(r);}
      if(options.size<2)continue;
      const box=bubble(prompt);pending={date,options:[...options.values()]};
      const marker=turn;
      for(const opt of pending.options)button(box,opt.name,()=>{if(marker===turn)submit(opt.name);}).dataset.choice='';
      return;
    }
    commit(date,rows[0]);
  }
  function submit(text){
    const answer=text.trim();if(!answer)return;
    clear.hidden=false;
    const prior=pending;pending=null;turn++;thread.querySelectorAll('[data-choice]').forEach(b=>{b.disabled=true;});
    field.value='';send.disabled=true;bubble(answer,true);
    if(DayScaleWords.distress.test(answer)){
      bubble('Мне жаль, что тебе сейчас так тяжело. Если есть риск навредить себе, позвони в местную экстренную службу или попроси кого-то рядом побыть с тобой. Твои слова пока в чате.');return;
    }
    if(prior){
      const picked=prior.options.find(x=>x.name.toLocaleLowerCase('ru')===answer.toLocaleLowerCase('ru'));
      if(picked){narrow(prior.date,picked.rows);return;}
    }
    const d=new Date();if(/(?:^|\s)вчера(?:\s|[,.:]|$)/iu.test(answer))d.setDate(d.getDate()-1);
    const date=isoOf(d), message=available(date);
    if(message){bubble(message+' Фраза осталась в чате.');return;}
    if(/сегодня/iu.test(answer)&&/вчера/iu.test(answer)){bubble('Какой день ты имеешь в виду? Повтори фразу с одной датой. Ничего не записано.');return;}
    const rows=dayScaleParse(answer,DB.sections.filter(s=>!s.days?.length||s.days.includes(d.getDay())),DB.metrics,DayScaleWords);
    if(!rows.length){bubble('Пока могу отметить одну шкалу. Например: «После обеда совсем нет сил». Ничего не записано.');return;}
    narrow(date,rows);
  }
  chat.querySelector('form').onsubmit=e=>{e.preventDefault();submit(field.value);};
  field.oninput=()=>{send.disabled=!field.value.trim();};
  chat.querySelector('.dc-rules').onclick=()=>go('day-chat-rules');
  function greet(){bubble('Как ты себя чувствуешь? Например: «После обеда совсем нет сил».');}
  function reset(){
    pending=null;turn++;thread.replaceChildren();field.value='';send.disabled=true;clear.hidden=true;
  }
  clear.onclick=()=>{
    const messages=Array.from(thread.children),question=pending,previousTurn=turn;
    reset();greet();
    const clearedAt=turn;
    toast('Переписка очищена',()=>{
      if(turn!==clearedAt)return;
      turn=previousTurn;pending=question;thread.replaceChildren(...messages);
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
