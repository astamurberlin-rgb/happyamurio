"""Второй слой на настоящих чатах Day и Sport: что уходит к Haiku и что бот показывает по её ответу.

  python3 bot-libraries/skills/vtoroy-sloy/progon.py sobrat ПАПКА    какие фразы боты не поняли и что ушло бы к Haiku → bodies.json
  python3 bot-libraries/skills/vtoroy-sloy/progon.py pokazat ПАПКА   ответы Haiku из results.json ({номер: разбор}) → что увидел бы человек, shown.json
Нужны Playwright и HAPPY_BASE, как у сценариев в браузере (scripts/README.md). Записи в дневниках придуманные."""
import json, sys
from pathlib import Path
here = Path(__file__).resolve().parent
sys.path.insert(0, str(here.parents[2] / "scripts/browser"))
from common import *
from keyboard_host import *

mode, folder = sys.argv[1], Path(sys.argv[2])
folder.mkdir(parents=True, exist_ok=True)
phrases = json.loads(Path(os.environ.get("PHRASES", here / "phrases-ru.json")).read_text("utf8"))
results = json.loads((folder / "results.json").read_text("utf8")) if mode == "pokazat" else {}
FN = BACKEND + "/functions/v1/meal-bot-model"
A = {"day": (DAY_STORE, "#day-chat textarea", "#day-chat [type=submit]", "#day-chat .dc-thread>*", "dc-mine"),
     "sport": (SPORT_STORE, ".sc-compose textarea", ".sc-compose [type=submit]", "#sport-chat .sc-thread>*", "sc-mine")}
# Дневник перед фразами: чтобы у вопросов о записях был ответ.
SEED = {"day": ["выпил кофе в 9:00", "выпил магний", "вчера прогулка", "вчера энергия 4 вечером", "вчера спал 7 часов"], "sport": ["вчера присед 80 на 5", "вчера жим лёжа 55 на 8", "вчера пробежал 4 км", "присед 82 на 5"]}
out, now = {}, {}


def fn(route, request):
    head = {"access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*"}
    if request.method == "OPTIONS":
        return route.fulfill(status=204, headers=head)
    now["body"] = json.loads(request.post_data)
    route.fulfill(status=200, headers={**head, "content-type": "application/json"}, body=json.dumps({"ok": True, "result": results.get(str(now["n"])) or {"help": "", "card": 0, "say": "", "ask": ""}}))


with sync_playwright() as p:
    b = launch(p)
    for app in (os.environ.get("APP") or "day sport").split():
        store, field, button, msgs, mine = A[app]
        page = touch_phone(b).new_page()
        page.route(FN, fn)
        page.goto(BASE + store + "index.html")
        enter(page, app)
        if app == "day":
            page.wait_for_function("()=>window.DayScaleChat&&document.readyState==='complete'")
            page.evaluate("()=>{DayScaleChat.from({date:todayISO(),key:'pm'});go('day-chat')}")
        else:
            page.evaluate("()=>SportBotChat.open()")
        page.wait_for_timeout(300)

        def send(text, wait):
            page.fill(field, text, timeout=4000)
            page.click(button)
            page.wait_for_timeout(wait)
            return page.evaluate("""([all,mine])=>{const n=[...document.querySelectorAll(all)],i=n.findLastIndex(x=>x.classList.contains(mine));
              return n.slice(i+1).filter(x=>x.offsetParent!==null).map(x=>x.innerText.trim()).filter(Boolean)}""", [msgs, mine])

        if app == "day":   # отметки, о которых спрашивают фразы
            page.evaluate("()=>{const s=k=>DB.sections.find(x=>x.k===k);s('am').tags.push('Магний','Лекарство');s('pm').tags.push('Прогулка')}")
        for text in SEED[app]:
            send(text, 350)
        page.evaluate("app=>HappySecond.set(app,true)", app)
        for x in phrases:
            if x["app"] != app:
                continue
            now.clear()
            now["n"] = x["n"]
            try:
                got = send(x["q"], 330)
            except Exception:   # фраза увела из чата (кончилась тренировка) — открываем снова
                got = ["<чат закрылся>"]
                page.evaluate("app=>app==='day'?go('day-chat'):SportBotChat.open()", app)
            out[x["n"]] = {"q": x["q"], "shown": got, "body": now.get("body")}
    b.close()
name = "shown" if mode == "pokazat" else "bodies"
(folder / f"{name}{os.environ.get('APP', '')}.json").write_text(json.dumps(out, ensure_ascii=False, indent=1), "utf8")
print(f"Фраз {len(out)}, к Haiku ушло {sum(1 for r in out.values() if r['body'])}")
