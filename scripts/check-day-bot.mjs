// Бот Day: все наборы фраз и прежние фразы, у которых изменился принятый ответ (23.12.2026).
//   node scripts/check-day-bot.mjs                  — прогнать все наборы replay.mjs; хоть одна фраза не сошлась — ошибка.
//   node scripts/check-day-bot.mjs --changed <ref>  — назвать фразы, у которых принятый ответ не такой, как в изменении <ref>.
// Список наборов берётся из самого replay.mjs, папка выпуска — из shared/apps.json: новый набор и новая папка подхватываются сами.
// Ответы набора лежат в expected.json, а у наборов разговоров --reply и --night — в своих файлах reply.json и night.json.
// Второй режим не падает: принятый ответ меняется по слову Астамура (rules/bots.md), а было ли оно, знает только человек.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const onGitHub = process.env.GITHUB_ACTIONS === 'true';
// Файлы сейчас (ref пуст) или в прежнем изменении. Нет файла — null.
const reader = ref => name => {
  if (!ref) { const p = path.join(root, name); return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; }
  try { return execFileSync('git', ['show', `${ref}:${name}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); }
  catch { return null; }
};
const list = (ref, dir) => ref
  ? execFileSync('git', ['ls-tree', '--name-only', ref, dir + '/'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean).map(p => path.posix.basename(p))
  : fs.readdirSync(path.join(root, dir));
const botDir = read => JSON.parse(read('shared/apps.json')).day.entry.split('/')[0] + '/tests/day-bot';
const TALKS = ['reply', 'night'];   // наборы разговоров, каждый в своём файле (у night — в поле talks): имя → { talk: [шаги] }, у шага свои ожидания bot, saved, pills
const annotate = (kind, title, text) => {
  const esc = s => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  if (onGitHub) console.log(`::${kind} title=${esc(title).replace(/:/g, '%3A').replace(/,/g, '%2C')}::${esc(text)}`);
};
const summary = text => { if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n'); };

async function runSets() {
  const read = reader(null), dir = botDir(read), replay = path.join(root, dir, 'replay.mjs');
  const flags = [...new Set([...read(dir + '/replay.mjs').matchAll(/process\.argv\.includes\('(--[a-z0-9]+)'\)/g)].map(m => m[1]))];
  // Набор без флага (или флаг без ответов) молча не проверялся бы: сверяем со списком наборов в expected.json.
  const known = Object.keys(JSON.parse(read(dir + '/expected.json'))).filter(k => k !== 'isolated').map(k => '--' + k);
  for (const t of TALKS) if (read(`${dir}/${t}.json`)) known.push('--' + t);
  const lost = [...known.filter(k => !flags.includes(k)).map(k => `ответы набора ${k.slice(2)} есть, а флага ${k} в replay.mjs нет`),
    ...flags.filter(f => !known.includes(f)).map(f => `в replay.mjs есть флаг ${f}, а принятых ответов к нему нет`)];
  const queue = ['', ...flags], failed = [];
  const env = { ...process.env }; delete env.DAY_BOT_DUMP; delete env.DAY_QA_ROOT;
  await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, async () => {
    for (let flag; (flag = queue.shift()) !== undefined;) {
      await new Promise(done => execFile(process.execPath, [replay, ...(flag ? [flag] : [])], { env, maxBuffer: 1 << 26 }, (error, stdout, stderr) => {
        if (!error) console.log('✓ ' + stdout.trim().replace(/\n/g, ' · '));
        else {
          const name = flag || 'основной', text = (stderr || error.message).trim();
          failed.push(name);
          console.log(`✗ Набор ${name}\n${text}`);
          annotate('error', `Бот Day: набор ${name}`, (text.match(/AssertionError[^\n]*/) || [text.split('\n')[0]])[0]);
        }
        done();
      }));
    }
  }));
  for (const text of lost) { console.log('✗ ' + text); annotate('error', 'Бот Day: набор не проверяется', text); }
  console.log(failed.length || lost.length ? `Не сошлись наборы: ${failed.join(', ') || 'нет'}; не проверяются: ${lost.length}` : `Все наборы сошлись: ${flags.length + 1}`);
  if (failed.length || lost.length) process.exitCode = 1;
}

// Все принятые ответы: набор → [{ context, phrase, answer }]. Номера в expected.json — порядковые и сдвигаются от новой фразы
// в середине набора, поэтому фраза узнаётся по словам и по строкам подготовки «= …» перед ней.
function accepted(ref) {
  const read = reader(ref), dir = botDir(read), sets = {}, expected = JSON.parse(read(dir + '/expected.json'));
  for (const [name, answers] of Object.entries(expected)) {
    if (name === 'isolated') {
      sets[name] = JSON.parse(read(dir + '/cases.json')).map(([id, phrase, ...setup]) => ({ context: JSON.stringify(setup), phrase, answer: answers[id] }));
      continue;
    }
    const rows = []; let who = '', setup = [];
    for (const line of (read(`${dir}/${name}.txt`) || '').trimEnd().split('\n')) {
      if (line.startsWith('= #')) { who = line; setup = []; }
      else if (line.startsWith('= ')) setup.push(line);
      else { rows.push({ context: [who, ...setup].join('\n'), phrase: line, answer: answers[rows.length + 1] }); setup = []; }
    }
    if (rows.length !== Object.keys(answers).length) throw new Error(`Набор ${name}${ref ? ' в ' + ref : ''}: фраз ${rows.length}, ответов ${Object.keys(answers).length}`);
    sets[name] = rows;
  }
  for (const t of TALKS) {
    const talks = JSON.parse(read(`${dir}/${t}.json`) || 'null');
    if (talks) sets[t] = Object.entries(talks.talks || talks).flatMap(([name, { who = '', talk }]) =>
      talk.map(({ say, press, came, open, to = '', ...answer }) => ({ context: [name, who, to].join('\n'), phrase: say ?? press ?? (came ? 'пришла ночь' : open ? 'открыл чат' : ''), answer })));
  }
  for (const file of list(ref, dir).filter(f => /^phrases-more-.+\.json$/.test(f)))
    sets[file.replace(/\.json$/, '')] = JSON.parse(read(`${dir}/${file}`)).cases.map(c => ({ context: '', phrase: c.phrase, answer: { expect: c.expect ?? null } }));
  return sets;
}

function compare(was, now) {
  const changed = [], removed = [];
  for (const [set, rows] of Object.entries(was)) {
    let left = rows, fresh = [...(now[set] || [])];
    const same = (a, b) => a.phrase === b.phrase && a.context === b.context;
    // Сначала то же самое, потом та же фраза с той же подготовкой, потом та же фраза с другой подготовкой.
    for (const match of [(a, b) => same(a, b) && isDeepStrictEqual(a.answer, b.answer), same, (a, b) => a.phrase === b.phrase]) {
      left = left.filter(row => {
        const at = fresh.findIndex(b => match(row, b));
        if (at < 0) return true;
        const [next] = fresh.splice(at, 1);
        if (!isDeepStrictEqual(row.answer, next.answer)) changed.push({ set, phrase: row.phrase, was: row.answer, now: next.answer });
        return false;
      });
    }
    removed.push(...left.map(row => ({ set, phrase: row.phrase })));
  }
  return { changed, removed };
}

const FIELDS = { reply: 'ответ', added: 'записано', removed: 'убрано', saved: 'записи', wrote: 'пишет', then: 'после кнопки', first: 'сразу', undo: 'после отмены', undoRestored: 'отмена вернула', more: 'следом', expect: 'понял', bot: 'ответ', pills: 'кнопки' };
const show = v => {
  if (v === undefined || v === null || (Array.isArray(v) && !v.length)) return 'ничего';
  if (typeof v === 'boolean') return v ? 'да' : 'нет';
  if (Array.isArray(v)) return v.map(x => Array.isArray(x) ? x.join(' → ') : show(x)).join('; ');
  if (typeof v === 'object') return 'text' in v ? `«${v.text}»${v.buttons?.length ? ` [${v.buttons.join('] [')}]` : ''}` : JSON.stringify(v);
  return String(v);
};
// Только то, что отличается: «ответ: было … — стало …».
function difference(a, b, at = '') {
  const out = [];
  for (const key of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) {
    const x = a?.[key], y = b?.[key], name = at + (FIELDS[key] || key);
    if (isDeepStrictEqual(x, y)) continue;
    if (['first', 'then', 'undo'].includes(key) && x && y) out.push(...difference(x, y, name + ', '));
    else out.push(`${name}: было ${show(x)} — стало ${show(y)}`);
  }
  return out.map(line => line.replace(/\s*\n\s*/g, ' / '));
}

function nameChanged(ref) {
  const { changed, removed } = compare(accepted(ref), accepted(null));
  if (!changed.length && !removed.length) {
    const text = 'Принятые ответы прежних фраз не изменились.';
    console.log(text); summary('### Бот Day\n\n' + text);
    return;
  }
  const lines = [];
  for (const item of changed) {
    lines.push(`«${item.phrase}» (набор ${item.set})`, ...difference(item.was, item.now).map(s => '    ' + s));
  }
  for (const item of removed) lines.push(`«${item.phrase}» (набор ${item.set}) — фразы больше нет в наборе`);
  const head = `Прежние фразы бота Day: изменён принятый ответ — ${changed.length}, убрано из набора — ${removed.length}`;
  const why = 'Принятый ответ меняется только по решению Астамура (rules/bots.md).';
  console.log([head, why, '', ...lines].join('\n'));
  annotate('warning', head, [why, ...changed.map(i => `изменён: «${i.phrase}» (${i.set})`), ...removed.map(i => `убрана: «${i.phrase}» (${i.set})`)].join('\n').slice(0, 3500));
  summary(['### ' + head, '', why, '', '````text', ...lines, '````'].join('\n').slice(0, 900000));
}

const at = process.argv.indexOf('--changed');
if (at < 0) await runSets();
else if (!process.argv[at + 1]) { console.error('Нужно изменение, с которым сравнить: --changed <ref>'); process.exitCode = 2; }
else nameChanged(process.argv[at + 1]);
