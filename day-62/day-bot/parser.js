/* Разбор не создаёт записей. Все варианты сохраняют привязку к живым шкалам. */
const DaySpeech=(()=>{
  const clean=text=>String(text).toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}+−-]+/gu,' ').trim().replace(/\s+/g,' ');
  function repairDictation(raw, words) {
    return raw.replace(/[\p{L}]+/gu, token => {
      const key = clean(token);
      return Object.hasOwn(words.speechErrors,key) ? words.speechErrors[key] : token;
    });
  }
  const has=(text,phrase)=>phrase&&(' '+text+' ').includes(' '+clean(phrase)+' ');
  function without(text,phrases){
    for(const phrase of phrases.filter(Boolean).sort((a,b)=>b.length-a.length)){
      text=(' '+text+' ').replaceAll(' '+clean(phrase)+' ',' ').trim();
    }
    return text;
  }
  function dateHints(text,w){
    return Object.keys(w.dates).filter(key=>w.dates[key].some(p=>has(clean(text),p)));
  }
  function target(text,sections,words){
    const phrases=new Map();
    function add(phrase, section){
      const key=clean(phrase);
      if(!phrases.has(key))phrases.set(key,new Set());
      phrases.get(key).add(section);
    }
    // Свой раздел наблюдения (ob_, day-obs.js) соседом «до обеда» не считается, а с именем шкалы («Сухость») по имени не зовётся.
    const usual=sections.filter(s=>!/^ob_/.test(s.k)),echo=s=>typeof DayObs!=='undefined'&&DayObs.echo?.(s);
    for(const s of sections){
      for(const p of [echo(s)?null:s.t,s.w,...(words.sections[s.k]||[])].filter(Boolean))add(p,s);
      for(const p of words.before[s.k]||[])add(p,usual[usual.indexOf(s)-1]||null);
    }
    const targets=new Set();
    for(const [phrase,matches] of [...phrases].sort(([a],[b])=>b.length-a.length)){
      if(!has(text,phrase))continue;
      for(const match of matches)targets.add(match);
      text=without(text,[phrase]);
    }
    return {text:without(text,words.now),targets:[...targets]};
  }
  function choices(metric){
    const step=Number.isInteger(metric.lo)&&Number.isInteger(metric.hi);
    const labels=step?Array.from({length:metric.hi-metric.lo+1},(_,i)=>metric.w?.[i]||String(metric.lo+i)):metric.w||[];
    return labels.map((label,i)=>({metric,label,value:step?metric.lo+i:1+6*i/Math.max(labels.length-1,1)}));
  }
  // Каждый блок используется один раз, а неузнанный остаток отклоняет фразу.
  function matchesParts(text,parts){
    function match(rest,remaining){
      if(!remaining.length)return !rest;
      return remaining.some((alternatives,i)=>{
        const others=remaining.filter((_,j)=>i!==j);
        return alternatives.some(phrase=>!phrase
          ? match(rest,others)
          : (rest===phrase||rest.startsWith(phrase+' '))&&match(rest.slice(phrase.length).trimStart(),others));
      });
    }
    return match(text,parts);
  }
  function ordinal(text, w) {
    const value = without(text,['на']);
    const index = w.ordinals.findIndex(forms=>forms.includes(value));
    if (index >= 0) return index + 1;
    return /^\d+$/u.test(value) ? Number(value) : null;
  }
  function interpret(text,section,metrics,w){
    const active=metrics.filter(m=>section.scales?.includes(m.k));
    text=text.replace(w.conversational,'');
    const matches=[];
    const namesOf=metric=>[metric.t,...(w.metrics[metric.k]||[])];
    const namedMetrics=metrics.filter(m=>namesOf(m).some(n=>has(text,n)));
    const known=w.knownScales.find(item=>[item.name,...item.aliases].some(n=>has(text,n))||item.pattern?.test(text));
    if(known&&!namedMetrics.length)return {unconfigured:known.name};
    if(namedMetrics.length===1){
      const metric=namedMetrics[0], rest=without(without(text,namesOf(metric)),w.fillers);
      const options=choices(metric);
      // Шкала с цифрами без подписей: «на семь», «на 7» — это само деление (08.12.2026).
      if (Number.isInteger(metric.lo)) {
        const said = without(rest,['на']);
        const word = (w.quantity?.numbers || []).findIndex(forms => forms.includes(said));
        const n = /^\d+$/u.test(said) ? Number(said) : word >= 0 ? word : null;
        const hit = n === null ? null : options.find(o => o.value === n && o.label === String(n));
        if (hit) return active.includes(metric) ? {options:[hit]} : {missing:metric.t,missingKey:metric.k};
      }
      const position = ordinal(rest,w);
      if (position !== null && (!Number.isInteger(metric.lo) || has(text,'на'))) {
        if (!active.includes(metric)) return {missing:metric.t,missingKey:metric.k};
        return {options,candidate:options[position-1],position,needsValue:true};
      }
      const literal=options.filter(o=>[o.label,...(w.labels[o.label]||[])].some(label=>clean(label)===rest));
      const degree=w.degreeForms.find(forms=>forms.includes(rest));
      const duration=w.shortDuration;
      if(matchesParts(rest,duration.parts)){
        if(!active.includes(metric))return {missing:metric.t, missingKey:metric.k};
        const short=options.filter(o=>duration.labels.includes(clean(o.label)));
        return {options:short.length===1?short:options,needsValue:short.length!==1,pastDuration:true};
      }
      if(literal.length||!rest||degree||matchesParts(rest,w.appeared)){
        if(!active.includes(metric))return {missing:metric.t, missingKey:metric.k};
        if(literal.length)return {
          options:literal,
          needsValue:literal.length>1,
          pastDuration:w.durationScales[metric.k]?.includes(rest)
        };
        const equivalent=degree?options.filter(o=>degree.includes(clean(o.label))):[];
        if(equivalent.length===1)return {options:equivalent};
        if(options.length)return {options,needsValue:true};
      }
    }
    for(const metric of namedMetrics.length?namedMetrics.filter(m=>active.includes(m)):active){
      const rest=without(text,namesOf(metric)), options=choices(metric);
      for(const option of options){
        const aliases=[option.label,...(w.labels[option.label]||[])];
        if(aliases.some(a=>has(rest,a))&&!without(without(rest,aliases),w.fillers)){
          matches.push(option);
        }
      }
    }
    if(matches.length)return {options:matches};
    if(!namedMetrics.length){
      const available=metrics.filter(m=>!active.includes(m)).flatMap(m=>choices(m))
        .filter(o=>[o.label,...(w.labels[o.label]||[])].some(l=>clean(l)===without(text,w.fillers)));
      if(new Set(available.map(o=>o.metric.k)).size===1){
        const metric=available[0].metric;
        return {missing:metric.t,missingKey:metric.k};
      }
    }
    for(const rule of w.readings){
      if((rule.namedOnly||namedMetrics.length)&&!namedMetrics.some(m=>m.k===rule.metric))continue;
      const definition=metrics.find(m=>m.k===rule.metric);
      const named=without(text,[definition?.t,...(w.metrics[rule.metric]||[])]);
      if (rule.parts ? !matchesParts(text,rule.parts) : !rule.pattern.test(definition && namedMetrics.includes(definition) ? named : text)) continue;
      const metric=active.find(m=>m.k===rule.metric);
      if(!metric)return {missing:metrics.find(m=>m.k===rule.metric)?.t||w.scaleNames[rule.metric],missingKey:rule.metric};
      const all=choices(metric);
      const exact=all.filter(o=>o.label===rule.label);
      return {options:exact.length?exact:all,confirm:rule.confirm,needsValue:exact.length!==1,suggested:rule.suggested};
    }
    if(namedMetrics.length===1){
      const metric=namedMetrics[0];
      return active.includes(metric)?{options:choices(metric),needsValue:true}:{missing:metric.t,missingKey:metric.k};
    }
    return null;
  }
  function parse(raw,sections,current,metrics,w,{yesterday=false,selected=null,home=null}={}){
    if(/[?«»"]/u.test(raw)||w.blocked.test(clean(raw))||w.replies.includes(clean(raw)))return {};
    const correction=raw.toLowerCase().split(w.correction);
    if(correction.length>2)return {};
    // Сначала пробуем высказывание целиком: запятая после «запиши» или «вчера»
    // не отделяет второе ощущение. Для сложной фразы сохраняем границы её частей.
    const pieces=correction[0].split(w.join);
    let targets=[], parts=[];
    for(const piece of pieces){
      let text=without(clean(piece),[...w.introductions,...Object.values(w.dates).flat()]);
      const route=target(text,sections,w);
      targets.push(...route.targets);
      if(route.text)parts.push(route.text);
    }
    targets=[...new Set(targets)];
    if(targets.length>1)return {conflict:true};
    if(!parts.length)return {};
    const explicitNow = w.now.some(hint=>has(clean(raw),hint));
    const unqualified = !selected && !targets.length && !explicitNow;
    // home — раздел, из которого открыт чат: без раздела во фразе пишем туда, «сейчас» во фразе — в «Сейчас».
    let section = selected || targets[0] || (explicitNow && !yesterday ? current : home || (yesterday ? null : current));
    if (unqualified && parts.length === 1 && correction.length === 1) {
      const phrase = parts[0];
      const global = interpret(phrase,{scales:metrics.map(m=>m.k)},metrics,w);
      const keys = new Set(global?.options?.map(o=>o.metric.k));
      const [key] = keys;
      if (keys.size === 1 && (global.pastDuration || !section?.scales?.includes(key))) {
        const eligible = [...sections,...(yesterday ? [] : [current])]
          .filter(s=>s.scales?.includes(key));
        // Чат открыт из раздела, а шкалы в нём нет: показать, где она есть, и предложить добавить сюда (03.12.2026).
        if (home && section === home && !home.scales?.includes(key)) {
          return {needsSection:true,sectionChoices:eligible,metricName:global.options[0].metric.t,metricKey:key,missingHere:home};
        }
        if (eligible.length === 1) section = eligible[0];
        if (eligible.length > 1) {
          return {needsSection:true,sectionChoices:eligible,metricName:global.options[0].metric.t,metricKey:key,shortSectionQuestion:true};
        }
      }
    }
    // Две шкалы без раздела, и в «Сейчас» нет ни одной: раздел тот, где стоят обе; таких несколько — вопрос (23.12.2026).
    if (unqualified && !home && parts.length > 1 && correction.length === 1) {
      const all = {scales:metrics.map(m=>m.k)};
      const keys = parts.map(p => { const ks = new Set(interpret(p,all,metrics,w)?.options?.map(o=>o.metric.k)); return ks.size === 1 ? [...ks][0] : null; });
      if (keys.every(k => k && !section?.scales?.includes(k))) {
        const eligible = sections.filter(s=>keys.every(k=>s.scales?.includes(k)));
        if (eligible.length === 1) section = eligible[0];
        if (eligible.length > 1) return {needsSection:true,sectionChoices:eligible};
      }
    }
    if(!section){
      const intent=parts.length===1&&interpret(parts[0],{scales:metrics.map(m=>m.k)},metrics,w);
      if(intent?.unconfigured)return {unconfigured:intent.unconfigured};
      const possible=sections.some(s=>parts.every(p=>interpret(p,s,metrics,w))||interpret(parts.join(' '),s,metrics,w));
      return possible?{needsSection:true}:{};
    }
    const read=text=>interpret(text,section,metrics,w);
    const joined=read(parts.join(' '));
    // Кусок фразы при «шкалы нет в разделе» — чтобы после «Добавить» прочитать его ещё раз (03.12.2026).
    // «Немного тревожно, энергия бодро»: вместе шкала неясна, а по частям это две разные отметки (перепроверка 23.12.2026).
    const apart=joined?.needsValue&&parts.length>1?parts.map(read):[];
    const split=apart.length>1&&apart.every(i=>i?.options?.length&&new Set(i.options.map(o=>o.metric.k)).size===1)&&apart.some(i=>!i.needsValue)
      &&new Set(apart.map(i=>i.options[0].metric.k)).size===apart.length;
    let intents=joined&&!split?[joined.missing?{...joined,phrase:parts.join(' ')}:joined]:parts.map(p=>{const i=read(p);return i?.missing?{...i,phrase:p}:i;});
    if(intents.some(i=>!i))return {};
    if(correction.length===2){
      const rest = without(clean(correction[1]),w.introductions);
      const original = intents.length === 1 ? intents[0] : null;
      const inherited = original?.position != null && ordinal(rest,w) !== null ?
        original.options[0]?.metric : null;
      const fix = read(inherited ? clean(inherited.t) + ' ' + rest : rest);
      if (!fix?.options || !original?.options) return {};
      const keys=new Set(original.options.map(o=>o.metric.k));
      const options=fix.options.filter(o=>keys.has(o.metric.k));
      if(!options.length)return {};
      intents=[{...fix,options}];
    }
    return {section,intents};
  }
  // Каждая явно названная часть дня получает свои раздел, шкалу и подписи.
  function periods(raw, sections, metrics, w) {
    if (/[?«»"]/u.test(raw) || w.blocked.test(clean(raw)) || w.correction.test(raw)) return null;
    const pieces = raw.split(w.join).map(p=>p.trim()).filter(Boolean);
    const plans = [];
    for (const piece of pieces) {
      const text = without(clean(piece),[...w.introductions,...Object.values(w.dates).flat()]);
      const daytime = w.daytime.some(p => has(text,p));
      const routed = target(daytime ? without(text,w.daytime) : text,sections,w);
      if (daytime && routed.targets.length || routed.targets.length > 1) return null;
      if (!daytime && !routed.targets[0]) return null;
      const named = daytime ? sections.filter(s => clean(s.t)==='день' || w.daytime.includes(clean(s.w))) : routed.targets;
      if (named.length===1 && named[0]) {
        const intent=interpret(routed.text,named[0],metrics,w);
        if (intent?.missing || intent?.unconfigured) {
          plans.push({choices:[{section:named[0],intent}],direct:true,daytime,phrase:piece});
          continue;
        }
      }
      const choices = sections.map(section => ({section,intent:interpret(routed.text,section,metrics,w)}))
        .filter(row => row.intent?.options?.length);
      const preferred = choices.filter(row => named.includes(row.section));
      if (!choices.length && !interpret(routed.text,{scales:metrics.map(m=>m.k)},metrics,w)) return null;
      plans.push({choices:preferred.length?preferred:choices, direct:preferred.length===1, daytime, phrase:piece});
    }
    if (plans.length > 1 && plans.every(p => p.direct && !p.daytime && p.choices[0].section === plans[0].choices[0].section)) return null;
    if (!plans.length || plans.length===1 && plans[0].direct && !plans[0].daytime) return null;
    return plans;
  }

  // Находит во фразе другой день: «позавчера», «28 ноября», «28.11», «28-го», «3 дня назад», «в пятницу».
  // Возвращает куски фразы и их даты; ничего не записывает.
  function days(raw, w, clock = new Date()) {
    const d = w.days, iso = date => {
      const y = date.getFullYear(), m = String(date.getMonth()+1).padStart(2,'0'), day = String(date.getDate()).padStart(2,'0');
      return y + '-' + m + '-' + day;
    };
    const today = new Date(clock); today.setHours(12,0,0,0);
    const shift = n => { const x = new Date(today); x.setDate(x.getDate() - n); return x; };
    const exact = (y, m, day) => {
      const x = new Date(y, m, day, 12);
      return x.getMonth() === m && x.getDate() === day ? x : null;
    };
    const recent = (m, day) => {
      const x = exact(today.getFullYear(), m, day);
      if (!x) return null;
      // Без года — ближайшая такая дата; далёкое будущее значит прошлый год («28 декабря» в январе).
      return x - today > 183 * 864e5 ? exact(today.getFullYear() - 1, m, day) : x;
    };
    const alt = list => list.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const numbers = (w.quantity?.numbers || []).map((forms, n) => forms.map(f => [f, n])).flat();
    const numberOf = t => /^\d+$/u.test(t) ? Number(t) : numbers.find(([f]) => f === t)?.[1];
    const lead = '(?:(?:' + alt(d.lead) + ')\\s+)?';
    const word = '(?![\\p{L}\\d])', start = '(?<![\\p{L}\\d])';
    const rules = [
      [new RegExp(start + lead + '(?:' + alt(d.dayBefore) + ')' + word, 'giu'), () => shift(2)],
      [new RegExp(start + lead + '(?:' + alt(w.dates.yesterday) + ')' + word, 'giu'), () => shift(1), 'plain'],
      [new RegExp(start + lead + '(?:' + alt(w.dates.today) + ')' + word, 'giu'), () => shift(0), 'plain'],
      [new RegExp(start + lead + '(\\d{1,2})\\s+(' + alt(d.months) + ')(?:\\s+(\\d{4}))?' + word, 'giu'),
        m => { const mon = d.months.indexOf(m[2].toLowerCase()), day = Number(m[1]);
          return m[3] ? exact(Number(m[3]), mon, day) : recent(mon, day); }],
      [new RegExp(start + lead + '(\\d{1,2})\\.(\\d{1,2})(?:\\.(\\d{2}|\\d{4}))?' + word, 'giu'),
        m => { const mon = Number(m[2]) - 1, day = Number(m[1]);
          if (m[3]) return exact(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mon, day);
          return recent(mon, day); }],
      [new RegExp(start + lead + '(\\d{1,2})-?го(?:\\s+числа)?' + word, 'giu'),
        m => { const day = Number(m[1]);
          const here = exact(today.getFullYear(), today.getMonth(), day);
          if (here && here <= today) return here;
          const back = new Date(today.getFullYear(), today.getMonth() - 1, 1, 12);
          return exact(back.getFullYear(), back.getMonth(), day); }],
      [new RegExp(start + '(\\d{1,2}|' + alt(numbers.map(([f]) => f)) + ')\\s+(?:' + alt(d.dayUnits) + ')\\s+' + d.ago + word, 'giu'),
        m => { const n = numberOf(m[1].toLowerCase()); return Number.isInteger(n) ? shift(n) : null; }],
      [new RegExp(start + '(?:' + alt(d.lead) + ')\\s+(?:(?:' + alt(d.last) + ')\\s+)?(' + alt(d.weekdays.flat()) + ')' + word, 'giu'),
        m => { const target = d.weekdays.findIndex(f => f.includes(m[1].toLowerCase()));
          return shift((today.getDay() - target + 7) % 7); }]
    ];
    const found = [];
    const text = String(raw).replaceAll('ё','е').replaceAll('Ё','Е');
    for (const [pattern, read, plain] of rules) {
      for (const m of text.matchAll(pattern)) {
        if (found.some(f => m.index < f.end && f.start < m.index + m[0].length)) continue;
        const date = read(m);
        found.push({text:raw.slice(m.index, m.index + m[0].length), start:m.index, end:m.index + m[0].length, iso:date ? iso(date) : null, plain:!!plain});
      }
    }
    // Только «вчера» и «сегодня» разбирает прежний путь.
    return found.every(f => f.plain) ? [] : found.sort((a, b) => a.start - b.start);
  }

  /* Свои названия человека — один узнаватель для шкал, подписей, тегов и счётчиков (Астамур, 08.12.2026).
     Слова сравниваются без окончаний, по общему началу и с одной неверной буквой у длинных слов.
     Возвращает фразу, где узнанное заменено точным названием, или null. Сам ничего не записывает. */
  function sameWord(a, b, o) {
    if (a === b) return true;
    const stem = x => { let s = x.replace(o.endings, ''); s = s.replace(/[аеиоуыьюя]+$/u, ''); return s.length >= o.stem ? s : x; };
    if (Math.min(a.length, b.length) >= o.stem && stem(a) === stem(b)) return true;
    // «Заметка» — слово команды, а не подпись «заметно».
    if (o.apart.includes(a) || o.apart.includes(b)) return false;
    let n = 0; while (n < a.length && a[n] === b[n]) n++;
    if (Math.min(a.length, b.length) >= o.prefix && n >= o.prefix && n >= Math.max(a.length, b.length) - 2) return true;
    if (Math.min(a.length, b.length) < o.typo || Math.abs(a.length - b.length) > 1) return false;
    // Одна буква: замена, пропуск или лишняя.
    let i = 0, j = 0, miss = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++miss > 1) return false;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
    }
    return miss + (a.length - i) + (b.length - j) <= 1;
  }
  function ownNames(raw, profile, w) {
    const o = w.own, words = clean(raw).split(' ').filter(Boolean);
    if (!words.length) return null;
    const numbers = new Set((w.quantity?.numbers || []).flat().concat(w.quantity?.tens || []));
    const glue = new Set([...o.glue, ...w.fillers, ...w.introductions.flatMap(x => x.split(' ')), ...(profile.sections || []).flatMap(x => clean(x).split(' '))]);
    const isValue = x => /^\d+$/u.test(x) || numbers.has(x);
    const items = [];
    const add = (kind, name, extra = {}) => {
      const parts = clean(name).split(' ').filter(x => x && !o.skip.includes(x));
      if (parts.length && !parts.every(isValue)) items.push({kind, name, parts, ...extra});
    };
    for (const m of profile.scales || []) { add('scale', m.t, {key:m.k}); for (const l of m.w || []) if (l) add('label', l, {key:m.k}); }
    for (const t of new Set(profile.tags || [])) add('tag', t);
    for (const c of profile.taps || []) add('tap', c.t);
    for (const c of profile.times || []) add('time', c.t);
    for (const item of items) {
      const used = [];
      item.exact = true;
      for (const part of item.parts) {
        const at = words.findIndex((x, i) => !used.includes(i) && sameWord(x, part, o));
        if (at < 0) continue;
        if (words[at] !== part) item.exact = false;
        used.push(at);
      }
      item.at = used; item.full = used.length === item.parts.length;
    }
    const taken = new Set(), chosen = [];
    const free = item => item.at.every(i => !taken.has(i));
    const take = item => { item.at.forEach(i => taken.add(i)); chosen.push(item); };
    // Полное название раньше части, длинное раньше короткого, точное раньше похожего.
    const full = items.filter(x => x.full).sort((a, b) => b.parts.length - a.parts.length || b.exact - a.exact);
    for (const item of full) {
      if (!free(item)) continue;
      // Одно и то же слово подходит двум разным названиям одинаково — не угадываем.
      const rivals = full.filter(x => x !== item && x.name !== item.name && x.kind !== 'label' && item.kind !== 'label' && x.parts.length === item.parts.length && x.exact === item.exact && x.at.join() === item.at.join());
      if (rivals.length) return null;
      take(item);
    }
    let confirm = null;
    if (!chosen.some(x => x.kind !== 'label')) {
      const hasValue = words.some((x, i) => !taken.has(i) && isValue(x)) || chosen.length > 0;
      let partial = items.filter(x => !x.full && x.at.length && x.kind !== 'label' && free(x));
      if (hasValue) partial = partial.filter(x => x.kind === 'scale' && (!chosen.length || chosen.every(l => l.key === x.key)));
      if (partial.length === 1) { take(partial[0]); if (partial[0].kind !== 'scale') confirm = partial[0].name; }
      else if (partial.length > 1) return null;
    }
    if (!chosen.length || chosen.every(x => x.exact && x.full)) return null;
    // «Сухости нет, раздражения нет»: одна и та же подпись стоит у двух шкал.
    const again = new Set(chosen.some(x => x.kind === 'scale') ? items.filter(x => x.kind === 'label' && x.exact && x.parts.length === 1 && chosen.some(c => c.kind === 'scale' && c.key === x.key)).map(x => x.parts[0]) : []);
    if (words.some((x, i) => !taken.has(i) && !glue.has(x) && !isValue(x) && !again.has(x))) return null;
    // Запятые между отметками остаются: «сухость слегка, раздражения нет» — две шкалы, а не одна (23.12.2026).
    const gaps = String(raw).split(/[\p{L}\p{N}+−-]+/gu).slice(1);
    let out = '', comma = false;
    words.forEach((x, i) => {
      const item = chosen.find(c => c.at.includes(i));
      const said = !item ? x : Math.min(...item.at) === i ? item.name : null;
      if (said) { out += (out ? comma ? ', ' : ' ' : '') + said; comma = false; }
      const next = chosen.find(c => c.at.includes(i + 1));
      if (/[,;]/u.test(gaps[i] || '') && !(item && item === next)) comma = true;
    });
    return {text:out, confirm};
  }
  return {periods,parse,clean,dateHints,target,without,has,choices,repairDictation,days,ownNames,sameWord};
})();
if(typeof module!=='undefined')module.exports=DaySpeech;

