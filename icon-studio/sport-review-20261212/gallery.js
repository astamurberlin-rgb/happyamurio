'use strict';
const grid = document.getElementById('grid');
const filters = [...document.querySelectorAll('[data-filter]')];
const cards = [...grid.querySelectorAll('[data-kind]')];
const status = document.getElementById('status');
for (const button of filters) button.addEventListener('click', () => {
  const filter = button.dataset.filter;
  for (const other of filters) other.setAttribute('aria-pressed', String(button === other));
  for (const card of cards) card.hidden = filter !== 'all' && card.dataset.kind !== filter;
  status.textContent = 'Показано: ' + cards.filter(card => !card.hidden).length;
});
const scale = document.getElementById('scale');
scale.addEventListener('click', () => {
  const small = grid.classList.toggle('compact');
  scale.setAttribute('aria-pressed', String(small));
});
const dialog = document.getElementById('viewer');
const zoomed = document.getElementById('viewer-image');
const title = document.getElementById('viewer-title');
let trigger;
const zoomSprite = document.getElementById('viewer-sprite');
function spriteStyle(el,index){
  el.style.backgroundPosition = (index % 4) * (100/3) + '% ' + (index < 4 ? '0%' : '100%');
}
function elem(tag,cls,text){
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text)el.textContent=text;
  return el;
}
function makeArt(name,path,index,variant){
  const b=elem('button','art');b.type='button';b.dataset.zoom='';
  b.setAttribute('aria-label','Увеличить: '+name);
  if(Number.isInteger(index)){
    const v=elem('div','concept');v.dataset.sprite=index;v.dataset.variant=variant||'original';spriteStyle(v,index);
    v.setAttribute('role','img');v.setAttribute('aria-label',name+' — эскиз портрета');b.append(v);
  }else{
    const img=elem('img');img.src=path;img.alt=name;img.loading='lazy';b.append(img);
  }
  return b;
}
// Number tags are the existing gallery's activity IDs, not face assignments.
const refinedPortraits=new Set(['sam','konstantinovich','kenji','nok']);
const addedCoverage={daniel:'аэробика, скакалка, растяжка, отжимания',sam:'аэробика, скакалка, йога и пилатес, растяжка, отжимания',kim:'аэробика, скакалка, йога и пилатес, растяжка, отжимания, бег, танцы',sven:'йога и пилатес',aiko:'аэробика, отжимания, плавание',aslan:'скалолазание',konstantinovich:'ходьба'};
const people=[
 ['daniel',[1,3,4,6,7,8,12]],['rima',[5,41,17,22,18,16]],['kim',[2,21,24,45,13]],
 ['miguel',[19,33,9,11,10]],['sam',[20,26]],['aiko',[23,25,30,44,15]],['aslan',[38,39,40]],
 ['sven',[27,29,31,32,14]],['konstantinovich',[28,34,42,43]],['luigi',[35]],
 ['nok',[]],['kenji',[]],['aigerim',[]],['marta',[]],['leyla',[]]
].map(([id,activities],i)=>{
 const p={...rosterData[i],id,activities};
 if(refinedPortraits.has(id)){
   p.path='img/portraits/refined/'+id+'.webp';delete p.sprite;delete p.variant;
   p.label='Обновлённый портрет · на сверку';p.standalone=true;
 }
 if(id==='miguel'){p.path='img/portraits/refined/miguel.webp';delete p.sprite;delete p.variant;p.standalone=true;p.label='Портрет принят за эталон';p.role='Футболист из Буэнос-Айреса; танцы, вес тела и бег';}
 if(id==='rima')p.coverage=p.coverage.replace('аэробика, ','');
 if(id==='marta')p.coverage='Скандинавская ходьба';
 if(addedCoverage[id])p.coverage=p.coverage+', '+addedCoverage[id];
 return p;
});
const roster=document.getElementById('roster');
for(const person of people){
  const art=elem('article','roster-card');
  const body=elem('div','caption');const name=elem('a','person-name',person.name);
  name.href='#person/'+person.id;
  const heading=elem('h3');heading.append(name);
  body.append(elem('p','tag',person.label),heading,elem('p',null,person.role),elem('p','role-list',person.coverage));
  const portrait=makeArt(person.name,person.path,person.sprite,person.variant);
  const link=elem('a',person.standalone?'art standalone-portrait':'art');link.href=name.href;link.setAttribute('aria-label','Значки: '+person.name);
  link.append(...portrait.childNodes);
  art.append(link,body);roster.append(art);
}
const iconGrid=document.getElementById('library-grid');
const query=document.getElementById('icon-search');
const libraryButtons=[...document.querySelectorAll('[data-library]')];
let libraryGroup='base';
function normalized(value){return value.toLowerCase().replaceAll('ё','е').trim();}
function libraryRender(){
 const q=normalized(query.value).split(/\s+/).filter(Boolean);
 const available=[...inventory.values()].filter(d=>libraryGroup==='all'||d.group===libraryGroup||(libraryGroup==='variants'&&d.variantDraft)||(libraryGroup==='people'&&d.variantDraft&&d.activityId!==13));
 const found=available.filter(d=>{const tags=normalized([d.name,d.person||'',d.meta||'',d.activityLabel||''].join(' '));return q.every(term=>tags.includes(term));});
 const items=found.map(d=>iconCard(d,{showPerson:true}));
 iconGrid.replaceChildren(...items);
 document.getElementById('library-count').textContent=found.length?'Показано '+found.length+' из '+available.length:'Нет совпадений в этой группе';
}
for(const button of libraryButtons)button.addEventListener('click',()=>{
 libraryGroup=button.dataset.library;for(const item of libraryButtons)item.setAttribute('aria-pressed',String(item===button));
 libraryRender();
});
query.addEventListener('input',libraryRender);
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-zoom]');if(!button)return;
 const picture=button.querySelector('img');
 const sprite=button.querySelector('[data-sprite]');
 trigger=button;
 title.textContent=button.dataset.zoomTitle||button.closest('article').querySelector('h3').textContent;
 zoomed.hidden=Boolean(sprite);zoomSprite.hidden=!sprite;
 if(sprite){zoomSprite.dataset.variant=sprite.dataset.variant;spriteStyle(zoomSprite,Number(sprite.dataset.sprite));zoomSprite.setAttribute('aria-label',sprite.getAttribute('aria-label'));}
 else{zoomed.src=picture.currentSrc||picture.src;zoomed.alt=picture.alt;}
 dialog.showModal();
});
dialog.addEventListener('click', e => {
  if (e.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) dialog.close();
});
dialog.addEventListener('close', () => trigger?.focus());

