#!/usr/bin/env python3
"""База знаний ботов Amurio: knowledge-ru.json → shared/happy-knowledge-ru.js (данные ботов) и README.md (документ источников).
Запуск из корня репозитория: python3 bot-libraries/knowledge/build.py. Правится только knowledge-ru.json. — Claude · 21.12.2026"""
import json, os
here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(os.path.dirname(here))
K = json.load(open(os.path.join(here, 'knowledge-ru.json'), encoding='utf-8'))

def short(c):  # «Craven J et al. Название. Sports Medicine, 2022» → «Craven et al., Sports Medicine, 2022»
    parts = [p.strip() for p in c['cite'].split('. ') if p.strip()]
    if len(parts) == 1 and ' et al' in parts[0]: return parts[0].rstrip('.')   # уже короткая запись
    au = parts[0].split(',')[0].split(' ')[0] if parts else ''
    tail = parts[-1] if parts else ''
    if not au or au in ('World', 'NHS', 'EFSA', 'FAO', 'NIH', 'American', 'National'):
        return tail if tail and len(parts) == 1 else (parts[0] + (', ' + tail.split(',')[-1].strip() if ',' in tail else ''))
    return au + ' et al., ' + tail if ' et al' in parts[0] or ',' in parts[0] else au + ', ' + tail

data = {
    'v': K['v'], 'G': K['G'], 'words': K['words'], 'emergency': K['emergency'],
    'S': {k: {'t': short(v), 'u': v.get('url') or ''} for k, v in K['S'].items()},
    'E': [{k: e[k] for k in ('id', 'q', 'x', 'a', 's', 'need', 'also', 'med', 'urgent', 'rec')} | {'p': [{'org': p['org'], 'country': p.get('country', ''), 'u': p.get('url', '')} for p in e.get('p', [])]} | ({'not': e['not']} if e.get('not') else {}) for e in K['E']],
}
js = ('/* Amurio · данные общей базы знаний ботов · ' + K['v'] + '. Собрано из bot-libraries/knowledge/knowledge-ru.json '
      '(python3 bot-libraries/knowledge/build.py), руками не править. */\n'
      'var HappyKnowledgeData = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
      "if (typeof window !== 'undefined') window.HappyKnowledgeData = HappyKnowledgeData; else globalThis.HappyKnowledgeData = HappyKnowledgeData;\n")
open(os.path.join(root, 'shared', 'happy-knowledge-ru.js'), 'w', encoding='utf-8').write(js)

L = ['# База знаний ботов Amurio · ' + K['v'], '',
     'Общая для Day, Meal и Sport: как связаны сон, еда, тренировки, вода, вес и самочувствие. Решение Астамура 21.12.2026.',
     'У каждого ответа есть дата проверки (поле `checked`). Перепроверил ответ по источникам — поставь новую дату. Ответ общий: без «тебе нужно» и без приказов (22.12.2026).',
     'Ответы написаны своими словами. Основа — справочники для населения: госорганы здравоохранения разных стран и подведомственные им учреждения, профилактика страховых компаний. Научные обзоры и позиции профессиональных обществ — подкрепление и цифры. Чужие тексты не копировались.',
     'Бот берёт один, самый подходящий к вопросу ответ (`shared/happy-knowledge.js`). На «откуда это?» после ответа называет его источники. С включённым Amurio из пяти похожих ответов нужный выбирает Haiku: `bot-libraries/knowledge/haiku/`.',
     'Ответы о настроении, стрессе и самочувствии с пометкой «нужна проверка специалистом» ждут проверки психолога или врача. Тревожные фразы («не хочется жить», «мне очень плохо, помогите») справочного ответа не получают: только текст помощи с номером экстренной службы по стране.',
     'Вопрос о здоровье с симптомами или лекарствами (пометка «вопрос о здоровье») — ответ общий, и в нём есть врач: человек спросил сам. Острые признаки на нагрузке — текст безопасности с номером скорой по стране.',
     '', 'Правится `knowledge-ru.json`, потом `python3 bot-libraries/knowledge/build.py` (пишет `shared/happy-knowledge-ru.js` и этот файл). Проверка: `node scripts/check-knowledge.mjs`.',
     'Живые вопросы и верная карточка к каждому — `search-ru.json`: без Haiku их находит поиск телефона по полям `need` (что должно быть в вопросе, нужны слова из всех групп сразу) и `not` (при каких словах карточка молчит). Группе в `need` нельзя повторять соседнюю: одного слова хватит на обе, и карточка ответит на чужой вопрос. Добавил карточку, и она перехватила чужой вопрос — сузить эти поля. Она подходит точнее — поправить номер в `search-ru.json`. Проверка спрашивает и со знаком вопроса, и без него: диктовка его не ставит.',
     'О ком спрашивают: карточка с нормой взрослого молчит, когда спрашивают для ребёнка, беременной или кормящей (группы `KID_ASK`, `PREG`, `NURSING` в `not`). «Из-за ребёнка сплю пять часов» — вопрос о себе, на него отвечает обычная карточка.',
     'О чём спрашивают: норма на день молчит и на «сколько белка в яйце», это состав продукта. Спросили о добавке, алкоголе или голодании вместе с лекарством (группы `MEDS` и `DRUGS`) — отвечает карточка о лекарствах, там есть врач. При болезни (группа `ILL`) обычные карточки молчат.',
     'Новая карточка, в которой нет врача: в `not` все пять групп — `KID_ASK`, `PREG`, `NURSING`, `DRUGS`, `ILL`. По ним же телефон проверяет выбор Haiku (`adultOnly` в `shared/happy-knowledge.js`): норму здорового взрослого он в таком вопросе не покажет, а отправит к врачу. Группу убирают, только когда карточка сама об этом говорит («сколько кофе можно беременной»).', '',
     'Темы: ' + K['map'], '']
for e in K['E']:
    L += ['## ' + e['q'] + (' · вопрос о здоровье' if e['med'] else '') + (' · острые признаки' if e['urgent'] else '') + (' · нужна проверка специалистом' if e.get('review') == 'specialist' else ''), '']
    L += [(e['a'] or K['words']['urgent'].replace('%n', '112 (по стране)')), '']
    if e.get('checked'): L += ['Проверено: ' + '.'.join(reversed(e['checked'].split('-'))) + '.', '']
    if e.get('rec'): L += ['Что предложить отметить: «' + e['rec'][1] + '» в ' + K['words']['apps'][e['rec'][0]] + '.', '']
    if e.get('p'):
        L += ['Справочники для населения:']
        L += ['- ' + p['org'] + (', ' + p['country'] if p.get('country') else '') + ': [' + p['title'] + '](' + p['url'] + ')' + (' — подтверждает частично' if p.get('supports') == 'partly' else '') for p in e['p']]
    if e['s']:
        L += ['Научные источники:']
        L += ['- ' + K['S'][s]['cite'] + ('. [Ссылка](' + K['S'][s]['url'] + ')' if K['S'][s].get('url') else '') for s in e['s']]
    L += ['']
open(os.path.join(here, 'README.md'), 'w', encoding='utf-8').write('\n'.join(L))
print('ok', len(K['E']), 'ответов', len(K['S']), 'научных источников', sum(len(e.get('p', [])) for e in K['E']), 'страниц')
