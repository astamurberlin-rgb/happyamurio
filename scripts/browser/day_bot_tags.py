"""Три независимых вымышленных аккаунта, их собственные теги и настоящая форма чата."""
import json
from pathlib import Path

import common
from common import BASE, DAY_STORE, OUT, enter, launch, phone, sync_playwright

# Фраза, ожидаемый ответ. Для записи — смещение даты, ключ раздела и точные подписи.
# Для вопроса — подписи всех необходимых кнопок. None — никаких отметок.
PROFILES = [
    ("Лера", {"wake":["Набросок","Лента в постели"], "pm":["Стакан воды"],
              "eve":["Стакан воды","Три строки"]}, [
        ("Набросок сделала", (0,"wake",["Набросок"])),
        ("Вчера успела сделать набросок", (-1,"wake",["Набросок"])),
        ("Так и не вылезла из-под одеяла, а уже ленту пролистала", (0,"wake",["Лента в постели"])),
        ("После обеда выпила стакан воды", (0,"pm",["Стакан воды"])),
        ("Стакан воды выпила", ["Обед","Вечер"]),
        ("Вчера вечером написала три строки и выпила стакан воды", (-1,"eve",["Три строки","Стакан воды"])),
        ("С утра купила блокнот для набросков", None),
        ("Три строки завтра напишу", None),
        ("Писала вечером, отметь", ["Три строки"]),
    ]),
    ("Лев", {"am":["Бутылка воды с собой"], "pm":["Сладкая газировка","Парацетамол"],
             "dn":["Парацетамол"], "eve":["Две строки о рейсе"]}, [
        ("После обеда я выпил парацетамол", (0,"pm",["Парацетамол"])),
        ("Вчера за ужином принял парацетамол", (-1,"dn",["Парацетамол"])),
        ("Отметь, парацетамол выпил", ["Обед","Ужин"]),
        ("Выпил таблетку после обеда", "название"),
        ("Парацетамол вёз, но сам не принимал", None),
        ("С утра взял в дорогу бутылку воды", ["Завтрак"]),
        ("Бутылку воды с собой прихватил", (0,"am",["Бутылка воды с собой"])),
        ("В обед опять пил сладкую газировку", (0,"pm",["Сладкая газировка"])),
        ("Вчера вечером написал про рейс пару строк", (-1,"eve",["Две строки о рейсе"])),
        ("За обедом выпил парацетамол и сладкую газировку", (0,"pm",["Парацетамол","Сладкая газировка"])),
    ]),
    ("Вера", {"wake":["Полив рассады"], "eve":["Полив базилика","Дневник рассады","Тихая гавань"]}, [
        ("Я рассаду полила", (0,"wake",["Полив рассады"])),
        ("Вчера базилик полила", (-1,"eve",["Полив базилика"])),
        ("Отметь полив", ["Полив рассады","Полив базилика"]),
        ("Записала в дневник рассады, как взошли семена", (0,"eve",["Дневник рассады"])),
        ("Базилик полила, а рассаду не поливала", (0,"eve",["Полив базилика"])),
        ("Купила горшок для базилика", None),
        ("Отметь за вчера «Тихую гавань»", (-1,"eve",["Тихая гавань"])),
        ("Вечером закрыла рабочую почту", None),
        ("Завтра полью рассаду", None),
    ]),
]

def marks(page):
    return page.evaluate("""() => Object.entries(DB.days).flatMap(([date,d]) => [
      ...Object.entries(d.cp||{}).flatMap(([key,cp])=>Object.keys(cp.tags||{}).filter(t=>cp.tags[t]).map(t=>[date,key,t])),
      ...(d.care?.checkins||[]).flatMap(r=>Object.keys(r.tags||{}).filter(t=>r.tags[t]).map(t=>[date,'care_current',t]))
    ])""")

def probe(page, phrase, expected, days):
    field = page.get_by_role("textbox", name="Сообщение")
    field.fill(phrase)
    field.press("Enter")
    thread = page.locator(".dc-thread")
    reply = thread.locator(".dc-msg:not(.dc-mine)").last.inner_text()
    buttons = thread.locator("[data-choice]:enabled").all_text_contents()
    saved = marks(page)
    ok = not saved
    if isinstance(expected, tuple):
        offset, key, labels = expected
        ok = sorted(saved) == sorted([days[str(offset)], key, label] for label in labels)
    elif isinstance(expected, list):
        ok = ok and all(label in buttons for label in expected)
    elif isinstance(expected, str):
        ok = ok and expected in reply.lower()
    return {"phrase":phrase, "reply":reply, "buttons":buttons, "saved":saved, "ok":ok}

