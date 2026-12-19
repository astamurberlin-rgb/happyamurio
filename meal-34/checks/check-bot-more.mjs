// Бот Meal, новые умения пачками (bot-more-*.js): узнаёт ли match свои фразы и не берёт ли чужие (ловушки, expect null).
// Запуск: node meal-34/checks/check-bot-more.mjs — без браузера; сами действия проверяются в приложении. Claude · 19.12.2026
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import {fileURLToPath} from 'node:url';
const root=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'); let bad=0,all=0;
for(const f of fs.readdirSync(root).filter(f=>/^bot-more-.+\.js$/.test(f)).sort()){
  const c={module:{exports:{}},console}; c.window=c; c.globalThis=c; vm.createContext(c); vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),c);
  const M=c.module.exports, ph=path.join(root,'bot','phrases-more-'+f.slice(9,-3)+'.json');
  for(const k of JSON.parse(fs.readFileSync(ph,'utf8')).cases){ all++;
    let a=null; try{ a=M.match(k.phrase) }catch(e){ a={error:String(e)} }
    const ok=k.expect==null?!a:!!a&&Object.entries(k.expect).every(([q,v])=>JSON.stringify(a[q])===JSON.stringify(v)||(typeof v==='string'&&String(a[q]).toLowerCase()===v.toLowerCase()));
    if(!ok){bad++;console.log('✗',k.n,k.phrase,'→',JSON.stringify(a),'ждали',JSON.stringify(k.expect));}
  }
}
console.log(`Бот Meal, новые умения: верно ${all-bad} из ${all}`); process.exit(bad?1:0);
