"""Sport: лист упражнения листается за нижним меню, как страница на главной (Астамур, 02.12.2026: в низком окне Safari
область обрывалась над меню ровным краем и срезала кнопку «Добавить упражнение»; «меню зафиксировано, остальное за ним»).

Область с полями доходит до низа экрана и уходит за меню; долистав до конца, кнопку видно целиком над меню — в низком
окне (вкладка Safari, 695) и в высоком (значок, 852), при коротком и длинном списке подходов; так же в тренировке
(«Сохранить»). Меню при этом стоит на месте. Только придуманные записи."""
from common import *

out, errors, checks = {}, [], []
TEMPLATE = {"id": "t-check", "title": "Проверка тренировки", "kind": "gym", "description": "",
            "items": [["barbell-bench-press", "main", 2], ["forearm-plank", "main", 1]]}
LOOK = """()=>{const f=document.getElementById('exercise-config-form'),b=[...f.querySelectorAll('button[type=submit]')].find(x=>x.offsetParent),r=b.getBoundingClientRect();
 const q=f.getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect();
 return {text:b.textContent.trim(),button:[r.top,r.bottom],area:[q.top,q.bottom],content:f.scrollHeight,room:f.clientHeight,at:f.scrollTop,dock:[d.top,d.bottom],window:innerHeight}}"""
END = "()=>{const f=document.getElementById('exercise-config-form');f.scrollTop=f.scrollHeight}"


def check(title, ok):
    checks.append((title, bool(ok)))


def behind_menu(at):   # область доходит до низа экрана — содержимое уходит за меню, а не обрывается над ним
    return at["area"][1] >= at["dock"][1] - 1


def button_clear(at):  # кнопка целиком над меню
    return at["button"][1] <= at["dock"][0] and at["button"][0] >= at["area"][0]


with sync_playwright() as p:
    b = launch(p)
    for height, name in ((695, "вкладка Safari"), (852, "значок")):
        ctx = b.new_context(viewport={"width": 393, "height": height}, device_scale_factor=2, locale="ru-RU", timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
        ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
        ctx.add_init_script(GUEST)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        page.goto(BASE + SPORT_STORE + "index.html")
        check("%s: вход придуманным аккаунтом" % name, enter(page, "sport"))
        page.wait_for_timeout(900)
        home = page.evaluate("()=>document.querySelector('.dock').getBoundingClientRect().top")
        page.locator(".dock >> text=Каталог").first.tap()
        page.wait_for_timeout(900)
        page.locator("text=Скручивание лёжа").first.tap()
        page.wait_for_timeout(1200)
        page.locator("text=Настроить").first.tap()
        page.wait_for_timeout(900)
        first = page.evaluate(LOOK)
        if height == 695:
            page.screenshot(path=SHOTS + "sport_exercise_form.png")
        page.evaluate(END)
        page.wait_for_timeout(300)
        end = page.evaluate(LOOK)
        out[name] = {"сразу": first, "в конце": end}
        check("%s: область с полями доходит до низа экрана — содержимое уходит за меню" % name, behind_menu(first))
        check("%s: долистав до конца, «Добавить упражнение» видно целиком над меню" % name, end["text"] == "Добавить упражнение" and button_clear(end))
        if height == 852:
            check("значок: при одном подходе кнопка видна сразу, без прокрутки", button_clear(first))
        for _ in range(6):
            page.locator("#exercise-config-form >> text=+ Подход").first.tap()
            page.wait_for_timeout(250)
        page.evaluate(END)
        page.wait_for_timeout(300)
        long = page.evaluate(LOOK)
        out[name]["много подходов"] = long
        check("%s: много подходов — лист листается, в конце кнопка целиком над меню, меню на месте" % name,
              long["content"] > long["room"] and long["at"] > 0 and button_clear(long) and abs(long["dock"][0] - home) < 1)
        if height == 695:
            page.screenshot(path=SHOTS + "sport_exercise_form_end.png")
            page.evaluate("()=>{const f=document.getElementById('exercise-config-form');f.scrollTop=Math.round((f.scrollHeight-f.clientHeight)*.45)}")
            page.wait_for_timeout(300)
            page.screenshot(path=SHOTS + "sport_exercise_form_behind.png")
            # тот же лист внутри тренировки: «Сохранить» так же
            page.evaluate("()=>closeSheet()")
            page.wait_for_timeout(500)
            page.evaluate("t=>{storeSportTemplate(t);persist();startWorkout(t.id)}", TEMPLATE)
            wait_for(page, lambda: page.evaluate("()=>!!document.querySelector('#exercise-body-1 .set-line')"), 6, 200)
            page.evaluate("()=>openExerciseEditor(state.active.exercises[0].id,0)")
            page.wait_for_timeout(900)
            page.locator(".exercise-context-tabs >> text=Настроить").first.tap()
            page.wait_for_timeout(700)
            page.evaluate(END)
            page.wait_for_timeout(300)
            active = page.evaluate(LOOK)
            out["в тренировке"] = active
            check("в тренировке: область уходит за меню, «Сохранить» в конце видна целиком над меню",
                  active["text"] == "Сохранить" and behind_menu(active) and button_clear(active))
            page.screenshot(path=SHOTS + "sport_exercise_form_active.png")
        ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("sport_exercise_form", out, checks))
