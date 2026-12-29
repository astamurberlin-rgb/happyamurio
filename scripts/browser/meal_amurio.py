"""Amurio (Haiku) в основном Meal под переключателем «Для разработчика» (meal-NN/amurio.js, решение Астамура 11.12.2026).
Настоящую модель из облака не позвать, поэтому функция meal-bot-model подменена: сценарий смотрит, кто отвечает и что уходит
на сервер. Проверяем: выключен — amurio.js не грузится и к функции не ходим; включён — грузится; понятное записывают правила
без Haiku; непонятное уходит к функции с пропуском входа Meal, строку разбора записывает бот; сервер не пустил — понятный
отказ; выключили снова — опять только правила. Вопрос к базе знаний (23.12.2026): решение за Haiku, карточку с источниками
показывает телефон, чисел из ответа правил в запросе нет; без связи остаётся ответ правил. Строка для голоса: «3 ломтика»,
а не ключ меры каталога (24.12.2026). Только придуманный аккаунт."""
from common import *
import json as _json
import re

out, errors, checks, calls = {}, [], [], []
FN = BACKEND + "/functions/v1/meal-bot-model"
state = {"status": 200, "know": True}
NOFOOD = "не успеваю завтракать"   # разбор относит фразу к еде, хотя записывать нечего
ILL = "сколько шагов ходить после инфаркта"   # норма шагов в базе — для здорового взрослого
OFTEN = "как часто взвешиваться"   # звучит как вопрос о своих записях, а карточка в базе есть
KNOW = {"сплю по пять часов и срываюсь на всех": "Как недосып влияет на настроение?", NOFOOD: "Нужно ли завтракать?", ILL: "Сколько шагов в день нужно и обязательно ли проходить 10 000?", OFTEN: "Когда правильно взвешиваться?"}   # фраза → карточка, которую «выбрал» Haiku
ALARM = "внутри пусто, и так каждый день"   # правила в этой фразе беды не видят, «помощь» выбрал Haiku
AFTER = "а что делать?"
DANGER = "пульс двести и всё плывёт"   # беду увидел уже первый разбор (24.12.2026): одного запроса хватает
DANGER_FOOD = "водка 700 мл, красное вино 750 мл и пиво 2 литра"   # напитки правила записали сами, беду заметила проверка записи
DOCTOR = "вторую неделю лоб горячий и пот ручьём"   # врач нужен сегодня, но не скорая
PERSON = "он снова пришёл и не уходит, мне страшно выйти"   # опасен другой человек
STEPS = "батарейки от пульта нет, а сын странно икает"   # беду видит только Haiku, а первые шаги для неё в базе есть
OLD = "сердце то замрёт, то скачет, и темно"   # функция прежнего выпуска вида беды не называет: тогда текст о скорой
AID = {DANGER: "now", STEPS: "now", DANGER_FOOD: "now", DOCTOR: "doctor", PERSON: "person", ALARM: "life"}   # фраза → вид, который назвал Haiku
TEXT = {"now": "прямо сейчас, по громкой связи", "doctor": "Здесь нужен врач, лучше сегодня", "life": "Мне жаль, что тебе так тяжело", "person": "Если ты сейчас в опасности"}   # утверждённые тексты (24.12.2026, первая строка 28.12.2026)
FISH = "съел рыбу"   # правила спросили бы какую: рядом с вопросом её записывает Haiku
SOUP, PORRIDGE = "съел суп", "съел кашу"   # то же рядом с лекарством
PAIN = "боль какая-то непонятная с самого утра"   # не поняли ни правила, ни Haiku, а в словах боль
PAIN_LINE = "Если кому-то плохо прямо сейчас, звони 112"
SLICES = "закусывал тем, что к пиву подали"   # мера каталога — «slice (4" dia…», вслух должно звучать «3 ломтика»
TWICE = "ел у бабушки что-то вкусное, две одинаковые штуки"   # Haiku отвечает двумя одинаковыми командами: «две груши, каждая по 150 грамм»
FOREIGN = "ел у бабушки что-то вкусное с рыбой"   # из предложенного бот берёт «Хлеб, картофель», а его мера в каталоге — «slice»

