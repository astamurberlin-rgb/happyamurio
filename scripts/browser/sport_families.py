"""Библиотека упражнений Sport: семейство «Подтягивания» — настоящая страница Sport в Chrome, экран 393×852.
Путь человека: поиск по слову варианта открывает карточку семейства; у семейства пять вариантов хвата (пилюли);
выбранный вариант — тот, что добавляется в шаблон и в тренировку; «Подтягивание на параллельных рукоятях» — своя
карточка без пилюль; упражнение без своей картинки показывает общую заглушку; «разминка» и «заминка» находят
упражнения разминки и заминки.
Раньше это смотрела отдельная проверка sport-NN/scripts/check-families.mjs; она открывала Sport без входа и с Sport 44
(первый экран и вход сразу) перестала работать. Перенесена сюда 16.11.2026.
С Sport 46.14 (05.12.2026) подтягивания открывают не прежнюю страницу семейства, а технику из справочника, как все
упражнения: хват — чипами над техникой, «Хват и акцент» — карточкой, добавляют во вкладке «Настроить».
Придуманный аккаунт, поддельный сервер. — Claude · 16.11.2026"""
import re
from common import *

out, errors = {}, []


def look(page, js, arg=None):
    return page.evaluate(js, arg)


def library(page, query):
    """Открыть «Каталог» (до Sport 46 — «Библиотека»), набрать запрос, вернуть найденные карточки: 'id|название'."""
    page.get_by_text("Каталог", exact=True).last.click()
    page.wait_for_timeout(300)
    page.fill("#library-search", query)
    page.wait_for_timeout(400)
    return page.eval_on_selector_all('[data-action="exercise-detail"]', "els=>els.map(e=>e.dataset.id+'|'+e.querySelector('h3').textContent)")


def title(page):
    return page.eval_on_selector(".exercise-context-title", "e=>e.textContent")


INSTR = "#exercise-context-instructions"


def chips(page):
    return page.eval_on_selector_all(INSTR + " [data-ex-variant]", "els=>els.map(e=>e.textContent)")


def chip_on(page):
    return page.eval_on_selector(INSTR + " [data-ex-variant][aria-pressed=true]", "e=>e.textContent")


def to_add(page):
    """«Настроить» — вкладка, где упражнение добавляется в тренировку."""
    page.click('[data-exercise-context-tab="configure"]')
    page.wait_for_timeout(600)


