// Блок «Мебель»: одно окно, модель крутят пальцем, снизу превью всех предметов. three.js грузится, когда до блока долистали.
{
const AV='Автор: Бутба Астамур Геннадьевич. Для изготовления требуется получить права у автора.';
const Y=[['#2f659b','#f6f1e4','#1f4a8c','#fbf4e2'],['#b17c48','#4f9a5b','#3d8549','#fbf4e2'],['#b17c48','#e3ad3f','#e0a63a','#fbf4e2'],['#f6f1e4','#c2492f','#c2412c','#fbf4e2']];   // рама, рейки, подушка: стулья двора
const K=[['#cf3a7c','#a3285f'],['#2f689c','#1c4a76'],['#e8803a','#c0601f'],['#8d9a4e','#6b773a']];   // кресла зала кофейни, третий стол
const krug=(f,r,c,k)=>[45,135,225,315].map((g,i)=>{const q=g*Math.PI/180,x=r*Math.cos(q),z=r*Math.sin(q);return {f,x,z,a:Math.atan2(-x,-z),c:k(c[i])}});
const dv=c=>({'#2f659b':c[0],'#f6f1e4':c[1],'#1f4a8c':c[2]}),man=c=>({'#2a62a0':c[0],'#143e78':c[1]});
const M=[
 ['besedka','Мини-беседка','210 × 140 см, высота 228 см','Две лавки и стол, места на четверых. Стоит на пристани у двора таверны.',1,-28],
 ['diner','Кресло «Мандарин»','62 × 61 см, высота 75 см, сиденье 45 см','Зал кофейни и спа.',0,-30,{c:man(K[0])}],
 ['barnyy','Барное кресло «Мандарин»','48 × 46 см, высота 97 см, сиденье 76 см','У стойки кофейни.',0,-30],
 ['lounge','Кресло «Мандарин» для отдыха','98 × 103 см, высота 92 см','Спа и номер 303.',0,-32],
 ['stol-mandarin','Стол «Мандарин»','Диаметр 80 см, высота 72 см','Столешница из долек с латунными полосками.',0,-20,{k:krug('diner',.72,K,man),n:['С креслами','Только стол']}],
 ['stul-dvor','Стул двора','46 × 54 см, высота 88 см, сиденье 47 см','Двор таверны.',1,-32],
 ['stol-dvor','Стол двора','Диаметр 120 см, высота 75 см','Двор таверны.',1,-20,{k:krug('stul-dvor',.86,Y,dv),n:['Со стульями','Только стол']}],
 ['divan-dvor','Диван двора','210 × 72 см, высота 88 см','Стоит у ограды, из рейки, с мягкими подушками.',1,-28],
 ['stul-pletenyy','Плетёный стул','50 × 46 см, высота 67 см, сиденье 45 см','Терраса спа.',1,-32]];
// цвета в кружочках: только принятые
const pol2=(a,b)=>`linear-gradient(90deg,${a} 33%,${b} 33% 66%,${a} 66%)`,tem=c=>'#'+[1,3,5].map(i=>Math.round(parseInt(c.slice(i,i+2),16)*.68).toString(16).padStart(2,'0')).join('');
const NAV=[['синий','#2b5f94'],['красный','#c2412c'],['бирюзовый','#2f97a0'],['жёлтый','#e0a63a'],['коралловый','#d9705a'],['голубой','#8fc1cf']],POD=[['бирюзовые','#2f97a0'],['синие','#2b5f94'],['песочные','#c8965c'],['рыжие','#c96a3c'],['красные','#c2412c'],['жёлтые','#e0a63a']];
const STU=[['синий, белые рейки','#2f659b','#f6f1e4','#1f4a8c'],['дерево, зелёные рейки','#b17c48','#4f9a5b','#3d8549'],['бирюзовый, белые рейки','#36978f','#f6f1e4','#2f8f86'],['дерево, синие рейки','#b17c48','#2f659b','#1f4a8c'],['белый, красные рейки','#f6f1e4','#c2492f','#c2412c'],['дерево, жёлтые рейки','#b17c48','#e3ad3f','#e0a63a']];
const KRE=[['фуксия','#cf3a7c'],['синий','#2f689c'],['оранжевый','#e8803a'],['оливковый','#8d9a4e'],['бирюзовый','#2f9c9a']];
const CV={besedka:[['Навес',NAV.map(c=>[c[0],pol2(c[1],'#fbf4e2'),c[1]])],['Подушки',POD.map(c=>[c[0],c[1],c[1]])]],diner:[['Цвет',KRE.map(c=>[c[0],c[1],{'#2a62a0':c[1],'#143e78':tem(c[1])}])]],'stul-dvor':[['Цвет',STU.map(c=>[c[0],pol2(c[1],c[2]),{'#2f659b':c[1],'#f6f1e4':c[2],'#1f4a8c':c[3]}])]]},VY={besedka:[4,0],diner:[0],'stul-dvor':[0]};
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)],N=M.length,PI=Math.PI;
const s=$('#mebel3d')||$('#mebel');
s.innerHTML=`<div class="${s.id=="mebel"?"w":""}"><div class="top"><h2>Мебель</h2></div>
<div class="mkr"><div class="okno" tabindex="0" role="group" aria-label="Предмет можно повернуть пальцем или стрелками влево и вправо"><img alt="" decoding="sync"><canvas hidden></canvas><div class="para" role="group" aria-label="Что показать"><button aria-pressed="true"></button><button aria-pressed="false"></button></div>
<svg class="ruka" viewBox="0 0 120 30" aria-hidden="true"><path d="M8 9c22 18 82 18 104 0M8 9l1 11M8 9l11 1M112 9l-1 11M112 9l-11 1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></div>
<div class="kvm">${M.map((m,i)=>`<button data-i="${i}" aria-label="${m[1]}"><img src="mebel/${m[0]}-${m[0]=='besedka'?'in':'sh'}.webp" alt="" loading="lazy"></button>`).join('')}</div>
<div class="opis">${M.map(m=>`<div hidden><b>${m[1]}</b><p class="raz">${m[2]}</p>${(CV[m[0]]||[]).map((x,g)=>`<div class="cv"><p>${x[0]}: <strong aria-live="polite"></strong></p><div>${x[1].map((c,i)=>`<button data-g="${g}" data-c="${i}" aria-label="${x[0]}: ${c[0]}" style="background:${c[1]}"></button>`).join('')}</div></div>`).join('')}<p>${m[3]}</p>${m[4]?`<p>${AV}</p>`:''}</div>`).join('')}</div></div></div>`;
const ok=$('.okno',s),im=$('img',ok),cv=$('canvas',ok),para=$('.para',s),pb=$$('button',para),ruka=$('.ruka',s),pod=$$('.opis>div',s),kv=$$('.kvm button',s);
let n=0,odin=false,yaw=M[0][5],gotov=false,T,R,S,cam,G,B0,U,pol,chisto=false,q=0,zhdu=0,krutili=false;const kesh={},dan={};

