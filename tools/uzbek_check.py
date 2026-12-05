import os as _os
REPO=_os.environ.get('HAPPY_REPO','.')   # клон happyamurio; каталоги читаются из ветки meal-libraries
OUT=_os.environ.get('HAPPY_OUT','out')   # куда писать собранные файлы
_os.makedirs(OUT,exist_ok=True)
import json,subprocess,gzip,collections,sys,re
def show(p):
    b=subprocess.run(['git','-C',REPO,'show','origin/meal-libraries:'+p],capture_output=True,check=True).stdout
    return json.loads(gzip.decompress(b) if p.endswith('.gz') else b)
u=show('data/uzbek-recipes-1.10.4-meal23.2.json.gz')
ING={x['id']:x for x in u['ingredientCatalog']['foods']}
KEYS=u['ingredientCatalog']['keys']
def derived(rec):
    d={}
    for x in rec['recipe'].get('nutrientDerivations') or []:
        f=x.get('formula',''); sv=x.get('sourceValues') or {}
        m=re.fullmatch(r'USDA(\d+) - USDA(\d+)',f.strip())
        if m and sv.get(m[1]) is not None and sv.get(m[2]) is not None: d[(x['ingredientId'],x['key'])]=sv[m[1]]-sv[m[2]]
        else: d[(x['ingredientId'],x['key'])]=('?',f)
    return d
def calc(rec, denom, salt_mode):
    ings=rec['recipe']['ingredients']; out={}; D=derived(rec)
    for k in KEYS:
        s=0;known=0;miss=[]
        for i in ings:
            src=ING.get(i['sourceId'])
            v=None if src is None else src['nutrients'].get(k)
            if v is None and (i['sourceId'],k) in D and not isinstance(D[(i['sourceId'],k)],tuple): v=D[(i['sourceId'],k)]
            if salt_mode=='na' and k=='salt':
                na=None if src is None else src['nutrients'].get('na')
                v=None if na is None else na*2.5/1000
            if v is None: miss.append(i['name'])
            else: s+=v*i['grams']/100; known+=1
        out[k]=(s/denom*100 if known else None, miss)
    return out
rep=collections.Counter(); per={}
for f in u['foods']:
    ings=f['recipe']['ingredients']; raw=sum(i['grams'] for i in ings)
    cands=[]
    for denom_name,denom in (('yield',f['recipe'].get('yieldGrams')),('raw',raw)):
        if not denom: continue
        for sm in ('salt','na'):
            c=calc(f,denom,sm); ok=0;bad=[]
            for x in f['composition']['fields']:
                if x['kind']!='standard' or x['key'] not in c or x['status']!='value': continue
                v,miss=c[x['key']]
                if v is not None and not miss and abs(v-x['value'])<=1e-6*max(1,abs(x['value'])): ok+=1
                else: bad.append((x['key'],x['value'],v,miss[:2]))
            cands.append((len(bad),-ok,denom_name,sm,bad,c))
    cands.sort(key=lambda t:(t[0],t[1]))
    best=cands[0] if cands else None
    per[f['id']]=best
    tag='ok' if best and best[0]==0 else 'mismatch'
    rep[tag]+=1
    if tag!='ok': print('MISMATCH',f['id'],f['recipe'].get('status'),best[2:4] if best else None,'bad:',len(best[4]) if best else '-',best[4][:3] if best else '')
print(rep)
json.dump({k:(v[2],v[3],v[0]) for k,v in per.items() if v},open(_os.path.join(OUT,'uzbek_modes.json'),'w'),ensure_ascii=False)
