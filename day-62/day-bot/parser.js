/* Возвращает только кандидатов. Неразобранный остаток запрещает запись. */
function dayScaleParse(raw,sections,metrics,words) {
  const clean=s=>String(s).toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}+−-]+/gu,' ').trim().replace(/\s+/g,' ');
  const wrap=s=>' '+clean(s)+' ';
  const parts=raw.toLowerCase().split(words.correction);
  if(parts.length>2||/[?«»"]/u.test(raw)) return [];
  const original=wrap(parts[0]), corrected=parts.length===2?wrap(parts[1]):null;
  const has=(text,name)=>clean(name)&&text.includes(wrap(name));
  const remove=(text,items)=>items.filter(Boolean).sort((a,b)=>b.length-a.length).reduce((s,t)=>s.replaceAll(wrap(t),' '),text);
  const all=[];
  for(const section of sections){
    const names=[section.t,section.w,...(words.sections[section.k]||[])].filter(Boolean);
    for(const metric of metrics.filter(m=>section.scales?.includes(m.k))){
      const mn=[metric.t,...(words.metrics[metric.k]||[])];
      const step=Number.isInteger(metric.lo)&&Number.isInteger(metric.hi);
      const labels=step?Array.from({length:metric.hi-metric.lo+1},(_,i)=>metric.w?.[i]||String(metric.lo+i)):metric.w||[];
      const choices=labels.map((label,i)=>({label,value:step?metric.lo+i:1+6*i/Math.max(labels.length-1,1)}));
      const aliases=label=>[label,...(words.labels[label]||[])];
      const stripped=remove(remove(original,names),mn);
      let found=false;
      for(const choice of choices){
        const target=corrected||stripped;
        if(!aliases(choice.label).some(w=>has(target,w)))continue;
        if(remove(remove(target,aliases(choice.label)),words.fillers).trim())continue;
        if(corrected && !choices.some(c=>aliases(c.label).some(w=>has(stripped,w))&&!remove(remove(stripped,aliases(c.label)),words.fillers).trim()))continue;
        all.push({section,metric,choice});found=true;
      }
      if(!corrected&&!found&&mn.some(w=>has(original,w))&&!remove(stripped,words.fillers).trim()){
        for(const choice of choices)all.push({section,metric,choice});
      }
    }
  }
  return all;
}
if(typeof module!=='undefined')module.exports=dayScaleParse;
