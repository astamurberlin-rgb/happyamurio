"""Голос Amurio (meal-NN/amurio.js, копия — scripts/lab/haiku-chat.js): запись фразы для Google (16.12.2026, Астамур:
«включается поздно, первое слово теряется», говорит издалека, у плиты).
Микрофон в облаке поддельный: Chrome читает звуковой файл, который сценарий собирает сам — тихий «голос» (как с 1–1,5 м),
кусок 0,9 с сразу после включения микрофона, пауза 1,3 с, кусок 1,0 с, дальше тишина. Распознавание Safari подменено и молчит,
поэтому фраза уходит в Google (функция подменена). Смотрим, что ушло: начало не обрезано, пауза фразу не разорвала,
тишины в конце нет, «Слушаю…» — только когда микрофон слышит. Без разрешения на голос говорит и слушает сам телефон (02.01.2027).
Только придуманный аккаунт. Последнее слово — за пробой на iPhone."""
from common import *
import json as _json, base64, math, random, struct, wave

out, errors, checks, calls = {}, [], [], []
FN = BACKEND + "/functions/v1/meal-bot-model"
RATE = 48000
WAV = OUT + "/voice-far.wav"


def check(title, ok, detail=""):
    checks.append((title + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def make_wav():
    """тихая «речь»: гласные с переливом высоты и слогами по 4 в секунду, уровень ~0,02 (далеко от телефона)"""
    random.seed(7)
    parts = [("noise", 0.15), ("voice", 0.9), ("noise", 1.3), ("voice", 1.0), ("noise", 6.0)]
    data, t = [], 0.0
    for kind, dur in parts:
        for i in range(int(dur * RATE)):
            x = random.gauss(0, 0.0015)
            if kind == "voice":
                f0 = 140 + 25 * math.sin(2 * math.pi * 1.3 * t)
                syl = 0.55 + 0.45 * math.sin(2 * math.pi * 4 * t) ** 2
                x += 0.03 * syl * sum(math.sin(2 * math.pi * f0 * h * t) / h for h in range(1, 6))
            data.append(max(-32767, min(32767, int(x * 32767))))
            t += 1 / RATE
    with wave.open(WAV, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
        w.writeframes(struct.pack("<%dh" % len(data), *data))


def segments(pcm, rate=16000):
    """куски громкого звука по 20 мс: [(начало, конец)] в секундах"""
    win = rate // 50
    lv = []
    for k in range(0, len(pcm) - win, win):
        s = pcm[k:k + win]
        lv.append(math.sqrt(sum(v * v for v in s) / win) / 32768)
    floor = sorted(lv)[len(lv) // 5] if lv else 0
    thr = max(0.004, floor * 3)
    segs, cur = [], None
    for i, v in enumerate(lv):
        if v > thr and cur is None: cur = i
        if v <= thr and cur is not None:
            if i - cur > 5: segs.append((cur * 0.02, i * 0.02))
            cur = None
    if cur is not None: segs.append((cur * 0.02, len(lv) * 0.02))
    # провалы между слогами короче 0,3 с — один кусок
    merged = []
    for a, b in segs:
        if merged and a - merged[-1][1] < 0.3: merged[-1] = (merged[-1][0], b)
        else: merged.append((a, b))
    return merged, len(pcm) / rate


def fn(route, request):
    h = {"access-control-allow-origin": "*", "content-type": "application/json"}
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
    body = _json.loads(request.post_data or "{}")
    calls.append({"mode": body.get("mode"), "audio": body.get("audio")})
    if not body:   # «открыт ли помощник аккаунту»: открыт
        return route.fulfill(status=400, headers=h, body=_json.dumps({"error": "text"}))
    if body.get("mode") == "stt":
        return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True, "text": "гречка 150 г", "sec": 4}))
    if body.get("mode") == "spend":
        return route.fulfill(status=200, headers=h, body=_json.dumps({"today": 0, "month": 0, "phrases_month": 0}))
    return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True}))


