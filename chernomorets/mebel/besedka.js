// Мини-беседка на пристани: код из каталога мини-беседки (dvorik/katalog-besedka/index.html), правки формы вносить там же.
window.besedka=T=>{
const PI=Math.PI;
const COL=[['#2b5f94','#2f97a0','Синий','бирюзовые подушки'],['#c2412c','#c8965c','Красный','песочные подушки'],['#2f97a0','#c96a3c','Бирюзовый','рыжие подушки'],['#e0a63a','#c8965c','Жёлтый','песочные подушки'],['#d9705a','#2b5f94','Коралловый','синие подушки'],['#8fc1cf','#2f97a0','Голубой','бирюзовые подушки']];
const V=(x,y,z)=>new T.Vector3(x,y,z),lam=(c,o)=>new T.MeshLambertMaterial({color:c,...o}),flat=c=>new T.MeshBasicMaterial({color:c,side:T.BackSide});
const M={ink:lam('#fbf8ee'),edge:flat('#55666d'),board:lam('#fbf8ee'),bedge:flat('#55666d'),table:lam('#f4f1ea'),tedge:flat('#55666d'),cream:lam('#fbf4e2',{side:T.DoubleSide}),seam:lam('#4a3d33')};
// ---------- one mini pavilion, metres: x across, y up, z depth
const HW=1.05,FZ=.58,CZ=.70,SEAT=.385,arch=x=>2.28-.48*Math.abs(x/HW)**2.2;
const post=new T.CatmullRomCurve3([[.66,0],[.715,.42],[.80,.85],[.895,1.25],[.97,1.60],[1,1.815]].map(p=>V(p[0],p[1],0)));
const px=y=>{let a=0,b=1;for(let i=0;i<24;i++){const m=(a+b)/2;post.getPoint(m).y<y?a=m:b=m}return post.getPoint(a).x};
const add=(g,geo,mat,p=[0,0,0],r=0,sh=true)=>{const m=new T.Mesh(geo,mat);m.position.set(...p);m.rotation.z=r;m.castShadow=m.receiveShadow=sh;g.add(m);return m};
const box=(g,w,h,d,p,mat,edge,r=0,t=.004)=>{add(g,new T.BoxGeometry(w,h,d),mat,p,r);add(g,new T.BoxGeometry(w+2*t,h+2*t,d+2*t),edge,p,r,false)};
const tube=(g,pts,r,mat,edge,n)=>{const c=pts.getPoint?pts:new T.CatmullRomCurve3(pts);n=n||Math.max(2,pts.length*2||30);const o=add(g,new T.TubeGeometry(c,n,r,10),mat);if(edge)add(g,new T.TubeGeometry(c,n,r+.005,10),edge,[0,0,0],0,false);return o};
const line=(a,b)=>new T.LineCurve3(V(...a),V(...b));
const pad=(w,d,h,r)=>{const s=new T.Shape(),a=w/2-.012,b=d/2-.012;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
  const g=new T.ExtrudeGeometry(s,{depth:h-.02,bevelThickness:.01,bevelSize:.012,bevelSegments:3,curveSegments:6});g.rotateX(-PI/2);g.translate(0,.01,0);return [g,s.getPoints(6)]};
const build=(c0,c1)=>{
  const g=new T.Group(),cl=new T.Group(),mc=lam(c0,{side:T.DoubleSide}),mp=lam(c1),dark=lam(new T.Color(c1).multiplyScalar(.6));g.add(cl);
  for(const z of [-FZ,FZ]){
    const a=[];for(let i=0;i<=40;i++){const x=-HW+2*HW*i/40;a.push(V(x,arch(x)-.037,z))}tube(g,a,.016,M.ink,M.edge,60);
    for(const s of [-1,1]){tube(g,post.getPoints(24).map(p=>V(s*p.x,p.y,z)),.016,M.ink,M.edge,40);tube(g,line([s*px(SEAT),SEAT,z],[s*.30,SEAT,z]),.014,M.ink,M.edge,2);tube(g,line([s*.345,SEAT,z],[s*.345,0,z]),.014,M.ink,M.edge,2)}
    box(g,1.36,.012,.045,[0,.008,z],M.ink,M.edge,0,.003)}
  for(const x of [-HW+.01,-.55,0,.55,HW-.01])tube(g,line([x,arch(x)-.037,-FZ],[x,arch(x)-.037,FZ]),.010,M.ink,M.edge,2);
  const P=pad(1.16,.36,.04,.05);   // one cushion for the whole bench
  for(const s of [-1,1]){
    for(const y of [.68,.85])box(g,.03,.13,1.2,[s*(px(y)-.034),y,0],M.board,M.bedge,-s*Math.atan((px(y+.05)-px(y-.05))/.1));
    for(let i=0;i<3;i++)box(g,.112,.03,1.2,[s*(.355+i*.125),.416,0],M.board,M.bedge);
    {const q=new T.Group();q.position.set(s*.475,.432,0);q.rotation.y=PI/2;g.add(q);add(q,P[0],mp);
      for(const y of [.006,.034])tube(q,new T.CatmullRomCurve3(P[1].slice(1).map(p=>V(p.x*1.021,y,p.y*1.07)),true,'catmullrom',.1),.0045,dark,null,70)}}
  const tb=new T.Group();g.add(tb);
  // table 56 x 120: on each frame one leg with a cross bar, welded to the bottom strip like the bench supports
  box(tb,.56,.035,1.2,[0,.7325,0],M.table,M.tedge);
  for(const z of [-FZ,FZ]){tube(tb,line([-.22,.70,z],[.22,.70,z]),.014,M.ink,M.edge,2);tube(tb,line([0,.70,z],[0,.01,z]),.016,M.ink,M.edge,2)}
  const ice=food(tb);
  // cloth: 13 stripes, scallops front and back
  const N=13,w=2*HW/N;
  for(let i=0;i<N;i++){const m=i%2?mc:M.cream,x0=-HW+i*w,pos=[],id=[];
    for(let j=0;j<=6;j++){const x=x0+w*j/6;pos.push(x,arch(x),-CZ,x,arch(x),CZ);if(j<6){const a=j*2;id.push(a,a+1,a+2,a+1,a+3,a+2)}}
    const b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(pos,3));b.setIndex(id);b.computeVertexNormals();add(cl,b,m);
    const top=[],bot=[],ya=arch(x0),yb=arch(x0+w);
    for(let j=0;j<=6;j++){const x=x0+w*j/6;top.push([x,arch(x)])}
    for(let j=0;j<=14;j++){const t=PI*j/14,x=x0+w/2-w/2*Math.cos(t),f=(x-x0)/w;bot.push([x,ya+(yb-ya)*f-.136-.067*Math.sin(t)])}
    const s=new T.Shape([...top,...bot.slice().reverse()].map(p=>new T.Vector2(...p))),sg=new T.ShapeGeometry(s);
    for(const z of [-CZ,CZ]){add(cl,sg,m,[0,0,z]);tube(cl,[V(...top[0],z),...bot.map(p=>V(...p,z)),V(...top[6],z)],.0028,M.seam,null,40)}}
  for(const z of [-CZ,CZ]){const a=[];for(let i=0;i<=40;i++){const x=-HW+2*HW*i/40;a.push(V(x,arch(x)+.001,z))}tube(cl,a,.005,M.seam,null,60)}
  for(const s of [-1,1])tube(cl,line([s*HW,1.80,-CZ],[s*HW,1.80,CZ]),.005,M.seam,null,2);
  g.cloth=cl;g.table=tb;g.ice=ice;g.tint=(a,b)=>{mc.color.set(a);mp.color.set(b);dark.color.set(b).multiplyScalar(.6)};return g};
