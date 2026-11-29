"""Сценарий шкалы. Запускается через run.sh day_bot либо на файлах закрытой лаборатории."""
import os
from pathlib import Path
from common import BASE, DAY_STORE, OUT, enter, launch, phone, sync_playwright, urlsplit
from day_bot_scenarios import CLEAR, AMBIGUOUS, CORRECTION, BEFORE, DOUBLE, PARTIAL, REFUSALS, SPEECH_CASES

lab = os.getenv("HAPPY_DAY_BOT_LAB")
screens = Path(OUT)
with sync_playwright() as engine:
    browser = launch(engine)
    context = phone(browser, welcome=bool(lab))
    if lab:
        root = Path(lab).resolve()
        def lab_file(route):
            path = (root / urlsplit(route.request.url).path.lstrip("/")).resolve()
            if path.is_relative_to(root) and path.is_file():
                route.fulfill(path=path)
            else:
                route.fulfill(status=404, body="")
        context.route("**/*", lambda route: lab_file(route) if route.request.url.startswith("https://example.invalid/") else route.abort())
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(("https://example.invalid/" if lab else BASE) + DAY_STORE + "index.html")
    if lab:
        page.wait_for_function("localStorage.getItem('day-chat-lab-seeded')==='1'", timeout=30000)
    else:
        assert enter(page, "day")
    page.get_by_role("button", name="Открыть чат дня").click()
    field = page.get_by_role("textbox", name="Сообщение")
    dock = page.locator(".dock")
    def check_dock():
        for target in dock.locator("button").all():
            target.click(trial=True)
            assert target.is_visible()
            assert target.evaluate("""el => {
                const box=el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
            }"""), target.inner_text()
    check_dock()
    composer = page.locator(".dc-compose")
    assert composer.bounding_box()["y"] + composer.bounding_box()["height"] <= dock.locator("#fab").bounding_box()["y"]
    page.locator("#toast.on").wait_for(state="hidden")
    def screenshot(name):
        page.locator("#toast.on").wait_for(state="hidden")
        page.screenshot(path=screens / name)
    screenshot("00-chat-menu.png")
    dock.locator("#fab").click()
    assert field.evaluate("el => el===document.activeElement")
    def send(text):
        field.fill(text)
        field.press("Enter")
    def checkpoint():
        return page.evaluate("JSON.stringify(DB.days[todayISO()]?.cp?.pm || {})")
    original = checkpoint()
    send(AMBIGUOUS)
    page.get_by_text("Ты имел в виду", exact=False).wait_for()
    assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
    screenshot("01-vybor.png")
    page.get_by_role("button", name="Да", exact=True).click()
    page.get_by_text("Обед → Энергия → нет сил").wait_for()
    assert page.evaluate("DB.days[todayISO()].cp.pm.energy") == 1
    screenshot("02-zapis.png")
    page.get_by_role("button", name="Отменить", exact=True).click()
    assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
    screenshot("03-otmena.png")
    for phrase in [CLEAR, CORRECTION]:
        send(phrase)
        expected = 1 if phrase == CLEAR else 2.5
        assert page.evaluate("DB.days[todayISO()].cp.pm.energy") == expected
        page.get_by_role("button", name="Отменить", exact=True).click()
        assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
    page.get_by_role("button", name="Закрыть чат").click()
    page.get_by_role("button", name="Открыть чат дня").click()
    send(CLEAR)
    page.get_by_text("Обед → Энергия → нет сил").wait_for()
    screenshot("05-odna-fraza.png")
    page.get_by_role("button", name="Отменить", exact=True).click()
    undo = page.get_by_role("button", name="Отменить", exact=True)
    def section(date, key):
        return page.evaluate("([d,k]) => DB.days[d]?.cp?.[k] || {}", [date, key])
    def moments(date):
        return page.evaluate("d => DB.days[d]?.care?.checkins || []", date)
    def clear_chat():
        page.get_by_role("button", name="Очистить переписку").click()
    today, yesterday = page.evaluate("""() => {
        const d=new Date(); d.setDate(d.getDate()-1); return [todayISO(),isoOf(d)]
    }""")

    # Ручной порядок, день недели и свои названия разделов.
    page.evaluate("""() => {
        const i=DB.sections.findIndex(s=>s.k==='pm');
        DB.sections.splice(i,0,{k:'walk',t:'Прогулка',scales:['energy'],days:[new Date().getDay()]});
    }""")
    clear_chat()
    baseline_walk = section(today, "walk")
    send(BEFORE)
    assert section(today, "walk")["energy"] == 1 and checkpoint() == original
    page.get_by_text("Прогулка → Энергия → нет сил").wait_for()
    screenshot("08-do-obeda.png")
    undo.click()
    assert section(today, "walk") == baseline_walk

    # Одно высказывание, две отметки за вчера. Повтор и отмена.
    clear_chat()
    previous_lunch = section(yesterday, "pm")
    send(DOUBLE)
    mark = section(yesterday, "pm")
    assert mark["energy"] == 1 and mark["anx"] == 7 and checkpoint() == original
    screenshot("06-vchera-dve-shkaly.png")
    send(DOUBLE)
    assert section(yesterday, "pm") == mark and undo.count() == 1
    undo.click()
    assert section(yesterday, "pm") == previous_lunch

    # Тот же собственный раздел сегодня и вчера расположен по-разному.
    before_breakfast = section(yesterday, "am")
    send("До обеда вчера сил не было")
    assert section(yesterday, "am")["energy"] == 1
    undo.click()
    assert section(yesterday, "am") == before_breakfast

    clear_chat()
    send("Вчера не было сил")
    page.get_by_text("В каком разделе отметить?", exact=False).wait_for()
    assert section(yesterday, "pm") == previous_lunch
    page.get_by_role("button", name="Обед", exact=True).click()
    assert section(yesterday, "pm")["energy"] == 1 and checkpoint() == original
    undo.click()
    send("Вчера или сегодня после обеда не было сил")
    page.get_by_role("button", name="Вчера", exact=True).click()
    assert section(yesterday, "pm")["energy"] == 1 and checkpoint() == original
    undo.click()
    assert section(yesterday, "pm") == previous_lunch

    # Без периода — одна новая штатная отметка «Сейчас». Повтор её не удваивает.
    before_moments = moments(today)
    send("Совсем нет сил")
    assert len(moments(today)) == len(before_moments) + 1
    assert moments(today)[-1]["metricValues"] == {"energy": 1}
    send("Сейчас сил нет")
    assert len(moments(today)) == len(before_moments) + 1 and undo.count() == 1
    undo.click()
    assert moments(today) == before_moments

    # При оговорке записывается только ясная часть. Текстовый ответ или кнопка
    # дополняет ту же отметку. Отказ и отмена оставляют прежние данные.
    clear_chat()
    send(PARTIAL)
    partial = moments(today)
    assert len(partial) == len(before_moments) + 1 and partial[-1]["metricValues"] == {"anx": 7}
    screenshot("07-utochnenie.png")
    send("Да")
    completed = moments(today)
    assert completed[-1]["metricValues"] == {"energy": 1, "anx": 7}
    assert len(partial) == len(completed) and partial[-1]["id"] == completed[-1]["id"]
    undo.last.click()
    assert moments(today) == partial
    undo.click()
    assert moments(today) == before_moments
    send(PARTIAL)
    page.get_by_role("button", name="Нет", exact=True, disabled=False).click()
    assert moments(today)[-1]["metricValues"] == {"anx": 7}
    undo.click()
    assert moments(today) == before_moments

    clear_chat()
    send("После обеда нет сил, а после ужина бодро")
    assert section(today,"pm")["energy"] == 1 and section(today,"dn")["energy"] == 5.5
    undo.last.click()
    undo.first.click()
    assert checkpoint() == original
    for phrase in REFUSALS:
        send(phrase)
        assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
        assert moments(today) == before_moments and section(yesterday, "pm") == previous_lunch
        assert undo.count() == 0
    locked = page.evaluate("d => DB.days[d]?.locked || false", yesterday)
    page.evaluate("d => {day(d).locked=true}", yesterday)
    send("Вчера после обеда не было сил")
    page.get_by_text("Этот день закрыт.", exact=False).wait_for()
    assert section(yesterday, "pm") == previous_lunch
    page.evaluate("([d,locked]) => {day(d).locked=locked}", [yesterday, locked])
    def all_marks():
        return page.evaluate("""() => Object.fromEntries(Object.entries(DB.days).flatMap(([date,d]) => [
            ...Object.entries(d.cp || {}).map(([k,v]) => [date+'/'+k,v]),
            ...(d.care?.checkins || []).map(r => [date+'/'+r.id,r]),
        ]))""")
    for phrase, when, key, values, prompt in SPEECH_CASES:
        clear_chat()
        date = today if when == "today" else yesterday
        before = all_marks()
        send(phrase)
        after = all_marks()
        if prompt:
            page.get_by_text(prompt, exact=False).wait_for()
        if key == "care_current":
            added = set(after) - set(before)
            assert len(added) == 1, phrase
            token = added.pop()
            assert token.startswith(date + "/") and after[token]["metricValues"] == values, phrase
        else:
            token = date + "/" + key
            for metric, value in values.items():
                assert after[token][metric] == value, phrase
            if not values:
                assert after == before, phrase
        assert {k:v for k,v in before.items() if k != token} == {k:v for k,v in after.items() if k != token}, phrase
        if undo.count():
            undo.click()
        assert all_marks() == before, phrase

    page.get_by_role("button", name="Правила бота").click()
    page.get_by_role("heading", name="Правила бота").wait_for()
    screenshot("04-pravila.png")
    check_dock()
    page.get_by_role("button", name="Назад в чат", exact=True).first.click()
    page.get_by_role("button", name="Очистить переписку").click()
    assert page.locator(".dc-thread .dc-mine").count() == 0
    for dest in ["trends", "links", "settings", "day"]:
        if dest != "trends":
            dock.locator('[data-go="day"]').click()
            dock.locator("#fab").click()
        dock.locator('[data-go="%s"]' % dest).click()
        assert page.locator('.screen.on').get_attribute('data-screen') == dest
    assert not errors, errors
    browser.close()
print("Day: дата, свой порядок разделов, «Сейчас», две шкалы, уточнение, повтор и отмена прошли.")
