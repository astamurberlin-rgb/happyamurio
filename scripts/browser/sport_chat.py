"""Чат тренировки Sport: выход из выбора сообщений, как в Day (Астамур, 23.12.2026).

Подержали сообщение, сняли все галочки — из выбора было не выйти, ничего не удаляя и не копируя. Теперь выбор закрывают
снятая последняя галочка, свайп слева направо и «Готово»; переписка при этом цела. Касания настоящие, записи придуманные."""
from common import *
from keyboard_host import *

out, errors, checks = {}, [], []


def check(title, ok):
    checks.append((title, bool(ok)))


with sync_playwright() as p:
    b = launch(p)
    ctx = touch_phone(b)
    page = ctx.new_page()
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + SPORT_STORE + "index.html")
    check("вход придуманным аккаунтом", enter(page, "sport"))
    page.evaluate("()=>SportBotChat.open()")
    page.wait_for_timeout(400)
    for text in ("сколько подходов сегодня", "что такое суперсет", "привет"):
        page.fill(".sc-compose textarea", text)
        page.click(".sc-compose [type=submit]")
        page.wait_for_timeout(600)
    page.evaluate("()=>document.activeElement.blur()")
    page.wait_for_timeout(400)
    cdp = ctx.new_cdp_session(page)

    def touch(kind, x=None, y=None):
        cdp.send("Input.dispatchTouchEvent", {"type": kind, "touchPoints": [] if x is None else [{"x": x, "y": y}]})

    def at(i):
        return page.evaluate("i=>{const r=[...document.querySelectorAll('#sport-chat .sc-thread>.sc-msg:not(.sc-live)')].at(i).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}", i)

    def hold(i=-1):
        x, y = at(i)
        touch("touchStart", x, y)
        page.wait_for_timeout(600)
        touch("touchEnd")
        page.wait_for_timeout(200)

    def choose(i=-1):
        hold(i)
        page.click("#sport-chat .hcsMenu button:not(.hcsReply)")   # подержал — меню «Ответить» и «Выбрать несколько» (01.01.2027)
        page.wait_for_timeout(200)

    def tap(i):
        page.touchscreen.tap(*at(i))
        page.wait_for_timeout(200)

    def drag(x, dx):
        y = at(-1)[1]
        touch("touchStart", x, y)
        for k in range(1, 9):
            touch("touchMove", x + dx * k / 8, y)
            page.wait_for_timeout(16)
        touch("touchEnd")
        page.wait_for_timeout(400)

    picking = lambda: page.evaluate("()=>document.querySelector('#sport-chat .sc-thread').classList.contains('hcsSel')")
    typing = lambda: page.locator(".sc-compose .sc-row").is_visible()
    texts = lambda: page.evaluate("()=>[...document.querySelectorAll('#sport-chat .sc-thread>.sc-msg:not(.sc-live)')].map(e=>e.textContent)")
    end = lambda: page.evaluate("()=>{const t=document.querySelector('#sport-chat .sc-thread');return t.scrollHeight-t.scrollTop-t.clientHeight<4}")
    before = texts()

    drag(300, -90)
    check("свайп влево — время, а не выбор", not picking())
    choose()
    check("подержал сообщение — выбор, строка ввода спрятана", picking() and not typing())
    check("«Готово» и «Очистить переписку» — не под перепиской, чёрточки под ними нет", page.evaluate(
        """()=>{const q=s=>document.querySelector(s),h=q('#sport-chat .hcsHead').getBoundingClientRect(),g=q('#sport-chat>.grip');return h.height>0
          &&q('#sport-chat .sc-thread').getBoundingClientRect().top>=h.bottom-1&&(getComputedStyle(g).visibility==='hidden'||getComputedStyle(g).display==='none')}"""))
    tap(-1)
    check("снял последнюю галочку — чат обычный", not picking() and typing() and end())
    choose()
    tap(-2)
    tap(-1)
    check("осталась галочка — выбор открыт", picking())
    drag(100, 160)
    check("свайп слева направо — чат обычный", not picking() and typing() and end())
    choose()
    drag(300, -150)
    check("свайп влево выбор не закрывает", picking())
    page.click("[data-hcs=done]")
    page.wait_for_timeout(200)
    check("«Готово» — чат обычный", not picking() and typing() and end())
    choose()
    page.click("[data-hcs=all]")
    page.click("[data-hcs=all]")
    page.wait_for_timeout(200)
    check("«Снять выбор» — чат обычный", not picking() and typing())
    check("переписка цела", texts() == before)

    # Вопрос без знака вопроса: есть справка — отвечает она; названа болезнь — к врачу; рассказ о дне по-прежнему отсылаем в Day (24.12.2026)
    def ask(text):
        page.fill(".sc-compose textarea", text)
        page.click(".sc-compose [type=submit]")
        page.wait_for_timeout(600)
        return texts()[-1]

    check("«норма сна для взрослого» — справка", "7 часов" in ask("норма сна для взрослого"))
    check("«при диабете» — к врачу, а не норма для здоровых", "к врачу" in ask("можно ли тренироваться каждый день при диабете"))
    check("«настроение отличное» — это в Day", "Amurio Day" in ask("настроение отличное"))
    # Вопрос записан в базе слово в слово — сначала её ответ; о давлении справка есть, а решает врач; подход из той же фразы не теряется (24.12.2026)
    check("«чем лечить кашель» — справка", "NHS" in ask("чем лечить кашель"))
    check("«при высоком давлении можно приседать?» — справка, решает врач", "решает врач" in ask("при высоком давлении можно приседать?"))
    # Рассказ, записанный в базе, — тоже ей: команды ловили в нём бег и час отдыха; головокружение — «остановись и отдохни» (24.12.2026)
    check("«болит голень после бега» — справка, а не «Бег: уже сделал?»", "перегрузк" in ask("болит голень после бега") and "уже сделал" not in texts()[-1])
    check("«каждый час делать паузу это правильно» — справка, а не час отдыха", "ерерыв" in ask("каждый час делать паузу это правильно") and "Записано" not in texts()[-1])
    check("«кружится голова после еды» — «Остановись и отдохни»", "Остановись" in ask("кружится голова после еды"))
    check("подход записан, при высоком давлении числом — «к врачу» следом", "к врачу" in ask("жим 80 на 8, давление 150, можно ещё подход?") and any("80 кг × 8" in t for t in texts()[-3:]))
    # О лекарстве, которое человек уже пьёт, — справка, а не «к врачу»; чего Sport не пишет, он называет (Астамур, «Показывать справку», 25.12.2026)
    check("«пропустил таблетку, что делать» — справка", "двойную дозу не принимают" in ask("пропустил таблетку, что делать?"))
    told = ask("пропустил укол, что делать?")
    check("укол — своя справка, а не «обычно пьют»", "Для уколов, снотворных" in told and "обычно пьют" not in told)
    check("названия лекарств Sport знает: «забыла выпить метотрексат»", "Для уколов, снотворных" in ask("забыла выпить метотрексат, что делать?"))
    check("двойная доза без запятой: справка и подход", "Одна лишняя таблетка" in ask("случайно принял двойную дозу жим 65 на 9") and any("65 кг × 9" in t for t in texts()[-3:]))
    check("кофе рядом назван: его ведёт Meal", ask("выпил кофе, пропустил таблетку, что делать?") == "Не записал: «выпил кофе» (это в Amurio Meal)." and "двойную дозу" in texts()[-2])
    check("подход рядом записан, справка следом", "двойную дозу" in ask("жим 60 на 10, пропустил таблетку, что делать?") and any("60 кг × 10" in t for t in texts()[-3:]))
    # Сказано без запятых — подход не теряется; привычка — не сделанное (28.12.2026)
    check("«жим 70 на 8 чем запивать таблетки» — подход и справка", "обычно запивают водой" in ask("жим 70 на 8 чем запивать таблетки") and any("70 кг × 8" in t for t in texts()[-3:]))
    check("«бегаю по утрам 5 км, чем запивать таблетки» — только справка", "обычно запивают водой" in ask("бегаю по утрам 5 км, чем запивать таблетки") and "Записано" not in texts()[-2])
    ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("sport_chat", out, checks))