// ice cream scoops in stemmed glass coupes, glasses with straws
const food=g=>{const gl=new T.MeshLambertMaterial({color:'#cfe9ef',transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false}),st=lam('#d3e8ed'),ln=lam('#6f8f9b'),se=flat('#6b4a3c');
  const ice=new T.Group();g.add(ice);   // shown only in the first picture
  const pt=a=>a.map(q=>new T.Vector2(...q));
  const foot=new T.LatheGeometry(pt([[0,0],[.040,0],[.040,.004],[.012,.010],[.006,.018],[.006,.058],[.012,.066]]),28);
  const bowl=new T.LatheGeometry(pt([[.010,.064],[.034,.072],[.052,.088],[.061,.110],[.066,.122]]),32);
  const ring=(q,r,y,t)=>{const m=add(q,new T.TorusGeometry(r,t,8,40),ln,[0,y,0]);m.rotation.x=PI/2;m.castShadow=false};
  const ball=new T.SphereGeometry(.033,22,16),hull=new T.SphereGeometry(.0358,22,16);
  const VA='#fff0c2',ST='#f08fa0',PI_='#a9cf8c',CH='#8a5a40',LE='#f7d65a',BL='#a99ad6';
  for(const [x,z,r,c] of [[-.15,.33,.4,[ST,VA,PI_]],[.16,.24,2.3,[CH,VA,ST]],[-.16,-.25,1.2,[LE,BL,VA]],[.15,-.35,3.4,[PI_,ST,CH]]]){
    const q=new T.Group();q.position.set(x,.751,z);q.rotation.y=r;ice.add(q);
    add(q,foot,st);ring(q,.040,.003,.0022);
    c.forEach((f,i)=>{const t=i*2*PI/3,p=[.030*Math.cos(t),.122+(i==2?.012:0),.030*Math.sin(t)];add(q,ball,lam(f),p);add(q,hull,se,p,0,false)});
    add(q,bowl,gl).castShadow=false;ring(q,.066,.122,.0026)}
  for(const [x,z,c] of [[.12,.45,'#e8b84a'],[-.17,.12,'#d9705a'],[.17,.03,'#e8b84a'],[-.11,-.46,'#d9705a']]){add(g,new T.CylinderGeometry(.034,.028,.085,18),lam(c),[x,.795,z]);add(g,new T.CylinderGeometry(.038,.030,.125,18,1,true),new T.MeshLambertMaterial({color:'#dff1f4',transparent:true,opacity:.45,side:T.DoubleSide}),[x,.813,z]).castShadow=false;tube(g,line([x-.01,.78,z],[x+.035,.945,z+.01]),.0045,lam('#c2412c'),null,2)}
  return ice};
