"""«Связи» Day на странице приложения. Ответы берём у того же слоя на вымышленном дневнике Милы.
Контекст без касаний, чтобы проверить и сам файл CSV. Ширина окна как на телефоне."""
from common import *

checks, errors, out = [], [], {"buttons": {}}
ALL, MONTH = {"kind": "all"}, {"kind": "last", "n": 30}
SCREEN = '[data-screen="links"]'


def check(title, ok):
    checks.append((title, bool(ok)))


def inspect(state):
    """Читаем весь экран, включая тексты ещё не раскрытых карточек и доступные названия."""
    problems = page.locator(SCREEN).evaluate(r"""el => {
        const text = [el.textContent, ...Array.from(el.querySelectorAll('[aria-label]'), b=>b.ariaLabel)].join(' ');
        return text.match(/влия|помога|меша|из-за|сильная связь|слабая связь/gi) || [];
    }""")
    if problems:
        out.setdefault("words", {})[state] = problems
    check(state + " — без слов о причине и силе связи", not problems)


def open_links(spec, period=ALL):
    page.evaluate("v=>{LK.open(v);go('links')}", {**spec, "period": period})


def pair(spec, period=ALL):
    return page.evaluate("([o,p])=>expected.answers.pair(o.fid,o.mk,o.sk,p)", [spec, period])


def summary(p):
    lines = [p["none"]] if p["none"] else ([p["total"]] if p["total"] else []) + p["lines"] + [p["days"]["line"]]
    return (page.text_content("#lkTitle") == p["title"] and
            page.locator("#lkStory > p").all_text_contents() == lines and
            page.locator("#lkStory .lkWarn > div").all_text_contents() == list(filter(None, [p["warn"], p["med"]])))


def check_stats(name, download=False):
    check(name + " — кнопки в закрытой статистике нет", not page.is_visible("#lkTable"))
    page.click("#lkStats summary")
    check(name + " — кнопка и подпись из слоя", page.is_visible("#lkTable") and
          page.text_content("#lkTable") == texts["tableBtn"] and page.text_content("#lkTableNote") == texts["tableNote"])
    rows = page.evaluate("""P=>{
        const A=expected.answers, val=id=>document.getElementById(id).value, mode=val('lkMode');
        const fid=val('lkFeat'),mk=val('lkMetric'),sk=val('lkSec');
        const stats=mode==='pair'?A.pairStats(fid,mk,sk,P):A.listStats(mode==='in'?{mk,sk}:{fid},P);
        return {data:stats.blocks.flatMap(b=>b.rows),notes:stats.notes};
    }""", ALL)
    check(name + " — строки статистики и пояснения", page.locator("#lkStatsBody dl div").evaluate_all(
        """rs=>rs.map(r=>[r.querySelector('dt').textContent,r.querySelector('dd').firstChild.textContent,
            ...[...r.querySelectorAll('small')].map(t=>t.textContent)])"""
    ) == rows["data"] and page.locator("#lkStatsBody > p:not(.lkStatSub)").all_text_contents() == rows["notes"])
    if download:
        want = page.evaluate("""P=>{const t=dayLinks().answers.table(P);
            return {file:t.file, csv:DayLinksAnswers.csv(t.rows)}}""", ALL)
        with page.expect_download() as event:
            page.click("#lkTable")
        file = event.value
        check("Файл скачан, показано сообщение", page.is_visible("#toast.on") and
              page.text_content("#toast") == "Файл скачан в «Загрузки»")
        check("Имя и все байты CSV, включая BOM и переводы строк", file.suggested_filename == want["file"] and
              file.path().read_bytes() == want["csv"].encode("utf-8"))
        out["file"] = file.suggested_filename
    inspect(name + ", статистика")
    page.click("#lkStats summary")


