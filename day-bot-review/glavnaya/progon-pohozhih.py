"""Проверка выбора счётчика на синтетических данных. Ответы и изменения печатаются в JSON."""
import json
from progon import open_profile, snapshot, difference, launch, sync_playwright

# Имя, настройки, реплика, ожидаемый результат, кнопка для продолжения вопроса.
CASES = [
    ("Чай", ["Чай с лимоном"], "Запиши два чая", "+2 Чай с лимоном", ""),
    ("Чай", ["Чай","Чай с лимоном","Перерыв на чай"], "Запиши два чая", "Выбор напитка → +2 Чай с лимоном", "Чай с лимоном"),
    ("Чай", ["Чай","Облепиховый чай"], "Запиши два чая", "Выбор напитка", ""),
    ("Чай", ["Чай","Облепиховый чай"], "Прибавь два к счётчику «Чай»", "+2 Чай", ""),
    ("Чай", ["Чай","Облепиховый чай"], "Облепиховый чай завтра выпью", "Записи прежние", ""),
    ("Вода", ["Стаканы воды","Бутылки воды"], "Вчера выпил два стакана воды", "Вчера +2 Стаканы воды", ""),
    ("Вода", ["Стаканы воды","Бутылки воды"], "Выпил воды", "Выбор единицы, затем количества", ""),
    ("Вода", ["Стаканы воды"], "Выпил воды из бутылки", "Уточнить количество стаканов", ""),
    ("Привычки", ["Набросок","Набросок тушью"], "Запиши два наброска", "Выбор вида наброска", ""),
    ("Привычки", ["Набросок","Набросок тушью"], "Запиши два наброска тушью", "+2 Набросок тушью", ""),
    ("Привычки", ["Набросок","Набросок тушью"], "К счётчику «Набросок» прибавь два", "+2 Набросок", ""),
    ("Привычки", ["Набросок"], "После обеда набросок", "Выбор тега или счётчика → тег", "Поставить тег"),
]
def run():
    out = []
    with sync_playwright() as engine:
        browser = launch(engine)
        for i,who in enumerate(dict.fromkeys(case[0] for case in CASES)):
            ctx,page = open_profile(browser,120+i,who)
            page.get_by_role("button",name="Открыть чат дня").click()
            for person,names,phrase,want,pick in CASES:
                if person != who: continue
                page.evaluate("""names=>{DB.taps=names.map((t,i)=>({k:'p'+i,t,step:1}));
                  for(const s of DB.sections)s.tags=s.k==='pm'?['Набросок']:[];
                  saveNow();renderDay()}""",names)
                before=snapshot(page)
                field=page.get_by_role("textbox",name="Сообщение")
                field.fill(phrase);field.press("Enter")
                replies=page.locator(".dc-thread .dc-msg:not(.dc-mine)")
                answer=replies.last.inner_text()
                if pick:
                    assert snapshot(page)==before, phrase
                    page.locator(".dc-thread").get_by_role("button",name=pick,exact=True).click()
                    answer+=' → '+replies.last.inner_text()
                delta=difference(before,snapshot(page))
                changes=[]
                for k,(old,new) in delta.items():
                    if 'количество p' in k:
                        name=names[int(k.split('количество p')[1])]
                        changes.append(f'{k[:10]} · {name} +{len(new)-len(old or [])}')
                    else: changes.append(k)
                out.append([names,phrase,want,answer.replace('\n',' · '),', '.join(changes) or 'Нет'])
                for undo in page.locator(".dc-thread").get_by_role("button",name="Отменить",exact=True).all():
                    undo.click()
                assert snapshot(page)==before, phrase
                page.get_by_role("button",name="Очистить переписку").click()
            ctx.close()
        browser.close()
    print(json.dumps(out,ensure_ascii=False))
if __name__=='__main__': run()