const razbor=async f=>{const r=await fetch(`mebel/${f}.bin`);if(!r.ok)throw Error(f);const b=await r.arrayBuffer(),l=new DataView(b).getUint32(0,true),J=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,l))),o=4+l;
 const A={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5122:Int16Array,5120:Int8Array},Z={SCALAR:1,VEC2:2,VEC4:4};
 const at=i=>{const a=J.acc[i],v=J.views[a.bufferView];return new T.BufferAttribute(new A[a.componentType](b.slice(o+v.byteOffset,o+v.byteOffset+v.byteLength)),Z[a.type],!!a.normalized)};
 const tx=await Promise.all(J.img.map(([a,k])=>new Promise((y,no)=>{const i=new Image;i.onload=()=>{const t=new T.Texture(i);t.encoding=T.sRGBEncoding;t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;y(t)};i.onerror=no;let q='';const u=new Uint8Array(b,o+a,k);for(let p=0;p<k;p+=8192)q+=String.fromCharCode(...u.subarray(p,p+8192));i.src='data:image/jpeg;base64,'+btoa(q)})));
 return {J,tx,geo:J.prim.map(p=>{const g=new T.BufferGeometry();g.setAttribute('position',at(p.a.POSITION));g.setAttribute('normal',at(p.a.NORMAL));if('TEXCOORD_0' in p.a)g.setAttribute('uv',at(p.a.TEXCOORD_0));g.setIndex(at(p.i));g.boundingSphere=new T.Sphere(new T.Vector3(),1e6);return g})}};