const byId = id => document.getElementById(id);
const groupNumber=src=>Number(src.split('/')[1]?.slice(0,2));
const variantLabel=src=>{
  if(src.startsWith('base/'))return '';
  const match=src.match(/_([fm])_(dark|light)\.png$/);
  if(!match)return '';
  return (match[1]==='f'?'Женский':'Мужской')+' вариант · '+(match[2]==='dark'?'тёмный тон':'светлый тон');
};
const legacyGeneric=new Set([9,10,11,16,17,18,19,33]);
const inventory=new Map(iconData.map(d=>[d.src,{id:d.src,name:d.label,path:'img/existing/'+d.src,meta:variantLabel(d.src),group:d.group,activityId:groupNumber(d.src),characterIds:d.group==='base'&&!legacyGeneric.has(groupNumber(d.src))?people.filter(p=>p.activities.includes(groupNumber(d.src))).map(p=>p.id):[],person:d.group==='base'&&!legacyGeneric.has(groupNumber(d.src))?people.find(p=>p.activities.includes(groupNumber(d.src)))?.name:undefined}]));
const namedSpecialties=new Map([
 ['draft/sven-wave',[32,'Сёрфинг']],
 ['draft/sven-board',[32,'Сёрфинг']],
 ['draft/luigi-dribble',[35,'Адаптивный спорт']],
 ['draft/luigi-shot',[35,'Адаптивный спорт']]
]);
for(const card of cards){
  const id=card.dataset.iconId;
  const character=people.find(p=>id.startsWith('draft/'+p.id+'-'));
  const category=namedSpecialties.get(id);
  inventory.set(id,{id,name:card.querySelector('h3').textContent,path:card.querySelector('img').getAttribute('src'),meta:card.querySelector('.tag').textContent,group:'draft',person:character?.name,...(category?{activityId:category[0],activityLabel:category[1],characterIds:[character.id],variantDraft:true}:{})});
}

