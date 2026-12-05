/* Размер файла правил AGENTS.md: он должен целиком помещаться в то, что читает Codex.
   node scripts/check-agents-size.mjs [путь к файлу правил]
   Codex читает первые 32 768 байт файла правил (его настройка project_doc_max_bytes). Что дальше, он не видит
   и об этом не сообщает: так с 27.11 по 05.12.2026 у него молча пропадал конец раздела «Как писать Астамуру».
   Потолок берётся из самого файла правил, из строки «Файл не тяжелее N байт»: число живёт в одном месте.
   Считаются байты, а не буквы и не строки: русская буква весит два байта.
   — Claude · 05.12.2026 */
import {readFile} from 'node:fs/promises';

const CODEX = 32768;
const file = process.argv[2] || new URL('../AGENTS.md', import.meta.url);
const buf = await readFile(file);
const size = buf.length;
const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const fail = text => { console.error('AGENTS.md: ' + text); process.exit(1); };

const found = buf.toString('utf8').match(/Файл не тяжелее ([\d\s ]+) байт/);
if (!found) fail('нет строки «Файл не тяжелее N байт». Потолок размера записан в начале файла правил, без него проверять нечем.');
const cap = Number(found[1].replace(/[\s ]/g, ''));
if (!(cap > 0) || cap > CODEX) fail(`потолок ${fmt(cap)} байт выше того, что читает Codex (${fmt(CODEX)}). Потолок должен быть ниже.`);

if (size > cap) {
  const codex = size > CODEX
    ? `Codex не видит последние ${fmt(size - CODEX)} байт.`
    : `Codex пока видит файл целиком (он читает до ${fmt(CODEX)}).`;
  fail(`${fmt(size)} байт, выше потолка ${fmt(cap)} на ${fmt(size - cap)}. ${codex} Добавил правило — сожми или убери другое.`);
}
console.log(`AGENTS.md: ${fmt(size)} байт из ${fmt(cap)}, запас ${fmt(cap - size)}. Codex читает до ${fmt(CODEX)}.`);