const vzyat=f=>dan[f]||(dan[f]=razbor(f).catch(e=>{delete dan[f];throw e}));
// тонкий тёмный контур, как на рисунках альбома
const kontur=sk=>{const m=new T.MeshBasicMaterial({color:new T.Color('#1c2f38').convertSRGBToLinear(),side:T.BackSide});m.onBeforeCompile=p=>{p.vertexShader=p.vertexShader.replace('#include <begin_vertex>',`vec3 transformed=position+normal*${(.0024/sk).toFixed(3)};`)};m.customProgramCacheKey=()=>'k'+sk;return m};
const predmet=(d,zam={})=>{const g=new T.Group(),sk=d.J.scale;d.J.prim.forEach((p,i)=>{const m=d.J.mat[p.m],o={metalness:m.m,roughness:m.r,side:T.DoubleSide};const c=new T.Color(zam[m.c]||m.c).convertSRGBToLinear();o.color=c;if(m.t!=null)o.map=d.tx[m.t];const e=new T.Mesh(d.geo[i],new T.MeshStandardMaterial(o));e.userData.c=m.c;e.castShadow=e.receiveShadow=true;g.add(e,new T.Mesh(d.geo[i],kontur(sk)))});g.scale.setScalar(d.J.scale);return g};
const sobrat=async i=>{const m=M[i],o=m[6]||{},fs=[m[0],...new Set((o.k||[]).map(k=>k.f))],d=await Promise.all(fs.map(vzyat));if(kesh[i])return kesh[i];
 const g=new T.Group(),a=predmet(d[0],o.c),kr=new T.Group();g.add(a,kr);for(const k of o.k||[]){const p=predmet(d[fs.indexOf(k.f)],k.c);p.position.set(k.x,0,k.z);p.rotation.y=k.a;kr.add(p)}
 const [lo,hi]=d[0].J.box,rad=Math.max(...[lo,hi].flatMap(p=>[lo,hi].map(z=>Math.hypot(p[0],z[2]))));let r2=rad,h2=hi[1];if(o.k){const b=d[1].J.box;r2=Math.hypot(o.k[0].x,o.k[0].z)+Math.max(-b[0][2],b[1][2]);h2=Math.max(h2,b[1][1])}
 return kesh[i]={g,kr,vse:[r2,h2],odin:[rad,hi[1]]}};
const gruz=u=>new Promise((y,no)=>{const c=document.createElement('script');c.src=u;c.onload=y;c.onerror=no;document.head.append(c)});
const nachat=()=>{R=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.outputEncoding=T.sRGBEncoding;R.shadowMap.enabled=true;R.shadowMap.type=T.PCFSoftShadowMap;
 S=new T.Scene();cam=new T.PerspectiveCamera(26,1,.1,60);
 // мягкая светлая комната, чтобы металл блестел
 const E=new T.Scene(),box=(w,h,d,x,y,z,c)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:c,side:T.DoubleSide}));m.position.set(x,y,z);E.add(m)};
 box(20,12,20,0,4,0,new T.Color(.42,.42,.41));box(20,.1,20,0,-1.9,0,new T.Color(.34,.31,.27));box(9,.1,9,0,9.6,0,new T.Color(2.4,2.35,2.2));box(.1,7,6,-9.6,4,3,new T.Color(1.9,2,2.1));box(.1,8,1.6,9.6,4,1,new T.Color(1.5,1.4,1.2));box(3,7,.1,3,4,9.6,new T.Color(.12,.14,.17));
 const P=new T.PMREMGenerator(R);S.environment=P.fromScene(E,.03).texture;P.dispose();
 S.add(new T.HemisphereLight('#ffffff','#e8dcc6',.26));
 const l=new T.DirectionalLight('#fff4e0',.56);l.position.set(-2.6,6,4.2);l.castShadow=true;const c=l.shadow.camera;c.left=c.bottom=-2.4;c.right=c.top=2.4;c.near=.5;c.far=14;l.shadow.mapSize.set(2048,2048);l.shadow.normalBias=.012;l.shadow.bias=-.0004;l.shadow.radius=3;S.add(l);
 pol=new T.Mesh(new T.PlaneGeometry(14,14),new T.ShadowMaterial({color:'#10283a',opacity:.24}));pol.rotation.x=-PI/2;pol.receiveShadow=true;S.add(pol);G=new T.Group();S.add(G);gotov=true};
