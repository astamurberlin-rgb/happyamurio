"""Текст чата через обычные экраны Day. Сервер и аккаунт вымышленные."""
from pathlib import Path

from progon import common, launch, open_profile, snapshot, sync_playwright


def run():
    with sync_playwright() as engine:
        browser = launch(engine)
        ctx, p = open_profile(browser, 27, "Мира")
        chat = p.get_by_role("button", name="Открыть чат дня")
        field = p.get_by_role("textbox", name="Сообщение")

        def send(message):
            field.fill(message)
            field.press("Enter")
            return p.locator(".dc-msg:not(.dc-mine)").last.inner_text()

        p.clock.install(time="2026-11-29T21:30:00Z")
        # Полночь уже прошла в Москве. Календарь приложения мог остаться на предыдущем дне.
        p.reload()
        p.wait_for_function(common.APP_READY["day"])
        today, yesterday = p.evaluate("[todayISO(), '2026-11-29']")
        assert today == "2026-11-30"
        key = p.evaluate("DB.sections.find(s=>s.t==='Вечер').k")
        row = p.locator(f'#dayList [data-open="{key}"]')
        p.locator("#note").fill("Прежняя строка.")
        row.click()
        p.locator("#wheelNote").fill("Прежний вечер.")
        p.locator("#fab").click()
        p.wait_for_function("DB.days[todayISO()]?.cp?.eve?.note==='Прежний вечер.'")
        if p.locator("#cpGrip").is_visible():
            p.locator("#cpGrip").click()
        p.wait_for_function("saveNow()")
        base = snapshot(p)
        chat.click()
        def summary():
            before = p.evaluate("JSON.stringify(DB)")
            reply = send("Что я сегодня отметил?")
            assert before == p.evaluate("JSON.stringify(DB)")
            return reply
        assert "нет отметок" in summary()
        p.evaluate("""() => {
            const s = DB.sections.find(s => s.t === 'Вечер');
            const m = {...DB.metrics.find(m=>m.k==='anx'), k:'fog',t:'Туман',built:false,
                       w:['ясно','дымка','мгла','плотно','густо']};
            DB.metrics.push(m);
            s.scales = [...new Set([...s.scales, 'anx', 'fog'])];
            day(todayISO()).cp[s.k] = {anx:7,fog:7,note:'Прежний вечер.'};
            day(todayISO()).note = 'Прежняя строка.';
            saveNow();renderDay();
        }""")
        base = snapshot(p)
        reply = summary()
        assert all(w in reply for w in ('Тревожность','сильно','Туман','густо')),reply
        p.screenshot(path=str(Path(__file__).with_name('integrated-chat.png')))
        assert 'вод' in send('Один стакан воды').lower()
        base = snapshot(p)
        diary = "Вчера в афише: «нет сил»."
        day_text = "Нет сил?  Это цитата."
        section = "перерыв: два стакана воды."
        assert "Сохранено" in send("Запиши в дневник за вчера: "+diary)
        assert "Сохранено" in send("Добавь в заметку дня: "+day_text)
        before = snapshot(p)
        assert "В какой раздел" in send("Добавь в заметку раздела: "+section)
        assert before == snapshot(p)
        assert "Сохранено" in send("Вечер")
        assert "Сохранено" in send('Добавь в заметку раздела „Вечер“: Конец.')
        before = snapshot(p)
        assert "За какой день" in send("Добавь в заметку дня за сегодня или вчера: Архив.")
        assert before == snapshot(p)
        assert "Сохранено" in send("Вчера")
        p.reload()
        p.wait_for_function(common.APP_READY["day"])
        assert p.locator("#note").input_value() == "Прежняя строка.\n"+day_text
        row.click()
        assert p.locator("#wheelNote").input_value() == "Прежний вечер.\n"+section+"\nКонец.", (p.locator("#wheelNote").input_value(), snapshot(p),p.evaluate("curDate"))
        p.locator("#cpGrip").click()
        p.locator("#dateBtn").fill(yesterday)
        assert p.locator("#note").input_value().endswith("Архив.")
        p.locator("#lockBtn").click()
        chat.click()
        assert "Туман" in summary()
        before = snapshot(p)
        for cmd in ("Запиши в дневник за вчера", "Добавь в заметку дня за вчера",
                    'Добавь в заметку раздела „Вечер“ за вчера'):
            assert "закрыт" in send(cmd+": лишнее")
        assert snapshot(p) == before
        p.keyboard.press("Escape")
        p.evaluate("SelfCare.open('diary')")
        rows = p.locator('[data-jd=row]').filter(has_text=diary)
        assert rows.count() == 1
        rows.click()
        assert diary in p.locator(".jd-detail").inner_text()
        date_label = p.evaluate("d=>new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',year:'numeric'}).format(new Date(d+'T12:00:00'))", yesterday)
        assert date_label in p.locator(".jd-detail .jd-date").inner_text()
        after = snapshot(p)
        keys = {k for k in base.keys() | after.keys() if base.get(k) != after.get(k)}
        assert keys == {today+" / заметка дня",today+" / заметка раздела "+key,
                        yesterday+" / дневник", yesterday+" / заметка дня"}, keys
        assert len(after[yesterday+" / дневник"]) == 1
        assert after[yesterday+" / дневник"][0]["text"] == diary
        ctx.close()
        browser.close()
        print("PASS: три адреса после открытия, текст, даты, две неоднозначности, три замка, шкалы/теги/счётчики.")


if __name__ == "__main__":
    run()
