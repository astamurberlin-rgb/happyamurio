// Сбор русских текстов интерфейса Happy Day / Meal / Sport.
// node extract.mjs <repo> <out.json>
import { parse } from '@babel/parser';
import { parse as parseHtml, parseFragment } from 'parse5';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.argv[2];
const OUT = process.argv[3];
const CYR = /[А-Яа-яЁё]/;
const occ = [];
const skipped = { regexLike: 0, compare: 0, vocab: 0, console: 0, key: 0, method: 0 };

// ---------- файлы ----------
function listFiles(dir) {
  const out = [];
  (function rec(d) {
    for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const rel = path.join(d, e.name);
      const full = path.join(ROOT, rel);
      const st = fs.statSync(full);
      if (st.isDirectory()) rec(rel); else out.push(rel);
    }
  })(dir);
  return out.sort();
}

const COMMON_EXCL = [/\/tests\//, /\/checks\//, /\/diary-vendor\//, /\/app-icons\//, /\/meal-img\//, /\/images\//, /\/assets\//,
  /\/shared\/happy-sample\.js$/, /\/shared\/happy-colors\.css$/, /\/shared\/happy-i18n\.js$/];   // сам переводчик: названия языков не переводятся
const SETS = [
  { app: 'day', base: 'day-62', excl: [/^day-62\/Happy-Day-62\.html$/, /^day-62\/day-sample\.js$/, /^day-62\/release-notes\.js$/, /^day-62\/day-bot\/words\.js$/] },
  { app: 'meal', base: 'meal-34', excl: [/^meal-34\/bot\/household-ru\.js$/, /^meal-34\/portions\.js$/, /^meal-34\/usda-measures\.js$/, /^meal-34\/search-names\.js$/,
    /^meal-34\/desserts\.js$/, /^meal-34\/uzbek\.js$/, /^meal-34\/kfct\.js$/, /^meal-34\/preserves\.js$/, /^meal-34\/meal-sample\.js$/, /^meal-34\/release-notes\.js$/,
    /^meal-34\/recipes-library\.js$/, /^meal-34\/cooking-library\.js$/, /^meal-34\/supplements-library\.js$/] },
  { app: 'sport', base: 'sport-46', only: [/^sport-46\/sport\/src\//, /^sport-46\/shared\//],
    excl: [/^sport-46\/sport\/src\/release-notes\.js$/, /^sport-46\/sport\/src\/sport-sample\.js$/, /^sport-46\/sport\/src\/strong-native-mappings\.js$/] },
];

// ---------- общие ----------
const norm = s => s.replace(/\s+/g, ' ').trim();
const REGEXY = /\(\?[:=!<]|\\[sdwbSDWB]|\[[^\]]*[а-яa-z]-[а-яa-z]|\[\^|\$\)|\^\(|\)\?|\.\*|\.\+/;
function regexLike(s) {
  if (REGEXY.test(s)) return true;
  if (/^[^ ]+\|[^ ]+/.test(s) && !/\s/.test(s.trim())) return true; // да|ага|угу
  return false;
}
function emit(o) {
  const text = norm(o.text);
  if (!CYR.test(text)) return;
  occ.push({ ...o, text });
}

// ---------- CSS ----------
function extractCss(code, file, app, lineOffset = 0) {
  const noComments = code.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const re = /content\s*:\s*(["'])((?:\\.|(?!\1).)*)\1/g;
  let m;
  while ((m = re.exec(noComments))) {
    if (!CYR.test(m[2])) continue;
    const line = lineOffset + noComments.slice(0, m.index).split('\n').length;
    emit({ app, file, line, kind: 'css content', text: m[2] });
  }
}

// ---------- HTML ----------
const INLINE = new Set(['b', 'strong', 'i', 'em', 'u', 'span', 'a', 'br', 'small', 'sup', 'sub', 'code', 'kbd', 'mark', 's', 'nobr', 'wbr']);
const TEXT_ATTRS = /^(placeholder|title|aria-label|aria-description|aria-placeholder|aria-roledescription|aria-valuetext|alt|value|label|content|data-[\w-]+)$/;
function serializeInline(node) {
  // текст + простые теги без атрибутов
  let s = '';
  for (const c of node.childNodes || []) {
    if (c.nodeName === '#text') s += c.value;
    else if (c.nodeName === '#comment') continue;
    else if (c.tagName === 'br') s += '<br>';
    else if (c.tagName) s += `<${c.tagName}>` + serializeInline(c) + `</${c.tagName}>`;
  }
  return s;
}
function hasBlockChild(node) {
  return (node.childNodes || []).some(c => c.tagName && (!INLINE.has(c.tagName) || hasBlockChild(c)));
}
function walkHtml(node, file, app, lineOffset, ctxTag, inheritedCtx) {
  const kids = node.tagName === 'template' && node.content ? node.content.childNodes : node.childNodes || [];
  const tag = node.tagName || ctxTag;
  const line = n => lineOffset + ((n.sourceCodeLocation && n.sourceCodeLocation.startLine) || 1);
  if (node.tagName) {
    for (const a of node.attrs || []) {
      if (!CYR.test(a.value)) continue;
      if (/^on/.test(a.name)) { extractJs(a.value, file, app, line(node) - 1, `${tag}[${a.name}]`); continue; }
      if (TEXT_ATTRS.test(a.name)) emit({ app, file, line: line(node), kind: `${tag}[${a.name}]`, ctx: inheritedCtx, text: a.value });
      else if (a.name === 'style' || a.name === 'class' || a.name === 'id') { /* служебное */ }
      else emit({ app, file, line: line(node), kind: `${tag}[${a.name}]`, ctx: inheritedCtx, text: a.value });
    }
    if (node.tagName === 'script') {
      const type = (node.attrs.find(a => a.name === 'type') || {}).value || '';
      const code = kids.map(k => k.value || '').join('');
      if (!CYR.test(code)) return;
      if (/json/.test(type)) { occ.push({ app, file, line: line(node), kind: 'SKIPPED json script', text: '' }); return; }
      extractJs(code, file, app, line(node) - 1);
      return;
    }
    if (node.tagName === 'style') {
      extractCss(kids.map(k => k.value || '').join(''), file, app, line(node) - 1);
      return;
    }
  }
  const textKids = kids.filter(k => k.nodeName === '#text' && CYR.test(k.value));
  const inlineKids = kids.filter(k => k.tagName && INLINE.has(k.tagName));
  if (node.tagName && textKids.length && inlineKids.length && !hasBlockChild(node)) {
    emit({ app, file, line: line(node), kind: `${tag} (with inline tags)`, ctx: inheritedCtx, text: serializeInline(node) });
    for (const k of inlineKids) walkAttrsOnly(k, file, app, lineOffset, inheritedCtx);
    return;
  }
  for (const k of kids) {
    if (k.nodeName === '#text') { if (CYR.test(k.value)) emit({ app, file, line: line(k.sourceCodeLocation ? k : node), kind: tag || 'text', ctx: inheritedCtx, text: k.value }); }
    else if (k.nodeName === '#comment') continue;
    else walkHtml(k, file, app, lineOffset, tag, inheritedCtx);
  }
}
function walkAttrsOnly(node, file, app, lineOffset, inheritedCtx) {
  for (const a of node.attrs || []) if (CYR.test(a.value) && TEXT_ATTRS.test(a.name))
    emit({ app, file, line: lineOffset + ((node.sourceCodeLocation && node.sourceCodeLocation.startLine) || 1), kind: `${node.tagName}[${a.name}]`, ctx: inheritedCtx, text: a.value });
  for (const c of node.childNodes || []) if (c.tagName) walkAttrsOnly(c, file, app, lineOffset, inheritedCtx);
}
function extractHtmlFile(code, file, app) {
  const doc = parseHtml(code, { sourceCodeLocationInfo: true });
  walkHtml(doc, file, app, 0, null, undefined);
}
function extractHtmlFragment(text, file, app, line, ctx) {
  const frag = parseFragment(text, { sourceCodeLocationInfo: true });
  walkHtml(frag, file, app, line - 1, null, ctx);
}
const looksHtml = s => /<\/?[a-z][a-z0-9-]*(\s[^<>]*)?\/?>/i.test(s);

// ---------- JS ----------
const SKIP_KEYS = new Set(['loc', 'start', 'end', 'leadingComments', 'trailingComments', 'innerComments', 'extra', 'range']);
const EXCL_METHODS = new Set(['includes', 'startsWith', 'endsWith', 'indexOf', 'lastIndexOf', 'match', 'matchAll', 'test', 'search', 'split',
  'replace', 'replaceAll', 'has', 'get', 'delete', 'localeCompare', 'getItem', 'setItem', 'removeItem', 'querySelector', 'querySelectorAll',
  'getElementById', 'closest', 'matches', 'getAttribute', 'addEventListener', 'removeEventListener', 'normalize', 'padStart', 'padEnd', 'trim']);
const ARRAY_EXCL_METHODS = new Set(['includes', 'indexOf', 'some', 'find', 'findIndex', 'filter', 'every', 'join', 'lastIndexOf']);
const VOCAB_KEYS = /^(match|matches|regex|re|rx|pattern|patterns|words|word|synonyms|synonym|aliases|alias|stems|stem|keys|search|searchWords|tokens|forms|variants_ru|speech|triggers|trigger|phrases|say_as|spoken|lemma|lemmas|roots|root|lower|norm|normalized|guard|guards|vocab|dictionary|exclude|excludes|stop|stopwords|commands)$/i;
function calleeName(c) {
  if (!c) return '';
  if (c.type === 'Identifier') return c.name;
  if (c.type === 'MemberExpression' || c.type === 'OptionalMemberExpression') {
    const p = c.property;
    const prop = p.type === 'Identifier' ? p.name : p.type === 'StringLiteral' ? p.value : '';
    const obj = c.object.type === 'Identifier' ? c.object.name : c.object.type === 'MemberExpression' ? calleeName(c.object) : '';
    return obj ? obj + '.' + prop : prop;
  }
  return '';
}
const lastPart = n => n.split('.').pop();
function propKeyName(p) {
  if (!p || !p.key) return '';
  return p.key.type === 'Identifier' ? p.key.name : p.key.type === 'StringLiteral' ? p.key.value : p.key.type === 'NumericLiteral' ? String(p.key.value) : '';
}
function funcName(parents) {
  for (let i = parents.length - 1; i >= 0; i--) {
    const { node, parent } = parents[i];
    if (/Function/.test(node.type)) {
      if (node.id) return node.id.name;
      if (parent && parent.type === 'VariableDeclarator' && parent.id.type === 'Identifier') return parent.id.name;
      if (parent && (parent.type === 'ObjectProperty' || parent.type === 'ObjectMethod')) return propKeyName(parent);
      if (parent && parent.type === 'AssignmentExpression') return calleeName(parent.left);
    }
    if (node.type === 'ObjectMethod' || node.type === 'ClassMethod') return propKeyName(node);
  }
  return '';
}
// Решает, интерфейсный ли это текст. parents: [{node,parent,key}] от корня к узлу (последний — сам узел).
function classify(parents) {
  const n = parents.length;
  const self = parents[n - 1];
  let { parent, key } = self;
  // ключ свойства
  if (parent && (parent.type === 'ObjectProperty' || parent.type === 'ClassProperty' || parent.type === 'ObjectMethod') && key === 'key') return 'key';
  if (parent && (parent.type === 'MemberExpression' || parent.type === 'OptionalMemberExpression') && key === 'property') return 'key';
  if (parent && /^(Import|Export)/.test(parent.type)) return 'key';
  // предки
  for (let i = n - 1; i >= 1; i--) {
    const { node, parent: p, key: k } = parents[i];
    if (!p) break;
    if ((p.type === 'BinaryExpression' && /^(===|!==|==|!=|in|instanceof)$/.test(p.operator))) return 'compare';
    if (p.type === 'SwitchCase' && k === 'test') return 'compare';
    if (p.type === 'CallExpression' || p.type === 'NewExpression' || p.type === 'OptionalCallExpression') {
      const name = calleeName(p.callee);
      if (k === 'callee') { // ['а','б'].includes(x)
        const prop = lastPart(name);
        // [['id','Подпись']].map(f).join(''): .join у результата .map — это сборка разметки, а не словарь (08.12.2026)
        const chained = node && node.object && /CallExpression$/.test(node.object.type);
        if (ARRAY_EXCL_METHODS.has(prop) && !chained) return 'vocab';
        continue;
      }
      if (/^console\./.test(name)) return 'console';
      if (name === 'RegExp' || name === 'new RegExp') return 'vocab';
      if (p.type === 'NewExpression' && /^(Set|Map|WeakMap|WeakSet)$/.test(name)) return 'vocab';
      const prop = lastPart(name);
      // .replace('<h2>Настройки</h2>', `<h2>Таймер</h2>…`): Sport так вставляет разметку — её текст интерфейсный
      if (prop === 'replace' || prop === 'replaceAll') return 'replace';
      if (EXCL_METHODS.has(prop)) return 'method';
      if (/^(toLocaleLowerCase|toLocaleUpperCase|toLocaleString|toLocaleDateString|toLocaleTimeString|Intl\.)/.test(prop)) return 'method';
      break; // аргумент обычной функции — текст
    }
    if ((p.type === 'MemberExpression' || p.type === 'OptionalMemberExpression') && k === 'object') {
      // 'строка'.includes(...) / ['а'].join
      const prop = p.property && (p.property.name || p.property.value);
      if (/CallExpression$/.test(node.type) && prop === 'join') continue;   // результат .map(...).join — разметка
      if (EXCL_METHODS.has(prop) || ARRAY_EXCL_METHODS.has(prop)) return 'vocab';
      if (p.computed === false && prop === 'length') return 'compare';
      continue;
    }
    if (p.type === 'MemberExpression' && k === 'property') return 'key';
    if (p.type === 'ObjectProperty' && k === 'value') {
      if (VOCAB_KEYS.test(propKeyName(p))) return 'vocab';
      continue;
    }
    if (['ArrayExpression', 'ConditionalExpression', 'LogicalExpression', 'TemplateLiteral', 'BinaryExpression', 'ParenthesizedExpression',
      'SpreadElement', 'SequenceExpression', 'ObjectExpression', 'TSAsExpression', 'AwaitExpression', 'ArrowFunctionExpression', 'ReturnStatement', 'ObjectProperty'].includes(p.type)) continue;
    break;
  }
  return 'ok';
}
function describe(parents) {
  // ближайший смысловой контекст
  for (let i = parents.length - 1; i >= 1; i--) {
    const { parent: p, key: k } = parents[i];
    if (!p) break;
    if (p.type === 'CallExpression' || p.type === 'NewExpression' || p.type === 'OptionalCallExpression') { if (k !== 'callee') return 'call ' + (calleeName(p.callee) || '?') + '()'; }
    if (p.type === 'AssignmentExpression' && k === 'right') return 'set ' + (calleeName(p.left) || '?');
    if (p.type === 'ObjectProperty' && k === 'value') {
      // путь ключей
      const keys = [];
      for (let j = i; j >= 1; j--) if (parents[j].parent && parents[j].parent.type === 'ObjectProperty' && parents[j].key === 'value') keys.unshift(propKeyName(parents[j].parent));
      return 'prop ' + keys.slice(-3).join('.');
    }
    if (p.type === 'VariableDeclarator' && k === 'init') return 'var ' + (p.id.name || '');
    if (p.type === 'ReturnStatement' || (p.type === 'ArrowFunctionExpression' && k === 'body')) return 'return';
    if (p.type === 'ThrowStatement' || (p.type === 'NewExpression' && /Error/.test(calleeName(p.callee)))) return 'error';
  }
  return '';
}
function placeholderName(expr, used) {
  let base = '';
  if (expr.type === 'Identifier') base = expr.name;
  else if (expr.type === 'MemberExpression' && !expr.computed && expr.property.type === 'Identifier') base = expr.property.name;
  else if (expr.type === 'CallExpression') base = lastPart(calleeName(expr.callee)) || '';
  base = (base || 'x').replace(/[^A-Za-z0-9_]/g, '').slice(0, 24) || 'x';
  let name = base, i = 2;
  while (used.has(name)) name = base + i++;
  used.add(name);
  return '{' + name + '}';
}
function templateText(tl, used) {
  let s = '';
  tl.quasis.forEach((q, i) => {
    s += q.value.cooked ?? q.value.raw;
    if (i < tl.expressions.length) s += placeholderName(tl.expressions[i], used);
  });
  return s;
}
function flattenPlus(node, out) {
  if (node.type === 'BinaryExpression' && node.operator === '+') { flattenPlus(node.left, out); flattenPlus(node.right, out); }
  else out.push(node);
  return out;
}
function extractJs(code, file, app, lineOffset = 0, kindPrefix = '') {
  let ast;
  try {
    ast = parse(code, { sourceType: 'unambiguous', errorRecovery: true, allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true,
      allowImportExportEverywhere: true, allowSuperOutsideMethod: true, allowUndeclaredExports: true, plugins: [] });
  } catch (e) {
    console.error('PARSE FAIL', file, e.message);
    occ.push({ app, file, line: lineOffset, kind: 'PARSE FAIL', text: '' });
    return;
  }
  const consumed = new Set();
  const handle = (node, parents, text) => {
    const cls = classify(parents);
    if (cls !== 'ok' && !(cls === 'replace' && looksHtml(text))) { skipped[cls] = (skipped[cls] || 0) + 1; return; }
    if (regexLike(text)) { skipped.regexLike++; return; }
    const line = lineOffset + node.loc.start.line;
    const ctx = [kindPrefix, describe(parents), funcName(parents) && 'in ' + funcName(parents)].filter(Boolean).join(', ');
    if (looksHtml(text)) extractHtmlFragment(text, file, app, line, ctx);
    else emit({ app, file, line, kind: 'js', ctx, text });
  };
  (function walk(node, parents) {
    if (!node || typeof node.type !== 'string') return;
    if (node.type === 'RegExpLiteral') return;
    if (node.type === 'BinaryExpression' && node.operator === '+' && !consumed.has(node)) {
      const parts = flattenPlus(node, []);
      if (parts.some(p => (p.type === 'StringLiteral' && CYR.test(p.value)) || (p.type === 'TemplateLiteral' && p.quasis.some(q => CYR.test(q.value.cooked || ''))))) {
        const used = new Set();
        let text = '';
        for (const p of parts) {
          if (p.type === 'StringLiteral') { text += p.value; consumed.add(p); }
          else if (p.type === 'TemplateLiteral') { text += templateText(p, used); consumed.add(p); }
          else text += placeholderName(p, used);
        }
        // промежуточные «+» тоже поглощены
        (function mark(n) { if (n.type === 'BinaryExpression' && n.operator === '+') { consumed.add(n); mark(n.left); mark(n.right); } })(node);
        handle(node, parents, text);
      }
    }
    if (node.type === 'StringLiteral' && !consumed.has(node) && CYR.test(node.value)) handle(node, parents, node.value);
    if (node.type === 'TemplateLiteral' && !consumed.has(node) && node.quasis.some(q => CYR.test(q.value.cooked || q.value.raw))) {
      handle(node, parents, templateText(node, new Set()));
    }
    if (node.type === 'DirectiveLiteral') return;
    for (const k of Object.keys(node)) {
      if (SKIP_KEYS.has(k)) continue;
      const v = node[k];
      if (Array.isArray(v)) { for (const c of v) if (c && typeof c.type === 'string') walk(c, [...parents, { node: c, parent: node, key: k }]); }
      else if (v && typeof v.type === 'string') walk(v, [...parents, { node: v, parent: node, key: k }]);
    }
  })(ast.program, [{ node: ast.program, parent: null, key: null }]);
}

// ---------- JSON / данные ----------
function extractJsonFields(obj, file, app, pick) {
  // pick(pathArr, value) -> kind | null
  (function rec(v, p) {
    if (typeof v === 'string') { const k = pick(p, v); if (k && CYR.test(v)) emit({ app, file, line: 0, kind: k, ctx: p.join('.'), text: v }); }
    else if (Array.isArray(v)) v.forEach((x, i) => rec(x, [...p, i]));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) rec(x, [...p, k]);
  })(obj, []);
}

// ---------- запуск ----------
for (const set of SETS) {
  const files = listFiles(set.base).filter(f => /\.(js|mjs|html|css)$/.test(f))
    .filter(f => !COMMON_EXCL.some(r => r.test('/' + f)))
    .filter(f => !set.excl.some(r => r.test(f)))
    .filter(f => !set.only || set.only.some(r => r.test(f)));
  for (const f of files) {
    const code = fs.readFileSync(path.join(ROOT, f), 'utf8');
    if (!CYR.test(code)) continue;
    if (f.endsWith('.html')) extractHtmlFile(code, f, set.app);
    else if (f.endsWith('.css')) extractCss(code, f, set.app);
    else extractJs(code, f, set.app);
  }
}
// Sport: данные
{
  const lib = 'assets/exercise-library/v1/';
  const ex = JSON.parse(fs.readFileSync(path.join(ROOT, lib + 'exercises.json'), 'utf8'));
  for (const e of ex) {
    if (e.name) emit({ app: 'sport', file: lib + 'exercises.json', line: 0, kind: 'exercise name', ctx: e.id + (e.en ? ` (en in library: ${e.en})` : ''), text: e.name });
    if (e.category) emit({ app: 'sport', file: lib + 'exercises.json', line: 0, kind: 'exercise category', ctx: e.id, text: e.category });
    if (e.description) emit({ app: 'sport', file: lib + 'exercises.json', line: 0, kind: 'exercise description', ctx: e.id, text: e.description });
  }
  const eq = JSON.parse(fs.readFileSync(path.join(ROOT, lib + 'equipment.json'), 'utf8'));
  for (const [id, name] of Object.entries(eq)) emit({ app: 'sport', file: lib + 'equipment.json', line: 0, kind: 'equipment name', ctx: id, text: String(name) });
  const fam = JSON.parse(fs.readFileSync(path.join(ROOT, lib + 'families.json'), 'utf8'));
  extractJsonFields(fam, lib + 'families.json', 'sport', p => (p.includes('aliases') ? null : 'exercise family: ' + p.filter(x => typeof x === 'string').slice(-1)[0]));
  const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'sport-46/sport/data/seed.json'), 'utf8'));
  extractJsonFields(seed, 'sport-46/sport/data/seed.json', 'sport', p => {
    const k = String(p[p.length - 1]);
    if (/alias|search|words|match/i.test(p.join('.'))) return null;
    return 'activity ' + k;
  });
  const rec = JSON.parse(fs.readFileSync(path.join(ROOT, 'sport-46/sport/data/recommended-templates.json'), 'utf8'));
  extractJsonFields(rec, 'sport-46/sport/data/recommended-templates.json', 'sport', p => 'recommended workout ' + String(p[p.length - 1]));
}
fs.writeFileSync(OUT, JSON.stringify({ occ, skipped }, null, 1));
console.log('occurrences', occ.length, 'unique', new Set(occ.map(o => o.text)).size, 'skipped', JSON.stringify(skipped));