with sync_playwright() as p:
    b = launch(p)
    ctx = phone(b, "A")
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:300]))
    page.goto(BASE + SPORT)
    out["signed_in"] = enter(page, "sport")
    page.wait_for_timeout(800)

    # 1. поиск по слову варианта находит карточку
    out["reverse"] = library(page, "обратным")
    out["neutral"] = {q: library(page, q) for q in ["нейтральным", "нейтральный", "параллельных", "параллельные рукояти"]}
    out["wide"] = library(page, "широким")

    # 2. «Подтягивание на параллельных рукоятях»: своя карточка и страница, пилюль нет
    library(page, "параллельных")
    page.click('[data-action="exercise-detail"]')
    page.wait_for_timeout(1200)
    out["neutral_title"] = title(page)
    out["neutral_frames"] = page.eval_on_selector_all("iframe", "els=>els.length")
    out["neutral_chips"] = chips(page)
    out["neutral_heading"] = page.eval_on_selector(INSTR + " .ex-tech-h", "e=>e.textContent")
    out["neutral_explain"] = page.eval_on_selector(INSTR + " .ex-grip", "e=>e.innerText")
    out["neutral_steps"] = page.eval_on_selector_all(INSTR + " .ex-step", "els=>els.length")
    to_add(page)
    out["neutral_add_tab"] = page.eval_on_selector('[data-exercise-context-tab="configure"]', "e=>e.getAttribute('aria-selected')")
    out["neutral_add_title"] = title(page)
    page.keyboard.press("Escape")
    page.wait_for_timeout(300)

    # 3. карточка семейства: пять чипов хвата, открыта на найденном варианте, ниже техника из справочника
    library(page, "широким")
    out["family_small"] = page.eval_on_selector('[data-action="exercise-detail"] small', "e=>e.textContent")
    page.click('[data-action="exercise-detail"]')
    page.wait_for_timeout(1200)
    out["pills"] = chips(page)
    out["pill_on"] = chip_on(page)
    out["family_frames"] = page.eval_on_selector_all("iframe", "els=>els.length")
    out["wide_start"] = page.eval_on_selector(INSTR + " .ex-step", "e=>e.innerText")

    # 4. другой чип — название и хват следуют за ним; шаги техники на месте
    page.click(INSTR + ' [data-ex-variant="chin-up-narrow"]')
    page.wait_for_timeout(300)
    out["title_after_pill"] = title(page)
    out["grip_after_pill"] = page.eval_on_selector(INSTR + " .ex-grip", "e=>e.innerText")
    out["stages"] = page.eval_on_selector_all(INSTR + " .ex-stage h4", "els=>els.map(e=>e.textContent)")

    # 5. «История» — у выбранного варианта; назад к инструкции — чип тот же
    page.click('[data-exercise-context-tab="history"]')
    page.wait_for_timeout(500)
    out["history_title"] = title(page)
    out["history_id"] = look(page, "()=>exerciseContext.id")
    page.click('[data-exercise-context-tab="instructions"]')
    page.wait_for_timeout(600)
    out["pill_kept"] = chip_on(page)

    # 6. чип «Прямой широкий» → «Настроить» для выбранного хвата → в шаблон «Турники»
    page.click(INSTR + ' [data-ex-variant="wide-pull-up"]')
    page.wait_for_timeout(200)
    to_add(page)
    out["add_title"] = title(page)
    out["add_tab"] = page.eval_on_selector('[data-exercise-context-tab="configure"]', "e=>e.getAttribute('aria-selected')")
    options = page.eval_on_selector_all("select[name=addDestination] option", "els=>els.map(o=>o.value+'='+o.textContent)")
    bars = next((o.split("=")[0] for o in options if "Турники" in o), None)
    out["bars_offered"] = bars is not None
    if bars:
        page.select_option("select[name=addDestination]", bars)
        page.click("button[name=saveMode][value=add]")
        page.wait_for_timeout(600)
        out["bars_items"] = look(page, "()=>{const t=templates().find(t=>t.title==='Турники');return t.items.map(i=>i[0]+':'+((i[3]&&i[3].name)||''))}")

    # 7. узкий прямой хват — в новую текущую тренировку
    library(page, "подтяг")
    page.click('[data-action="exercise-detail"][data-id="pull-up"]')
    page.wait_for_timeout(1200)
    page.click(INSTR + ' [data-ex-variant="pull-up-narrow"]')
    to_add(page)
    # «Куда добавить» заранее не выбрано — выбираешь сам (аудит единообразия Sport, 18.11.2026)
    page.select_option("select[name=addDestination]", "current")
    page.click("button[name=saveMode][value=add]")
    page.wait_for_timeout(800)
    out["active"] = look(page, "()=>state.active&&state.active.exercises.map(e=>e.id+':'+e.name)")

    # 8. прежние номера-дубли не предлагаются, но по-прежнему открываются (история тренировок их хранит)
    out["old_id"] = look(page, "()=>(exercise('pull-up-wide')||{}).id")
    out["wide_grip"] = look(page, "()=>allExercises().filter(e=>matches(e,'широкий хват')).map(e=>e.id).join()")
    out["narrow_grip"] = look(page, "()=>allExercises().filter(e=>matches(e,'узкий хват')).map(e=>e.id).sort().join()")

    # 9. картинки: найденная по названию или виду остаётся; без своей картинки — общая заглушка
    out["pics"] = look(page, "()=>Object.fromEntries(['pull-up','neutral-pull-up','band-pull-up','barbell-back-squat','squat','plank'].filter(id=>exercise(id)).map(id=>[id,exerciseSportIcon(exercise(id))]))")
    out["sneakers"] = look(page, "()=>allExercises().some(e=>exerciseSportIcon(e)==='sport:37_other_activity')")
    library(page, "мёртвый жук")
    out["dead_bug_src"] = page.eval_on_selector_all("#library-results .sport-thumbnail img", "els=>els.map(e=>e.getAttribute('src'))")
    page.wait_for_timeout(600)
    out["placeholder_loaded"] = page.eval_on_selector("#library-results .sport-thumbnail img", "e=>e.complete&&e.naturalWidth===512")

    # 10. «разминка» и «заминка»
    out["warmup"] = len(library(page, "Разминка"))
    out["cooldown"] = len(library(page, "заминка"))
    b.close()

