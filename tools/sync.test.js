// two phones, one pretend Google Drive
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),a=require('assert'),crypto=require('crypto');const U='http://localhost:8123/mid/';
(async()=>{const b=await chromium.launch(),drive=new Map(),names=new Map();let n=0,writes=0,errs=[];const md=s=>crypto.createHash('md5').update(s).digest('hex');
const dev=async()=>{const c=await b.newContext({timezoneId:'Asia/Dhaka',serviceWorkers:'block'});await c.route('https://accounts.google.com/gsi/client',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken(){setTimeout(()=>o.callback({access_token:'T',expires_in:3600}),10)}})}}}`}));
await c.route('https://www.googleapis.com/**',async r=>{const q=r.request(),u=new URL(q.url()),id=u.pathname.split('/files/')[1],J=o=>r.fulfill({json:o,headers:{'access-control-allow-origin':'*'}});if(q.method()=='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
if(u.pathname.endsWith('/about'))return J({user:{emailAddress:'t@x.y'}});if(q.method()=='GET'&&!id){const want=u.searchParams.get('q');a(want.includes('mid-focus.v1.json'));return J({files:[...drive].filter(([id])=>want.includes(`'${names.get(id)}'`)).map(([id,s])=>({id,name:names.get(id),md5Checksum:md(s)}))})}if(q.method()=='GET')return r.fulfill({body:drive.get(id),headers:{'access-control-allow-origin':'*'}});if(q.method()=='DELETE'){drive.delete(id);return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}
writes++;let s=q.postData(),k=id;if(!id){k='f'+ ++n;names.set(k,JSON.parse(s.split('\r\n\r\n')[1].split('\r\n--')[0]).name);s=s.split('\r\n\r\n')[2].split('\r\n--')[0]}JSON.parse(s);drive.set(k,s);return J({id:k,md5Checksum:md(s)})});
await c.route('https://mid-focus.jhost.workers.dev/**',r=>r.abort());const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('dialog',d=>d.accept());await p.goto(U);return p};
const A=await dev(),B=await dev();const sync=async p=>{if(!await p.evaluate(()=>dlg.open))await p.click('#settings');await p.click('.btn:has-text("Connect Google Drive"),.btn:has-text("Sync now")');await p.waitForFunction(()=>[...document.querySelectorAll('[role=status]')].some(e=>e.textContent=='Synced.'));await p.keyboard.press('Escape');await p.waitForTimeout(350)};
const D=p=>p.evaluate(()=>({s:db.sessions,n:db.notes,sub:db.subjects,x:db.exams,g:db.gone,set:{goal:st.goal,vol:st.vol}}));
const add=(p,i,name,note)=>p.evaluate(([i,name,note])=>{const id=addSubject(name),s=Date.now()-i*36e5;editDb(d=>{d.sessions.push({id:'s'+i,sid:'s'+i,s,e:s+18e5,sub:id});if(note){d.notes['s'+i]=note;d.nu['s'+i]=Date.now()}});setSubject(id);sync()},[i,name,note]);
await add(A,1,'Chemistry','from A');await add(B,2,'chemistry','from B');await A.evaluate(()=>{put1('goal',200);put1('vol',10)});
await sync(A);await sync(B);await sync(A);let x=await D(A),y=await D(B);a.deepEqual(x.s,y.s);a.equal(x.s.length,2);a.equal(x.sub.length,1);a(x.s.every(s=>s.sub===x.sub[0].id));a.equal(await A.evaluate(()=>tm.sub),x.sub[0].id);a.deepEqual(x.n,{s1:'from A',s2:'from B'});a.equal(y.set.goal,200);a.equal(y.set.vol,80);a.equal(drive.size,1);
// nothing changed: nothing written
let w=writes;await sync(A);await sync(B);a.equal(writes,w);
// delete on A, edit note on B; deletion must not come back
await A.evaluate(()=>{dropSid('s1')});await B.evaluate(()=>saveNote('s2','edited'));await sync(B);await sync(A);await sync(B);x=await D(A);y=await D(B);a.deepEqual([x.s.map(s=>s.id),x.n],[['s2'],{s2:'edited'}]);a.deepEqual(y.s,x.s);
// undo after the deletion synced
await B.evaluate(()=>{window.u=dropSid('s2')});await sync(B);await sync(A);a.equal((await D(A)).s.length,0);await B.evaluate(()=>u());await sync(B);await sync(A);a.equal((await D(A)).s.length,1);a.equal((await D(A)).n.s2,'edited');
// lessons page deleted the folder; next sync puts it back
drive.clear();await sync(A);a.equal(drive.size,1);
// two files made at once get joined; broken file in Drive is survived
names.set('dup','mid-focus.v1.json');names.set('bad','mid-focus.v1.json');drive.set('dup',[...drive.values()][0]);drive.set('bad','{oops');await sync(B);a.equal(drive.size,1);a.equal((await D(B)).s.length,1);
// the last sync time and the reason of a failure both survive a reopened app; a stale second tab can't erase them
await A.evaluate(()=>sessionStorage.clear());await A.reload();await A.click('#settings');await A.waitForSelector('text=Last synced just now');await A.keyboard.press('Escape');
const A2=await A.context().newPage();await A2.goto(U);await A.route('https://www.googleapis.com/drive/v3/files?**',r=>r.fulfill({status:500,body:'{}',headers:{'access-control-allow-origin':'*'}}));await A.waitForTimeout(400);await A.click('#settings');await A.click('.btn:has-text("Sync now")');await A.waitForSelector('text=(500)');
await A.evaluate(()=>sessionStorage.clear());await A.reload();await A.click('#settings');await A.waitForSelector('text=Last try: Google Drive didn');await A.waitForSelector('text=Last synced');await A.unroute('https://www.googleapis.com/drive/v3/files?**');await A.keyboard.press('Escape');await A.waitForTimeout(350);await sync(A);
await A2.click('#settings');await A2.waitForSelector('text=Last synced');a.equal(await A2.locator('text=Last try').count(),0);await A2.close();
// cards: a file of their own, joined item by item; the newest layout wins; deletions stay deleted; an app from before the cards can't lose them
{const C=p=>p.evaluate(()=>Core.canon(Cards.read())),E=(p,f,v)=>p.evaluate(([f,v])=>Cards.edit(new Function('d','v',f)),[f,v]),T=`const n=Date.now();`;
await E(A,T+`d.todo.push({id:'t1',text:'from A',c:n,u:n});d.pad.push({id:'p1',text:'one\\ntwo',c:n,u:n});d.deck={u:n,l:{todo:[0,0,8,10]}}`);await E(B,T+`d.todo.push({id:'t2',text:'from B',c:n+1,u:n+1});d.alarm.push({id:'a1',t:'07:00',days:3,on:true,name:'',c:n,u:n});d.deck={u:n+5,lock:1,l:{todo:[4,0,8,10]}}`);
await sync(A);await sync(B);await sync(A);a.equal(await C(A),await C(B));let c=JSON.parse(await C(A));a.deepEqual([c.todo.length,c.pad[0].text,c.alarm.length,c.deck.l.todo[0]+c.deck.lock],[2,'one\ntwo',1,5]);a.equal(drive.size,2);
await E(A,`d.todo=d.todo.filter(x=>x.id!='t1');d.gone.t1=Date.now()`);await E(B,`const x=d.pad[0];x.text='newer';x.u=Date.now()`);await sync(B);await sync(A);await sync(B);c=JSON.parse(await C(B));a.deepEqual([c.todo.map(x=>x.id),c.pad[0].text],[['t2'],'newer']);a.equal(await C(A),await C(B));
const main=[...drive].find(([k])=>names.get(k)=='mid-focus.v1.json');a(!/todo|newer/.test(main[1]),'history file unchanged');a.equal((await D(A)).s.length,1);
// nicknames and the day off travel with the cards
await A.evaluate(()=>{Cards.setNick('f1','Bobby');Cards.setRest(6)});await sync(A);await sync(B);a.deepEqual(await B.evaluate(()=>[Cards.nick('f1'),offDays().at(-1)[1]]),['Bobby',6]);await B.evaluate(()=>Cards.setNick('f1',''));await sync(B);await sync(A);a.equal(await A.evaluate(()=>Cards.nick('f1')),'');
// Meh Focus changes a setting: its Monday is an old default and doesn't come back, the setting does; then all is quiet
{const k=[...drive.keys()].find(k=>names.get(k)=='mid-focus.v1.json'),o=JSON.parse(drive.get(k));o.settings={...o.settings,dv:3,week:1,goal:300};o.setAt=Date.now();drive.set(k,JSON.stringify(o));await sync(A);await sync(B);for(const p of [A,B])a.deepEqual(await p.evaluate(()=>[st.week,st.goal]),[0,300]);}
let w=writes;await sync(A);await sync(B);a.equal(writes,w,'quiet when nothing changed');
// an automatic change on a copy that was closed doesn't beat an edit made since
await E(A,`const x=d.alarm[0];x.name='edited';x.u=Date.now()`);await sync(A);await E(B,`const x=d.alarm[0];x.on=false;x.u++`);await sync(B);a.equal(JSON.parse(await C(B)).alarm[0].name,'edited');a.equal(JSON.parse(await C(B)).alarm[0].on,true);}
await A.click('#settings');await A.click('text=Delete the Drive copy');await A.waitForSelector('text=Sync is off.');a.equal(drive.size,0);a.equal((await D(A)).s.length,1);
a.deepEqual(errs,[]);console.log('sync ok');await b.close()})().catch(e=>{console.error(e);process.exit(1)})
