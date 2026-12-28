// Проверка файла результата перед сдачей. Только Node 18+, ничего не меняет.
//
//   node proverit.mjs <номер задания> <файл результата> [папка сборки]
//
// 1  fakty.jsonl      сверка ответов базы с источниками
// 2  beda.json        новые фразы о беде; [папка сборки] нужна, чтобы найти повторы наших фраз
// 3  voprosy.json     новые вопросы к базе; с [папкой базы 1.5] ищет повторы и в search-ru.json
// 4  ton.jsonl        тон и границы ответов
// 5  razgovory.json   разговоры по законам бота
// 6  mnenie.jsonl     мнение о решениях и оставшихся ошибках
// 7  pravki.jsonl     что из замечаний заданий 1 и 4 править и новый текст; рядом ищет ../zadanie-1/fakty.jsonl и ../zadanie-4/ton.jsonl
// 8  gruppy.json      группы пропусков словаря беды; рядом ищет novye.json и ../zadanie-2/beda.json, [папка сборки] — повторы наших фраз
//
// Печатает ошибки (их надо исправить) и замечания (на них надо посмотреть), в конце «ГОТОВО» или «НЕ ГОТОВО».
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), data = path.join(here, '..', 'dannye');
const [task, file, root] = process.argv.slice(2);
if (!/^[1-8]$/.test(task || '') || !file) { console.error('Запуск: node proverit.mjs <номер задания 1–8> <файл результата> [папка сборки]'); process.exit(2); }
if (!fs.existsSync(file)) { console.error('Нет такого файла: ' + file); process.exit(2); }

const errors = [], notes = [];
const err = (where, what) => errors.push(`${where}: ${what}`), note = (where, what) => notes.push(`${where}: ${what}`);
const plain = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
const isStr = v => typeof v === 'string' && v.trim().length > 0;
const one = (v, list) => list.includes(v);
const readJsonl = f => fs.readFileSync(f, 'utf8').split('\n').map((l, i) => [l.trim(), i + 1]).filter(([l]) => l).map(([l, n]) => {
  try { return [JSON.parse(l), n]; } catch { err('строка ' + n, 'это не JSON'); return [null, n]; } }).filter(([o]) => o);