/* Вопросы о журнале используют названия выбранного аккаунта. Нераспознанный
   остаток нельзя отбросить: иначе вопрос о своей шкале даст чужую сводку. */
function dayMarksQuestion(raw, metrics, sections) {
  const text = DaySpeech.clean(raw);
  const words = text.split(' ');
  const read = words.some(w => /^(покажи|показать|напомни|посмотреть|посмотри|что|какое|какие|какая|какой|есть)$/.test(w));
  const question = raw.trim().endsWith('?');
  const week = / на этой неделе$/u.test(text);
  if (!read && !question && !week) return null;
  if (!week && words.some(w => /^(вчера|позавчера|завтра|недел.*|месяц.*)$/.test(w))) {
    return {message:'Могу показать сохранённые отметки за сегодня.'};
  }
  if (words.includes('означает')) return null;
  let rest = ' ' + (week ? text.replace(/ на этой неделе$/u,'') : text) + ' ';
  function match(items, aliases) {
    const matches = [];
    const forms = items.flatMap(item => aliases(item).filter(Boolean).map(form => ({item, form:DaySpeech.clean(form)})));
    forms.sort((a,b) => b.form.length-a.form.length);
    for (const {form} of forms) {
      if (!rest.includes(' '+form+' ')) continue;
      const peers = forms.filter(x => x.form === form);
      for (const peer of peers) if (!matches.includes(peer.item)) matches.push(peer.item);
      rest = rest.replaceAll(' '+form+' ',' ');
    }
    return matches;
  }
  const ms = match(metrics,m => [m.t, ...(DayScaleWords.metrics[m.k] || []),
    ...(m.t.endsWith('ость') ? [m.t.slice(0,-1)+'и'] : [])]);
  const ss = match(sections,s => [s.t,s.w,...(DayScaleWords.sections[s.k] || [])]);
  const metric = ms[0], section = ss[0];
  const asked = DayScaleWords.dayAsk?.journal || [];
  const journal = words.some(w => /^(отмет.*|отмеч.*|журнал.*|записано|записи)$/.test(w) || asked.includes(w));
  if (!journal && !metric && !section && !words.includes('сегодня') && !words.some(w => /^шкал|^раздел/.test(w))) return null;
  if (ms.length>1 || ss.length>1) return {message:'Уточни одну шкалу или один раздел.'};
  const scope = {metric,section,week};
  // «Тревожность сильно?» — раздел не назван: тот же выбор «посмотреть или поставить» (пилот Олега, 18.12.2026).
  if (!read && question && metric && metric.w?.some(w => w && DaySpeech.clean(w) === rest.trim())) {
    return {...scope,choice:true};
  }
  const filler = /^(а|и|за|в|у|я|мои|мой|моем|моём|меня|с|мне|уже|там|стояло|было|была|были|ли|есть|пожалуйста|какие-нибудь|что|как|какое|какие|какая|какой|по|про|разделе|раздел|шкале|шкалу|шкала|сегодня|сегодняшние|день|покажи|показать|напомни|посмотри|посмотреть|отметил|отметила|отмечено|отметки|отметка|отметку|журнале|журнал|записано|записи)$/;
  if (rest.trim().split(/\s+/).some(w => w && !filler.test(w) && !asked.includes(w))) {
    return {message:'Уточни название шкалы или раздела, по которому показать отметки.'};
  }
  return read || metric || section || week ? scope : null;
}