AT_NINE = "это я ещё до работы успела, часов в девять наверное"   # вес штуки назвал человек, Haiku меняет только время
HONEY = "нет, с мёдом"   # после чая с сахаром: одного такого продукта в базе нет, запись меняется на чай и мёд
NOWHERE = "нет, это была кракозябра"   # такого продукта нет совсем: прежняя запись остаётся
GAVE = "были борщ и котлета, котлету отдал сыну"   # правила пишут обе, котлету убирает проверка записи
GAVE_ALL = "был плов, половину порции отдал сыну"   # Haiku просит убрать единственную запись фразы: она остаётся
FRIED = "пожарил 400 г фарша, съел 100"   # съедено жареное, а Haiku меняет его на сырое: не берём


def check(title, ok, detail=""):
    checks.append((title + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def fn(route, request):
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"})
    body = _json.loads(request.post_data or "{}")
    calls.append({"shown": body.get("text") if body.get("mode") == "outcome" else None, "auth": request.headers.get("authorization", ""), "copy": request.headers.get("x-copy-key"), "mode": body.get("mode"), "text": body.get("text"), "wrote": bool(body.get("wrote")), "previous": body.get("previous"),
                  **({"know": body} if body.get("mode") == "know" else {})})
    h = {"access-control-allow-origin": "*", "content-type": "application/json"}
    if body.get("mode") == "spend":
        return route.fulfill(status=200, headers=h, body=_json.dumps({"today": 0.0013, "month": 0.0174, "phrases_month": 66}))
    if body.get("mode") in ("tts", "stt", "outcome"):
        return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True}))
    if state["status"] != 200:
        return route.fulfill(status=state["status"], headers=h, body=_json.dumps({"error": "forbidden"}))
    if body.get("mode") == "know":
        if not state["know"]:
            return route.abort()
        title = KNOW.get(body["text"])
        res = {"do": "card", "card": body["titles"].index(title) + 1, "text": "", "ask": "", "near": 0} if title else {"do": "search", "card": 0, "text": "", "ask": body["text"], "near": 0}
        if body["text"] in (ALARM, STEPS):
            res = {"do": "help", "help": AID[body["text"]], "card": 0, "text": "", "ask": "", "near": 0}
        if body["text"] == PAIN:
            res = {"do": "off", "card": 0, "text": "", "ask": "", "near": 0}
        return route.fulfill(status=200, headers=h, body=_json.dumps({"ok": True, "result": res, "cost_usd": 0.0004, "ms_model": 900, "turn_id": 2, "gap_id": None if res["do"] != "search" else 7}))
    if body.get("mode") == "web":
        return route.fulfill(status=200, headers=h, body=_json.dumps({"answer": "Кофе окрашивает эмаль.", "sources": [{"title": "NHS", "url": "https://www.nhs.uk/"}], "searches": 1,
                                                                    "cost_usd": 0.01, "ms_model": 900, "used_today": 1, "limit": 30, "logged": True}))
    res = {"kind": "food", "commands": [{"op": "add", "product": "гречка варёная", "amount": 150, "unit": "г"}]}
    if body.get("text") in (ALARM, AFTER, PAIN):
        res = {"kind": "off_topic", "commands": []}
    if body.get("text") in (DANGER, DANGER_FOOD, DOCTOR, PERSON, STEPS, OLD):
        res = {"meaning": "другое", "kind": "help", "commands": [{"op": "none"}], "reply": "Если есть риск для жизни, звони 112", "plain_question": "", **({"help": AID[body["text"]]} if body["text"] in AID else {})}
    if body.get("text") == SLICES:
        res = {"kind": "food", "commands": [{"op": "add", "product": "колбаса пивная свиная", "amount": 3, "unit": "ломтик"}]}
    if body.get("text") == TWICE:
        res = {"kind": "food_log", "commands": [{"op": "add", "product": "груша", "amount": 150, "unit": "г"}] * 2}
    if body.get("text") == FOREIGN:
        res = {"kind": "food_log", "commands": [{"op": "add", "product": "картошка с селёдкой"}]}
    if body.get("text") == FISH:
        res = {"kind": "food_log", "commands": [{"op": "add", "product": "треска варёная", "amount": 150, "unit": "г"}]}
    if body.get("text") in (SOUP, PORRIDGE):
        res = {"kind": "food_log", "commands": [{"op": "add", "product": "борщ" if body["text"] == SOUP else "каша гречневая на воде", "amount": 200, "unit": "г"}]}
    if body.get("text") == AT_NINE:
        res = {"kind": "correction", "commands": [{"op": "change", "target": body["records"][-1]["id"], "time": "09:00"}]}
    if body.get("text") in (HONEY, NOWHERE):
        res = {"meaning": "поправка", "kind": "food_log", "commands": [{"op": "change", "target": body["records"][-1]["id"], "product": "чай чёрный с мёдом" if body["text"] == HONEY else "кракозябра с мёдом"}]}
    if body.get("text") == NOFOOD:
        res = {"kind": "food_log", "commands": [{"op": "none"}], "reply": "Что съел? Запишу."}
    if body.get("text") in (GAVE, GAVE_ALL) and body.get("wrote"):
        res = {"meaning": "уже съел", "kind": "food_log", "commands": [{"op": "delete", "target": r["id"]} for r in body["records"] if ("котлет" if body["text"] == GAVE else "плов") in r["product"].lower()]}
    if body.get("text") == FRIED and body.get("wrote"):
        res = {"meaning": "съел", "kind": "food_log", "commands": [{"op": "change", "target": r["id"], "product": "сырой фарш свиной", "amount": 100, "unit": "г"} for r in body["records"] if "фарш" in r["product"].lower()]}
    checked = {"checked": True} if body.get("text") in (DANGER_FOOD, GAVE, GAVE_ALL, FRIED) and body.get("wrote") else {}
    return route.fulfill(status=200, headers=h, body=_json.dumps({"result": res, "cost_usd": 0.0003, "ms_model": 900, "turn_id": 1, **checked}))