def check_list(name, spec, v):
    open_links(spec)
    bars = page.locator("#lkLists .lkBCol")
    check(name + " — заголовок и ход", page.text_content("#lkTitle") == v["title"] and page.text_content("#lkSum") == v["head"])
    check(name + " — все столбики в порядке слоя", bars.evaluate_all(
        "bs=>bs.map(b=>[b.dataset.bar,b.ariaLabel,[...b.querySelectorAll('.lkBLab>*')].map(t=>t.textContent)])"
    ) == [[b["id"], b["aria"], b["label"]] for b in v["bars"]])
    check(name + " — предупреждение", page.locator("#lkLists .lkWarn > div").all_text_contents() ==
          list(filter(None, [v["warn"], v["med"]])))
    check(name + " — первый столбик", page.text_content("#lkBTxt p") == v["bars"][0]["text"])
    inspect(name)
    bars.nth(1).click()
    item = v["bars"][1]
    check(name + " — второй столбик", page.text_content("#lkBTxt b") == item["title"] and
          page.text_content("#lkBTxt p") == item["text"])
    inspect(name + ", второй столбик")
    page.click("#lkBTxt .lkShow")
    check(name + " — «Подробнее» открывает пару", summary(pair(item["open"])) and page.is_visible("#lkBack"))
    inspect(name + ", пара из столбика")
    page.click("#lkBack")
    check(name + " — возврат к выбранному столбику", page.text_content("#lkTitle") == v["title"] and
          page.locator(".lkBCol.on").get_attribute("data-bar") == item["id"] and page.text_content("#lkBTxt p") == item["text"]
          and page.locator(".lkBCol.on").evaluate("""b=>{const r=b.getBoundingClientRect(),s=b.closest('.lkBScroll').getBoundingClientRect();
              return r.left>=s.left && r.right<=s.right}"""))
    first = v["periods"][0]["items"][0]
    button = page.locator("#lkLists .flatBox button").first
    check(name + " — название в группе", button.text_content() == first.get("t", first.get("name")))
    button.click()
    check(name + " — пара из «По периодам»", summary(pair(first["open"])) and page.is_visible("#lkBack") and
          page.input_value("#lkScope") == first["open"]["sk"])
    inspect(name + ", пара из группы")
    page.click("#lkBack")
    check_stats(name, download=spec["view"] == "scale")


def check_buttons(spec):
    open_links(spec)
    p = pair(spec)
    kind, chips = p["chart"]["kind"], p["chart"]["chips"]
    check(kind + " — «В общем», подпись графика", summary(p) and
          page.get_attribute("#lkChart svg", "aria-label") == p["title"] + " " + p["when"])
    check(kind + " — количество, порядок и полные слова кнопок",
          page.locator("#lkFreq button").evaluate_all("bs=>bs.map(b=>b.ariaLabel)") == chips)
    out["buttons"][kind] = {"chips": chips}
    for width in (390, 360, 320):
        page.set_viewport_size({"width": width, "height": 844})
        page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
        overflow = page.locator("#lkFreq button").evaluate_all("bs=>bs.map(b=>b.scrollWidth-b.clientWidth)")
        out["buttons"][kind][width] = overflow
        # У «1 ч 35 мин» на 320 известна нехватка места. Время по решению Астамура не сокращается.
        if kind == "tag" or width != 320:
            check(kind + " — кнопки в " + str(width) + " px", len(overflow) == len(chips) and max(overflow) <= 0)
        inspect(kind + ", " + str(width))
    page.set_viewport_size({"width": 393, "height": 852})
    return p


def bot(phrase):
    """Вопрос боту о «Связях» тем же путём, что в чате: разбор фразы, потом ответ слоя."""
    return page.evaluate("""p=>{const L=dayLinks();
        const q=DayLinksSpeech.read(p,{words:DayScaleWords,ctx:null,today:todayISO(),sections:DB.sections,
            scales:()=>L.data.metrics,marks:()=>L.data.marks(),stated:()=>null});
        return q?L.answers.answer(q,null).lines:null}""", phrase)


