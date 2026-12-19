// Отправляет пакеты из bot-batch/requests в функцию bot-batch, ждёт и кладёт ответы в bot-batch/results. Claude · 19.12.2026
import fs from 'node:fs';
import {execSync} from 'node:child_process';
const URL = 'https://geqziziycpclhnucnsyx.supabase.co/functions/v1/bot-batch';
const dir = 'bot-batch';
async function oidc() {
  const r = await fetch(process.env.ACTIONS_ID_TOKEN_REQUEST_URL + '&audience=amurio-bot-batch', {headers: {Authorization: 'bearer ' + process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}});
  return (await r.json()).value;
}
async function call(body) {
  const r = await fetch(URL, {method: 'POST', headers: {'content-type': 'application/json', 'x-github-oidc': await oidc()}, body: JSON.stringify(body)});
  const t = await r.text();
  if (!r.ok) throw new Error(r.status + ' ' + t.slice(0, 800));
  return JSON.parse(t);
}
function commit(msg) {
  execSync(`git add ${dir} && git -c user.name=bot-batch -c user.email=bot-batch@users.noreply.github.com commit -q -m "${msg}" && git pull -q --rebase && git push -q`, {stdio: 'inherit'});
}
for (const d of ['state', 'results', 'log']) fs.mkdirSync(`${dir}/${d}`, {recursive: true});
for (const f of fs.readdirSync(`${dir}/requests`).filter(x => x.endsWith('.json'))) {
  const n = f.slice(0, -5);
  if (fs.existsSync(`${dir}/state/${n}.json`)) continue;
  try {
    const s = await call({action: 'submit', requests: JSON.parse(fs.readFileSync(`${dir}/requests/${f}`, 'utf8'))});
    fs.writeFileSync(`${dir}/state/${n}.json`, JSON.stringify(s, null, 1));
    commit('bot-batch: отправлен ' + n);
  } catch (e) {
    fs.writeFileSync(`${dir}/log/${n}-submit-error.txt`, String(e));
    commit('bot-batch: ошибка отправки ' + n);
  }
}
const deadline = Date.now() + 330 * 60e3;
while (Date.now() < deadline) {
  let pending = 0;
  for (const f of fs.readdirSync(`${dir}/state`)) {
    const n = f.slice(0, -5);
    if (fs.existsSync(`${dir}/results/${n}`)) continue;
    const st = JSON.parse(fs.readFileSync(`${dir}/state/${f}`, 'utf8'));
    const s = await call({action: 'status', id: st.id});
    if (s.processing_status !== 'ended') { pending++; continue; }
    const list = await call({action: 'results', id: st.id, brief: true});
    fs.mkdirSync(`${dir}/results/${n}`, {recursive: true});
    fs.writeFileSync(`${dir}/results/${n}/_summary.json`, JSON.stringify(list, null, 1));
    for (const x of list) {
      const one = await call({action: 'results', id: st.id, custom_id: x.custom_id});
      fs.writeFileSync(`${dir}/results/${n}/${x.custom_id}.json`, JSON.stringify(one[0] ?? null, null, 1));
    }
    commit('bot-batch: ответы ' + n);
  }
  if (!pending) break;
  await new Promise(r => setTimeout(r, 60e3));
}