def check_followups(page, idx, days):
    field = page.get_by_role("textbox",name="Сообщение")
    def send(text):
        field.fill(text)
        field.press("Enter")
    def clear():
        page.get_by_role("button",name="Очистить переписку").click()
    def click(name):
        page.get_by_role("button",name=name,exact=True,disabled=False).click()
    def set_tag(key,label):
        page.evaluate("""([key,t])=>{
            const section=key==='care_current'?DB.selfCare.checkinSection:DB.sections.find(s=>s.k===key);
            if(!section.tags.includes(t))section.tags.push(t);
            if(!DB.tags.includes(t))DB.tags.push(t);
            saveNow();
        }""",[key,label])
    def unchanged():
        assert marks(page) == []
    def expect(when, key, *tags):
        assert sorted(marks(page)) == sorted([days[str(when)],key,t] for t in tags)
    if idx == 1:
        send("Вчера выпила стакан воды")
        unchanged()
        click("Вечер")
        expect(-1,"eve","Стакан воды")
        click("Отменить")
        clear()
        # Одно и то же название в двух разделах, изменение своих тегов после вопроса.
        send("Стакан воды выпила")
        page.evaluate("DB.sections.find(s=>s.k==='pm').tags=[]")
        click("Обед")
        unchanged()
        clear()
        # Проверяется перенос на новый тег с названием, которого нет в словаре.
        set_tag("eve","Открытка сестре")
        send("Вчера я написала открытку сестре")
        expect(-1,"eve","Открытка сестре")
        click("Отменить")
        clear()
        set_tag("wake","Склеить макет")
        send("Макет склеила")
        expect(0,"wake","Склеить макет")
        click("Отменить")
        clear()
        set_tag("wake","Сразу в телефон")
        send("Отметь, опять в телефон")
        expect(0,"wake","Сразу в телефон")
        click("Отменить")
        clear()
        set_tag("eve","Не курила вчера")
        send("Отметь тег «Не курила вчера»")
        expect(0,"eve","Не курила вчера")
        click("Отменить")
    if idx == 2:
        send("Вчера выпил таблетку после обеда")
        unchanged()
        send("Парацетамол")
        expect(-1,"pm","Парацетамол")
        click("Отменить")
        clear()
        send("Вчера парацетамол выпил")
        click("Отмена")
        unchanged()
        clear()
        set_tag("wake","Ламотриджин")
        send("Отметь, что я выпил ламатриджин")
        expect(0,"wake","Ламотриджин")
        click("Отменить")
        clear()
        for phrase in ["Завтра приму ламотриджин","Выпить ламотриджин","Мама утром выпила ламотриджин",
                       "Я взял парацетамол с собой","После обеда выпил неизвестный препарат"]:
            send(phrase)
            unchanged()
            clear()
        # Степень похожести не даёт права менять название препарата.
        set_tag("dn","Альфа Х")
        send("После ужина выпил Альфа Y")
        unchanged()
        clear()
        set_tag("care_current","Перерыв")
        send("Сейчас отметь перерыв")
        expect(0,"care_current","Перерыв")
        send("Сейчас отметь перерыв")
        expect(0,"care_current","Перерыв")
        click("Отменить")
        clear()
        send("Вчера отметь перерыв")
        unchanged()
    if idx == 3:
        send("Отметь полив")
        unchanged()
        send("Полив базилика")
        expect(0,"eve","Полив базилика")
        field.fill("Базилик полила")
        field.press("Enter")
        assert page.locator(".dc-thread .dc-msg").last.inner_text().startswith("Уже отмечено")
        expect(0,"eve","Полив базилика")
        click("Отменить")
        clear()
        send("Вечером закрыла рабочую почту")
        unchanged()
        click("Тихая гавань")
        expect(0,"eve","Тихая гавань")
        click("Отменить")
        clear()
        set_tag("eve","Переплёт атласа")
        send("Отметь, я сделала переплёт атласа")
        expect(0,"eve","Переплёт атласа")
        click("Отменить")
        clear()
        # При частичном совпадении с прошлыми отметками отменяется только новая.
        send("Вечером отметь тихую гавань")
        expect(0,"eve","Тихая гавань")
        send("Вечером отметь тихую гавань и полив базилика")
        expect(0,"eve","Тихая гавань","Полив базилика")
        page.get_by_role("button",name="Отменить",exact=True).last.click()
        expect(0,"eve","Тихая гавань")
        click("Отменить")
        clear()
        page.evaluate("day(todayISO()).locked=true")
        send("Рассаду полила")
        unchanged()
        assert 'закрыт' in page.locator(".dc-thread .dc-msg").last.inner_text()
    unchanged()


def run():
    results = []
    with sync_playwright() as engine:
        browser = launch(engine)
        for idx,(name, tags, cases) in enumerate(PROFILES, 1):
            common.UID = f"00000000-0000-4000-8000-{idx+20:012}"
            common.EMAIL = f"day-tags-{idx}@example.invalid"
            common.account["name"] = name
            context = phone(browser)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(BASE+DAY_STORE+"index.html")
            assert enter(page, "day")
            page.evaluate("""tags=>{
                for(const s of DB.sections)s.tags=tags[s.k]||[];
                DB.tags=[...new Set(Object.values(tags).flat())];
                DB.selfCare.checkinSection.tags=[];
                saveNow();renderDay();
            }""", tags)
            assert page.evaluate("DayData.account.current().uid") == common.UID
            days = page.evaluate("""() => {const d=new Date(); d.setDate(d.getDate()-1); return {'0':todayISO(),'-1':isoOf(d)}}""")
            page.get_by_role("button", name="Открыть чат дня").click()
            assert not marks(page)
            for i,(phrase,expected) in enumerate(cases):
                result = probe(page, phrase, expected, days)
                result["name"] = name
                results.append(result)
                if (idx,i) in [(1,5),(2,2),(3,0),(3,7)]:
                    page.locator("#toast.on").wait_for(state="hidden")
                    page.screenshot(path=Path(OUT)/f"tags-{idx}-{i}.png")
                undo = page.get_by_role("button", name="Отменить", exact=True)
                if undo.count():
                    undo.click()
                assert not marks(page), (name,phrase,"отмена")
                page.get_by_role("button",name="Очистить переписку").click()
            check_followups(page, idx, days)
            assert not errors, errors
            context.close()
        browser.close()
    Path(OUT,"tags.json").write_text(json.dumps(results,ensure_ascii=False,indent=2))
    failed = [(r["phrase"],r["reply"]) for r in results if not r["ok"]]
    for phrase, reply in failed:
        print("FAIL",phrase,"→",reply)
    print(f"Теги трёх людей: {len(results)-len(failed)}/{len(results)}.")
    return bool(failed)

if __name__ == "__main__":
    raise SystemExit(run())