// угол спа, где большой стол: камера та же, что у снятого фона, предмет стоит под лампой
const UG={C:[-3.4,1.896,-2.7],n:-2.267,w:2*Math.tan(1.1170107/2),k:849/1200,s:-.2437488},SPA={diner:1.55,barnyy:1.75,lounge:1.85,'stol-mandarin':3.05,'stul-pletenyy':1.45};
const spa=a=>{pol.material.color.set('#000000');pol.material.opacity=.42;const m=M[n],D=Math.hypot(UG.C[0],UG.C[2]),W=(odin?1.75:SPA[m[0]])/D,cx=0,H=odin?.36:n===4?.42:kesh[n].odin[1]/2,cy=(H-UG.C[1])/D+(n===4?.05:.02);
 const sh=a>1?W*a:W,vy=sh/a,l=cx-sh/2,b=cy-vy/2,x0=-UG.w/2,h=UG.w*UG.k,y0=UG.s*UG.w-h/2;
 cam.position.set(...UG.C);cam.rotation.set(0,UG.n,0);cam.updateMatrixWorld();cam.projectionMatrix.makePerspective(l*.1,(l+sh)*.1,(b+vy)*.1,b*.1,.1,60);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
 U.repeat.set(sh/UG.w,vy/h);U.offset.set((l-x0)/UG.w,(b-y0)/h);U.updateMatrix();S.background=U;R.render(S,cam);ruka.style.color='#fff'};
const kadr=()=>{q=0;if(!gotov||(n?!G.children[0]||!kesh[n]:!B0))return;const w=ok.clientWidth,h=ok.clientHeight;if(!w)return;const p=Math.min(devicePixelRatio||1,2);if(R.getPixelRatio()!==p)R.setPixelRatio(p);const z=R.getSize(new T.Vector2);ruka.style.color='';if(z.x!==w||z.y!==h)R.setSize(w,h,false);
 if(!n){R.outputEncoding=T.LinearEncoding;B0.risuy(R,yaw,w/h,!chisto);return}R.outputEncoding=T.sRGBEncoding;
 const k=kesh[n],[r,H]=odin?k.odin:k.vse;k.kr.visible=!odin;G.rotation.y=yaw*PI/180;
 pol.material.color.set('#10283a');pol.material.opacity=.24;const a=w/h;if(U&&!chisto&&SPA[M[n][0]]){spa(a);return}const pri=!chisto&&B0&&!SPA[M[n][0]],t=Math.tan(13*PI/180),kn=!!M[n][6]?.k,naklon=(pri?kn?17:9:kn?25:14)*PI/180,vis=(H*Math.cos(naklon)+2*r*Math.sin(naklon))/2,D=Math.max(vis/t,r/(t*Math.min(a,1)))*(pri?1.14:1.05)+r*.62+(kn?.35:0);
 cam.aspect=a;cam.position.set(0,H/2+D*Math.sin(naklon),D*Math.cos(naklon));cam.lookAt(0,H/2,0);cam.setViewOffset(a*1e3,1e3,0,kn?-55:0,a*1e3,1e3);cam.updateProjectionMatrix();S.background=null;if(pri){R.outputEncoding=T.LinearEncoding;B0.prichal(R,cam);R.outputEncoding=T.sRGBEncoding;R.autoClear=false;R.clearDepth();R.render(S,cam);R.autoClear=true}else R.render(S,cam)};
const risuy=()=>{if(!q)q=requestAnimationFrame(kadr)};
const kraska=()=>{const m=M[n][0],c=CV[m];if(!c)return;const v=VY[m],p=pod[n];$$('.cv',p).forEach((e,g)=>{$('strong',e).textContent=c[g][1][v[g]][0];$$('button',e).forEach((b,i)=>b.setAttribute('aria-pressed',i===v[g]))});
 if(m==='besedka'){B0?.cvet(c[0][1][v[0]][2],c[1][1][v[1]][2])}else kesh[n]?.g.children[0].traverse(e=>{const z=c[0][1][v[0]][2][e.userData.c];if(z)e.material.color.set(z).convertSRGBToLinear()})};