const danielEdits=[
 ['kettlebell','base/03_kettlebell.png'],['cable','base/04_cable_machine.png'],
 ['pullup','base/07_pullup_bar_rings.png'],['machine','base/06_strength_machine.png'],
 ['dips','base/08_parallel_bars.png'],['bike','base/12_bicycle.png']
].map(([slug,oldId])=>{
 const d={id:'draft/daniel-'+slug,name:inventory.get(oldId).name,path:'img/daniel/'+slug+'.webp'+(slug==='bike'?'?v=2':''),meta:slug==='bike'?'Новая велоформа':'Обновлённый значок',group:'comparison',person:'Дэниел'};
 inventory.delete(oldId);
 inventory.set(d.id,d);
 return d;
});

// A single activity may have multiple independently tagged character variants.
const sharedActivityProofs=[
 ['draft/miguel-football',19,['miguel'],'img/miguel/football.webp','Новая проба'],
 ['draft/miguel-dance',33,['miguel'],'img/miguel/dance.webp','Новая проба'],
 ['draft/miguel-pushup',9,['miguel'],'img/miguel/pushup.webp','Новая проба'],
 ['draft/daniel-pushup',9,['daniel'],'img/daniel/pushup.webp','Новая проба'],
 ['draft/sam-pushup',9,['sam'],'img/sam/pushup.webp','Новая проба'],
 ['draft/miguel-walk',11,['miguel'],'img/miguel/walk.webp','Новая проба'],
 ['draft/miguel-run',10,['miguel'],'img/miguel/run.webp','Новая проба'],
 ['draft/rima-warmup',18,['rima'],'img/rima/warmup.webp','Новая проба'],
 ['draft/rima-yoga',16,['rima'],'img/rima/yoga.webp','Новая проба'],
 ['draft/kim-yoga',16,['kim'],'img/kim/yoga.webp','Новая проба'],
 ['draft/kim-aerobics',17,['kim'],'img/kim/aerobics.webp','Новая проба'],
 ['draft/sam-aerobics',17,['sam'],'img/sam/aerobics.webp','Новая проба'],
 ['draft/daniel-aerobics',17,['daniel'],'img/daniel/aerobics.webp','Новая проба'],
 ['draft/kim-warmup',18,['kim'],'img/kim/warmup.webp','Новая проба'],
 ['draft/sam-warmup',18,['sam'],'img/sam/warmup.webp','Новая проба'],
 ['draft/daniel-warmup',18,['daniel'],'img/daniel/warmup.webp','Новая проба'],
 ['draft/sam-yoga',16,['sam'],'img/sam/yoga.webp','Новая проба'],
 ['draft/sven-yoga',16,['sven'],'img/sven/yoga.webp','Новая проба'],
 ['draft/aiko-aerobics',17,['aiko'],'img/aiko/aerobics.webp','Новая проба'],
 ['draft/aiko-stretch',15,['aiko'],'img/aiko/stretch.webp','Новая проба'],
 ['draft/kim-stretch',15,['kim'],'img/kim/stretch.webp','Новая проба'],
 ['draft/kim-elliptical',13,['kim'],'img/kim/elliptical.webp','Новая проба'],
 ['draft/daniel-stretch',15,['daniel'],'img/daniel/stretch.webp','Новая проба'],
 ['draft/sam-stretch',15,['sam'],'img/sam/stretch.webp','Новая проба'],
 ['draft/kim-pushup',9,['kim'],'img/kim/pushup.webp','Новая проба'],
 ['draft/aiko-pushup',9,['aiko'],'img/aiko/pushup.webp','Новая проба'],
 ['draft/kim-run',10,['kim'],'img/kim/run.webp','Новая проба'],
 ['draft/kim-dance',33,['kim'],'img/kim/dance.webp','Новая проба'],
 ['draft/konstantinovich-walk',11,['konstantinovich'],'img/konstantinovich/walk.webp','Новая проба'],
 ['draft/marta-walk',11,['marta'],'img/marta/walk.webp','Скандинавская ходьба'],
 ['draft/sven-swim',14,['sven'],'img/sven/swim.webp','Новая проба'],
 ['draft/aiko-swim',14,['aiko'],'img/aiko/swim.webp','Новая проба'],
 ['draft/sven-climb',27,['sven'],'img/sven/climb.webp','Новая проба'],
 ['draft/aslan-climb',27,['aslan'],'img/aslan/climb.webp','Новая проба']
].map(([id,activityId,characterIds,path,meta])=>{
 const name=iconData.find(d=>d.group==='base'&&groupNumber(d.src)===activityId).label;
 const person=characterIds.map(pid=>people.find(p=>p.id===pid).name).join(', ');
 const d={id,name,activityId,characterIds,path,meta,person,group:'activity-draft',variantDraft:true};
 inventory.set(id,d);return d;
});
// These exercise-specific proofs must not replace the general cycling, stretching or bar icons.
for(const [exerciseId,name,pid,path] of [
 ['bicycle-crunch','Скручивания «велосипед»','kim','img/kim/bicycle-crunch.webp'],
 ['combat-double-end-bag','Работа на груше на растяжках','sam','img/sam/double-end-bag.webp'],
 ['copenhagen-plank','Копенгагенская планка','aiko','img/aiko/copenhagen-plank.webp']
]){
 const id='draft/'+exerciseId;
 inventory.set(id,{id,exerciseId,name,characterIds:[pid],person:people.find(p=>p.id===pid).name,path,meta:'Проба для упражнения',group:'activity-draft',variantDraft:true});
}
// The owner requested retiring these specific old images after replacement.
const retiredBase=['13_elliptical_trainer','18_warmup','16_yoga_pilates','19_football','33_dancing','09_bodyweight_pushup','11_walking','10_running','14_swimming','27_climbing','32_surfing','35_adaptive_sport'].map(x=>'base/'+x+'.png');
const retiredPeople=['17_aerobics','18_warmup','16_yoga','15_stretching','09_bodyweight','10_running','11_walking','14_swimming','27_climbing','32_surfing','33_dancing','35_adaptive'].flatMap(activity=>['f_dark','f_light','m_dark','m_light'].map(v=>'people/'+activity+'_'+v+'.png'));
for(const id of [...retiredBase,...retiredPeople])inventory.delete(id);
const key='sport-icon-review-selection-v1';
let selected=new Map();
try{
  const saved=JSON.parse(localStorage.getItem(key)||'[]');
  if(Array.isArray(saved)){
    // Remove only originals retired from this catalog; keep other review notes.
    const retired=new Set(iconData.filter(d=>!inventory.has(d.src)).map(d=>d.src));
    const remaining=saved.filter(pair=>!Array.isArray(pair)||!retired.has(pair[0]));
    for(const pair of remaining)if(Array.isArray(pair)&&inventory.has(pair[0])&&typeof pair[1]==='string')selected.set(pair[0],pair[1]);
    if(remaining.length!==saved.length)localStorage.setItem(key,JSON.stringify(remaining));
  }
}catch{}
function saveReview(){try{localStorage.setItem(key,JSON.stringify([...selected]));}catch{}}
const review=byId('review');
const reviewBar=byId('review-bar');
const reviewOpen=byId('review-open');
const reviewList=byId('review-list');
const reviewCopy=byId('review-copy');
const reviewStatus=byId('review-status');
const fallback=byId('review-fallback');
const reviewText=byId('review-text');
function selectedLabel(d){
  return [d.name,d.meta].filter(Boolean).join(' · ');
}
function toggleButton(d){
  const b=elem('button','mark-icon');b.type='button';b.dataset.mark=d.id;
  b.setAttribute('aria-label','На переделку: '+selectedLabel(d));
  paintToggle(b);
  return b;
}
function paintToggle(b){
  const on=selected.has(b.dataset.mark);
  b.setAttribute('aria-pressed',String(on));
  b.textContent=on?'✓ Отмечен':'На переделку';
}
function syncButtons(){
  for(const button of document.querySelectorAll('[data-mark]'))paintToggle(button);
  reviewBar.hidden=!selected.size;
  reviewOpen.textContent='На переделку · '+selected.size;
  reviewCopy.disabled=!selected.size;
  document.body.classList.toggle('has-selection',Boolean(selected.size));
}
function iconCard(d,{showPerson=false}={}){
  const art=elem('article');const caption=elem('div','caption');
  caption.append(elem('h3',null,d.name));
  if(showPerson&&d.person)caption.append(elem('p','icon-owner',d.person));
  if(d.meta)caption.append(elem('p','icon-meta',d.meta));
  caption.append(toggleButton(d));
  art.append(makeArt(d.name,d.path),caption);
  return art;
}
function renderReview(){
  reviewStatus.textContent='';
  fallback.hidden=true;
  reviewList.replaceChildren();
  if(!selected.size){reviewList.append(elem('li','review-empty','Значки пока не отмечены.'));return;}
  for(const [id,note] of selected){
    const d=inventory.get(id);
    const row=elem('li','review-row');const head=elem('div','review-row-head');
    const picture=elem('img');picture.src=d.path;picture.alt='';
    const title=elem('strong',null,(d.person?d.person+' · ':'')+selectedLabel(d));
    const remove=elem('button','mark-icon','Убрать');remove.type='button';
    remove.setAttribute('aria-label','Убрать: '+selectedLabel(d));
    remove.addEventListener('click',()=>{
      selected.delete(id);saveReview();renderReview();syncButtons();
      (reviewList.querySelector('textarea')||review.querySelector('button')).focus();
    });
    const input=elem('textarea');input.rows=2;input.maxLength=500;
    input.placeholder='Что переделать? (необязательно)';input.value=note;
    input.setAttribute('aria-label','Что переделать: '+selectedLabel(d));
    input.addEventListener('input',()=>{selected.set(id,input.value);saveReview();reviewStatus.textContent='';if(!fallback.hidden)reviewText.value=exportReview();});
    head.append(picture,title,remove);row.append(head,input);reviewList.append(row);
  }
}
function exportReview(){
  return 'Миша, значки Amurio Sport на переделку:\n'+[...selected].map(([id,note])=>{
    const d=inventory.get(id);
    return '• '+(d.person?d.person+' · ':'')+selectedLabel(d)+' ['+id+']'+(note.trim()?': '+note.trim():'');
  }).join('\n');
}
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-mark]');if(!button)return;
 const id=button.dataset.mark;
 if(selected.has(id))selected.delete(id);else selected.set(id,'');
 saveReview();syncButtons();
});
reviewOpen.addEventListener('click',()=>{renderReview();review.showModal();});
review.addEventListener('close',()=>{if(!reviewOpen.parentElement.hidden)reviewOpen.focus();});
reviewCopy.addEventListener('click',async()=>{
 const value=exportReview();reviewText.value=value;
 try{await navigator.clipboard.writeText(value);fallback.hidden=true;reviewStatus.textContent='Скопировано. Вставь в чат.';}
 catch{
   fallback.hidden=false;reviewText.focus();reviewText.select();
   try{if(document.execCommand('copy'))reviewStatus.textContent='Скопировано. Вставь в чат.';else reviewStatus.textContent='Скопируй выделенный текст.';}
   catch{reviewStatus.textContent='Скопируй выделенный текст.';}
 }
});
for(const card of cards)card.querySelector('.caption').append(toggleButton(inventory.get(card.dataset.iconId)));

