#!/usr/bin/env python3
"""Пакет перевода из GitHub Actions (файл .github/workflows/i18n-batch.yml).

Читает i18n/work/run.json: {"stage": "имя", "requests": "i18n/work/<имя>.requests.jsonl"}.
Отправляет пакет через функцию Supabase i18n-batch (ключ модели — в её секрете), ждёт окончания,
кладёт ответы в i18n/work/<имя>.results.jsonl и коммитит в ветку. Доступ к функции — токен OIDC этого запуска.
Claude · 05.12.2026
"""
import json, os, subprocess, sys, time, urllib.error, urllib.request

FN = "https://geqziziycpclhnucnsyx.supabase.co/functions/v1/i18n-batch"
AUDIENCE = "happy-i18n-batch"
WORK = "i18n/work"


def oidc():
    url = os.environ["ACTIONS_ID_TOKEN_REQUEST_URL"] + "&audience=" + AUDIENCE
    req = urllib.request.Request(url, headers={"Authorization": "bearer " + os.environ["ACTIONS_ID_TOKEN_REQUEST_TOKEN"]})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)["value"]


def call(body, raw=False):
    data = json.dumps(body, ensure_ascii=False).encode()
    for attempt in range(6):
        req = urllib.request.Request(FN, data=data, method="POST",
                                     headers={"content-type": "application/json", "x-github-oidc": oidc()})
        try:
            with urllib.request.urlopen(req, timeout=240) as r:
                text = r.read().decode()
                return text if raw else json.loads(text)
        except urllib.error.HTTPError as e:
            print("HTTP", e.code, e.read().decode()[:800], flush=True)
            if e.code in (400, 401, 403, 405):
                sys.exit(1)
        except Exception as e:  # сеть
            print("error", e, flush=True)
        time.sleep(20 * (attempt + 1))
    sys.exit(1)


def commit(paths, msg):
    subprocess.run(["git", "add", *paths], check=True)
    if subprocess.run(["git", "diff", "--cached", "--quiet"]).returncode == 0:
        return
    subprocess.run(["git", "commit", "-m", msg], check=True)
    for _ in range(5):
        if subprocess.run(["git", "push"]).returncode == 0:
            return
        subprocess.run(["git", "pull", "--rebase"], check=True)
    sys.exit(1)


# run.json: {"stage", "requests"} или {"stages": [{"stage", "requests"}, …]} — несколько пакетов сразу, параллельно.
# Состояние и ответы лежат рядом с файлом запросов: <имя>.batch.json, <имя>.results.jsonl.
run = json.load(open(f"{WORK}/run.json"))
stages = run.get("stages") or [{"stage": run["stage"], "requests": run["requests"]}]
todo = []
for st in stages:
    folder = os.path.dirname(st["requests"])
    state_path, results_path = f"{folder}/{st['stage']}.batch.json", f"{folder}/{st['stage']}.results.jsonl"
    if os.path.exists(results_path):
        print("Ответы уже есть:", results_path)
        continue
    if os.path.exists(state_path):
        state = json.load(open(state_path))   # пакет уже отправлен прошлым запуском — только ждём
    else:
        requests = [json.loads(line) for line in open(st["requests"], encoding="utf-8") if line.strip()]
        state = call({"action": "submit", "requests": requests})
        state["requests"] = len(requests)
        json.dump(state, open(state_path, "w"), indent=1)
        commit([state_path], f"Пакет «{st['stage']}» отправлен")
    print(st["stage"], json.dumps(state), flush=True)
    todo.append((st["stage"], state, state_path, results_path))

deadline = time.time() + 5.5 * 3600
while todo:
    for item in list(todo):
        stage, state, state_path, results_path = item
        st = call({"action": "status", "id": state["id"]})
        print(time.strftime("%H:%M:%S"), stage, st["processing_status"], json.dumps(st["request_counts"]), flush=True)
        if st["processing_status"] != "ended":
            continue
        text = call({"action": "results", "id": state["id"]}, raw=True)
        open(results_path, "w", encoding="utf-8").write(text)
        state.update(st)
        json.dump(state, open(state_path, "w"), indent=1)
        commit([results_path, state_path], f"Ответы пакета «{stage}»")
        todo.remove(item)
    if todo:
        if time.time() > deadline:
            sys.exit(1)
        time.sleep(30)
