"""Разговор голосом в чате «Что съел» (meal-NN/chat-voice.js, Астамур 08.12.2026): бесплатно, на средствах телефона.
Настоящего микрофона и голоса в облаке нет, поэтому распознавание (webkitSpeechRecognition) и голос (speechSynthesis)
подменены: сценарий сам «говорит» фразы и слушает, что прочитано вслух. Смотрим поведение:
  микрофон → «Секунду…», пока микрофон не слышит, потом «Слушаю…» и кнопка «Стоп» (16.12.2026);
  пауза в середине фразы её не обрывает: хвост после паузы приклеивается, фраза уходит после 2 с тишины (16.12.2026); слова по ходу речи видны в переписке; фраза уходит боту и записывается;
  ответ читается вслух с мерами словами; после ответа снова слушает; «хватит» выключает;
  телефон не даёт распознавание (с иконки «Домой») — короткая подсказка, дальше микрофон ставит курсор для клавиатуры;
  без распознавания в браузере — микрофон как раньше. Только придуманные записи. Последнее слово — за пробой на iPhone."""
from common import *

out, errors, checks = {}, [], []


def check(title, ok, detail=""):
    checks.append((title + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


FAKE = """(()=>{
 window.__said=[];window.__srs=[];
 class FakeSR{constructor(){this.lang='';window.__srs.push(this);this.started=false;this.ended=false}
  start(){if(window.__srDeny){setTimeout(()=>{this.onerror&&this.onerror({error:'service-not-allowed'});this.onend&&this.onend()},10);return}this.started=true;
   if(!window.__noAudioStart)setTimeout(()=>{this.onaudiostart&&this.onaudiostart()},window.__audioDelay||300)}
  abort(){this.ended=true}stop(){this.ended=true}}
 window.webkitSpeechRecognition=FakeSR;window.SpeechRecognition=FakeSR;
 window.__speak=(r,t,fin)=>{r.onspeechstart&&r.onspeechstart();const res=[[{transcript:t}]];res[0].isFinal=!!fin;
  r.onresult&&r.onresult({results:res});if(fin){r.ended=true;r.onend&&r.onend()}};
 const synth={speaking:false,pending:false,cancel(){},getVoices(){return []},addEventListener(){},
  speak(u){window.__said.push(u.text);setTimeout(()=>{u.onstart&&u.onstart();u.onend&&u.onend()},20)}};
 Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});
})();"""
NO_SR = "delete window.webkitSpeechRecognition;delete window.SpeechRecognition;window.webkitSpeechRecognition=undefined;window.SpeechRecognition=undefined;"
LAST_SR = "()=>{const a=window.__srs;const r=a[a.length-1];return r&&r.started&&!r.ended?a.length:0}"
ITEMS = "()=>Object.keys(DB.days).reduce((o,d)=>o.concat((DB.days[d].items||[]).map(x=>({n:(FOODS[x.fid]||{}).n||'',g:x.g}))),[])"


def meal_page(browser, init):
    ctx = browser.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=1, locale="ru-RU",
                              timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    ctx.add_init_script(init)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + MEAL + "index.html")
    ok = enter(page, "meal")
    wait_for(page, lambda: page.evaluate("()=>typeof MealBot!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'"), 40, 300)
    page.evaluate("()=>{setChat('meal');go('chat')}")
    page.wait_for_timeout(600)
    return ctx, page, ok


with sync_playwright() as p:
    b = launch(p)
    ctx, page, ok = meal_page(b, FAKE)
    check("вход", ok)
    check("голос подключён", page.evaluate("()=>typeof MealVoice!=='undefined'"))
    # пустое поле — «Отправить» ставит курсор в поле, голос не включается: голос только с большой кнопки (Астамур 21.12.2026)
    page.click("#mlMic")
    page.wait_for_timeout(300)
    check("пустое «Отправить» — курсор в поле, без «Слушаю» и без микрофона", page.evaluate("()=>!MealVoice.on()&&!(window.__said||[]).length&&!(window.__srs||[]).length&&document.activeElement===TA"))
    # клавиатура открыта — нижняя зона с большой кнопкой микрофона спрятана, как на всех экранах (shared/happy-keyboard.js)
    check("пока открыта клавиатура, большой микрофон спрятан", not page.is_visible("#fab"))
    page.evaluate("()=>TA.blur()")
    wait_for(page, lambda: page.is_visible("#fab"), 5, 100)
    check("клавиатуру закрыли — большой микрофон снова на месте", page.is_visible("#fab"))
    page.click("#fab")
    wait_for(page, lambda: page.evaluate(LAST_SR), 5, 50)
    STAGE = "()=>document.getElementById('mlText').placeholder"
    check("микрофон: «Слушаю.» вслух и распознавание включено", page.evaluate("()=>window.__said[0]") == "Слушаю." and page.evaluate(LAST_SR))
    check("пока микрофон не слышит — «Секунду…», не «Слушаю…»", page.evaluate(STAGE) == "Секунду…", page.evaluate(STAGE))
    page.wait_for_timeout(400)
    check("микрофон слышит: полоса «Слушаю…» и кнопка «Стоп»", page.evaluate("()=>document.body.classList.contains('rec')&&document.getElementById('mlText').placeholder==='Слушаю…'&&document.getElementById('mlMic').getAttribute('aria-label')==='Стоп'"))
    page.evaluate("()=>{const a=window.__srs;window.__speak(a[a.length-1],'гречка 150',false)}")
    page.wait_for_timeout(200)
    check("слова видны по ходу речи — в поле ввода", page.evaluate("()=>document.getElementById('mlText').value.includes('гречка 150')"))
    n0 = page.evaluate("()=>window.__srs.length")
    page.evaluate("()=>{const a=window.__srs;window.__speak(a[a.length-1],'гречка 150 г',true)}")
    page.wait_for_timeout(300)
    check("Safari закончил на паузе — фраза ещё не ушла, слушаем хвост", page.evaluate("()=>window.__srs.length")> n0 and not page.evaluate(ITEMS) and page.evaluate(STAGE) == "Слушаю…")
    wait_for(page, lambda: page.evaluate(ITEMS), 10, 150)
    items = page.evaluate(ITEMS)
    out["items"] = items
    check("2 с тишины — фраза записана: гречка 150 г", any("реч" in i["n"].lower() and abs(i["g"] - 150) < 1 for i in items), items)
    wait_for(page, lambda: page.evaluate(LAST_SR) and len(page.evaluate("()=>window.__said")) >= 2, 10, 150)
    said = page.evaluate("()=>window.__said")
    out["said"] = said
    check("ответ прочитан вслух, меры словами", len(said) >= 2 and "150 г" not in said[-1] and said[-1] != "", said)
    check("в переписке фраза одна и не «живая»", page.evaluate("()=>D.msgs.filter(m=>m.who==='me'&&/гречка 150/.test(m.text)).length===1&&!D.msgs.some(m=>m.live)"))
    check("после ответа снова слушает", page.evaluate(LAST_SR) and page.evaluate("()=>document.body.classList.contains('rec')"))
    # пауза посередине: «творог» … 2 с не прошло … «200 г» — одна фраза
    k0 = len(page.evaluate(ITEMS))
    page.evaluate("()=>{const a=window.__srs;window.__speak(a[a.length-1],'творог',true)}")
    wait_for(page, lambda: page.evaluate(LAST_SR), 5, 50)
    page.wait_for_timeout(700)
    page.evaluate("()=>{const a=window.__srs;window.__speak(a[a.length-1],'200 г',true)}")
    wait_for(page, lambda: len(page.evaluate(ITEMS)) > k0, 10, 150)
    items = page.evaluate(ITEMS)
    out["items2"] = items
    check("пауза в середине: «творог … 200 г» — одна запись творога 200 г", any("творог" in i["n"].lower() and abs(i["g"] - 200) < 1 for i in items[k0:]) and len(items) == k0 + 1, items)
    check("в переписке одна фраза «творог 200 г»", page.evaluate("()=>D.msgs.filter(m=>m.who==='me'&&/^творог 200 г$/.test(m.text)).length===1&&!D.msgs.some(m=>m.who==='me'&&m.text==='творог')"))
    wait_for(page, lambda: page.evaluate(LAST_SR) and page.evaluate("()=>document.getElementById('mlText').placeholder==='Слушаю…'"), 10, 150)
    page.evaluate("()=>{const a=window.__srs;window.__speak(a[a.length-1],'хватит',true)}")
    page.wait_for_timeout(2600)
    check("«хватит» выключает разговор", page.evaluate("()=>!document.body.classList.contains('rec')&&!MealVoice.on()"))
    # «Стоп» кнопкой
    page.click("#fab")
    wait_for(page, lambda: page.evaluate(LAST_SR), 5, 100)
    page.click("#mlMic")
    page.wait_for_timeout(200)
    check("«Стоп» кнопкой выключает разговор", page.evaluate("()=>!document.body.classList.contains('rec')&&!MealVoice.on()"))
    # две паузы без слов
    page.click("#fab")
    for _ in range(2):
        wait_for(page, lambda: page.evaluate(LAST_SR), 5, 100)
        page.evaluate("()=>{const r=window.__srs[window.__srs.length-1];r.ended=true;r.onend&&r.onend()}")
        page.wait_for_timeout(100)
    check("две паузы без слов — разговор выключен и сказано почему", page.evaluate("()=>!MealVoice.on()&&D.msgs.some(m=>/две паузы без слов/.test(m.html||''))"))
    # телефон не даёт распознавание
    page.evaluate("()=>{window.__srDeny=true}")
    page.click("#fab")
    page.wait_for_timeout(400)
    check("распознавание недоступно: подсказка про микрофон клавиатуры", page.evaluate("()=>!MealVoice.on()&&D.msgs.some(m=>/микрофон клавиатуры/.test(m.html||''))"))
    k = page.evaluate("()=>window.__srs.length")
    page.click("#fab")
    page.wait_for_timeout(300)
    check("дальше микрофон сразу ставит курсор в поле", page.evaluate("(k)=>window.__srs.length===k&&document.activeElement===TA&&!MealVoice.on()", k))
    ctx.close()

    # браузер без распознавания — микрофон как раньше
    ctx, page, ok = meal_page(b, FAKE + NO_SR)
    page.click("#fab")
    page.wait_for_timeout(300)
    check("без распознавания: микрофон ставит курсор, как раньше", page.evaluate("()=>typeof MealVoice==='undefined'&&document.activeElement===TA&&!document.body.classList.contains('rec')"))
    ctx.close()
    check("ошибок на страницах нет", not errors)
    out["errors"] = errors
    b.close()

sys.exit(finish("meal_voice", out, checks))
