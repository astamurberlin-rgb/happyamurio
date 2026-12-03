"""Сверка Claude поверх 1.8.0 от Codex: python3 kart181.py cooking-1.8.0.json cooking-1.8.1.json"""
import json,sys
src,dst=sys.argv[1:3]
d=json.loads(open(src,encoding='utf-8').read())
C={c['id']:c for c in d['cards']}
def sub(i,f,a,b,cnt=1):
    assert C[i][f].count(a)==cnt,(i,f,a,C[i][f].count(a)); C[i][f]=C[i][f].replace(a,b)
# «квашеная» сама по себе звала карточку закваски на «сколько хранить квашеную капусту»
sub('tip-kapusta-kvashenie','said','(квашен|квас|','(кваш\\S*.*(хруст|мягк|бродит)|(градус|тепл|жарк)\\S*.*кваш|квас|')
# «желток к ножу прилип» — не про сковороду
C['fry-pristaet']['not']+='|(^|\\s)нож'
# «тамари» ловил «тамаринд»
sub('swap-soevyj-sous','said','тамари','тамари(\\s|$)',2)
# вопрос без вопросительных слов: «соль у меня с йодом, она теперь забродит» и «снаружи горит, а внутри сырое» — словами карточки, а не кодом бота
def always(i,v):
    c=C[i]; assert 'always' not in c; c['always']=v
always('tip-zasol-sol','^(?!.*(съел|поел|запиш))(?=.*(кваси|кваш[уи]|заквас|засол|рассол))(?=.*(с йодом|йодирован))')
always('fry-prigoraet','^(?!.*(съел|поел|запиш)).*снаружи (?:под)?гор\\S*.*внутри сыр')
d['version']='1.8.1'
import re
for c in d['cards']:
    for f in ('said','not','always'):
        if c.get(f): assert len(c[f])<=400 or f=='always',(c['id'],f,len(c[f]))
open(dst,'w',encoding='utf-8',newline='\n').write(json.dumps(d,ensure_ascii=False,indent=1))
print('ok',len(d['cards']))
