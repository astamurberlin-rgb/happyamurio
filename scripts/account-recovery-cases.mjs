/* Additional cases for the shared store test runner, using its Auth, rows and device model. */
export async function accountRecoveryCases({check, rejects, makeCloud, makeDevice, clock, url}){
 const server=makeCloud(),device=makeDevice(server,'key-recovery',clock);
 const email='old@example.invalid',originalPassword='original-test-password';
 const uid=server.addUser(email,originalPassword),tab=device.tab();
 const basicFetch=server.fetchFor(device,'recovery');
 const keyBytes=crypto.getRandomValues(new Uint8Array(32));
 const managedKey=Buffer.from(keyBytes).toString('base64');
 const page={href:'https://happy.invalid/day/'},pending=new Map();
 const history={replaceState(_,__,next){page.href=next}};
 const oauthStorage={setItem:(k,v)=>pending.set(k,v),getItem:k=>pending.get(k),removeItem:k=>pending.delete(k)};
 let state='legacy',keyAvailable=true,authAvailable=true,exchanges=0,googleGrant;
 let rejectEmpty=false,failFinish=false,authorizeCalls=0;
 const recoveryBodies=[],actions=[];
 const json=(status,data)=>new Response(JSON.stringify(data),{status});
 async function fetch(endpoint,init){
  const u=new URL(endpoint);
  if(googleGrant&&init.body)recoveryBodies.push(init.body);
  if(!authAvailable&&u.searchParams.get('grant_type')==='refresh_token')return json(503,{});
  if(u.pathname==='/functions/v1/account-key'){
   if(!keyAvailable)return json(503,{});
   const action=JSON.parse(init.body).action;actions.push(action);
   if(action==='begin_empty'&&rejectEmpty)return json(409,{code:'legacy_password'});
   if(['begin','begin_empty'].includes(action)&&state==='legacy')state='migrating';
   if(action==='finish'&&failFinish)return json(503,{});
   if(action==='finish')state='active';
   return json(200,state==='legacy'?{state}:{state,key:managedKey,keyVersion:2});
  }
  if(u.pathname==='/auth/v1/user/identities/authorize'){authorizeCalls++;return json(200,{url:'https://accounts.google.com/test'})}
  if(u.searchParams.get('grant_type')==='pkce'){
   exchanges++;
   if(googleGrant)return json(200,googleGrant);
   return json(200,{user:{id:'different-account'},access_token:'another-test-session',refresh_token:'another-test-refresh'});
  }
  return basicFetch(endpoint,init);
 }
 const options={app:'day',url,key:'test',storage:tab.storage,events:tab.events,fetch,
  deviceState:device.deviceState,location:page,history,oauthStorage,navigate(){},backend:device.backend};
 let account=HappyAccount.create(options);
 await account.load();
 keyAvailable=false;
 check('недоступен сервис ключей — новый вход не сохраняется',!!await rejects(account.signIn(email,originalPassword))&&!account.current());
 keyAvailable=true;
 await account.signIn(email,originalPassword);
 const mealTab=device.tab(),mealOptions={...options,app:'meal',storage:mealTab.storage,events:mealTab.events};
 const meal=HappyAccount.create(mealOptions);await meal.signIn(email,originalPassword);
 const mealTokens=JSON.parse(mealTab.storage.getItem(meal.cell)).s;meal.close();
 const old=await HappyStore.open({app:'day',account,own:['notes'],url,key:'test',fetch,backend:device.backend,channel:tab.channel,auto:false});
 await old.doc('notes').put('old','запись до смены пароля');await old.sync();old.close();
 await account.signOut();
 server.users.get(email).password='replacement-test-password';
 await account.signIn(email,server.users.get(email).password);
 const before=structuredClone(server.row(uid,'day','notes'));
 const bad=await rejects(account.beginMigration());
 check('сменённый пароль не затирает старый шифр',(bad?.code==='legacy_password')&&state==='legacy'&&!account.current().migrating&&server.row(uid,'day','notes').iv===before.iv);
 server.before=async entry=>{if(entry.method==='PATCH')throw Error('прервано до отправки')};
 check('однократная разблокировка переживает сбой до первой перезаписи',
  !!await rejects(account.beginMigration(originalPassword))&&state==='migrating'&&server.row(uid,'day','notes').iv===before.iv);
 account.close();server.before=null;account=HappyAccount.create(options);await account.load();
 check('прежний пароль разблокирует старые записи и завершает перенос',account.current()?.keyVersion===2&&state==='active'&&server.row(uid,'day','notes').v===3);
 const cell=tab.storage.getItem(account.cell);
 check('открытый ключ восстановления и оба пароля отсутствуют в ячейке входа',
  !cell.includes(managedKey)&&!cell.includes(originalPassword)&&!cell.includes(server.users.get(email).password)&&!account.cipherKey().extractable);
 authAvailable=false;
 check('временный сбой обновления токена сохраняет вход и ключ для работы офлайн',
  (await rejects(account.token(await account.token())))?.code==='offline'&&account.current()?.uid===uid&&tab.storage.getItem(account.cell)===cell);
 authAvailable=true;
 const other=HappyAccount.create(options);keyAvailable=false;await other.load();
 const offlineMeal=HappyAccount.create(mealOptions);
 await offlineMeal.load();
 const savedMeal=JSON.parse(mealTab.storage.getItem(meal.cell)).s;
 check('ранее вошедший Meal без сети получил ключ после перехода Day и сохранил собственную сессию',
  offlineMeal.current()?.uid===uid&&offlineMeal.current()?.keyVersion===2&&savedMeal.rt===mealTokens.rt&&savedMeal.at===mealTokens.at);
 const proof=crypto.getRandomValues(new Uint8Array(24)),iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},account.cipherKey(),proof);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv},other.cipherKey(),encrypted);
 const mealPlain=await crypto.subtle.decrypt({name:'AES-GCM',iv},offlineMeal.cipherKey(),encrypted);
 check('отключённый от сети Meal расшифровывает прежний дневник тем же ключом',Buffer.from(mealPlain).equals(Buffer.from(proof)));
 offlineMeal.close();
 check('повторное открытие без сервера восстанавливает тот же ключ',Buffer.from(plain).equals(Buffer.from(proof)));other.close();
 keyAvailable=true;
 page.href+='?code=unsolicited';
 check('callback без начатого входа очищается и не обменивается',!!await rejects(account.finishGoogle())&&!page.href.includes('code=')&&exchanges===0);
 const currentPassword=server.users.get(email).password;
 check('пустой и неправильный пароль не начинают привязку Google',
  (await rejects(account.linkGoogle('')))?.code==='auth'&&(await rejects(account.linkGoogle(originalPassword)))?.code==='auth'
  &&authorizeCalls===0&&!pending.size&&tab.storage.getItem(account.cell)===cell);
 const abort=new AbortController();
 server.before=entry=>{if(entry.query==='?grant_type=password')abort.abort()};
 const cancelled=await rejects(account.linkGoogle(currentPassword,abort.signal));server.before=null;
 check('отмена во время проверки пароля оставляет прежний вход и не открывает Google',
  cancelled?.code==='cancelled'&&authorizeCalls===0&&!pending.size&&tab.storage.getItem(account.cell)===cell);
 const different=HappyAccount.create({...options,fetch:(endpoint,init)=>
  new URL(endpoint).searchParams.get('grant_type')==='password'?json(200,{access_token:'other-proof',user:{id:'other'}}):fetch(endpoint,init)});
 await different.load();
 check('подтверждение чужого ID не открывает Google',!!await rejects(different.linkGoogle(currentPassword))
  &&authorizeCalls===0&&!pending.size&&tab.storage.getItem(account.cell)===cell);
 different.close();
 await account.linkGoogle(currentPassword);page.href+='?code=link';
 check('привязка с другим ID отклоняется до смены аккаунта',!!await rejects(account.finishGoogle())&&account.current()?.uid===uid&&exchanges===1&&tab.storage.getItem(account.cell)===cell);
 page.href+='?code=link';
 check('повторное использование callback отклоняется',!!await rejects(account.finishGoogle())&&exchanges===1);
{// 25.11.2026: второе нажатие, пока страница уходит к Google, не начинает второй вход и не меняет проверочный код.
 const gone=[],pendingOne=new Map(),kept=()=>JSON.parse([...pendingOne.values()][0]||'{}').verifier;
 const twice=HappyAccount.create({...options,oauthStorage:{setItem:(k,v)=>pendingOne.set(k,v),getItem:k=>pendingOne.get(k),removeItem:k=>pendingOne.delete(k)},navigate:u=>gone.push(u)});
 await twice.load();
 await Promise.all([twice.linkGoogle(currentPassword),twice.linkGoogle(currentPassword)]);const first=kept();
 await twice.linkGoogle(currentPassword);
 check('повторные нажатия — один переход к Google',gone.length===1);
 check('проверочный код остаётся от того перехода, который ушёл',!!first&&kept()===first);
 twice.close();
}
{
 const sibling=HappyAccount.create({...mealOptions,fetch:(endpoint,init)=>
  new URL(endpoint).pathname==='/auth/v1/user'?json(200,{id:uid,email,identities:[{provider:'email'},{provider:'google'}]}):fetch(endpoint,init)});
 await sibling.load();const at=await sibling.token();
 await sibling.user();
 check('уже открытый Meal узнаёт о привязке в Day без смены аккаунта или сессии',
  sibling.current()?.google&&sibling.current().uid===uid&&await sibling.token()===at);
 sibling.close();
}
 account.close();
 // Storage may be temporarily blocked. Drop the grant now and retire its wrapping key on reopen.
 let blocked=false;
 const interruptedStore=HappyAccount.create({...options,deviceState:(...args)=>{
  if(blocked)return Promise.reject(Error('storage unavailable'));
  return device.deviceState(...args);
 }});
 await interruptedStore.load();blocked=true;await interruptedStore.signOut();
 check('при недоступном IndexedDB выход сразу удаляет ячейку и ключ из памяти',
  !tab.storage.getItem(interruptedStore.cell)&&!interruptedStore.current()&&!interruptedStore.cipherKey());
 blocked=false;await interruptedStore.load();
 check('при следующем открытии недоступный при выходе ключ устройства удалён',
  await device.deviceState('day',slot=>!slot.key)&&!tab.storage.getItem(interruptedStore.cell+':logout'));
 interruptedStore.close();

 // The confirmed Google identity gets its own Auth session even when the
 // unconfirmed password identity was removed before the callback.
 const fresh=makeDevice(server,'google-recovery',clock),freshTab=fresh.tab();
 const freshOptions={...options,deviceState:fresh.deviceState,storage:freshTab.storage,backend:fresh.backend,events:freshTab.events};
 let recovering=HappyAccount.create(freshOptions);
 const google=async()=>{
  googleGrant=server.googleSession(email);
  await recovering.signInGoogle();page.href+='?code=google';
  return recovering.finishGoogle();
 };
 state='legacy';
 server.rows.set([uid,'day','notes'].join('|'),structuredClone(before));
 server.users.get(email).password=null;
 const actionsBefore=actions.length;
 check('Google открывает только экран переноса прежнего аккаунта без смены его ID',
  (await google())==='recovery'&&recovering.pendingRecovery()?.uid===uid&&!recovering.current()&&!freshTab.storage.getItem(account.cell));
 check('до согласия в сервисе ключей только чтение',actions.slice(actionsBefore).join()==='open');
 await recovering.cancelRecovery();
 check('отказ закрывает только сессию этой вкладки',!recovering.pendingRecovery()&&!recovering.current()&&server.log.at(-1).path==='/auth/v1/logout'&&server.log.at(-1).query==='?scope=local');
 await google();
 check('при существующих записях чистая вкладка запрашивает прежний пароль',
  (await rejects(recovering.completeRecovery()))?.code==='legacy_password'&&state==='legacy'&&!recovering.current());
 check('ошибочный прежний пароль не начинает перенос и сохраняет старые строки',
  (await rejects(recovering.completeRecovery('wrong-test-password')))?.code==='legacy_password'&&state==='legacy'&&server.row(uid,'day','notes').iv===before.iv);
 failFinish=true;
 const interrupted=await rejects(recovering.completeRecovery(originalPassword));
 check('подтверждённый Google разблокирует старые записи после удаления пароля Auth',
  interrupted?.code==='key-service'&&state==='migrating'&&server.row(uid,'day','notes').v===3&&recovering.pendingRecovery()?.migrating&&!recovering.current());
 const readyIv=server.row(uid,'day','notes').iv;
 const pendingContents=JSON.stringify([...pending]);
 check('в сессии восстановления нет открытого старого ключа, нового ключа или прежнего пароля',
  !pendingContents.includes((await HappyAccount.deriveKey(originalPassword,uid)).raw)&&!pendingContents.includes(originalPassword)&&!pendingContents.includes(managedKey));
 recovering.close();failFinish=false;
 recovering=HappyAccount.create(freshOptions);await recovering.load();
 check('перезагрузка завершает перенос без повторного пароля и повторной перезаписи',
  recovering.current()?.uid===uid&&recovering.current().keyVersion===2&&!recovering.pendingRecovery()&&server.row(uid,'day','notes').iv===readyIv);
 check('старый пароль шифрования не отправлялся на сервер',recoveryBodies.every(text=>!text.includes(originalPassword)&&!text.includes('wrong-test-password')));
 await recovering.signOut();
 // A legacy registration with no records still needs consent. A raced insertion
 // must stop the empty-account transition and leave it retryable.
 server.rows.delete([uid,'day','notes'].join('|'));state='legacy';await google();rejectEmpty=true;
 check('появление первого шифра во время перехода пустого аккаунта не затирает ключ',
  (await rejects(recovering.completeRecovery()))?.code==='legacy_password'&&state==='legacy'&&!recovering.current());
 rejectEmpty=false;
 check('пустой подтверждённый Google-аккаунт переходит по согласию без старого пароля',
  await recovering.completeRecovery()==='ok'&&recovering.current()?.uid===uid&&recovering.current().google&&actions.includes('begin_empty'));
 recovering.close();
 // An OAuth tab can return after another tab both signed in and signed out, so the cell is empty again.
 const callback=HappyAccount.create({...freshOptions,events:{}});
 const normalTab=fresh.tab(),normal=HappyAccount.create({...freshOptions,storage:normalTab.storage,
  oauthStorage:{getItem:()=>null,removeItem(){}},events:{}});
 await normal.load();await normal.signOut();
 await callback.signInGoogle();
 await normal.signIn(email,server.users.get(email).password);await normal.signOut();
 page.href+='?code=late';const exchangesBefore=exchanges;
 check('возврат из Google после выхода в другой вкладке не обменивает код и не восстанавливает вход',
  (await rejects(callback.finishGoogle()))?.code==='account'&&exchanges===exchangesBefore&&!freshTab.storage.getItem(callback.cell));
 callback.close();normal.close();

 // Finish succeeds on the server after this tab's login has been closed elsewhere.
 state='legacy';
 const migratingEmail='migration-race@example.invalid';server.addUser(migratingEmail,originalPassword);
 const owner=HappyAccount.create({...freshOptions,events:{}});
 await owner.signIn(migratingEmail,originalPassword);
 let finishArrived,deliverFinish;
 const waitingForFinish=new Promise(resolve=>finishArrived=resolve);
 const finishReply=new Promise(resolve=>deliverFinish=resolve);
 const busy=HappyAccount.create({...freshOptions,events:{},fetch:async(endpoint,init)=>{
  const response=await fetch(endpoint,init);
  if(endpoint.endsWith('/account-key')&&JSON.parse(init.body).action==='finish'){finishArrived();await finishReply}
  return response;
 }});
 await busy.load();const migrating=rejects(busy.beginMigration());await waitingForFinish;
 await owner.signOut();deliverFinish();
 check('завершение переноса ключа в другой вкладке после выхода не вернуло ни вход, ни ключ',
  (await migrating)?.code==='account'&&!freshTab.storage.getItem(owner.cell)&&await fresh.deviceState('day',slot=>!slot.key));
 busy.close();owner.close();
 await accountDeletionCases({check,rejects,makeCloud,makeDevice,clock,url});
}

