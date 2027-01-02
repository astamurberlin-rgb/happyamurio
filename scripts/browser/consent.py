"""Три галочки при регистрации и разрешения человека (shared/happy-privacy.js; Астамур, 02.01.2027).

Форма почты и экран перед Google: пока не отмечены политика, записи о здоровье и возраст, кнопки не работают; ссылка «записи о
здоровье» открывает лист и галочку не ставит. Согласие уходит в аккаунт. Кто вошёл без него, дневника не видит, пока не отметит три
галочки: и после перезагрузки, и без связи. Ответ без связи доходит позже, на втором телефоне и в соседнем приложении снова не
спрашивают. Новая версия текста — новый вопрос. «Разрешения» в профиле: отозвать, скачать записи, удалить аккаунт. Аккаунты придуманные."""
import re
from common import *
from account_fixture import BOB, LEGACY, NEW_EMAIL, Fixture, flush, note, page_for, profile, signed_in, ticks

fixture = Fixture()
checks, errors = [], []
NAMES = ("privacyConsent", "healthConsent", "ageConsent")
VERSION = re.search(r"VERSION='([\d-]+)'", open(os.path.join(REPO, "shared/happy-privacy.js")).read())[1]


def check(name, ok, detail=""):
    checks.append((name + ((" — " + str(detail)) if detail and not ok else ""), bool(ok)))


def consent(uid):
    return fixture.meta.get(uid, {}).get("happy_consent") or {}


def start(ctx, app):
    page = page_for(ctx, app)
    page.on("pageerror", lambda e: errors.append(app + ": " + str(e)[:300]))
    page.locator(".hs-welcome-options.hs-settled").wait_for()
    return page


def gate(page):
    page.locator("[data-hw=consent]").wait_for()
    return page.evaluate("()=>document.body.classList.contains('hs-open')&&getComputedStyle(document.querySelector('.dock')).visibility==='hidden'&&document.querySelector('[data-hw=consent]').disabled")


def opened_diary(page):
    page.wait_for_function("()=>!document.body.classList.contains('hs-open')&&!document.querySelector('#happy-screens .hs-agree')")


def three(page, button):
    """Кнопка оживает только от всех трёх галочек."""
    seen = [page.locator(button).is_disabled()]
    for name in NAMES:
        page.check("#happy-screens [name=%s]" % name)
        seen.append(page.locator(button).is_disabled())
    for name in NAMES:
        page.uncheck("#happy-screens [name=%s]" % name)
        seen.append(page.locator(button).is_disabled())
        page.check("#happy-screens [name=%s]" % name)
    return seen == [True, True, True, False, True, True, True] and page.locator(button).is_enabled()


