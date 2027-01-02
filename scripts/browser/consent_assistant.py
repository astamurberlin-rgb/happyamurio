"""Помощник Amurio спрашивает до первой фразы (shared/happy-privacy.js, happy-second.js, meal-NN/amurio.js; Астамур, 02.01.2027).

До «да» человека на сервер уходит только пустой запрос «открыт ли помощник аккаунту». «Не сейчас» — отвечает бот, фразы остаются на
телефоне, второй раз не спрашиваем. Включить и выключить можно в профиле, «Разрешения». Закрытый аккаунт и тот, кому плохо, вопроса не
видят. В Meal о голосе спрашиваем отдельной галочкой (как он себя ведёт без разрешения — сценарий meal_voice_amurio). Фразы придуманы."""
from common import *
from account_fixture import ALICE, BOB, Fixture, page_for, profile, signed_in

fixture = Fixture()
checks, errors = [], []
PAIN = "боль какая-то непонятная с самого утра"
CHAT = {
    "day": dict(field="#day-chat textarea", send="#day-chat [type=submit]", thread="#day-chat .dc-thread", plain="Записать это в дневник?", fuzzy="ну короче там эта штука с балконом опять и всё такое"),
    "meal": dict(thread="#mlChat", plain="Не нашёл «что»", fuzzy="ел у бабушки что-то вкусное"),
    "sport": dict(field=".sc-compose textarea", send=".sc-compose [type=submit]", thread="#sport-chat .sc-thread", plain="Я записываю подходы в тренировку.", fuzzy="ну короче там эта штука с балконом опять и всё такое"),
}