async function accountDeletionCases({check,rejects,makeCloud,makeDevice,clock,url}){
 const server=makeCloud(),device=makeDevice(server,'delete-owner',clock),password='fixture-password';
 const email='remove@example.invalid',otherEmail='keep@example.invalid';
 const owner=server.addUser(email,password),other=server.addUser(otherEmail,password);
 const requests=[],tabs=[],webTabs=new Map();
 let mode='offline',unblock,start;
 const called=new Promise(r=>start=r);
 function app(name){
  const tab=device.tab(),basic=server.fetchFor(device,name);
  const storage=Object.create(tab.storage,{length:{get:()=>device.cell.size}});
  storage.key=index=>[...device.cell.keys()][index];
  const temp=webTabs.get(name)||new Map();webTabs.set(name,temp);
  const oauthStorage={getItem:k=>temp.get(k),setItem:(k,v)=>temp.set(k,v),removeItem:k=>temp.delete(k)};
  const fetch=async(path,options)=>{
   if(!path.endsWith('/rest/v1/rpc/happy_delete_my_account'))return basic(path,options);
   const {p_expected_uid:uid}=JSON.parse(options.body);
   requests.push({uid,access:options.headers.Authorization});
   if(mode==='offline')throw Error('connection lost');
   if(mode==='forbidden')return new Response(null,{status:403});
   if(mode==='wrong')return Response.json({deleted:true,uid:other});
   if(mode==='delayed'){start();await new Promise(resolve=>unblock=resolve)}
   return Response.json({deleted:true,uid});
  };
  const a=HappyAccount.create({app:name,url,key:'test',storage,oauthStorage,events:tab.events,backend:device.backend,deviceState:device.deviceState,fetch});
  tabs.push(a);return a;
 }
 const day=app('day'),meal=app('meal'),sport=app('sport');
 await day.signIn(email,password);await meal.signIn(email,password);await sport.signIn(otherEmail,password);
 const note={id:'entry',rev:1,writer:'test',value:'fixture'};
 for(const uid of [owner,other])await device.backend.write([uid,'day','notes'],[note],{local:true});
 const ownerSession=JSON.parse(device.cell.get(day.cell)).s,otherCell=device.cell.get(sport.cell);
 check('подтверждение прошлого профиля не отправляет запрос',
  !!await rejects(day.deleteAccount(other))&&requests.length===0);
 for(const failure of ['offline','forbidden','wrong']){
  mode=failure;
  check('нет подходящей квитанции — сохранены обе учётные записи и дневники ('+failure+')',
   !!await rejects(day.deleteAccount(owner))&&day.current()?.uid===owner&&meal.current()?.uid===owner&&
   device.cell.get(sport.cell)===otherCell&&device.backend.scopes().length===2);
 }
 mode='delayed';
 const attempt=day.deleteAccount(owner),again=day.deleteAccount(owner);await called;
 check('повторное нажатие объединено и привязано к исходному владельцу',
  attempt===again&&requests.length===4&&requests.every(r=>r.uid===owner&&r.access==='Bearer '+ownerSession.at));
 // While the receipt is in flight another profile signs in. It must survive
 // both the response and a restart during local cleanup.
 await day.signIn(otherEmail,password);const newDay=device.cell.get(day.cell);
 const remove=device.backend.removeLocalAccount;
 device.backend.removeLocalAccount=async()=>{throw Error('temporary database failure')};
 unblock();
 check('после квитанции сбой устройства закрывает удалённый аккаунт и сохраняет новый',
  (await rejects(attempt))?.code==='cleanup'&&day.current()?.uid===other&&device.cell.get(day.cell)===newDay&&
  !device.cell.has(meal.cell)&&device.cell.get(sport.cell)===otherCell);
 for(const a of tabs)a.close();
 device.backend.removeLocalAccount=remove;
 const reopened=app('meal');await reopened.load();
 check('после перезапуска без сессии повторяется только локальная очистка удалённого UID',
  !reopened.current()&&(await rejects(device.backend.load([owner,'day','notes'])))?.code==='account_removed'&&
  !device.backend.scopes().some(s=>s[0]===owner)&&
  (await device.backend.load([other,'day','notes'])).records.length===1&&requests.length===4);
 const neighbor=app('day');await neighbor.load();
 check('соседний профиль открывается с исходными токенами после очистки',neighbor.current()?.uid===other&&device.cell.get(day.cell)===newDay);
 reopened.close();neighbor.close();
}