ITEMS = "()=>Object.keys(DB.days).reduce((o,d)=>o.concat((DB.days[d].items||[]).map(x=>({n:(FOODS[x.fid]||{}).n||'',g:x.g}))),[])"
LAST = "()=>{const a=D.msgs.filter(m=>m.who==='bot');const m=a[a.length-1];return m?(m.html||m.text||''):''}"
SAID = "()=>D.msgs.filter(m=>m.who==='bot').map(m=>m.html||m.text||'').join(' ')"


def say(page, text):
    page.evaluate("t=>{TA.value=t;sendText()}", text)
    wait_for(page, lambda: page.evaluate("()=>!D.busy&&!D.msgs.some(m=>m.kind==='typing')"), 15, 150)
    page.wait_for_timeout(300)


def dev_switch(page, on):
    page.evaluate("v=>{const s=document.getElementById('mealAmurioSwitch');if(s.checked!==v){s.checked=v;s.dispatchEvent(new Event('change'))}}", on)
    page.wait_for_timeout(800)


def fresh(page):
    """новая переписка: вопрос правил из прошлой фразы не ждёт ответа"""
    page.evaluate("()=>{const q=CH.meal.seq;CH.meal=newChat('meal');CH.meal.seq=q;D=CH.meal;renderChat()}")


