"""Проверка голосового чата лаборатории с подменой модели, звука и микрофона."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
from common import BASE, launch

with sync_playwright() as playwright:
    browser = launch(playwright)
    context = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="block")
    origin = urlsplit(BASE).netloc
    context.route("**/*", lambda route: route.continue_()
                  if urlsplit(route.request.url).netloc == origin else route.abort())
    context.add_init_script(path=Path(__file__).with_suffix(".js"))
    page = context.new_page()
    page.goto(BASE + "try/meal-haiku/meal-34/")
    page.wait_for_function("window.HaikuChat && window.MealData && MealData.signedIn()")
    page.evaluate("openChat('text', 'meal')")
    print(page.evaluate("checkMealVoice()"))
    browser.close()