FAKE = """(()=>{
 window.__said=[];window.__srs=[];window.__stages=[];
 class FakeSR{constructor(){window.__srs.push(this)}
  start(){setTimeout(()=>{this.onaudiostart&&this.onaudiostart()},400);
   if(window.__srPlan&&window.__srs.length===1)window.__srPlan.forEach(([ms,t,end])=>setTimeout(()=>{if(this.dead)return;
    if(t){const res=[[{transcript:t}]];res[0].isFinal=!!end;this.onresult&&this.onresult({results:res})}
    if(end){this.dead=true;this.onend&&this.onend()}},ms))}
  abort(){this.dead=true}stop(){this.dead=true}}
 window.webkitSpeechRecognition=FakeSR;window.SpeechRecognition=FakeSR;
 const synth={speaking:false,pending:false,cancel(){},getVoices(){return []},addEventListener(){},
  speak(u){window.__said.push(u.text);setTimeout(()=>{u.onstart&&u.onstart();u.onend&&u.onend()},20)}};
 Object.defineProperty(window,'speechSynthesis',{value:synth,configurable:true});
 try{localStorage.setItem('meal-amurio','1')}catch(e){}
 new MutationObserver(()=>{const s=document.querySelector('.mlRec span:not(.mlBars)');const t=document.body&&document.body.classList.contains('rec')&&s&&s.textContent;
  if(t&&window.__stages[window.__stages.length-1]!==t)window.__stages.push(t)}).observe(document,{subtree:true,childList:true,characterData:true});
})();"""
ITEMS = "()=>Object.keys(DB.days).reduce((o,d)=>o.concat((DB.days[d].items||[]).map(x=>({n:(FOODS[x.fid]||{}).n||'',g:x.g}))),[])"

make_wav()
def open_page(b, extra=""):
    ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=1, locale="ru-RU", timezone_id="Europe/Moscow",
                        has_touch=True, is_mobile=True, permissions=["microphone"])
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    ctx.route(FN, fn)
    ctx.add_init_script(FAKE + extra)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + MEAL + "index.html")
    ok = enter(page, "meal")
    wait_for(page, lambda: page.evaluate("()=>typeof MealBot!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'"), 40, 300)
    page.evaluate("()=>{setChat('meal');go('chat')}")
    wait_for(page, lambda: page.evaluate("()=>typeof HaikuChat!=='undefined'"), 15, 200)
    return ctx, page, ok


