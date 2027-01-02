"""Чат Meal: ответ на сообщение (Астамур, 01.01.2027: «чтобы было понятно, о чём мы спрашиваем»), как в Day и Sport.

Каждая беседа: фразы по порядку; кортеж (кусок сообщения, фраза) — ответ с цитатой на последнее сообщение с этим куском; «#…» — кнопка
последнего ответа; «↻» — страница открыта заново. Дальше — что осталось в дневнике (начало названия, граммы, что ещё сверить) и кусок
последнего ответа. Записи придуманные. Номера бесед в строке запуска — только они, SHOW=1 — показать переписку."""
import datetime, re, sys
from common import *
from keyboard_host import *
from meal_reply_cases import CASES

READ = """()=>{const o=[];Object.keys(DB.days).sort().forEach(d=>(DB.days[d].items||[]).forEach(x=>{const f=FOODS[x.fid];o.push([f?f.n:String(x.fid),x.g,d.slice(5),x.sec,x.t||''].join(' '))}));return o}"""
QUOTE = """k=>{const all=[...document.querySelectorAll('#mlChat .mlMsg')].slice(1),r=all.filter(x=>{const c=x.cloneNode(true);c.querySelectorAll('.hcsRef').forEach(y=>y.remove());return c.textContent.toLowerCase().includes(k.toLowerCase())}).at(-1);if(!r)return false;
 r.querySelector('.mlB').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}));document.querySelector('.hcsMenu .hcsReply').click();return !document.querySelector('.hcsQuote').hidden}"""
RESET = "()=>{if(!window.__one){window.__one=1;try{MealData.onRemote(function(){})}catch(e){}}DB.days={};DB.favs=[];DB.words={};DB.botCombos={};DB.botMem={};DB.botPick={};delete DB.chat;CH.meal=newChat('meal');D=CH.meal;renderChat()}"
SAY = "t=>{const f=document.getElementById('mlText');f.value=t;sendText()}"
DONE = "()=>!D.busy&&!D.msgs.some(m=>m.kind==='typing')"
bad, errors = [], []
only = [int(x) for x in sys.argv[1:]] or list(range(len(CASES)))
ready = "()=>typeof BLS_ST!=='undefined'&&BLS_ST==='ok'&&!MealReplacement.loading()&&!(window.HappyCookingLibrary&&HappyCookingLibrary.state==='loading')"
with sync_playwright() as p:
    b = launch(p)
    rows.clear()
    ctx = touch_phone(b, False, with_libraries=True)
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.clock.install(time=datetime.datetime.fromisoformat("2026-11-13T12:20:00"))
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))

    def start():
        page.goto(BASE + MEAL + "index.html")
        enter(page, "meal")
        page.wait_for_function(ready, timeout=60000)
        page.evaluate("()=>{setChat('meal');go('chat')}")

    def wait():
        page.clock.run_for(1200)
        page.wait_for_function(DONE)

    start()
    for i in only:
        steps, want, last = CASES[i]
        page.evaluate(RESET)
        for x in steps:
            if x == "↻":
                page.clock.run_for(4000)
                page.evaluate("()=>{chatKeep();const h=JSON.parse(JSON.stringify(DB.chat));CH.meal=newChat('meal');D=CH.meal;DB.chat=h;chatRestored=false;chatRestore();renderChat()}")
                continue
            if isinstance(x, tuple):
                if not page.evaluate(QUOTE, x[0]):
                    bad.append((i, "нет сообщения", x[0]))
                x = x[1]
            if x[0] == "#":
                page.evaluate("k=>{const a=[...document.querySelectorAll('.hcsQuoteOpt'),...document.querySelectorAll('#mlChat [data-bot]')].filter(b=>b.textContent.trim()===k);(a.find(b=>b.matches('.hcsQuoteOpt'))||a.at(-1)).click()}", x[1:])
            else:
                page.evaluate(SAY, x)
            wait()
        got = page.evaluate(READ)
        said = page.evaluate("()=>{const a=[...document.querySelectorAll('#mlChat .mlMsg.bot')];if(a.length<2)return '';const c=a.at(-1).cloneNode(true);c.querySelectorAll('p,div,span,button').forEach(x=>x.append(' '));return c.textContent.replace(/\\s+/g,' ')}")
        refs = page.evaluate("()=>document.querySelectorAll('.mlMsg.me .hcsRef').length")
        ok = (want is None or len(got) == len(want) and all(any(w0 in g.lower() and all(y in " " + g + " " for y in ws) for g in got) for w0, *ws in want)) and (last is None or last.lower() in said.lower()) and refs == sum(isinstance(x, tuple) for x in steps)
        if os.environ.get("SHOW") or not ok or want is None or last is None:
            print("ok " if ok else "НЕТ", i, steps, "\n  ждали", want, "·", last, "\n  вышло", got, "·", said[:400], refs)
        if os.environ.get("SHOW") == "2":
            print(page.evaluate("()=>document.getElementById('mlChat').innerText"))
        if not ok:
            bad.append((i, got, said))
    ctx.close()
    b.close()
print("ошибки страницы:", errors[:3])
print("PASS" if not bad and not errors else "FAIL", len(only) - len({x[0] for x in bad}), "из", len(only))
sys.exit(1 if bad or errors else 0)