def tag_card(si, name):
    """Карточка тега из «Настроек → Разделы»: открыть раздел и нажать карандаш у тега."""
    page.evaluate("()=>{go('sections')}")
    i = page.evaluate("([si,n])=>settingsSection(si).tags.indexOf(n)", [si, name])
    if not page.is_visible('[data-ren="t%d:%d"]' % (si, i)):
        page.click('.secRow[data-sec="%s"] .nm' % page.evaluate("si=>settingsSection(si).k", si))
    page.click('[data-ren="t%d:%d"]' % (si, i))
    page.wait_for_selector("#edMedRow", state="visible")


def check_med_switch():
    """«Лекарство или лечение» у тега (Астамур, 17.12.2026): сам включается по названию, пока его не трогали;
    выключенный человеком больше не включается сам, и после переименования тоже."""
    si = page.evaluate("()=>DB.sections.findIndex(s=>(s.tags||[]).includes('Третиноин'))")
    tag_card(si, "Третиноин")
    check("Переключатель у тега Милы включён", page.is_checked("#edMed") and
          page.text_content("#edMedRow label") == "Лекарство или лечение")
    check("Пояснение скрыто, пока не нажали «i»", not page.is_visible("#edMedTip"))
    page.click("#edMedTipBtn")
    check("«i» открывает подсказку и не трогает переключатель", page.is_visible("#edMedTip") and page.is_checked("#edMed")
          and page.get_attribute("#edMedTipBtn", "aria-expanded") == "true")
    page.click("#edMedTip")
    check("Нажатие на подсказку закрывает её", not page.is_visible("#edMedTip"))
    page.click("#edMedTipBtn")
    page.click("#edWrap h3", force=True)
    check("Нажатие в карточке закрывает подсказку", not page.is_visible("#edMedTip") and page.is_checked("#edMed"))
    check("Бот: «помогает ли третиноин» — про врача", bot("помогает ли третиноин") == [texts["medNo"]])
    page.click("#edMed")
    page.press("#edName", "Enter")
    check("Выключил — записано «нет»", page.evaluate("()=>DB.tagMed['Третиноин']===false&&!tagMedOf('Третиноин')"))
    lines = bot("помогает ли третиноин")
    check("Бот после выключения показывает записи", lines and lines[0] == texts["noHelps"] and texts["medNo"] not in lines)
    tag_card(si, "Третиноин")
    page.fill("#edName", "Таблетки третиноин")
    check("Выключенный не включается от нового названия", not page.is_checked("#edMed"))
    page.press("#edName", "Enter")
    check("После переименования выбор тот же", page.evaluate("""()=>DB.tagMed['Таблетки третиноин']===false
        &&!('Третиноин' in DB.tagMed)&&!tagMedOf('Таблетки третиноин')"""))
    page.evaluate("()=>{go('sections')}")
    page.click('[data-addtg="%d"]' % si)
    page.wait_for_selector("#edMedRow", state="visible")
    check("Новый тег: выключен, пока названия нет", not page.is_checked("#edMed"))
    page.fill("#edName", "Капли для глаз")
    check("Новый тег: включился по названию", page.is_checked("#edMed"))
    page.press("#edName", "Enter")
    check("Сам включённый не записан, решает словарь", page.evaluate("()=>!('Капли для глаз' in DB.tagMed)&&tagMedOf('Капли для глаз')"))
    page.evaluate("()=>{go('sections')}")
    page.click('[data-addtg="%d"]' % si)
    page.fill("#edName", "Крем на ночь")
    check("Обычное название — выключен", not page.is_checked("#edMed"))
    page.click("#edMed")
    page.press("#edName", "Enter")
    check("Включил сам — записано «да»", page.evaluate("()=>DB.tagMed['Крем на ночь']===true"))
    page.evaluate("()=>{go('sections')}")
    page.click('[data-ren="S%d"]' % si)
    page.wait_for_selector("#edWrap.on")
    check("Карточка раздела без переключателя", not page.is_visible("#edMedRow"))
    page.evaluate("()=>closeCard()")
    page.evaluate("()=>{go('day')}")
    out["med"] = page.evaluate("()=>DB.tagMed")