function section(title,items,subtitle){
 if(!items.length)return null;
 const node=elem('section','person-group');
 node.append(elem('h2',null,title));
 if(subtitle)node.append(elem('p','section-intro',subtitle));
 const grid=elem('div','grid library-grid');grid.append(...items.map(iconCard));node.append(grid);
 return node;
}
function revisionGallery(heading,edits,cls){
 const node=elem('section','person-group '+cls);
 node.append(elem('h2',null,heading),elem('p','section-intro','Под каждым значком есть превью в размере 52 px. Нажми на картинку, чтобы рассмотреть её крупно.'));
 const grid=elem('div','grid revision-grid');
 for(const draft of edits){
   const card=iconCard(draft);
   const thumb=elem('img','compare-thumb');thumb.src=draft.path;thumb.alt='';thumb.loading='lazy';
   const mini=elem('div','compare-small');mini.append(thumb,elem('span',null,'52 px'));
   card.querySelector('.caption').insertBefore(mini,card.querySelector('[data-mark]'));
   grid.append(card);
 }
 node.append(grid);return node;
}
const overview=byId('overview'),personPage=byId('person-page');
let activePerson;
function routePerson(initial=false){
 const p=people.find(p=>location.hash==='#person/'+p.id);
 const was=activePerson;
 activePerson=p;
 overview.hidden=Boolean(p);personPage.hidden=!p;
 document.title=p?p.name+' · Значки Amurio Sport':'Галерея значков · Amurio Sport';
 if(!p){
  if(was&&location.hash==='#characters')roster.querySelector('a[href="#person/'+was.id+'"]').focus({preventScroll:true});
  if(was&&location.hash){document.getElementById(location.hash.slice(1))?.scrollIntoView();}
  return;
 }
 byId('person-title').textContent=p.name;
 byId('person-role').textContent=p.role;
 const content=byId('person-content');content.replaceChildren();
 byId('person-portrait').hidden=p.id==='miguel';
 if(p.id==='miguel'){
   const card=elem('article','profile-proof');
   const image=makeArt('Мигель · новый портрет',p.path);image.dataset.zoomTitle='Мигель · новый портрет';
   card.append(image);content.append(card);
 }
 const all=[...inventory.values()];
 const proofs=sharedActivityProofs.filter(d=>d.characterIds.includes(p.id));
 // A named replacement supersedes the legacy alternatives on that character's page.
 const replaced=new Set(proofs.map(d=>d.activityId));
 const remaining=p.activities.filter(n=>!replaced.has(n)&&(p.id!=='rima'||n!==17));
 const groups=[
   section('Новые пробы',all.filter(d=>d.person===p.name&&d.group==='draft')),
   section('Значки из Sport',remaining.flatMap(n=>all.filter(d=>d.group==='base'&&d.activityId===n))),
   section('Другие варианты этих занятий',remaining.flatMap(n=>all.filter(d=>d.group==='people'&&d.activityId===n)),'Это общие варианты занятий, а не значки персонажа.')
 ].filter(Boolean);
 if(proofs.length)content.append(revisionGallery('Новые варианты',proofs,'character-proofs'));
 if(p.id==='daniel')content.append(revisionGallery('Обновлённые значки Дэна',danielEdits,'daniel-current'));
 if(groups.length)content.append(...groups);
 if(!content.childElementCount)content.append(elem('p','section-intro','Пока нет значков для этого персонажа.'));
 window.scrollTo(0,0);
 if(!initial)byId('person-title').focus({preventScroll:true});
}
byId('person-portrait').addEventListener('click',()=>{
 const p=activePerson;if(!p)return;
 trigger=byId('person-portrait');
 title.textContent=p.name+' · портрет';
 const isSprite=Number.isInteger(p.sprite);
 zoomed.hidden=isSprite;zoomSprite.hidden=!isSprite;
 if(isSprite){zoomSprite.dataset.variant=p.variant||'original';spriteStyle(zoomSprite,p.sprite);zoomSprite.setAttribute('aria-label',title.textContent);}
 else{zoomed.src=p.path;zoomed.alt=title.textContent;}
 dialog.showModal();
});
window.addEventListener('hashchange',()=>routePerson());
libraryRender();routePerson(true);syncButtons();
