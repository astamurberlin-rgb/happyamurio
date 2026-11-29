"""Сценарий шкалы. Запускается через run.sh day_bot либо на файлах закрытой лаборатории."""
import os
from pathlib import Path
from common import BASE, DAY_STORE, OUT, enter, launch, phone, sync_playwright, urlsplit
from day_bot_scenarios import CLEAR, AMBIGUOUS, CORRECTION, REFUSALS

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
            assert target.is_visible()
            assert target.evaluate("""el => {
                const box=el.getBoundingClientRect();
                return el.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
            }"""), target.inner_text()
    check_dock()
    composer = page.locator(".dc-compose")
    assert composer.bounding_box()["y"] + composer.bounding_box()["height"] <= dock.locator("#fab").bounding_box()["y"]
    page.locator("#toast.on").wait_for(state="hidden")
    page.screenshot(path=screens / "00-chat-menu.png")
    dock.locator("#fab").click()
    assert field.evaluate("el => el===document.activeElement")
    def send(text):
        field.fill(text)
        field.press("Enter")
    def checkpoint():
        return page.evaluate("JSON.stringify(DB.days[todayISO()]?.cp?.pm || {})")
    original = checkpoint()
    send(AMBIGUOUS)
    page.get_by_text("В каком разделе отметить?").wait_for()
    assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
    page.screenshot(path=screens / "01-vybor.png")
    page.get_by_role("button", name="Обед", exact=True).click()
    page.get_by_text("Обед → Энергия → нет сил").wait_for()
    assert page.evaluate("DB.days[todayISO()].cp.pm.energy") == 1
    page.screenshot(path=screens / "02-zapis.png")
    page.get_by_role("button", name="Отменить", exact=True).click()
    assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
    page.screenshot(path=screens / "03-otmena.png")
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
    page.screenshot(path=screens / "05-odna-fraza.png")
    page.get_by_role("button", name="Отменить", exact=True).click()
    for phrase in REFUSALS:
        send(phrase)
        assert checkpoint() == original, (original, checkpoint(), page.locator(".dc-thread").inner_text())
    page.get_by_role("button", name="Правила бота").click()
    page.get_by_role("heading", name="Правила бота").wait_for()
    page.screenshot(path=screens / "04-pravila.png")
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
print("Day: запись, выбор раздела, поправка, отмена и пропуск чужих слов прошли.")
