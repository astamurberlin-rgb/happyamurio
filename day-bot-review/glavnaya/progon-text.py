"""Текст чата через обычные экраны Day. Сервер и аккаунт вымышленные."""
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

        today, yesterday = p.evaluate("""() => {
            const previous = new Date();
            previous.setDate(previous.getDate() - 1);
            return [todayISO(), isoOf(previous)];
        }""")
        key = p.evaluate("DB.sections.find(s=>s.t==='Вечер').k")
        row = p.locator(f'#dayList [data-open="{key}"]')
        p.locator("#note").fill("Прежняя строка.")
        row.click()
        p.locator("#wheelNote").fill("Прежний вечер.")
        p.locator("#cpGrip").click()
        p.wait_for_function("saveNow()")
        base = snapshot(p)
        chat.click()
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
        assert p.locator("#wheelNote").input_value() == "Прежний вечер.\n"+section+"\nКонец."
        p.locator("#cpGrip").click()
        p.locator("#dateBtn").fill(yesterday)
        assert p.locator("#note").input_value() == "Архив."
        p.locator("#lockBtn").click()
        chat.click()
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
