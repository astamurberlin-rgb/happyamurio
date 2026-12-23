# Правка 5 «чужих карточек» (16.12.2026, «Да, исправить» Астамура). Вход cooking-1.9.9.json → выход 1.9.10.
import json,sys,re
src,out,ver,date=sys.argv[1:5]
d=json.load(open(src)); C={c['id']:c for c in d['cards']}
def add_not(i,s): C[i]['not']=(C[i]['not']+'|' if C[i].get('not') else '')+s
# 1, 5: чай/кофе/вода при фастинге → карточка окна еды
f=C['adv-fasting-okno']
assert f['said'].endswith('прерыва))')
f['said']=f['said'][:-2]+r'|(^|\s)(чай|чая|чаю|кофе|вод[аыу]|напит\S*|пить|пью|ломает|ломается|наруша\S*|сбива\S*)(\s|$)))'
add_not('swap-saxar-med',r'(чай|чая|кофе)\S* без сахара|без сахара (чай|кофе)|фастинг|голодан|окн\S* (еды|голод|питани)|окно голод')
# 2: горячая вода и размораживание → карточка размораживания
add_not('tip-voda-myaso',r'размор|оттаи|оттая')
r=C['tip-myaso-razmorozit']
r['answer']=('Лучше всего размораживать мясо в холодильнике на нижней полке, подставив ёмкость, чтобы сок не попал на другие продукты. '
 'Быстрее — в холодной воде: мясо в плотном пакете, воду меняют каждые 30 минут. В горячей воде и на столе мясо не размораживают. '
 'После микроволновки мясо сразу готовят.')
assert len(r['answer'])<=400
if not any(s['id']=='c6-illinois-thaw' for s in d['sources']):
    d['sources'].append({'id':'c6-illinois-thaw','title':'Университет Иллинойса: как размораживать мясо (США)','url':'https://extension.illinois.edu/meat-safety/thawing'})
r['sources']=['c6-canada-ca-3','c6-illinois-thaw','c6-efsa-europa-eu-1']; r['checked']=date
# 3: «булгур как гречку» → карточка булгура
add_not('grechka',r'булгур|киноа|перлов|пшен|кус-?кус|полб')
# 4: «когда сел есть или встал» → время приёма, а не число приёмов
v=C['adv-vremya-priema']
v['said']=v['said'].replace('(?=.*(прием\\S* пищи|','(?=.*(прием\\S* пищи|время прием|',1)
v['said']=v['said'].replace('правильно отмеч))','правильно отмеч|(^|\\s)сел(\\s|$)|встал|из-за стола))',1)
assert 'встал' in v['said'] and 'время прием' in v['said']
add_not('adv-chastota-edy',r'(^|\s)сел(\s|$)|встал|из-за стола|какое время|время прием|в начале|в конце')
for c in d['cards']:
    re.compile(c['said']); c.get('not') and re.compile(c['not'])
d['version']=ver; d['date']=date
json.dump(d,open(out,'w'),ensure_ascii=False,indent=1)
print('ok',len(d['cards']))
