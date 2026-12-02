/* Ручка листа стоит сама по себе (Астамур, 02.12.2026): при прокрутке листа содержимое уходит под ручку и не
 * просвечивает сквозь неё — как в листе тренировки, где ручка над прокруткой. Ручка остаётся «липкой», но получает
 * ровно тот кусок фона листа, что под ней, и тянется на всю ширину листа: полосы не видно, текст под ней скрыт.
 * Фон листа считается от самого листа (на iPhone fixed-фон и так не работает), поэтому кусок совпадает везде. */
function gripEdgeFit(sheet){
 const g=sheet.querySelector(':scope>.grip');if(!g)return;
 if(getComputedStyle(g).position!=='sticky')return;
 const cs=getComputedStyle(sheet),pl=parseFloat(cs.paddingLeft)||0,pr=parseFloat(cs.paddingRight)||0;
 Object.assign(g.style,{marginLeft:-pl+'px',marginRight:-pr+'px',width:sheet.clientWidth+'px',borderRadius:'0',
  backgroundColor:cs.backgroundColor,backgroundImage:cs.backgroundImage,backgroundRepeat:'no-repeat',
  backgroundSize:sheet.clientWidth+'px '+sheet.clientHeight+'px',backgroundPosition:'0 0'});
}
{const seen=new WeakSet(),ro=new ResizeObserver(list=>{for(const e of list)gripEdgeFit(e.target);});
 const scan=()=>{for(const s of document.querySelectorAll('#modal-root .sheet')){gripEdgeFit(s);if(!seen.has(s)){seen.add(s);ro.observe(s);}}};
 const start=()=>{const root=document.getElementById('modal-root');if(!root)return;new MutationObserver(scan).observe(root,{childList:true,subtree:true});scan();};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();}
