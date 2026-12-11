/* Sport 46.10 (Астамур, 04.12.2026): вкладка «Инструкции» карточки упражнения.
   Ролик во всю ширину, как остальные секции: вертикальный — в окне 3:4 (снизу обрезается только пустой пол), горизонтальный — 16:9.
   Под роликом подпись автора по лицензии. Техника — шаг за шагом вертикальной линией с кружками, как лента Журнала
   (те же .feed-list / .feed-item / .feed-dot), потом дыхание, частые ошибки, безопасность и источники.
   Данные: SEED.exerciseVideos (assets/exercise-media/v2, адреса уже полные) и SEED.exerciseTechnique (assets/exercise-library/v2/technique.json). */
const exerciseVideos=SEED.exerciseVideos||{items:{}},exerciseTechnique=SEED.exerciseTechnique||{sources:{},items:{}};
const techniqueIcons={pause:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
 play:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
 full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'};
function exerciseVideoHtml(id){
 const v=exerciseVideos.items?.[id];if(!v)return '';
 const url=path=>esc(path),host=String(v.creditUrl).replace(/^https?:\/\//,'').replace(/\/$/,'');
 return `<div class="ex-video${v.portrait?' is-portrait':''}${v.focus==='bottom'?' is-bottom':''}"><video src="${url(v.video)}"${v.cover?` poster="${url(v.cover)}"`:''} autoplay muted loop playsinline preload="metadata"></video>
 <div class="ex-video-controls"><button type="button" data-ex-video="speed" aria-label="Скорость">1×</button><button type="button" data-ex-video="play" aria-label="Пауза">${techniqueIcons.pause}</button><button type="button" data-ex-video="full" aria-label="На весь экран">${techniqueIcons.full}</button></div></div>
 <p class="ex-video-credit">Видео: ${esc(v.owner)} · <a href="${esc(v.creditUrl)}" target="_blank" rel="noopener">${esc(host)}</a></p>`;
}
function techniqueSource(p){
 // Без источника подписи нет: пометка «тренерская практика» только в данных и документах (Астамур 11.12.2026).
 if(!p.refs?.length)return '';
 return [...new Set(p.refs.map(k=>String(exerciseTechnique.sources[k]?.org||k).split(' (')[0]))].join(' · ');
}
// change — замена разделов (у варианта хвата без своей техники — своё исходное положение, exercise-families.js).
function exerciseTechniqueHtml(id,change=null){
 const own=exerciseTechnique.items?.[id];if(!own)return '';const t={...own,...(change||{})};
 const src=p=>{const s=techniqueSource(p);return s?`<small>${esc(s)}</small>`:''};
 const step=p=>`<li class="feed-item feed-sport"><span class="feed-dot"></span><div class="ex-step">${esc(p.text)}${src(p)}</div></li>`;
 const stage=name=>`<li class="ex-stage"><span class="feed-dot"></span><h4>${esc(name)}</h4></li>`;
 const card=(title,list)=>list?.length?`<h3 class="ex-tech-h">${title}</h3><ul class="ex-tech-card">${list.map(p=>`<li>${esc(p.text)}${src(p)}</li>`).join('')}</ul>`:'';
 const used=new Set();for(const list of [t.start,...t.phases.map(p=>p.steps),t.breathing,t.errors,t.safety])for(const p of list||[])for(const r of p.refs||[])used.add(r);
 const refs=[...used].map(k=>exerciseTechnique.sources[k]).filter(Boolean);
 return `<h3 class="ex-tech-h">Техника шаг за шагом</h3>
 <ol class="feed-list ex-steps">${[stage('Исходное положение'),...t.start.map(step),...t.phases.flatMap(ph=>[stage(ph.name),...ph.steps.map(step)])].join('')}</ol>
 ${card('Дыхание',t.breathing)}${card('Частые ошибки',t.errors)}${card('Безопасность',t.safety)}
 ${refs.length?`<h3 class="ex-tech-h">Источники</h3><ul class="ex-tech-card ex-tech-refs">${refs.map(s=>`<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.org)} — ${esc(s.title)}</a></li>`).join('')}</ul>`:''}`;
}
document.addEventListener('click',event=>{
 const b=event.target.closest('[data-ex-video]');if(!b)return;
 const v=b.closest('.ex-video')?.querySelector('video');if(!v)return;
 const kind=b.dataset.exVideo;
 if(kind==='play'){if(v.paused){v.play().catch(()=>{});b.innerHTML=techniqueIcons.pause;b.setAttribute('aria-label','Пауза')}else{v.pause();b.innerHTML=techniqueIcons.play;b.setAttribute('aria-label','Смотреть')}}
 else if(kind==='speed'){v.playbackRate=v.playbackRate===1?0.5:1;b.textContent=v.playbackRate===1?'1×':'0,5×'}
 else{try{if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();else v.requestFullscreen()}catch(e){}}
});