with sync_playwright() as pw:
    browser = launch(pw)
    ctx = browser.new_context(viewport={"width": 393, "height": 852}, locale="ru-RU", timezone_id="Europe/Moscow",
                              has_touch=False, accept_downloads=True)
    ctx.route(BACKEND + "/**", lambda route, request: handle(route, request, "A"))
    ctx.add_init_script(GUEST)
    libraries(ctx)
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)[:500]))
    page.goto(BASE + DAY + "index.html")
    check("Вход в Day", enter(page, "day"))
    texts = page.evaluate("()=>DayLinksAnswers.TEXT")
    # Главная при открытии создаёт пустой объект сегодняшнего дня. Для случая D.N === 0 убираем и его.
    page.evaluate("()=>{DB.days={}; go('links')}")
    check("Нет дней", page.text_content("#lkSum") == texts["screenNoRecords"] and
          all(not page.is_visible(s) for s in ["#lkFilters", "#lkPair", "#lkStats", "#lkHow"]))
    inspect("Нет дней")
    page.evaluate("""async()=>{go('day');window.HAPPY_LAB=true;await DaySampleMila.fill();
        window.expected=dayLinks()}""")
    # Выбираем оба списка с несколькими столбиками и переходом из группы.
    scale, mark = page.evaluate("""P=>{
        const {answers:A,data:D}=expected;
        const scales=D.metrics.flatMap(m=>D.scopes(m.k).map(s=>({view:'scale',mk:m.k,sk:s.sk})));
        const marks=D.marks().map(f=>({view:'mark',fid:f.id}));
        const best=(list,answer)=>list.map(o=>[o,answer(o)]).filter(([,v])=>v.periods.length&&v.bars.length>=2)
            .sort((a,b)=>b[1].bars.length-a[1].bars.length)[0];
        return [best(scales,o=>A.byScale(o.mk,o.sk,P)),best(marks,o=>A.byMark(o.fid,P))];
    }""", ALL)
    check_list("По шкале", *scale)
    check("Справка закрыта", page.is_visible("#lkHow") and not page.is_visible("#lkHowBody"))
    page.click("#lkHow summary")
    check("Абзацы справки из слоя", page.locator("#lkHowBody p").all_text_contents() == texts["how"])
    inspect("Справка")
    page.click("#lkHow summary")
    page.select_option("#lkPeriod", "30")
    month = page.evaluate("([s,p])=>expected.answers.byScale(s.mk,s.sk,p)", [scale[0], MONTH])
    check("Месяц по шкале", page.text_content("#lkSum") == month["head"])
    inspect("Месяц")
    check_list("По отметке", *mark)
    # В примере Милы у «Сухости» днём есть и четыре кнопки частоты, и четыре времени.
    choices = page.evaluate("""P=>{
        const {answers:A,data:D}=expected, marks=D.marks(), mk='mDry', sk='sMilaDay';
        const opts=marks.map(f=>({view:'pair',fid:f.id,mk,sk}));
        const chart=o=>A.pair(o.fid,mk,sk,P).chart;
        const best=kind=>opts.filter(o=>chart(o)?.kind===kind)
            .sort((a,b)=>chart(b).chips.length-chart(a).chips.length || Number(b.fid==='t:Третиноин')-Number(a.fid==='t:Третиноин'))[0];
        const missing=opts.find(o=>o.fid.startsWith('t:') && A.pair(o.fid,mk,sk,{kind:'last',n:14}).none);
        return {tag:best('tag'),cnt:best('cnt'),missing};
    }""", ALL)
    p = check_buttons(choices["tag"])
    check_stats("Пара")
    page.click("#lkHist summary")
    check("История — даты, слова и текст из слоя", page.locator("#lkHist .lkItem").evaluate_all(
        """items=>items.map(e=>['i','b','p:nth-child(2)'].map(s=>e.querySelector(s).textContent))"""
    ) == [[h["dates"], h["word"], h["text"]] for h in p["history"]])
    page.locator("#lkHist .lkShow").first.click()
    check("Приближение в истории и выбор частоты", page.is_visible("#lkReset") and
          page.get_attribute("#lkFreq .on", "aria-label") == p["history"][0]["word"])
    inspect("Приближение")
    page.click("#lkReset")
    page.select_option("#lkView", "line")
    c = p["chart"]
    check("Весь период, точки дневной линии", not page.is_visible("#lkReset") and
          page.locator("#lkChart circle").count() == sum(x is not None for x in c["y"][c["a"]:c["b"] + 1]))
    inspect("Линия")
    page.select_option("#lkView", "steps")
    check_buttons(choices["cnt"])
    for spec, period in [(choices["missing"], {"kind": "last", "n": 14}),
                         ({**choices["cnt"], "fid": "c:emptyBreak"}, ALL)]:
        if spec["fid"] == "c:emptyBreak":
            page.evaluate("""()=>{DB.counters.push({k:'emptyBreak',t:'Кофе-брейк',max:1});window.expected=dayLinks()}""")
        open_links(spec, period)
        p = pair(spec, period)
        check(spec["fid"] + " — одна строка, без графика и статистики", p["none"] and summary(p) and
              page.is_visible("#lkHow") and not page.is_visible("#lkPeriodicity") and not page.is_visible("#lkStats"))
        inspect(spec["fid"])
    fid = choices["missing"]["fid"]
    short = {"kind": "last", "n": 14}
    open_links({"view": "mark", "fid": fid}, short)
    absent = page.evaluate("([id,p])=>expected.answers.byMark(id,p)", [fid, short])
    check("Отметки за две недели нет и в списке", absent["none"] and page.text_content("#lkSum") == absent["head"]
          and not page.text_content("#lkLists") and page.is_visible("#lkHow") and not page.is_visible("#lkStats"))
    inspect("Список без отметки")
    tag = choices["tag"]
    open_links(tag, MONTH)
    check("Бот открывает ту же пару за месяц", page.input_value("#lkMode") == "pair" and
          page.input_value("#lkPeriod") == "30" and page.input_value("#lkScope") == tag["sk"] and
          not page.is_visible("#lkBack") and summary(pair(tag, MONTH)))
    inspect("Из бота")
    check_med_switch()

    # Синтетическая группа из семи отметок. Первые 6 недель отметок нет, потом они стоят через день.
    # Последняя запись была 10 дней назад, поэтому последние 30 дней не совпадают с 30 днями дневника.
    group, dates = page.evaluate("""P=>{
        const dates=expected.data.dates.slice(-100,-10);
        DB.days={};DB.taps=[];DB.mealLink=null;DB.counters=[];
        DB.tags=['Прогулка','Лекарство','Чтение','Плавание','Разминка','Растяжка','Занятие <дома> с очень длинным названием без сокращений'];
        DB.sections=[{k:'wake',t:'Утро',scales:['mDry'],tags:DB.tags}];
        dates.forEach((d,i)=>{
            const on=i>=42&&i%2===0;
            DB.days[d]={cp:{wake:{mDry:on?5:(i>=42?3:1),tags:on?Object.fromEntries(DB.tags.map(t=>[t,true])):{}}}};
        });
        window.expected=dayLinks();
        return [expected.answers.byScale('mDry','wake',P),dates];
    }""", ALL)
    open_links({"view": "scale", "mk": "mDry", "sk": "wake"})
    items = group["periods"][0]["items"]
    names = page.locator("#lkLists [data-item]")
    check("Четыре имени до раскрытия", len(items) > 5 and names.all_text_contents() == [x["name"] for x in items[:4]])
    check("Число скрытых имён", page.text_content("#lkLists [data-more]") == "и ещё " + str(len(items)-4))
    page.click("#lkLists [data-more]")
    check("Все имена после раскрытия", names.all_text_contents() == [x["name"] for x in items] and
          not page.is_visible("#lkLists [data-more]"))
    check("Вторая строка про лечение в списке", group["med"] and
          page.locator("#lkLists .lkWarn > div").all_text_contents() == [group["warn"], group["med"]])
    check("Длинные названия на 393 px без обрезки", page.locator(SCREEN).evaluate("""el=>
        [el,...el.querySelectorAll('#lkLists .card,.lkBLab,.lkShow')].every(e=>e.scrollWidth<=e.clientWidth)"""))
    inspect("Раскрытая группа")
    names.last.click()
    check("Переход из раскрытой группы", summary(pair(items[-1]["open"])))
    check("Название в фильтре помещается", page.locator("#lkFeatTxt").evaluate("e=>e.scrollWidth<=e.clientWidth"))
    page.click("#lkBack")
    names.nth(1).click()
    check("Вторая строка про лечение в паре", summary(pair(items[1]["open"])) and
          page.locator("#lkStory .lkWarn > div").last.text_content() == group["med"])
    inspect("Лечение")
    page.select_option("#lkMode", "in")
    check("Смена вопроса убирает возврат", not page.is_visible("#lkBack"))
    page.select_option("#lkPeriod", "30")
    check("Месяц до сегодня при пропуске в конце", page.text_content("#lkSum") ==
          page.evaluate("p=>expected.answers.byScale('mDry','wake',p).head", MONTH))
    page.select_option("#lkPeriod", "custom")
    page.fill("#lkFrom", dates[-1])
    page.fill("#lkTo", dates[20])
    check("Даты в обратном порядке", page.text_content("#lkSum") == page.evaluate(
        "p=>expected.answers.byScale('mDry','wake',p).head", {"kind": "dates", "from": dates[20], "to": dates[-1]}))
    inspect("Свой период")
    today = page.evaluate("()=>expected.data.today")
    for begin in (dates[-1], today):
        period = {"kind": "dates", "from": begin, "to": begin}
        open_links({"view": "scale", "mk": "mDry", "sk": "wake"}, period)
        v = page.evaluate("p=>expected.answers.byScale('mDry','wake',p)", period)
        check("Один день " + begin, page.text_content("#lkSum") == v["head"] and
              page.text_content("#lkLists") == (v["empty"] or "") and page.is_visible("#lkHow") and
              page.is_visible("#lkStats") == (not v["none"]))
        inspect("Один день " + begin)
    empty = page.evaluate("""P=>{DB.tags=[];DB.sections[0].tags=[];
        openLinks({view:'pair',mk:'mDry',sk:'wake',fid:'t:Чтение'});
        return dayLinks().answers.byScale('mDry','wake',P)}""", ALL)
    check("Нет отметок — ход шкалы и одна карточка", page.input_value("#lkMode") == "in" and
          page.text_content("#lkSum") == empty["head"] and page.text_content("#lkLists") == empty["empty"] and
          page.is_visible("#lkHow") and not page.is_visible("#lkStats"))
    inspect("Нет отметок")
    page.evaluate("()=>{DB.metrics=[];renderLinks()}")
    check("Нет шкал", page.text_content("#lkSum") == texts["screenNoScales"] and
          not page.is_visible("#lkFilters") and not page.is_visible("#lkStats"))
    inspect("Нет шкал")
    out["errors"] = errors
    check("Нет ошибок страницы", not errors)
    browser.close()

sys.exit(finish("day_links", out, checks))
