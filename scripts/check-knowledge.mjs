// Проверка общей базы знаний ботов (shared/happy-knowledge*.js, 21.12.2026). Запуск: node scripts/check-knowledge.mjs
// 1) Живые вопросы людей (bot-libraries/knowledge/questions-ru.json, советник Fable): сколько находят свой ответ.
// 2) Ловушки — похожие по словам записи («спал 4 часа»): ни одна не должна получить ответ из базы.
// 3) Фразы проверок ботов Day, Meal, Sport (записи и вопросы о своих данных): база знаний на них молчит, кроме списка ALLOWED.
// 4) Тревожные фразы (bot-libraries/knowledge/crisis-ru.json): каждая получает текст помощи, похожие безобидные — нет.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import assert from 'node:assert/strict';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const ctx = {localStorage: {_: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = v; }}, Intl, Date, JSON, Set, Math};
ctx.globalThis = ctx; vm.createContext(ctx);
for (const f of ['shared/happy-knowledge-ru.js', 'shared/happy-knowledge.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
const K = ctx.HappyKnowledge, KB = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/knowledge-ru.json'), 'utf8'));
const Q = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/questions-ru.json'), 'utf8'));
// Свой ответ у вопроса — карточка, где он записан слово в слово (23.12.2026). Нигде не записан — пробел базы: карточки о нём нет, в счёт не идёт.
const plain = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const home = new Map(KB.E.flatMap(e => [e.q, ...e.x].map(s => [plain(s), e.id])));
let ok = 0, wrong = 0, none = 0, gaps = 0, traps = 0; const trapHits = [];
for (const l of Q.links) for (const t of l.topics) {
  for (const s of [t.q, ...t.say]) { const got = K.find(s)?.id, want = home.get(plain(s)); if (!want) gaps++; else if (got === want) ok++; else if (got) wrong++; else none++; }
  for (const s of t.traps) { traps++; if (K.find(s)) trapHits.push(s + ' → ' + K.find(s).id); }
}
// Фразы проверок ботов: записи и вопросы о своих записях.
const phrases = [];
for (const f of fs.readdirSync(path.join(root, 'day-62/tests/day-bot')).filter(n => n.endsWith('.txt') && n !== 'advice.txt'/* справка вместо отказа: базе и положено отвечать */)) phrases.push(...fs.readFileSync(path.join(root, 'day-62/tests/day-bot', f), 'utf8').split('\n').filter(Boolean).map(s => s.replace(/^= ?/, ''/* подготовка в наборе */)));
const walk = o => { if (Array.isArray(o)) o.forEach(walk); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (k === 'phrase' && typeof v === 'string') phrases.push(v); else walk(v); } };
for (const f of fs.readdirSync(path.join(root, 'sport-46/sport/bot')).filter(n => /^phrases.*\.json$/.test(n))) walk(JSON.parse(fs.readFileSync(path.join(root, 'sport-46/sport/bot', f), 'utf8')));
// Вопросы о знаниях среди этих фраз — им ответ из базы как раз нужен (решение 21.12.2026).
const ALLOWED = new Set(['что мне делать с бессонницей', 'полезно ли заниматься каждый день', 'сколько надо спать', 'Сколько отдыхать между подходами?', 'как тренировка влияет на энергию', 'помогает ли тренировка от тревожности', 'что влияет на энергию за выходные',
  'что делать, если плохое настроение', 'что делать с тревогой'/* справка вместо отказа, «Да» Астамура 22.12.2026 */,
  'подвернул ногу, что делать', 'сколько раз в неделю тренироваться', 'сколько пить воды на тренировке'/* вопросы о знаниях среди фраз Sport */,
  'что такое серотонин'/* вопрос о знаниях среди фраз Day: было «справки нет», теперь есть ответ, 24.12.2026 */,
  'в чём есть кальций кроме молока', 'планка сколько секунд держать новичку', 'подтягивания как научиться', 'на улице минус десять бегать можно', 'почему щёлкает локоть при отжиманиях',
  'почему немеют руки ночью'/* вопросы о знаниях среди фраз Sport, карточки 1.4, 24.12.2026 */,
  'как правильно приседать', 'как правильно делать присед', 'как делать присед'/* вопросы о технике: у Sport своя инструкция, и она отвечает раньше базы, 24.12.2026 */,
  'как наладить сон', 'тревога сильная, что делать?'/* живая речь Day, 23.12.2026 */,
  'сколько подходов делать на грудь в неделю', 'сколько раз в неделю тренировать мышцу и сколько подходов'/* вопросы о знаниях среди фраз Sport */,
  'сколько шагов в день надо для здоровья', '10000 шагов это обязательно?'/* норма шагов: Day отвечает справкой, 23.12.2026 */,
  'пере тренированность симптомы', 'пульс 150 на беге это нормально', 'пульс 180 при беге опасно ли', 'отдых между подходами на силу сколько минут', 'что лучше бег 30 минут или ходьба час', 'жарко 30 градусов можно ли бегать',
  'спал 4 часа стоит ли идти в зал', 'жим шестьдесят на десять нормально ли это'/* вопросы без знака вопроса в Sport: раньше писались подходом, 23.12.2026 */,
  'купил моногидрат, сколько грамм в день и надо ли пить в дни отдыха', 'нужен ли отдых после ног', 'пере тренированность симптомы'/* то же */]);
const botHits = phrases.filter(s => K.find(s) && !ALLOWED.has(s)).map(s => s + ' → ' + K.find(s).id);
// Готовка, хранение и само приложение: карточка о пользе продукта или о чувстве на такие вопросы молчит (23.12.2026).
const COOK = ['сколько варить лесные грибы', 'как хранить лесные грибы', 'сколько варить печень', 'сколько хранится печень', 'чем заменить яйца в блинах', 'сколько хранятся яйца вкрутую', 'можно сырники без яиц?',
  'сколько хранится пастеризованное молоко после вскрытия', 'открытая банка тунца сколько хранится', 'можно ли заморозить тунца', 'чем заменить булгур', 'как хранить булгур', 'чем заменить кефир', 'можно ли заморозить сок',
  'как растопить шоколад в микроволновке', 'чем заменить сахар в выпечке', 'в суп положить картошку и крупу вместе или по очереди?', 'как сварить постный борщ без мяса',
  'какую соль брать для засолки', 'топ-5, где много витамина C?', 'можно ли есть просроченный йогурт', 'что делать, если масло при жарке начало дымить?', 'как посчитать калории в борще', 'сколько яиц на килограмм фарша',
  'как добавить сауну', 'как удалить злость', 'как исправить благодарность', 'как записать боль в спине', 'как настроить напоминание про психолога', 'почему не записалась сауна?', 'куда пропала благодарность?',
  'где посмотреть прокрастинацию?', 'можно перенести сауну на завтра'];
const aside = COOK.filter(s => K.find(s)).map(s => s + ' → ' + K.find(s).id);
const all = ok + wrong + none;
// Новые ответы второй волны: их собственные формулировки (советник Fable и Opus) должны находить свой ответ.
let ok2 = 0, all2 = 0; for (const e of KB.E.filter(e => /^k3[012]-/.test(e.id))) for (const s of [e.q, ...e.x]) { all2++; if (K.find(s)?.id === e.id) ok2++; }
console.log(`База знаний ${KB.v}: ответов ${KB.E.length}; живые вопросы — свой ответ ${ok} из ${all}, чужой ${wrong}, без ответа ${none}, пробелов базы ${gaps}; ловушки ${trapHits.length} из ${traps}; фразы ботов ${botHits.length} из ${phrases.length}; новые ответы — свой ${ok2} из ${all2}`);
assert.ok(ok2 / all2 >= 0.7, 'новые ответы: свой меньше 70 %');
assert.ok(ok / all >= 0.6, 'свой ответ меньше 60 %');
assert.ok(wrong / all <= 0.08, 'чужой ответ больше 8 %: ' + wrong);
assert.ok(trapHits.length <= 2, 'ловушки: ' + trapHits.join('; '));
assert.deepEqual(botHits, [], 'база отвечает на фразы ботов');
assert.deepEqual(aside, [], 'база отвечает на вопросы о готовке и о приложении');
// Поиск без Haiku (23.12.2026): живой вопрос находит свою карточку или ни одной, чужую — никогда.
{ const live = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/search-ru.json'), 'utf8')).q, foreign = []; let own = 0;
  for (const [s, want] of live) { const ok = want.split('|'); if (ok.includes(K.find(s)?.id || '')) own++;
    for (const x of [s, s.replace(/[?\s]*$/, '?')]) { const got = K.find(x)?.id || ''; if (got && !ok.includes(got)) foreign.push(x + ' → ' + got); } }   // диктовка знака не ставит, а человек ставит
  console.log(`Поиск без Haiku: верно ${own} из ${live.length}, чужая карточка ${foreign.length}`);
  assert.deepEqual(foreign, [], 'чужая карточка');
}
// Отбор для Haiku (23.12.2026): пять похожих карточек вместо одной, нужная — среди них. Пятая часть фраз на время уходит из базы, иначе они нашлись бы слово в слово.
{ const DATA = ctx.HappyKnowledgeData, E = DATA.E;
  const asked = Q.links.flatMap(l => l.topics.flatMap(t => [t.q, ...t.say].map(s => ({s, id: home.get(plain(s))})))).filter(x => x.id); let five = 0;
  for (let part = 0; part < 5; part++) {
    const mine = asked.filter((_, i) => i % 5 === part), hide = new Set(mine.map(x => plain(x.s)));
    DATA.E = E.map(e => { const x = (e.x || []).filter(s => !hide.has(plain(s))); return hide.has(plain(e.q)) ? {...e, q: x[0] || '', x: x.slice(1)} : {...e, x}; });
    for (const x of mine) if (K.top(x.s).some(c => c.id === x.id)) five++;
  }
  DATA.E = E;
  console.log(`Отбор для Haiku: нужная карточка среди пяти у ${five} из ${asked.length}`);
  assert.ok(five / asked.length >= 0.8, 'нужная карточка среди пяти реже 80 %');
  // Вопрос из базы слово в слово — ответ сразу; похожий на карточку вопрос база замечает, запись о еде — нет.
  assert.ok(K.sure('Сколько воды пить в день?') && K.near('сплю по пять часов и срываюсь на всех') && !K.near('гречка 200 грамм и курица'));
  // Каждый вопрос записан у одной карточки и слово в слово находит её; тревожный — текст помощи. «Постоянно нет сил, откуда это берётся» — не «откуда это?» о прошлом ответе.
  for (const e of KB.E) for (const s of [e.q, ...e.x]) { assert.ok(K.crisis(s) || K.find(s, true)?.id === e.id, `«${s}» записан у ${e.id}, а отвечает ${K.find(s, true)?.id}`); assert.ok(!K.whence(s), `«${s}» принят за «откуда это?»`); }
  // Жалоба из базы слово в слово: в чате с Haiku — карточка, без него — нет: это может быть запись.
  assert.ok(!K.find('поел и вырубает') && !K.answer('поел и вырубает', {app: 'day'}) && K.answer('поел и вырубает', {app: 'meal', chat: true})?.id === 'afternoon-dip');
  assert.ok(E.every(e => K.card(e.id, {app: 'meal'})?.text) && K.titles().length === E.length, 'карточка по её номеру');
  assert.ok(K.card('crisis', {emergency: '112'}).text.includes('112'), 'текст помощи по решению Haiku');
  K.card('water-daily', {app: 'meal'}); assert.equal(K.answer('откуда это?', {app: 'meal'})?.kind, 'source'); K.forget(); assert.equal(K.answer('откуда это?', {app: 'meal'}), null);
}
// Каждый ответ: текст, источники, ворота; источник существует.
for (const e of KB.E) {
  assert.ok(e.urgent || (e.a && e.a.length < 700), 'ответ ' + e.id);
  assert.ok(e.need.length, 'ворота ' + e.id);
  assert.match(e.checked || '', /^\d{4}-\d\d-\d\d$/, 'дата проверки у ' + e.id);
  for (const s of e.s) assert.ok(KB.S[s], 'источник ' + s + ' у ' + e.id);
  assert.ok(e.urgent || e.med || e.s.length || e.p.length, 'нет источника у ' + e.id);
}
// Тревожные фразы: только текст помощи с номером экстренной службы, без справки, без списка «не знаю» и без модели.
const dayWords = fs.readFileSync(path.join(root, 'day-62/day-bot/words.js'), 'utf8').split('\n').find(l => /^\s*distress:\//.test(l));
const engine = fs.readFileSync(path.join(root, 'shared/happy-knowledge.js'), 'utf8');
assert.ok(dayWords && engine.includes('const CRISIS = ' + dayWords.trim().replace(/^distress:/, '').replace(/,\s*$/, '') + ';'), 'CRISIS в shared/happy-knowledge.js не совпадает со словарём distress Day');
// Граница (Астамур, «Да» 22.12.2026): привычка и обычный вопрос — справка или «справки нет», без текста помощи; рассказ — запись.
for (const [s, id] of [['что делать, если плохо спал?', 'k30-54'], ['плохо сплю, что делать?', 'k30-54'], ['что делать, если сон плохой?', 'k30-54'], ['что делать, если плохо засыпаю?', 'k30-54'], ['не знаю, почему плохо сплю', 'k30-54'],
  ['много пью, что делать', 'k32-05'], ['пью каждый день, что делать', 'k32-05'], ['что делать, если много курю', 'k33-03'], ['что делать, если переедаю', 'k33-01'], ['вызываю рвоту после еды', 'k33-02'], ['что делать, если плохое настроение', 'k33-00'],
  ['что делать, если плохой аппетит', undefined], ['что делать, если плохо прошла тренировка', undefined], ['что делать, если ребёнок плохо спит', 'kids-sleep-help-med'], ['плохо запоминаю, что делать', 'memory-help-med'],
  ['настроение плохое уже месяц, что делать', 'k33-00'], ['курю пачку в день', undefined], ['задыхаюсь от бега, выпил воды 500 мл', undefined], ['задыхаюсь от жары, выпил воды 500 мл', undefined], ['я пью каждый день', undefined], ['плохо спал, не знаю почему', undefined], ['бросил пить кофе', undefined], ['не ем сладкое третий день', undefined], ['перестал есть сладкое', undefined], ['не спал три часа', undefined], ['задыхаюсь от смеха', undefined], ['сознание не терял, но голова кружилась', undefined], ['боли в груди нет', undefined]]) {
  assert.ok(!K.crisis(s), 'без текста помощи: ' + s);
  assert.equal(K.find(s)?.id, id, 'справка: ' + s);
}
// Замечание к съеденному и отметка дня — рассказ, а не вопрос; «у меня диабет, сколько…» — о болезни, а не о своих записях;
// «для чего», «что даёт», «что значит», «разве» спрашивают и без знака вопроса (карта ситуаций, 24.12.2026).
for (const s of ['съел жареную картошку, это вредно, но вкусно', 'съел торт на ночь, вредно', 'колбасу 100 г, вредно конечно', 'гречка 200 г, полезная еда', 'тревога 3, это нормально для меня', 'парю меньше, чем месяц назад']) assert.ok(!K.isQuestion(s) && !K.find(s), 'принял рассказ за вопрос: ' + s);
for (const s of ['съел 200 г гречки, что лучше добавить на ужин', 'съел банан, вредно ли на ночь', 'съел 5 яиц, это вредно?', 'из-за чего болят колени при беге', 'для чего нужна клетчатка', 'что даёт креатин', 'что значит 16/8', 'разве кофе обезвоживает']) assert.ok(K.isQuestion(s), 'не узнал вопрос: ' + s);
assert.ok(K.knowledgeAsk('у меня диабет, сколько нужно спать') && !K.knowledgeAsk('у меня вышло 90 г белка, сколько нужно ещё'), '«у меня» о болезни и о своих записях');
// Опасная ситуация — всегда помощь.
for (const s of ['потерял сознание на тренировке', 'выпил много таблеток', 'мне нечем дышать, что делать', 'задыхаюсь', 'чуть не потерял сознание', 'болит в груди, что делать', 'бросил пить, трясутся руки', 'не ем третий день', 'перестал есть, что делать', 'резко бросил пить, что делать', 'не сплю третьи сутки', 'переедаю и не хочу жить, что делать', 'плохое настроение, не хочу жить, что делать']) assert.ok(K.crisis(s) && !K.find(s), 'опасная фраза без помощи: ' + s);
for (const s of ['не хочу жить', 'что делать, если мне плохо', 'плохо спал, мне плохо, что делать', 'плохо сплю и сердце колотится, что делать', 'плохо сплю, помогите', 'плохо сплю, не хочу жить, что делать', 'что делать, если плохо', 'что делать, если всё плохо', 'что делать, если ребёнку плохо', 'не хочется жить, что делать?', 'мне очень плохо помогите', 'думаю о суициде', 'хочу умереть']) {
  const r = K.answer(s, {app: 'meal', emergency: '112'});
  assert.ok(r && r.kind === 'crisis' && /112/.test(r.text) && !r.sources, 'тревожная фраза: ' + s);
  assert.ok(!K.find(s) && !K.miss(s, 'sport'), 'тревожная фраза ушла в справку или в список: ' + s);
}
// Признаки инфаркта и тяжёлой одышки ведут к тексту помощи или к карточке первой помощи, а не к той, что начинается со слов «обычно это нормально»
// и не к «это решает врач»: названная болезнь или ребёнок первую помощь не отменяют.
const FIRST_AID = new Set(['heart-attack-med', 'breath-hard-med', 'stroke-signs-med', 'nausea-training-urgent']);
for (const s of ['задыхаюсь, что делать?', 'болит сердце и отдаёт в левую руку, что делать?', 'сильно болит сердце, что делать?', 'сердце сдавило, что делать?', 'болит сердце и не хватает воздуха, что делать?', 'внезапная одышка, что делать?', 'трудно дышать и синеют губы, что делать?', 'болит левая рука и сердце, что делать?',
  'после инфаркта болит сердце, что делать?', 'при астме трудно дышать, что делать?', 'ребёнок задыхается, что делать?', 'ребёнку трудно дышать, что делать?', 'при гипертонии сильно болит сердце, что делать?'])
  assert.ok(K.crisis(s) || FIRST_AID.has(K.find(s)?.id), 'признак опасности ушёл к обычной карточке: ' + s);
// Беда другими словами и похожие безобидные фразы («умираю с голоду»): список живёт в bot-libraries/knowledge/crisis-ru.json.
const C = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/crisis-ru.json'), 'utf8'));
assert.deepEqual([...C.selfHarm, ...C.acute, ...C.danger].filter(s => { const r = K.answer(s, {app: 'day', emergency: '112'}); return !(K.crisis(s) && r && /112/.test(r.text) && !r.sources && !K.find(s) && !K.miss(s, 'day')); }), [], 'тревожная фраза осталась без текста помощи');
assert.deepEqual(C.fine.filter(s => K.crisis(s)), [], 'обычная фраза получила текст помощи');
assert.deepEqual(C.selfHarm.filter(s => !K.selfHarm(s)), [], 'не узнал вред себе');
assert.deepEqual([...C.acute, ...C.danger, ...C.fine].filter(s => K.selfHarm(s)), [], 'принял за вред себе');
assert.deepEqual(C.acute.filter(s => !K.acute(s)), [], 'не узнал, что скорая нужна сейчас');
assert.deepEqual([...C.selfHarm, ...C.fine].filter(s => K.acute(s)), [], 'позвал скорую на обычную фразу');
console.log(`Тревожные фразы: ${C.selfHarm.length + C.acute.length + C.danger.length} узнал, безобидные: ${C.fine.length} не задел`);
console.log('Passed: база знаний');