NEUTRAL = ["neutral-pull-up|Подтягивание на параллельных рукоятях"]
pics = out.get("pics", {})
checks = [
    ("вход придуманным аккаунтом", out["signed_in"]),
    ("«обратным» находит семейство «Подтягивания» на обратном хвате", out["reverse"] == ["chin-up|Подтягивания"]),
    ("«нейтральным», «параллельных» и похожие находят свою карточку", all(v == NEUTRAL for v in out["neutral"].values())),
    ("«широким» находит семейство на широком хвате", out["wide"] == ["wide-pull-up|Подтягивания"]),
    ("параллельные рукояти: своя карточка без чипов и без прежней страницы", out["neutral_frames"] == 0 and out["neutral_chips"] == [] and out["neutral_title"] == "Подтягивание на параллельных рукоятях"),
    ("параллельные рукояти: «Хват и акцент», ладони друг к другу, техника из справочника", out.get("neutral_heading") == "Хват и акцент" and "ладони друг к другу" in out.get("neutral_explain", "") and out["neutral_steps"] >= 3),
    ("параллельные рукояти: «Настроить» — для этого упражнения", out.get("neutral_add_tab") == "true" and out.get("neutral_add_title") == "Подтягивание на параллельных рукоятях"),
    ("у карточки семейства написано «5 вариантов хвата»", out["family_small"].startswith("5 вариантов хвата · ")),
    ("пять чипов хвата, прежней страницы нет", out["pills"] == ["Прямой", "Прямой широкий", "Прямой узкий", "Обратный", "Обратный узкий"] and out["family_frames"] == 0),
    ("открыт чип найденного варианта", out["pill_on"] == "Прямой широкий"),
    ("у широкого хвата исходное положение со своим хватом", "шире плеч" in out["wide_start"]),
    ("другой чип — название и хват меняются", out["title_after_pill"] == "Подтягивание узким обратным хватом" and "ладони к себе, уже плеч" in out["grip_after_pill"]),
    ("техника по шагам из справочника", out["stages"][:1] == ["Исходное положение"] and len(out["stages"]) >= 3),
    ("«История» — у выбранного варианта", out["history_title"] == "Подтягивание узким обратным хватом" and out["history_id"] == "chin-up-narrow"),
    ("назад к инструкции — чип тот же", out["pill_kept"] == "Обратный узкий"),
    ("«Настроить» — для выбранного чипа", out["add_title"] == "Подтягивание широким хватом" and out["add_tab"] == "true"),
    ("выбранный вариант добавлен в шаблон «Турники»", out["bars_offered"] and "wide-pull-up:Подтягивание широким хватом" in out.get("bars_items", [])),
    ("выбранный вариант добавлен в новую текущую тренировку", out["active"] == ["pull-up-narrow:Подтягивание узким хватом"]),
    ("прежний номер-дубль открывается, но в поиске не предлагается", out["old_id"] == "pull-up-wide" and out["wide_grip"] == "wide-pull-up" and out["narrow_grip"] == "chin-up-narrow,pull-up-narrow"),
    ("у подтягиваний, резины и приседа со штангой — свои картинки", all(pics.get(i) != "media:placeholder" for i in ["pull-up", "neutral-pull-up", "band-pull-up", "barbell-back-squat"]) and pics.get("band-pull-up") == "sport:05_resistance_band"),
    ("без своей картинки — общая заглушка, кроссовок «Другое занятие» в библиотеке нет", all(pics[i] == "media:placeholder" for i in ["squat", "plank"] if i in pics) and not out["sneakers"]),
    ("заглушка показана и загрузилась", bool(out["dead_bug_src"]) and all(s.endswith("placeholder.png") for s in out["dead_bug_src"]) and out["placeholder_loaded"]),
    ("«разминка» и «заминка» находят упражнения", out["warmup"] >= 3 and out["cooldown"] >= 3),
    ("без ошибок на странице", not errors),
]
out["errors"] = errors
sys.exit(finish("sport_families", out, checks))
