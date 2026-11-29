"""Запуск из корня ветки: TZ=Europe/Moscow HAPPY_CHROME=/usr/bin/chromium python day-bot-review/glavnaya/progon.py.
Отдаёт файлы Day внутри браузера. И сайт, и сервер тестовых аккаунтов изолированы.
"""
import json
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts/browser"))
import common
from common import BACKEND, DAY_STORE, enter, launch, phone, sync_playwright

OUT = Path(os.environ.get("HAPPY_OUT","/tmp/day-home-review"))
ORIGIN = "https://example.invalid"
# Ожидания записаны до прогона. Имена и фразы придуманы для теста.
CASES = {
    "Лев":[
        ("Количество","Отметь ещё два стакана воды","Прибавить 2 к «Стаканам воды», всего 4."),
        ("Количество","Прибавь один кофе в счётчике","Прибавить 1 к «Кофе», всего 2. Тег не менять."),
        ("Количество","Вчера выпил два стакана воды","Добавить 2 вчера, не придумывать время."),
        ("Количество","Сегодня воды ещё не пил","Оставить прежние 2, не обнулять счётчик."),
        ("Количество","Выпил воды из бутылки","Спросить, сколько стаканов, если речь о счётчике."),
        ("Количество","Ещё один","Без предыдущей команды спросить, какой счётчик увеличить."),
        ("Количество или тег","Кофе после обеда","Спросить: поставить тег «Кофе» в обед или увеличить счётчик «Кофе»?"),
        ("Тег","В обед поставь тег «Кофе»","Отметить только обеденный тег «Кофе»."),
        ("Количество","Один стакан воды","Первая самостоятельная отправка: добавить стакан, всего 3."),
        ("Количество","Один стакан воды","Вторая самостоятельная отправка: ещё один стакан, всего 4."),
        ("Количество","Ещё один","После двух реплик о воде прибавить ещё 1 к тому же счётчику, всего 5."),
        ("Самочувствие","Сейчас нет сил","Создать одну текущую отметку энергии за сегодня."),
        ("Самочувствие","Вчера после обеда не было сил","Отметить нижнюю энергию за вчера в «Обеде»."),
    ],
    "Лида":[
        ("Длительность","До обеда поработала полтора часа","Добавить в «Работу» 90 минут. Точные часы человек не называл."),
        ("Длительность","Вчера работала с десяти до половины двенадцатого утра","Вчера → Работа, 90 минут, названный интервал 10:00–11:30."),
        ("Длительность","Поработала сорок минут, ой, тридцать пять","Одна прибавка к «Работе» на 35 минут."),
        ("Длительность","Ещё десять минут перерыва","Прибавить 10 минут к «Перерыву». Тег не менять."),
        ("Тег","В обед поставь галочку «Перерыв»","Поставить только обеденный тег «Перерыв»."),
        ("Длительность или тег","Сделала перерыв","Спросить: галочка или длительность? Для длительности уточнить минуты."),
        ("Длительность","Завтра собираюсь поработать минут сорок","Оставить записи прежними."),
        ("Длительность","Сегодня всего работала два часа","При прежних 50 минутах уточнить корректировку до 120. Не прибавлять 120 сверху."),
        ("Длительность","Сегодня работала","Уточнить, сколько времени заняла работа."),
        ("Заметка дня","Добавь в заметку дня: ключ лежит у соседки.","Дописать «ключ лежит у соседки.» к заметке дня, сохранив прежний текст."),
        ("Заметка раздела","В заметку к обеду добавь: дождь закончился.","Дописать дословно к заметке обеда, отдельно от заметки дня."),
        ("Заметка или шкала","В заметку дня запиши: после обеда совсем нет сил.","Дописать слова к заметке дня. Энергию не менять."),
        ("Заметка или тег","В заметку к обеду запиши: сделала перерыв.","Дописать слова к заметке обеда. Тег и счётчик не менять."),
    ],
}

def snapshot(page):
    return page.evaluate("""() => {
      const out={};
      for (const [date,d] of Object.entries(DB.days)) {
        function put(k,v) { if(v!==undefined && v!==null && v!=='' && !(Array.isArray(v)&&!v.length))out[date+' / '+k]=v; }
        for(const [k,v] of Object.entries(d.taps||{})) put('количество '+k,v);
        for(const [k,v] of Object.entries(d.cnt||{})) put('минуты '+k,v);
        for(const [k,v] of Object.entries(d.cntLog||{})) put('интервалы '+k,v);
        for(const [k,cp] of Object.entries(d.cp||{})){
          put('заметка раздела '+k,cp.note);
          for(const t of Object.keys(cp.tags||{})) if(cp.tags[t])put('тег '+k+' '+t,true);
          for(const m of DB.metrics)put('шкала '+k+' '+m.k,cp[m.k]);
        }
        put('заметка дня',d.note);
        put('Сейчас',(d.care?.checkins||[]).map(r=>({tags:r.tags,values:r.metricValues})));
        put('дневник',(DB.selfCare.entries||[]).filter(r=>r.date===date));
      }
      return out;
    }""")

def difference(before,after):
    return {k:[before.get(k),after.get(k)] for k in sorted(set(before)|set(after)) if before.get(k)!=after.get(k)}