// ---------- textures drawn on a canvas
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const tex=(w,h,draw,rx,ry)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(rx,ry);t.anisotropy=8;return t};
const deckT=(rx,ry)=>tex(1024,1024,x=>{for(let i=0;i<8;i++){let at=-rnd()*500;while(at<1024){const l=420+rnd()*380,d=(rnd()-.5)*16;x.fillStyle=`rgb(${195+d},${154+d},${107+d})`;x.fillRect(at,i*128,l,128);x.fillStyle='#9c7449';x.fillRect(at,i*128,5,128);at+=l}x.fillStyle='#7d5832';x.fillRect(0,i*128,1024,7)}},rx,ry);
const ropeT=tex(64,16,x=>{x.fillStyle='#efe2c4';x.fillRect(0,0,64,16);x.fillStyle='#a88a5c';x.beginPath();x.moveTo(8,0);x.lineTo(26,0);x.lineTo(44,16);x.lineTo(26,16);x.fill()},26,1);
const stoneT=tex(1024,256,x=>{x.fillStyle='#6f685c';x.fillRect(0,0,1024,256);for(let r=0;r<3;r++){let at=0;while(at<1024){const w=Math.min(1024-at,50+rnd()*80),c=['#e6dcc2','#cfc5ad','#b9b2a2','#ded3b6','#a9a498'][rnd()*5|0];x.fillStyle=c;x.beginPath();const y=r*85+4,q=8;x.moveTo(at+q,y+rnd()*8);x.lineTo(at+w-q,y+rnd()*8);x.lineTo(at+w-4,y+40);x.lineTo(at+w-q,y+72+rnd()*6);x.lineTo(at+q,y+72+rnd()*6);x.lineTo(at+3,y+40);x.fill();at+=w}}},3,1);
const sandT=(rx,ry)=>tex(512,512,x=>{x.fillStyle='#e4dcc6';x.fillRect(0,0,512,512);for(let i=0;i<70;i++){x.fillStyle=['#cbbfa4','#b9ae98','#d6cbb0'][rnd()*3|0];x.beginPath();x.ellipse(rnd()*512,rnd()*512,5+rnd()*9,4+rnd()*5,0,0,7);x.fill()}},rx,ry);
const sky=(a,b)=>{const t=tex(4,256,x=>{const g=x.createLinearGradient(0,0,0,256);g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.fillRect(0,0,4,256)},1,1);t.wrapS=t.wrapT=T.ClampToEdgeWrapping;return t};
const ground=(g,w,d,x,y,z,mat,sh)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d),mat);m.rotation.x=-PI/2;m.position.set(x,y,z);m.receiveShadow=!!sh;g.add(m);return m};
const basic=o=>new T.MeshBasicMaterial(o),wood=lam('#8f6540'),wedge=flat('#4f3420');
const rail=(g,pts)=>{const ro=lam('#ffffff',{map:ropeT});pts.forEach(([x,z],i)=>{add(g,new T.CylinderGeometry(.045,.05,.96,14),wood,[x,.48,z]);add(g,new T.CylinderGeometry(.051,.056,.97,14),wedge,[x,.48,z],0,false);const n=pts[i+1];if(n)for(const h of [.88,.46]){const c=new T.QuadraticBezierCurve3(V(x,h,z),V((x+n[0])/2,h-.13,(z+n[1])/2),V(n[0],h,n[1]));add(g,new T.TubeGeometry(c,16,.017,8),ro)}})};
const light=(sc,size,cx=0,far=30)=>{sc.add(new T.HemisphereLight('#ffffff','#efe6d2',.80));const l=new T.DirectionalLight('#fff6e4',.34);l.position.set(cx-size*.75,size*2,size*1.35);l.target.position.set(cx,0,0);l.castShadow=true;const c=l.shadow.camera;c.left=c.bottom=-size;c.right=c.top=size;c.near=.1;c.far=far;l.shadow.mapSize.set(2048,2048);l.shadow.normalBias=.012;l.shadow.bias=-.0006;sc.add(l,l.target)};
// ---------- studio: one pavilion on a plain ground, and the same one on the pier for the first picture
const S=new T.Scene();light(S,2.6);const one=build(COL[0][0],COL[0][1]);S.add(one);
const floor=ground(S,14,14,0,0,0,new T.ShadowMaterial({color:'#2a1a10',opacity:.26}),true);
const env=new T.Group();S.add(env);
ground(env,60,8,0,-.001,1.4,lam('#ffffff',{map:deckT(20,8)}),true);
rail(env,[-12,-10,-8,-6,-4,-2,0,2,4,6,8,10,12].map(x=>[x+.7,-2.45]));
ground(env,400,34,0,-1.6,-19.5,basic({map:sandT(110,10)}));
ground(env,3000,900,0,-1.62,-486,basic({color:'#2a93ad'}));ground(env,3000,3,0,-1.6,-37.6,basic({color:'#ffffff'}));ground(env,3000,14,0,-1.6,-46,basic({color:'#5fb3bf'}));
const skyA=sky('#bfe0e8','#f4efdd');
const cam=(yw,pit,dist,ty=1.14,fov=26,sx=0,sy=0,tx=0,tz=0)=>{const f=a=>{const c=f.c;c.aspect=a;c.fov=fov;const e=dist*(a<f.min?f.min/a:1),y=yw*PI/180,p=pit*PI/180;c.position.set(tx+e*Math.sin(y)*Math.cos(p),ty+e*Math.sin(p),tz+e*Math.cos(y)*Math.cos(p));c.lookAt(tx,ty,tz);c.setViewOffset(a*1e3,1e3,-sx*a*1e3,-sy*1e3,a*1e3,1e3);c.updateProjectionMatrix()};f.c=new T.PerspectiveCamera(fov,1,.1,3000);f.min=0;return f};
floor.visible=false;S.background=skyA;one.ice.visible=true;
const c=cam(0,6,6.35,1.14,28);c.min=1;
const fon=(b,e)=>{one.visible=b;env.visible=e;floor.visible=!e;S.background=e?skyA:null};
return {risuy:(R,yaw,a,e=true)=>{fon(true,e);one.rotation.y=yaw*PI/180;c(a);R.render(S,c.c)},prichal:(R,k)=>{fon(false,true);R.render(S,k)},cvet:(a,b)=>one.tint(a,b)};
};
