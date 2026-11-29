"""Счётчики Day через форму чата. Все данные и соседнее приложение вымышлены."""
from pathlib import Path
from common import BASE, DAY_STORE, EMAIL, OUT, PW, enter, launch, phone, stand_in, stand_in_route, sync_playwright


def run():
    with sync_playwright() as engine:
        browser = launch(engine)
        ctx = phone(browser)
        stand_in_route(ctx)
        page = ctx.new_page()
        page.set_default_timeout(8000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(BASE + DAY_STORE)
        assert enter(page, "day")
        today, yesterday = page.evaluate("""() => {
          DB.taps=[{k:'water',t:'Стаканы воды',step:5},{k:'coffee',t:'Кофе',step:1},
                   {k:'page',t:'Страницы книги',step:1}];
          DB.sections.forEach(s=>s.tags=s.k==='pm'?['Кофе']:[]);
          DB.selfCare.checkinSection.tags=[];
          day(todayISO()).taps={water:[{n:1,t:'08:00'},{n:1,t:'09:15'}]};
          saveNow();renderDay();
          const d=new Date();d.setDate(d.getDate()-1);return [todayISO(),isoOf(d)];
        }""")
        field = page.get_by_role("textbox", name="Сообщение")
        replies = page.locator(".dc-thread .dc-msg:not(.dc-mine)")
        choices = page.locator(".dc-thread [data-choice]:enabled")

        def send(text):
            field.fill(text)
            field.press("Enter")

        def button(name):
            return page.locator(".dc-thread").get_by_role("button", name=name, exact=True)

        def total(key, date=today):
            return page.evaluate("([k,d])=>tapTotal(DB.days[d],k)", [key,date])

        def clear():
            page.get_by_role("button",name="Очистить переписку").click()

        def screenshot(filename):
            page.locator("#toast.on").wait_for(state="hidden")
            rect = page.locator("#day-chat").bounding_box()
            assert abs(rect["x"]) < 1 and abs(rect["y"]) < 1, rect
            page.screenshot(path=str(Path(OUT)/filename),animations="disabled")

        page.get_by_role("button",name="Открыть чат дня").click()
        send("Отметь ещё два стакана воды")
        assert "стало 4" in replies.last.inner_text() and total("water") == 4
        screenshot("quantity-saved.png")
        # Тот же submit при уже очищенном поле, до и после других действий.
        page.locator("#day-chat form").evaluate("f=>{f.requestSubmit();f.requestSubmit()}")
        assert total("water") == 4
        send("Ещё один")
        assert total("water") == 5
        send("Один стакан воды")
        send("Один стакан воды")
        assert total("water") == 7
        page.evaluate("()=>{tapAdd('water');saveNow()}")  # отдельное, более позднее ручное нажатие
        manual_id = page.evaluate("day(todayISO()).taps.water.at(-1).id")
        button("Отменить").first.click()
        assert total("water") == 6
        assert page.evaluate("day(todayISO()).taps.water.at(-1).id") == manual_id
        clear()

        send("Ещё один")
        assert sorted(choices.all_text_contents()) == sorted(["Стаканы воды","Кофе","Страницы книги"])
        button("Кофе").click()
        assert total("coffee") == 1
        clear()
        send("Кофе после обеда")
        assert total("coffee") == 1 and not page.evaluate("!!day(todayISO()).cp.pm?.tags?.['Кофе']")
        assert set(choices.all_text_contents()) == {"Поставить тег","Прибавить к счётчику"}
        screenshot("quantity-choice.png")
        button("Поставить тег").click()
        assert total("coffee") == 1 and page.evaluate("day(todayISO()).cp.pm.tags['Кофе']")
        clear()
        send("После обеда отметь кофе")
        stale = button("Прибавить к счётчику")
        stale.evaluate("b=>{b.click();b.click()}")
        assert total("coffee") == 2 and page.evaluate("day(todayISO()).cp.pm.tags['Кофе']")
        send("Прибавь один кофе в счётчике")
        assert total("coffee") == 3
        send("Кофе сегодня уже три")
        assert total("coffee") == 3 and "сейчас 3" in replies.last.inner_text()
        clear()

        send("Вчера выпил два стакана воды")
        page.evaluate("d=>{day(d).locked=true;saveNow()}",today)
        send("Ещё один")
        page.evaluate("d=>{delete day(d).locked;saveNow()}",today)
        assert total("water",yesterday) == 3 and total("water") == 6
        assert page.evaluate("d=>DB.days[d].taps.water.every(r=>r.t===null)",yesterday)
        send("Сегодня ещё один")
        assert total("water",yesterday) == 3 and total("water") == 7
        clear()
        send("Выпил воды из бутылки")
        assert total("water") == 7 and "Сколько" in replies.last.inner_text()
        send("Четыре стакана")
        assert total("water") == 11
        send("Вчера прочитал три страницы книги")
        assert total("page",yesterday) == 3
        clear()
        send("Плюс два стакана воды")
        assert total("water") == 13
        page.evaluate("()=>{tapUndo('water');saveNow()}")
        button("Отменить").click()
        assert total("water") == 12 and "уже изменилось" in replies.last.inner_text()
        clear()
        for text in ["Завтра выпью два стакана воды","Сегодня воды ещё не пил","Кофе 200 г",
                     "Добавь в заметку дня: плюс стакан воды","Прибавь 1,5 стакана воды",
                     "Не прибавляй кофе","Она выпила два стакана воды"]:
            send(text)
            assert total("water") == 12 and total("coffee") == 3, text
        page.evaluate("d=>{day(d).locked=true;saveNow()}",yesterday)
        send("Вчера ещё два стакана воды")
        assert total("water",yesterday) == 3 and "закрыт" in replies.last.inner_text()
        clear()

        # На личной главной сначала только кофе с молоком, потом несколько напитков.
        page.evaluate("()=>{DB.taps.find(c=>c.k==='coffee').t='Кофе с молоком';saveNow();renderDay()}")
        coffee_before = total("coffee")
        send("Запиши три кофе")
        assert total("coffee") == coffee_before + 3
        button("Отменить").click()
        clear()
        page.evaluate("""()=>{DB.taps.push({k:'plain',t:'Кофе'},{k:'us',t:'Американо'},
            {k:'cup',t:'Чашка кофе'},{k:'other',t:'Перерыв на кофе'});saveNow();renderDay()}""")
        send("Запиши три кофе")
        assert set(choices.all_text_contents()) == {"Кофе с молоком","Кофе","Американо","Чашка кофе"}
        assert total("coffee")==coffee_before and total("plain")==total("us")==total("cup")==0
        screenshot("coffee-choices.png")
        button("Американо").click()
        assert total("us")==3 and total("coffee")==coffee_before
        clear()
        send("Прибавь три к счётчику «Кофе»")
        assert total("plain")==3 and total("us")==3
        send("Запиши три чашки кофе")
        assert total("cup")==3 and total("plain")==3
        clear()
        send("Запиши три капучино")
        assert "Пропустить" in choices.all_text_contents()
        button("Пропустить").click()
        assert total("coffee")==coffee_before and total("us")==3 and total("cup")==3
        clear()

        # Стандартный документ Meal с одной порцией. В него пишет только имитатор Meal.
        meal = stand_in(ctx, ["meal",["foods"],{},{"meal/foods":1}])
        meal.evaluate("([e,p])=>T.account.signIn(e,p)", [EMAIL,PW])
        assert meal.evaluate("async()=>{T.store.close();return T.boot('meal',['foods'],{},{'meal/foods':1})}")
        assert meal.evaluate("""()=>T.put('foods','pear',{title:'Порция груши',fid:'pear',q:2,u:'шт',g:240,
           food:{id:'pear',n:'Груша'},targets:{day:true}})""") == "ok"
        page.wait_for_function("DB.taps.some(c=>c.k==='meal-pear')",timeout=25000)
        before = page.evaluate("DayData.store.doc(HappyFood.TAPS_NAME).all()")
        send("Прибавь две порции груши")
        page.wait_for_function("tapTotal(DB.days[todayISO()],'meal-pear')===2")
        assert "стало 2" in replies.last.inner_text()
        shared = page.evaluate("DayData.store.doc(HappyFood.TAPS_NAME).all()")
        assert len(shared) == len(before) + 2
        assert all(r["value"]["item"]["g"]==240 and r["value"]["item"]["q"]==2
                   for r in shared if r["value"].get("cid")=="pear")
        page.evaluate("tapAdd('meal-pear')")
        assert total("meal-pear") == 3
        button("Отменить").click()
        page.wait_for_function("tapTotal(DB.days[todayISO()],'meal-pear')===1")
        assert len(page.evaluate("DayData.store.doc(HappyFood.TAPS_NAME).all()")) == len(before) + 1
        assert not page.evaluate("DayDocs.NAMES.some(n=>JSON.stringify(DayData.store.doc(n).all()).includes('meal-pear'))")
        # Та же фраза при нуле, одном и двух видимых счётчиках воды из Meal.
        page.evaluate("""d=>{delete day(d).locked;DB.taps.find(c=>c.k==='water').t='Другой счётчик';saveNow();renderDay()}""",yesterday)
        clear()
        def food_events():
            return page.evaluate("DayData.store.doc(HappyFood.TAPS_NAME).all().sort((a,b)=>a.id.localeCompare(b.id))")

        initial = food_events()
        send("Вчера пил воду")
        assert "нет счётчика воды" in replies.last.inner_text() and food_events() == initial
        for cid, title, portion in [("glass","Стаканы воды",200),("bottle","Бутылки воды",500)]:
            assert meal.evaluate("""([id,title,q])=>T.put('foods',id,{title,fid:'water',q,u:'мл',g:q,
                food:{id:'water',n:'Вода'},targets:{day:true}})""",[cid,title,portion]) == "ok"
            page.wait_for_function("id=>DB.taps.some(c=>c.mealCounterId===id)",arg=cid,timeout=25000)
            clear()
            send("Вчера пил воду")
            if cid == "glass":
                assert "Сколько стаканов" in replies.last.inner_text()
            else:
                assert {"Стаканы воды","Бутылки воды"} <= set(choices.all_text_contents())
            assert food_events() == initial
            send("Два стакана воды" if cid == "glass" else "Две бутылки")
            button("Отменить").wait_for()
            created = [r["value"] for r in food_events() if r["id"] not in {old["id"] for old in initial}]
            assert len(created) == 2 and total("meal-"+cid,yesterday) == 2 and total("meal-"+cid,today) == 0
            assert all(r["cid"] == cid and r["date"] == yesterday and r["item"]["q"] == portion
                       and r["item"]["u"] == "мл" and r["item"]["t"] is None for r in created)
            button("Отменить").click()
            page.wait_for_function("n=>DayData.store.doc(HappyFood.TAPS_NAME).all().length===n",arg=len(initial))
            assert food_events() == initial
        page.reload()
        page.wait_for_function("typeof DayData!=='undefined' && DayData.signedIn() && DB.taps.some(c=>c.k==='water')")
        assert total("water") == 12 and total("page",yesterday) == 3
        assert not errors, errors
        ctx.close()
        browser.close()
        print("Day: количество, выбор тега, дата, единицы, повторы, отмена, порция Meal и повторный вход прошли.")


if __name__ == "__main__":
    run()
