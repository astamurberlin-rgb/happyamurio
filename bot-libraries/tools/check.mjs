// Проверка общих справочников бота Amurio: node bot-libraries/tools/check.mjs (из корня репозитория). Без зависимостей.
// Claude · 19.12.2026
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, base));
const errors = [], warns = [];
const warn = m => warns.push(m);
const err = m => errors.push(m);
const LANGS = ['ru', 'de', 'es', 'en'];
const norm = s => ' ' + String(s || '').toLowerCase().replace(/ё/g, 'е') + ' ';
// слова, которых нет во фразах Amurio (правило: не оцениваем и не советуем)
const BANNED = /(^|[^а-яё])(полезн|вредн|норм[аеуыо]|нормальн|должен|должна|должны|надо|нужно|влия|помога|мешае|из-за|правильн|здоров[оа]\b|молодец|отличн)/iu;
const manifest = JSON.parse(read('manifest.json'));
if (manifest.schema !== 'amurio.bot-libraries.v1') err('manifest: schema');
const libs = {};
for (const [id, m] of Object.entries(manifest.libraries)) {
  const buf = read(m.file);
  if (buf.length !== m.bytes) err(`${id}: bytes ${buf.length} ≠ ${m.bytes}`);
  if (createHash('sha256').update(buf).digest('hex') !== m.sha256) err(`${id}: sha256`);
  const data = JSON.parse(buf.toString('utf8'));
  if (data.entries.length !== m.count) err(`${id}: count`);
  libs[id] = data;
}
function rx(s, where) { if (s == null) return null; try { return new RegExp(s, 'u'); } catch (e) { err(where + ': регулярное выражение не собирается'); return null; } }
function ids(list, lib) { const seen = new Set(); for (const e of list) { if (!/^[a-z0-9][a-z0-9-]{1,80}$/.test(e.id || '')) err(`${lib}: id «${e.id}»`); if (seen.has(e.id)) err(`${lib}: повтор id ${e.id}`); seen.add(e.id); } }
const APPS = new Set(['day', 'meal', 'sport']);
// ядро
if (libs.core) {
  const L = libs.core.entries; ids(L, 'core');
  for (const e of L) {
    for (const l of LANGS) if (!Array.isArray(e.say?.[l]) || !e.say[l].length || e.say[l].length > 2) err(`core ${e.id}: say.${l}`);
    for (const p of e.say?.ru || []) if (BANNED.test(p)) err(`core ${e.id}: запрещённое слово в «${p}»`);
    if (!e.apps?.length || !e.apps.every(a => APPS.has(a))) err(`core ${e.id}: apps`);
    if (!e.when_ru || !e.theme_ru) err(`core ${e.id}: theme_ru/when_ru`);
    if (!Array.isArray(e.examples_ru) || e.examples_ru.length < 3) err(`core ${e.id}: examples_ru`);
  }
}
// жизненные ситуации
if (libs.situations) {
  const L = libs.situations.entries; ids(L, 'situations');
  const all = L.map(e => ({e, said: rx(e.said, 'situations ' + e.id + ' said'), not: rx(e.not, 'situations ' + e.id + ' not')}));
  const hit = (x, t) => x.said && x.said.test(norm(t)) && !(x.not && x.not.test(norm(t)));
  for (const x of all) {
    const e = x.e;
    for (const l of LANGS) { if (!e.title?.[l]) err(`situations ${e.id}: title.${l}`); if (!e.offer?.[l]) err(`situations ${e.id}: offer.${l}`); }
    if (BANNED.test(e.offer?.ru || '')) err(`situations ${e.id}: запрещённое слово в offer`);
    if (!APPS.has(e.owner)) err(`situations ${e.id}: owner`);
    if (!(e.track?.compare_after_days >= 28)) err(`situations ${e.id}: compare_after_days < 28`);
    for (const t of e.examples_ru || []) if (!hit(x, t)) err(`situations ${e.id}: не узнаёт «${t}»`);
    for (const t of e.not_examples_ru || []) if (hit(x, t)) err(`situations ${e.id}: узнаёт лишнее «${t}»`);
    for (const t of e.examples_ru || []) { const other = all.filter(y => y !== x && hit(y, t)).map(y => y.e.id); if (other.length) warn(`пересечение: «${t}» (${e.id}) узнают и ${other.join(', ')}`); }
  }
}
// лекарства
if (libs.medicines) {
  const L = libs.medicines.entries; ids(L, 'medicines');
  const names = new Map();
  const add = (n, e) => { const k = norm(n).trim(); if (k.length < 3) return; const was = names.get(k); if (was && was !== e.id) { const a = L.find(x => x.id === was); if (!(e.ambiguous || a?.ambiguous)) warn(`одно название у двух веществ: «${n}» — ${was}, ${e.id}`); } else names.set(k, e.id); };
  for (const e of L) {
    for (const l of [...LANGS, 'lat']) if (!e.inn?.[l]) err(`medicines ${e.id}: inn.${l}`);
    if (!['medicine', 'vitamin'].includes(e.kind)) err(`medicines ${e.id}: kind`);
    for (const l of [...LANGS, 'lat']) if (e.inn?.[l]) add(e.inn[l], e);
    for (const n of e.other_names || []) add(n, e);
    for (const b of e.brands || []) { add(b.name, e); if (b.checked !== false) err(`medicines ${e.id}: бренд «${b.name}» без checked:false`); }
  }
  const find = t => { const s = norm(t); let best = null; for (const [k, id] of names) { const r = new RegExp('(^|[^\\p{L}])' + k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^\\p{L}]|$)', 'u'); if (r.test(s) && (!best || k.length > best[0].length)) best = [k, id]; } return best && best[1]; };
  const yes = JSON.parse(read('tools/medicine-phrases.json'));
  for (const [t, want] of yes.find) { const got = find(t); if (!got || (want && !got.includes(want))) err(`medicines: «${t}» → ${got ?? 'не нашёл'}, ждали ${want || 'любое'}`); }
  for (const t of yes.none) { const got = find(t); if (got) err(`medicines: «${t}» не должно находить, нашло ${got}`); }
}
for (const w of warns) console.log('замечание:', w);
for (const e of errors) console.log('ошибка:', e);
console.log(errors.length ? `ошибок: ${errors.length}` : 'ошибок нет', `· замечаний: ${warns.length}`);
process.exit(errors.length ? 1 : 0);
