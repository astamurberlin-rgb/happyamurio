import re, json, sys
from bs4 import BeautifulSoup
def num(t):
    t=t.replace(' ','').replace(' ','').replace(',','.').replace('−','-')
    m=re.search(r'-?\d+(?:\.\d+)?',t); return float(m.group()) if m else None
def panel(root,name,syn):
    out={'name':name}
    n100=root.select_one('.n100'); spans=[x.get_text() for x in n100.select('span')[1:]]
    out['kcal']=num(n100.select_one('b').get_text())
    for t in spans:
        for pre,key in (('Б ','prot'),('Ж ','fat'),('У ','carb'),('кл ','fib'),('соль ','salt')):
            if t.startswith(pre): out[key]=num(t[len(pre):])
    npor=root.select_one('.npor'); out['por']=npor.select_one('.lbl').get_text(); out['por_kcal']=num(npor.select_one('b').get_text())
    ings=[]
    for tr in root.select('table.ing tbody tr'):
        tds=tr.find_all('td')
        nm=tds[0].contents[0] if tds[0].contents else ''; nm=str(nm).strip() if isinstance(nm,str) else tds[0].get_text().strip()
        ex=tds[0].select_one('.ex'); 
        code=tds[2].select_one('code'); tag=tds[2].select_one('.tag')
        what=tds[2].get_text(' ',strip=True)
        ings.append({'n':nm,'note':ex.get_text() if ex else '','g':num(tds[1].get_text()),'code':code.get_text() if code else None,'kind':('bls' if code else (tag.get_text() if tag else '?')),'as':what,'kcal':num(tds[3].get_text())})
    out['ings']=ings
    txt=root.get_text(' ',strip=True)
    m=re.search(r'Сырой массы ([\d ]+) г → готового ([\d ]+) г',txt)
    out['raw'],out['cooked']=(num(m.group(1)),num(m.group(2))) if m else (None,None)
    mm=re.search(r'На 100 г: (.*?) C ([—\d,]+) мг',txt)
    if mm:
        line=mm.group(0)
        for lab,key in (('Ca','ca'),('Fe','fe'),('K','k'),('Mg','mg'),('Zn','zn'),('вит. A','vA'),('B12','b12'),('фолаты','b9'),('C','vC')):
            x=re.search(r'(?:^|· |: )'+re.escape(lab)+r' ([—\d,]+)',line)
            out[key]=None if (not x or x.group(1)=='—') else num(x.group(1))
    src=root.select_one('.src'); out['src']=src.get_text(' ',strip=True) if src else ''
    st=root.select_one('.st'); out['grade']=st.get_text() if st else ''
    return out
def parse(path):
    soup=BeautifulSoup(open(path,encoding='utf-8').read(),'html.parser')
    dishes=[]
    for a in soup.select('article.dish'):
        h4=a.select_one('h4'); sm=h4.select_one('small'); base=h4.contents[0].strip() if isinstance(h4.contents[0],str) else h4.get_text()
        grade=a.select_one('.st').get_text()
        if 'fam' in a.get('class',[]):
            for t in a.select('.vcard'):
                p=a.find(id=t['aria-controls']); d=panel(p,base+' — '+t.select_one('b').get_text(),'')
                d['grade']=grade; d['no']=a.find_previous('h3').select_one('.no').get_text(); dishes.append(d)
        else:
            d=panel(a,base+(' — '+sm.get_text() if sm else ''),''); d['no']=a.find_previous('h3').select_one('.no').get_text(); dishes.append(d)
    return dishes
if __name__=='__main__':
    dishes=parse(sys.argv[1])
    json.dump(dishes,open(sys.argv[2],'w',encoding='utf-8'),ensure_ascii=False,indent=1)
    print(len(dishes))
