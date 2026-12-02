"""Sport: настройки упражнения — блок действий всегда виден (Астамур, 02.12.2026: в низком окне Safari кнопку
«Добавить упражнение» срезал нижний край листа; выбор «Кнопка всегда видна»).

Поля листаются в своей области, «Куда добавить» и «Добавить упражнение» стоят под ней внизу листа и не уезжают: в низком
окне (вкладка Safari, 695) и в высоком (значок, 852), при коротком и при длинном списке подходов; так же в тренировке
(«Сохранить»). Лист без вкладок («Создать упражнение») не тронут. Только придуманные записи."""
from common import *

out, errors, checks = {}, [], []
TEMPLATE = {"id": "t-check", "title": "Проверка тренировки", "kind": "gym", "description": "",
            "items": [["barbell-bench-press", "main", 2], ["forearm-plank", "main", 1]]}
LOOK = """()=>{const b=[...document.querySelectorAll('#exercise-config-form button[type=submit]')].find(x=>x.offsetParent),r=b.getBoundingClientRect();
 const s=document.querySelector('#exercise-config-form>.exercise-config-scroll'),q=s.getBoundingClientRect(),d=document.querySelector('.dock').getBoundingClientRect();
 const f=document.querySelector('#exercise-config-form select[name=addDestination]'),fr=f&&f.getBoundingClientRect();
 return {text:b.textContent.trim(),button:[r.top,r.bottom],where:fr?[fr.top,fr.bottom]:null,area:[q.top,q.bottom],content:s.scrollHeight,room:s.clientHeight,at:s.scrollTop,dock:d.top,
  outside:[...document.getElementById('exercise-config-form').children].map(e=>e.className||e.id)}}"""


def check(title, ok):
    checks.append((title, bool(ok)))


with sync_playwright() as p:
    b = launch(p)
    for height, name in ((695, "вкладка Safari"), (852, "значок")):
        ctx = b.new_context(viewport={"width": 393, "height": height}, device_scale_factor=1, locale="ru-RU", timezone_id="Europe/Moscow", has_touch=True, is_mobile=True)
        ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
        ctx.add_init_script(GUEST)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)[:300]))
        page.goto(BASE + SPORT_STORE + "index.html")
        check("%s: вход придуманным аккаунтом" % name, enter(page, "sport"))
        page.wait_for_timeout(900)
        page.locator(".dock >> text=Каталог").first.tap()
        page.wait_for_timeout(900)
        page.locator("text=Скручивание лёжа").first.tap()
        page.wait_for_timeout(1200)
        page.locator("text=Настроить").first.tap()
        page.wait_for_timeout(900)
        first = page.evaluate(LOOK)
        out[name] = {"сразу": first}
        check("%s: «Добавить упражнение» видна целиком сразу, над нижним меню" % name,
              first["text"] == "Добавить упражнение" and first["button"][0] >= first["area"][1] - 1 and first["button"][1] <= first["dock"])
        check("%s: «Куда добавить» стоит вместе с кнопкой, под областью полей" % name,
              first["where"] and first["where"][0] >= first["area"][1] - 1 and first["where"][1] <= first["button"][0])
        for _ in range(6):
            page.locator("#exercise-config-form >> text=+ Подход").first.tap()
            page.wait_for_timeout(250)
        page.evaluate("()=>{const s=document.querySelector('#exercise-config-form>.exercise-config-scroll');s.scrollTop=0}")
        page.wait_for_timeout(200)
        long = page.evaluate(LOOK)
        page.evaluate("()=>{const s=document.querySelector('#exercise-config-form>.exercise-config-scroll');s.scrollTop=s.scrollHeight}")
        page.wait_for_timeout(300)
        end = page.evaluate(LOOK)
        out[name]["много подходов"] = {"в начале": long, "в конце": end}
        check("%s: много подходов — поля листаются, кнопка и «Куда добавить» стоят на месте" % name,
              long["content"] > long["room"] and end["at"] > 0 and all(abs(a - c) < 1 for a, c in zip(long["button"] + end["button"], first["button"] * 2)))
        check("%s: в форме вне области полей — только сообщение об ошибке и блок действий" % name,
              end["outside"] == ["exercise-config-scroll", "form-error", "exercise-save-actions"])
        if height == 695:
            page.screenshot(path=SHOTS + "sport_exercise_form.png")
            # тот же лист внутри тренировки: «Сохранить» тоже видна сразу
            page.evaluate("()=>closeSheet()")
            page.wait_for_timeout(500)
            page.evaluate("t=>{storeSportTemplate(t);persist();startWorkout(t.id)}", TEMPLATE)
            wait_for(page, lambda: page.evaluate("()=>!!document.querySelector('#exercise-body-1 .set-line')"), 6, 200)
            page.evaluate("()=>openExerciseEditor(state.active.exercises[0].id,0)")
            page.wait_for_timeout(900)
            page.locator(".exercise-context-tabs >> text=Настроить").first.tap()
            page.wait_for_timeout(700)
            active = page.evaluate(LOOK)
            out["в тренировке"] = active
            check("в тренировке: «Сохранить» видна целиком сразу, под областью полей",
                  active["text"] == "Сохранить" and active["button"][0] >= active["area"][1] - 1 and active["button"][1] <= 695
                  and active["outside"] == ["exercise-config-scroll", "form-error", "exercise-save-actions"])
            page.screenshot(path=SHOTS + "sport_exercise_form_active.png")
            # лист без вкладок («Создать упражнение») листается целиком, как раньше: области полей в нём нет
            page.evaluate("()=>closeSheet()")
            page.wait_for_timeout(500)
            page.evaluate("()=>openExerciseEditor()")
            page.wait_for_timeout(900)
            create = page.evaluate("()=>{const f=document.getElementById('exercise-config-form');return {scroll:!!f.querySelector('.exercise-config-scroll'),kids:f.children.length}}")
            out["создать"] = create
            check("«Создать упражнение»: лист без вкладок не тронут", not create["scroll"] and create["kids"] > 3)
            page.screenshot(path=SHOTS + "sport_exercise_form_create.png")
        ctx.close()
    b.close()

check("ошибок на странице нет", not errors)
out["errors"] = errors
sys.exit(finish("sport_exercise_form", out, checks))