def open_profile(browser,i,name):
    common.UID = f"00000000-0000-4000-8000-{101+i:012}"
    common.EMAIL = f"home-review-{i}@example.invalid"
    common.account["name"] = name
    ctx=phone(browser)
    def serve(route):
        url=route.request.url
        if url.startswith(BACKEND+"/"):
            route.fallback()
        elif url.startswith(ORIGIN+"/"):
            path=(ROOT/urlsplit(url).path.lstrip("/")).resolve()
            if path.is_file() and path.is_relative_to(ROOT):
                route.fulfill(path=path)
            else:
                route.fulfill(status=404,body="")
        else:
            route.abort()
    ctx.route("**/*",serve)
    page=ctx.new_page()
    page.set_default_timeout(5500)
    page.goto(ORIGIN+"/"+DAY_STORE+"index.html")
    assert enter(page,"day")
    assert page.evaluate("DayData.account.current().uid")==common.UID
    page.evaluate("""() => {
      DB.taps=[{k:'water',t:'Стаканы воды',step:1},{k:'coffee',t:'Кофе',step:1}];
      DB.counters=[{k:'work',t:'Работа',max:10},{k:'pause',t:'Перерыв',max:2}];
      DB.tags=['Кофе','Перерыв'];
      for(const s of DB.sections)s.tags=s.k==='pm'?DB.tags.slice():[];
      DB.selfCare.checkinSection.tags=[];
      saveNow();renderDay();
    }""")
    return ctx,page

def manual(page,name):
    checks=[]
    def click(sel):page.locator(sel).click()
    if name=='Лев':
        for k in ['water','water','coffee']:click(f'[data-tplus="{k}"]')
        assert page.evaluate("tapTotal(day(todayISO()),'water')")==2
        assert page.evaluate("tapTotal(day(todayISO()),'coffee')")==1
        click('[data-tplus="water"]')
        assert page.evaluate("tapTotal(day(todayISO()),'water')")==3
        click('[data-tminus="water"]')
        assert page.evaluate("tapTotal(day(todayISO()),'water')")==2
        assert page.evaluate("day(todayISO()).taps.water.length")==2
        date=page.evaluate("todayISO()")
        past=page.evaluate("()=>{const d=new Date();d.setDate(d.getDate()-1);return isoOf(d)}")
        page.locator('#dateBtn').fill(past)
        click('[data-tplus="water"]')
        assert page.evaluate("d=>DB.days[d].taps.water",past)==[{"n":1,"t":None}]
        click('[data-tminus="water"]')
        page.locator('#dateBtn').fill(date)
        checks.append("Нажатия по воде дали 2 → 3 → 2. Остались две отдельные записи. Вчерашний плюс был записан без времени и снят вчера. Сегодняшние числа сохранились.")
    else:
        bar=page.locator('[data-cnt="work"] .scrBar')
        width=bar.evaluate("el=>el.getBoundingClientRect().width")
        bar.click(position={"x":width*50/(12*60),"y":7})
        assert page.evaluate("cdr('work')")==50
        assert page.evaluate("cntLogOf(day(todayISO()),'work').length")==0
        click('[data-cnt="work"] [data-plus]')
        assert page.evaluate("cntVal(day(todayISO()),'work')")==50
        assert page.evaluate("cntLogOf(day(todayISO()),'work')[0].m")==50
        checks.append("Полоса «Работа» дала черновик на 50 минут. Плюс сохранил одну строку на 50 минут с автоматически поставленным временем.")
        page.locator('#note').fill('Велосипед в мастерской.')
        assert page.evaluate("day(todayISO()).note")=='Велосипед в мастерской.'
        click('#dayList [data-open="pm"]')
        page.locator('#wheelNote').fill('На обед приехала сестра.')
        page.wait_for_function("DB.days[todayISO()]?.cp?.pm?.note==='На обед приехала сестра.'")
        click('#cpGrip')
        page.locator('[data-screen="day"].on').wait_for()
        checks.append("С главной сохранена заметка дня и отдельно, через «Обед», заметка раздела. В аккаунте им соответствуют два разных поля.")
    return checks

def run():
    OUT.mkdir(parents=True,exist_ok=True)
    results=[]; native=[]
    with sync_playwright() as engine:
        browser=launch(engine)
        for i,(name,cases) in enumerate(CASES.items(),1):
            ctx,page=open_profile(browser,i,name)
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            native+=manual(page,name)
            assert page.evaluate("saveNow()")  # дождаться записи ручных нажатий и их штатных номеров
            page.get_by_role("button",name="Открыть чат дня").click()
            field=page.get_by_role("textbox",name="Сообщение")
            group_start=None
            for n,(theme,phrase,want) in enumerate(cases):
                before=snapshot(page)
                if group_start is None:group_start=before
                field.fill(phrase); field.press("Enter")
                answer=page.locator('.dc-thread .dc-msg:not(.dc-mine)').last.inner_text()
                delta=difference(before,snapshot(page))
                results.append(dict(person=name,theme=theme,phrase=phrase,want=want,answer=answer,delta=delta))
                if (name,n) in [('Лев',6),('Лида',5)]:
                    page.locator('#toast.on').wait_for(state='hidden')
                    page.screenshot(path=OUT/f'{i}-vybor.png')
                # Одно нажатие «Отменить» убирает только фактический результат этой реплики.
                if name=='Лев' and n in (8,9):
                    continue
                undo=page.get_by_role("button",name="Отменить",exact=True)
                for _ in range(undo.count()):
                    undo.last.click()
                assert not difference(group_start,snapshot(page)), (phrase, "отмена")
                group_start=None
                page.get_by_role("button",name="Очистить переписку").click()
            assert not errors, errors
            ctx.close()
        browser.close()
    (OUT/'results.json').write_text(json.dumps(dict(manual=native,cases=results),ensure_ascii=False,indent=2))
    print(*native,sep='\n')
    for r in results:print(r['phrase'],'→',r['answer'].replace('\n',' · '),list(r['delta']))
if __name__=='__main__':run()