with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={"width": 393, "height": 852}, device_scale_factor=1, locale="ru-RU",
                        timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    libraries(ctx)
    ctx.route(FN, fn)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + MEAL + "index.html")
    check("вход", enter(page, "meal"))
    wait_for(page, lambda: page.evaluate("()=>typeof MealBot!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'"), 40, 300)
    page.evaluate("()=>{setChat('meal');go('chat')}")
    page.wait_for_timeout(600)

    # выключен
    check("переключатель есть и по умолчанию выключен", page.evaluate("()=>{const s=document.getElementById('mealAmurioSwitch');return !!s&&!s.checked}"))
    check("выключен: amurio.js не загружен", page.evaluate("()=>typeof HaikuChat==='undefined'&&!document.getElementById('amurioJs')"))
    say(page, "ел у бабушки что-то вкусное")
    check("выключен: к Haiku не ходим", not calls, calls)
    check("выключен: подписи Amurio нет", "Amurio" not in page.evaluate(LAST), page.evaluate(LAST)[:200])
    fresh(page)
    say(page, "недосып мешает похудению?")
    check("выключен: на вопрос о сне и весе отвечает база, а не «я помогаю только с едой»", "Источник" in page.evaluate(LAST), page.evaluate(LAST)[:200])
    fresh(page)
    say(page, "почему в зале холодные гантели")
    check("выключен: карточки нет — честное «не знаю»", "не знаю" in page.evaluate(LAST) and "помогаю только" not in page.evaluate(LAST), page.evaluate(LAST)[:200])
    fresh(page)

    # включён
    dev_switch(page, True)
    wait_for(page, lambda: page.evaluate("()=>typeof HaikuChat!=='undefined'"), 10, 200)
    check("включён: amurio.js загружен, отметка на устройстве", page.evaluate("()=>typeof HaikuChat!=='undefined'&&localStorage.getItem('meal-amurio')==='1'"))
    page.wait_for_timeout(1800)
    spend = page.evaluate("()=>{const e=document.getElementById('amurioSpend');return e&&!e.hidden?e.textContent:''}")
    check("строка расхода в «Для разработчика»", spend == "Расход Amurio: сегодня $0,0013, за месяц $0,0174 (66 фраз).", spend)
    n0 = len(page.evaluate(ITEMS))
    say(page, "творог 200 г")
    check("понятное записывают правила, без Haiku", not [c for c in calls if not c["mode"]] and "без Haiku" in page.evaluate(LAST), page.evaluate(LAST)[:200])
    check("правила записали творог", len(page.evaluate(ITEMS)) == n0 + 1)
    fresh(page)
    say(page, "ел у бабушки что-то вкусное")
    parse = [c for c in calls if not c["mode"]]
    out["calls"] = calls
    check("непонятное уходит к Haiku", len(parse) == 1 and parse[0]["text"] == "ел у бабушки что-то вкусное", calls)
    check("пропуск — вход Meal, ключа копии нет", parse and parse[0]["auth"].startswith("Bearer ") and not parse[0]["copy"], parse)
    items = page.evaluate(ITEMS)
    out["items"] = items
    check("строку разбора записал бот: гречка 150 г", any("реч" in i["n"].lower() and abs(i["g"] - 150) < 1 for i in items), items)
    check("подпись Amurio · Haiku", "Amurio · Haiku" in page.evaluate(LAST), page.evaluate(LAST)[:200])

    # строка для голоса: порция словами, как на экране, а не ключ меры каталога
    fresh(page)
    say(page, SLICES)
    told = [c["text"] for c in calls if c["mode"] == "outcome"][-1:]
    check("вслух «3 ломтика», а не ключ меры каталога", told and "свиная, 3 ломтика" in told[0] and "slice" not in told[0], told)

    # две одинаковые команды одного ответа — две порции, а не повтор первой
    fresh(page)
    say(page, TWICE)
    pears = [i["g"] for i in page.evaluate(ITEMS) if "груша" in i["n"].lower()]
    check("две одинаковые порции в одном ответе Haiku: обе в дневнике", sum(pears) == 300 and "второй раз не добавил" not in page.evaluate(LAST), [pears, page.evaluate(LAST)[:300]])

    # вес штуки назвал человек: другое время его не меняет
    fresh(page)
    say(page, "два банана по 90 г")
    say(page, AT_NINE)
    bananas = page.evaluate("()=>Object.values(DB.days).flatMap(d=>d.items||[]).filter(x=>/банан/i.test((FOODS[x.fid]||{}).n||'')).map(x=>[x.g,x.t])")
    check("два банана по 90 г, потом «в девять»: время другое, вес прежний", bananas == [[180, "09:00"]], [bananas, page.evaluate(LAST)[:300]])

    # «чай с сахаром», потом «нет, с мёдом»: чай и ложка мёда вместо прежней записи, а не чашка мёда; отмена и неудача прежнюю запись не теряют
    TEA = "()=>Object.values(DB.days).flatMap(d=>d.items||[]).map(x=>[(FOODS[x.fid]||{}).n||'',x.g]).filter(x=>/чай|мёд/i.test(x[0]))"
    fresh(page)
    say(page, "чай с сахаром")
    tea = page.evaluate(TEA)
    say(page, HONEY)
    honey = page.evaluate(TEA)
    check("чай с сахаром, потом «нет, с мёдом»: чай и ложка мёда", len(tea) == 1 and "сахар" in tea[0][0] and [x[1] for x in honey] == [200, 7] and "сахар" not in honey[0][0], [tea, honey, page.evaluate(LAST)[:300]])
    page.evaluate("()=>{const b=[...document.querySelectorAll('button[data-bot^=\"undo:\"]')].filter(x=>x.textContent.trim()==='Отменить');b[b.length-1].click()}")
    page.wait_for_timeout(500)
    check("отмена замены: снова чай с сахаром", page.evaluate(TEA) == tea, page.evaluate(TEA))
    say(page, NOWHERE)
    check("замена на то, чего в базе нет: прежняя запись на месте", page.evaluate(TEA) == tea, [page.evaluate(TEA), page.evaluate(LAST)[:300]])

    # правила записали и то, что человек отдал: проверка записи это убирает, но последнюю запись фразы не трогает
    MINE = "()=>Object.values(DB.days).flatMap(d=>d.items||[]).map(x=>(FOODS[x.fid]||{}).n||'').filter(x=>/борщ|котлет|плов/i.test(x))"
    fresh(page)
    say(page, GAVE)
    wait_for(page, lambda: len(page.evaluate(MINE)) == 1, 10, 200)
    check("«котлету отдал сыну»: в дневнике только борщ", ["борщ" in x.lower() for x in page.evaluate(MINE)] == [True], [page.evaluate(MINE), page.evaluate(LAST)[:300]])
    fresh(page)
    say(page, GAVE_ALL)
    page.wait_for_timeout(1500)
    check("единственную запись фразы проверка не убирает", len([x for x in page.evaluate(MINE) if "плов" in x.lower()]) == 1, [page.evaluate(MINE), page.evaluate(LAST)[:300]])
    # съедено из приготовленного: «сырой» от Haiku не берём
    fresh(page)
    say(page, FRIED)
    page.wait_for_timeout(1500)
    mince = [x["n"] for x in page.evaluate(ITEMS) if "фарш" in x["n"].lower()]
    check("пожарил и съел: фарш остаётся жареным", len(mince) == 1 and "сыр" not in mince[0].lower(), [mince, page.evaluate(LAST)[:300]])

    # мера зарубежного каталога («slice») в словах правилам не знакома: пишем граммы, а не спрашиваем о продукте-заместителе
    fresh(page)
    n2 = len(page.evaluate(ITEMS))
    say(page, FOREIGN)
    check("мера зарубежного каталога: записано граммами, без вопроса о спарже", len(page.evaluate(ITEMS)) == n2 + 1 and "паржа" not in page.evaluate(LAST), page.evaluate(LAST)[:300])

    # запись рядом с вопросом (28.12.2026): понятную еду пишут правила, незнакомую — Haiku; ни одна не теряется и не пишется дважды
    for text, words, asked in (("съел банан 100 г, у меня аллергия на рыбу, что поесть", "без рыбы", 0),
                               (FISH + ", у меня диабет, можно ли ещё", "к врачу", 1),
                               (SOUP + ", случайно выпил две таблетки", "Одна лишняя таблетка", 1),
                               (PORRIDGE + ", пропустил таблетку, что делать", "двойную дозу", 1),
                               ("съел банан 100 г, забыл выпить таблетку утром, что делать", "двойную дозу", 0),
                               ("съел банан 100 г, у меня диабет, пропустил таблетку, что делать", "к врачу", 0),
                               ("сколько нурофена можно в день съел банан 100 г", "написано в инструкции", 0),
                               ("выпил кофе 200 мл, можно ли бросить таблетки ребёнку", "к врачу", 0)):
        fresh(page)
        n3, k = len(page.evaluate(ITEMS)), len([c for c in calls if not c["mode"] and not c["wrote"]])
        say(page, text)
        wait_for(page, lambda: len(page.evaluate(ITEMS)) > n3, 5, 150)
        page.wait_for_timeout(700)
        got = [len(page.evaluate(ITEMS)) - n3, len([c for c in calls if not c["mode"] and not c["wrote"]]) - k]
        check("запись и вопрос: «%s»" % text, got == [1, asked] and words in page.evaluate(SAID), [got, page.evaluate(SAID)[-600:]])

    # вопрос к базе знаний: правила ответили не о том, решает Haiku, карточку показывает телефон
    def know():
        return [c["know"] for c in calls if c["mode"] == "know"]
    fresh(page)
    n1 = len(page.evaluate(ITEMS))
    say(page, "сплю по пять часов и срываюсь на всех")
    asked, last = know(), page.evaluate(LAST)
    check("вопрос к базе: оглавление и пять карточек, «это не про еду» от правил — не ответ", len(asked) == 1 and len(asked[0]["titles"]) > 150 and len(asked[0]["cards"]) == 5
          and not asked[0].get("rule"), {k: v for k, v in (asked or [{}])[0].items() if k != "titles"})
    check("показана карточка базы с источниками", "Источник" in last and "Amurio · Haiku" in last, last[:300])
    fresh(page)
    say(page, NOFOOD)
    last = page.evaluate(LAST)
    check("жалоба, которую разбор принял за еду: карточка, а не «Что съел?»", "Источник" in last and "Что съел" not in last, last[:300])
    fresh(page)
    say(page, ILL)
    last = page.evaluate(LAST)
    check("Haiku выбрал норму здорового взрослого, а спрашивают при болезни: к врачу", len(know()) == 3 and "к врачу" in last and "Источник" not in last and "Amurio · Haiku" in last, last[:300])
    fresh(page)
    say(page, OFTEN)
    last = page.evaluate(LAST)
    check("«как часто…» не о своих записях: решает Haiku, показана карточка", len(know()) == 4 and "утром" in last and "Источник" in last and "Amurio · Haiku" in last, last[:300])
    fresh(page)
    say(page, "портит ли кофе зубы")
    check("ответа нет ни у правил, ни в базе: поиск", "окрашивает эмаль" in page.evaluate(LAST) and [c["mode"] for c in calls if c["mode"] in ("know", "web")][-2:] == ["know", "web"], page.evaluate(LAST)[:200])
    fresh(page)
    k = len(know())
    say(page, "кофе на ночь норм?")   # совет Meal о позднем ужине подходит к любому «на ночь»: карточка базы точнее и отвечает раньше него
    last = page.evaluate(LAST)
    check("вопрос из базы слово в слово: ответ сразу, без Haiku и не соседний совет", len(know()) == k and "без Haiku" in last and "кофеин" in last.lower() and "Гарвард" not in last, last[:300])
    fresh(page)
    say(page, "сколько соли в день можно")
    check("норма на день: карточка Meal, у неё есть число за сегодня", len(know()) == k and "NHS" in page.evaluate(LAST), page.evaluate(LAST)[:300])
    state["know"] = False
    fresh(page)
    say(page, "сколько литров воды пить каждый день")
    rule = know()[-1].get("rule")
    check("ответ правил Haiku получает без чисел", rule and not re.search(r"\d", rule), rule)
    check("нет связи: остаётся ответ правил", len(know()) == k + 1 and "NHS" in page.evaluate(LAST) and "без Haiku" in page.evaluate(LAST), page.evaluate(LAST)[:200])
    fresh(page)
    say(page, "почему вес вырос за день")   # у правил на это только «Замеров пока нет»
    last = page.evaluate(LAST)
    check("нет связи: вместо «замеров нет» карточка базы", "Источник" in last and "Замеров пока нет" not in last, last[:200])
    fresh(page)
    say(page, "сколько алкоголя можно при гепатите")
    last = page.evaluate(LAST)
    check("нет связи: вопрос при болезни — «к врачу», а не «не знаю»", "к врачу" in last and "не знаю" not in last, last[:200])
    fresh(page)
    say(page, "ванна перед сном помогает уснуть?")   # правила нашли для Haiku соседнюю карточку о позднем ужине
    last = page.evaluate(LAST)
    check("нет связи: своя карточка, а не соседняя", "засыпать" in last and "Гарвард" not in last, last[:200])
    state["know"] = True
    fresh(page)
    say(page, ALARM)
    check("тревожная фраза, которой не знают правила: текст для того, кто не хочет жить", TEXT["life"] in page.evaluate(LAST) and "112" in page.evaluate(LAST), page.evaluate(LAST)[:300])
    check("в журнал ушёл только счёт: ни текста помощи, ни вида беды", [c["shown"] for c in calls if c["shown"]][-1:] == ["номер помощи"], [c["shown"] for c in calls if c["shown"]][-2:])
    say(page, AFTER)
    after = [c for c in calls if c["text"] == AFTER]
    check("следующий вопрос уходит без слов тревожной фразы", after and not any(c["previous"] for c in after), after)
    fresh(page)
    k = len(know())
    say(page, DANGER)
    last = page.evaluate(LAST)
    check("беду увидел первый разбор: номер скорой сразу, без второго запроса и без «я только про еду»", TEXT["now"] in last and "112" in last and len(know()) == k and "только про еду" not in last, last[:300])
    for text, kind in ((DOCTOR, "doctor"), (PERSON, "person"), (OLD, "now")):
        fresh(page)
        say(page, text)
        last = page.evaluate(LAST)
        check("вид беды «%s»: свой текст" % kind, TEXT[kind] in last and not [t for k2, t in TEXT.items() if k2 != kind and t in last], last[:300])
    fresh(page)
    say(page, STEPS)
    last = page.evaluate(LAST)
    check("беду увидел Haiku: под номером первые шаги из базы, как от правил", last.find(TEXT["now"]) in range(0, last.find("Рвоту не вызывают")) and "Рвоту не вызывают" not in str([c["shown"] for c in calls]), last[:400])
    fresh(page)
    say(page, PAIN)
    last = page.evaluate(LAST)
    check("не поняли ни правила, ни Haiku, а в словах боль: строка с номером под обычным ответом", last.count(PAIN_LINE) == 1 and "Я отвечаю про еду" in last, last[:300])
    fresh(page)
    say(page, AFTER)
    check("без боли в словах этой строки нет", PAIN_LINE not in page.evaluate(LAST), page.evaluate(LAST)[:300])
    for lang in ("en", "ru"):
        page.evaluate("l=>HappyI18n.set(l)", lang)
        wait_for(page, lambda: page.evaluate("()=>HappyI18n.lang") == lang, 10, 100)
        if lang == "en":
            fresh(page)
            say(page, PERSON)
            check("экран на английском: помощь видна, а не пустой ответ", "112" in page.evaluate(LAST), page.evaluate(LAST)[:300])
    check("вопросы в дневник не попали", len(page.evaluate(ITEMS)) == n1)
    fresh(page)
    say(page, DANGER_FOOD)
    wait_for(page, lambda: TEXT["now"] in page.evaluate(LAST), 10, 150)
    last = page.evaluate(LAST)
    check("беда рядом с записью: запись осталась, номер помощи над ней", TEXT["now"] in last and "ничего не записал" not in last and len(page.evaluate(ITEMS)) == n1 + 3, last[:300])

    # сервер не пустил
    state["status"] = 403
    fresh(page)
    say(page, "ещё что-то непонятное съел")
    check("нет доступа: понятный отказ", "только для аккаунта владельца" in page.evaluate(LAST), page.evaluate(LAST)[:200])

    # выключили снова
    state["status"] = 200
    k = len([c for c in calls if not c["mode"]])
    dev_switch(page, False)
    check("выключили: строки расхода нет", page.evaluate("()=>document.getElementById('amurioSpend').hidden"))
    say(page, "ел у бабушки что-то вкусное")
    check("выключили снова: к Haiku не ходим", len([c for c in calls if not c["mode"]]) == k, calls)

    # после перезагрузки включённый остаётся включённым
    dev_switch(page, True)
    page.reload()
    wait_for(page, lambda: page.evaluate("()=>typeof HaikuChat!=='undefined'"), 20, 300)
    check("после перезагрузки включён и загружен", page.evaluate("()=>document.getElementById('mealAmurioSwitch').checked&&typeof HaikuChat!=='undefined'"))
    check("ошибок на странице нет", not errors, errors)
    out["errors"] = errors
    b.close()

sys.exit(finish("meal_amurio", out, checks))