with sync_playwright() as p:
    b = launch(p)

    # 1. Форма почты и экран перед Google в трёх приложениях
    for app in ("day", "meal", "sport"):
        fixture.meta[app] = {"display_name": "Тест"}
        ctx = fixture.browser(b, app, app)
        page = start(ctx, app)
        page.click("[data-hw=to-register]")
        both = [page.locator(s).is_disabled() for s in ("[data-hw=register]", "[data-hw=google]")]
        page.click("[data-privacy=records]")
        page.locator(".hs-explain").wait_for()
        sheet = page.inner_text(".hs-sheet")
        page.keyboard.press("Escape")
        check(app + ": «записи о здоровье» открывает лист и галочку не ставит", "Германии" in sheet and "Как отозвать" in sheet and not page.is_checked("[name=healthConsent]"), sheet[:200])
        check(app + ": «Создать аккаунт» работает только с тремя галочками", both == [True, True] and three(page, "[data-hw=register]") and page.locator("[data-hw=google]").is_enabled(), both)
        link = page.locator(".hs-agree a").first
        check(app + ": политика открывается рядом, форма остаётся", link.get_attribute("href") == "https://amurio.app/privacy/" and link.get_attribute("target") == "_blank")
        page.click("[data-hw=cancel]")
        page.click("[data-hw=to-google]")
        check(app + ": перед Google те же три галочки", three(page, "[data-hw=google]"))
        page.click("[data-hw=google]")
        signed_in(page, app, app)
        opened_diary(page)
        got = consent(app)
        check(app + ": согласие с первого входа через Google записано в аккаунт", got.get("v") == VERSION and got.get("how") == "google" and got.get("age") == 16 and got.get("policy") is got.get("health") is True and got.get("at"), got)
        ctx.close()

    # 2. Регистрация по почте: согласие уходит вместе с ней
    ctx = fixture.browser(b, "mail", NEW_EMAIL)
    page = start(ctx, "day")
    page.click("[data-hw=to-register]")
    page.fill("#happy-screens [name=email]", fixture.user(NEW_EMAIL)["email"])
    page.fill("#happy-screens [name=password]", PW)
    page.fill("#happy-screens [name=repeat]", PW)
    fixture.meta.pop(NEW_EMAIL)
    ticks(page)
    page.click("[data-hw=register]")
    page.get_by_role("heading", name="Проверь почту").wait_for()
    got = consent(NEW_EMAIL)
    fixture.confirmed = True
    page.evaluate("()=>window.dispatchEvent(new Event('focus'))")
    signed_in(page, "day", NEW_EMAIL)
    opened_diary(page)
    check("регистрация по почте: согласие ушло вместе с ней, второй раз не спросили", got.get("v") == VERSION and got.get("how") == "email" and got.get("age") == 16, got)
    ctx.close()

    # 3. «Войти» через Google создало новый аккаунт: галочек ещё не было
    fixture.meta[BOB] = {"display_name": "Тест"}
    fixture.created[BOB] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    ctx = fixture.browser(b, "fresh", BOB)
    page = start(ctx, "meal")
    page.click("[data-hw=to-login]")
    page.click("[data-hw=google]")
    shut = gate(page)
    words = page.inner_text("#happy-screens .hs-page:last-of-type")
    check("новый аккаунт без галочек: дневник закрыт, про старые записи не пишем", shut and "Записи на месте" not in words and "Удалить аккаунт" in words, words[:200])
    page.reload()
    check("перезагрузка вопрос не обходит", gate(page))
    page.click("[data-hw=signout]")
    page.locator("[data-hw=to-login]").wait_for()
    check("«Выйти» ведёт на первый экран, согласия нет", not consent(BOB))
    ctx.close()

    # 4. Прежний аккаунт с записями: отмечает один раз, можно без связи
    fixture.meta[LEGACY] = {"display_name": "Тест"}
    ctx = fixture.browser(b, "old", LEGACY)
    page = start(ctx, "day")
    page.click("[data-hw=to-login]")
    sign_in_screen(page, fixture.user(LEGACY)["email"], PW)
    shut = gate(page)
    words = page.inner_text("#happy-screens .hs-page:last-of-type")
    check("прежний аккаунт: дневник закрыт до трёх галочек", shut and "Записи на месте" in words and three(page, "[data-hw=consent]"), words[:200])
    fixture.offline.add("old")
    page.click("[data-hw=consent]")
    signed_in(page, "day", LEGACY)
    opened_diary(page)
    page.reload()
    signed_in(page, "day", LEGACY)
    opened_diary(page)
    check("без связи ответ остаётся на телефоне, дневник открыт", not consent(LEGACY))
    fixture.offline.clear()
    page.evaluate("()=>window.dispatchEvent(new Event('online'))")
    check("связь вернулась: ответ в аккаунте", wait_for(page, lambda: consent(LEGACY).get("how") == "account", 10, 200), consent(LEGACY))
    note(page, "Запись после согласия")
    flush(page)
    other = start(ctx, "sport")
    other.click("[data-hw=to-login]")
    sign_in_screen(other, fixture.user(LEGACY)["email"], PW)
    signed_in(other, "sport", LEGACY)
    opened_diary(other)
    check("соседнее приложение второй раз не спрашивает", other.evaluate("()=>HappyPrivacy.given(SportBoot.account)"))
    other.close()

    # 5. «Разрешения» в профиле
    profile(page, "day")
    page.click("[data-p=permits]")
    page.locator("[data-permit=consent]").wait_for()
    page.wait_for_timeout(600)
    rows = page.locator("[data-permit]").count()
    words = page.inner_text(".hs-permits")
    check("«Разрешения»: записи включены, помощника нет, пока он аккаунту закрыт", rows == 1 and "Дано" in words and page.get_attribute("[data-permit=consent]", "aria-checked") == "true", words)
    page.click("[data-permit=consent]")
    words = page.locator(".hs-sheet", has=page.locator("[data-leave=remove]")).inner_text()
    page.click("[data-leave=stay]")
    page.locator("[data-leave=remove]").wait_for(state="detached")
    check("отозвать — скачать записи или удалить аккаунт; «Оставить» ничего не меняет", all(w in words for w in ("Отозвать разрешение?", "Скачать данные", "Удалить аккаунт", "Оставить")) and page.evaluate("()=>HappyPrivacy.given(DayBoot.account)"), words)
    page.click("[data-p=permits]")
    page.click("[data-permit=consent]")
    page.click("[data-leave=remove]")
    check("«Удалить аккаунт» спрашивает подтверждение, как в профиле", fixture.user(LEGACY)["email"] in page.inner_text("#hs-delete-description"))
    ctx.close()

    # 6. Новая версия текста — спрашиваем заново; записи можно скачать и без согласия
    fixture.meta[LEGACY]["happy_consent"] = {**consent(LEGACY), "v": "2026-01-01"}
    for app in ("meal", "sport", "day"):
        ctx = fixture.browser(b, "again-" + app, LEGACY)
        page = start(ctx, app)
        page.click("[data-hw=to-login]")
        sign_in_screen(page, fixture.user(LEGACY)["email"], PW)
        check(app + ": у политики новая версия — три галочки отмечают заново", gate(page))
        page.click("[data-hw=leave]")
        with page.expect_download() as saved:
            page.click("[data-leave=export]")
            if app == "day":
                page.click("#jrDlgGo")
        check(app + ": скачать записи можно и без согласия", saved.value.suggested_filename.startswith("happy"), saved.value.suggested_filename)
        if app == "day":
            page.click("[data-leave=stay]")
            page.locator("[data-leave=stay]").wait_for(state="detached")
            ticks(page)
            page.click("[data-hw=consent]")
            signed_in(page, app, LEGACY)
            opened_diary(page)
            check("ответ с новой версией заменил прежний", wait_for(page, lambda: consent(LEGACY)["v"] == VERSION, 10, 200), consent(LEGACY))
        ctx.close()
    ctx = fixture.browser(b, "second", LEGACY)
    page = start(ctx, "day")
    page.click("[data-hw=to-login]")
    sign_in_screen(page, fixture.user(LEGACY)["email"], PW)
    signed_in(page, "day", LEGACY)
    opened_diary(page)
    check("второй телефон не спрашивает, запись на месте", note(page) == "Запись после согласия")
    b.close()

check("ошибок на страницах нет", not errors, errors)
sys.exit(finish("consent", {}, checks))
