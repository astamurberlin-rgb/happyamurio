"""Геометрия главных экранов при смене доступной высоты и безопасной зоны в Chromium."""
import sys

from common import BASE, finish, launch, phone, sync_playwright

FULL_HEIGHT, TOP_INSET, BOTTOM_INSET, DOCK_INSET_MAX = 852, 59, 34, 23
results, checks = {}, []
with sync_playwright() as playwright:
    browser = launch(playwright)
    context = phone(browser)
    for app in ("day", "meal", "sport"):
        page = context.new_page()
        cdp = context.new_cdp_session(page)
        page.goto(BASE + app + "/")
        title = page.locator(".screen.on .top h1, .page .top h1").first
        title.wait_for()
        dock = page.locator(".dock")
        measurements = {}
        for name, height, top, bottom in [("tab", 694, 0, 0), ("full", FULL_HEIGHT, TOP_INSET, BOTTOM_INSET)]:
            page.set_viewport_size({"width": 393, "height": height})
            cdp.send("Emulation.setSafeAreaInsetsOverride", {"insets": {"top": top, "bottom": bottom}})
            measurements[name] = {
                "titleTop": title.evaluate("el => el.getBoundingClientRect().top"),
                "dockGap": dock.evaluate("el => visualViewport.offsetTop + visualViewport.height - el.getBoundingClientRect().bottom"),
            }
            # Меню на iPhone с полоской «домой» опущено: безопасной зоны берётся не больше 23 (Day 61.24 · Meal 34.27 ·
            # Sport 45.19, 26.11.2026) — снизу 31, без полоски 8.
            checks.append((f"{app} ({name}): под меню 8 пикселей плюс безопасная зона, но зоны не больше 23",
                           abs(measurements[name]["dockGap"] - (8 + min(DOCK_INSET_MAX, bottom))) < 1))
        shift = measurements["full"]["titleTop"] - measurements["tab"]["titleTop"]
        checks.append((f"{app}: верхний край заголовка смещается на одну безопасную зону", abs(shift - TOP_INSET) < 1))
        if app in ("day", "meal"):
            # Укоротим содержащий блок, оставив видимое окно прежним.
            # Это модель расхождения размеров, а не воспроизведение системных панелей iOS.
            page.add_style_tag(content="html { height:calc(100vh - env(safe-area-inset-top)) !important; contain:layout }")
            app_bottom = page.locator(".app").evaluate("el => el.getBoundingClientRect().bottom")
            gap = dock.evaluate("el => visualViewport.height - el.getBoundingClientRect().bottom")
            measurements["shortRoot"] = {"appBottom": app_bottom, "dockGap": gap}
            checks.append((f"{app}: экран и меню доходят до своих мест в видимом окне",
                           abs(app_bottom - FULL_HEIGHT) < 1 and abs(gap - (8 + min(DOCK_INSET_MAX, BOTTOM_INSET))) < 1))
        if app == "meal":
            paint = page.evaluate("""() => ({
                root: getComputedStyle(document.documentElement).backgroundColor,
                body: getComputedStyle(document.body).backgroundColor,
                gradient: getComputedStyle(document.querySelector('body > .bg')).backgroundImage
            })""")
            measurements["canvas"] = paint
            checks.append(("meal: у градиента и страницы есть непрозрачная подложка",
                           paint["root"].startswith("rgb(") and paint["body"] == paint["root"]
                           and "gradient(" in paint["gradient"]))
            page.wait_for_function("window.HappyAppearance?.ready")
            page.evaluate("HappyAppearance.choose('happy-ref-mint-v1')")
            page.reload()  # Открыть отчёт с сохранённой темой и обычной высотой страницы.
            page.wait_for_function("window.HappyAppearance?.ready")
            page.locator('.tab[data-go="journal"]').click()
            page.get_by_role("button", name="Выгрузить отчёт", exact=True).click()
            report = page.get_by_role("dialog", name="Отчёт о питании")
            report.wait_for()
            theme = page.locator("body > .bg").evaluate("el => getComputedStyle(el).backgroundImage")
            surface = report.evaluate("""el => {
                const css = getComputedStyle(el);
                return {gradient: css.backgroundImage, opacity: css.opacity};
            }""")
            measurements["report"] = {"theme": theme, **surface}
            checks.append(("meal: экран отчёта показывает фон выбранной темы «Мята»",
                           "gradient(" in theme and theme != paint["gradient"]
                           and surface["gradient"] == theme and surface["opacity"] == "1"))
        results[app] = measurements
        page.close()
    browser.close()
sys.exit(finish("viewport", results, checks))