$$('.cv button',s).forEach(b=>b.onclick=()=>{VY[M[n][0]][+b.dataset.g]=+b.dataset.c;kraska();risuy()});
const ugol=()=>new Promise((y,no)=>{const i=new Image;i.onload=()=>{const t=new T.Texture(i);t.encoding=T.sRGBEncoding;t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.matrixAutoUpdate=false;t.needsUpdate=true;y(t)};i.onerror=no;i.src='mebel/ugol-spa.webp'});
const stav=async()=>{const i=n,z=++zhdu;try{if(!i){if(!B0){if(!window.besedka)await gruz('mebel/besedka.js');B0=window.besedka(T)}if(z!==zhdu)return;kraska();kadr();gotovo=true;cv.hidden=false;im.style.visibility='hidden';return}const k=await sobrat(i);if(SPA[M[i][0]]&&!U&&!chisto)U=await ugol();else if(!SPA[M[i][0]]&&!B0){await gruz('mebel/besedka.js');B0=window.besedka(T)}if(z!==zhdu)return;G.clear();G.add(k.g);kraska();kadr();gotovo=true;cv.hidden=false;im.style.visibility='hidden'}catch(e){if(z===zhdu){cv.hidden=true;im.style.visibility=''}}};
const shir=matchMedia('(min-width:800px)'),prev=f=>`mebel/${f}-${f=='besedka'&&!shir.matches?'in':'sh'}.webp`;let gotovo=false;
const vybor=i=>{n=(i+N)%N;const m=M[n];odin=false;yaw=m[5];im.alt=m[1];ruka.style.color=SPA[m[0]]?'#fff':'';const est=gotov&&(n?kesh[n]:B0);
 // превью снято тем же кадром, что и модель: старая картинка уходит, только когда новая уже раскрыта
 im.src=prev(m[0]);gotovo=false;if(!est){const z=n;im.style.visibility='';im.decode().catch(()=>{}).then(()=>{if(z===n&&!gotovo)cv.hidden=true})}pod.forEach((p,j)=>p.hidden=j!==n);kv.forEach((k,j)=>{k.classList.toggle('on',j===n);k.setAttribute('aria-pressed',j===n)});
 const x=m[6]?.n;para.hidden=!x;if(x)pb.forEach((b,j)=>{b.textContent=x[j];b.setAttribute('aria-pressed',!j)});kraska();if(gotov)stav()};
pb.forEach((b,j)=>b.onclick=()=>{odin=!!j;pb.forEach((c,e)=>c.setAttribute('aria-pressed',e===j));risuy()});
kv.forEach((k,i)=>k.onclick=()=>{vybor(i);if(ok.getBoundingClientRect().top<50)s.scrollIntoView({behavior:'instant'})});
const krut=v=>{yaw=v;if(!krutili){krutili=true;ruka.classList.add('net-ruki')}risuy()};
let ot=null;ok.addEventListener('pointerdown',e=>{if(e.target.closest('button')||!gotov)return;ot=[e.clientX,yaw];ok.setPointerCapture(e.pointerId)});
ok.addEventListener('pointermove',e=>{if(ot)krut(ot[1]+(e.clientX-ot[0])*.55)});for(const t of ['pointerup','pointercancel'])ok.addEventListener(t,()=>ot=null);
ok.addEventListener('keydown',e=>{const d={ArrowLeft:-15,ArrowRight:15}[e.key];if(d&&e.target===ok){e.preventDefault();krut(yaw+d)}});
new ResizeObserver(risuy).observe(ok);vybor(0);
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();cv.hidden=true;im.style.visibility=''});cv.addEventListener('webglcontextrestored',()=>{cv.hidden=false;im.style.visibility='hidden';risuy()});
const io=new IntersectionObserver(es=>{if(!es.some(e=>e.isIntersecting))return;io.disconnect();if(shir.matches)M.forEach(m=>{new Image().src=prev(m[0])});gruz('mebel/three-r128.js').then(()=>{T=window.THREE;nachat();return stav()}).catch(()=>ruka.remove())},{rootMargin:'700px 0px'});io.observe(s);
window.mebelSnimok=async i=>{vybor(i);await stav();kadr();return cv.toDataURL('image/png')};   // для превью, src/prevyu.js
}