def check(name, ok, detail=""):
    checks.append((name + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def chat(page, app):
    if app == "day":
        page.wait_for_function("()=>window.DayScaleChat&&document.readyState==='complete'")
        page.evaluate("()=>{DayScaleChat.from({date:todayISO(),key:'am'});go('day-chat')}")
    elif app == "sport":
        page.evaluate("()=>SportBotChat.open()")
    else:
        page.wait_for_function("()=>typeof MealBot!=='undefined'&&typeof BLS_ST!=='undefined'&&BLS_ST==='ok'&&!MealReplacement.loading()&&HappyCookingLibrary.state!=='loading'")
        page.evaluate("()=>{const q=CH.meal.seq;CH.meal=newChat('meal');CH.meal.seq=q;setChat('meal');go('chat')}")
    page.wait_for_timeout(400)


def say(page, app, text, wait=900):
    fixture.asked.clear()
    if app == "meal":
        page.evaluate("t=>{TA.value=t;sendText()}", text)
    else:
        page.fill(CHAT[app]["field"], text)
        page.click(CHAT[app]["send"])
    page.wait_for_timeout(wait)
    if app == "meal":
        wait_for(page, lambda: page.evaluate("()=>!D.busy&&!D.msgs.some(m=>m.kind==='typing')") or page.locator(".hs-choices").count(), 10, 150)
        page.wait_for_timeout(1200)   # ответ появляется постепенно


def words(page, app):
    return page.evaluate("s=>{const t=document.querySelector(s);return t?t.innerText:''}", CHAT[app]["thread"])


def sent():
    """Что ушло, кроме пустого вопроса «открыт ли»."""
    return [x for x in fixture.asked if x and x.get("mode") not in ("spend", "outcome", "tts")]


def answer(uid):
    return fixture.meta[uid].get("happy_assistant") or {}


def run(b, app, uid):
    ctx = fixture.browser(b, app + uid[-1], uid)
    if app == "meal":
        ctx.unroute_all()
        ctx.route("**/*", lambda route: route.continue_() if route.request.url.startswith(BASE) else route.abort())
        ctx.route(BACKEND + "/**", lambda route, req: fixture.handle(route, req, app + uid[-1]))
        libraries(ctx)
        ctx.add_init_script("try{localStorage.setItem('meal-amurio','1')}catch(e){}")
    page = page_for(ctx, app)
    page.on("pageerror", lambda e: errors.append(app + ": " + str(e)[:300]))
    page.locator(".hs-welcome-options.hs-settled").wait_for()
    page.click("[data-hw=to-login]")
    page.click("[data-hw=google]")
    signed_in(page, app, uid)
    page.wait_for_function("()=>!document.body.classList.contains('hs-open')")
    if app == "meal":
        page.wait_for_function("()=>typeof HaikuChat!=='undefined'")
    chat(page, app)
    return ctx, page


with sync_playwright() as p:
    b = launch(p)
    for app in sys.argv[1:] or CHAT:
        plain, fuzzy = CHAT[app]["plain"], CHAT[app]["fuzzy"]
        fixture.helped = {ALICE}
        fixture.meta[ALICE] = {"display_name": "Тест", "happy_consent": PERMITS["happy_consent"]}
        fixture.meta[BOB] = {"display_name": "Тест", "happy_consent": PERMITS["happy_consent"]}

        # 1. Закрытому аккаунту вопроса нет, фраза не уходит
        ctx, page = run(b, app, BOB)
        say(page, app, fuzzy, 1500)
        first = list(fixture.asked)
        say(page, app, fuzzy + " снова")
        check(app + ": закрытый аккаунт — вопроса нет, фразы не уходят, отвечает бот", [x for x in first if x.get("mode") != "spend"] == [{}] and not fixture.asked and not page.locator(".hs-choices").count() and plain in words(page, app), (first, fixture.asked, words(page, app)[-200:]))
        ctx.close()

        # 2. Открытый аккаунт: вопрос раньше фразы
        ctx, page = run(b, app, ALICE)
        say(page, app, PAIN)
        check(app + ": человеку плохо — не спрашиваем и не посылаем", not sent() and not page.locator(".hs-choices").count() and "112" in words(page, app), (sent(), words(page, app)[-200:]))
        say(page, app, fuzzy)
        box = page.locator(".hs-choices")
        box.wait_for()
        ticks = box.locator("input").count()
        shut = page.locator("[data-assistant=yes]").is_disabled()
        check(app + ": до ответа ушёл только пустой запрос; «Включить» ждёт галочку", not sent() and ticks == (2 if app == "meal" else 1) and shut, (fixture.asked, ticks, shut))
        page.screenshot(path=f"{OUT}/assistant-{app}.png")
        page.click("[data-assistant=no]")
        box.wait_for(state="detached")
        page.wait_for_timeout(700)
        text = words(page, app)
        say(page, app, fuzzy + " снова")
        check(app + ": «Не сейчас» — ответил бот, фразы не уходят, второй раз не спросили",
              not fixture.asked and not page.locator(".hs-choices").count() and plain in text and wait_for(page, lambda: answer(ALICE).get("text") is False, 5, 100), (fixture.asked, answer(ALICE), text[-200:]))

        # 3. Передумал: «Разрешения» в профиле
        page.evaluate("app=>app==='sport'?SportBotChat.close?.():go(app==='day'?'day':'day')", app)
        page.wait_for_timeout(300)
        profile(page, app)
        page.click("[data-p=permits]")
        page.click("[data-permit=assistant]")
        page.check(".hs-choices [name=text]")
        page.click("[data-assistant=yes]")
        on = wait_for(page, lambda: page.locator("[data-permit=assistant][aria-checked=true]").count(), 5, 100)
        check(app + ": включил в профиле — ответ в аккаунте" + (", о голосе — отдельно" if app == "meal" else ", о голосе не спрашивали"),
              on and wait_for(page, lambda: answer(ALICE).get("text") is True, 5, 100) and answer(ALICE).get("voice") is (False if app == "meal" else None), answer(ALICE))
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        page.click("[data-page=profile] [data-hs=cancel]")
        page.wait_for_timeout(400)
        chat(page, app)
        say(page, app, fuzzy + " ещё раз", 1500)
        check(app + ": с разрешением фраза уходит", any(fuzzy in str(x.get("text")) for x in sent()), fixture.asked or "ничего не ушло")
        check(app + ": голос без разрешения не уходит", not any(x.get("mode") in ("tts", "stt") for x in fixture.asked))

        # 4. Выключил — снова не уходит
        page.evaluate("app=>app==='sport'?SportBotChat.close?.():go('day')", app)
        page.wait_for_timeout(300)
        profile(page, app)
        page.click("[data-p=permits]")
        page.click("[data-permit=assistant]")
        off = wait_for(page, lambda: answer(ALICE).get("text") is False, 5, 100)
        page.keyboard.press("Escape")
        page.wait_for_timeout(300)
        page.click("[data-page=profile] [data-hs=cancel]")
        page.wait_for_timeout(400)
        chat(page, app)
        say(page, app, fuzzy + " потом")
        check(app + ": выключил — фразы снова не уходят", off and not sent(), (answer(ALICE), fixture.asked))
        ctx.close()
    b.close()

check("ошибок на страницах нет", not errors, errors)
sys.exit(finish("consent_assistant", {}, checks))