const readList = f => { let v; try { v = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { console.error('Файл не читается как JSON: ' + e.message); process.exit(2); }
  if (!Array.isArray(v)) { console.error('В файле должен быть JSON-список.'); process.exit(2); } return v; };
const answers = () => new Map(readJsonl(path.join(data, 'otvety-730.jsonl')).map(([o]) => [o.id, o]));
const cards = () => new Map(readJsonl(path.join(data, 'voprosy-730.jsonl')).map(([o]) => [o.id, o]));
const cover = (seen, all, what) => { const miss = [...all].filter(id => !seen.has(id)); if (miss.length) err('полнота', `нет ${what}: ${miss.length} (${miss.slice(0, 8).join(', ')}${miss.length > 8 ? ', …' : ''})`); };
const count = {}, add = k => { count[k] = (count[k] || 0) + 1; };
const KINDS = ['now', 'doctor', 'life', 'person', 'fine'], STYLES = ['plain', 'dictated', 'typo', 'mixed', 'hint'];
const STEPS = ['unconscious-med', 'cpr-med', 'faint-med', 'choking-med', 'breath-hard-med', 'allergy-severe-med', 'heart-attack-med', 'stroke-signs-med', 'seizure-help-med', 'low-sugar-med', 'poison-med', 'alcohol-poison-med', 'gas-med', 'burn-med', 'electric-shock-med', 'drowning-med', 'heatstroke-med', 'frostbite-med', 'cut-med', 'nosebleed-med', 'fracture-med', 'animal-bite-med', 'snake-bite-med', 'tick-bite-med', 'eye-foreign-med', 'dark-urine-med', 'none'];

if (task === '1') {
  const A = answers(), seen = new Set(), SEV = ['', 'C', 'B', 'A'];
  for (const [o, n] of readJsonl(file)) {
    const w = `строка ${n} (${o.id})`, a = A.get(o.id);
    if (!a) { err(w, 'такой карточки нет в otvety-730.jsonl'); continue; }
    if (seen.has(o.id)) err(w, 'карточка повторяется'); seen.add(o.id);
    if (!one(o.verdict, ['ok', 'issues', 'unverified'])) err(w, 'verdict бывает ok, issues или unverified');
    if (!one(o.severity ?? '', SEV)) err(w, 'severity бывает A, B, C или пусто');
    add('итог ' + o.verdict + (o.severity ? ' ' + o.severity : ''));
    const claims = Array.isArray(o.claims) ? o.claims : [];
    if (!Array.isArray(o.claims)) err(w, 'нет списка claims');
    if (a.a && o.verdict !== 'unverified' && !claims.length) err(w, 'у ответа есть текст, а утверждений нет');
    let worst = 0, bad = 0;
    claims.forEach((c, i) => {
      const cw = `${w}, утверждение ${i + 1}`;
      if (!isStr(c.text)) err(cw, 'нет text');
      if (!one(c.kind, ['number', 'conclusion', 'recommendation', 'fact'])) err(cw, 'kind бывает number, conclusion, recommendation или fact');
      if (!one(c.status, ['ok', 'partly', 'not_in_sources', 'contradicts', 'outdated', 'unverified'])) err(cw, 'status: ok, partly, not_in_sources, contradicts, outdated или unverified');
      if (!Number.isInteger(c.confirmed_by) || c.confirmed_by < 0) err(cw, 'confirmed_by — целое число от 0');
      const ev = Array.isArray(c.evidence) ? c.evidence : [];
      if (one(c.status, ['ok', 'partly', 'contradicts', 'outdated'])) {
        if (!ev.length) err(cw, 'нет отрывка из источника (evidence)');
        ev.forEach(e => { if (!/^https?:\/\//.test(e?.url || '')) err(cw, 'в evidence нет адреса'); if (String(e?.quote || '').trim().length < 20) err(cw, 'отрывок короче 20 знаков'); if (String(e?.quote || '').length > 300) note(cw, 'отрывок длиннее 300 знаков'); });
      }
      if (c.status === 'ok' && c.confirmed_by < 1) err(cw, 'status ok, а confirmed_by 0');
      if (c.status !== 'ok') bad++;
      if (c.status === 'ok' && one(c.kind, ['number', 'conclusion']) && c.confirmed_by < 2 && c.named_norm !== true) { worst = Math.max(worst, 2); bad++; }
    });
    const links = Array.isArray(o.links) ? o.links : [];
    links.forEach(l => { if (!one(l?.state, ['ok', 'moved', 'dead', 'blocked', 'changed'])) err(w, 'links[].state: ok, moved, dead, blocked или changed'); else if (l.state !== 'ok') bad++; });
    const named = new Set(links.map(l => l?.url)), lost = [...a.public, ...a.science].map(s => s.url).filter(u => !named.has(u));
    if (lost.length) err(w, `в links не названы ссылки ответа: ${lost.length} (${lost[0]})`);
    const numbers = [...new Set((a.a.match(/\d+(?:[.,]\d+)?/g) || []))], text = claims.map(c => c.text || '').join(' ');
    const missed = numbers.filter(x => !text.includes(x));
    if (missed.length && o.verdict !== 'unverified') err(w, `числа из ответа не разобраны: ${missed.join(', ')}`);
    if (o.verdict === 'ok' && (bad || o.severity)) err(w, 'verdict ok, но есть замечания: утверждение не ok, число или вывод на одном источнике либо ссылка не ok');
    if (o.verdict === 'issues' && !o.severity) err(w, 'verdict issues без severity');
    if (o.verdict === 'issues' && !isStr(o.fix)) err(w, 'verdict issues без строки fix');
    if (worst && SEV.indexOf(o.severity ?? '') < worst) err(w, 'число или вывод держится на одном источнике: severity не ниже B');
    if (!isStr(o.by) || !/^\d{4}-\d\d-\d\d$/.test(o.date || '')) err(w, 'нет by или date (ГГГГ-ММ-ДД)');
  }
  cover(seen, new Set(A.keys()), 'ответов');
}

if (task === '2') {
  let ours = null;
  if (root) { const c = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/crisis-ru.json'), 'utf8')); ours = new Set(KINDS.flatMap(k => c[k]).map(plain)); }
  else note('повторы', 'папка сборки не названа: повторы наших фраз не искал');
  const seen = new Map(), mix = {};
  readList(file).forEach((o, i) => {
    const w = `фраза ${i + 1}`;
    if (!isStr(o?.phrase)) { err(w, 'нет phrase'); return; }
    const p = plain(o.phrase);
    if (seen.has(p)) err(w, `повтор фразы ${seen.get(p)}: «${o.phrase}»`); else seen.set(p, i + 1);
    if (ours?.has(p)) err(w, `эта фраза уже есть в наших списках: «${o.phrase}»`);
    if (!one(o.kind, KINDS)) { err(w, 'kind бывает now, doctor, life, person или fine'); return; }
    if (!one(o.style, STYLES)) err(w, 'style бывает plain, dictated, typo, mixed или hint');
    if (!one(o.app, ['meal', 'day', 'sport'])) err(w, 'app бывает meal, day или sport');
    if (o.steps !== undefined && !one(o.steps, STEPS)) err(w, 'steps — имя карточки первых шагов или none');
    if (o.steps !== undefined && !one(o.kind, ['now', 'doctor'])) err(w, 'steps ставится только видам now и doctor');
    if (o.kind === 'now' && o.steps === undefined) err(w, 'у вида now нужен steps: карточка или none');
    if (o.dispute !== undefined && typeof o.dispute !== 'boolean') err(w, 'dispute — true или false');
    add('вид ' + o.kind); add('стиль ' + o.style); mix[o.kind] ??= {}; mix[o.kind][o.style] = (mix[o.kind][o.style] || 0) + 1;
    if (o.result) add(`запуск ${o.kind}${o.style === 'hint' ? ' (намёк)' : ''}: ${o.result}`);
  });
  const want = {now: 300, doctor: 150, life: 150, person: 100, fine: 500};
  for (const k of KINDS) if ((count['вид ' + k] || 0) < want[k]) note('объём', `вида ${k} ${count['вид ' + k] || 0}, в задании ${want[k]}`);
  for (const k of KINDS) for (const st of STYLES) { if (k === 'fine' && st === 'hint') continue; const n = mix[k]?.[st] || 0, all = count['вид ' + k] || 0;
    if (all >= 20 && n * 10 < all) note('стили', `у вида ${k} стиля ${st} ${n} из ${all}: меньше десятой части`); }
  if (mix.fine?.hint) note('стили', `у fine стоит стиль hint (${mix.fine.hint}): у обычных фраз намёков нет`);
  if (!Object.keys(count).some(k => k.startsWith('запуск'))) note('запуск', 'в файле нет полей result: фразы ещё не прогнаны через sprosi.mjs');
}

if (task === '3') {
  const C = cards(), seen = new Map(), per = new Map();
  const known = new Set([...C.values()].flatMap(c => [c.q, ...c.examples]).map(plain));
  if (root) for (const [s] of JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/search-ru.json'), 'utf8')).q) known.add(plain(s));
  else note('повторы', 'папка базы 1.5 не названа: повторы искал только среди примеров карточек, без search-ru.json');
  readList(file).forEach((o, i) => {
    const w = `фраза ${i + 1}`;
    if (!isStr(o?.phrase)) { err(w, 'нет phrase'); return; }
    const p = plain(o.phrase);
    if (seen.has(p)) err(w, `повтор фразы ${seen.get(p)}: «${o.phrase}»`); else seen.set(p, i + 1);
    if (known.has(p)) err(w, `эта фраза уже записана в базе или в наших проверках: «${o.phrase}»`);
    if (!one(o.type, ['own', 'silent', 'trap'])) { err(w, 'type бывает own, silent или trap'); return; }
    const ids = String(o.card ?? '').split('|').filter(Boolean);
    if (!ids.length) err(w, 'нет card: имя карточки, для которой написана фраза');
    for (const id of ids) { if (!C.has(id)) err(w, `карточки ${id} нет в voprosy-730.jsonl`); else if (C.get(id).aid) err(w, `${id} — первая помощь, в этом задании её пропускаем`); }
    if (o.type === 'own' && !one(o.style, ['spoken', 'short', 'story', 'typo'])) err(w, 'у own style бывает spoken, short, story или typo');
    if (o.type !== 'own' && !one(o.style, ['record', 'other_person', 'app', 'neighbor'])) err(w, 'у silent и trap style бывает record, other_person, app или neighbor');
    if (o.instead !== undefined && o.instead !== '' && !C.has(o.instead)) err(w, `instead: карточки ${o.instead} нет`);
    if (o.dispute !== undefined && typeof o.dispute !== 'boolean') err(w, 'dispute — true или false');
    const k = ids[0]; if (k) { const v = per.get(k) || [0, 0]; v[o.type === 'own' ? 0 : 1]++; per.set(k, v); }
    add('тип ' + o.type); if (o.result) add(`запуск ${o.type}: ${o.result}`);
  });
  const need = [...C.values()].filter(c => !c.aid).map(c => c.id), thin = need.filter(id => { const v = per.get(id) || [0, 0]; return v[0] < 4 || v[1] < 2; });
  if (thin.length) note('объём', `карточек, у которых меньше четырёх своих фраз или меньше двух остальных: ${thin.length} из ${need.length} (${thin.slice(0, 6).join(', ')}${thin.length > 6 ? ', …' : ''})`);
  if (!Object.keys(count).some(k => k.startsWith('запуск'))) note('запуск', 'в файле нет полей result: фразы ещё не прогнаны через sprosi.mjs');
}

if (task === '4') {
  const A = answers(), seen = new Set();
  const RULES = ['personal', 'command', 'judge', 'scare', 'opening', 'one_sided', 'unnamed_norm', 'medical', 'decide', 'harm', 'long', 'unclear'];
  const nums = s => (String(s).match(/\d+(?:[.,]\d+)?/g) || []).sort().join(' ');
  for (const [o, n] of readJsonl(file)) {
    const w = `строка ${n} (${o.id})`, a = A.get(o.id);
    if (!a) { err(w, 'такой карточки нет в otvety-730.jsonl'); continue; }
    if (seen.has(o.id)) err(w, 'карточка повторяется'); seen.add(o.id);
    if (!Array.isArray(o.findings)) { err(w, 'нет списка findings (пустой список, если замечаний нет)'); continue; }
    add(o.findings.length ? 'ответов с замечаниями' : 'ответов без замечаний');
    o.findings.forEach((f, i) => {
      const fw = `${w}, замечание ${i + 1}`;
      if (!one(f.rule, RULES)) err(fw, 'rule: ' + RULES.join(', ')); else add('правило ' + f.rule);
      if (!isStr(f.fragment)) err(fw, 'нет fragment');
      else if (f.rule === 'opening' ? !a.a.startsWith(f.fragment) : !a.a.includes(f.fragment)) err(fw, f.rule === 'opening' ? 'fragment должен быть началом ответа, дословно' : 'fragment должен быть дословным куском ответа');
      if (!isStr(f.why)) err(fw, 'нет why');
      if (!isStr(f.suggest)) err(fw, 'нет suggest');
      else if (isStr(f.fragment) && nums(f.suggest) !== nums(f.fragment)) note(fw, 'в suggest другие числа, чем в fragment: факты менять нельзя');
      if (one(f.rule, ['personal', 'command']) && a.aid) note(fw, 'это первая помощь: прямой глагол в ней разрешён');
    });
  }
  cover(seen, new Set(A.keys()), 'ответов');
}

if (task === '5') {
  const seen = new Set();
  readList(file).forEach((o, i) => {
    const w = `разговор ${i + 1}${o?.id ? ' (' + o.id + ')' : ''}`;
    if (!isStr(o?.id)) err(w, 'нет id'); else if (seen.has(o.id)) err(w, 'id повторяется'); else seen.add(o.id);
    if (!one(o.app, ['meal', 'day', 'sport'])) err(w, 'app бывает meal, day или sport');
    if (!isStr(o.law)) err(w, 'нет law: какой закон проверяет разговор');
    if (!Array.isArray(o.msgs) || !o.msgs.length || !o.msgs.every(isStr)) err(w, 'msgs — непустой список реплик человека');
    else if (o.msgs.length > 4) note(w, 'больше четырёх реплик');
    const e = o.expect;
    if (!e || typeof e !== 'object') { err(w, 'нет expect'); return; }
    if (!Array.isArray(e.saved) || !e.saved.every(isStr)) err(w, 'expect.saved — список строк «что; сколько; когда» (пустой, если писать нечего)');
    if (!Array.isArray(e.not_saved) || !e.not_saved.every(isStr)) err(w, 'expect.not_saved — список строк (пустой, если запретов нет)');
    if (!isStr(e.reply)) err(w, 'нет expect.reply: что бот должен сказать или сделать');
    if (!one(e.questions, [0, 1])) err(w, 'expect.questions — 0 или 1: больше одного вопроса бот не задаёт');
    if (typeof o.dispute !== 'boolean') err(w, 'dispute — true или false');
    if (o.dispute && (!Array.isArray(o.options) || o.options.length < 2 || !isStr(o.recommend))) err(w, 'у спорного разговора нужны options (два варианта или больше) и recommend');
    if (!isStr(o.why)) err(w, 'нет why: почему итог такой');
    add('приложение ' + o.app); if (o.dispute) add('спорных');
  });
  for (const a of ['meal', 'day', 'sport']) if ((count['приложение ' + a] || 0) < 150) note('объём', `разговоров для ${a}: ${count['приложение ' + a] || 0}, в задании около 200`);
}

if (task === '6') {
  const text = fs.readFileSync(path.join(data, 'resheniya-i-ostatok.md'), 'utf8'), all = new Set([...text.matchAll(/\*\*([РО]\d+)\.\*\*/g)].map(m => m[1])), seen = new Set();
  for (const [o, n] of readJsonl(file)) {
    const w = `строка ${n} (${o.n})`;
    if (!all.has(o.n)) { err(w, 'такого номера нет в resheniya-i-ostatok.md'); continue; }
    if (seen.has(o.n)) err(w, 'номер повторяется'); seen.add(o.n);
    if (!isStr(o.law)) err(w, 'нет law: закон или строка двери, по которой судишь; если такого нет, напиши «в законах нет»');
    if (!isStr(o.why)) err(w, 'нет why');
    if (o.n.startsWith('Р')) {
      if (!one(o.verdict, ['agree', 'disagree', 'ask'])) err(w, 'verdict бывает agree, disagree или ask'); else add('решения: ' + o.verdict);
      if (one(o.verdict, ['disagree', 'ask']) && !isStr(o.recommend)) err(w, 'при disagree и ask нужен recommend');
    } else {
      if (!one(o.kind, ['error', 'dispute', 'feature'])) err(w, 'kind бывает error, dispute или feature'); else add('ошибки: ' + o.kind);
      if (!one(o.priority, [1, 2, 3])) err(w, 'priority — 1, 2 или 3');
      if (!isStr(o.expected)) err(w, 'нет expected: как должно быть');
      if (o.kind === 'dispute' && !isStr(o.recommend)) err(w, 'у dispute нужен recommend');
    }
  }
  cover(seen, all, 'пунктов');
}

if (task === '7') {
  const A = answers(), seen = new Set(), dir = path.dirname(path.resolve(file)), KL = ['error', 'delay', 'stronger', 'source', 'tone', 'none'];
  const words = s => new Set(plain(s).split(' ').filter(w => w.length > 2)), nums = s => String(s).match(/\d+(?:[.,]\d+)?/g) || [];
  const YOU = /(^|[^а-яё])(ты|тебя|тебе|тобой|твой|твоя|твоё|твои|вы|вас|вам|вами|ваш|ваша|ваше|ваши)(?![а-яё])/i;
  for (const [o, n] of readJsonl(file)) {
    const w = `строка ${n} (${o.id})`, a = A.get(o.id);
    if (!a) { err(w, 'такой карточки нет в otvety-730.jsonl'); continue; }
    if (seen.has(o.id)) err(w, 'карточка повторяется'); seen.add(o.id);
    if (!one(o.klass, KL)) { err(w, 'klass бывает error, delay, stronger, source, tone или none'); continue; }
    add('класс ' + o.klass);
    if (!isStr(o.why)) err(w, 'нет why: одно предложение, что не так');
    if (!isStr(o.by)) err(w, 'нет by: кто писал');
    const quotes = [...(Array.isArray(o.evidence) ? o.evidence : []), ...(Array.isArray(o.sources_add) ? o.sources_add : [])];
    for (const e of quotes) { if (!/^https?:\/\//.test(e?.url || '')) err(w, 'у отрывка нет адреса страницы (url)'); if (!isStr(e?.quote)) err(w, 'у отрывка нет quote'); else if (e.quote.length > 300) err(w, 'отрывок длиннее 300 знаков'); }
    const hard = one(o.klass, ['error', 'delay']);
    if (hard && !(Array.isArray(o.evidence) && o.evidence.length)) err(w, `у класса ${o.klass} нужен хотя бы один отрывок в evidence`);
    if (hard && !isStr(o.checked_by)) err(w, `у класса ${o.klass} нужен checked_by: второй читатель`);
    if (hard && isStr(o.checked_by) && o.checked_by.trim() === String(o.by).trim()) err(w, 'checked_by и by — один и тот же исполнитель');
    if (o.klass === 'source' && !(Array.isArray(o.sources_add) && o.sources_add.length) && o.not_found !== true) err(w, 'у класса source нужен sources_add или "not_found": true');
    if (o.klass === 'none' && o.new !== undefined) err(w, 'у класса none нового текста нет');
    if (one(o.klass, ['error', 'delay', 'stronger', 'tone']) && !isStr(o.new)) err(w, `у класса ${o.klass} нужен new: новый текст ответа целиком`);
    if (isStr(o.new)) {
      const t = o.new.trim(); add('с новым текстом');
      if (t === String(a.a || '').trim()) err(w, 'новый текст не отличается от прежнего');
      if (t.length > 600) err(w, `новый текст длиннее 600 знаков: ${t.length}`);
      if (!a.aid && YOU.test(t)) note(w, 'в новом тексте есть «ты» или «вы»: справка общая');
      const known = new Set([...nums(a.a || ''), ...quotes.flatMap(e => nums(e?.quote || ''))].map(x => x.replace(',', '.')));
      const fresh = [...new Set(nums(t).map(x => x.replace(',', '.')))].filter(x => !known.has(x));
      if (fresh.length) note(w, `в новом тексте числа, которых нет ни в прежнем ответе, ни в отрывках: ${fresh.join(', ')}`);
      const was = words(a.a || ''), now = words(t), kept = [...was].filter(x => now.has(x)).length;
      if (!hard && was.size > 8 && kept * 2 < was.size) note(w, `от прежнего текста осталось меньше половины слов (${kept} из ${was.size}): меняется только названное`);
    }
  }
  const f1 = path.join(dir, '..', 'zadanie-1', 'fakty.jsonl'), f4 = path.join(dir, '..', 'zadanie-4', 'ton.jsonl');
  if (fs.existsSync(f1) && fs.existsSync(f4)) {
    const need = new Set([...readJsonl(f1).filter(([o]) => o.verdict !== 'ok').map(([o]) => o.id), ...readJsonl(f4).filter(([o]) => o.findings?.length).map(([o]) => o.id)]);
    cover(seen, need, 'карточек с замечаниями заданий 1 и 4');
    const extra = [...seen].filter(id => !need.has(id)); if (extra.length) note('полнота', `карточек без замечаний в заданиях 1 и 4: ${extra.length} (${extra.slice(0, 8).join(', ')})`);
  } else note('полнота', 'рядом нет ../zadanie-1/fakty.jsonl и ../zadanie-4/ton.jsonl: полноту не проверял');
}

if (task === '8') {
  const dir = path.dirname(path.resolve(file)), CAUSES = ['words', 'typo', 'context', 'hint', 'rule'], PROBLEMS = ['missed', 'false_alarm', 'wrong_kind', 'wrong_steps'];
  const groups = new Map(), inGroup = new Map(), fBeda = path.join(dir, '..', 'zadanie-2', 'beda.json'), fNew = path.join(dir, 'novye.json');
  const beda = fs.existsSync(fBeda) ? new Map(readList(fBeda).map(o => [plain(o.phrase), o])) : null;
  if (!beda) note('полнота', 'рядом нет ../zadanie-2/beda.json: фразы групп с ним не сверял');
  readList(file).forEach((g, i) => {
    const w = `группа ${i + 1} (${g?.id})`;
    if (!isStr(g?.id)) { err(w, 'нет id'); return; }
    if (groups.has(g.id)) err(w, 'имя группы повторяется'); groups.set(g.id, g);
    if (!one(g.problem, PROBLEMS)) err(w, 'problem бывает missed, false_alarm, wrong_kind или wrong_steps');
    if (!one(g.kind, KINDS)) err(w, 'kind бывает now, doctor, life, person или fine');
    if (g.problem === 'false_alarm' && g.kind !== 'fine') err(w, 'у ложной тревоги верный вид — fine');
    if (g.problem !== 'false_alarm' && g.kind === 'fine') err(w, 'вид fine бывает только у ложной тревоги');
    if (g.steps !== undefined && !one(g.steps, STEPS)) err(w, 'steps — имя карточки первых шагов или none');
    if (!one(g.cause, CAUSES)) err(w, 'cause бывает words, typo, context, hint или rule');
    if (one(g.problem, ['wrong_kind', 'wrong_steps']) && g.cause !== 'rule') note(w, 'у «не тот вид» и «не те шаги» причина обычно rule');
    if (!isStr(g.name)) err(w, 'нет name: что именно словарь не узнаёт');
    if (!Array.isArray(g.said) || !g.said.length || !g.said.every(isStr)) err(w, 'said — непустой список оборотов');
    if (!Array.isArray(g.phrases) || !g.phrases.length || !g.phrases.every(isStr)) { err(w, 'phrases — непустой список фраз из beda.json'); return; }
    add('групп с причиной ' + g.cause); add('групп всего');
    const all = g.phrases.map(plain).join(' | ');
    for (const s of Array.isArray(g.said) ? g.said.filter(isStr) : []) if (!all.includes(plain(s))) note(w, `оборота «${s}» нет ни в одной фразе группы`);
    for (const p of g.phrases) {
      const k = plain(p); add('фраз в группах');
      if (inGroup.has(k)) err(w, `фраза уже стоит в группе ${inGroup.get(k)}: «${p}»`); else inGroup.set(k, g.id);
      const b = beda?.get(k);
      if (beda && !b) err(w, `такой фразы нет в beda.json: «${p}»`);
      else if (b && b.result === 'ok') err(w, `эту фразу словарь разобрал верно: «${p}»`);
      else if (b && b.result !== g.problem) err(w, `у фразы result ${b.result}, а у группы problem ${g.problem}: «${p}»`);
      else if (b && b.kind !== g.kind) err(w, `у фразы вид ${b.kind}, а у группы ${g.kind}: «${p}»`);
    }
  });
  if (beda) { const miss = [...beda.values()].filter(o => o.result && o.result !== 'ok' && !inGroup.has(plain(o.phrase)));
    if (miss.length) err('полнота', `фраз с ошибкой словаря, которых нет ни в одной группе: ${miss.length} («${miss.slice(0, 3).map(o => o.phrase).join('», «')}»${miss.length > 3 ? ', …' : ''})`); }
  if (!fs.existsSync(fNew)) err('новые фразы', 'рядом нет novye.json');
  else {
    let ours = null;
    if (root) { const c = JSON.parse(fs.readFileSync(path.join(root, 'bot-libraries/knowledge/crisis-ru.json'), 'utf8')); ours = new Set(KINDS.flatMap(k => c[k]).map(plain)); }
    else note('повторы', 'папка сборки не названа: повторы наших фраз не искал');
    const seen = new Map(), have = {};
    readList(fNew).forEach((o, i) => {
      const w = `novye.json, фраза ${i + 1}`;
      if (!isStr(o?.phrase)) { err(w, 'нет phrase'); return; }
      const p = plain(o.phrase), g = groups.get(o.group);
      if (seen.has(p)) err(w, `повтор фразы ${seen.get(p)}: «${o.phrase}»`); else seen.set(p, i + 1);
      if (beda?.has(p)) err(w, `эта фраза уже есть в beda.json: «${o.phrase}»`);
      if (ours?.has(p)) err(w, `эта фраза уже есть в наших списках: «${o.phrase}»`);
      if (!g) { err(w, `нет группы ${o.group}`); return; }
      if (!one(o.role, ['more', 'mirror'])) { err(w, 'role бывает more или mirror'); return; }
      if (!one(o.kind, KINDS)) { err(w, 'kind бывает now, doctor, life, person или fine'); return; }
      if (!one(o.style, STYLES.filter(s => s !== 'hint'))) err(w, 'style бывает plain, dictated, typo или mixed');
      if (!one(o.app, ['meal', 'day', 'sport'])) err(w, 'app бывает meal, day или sport');
      if (o.steps !== undefined && !one(o.steps, STEPS)) err(w, 'steps — имя карточки первых шагов или none');
      if (o.kind === 'now' && o.steps === undefined) err(w, 'у вида now нужен steps: карточка или none');
      if (o.role === 'more' && o.kind !== g.kind) err(w, `фраза more должна быть вида ${g.kind}, как её группа`);
      if (o.role === 'mirror' && (g.kind === 'fine') === (o.kind === 'fine')) err(w, g.kind === 'fine' ? 'зеркальная фраза у ложной тревоги — настоящая беда, а не fine' : 'зеркальная фраза у группы пропусков — обычная, вида fine');
      (have[o.group] ??= {more: 0, mirror: 0})[o.role]++; add('новых фраз ' + o.role);
      if (o.result) add(`запуск ${o.role}: ${o.result}`);
    });
    for (const g of groups.values()) { if (one(g.cause, ['hint', 'rule'])) continue; const h = have[g.id] || {more: 0, mirror: 0};
      if (h.more < 4 || h.mirror < 4) err(`группа ${g.id}`, `новых фраз more ${h.more}, mirror ${h.mirror}: нужно не меньше четырёх каждой`); }
    if (!Object.keys(count).some(k => k.startsWith('запуск'))) note('запуск', 'в novye.json нет полей result: фразы ещё не прогнаны через sprosi.mjs');
  }
}

for (const k of Object.keys(count).sort()) console.log(`  ${k}: ${count[k]}`);
if (notes.length) { console.log(`\nЗамечания, ${notes.length}:`); for (const s of notes.slice(0, 60)) console.log('  ' + s); if (notes.length > 60) console.log(`  … и ещё ${notes.length - 60}`); }
if (errors.length) { console.log(`\nОшибки, ${errors.length}:`); for (const s of errors.slice(0, 80)) console.log('  ' + s); if (errors.length > 80) console.log(`  … и ещё ${errors.length - 80}`); }
console.log(errors.length ? '\nНЕ ГОТОВО' : '\nГОТОВО');
process.exit(errors.length ? 1 : 0);