make_wav()
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
                                                         "--use-file-for-fake-audio-capture=" + WAV + "%noloop", "--autoplay-policy=no-user-gesture-required"])
    # 1 · Safari молчит — фраза целиком в Google
    ctx, page, ok = open_page(b)
    check("вход", ok)
    check("Amurio включён", page.evaluate("()=>typeof HaikuChat!=='undefined'"))
    page.click("#fab")
    wait_for(page, lambda: any(c["mode"] == "stt" for c in calls), 25, 200)
    stt = [c for c in calls if c["mode"] == "stt"]
    check("фраза ушла в Google одним куском", len(stt) == 1, len(stt))
    stages = page.evaluate("()=>window.__stages")
    out["stages"] = stages
    check("сначала «Секунду…», «Слушаю…» — когда микрофон слышит", stages[:2] == ["Секунду…", "Слушаю…"], stages)
    if stt:
        raw = base64.b64decode(stt[0]["audio"])
        pcm = struct.unpack("<%dh" % (len(raw) // 2), raw)
        segs, total = segments(pcm)
        out["segments"], out["seconds"] = segs, round(total, 2)
        check("в записи оба куска речи: пауза 1,3 с фразу не разорвала", len(segs) == 2, segs)
        if len(segs) == 2:
            check("первый кусок целиком (0,9 с), начало не потеряно", segs[0][1] - segs[0][0] >= 0.8, segs)
            check("тишины в конце не больше 0,6 с", total - segs[1][1] <= 0.6, (total, segs))
        peak = max(abs(v) for v in pcm)
        out["peak"] = peak
        check("звук не испорчен: без перегруза", peak < 32000, peak)
    wait_for(page, lambda: page.evaluate(ITEMS), 15, 200)
    items = page.evaluate(ITEMS)
    out["items"] = items
    check("текст Google записан правилами: гречка 150 г", any("реч" in i["n"].lower() and abs(i["g"] - 150) < 1 for i in items), items)
    ctx.close()

    # 2 · Safari расслышал фразу целиком — Google не нужен
    calls.clear()
    ctx, page, ok = open_page(b, "window.__srPlan=[[1500,'творог',false],[3000,'творог 200 г',false],[3700,'творог 200 г',true]];")
    page.click("#fab")
    wait_for(page, lambda: page.evaluate(ITEMS), 20, 200)
    items = page.evaluate(ITEMS)
    out["items_safari"] = items
    check("Safari расслышал: записано «творог 200 г»", any("творог" in i["n"].lower() and abs(i["g"] - 200) < 1 for i in items), items)
    check("Safari расслышал: в Google не ходили", not any(c["mode"] == "stt" for c in calls), [c["mode"] for c in calls])
    ctx.close()

    # 3 · «Стоп» посреди фразы — ничего не уходит, слова по ходу речи не висят
    calls.clear()
    ctx, page, ok = open_page(b, "window.__srPlan=[[1200,'гречка',false]];")
    page.click("#fab")
    wait_for(page, lambda: page.evaluate("()=>D.msgs.some(m=>m.live)"), 10, 100)
    page.click("#mlMic")
    page.wait_for_timeout(3500)
    check("«Стоп» посреди фразы: живого сообщения нет, в Google не ушло, разговор выключен",
          page.evaluate("()=>!D.msgs.some(m=>m.live)&&!document.body.classList.contains('rec')") and not any(c["mode"] == "stt" for c in calls),
          page.evaluate("()=>D.msgs.map(m=>m.text||'').join(' | ')"))
    ctx.close()

    # 4 · Разрешения на голос нет (02.01.2027): до ответа микрофон молчит, потом говорит и слушает сам телефон, в Google не уходит ничего
    calls.clear()
    account.pop("happy_assistant")
    ctx, page, ok = open_page(b, "window.__srPlan=[[1500,'творог 200 г',true]];")
    page.click("#fab")
    page.locator(".hs-choices").wait_for()
    page.wait_for_timeout(600)
    quiet = page.evaluate("()=>!document.body.classList.contains('rec')&&!window.__said.length&&!window.__srs.length")
    check("микрофон спрашивает разрешение; до ответа ушёл только пустой запрос", quiet and [c["mode"] for c in calls] == [None] and page.locator(".hs-choices input").count() == 2, calls)
    page.check(".hs-choices [name=text]")
    page.click("[data-assistant=yes]")
    page.locator(".hs-choices").wait_for(state="detached")
    check("разрешены только фразы", wait_for(page, lambda: account.get("happy_assistant", {}).get("text") is True, 5, 100) and account["happy_assistant"]["voice"] is False, account.get("happy_assistant"))
    page.click("#fab")
    wait_for(page, lambda: page.evaluate(ITEMS), 15, 200)
    page.wait_for_timeout(800)
    items, said = page.evaluate(ITEMS), page.evaluate("()=>window.__said")
    check("без разрешения на голос слушает и отвечает телефон: записано «творог 200 г»", any("творог" in i["n"].lower() and abs(i["g"] - 200) < 1 for i in items) and said[:1] == ["Слушаю."] and len(said) > 1, [items, said])
    check("без разрешения на голос в Google не ушли ни запись, ни ответ", not any(c["mode"] in ("stt", "tts") for c in calls), [c["mode"] for c in calls])
    ctx.close()
    check("ошибок на страницах нет", not errors, errors)
    out["errors"] = errors
    b.close()

sys.exit(finish("meal_voice_amurio", out, checks))
