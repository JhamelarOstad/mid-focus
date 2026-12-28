// two phones, one pretend Google Drive
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),a=require('assert'),crypto=require('crypto');const U='http://localhost:8123/mid/';
(async()=>{const b=await chromium.launch(),drive=new Map();let n=0,writes=0,errs=[];const md=s=>crypto.createHash('md5').update(s).digest('hex');
const dev=async()=>{const c=await b.newContext({timezoneId:'Asia/Dhaka',serviceWorkers:'block'});await c.route('https://accounts.google.com/gsi/client',r=>r.fulfill({contentType:'text/javascript',body:`window.google={accounts:{oauth2:{hasGrantedAllScopes:()=>true,initTokenClient:o=>({requestAccessToken(){setTimeout(()=>o.callback({access_token:'T',expires_in:3600}),10)}})}}}`}));
await c.route('https://www.googleapis.com/**',async r=>{const q=r.request(),u=new URL(q.url()),id=u.pathname.split('/files/')[1],J=o=>r.fulfill({json:o,headers:{'access-control-allow-origin':'*'}});if(q.method()=='OPTIONS')return r.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'*'}});
if(u.pathname.endsWith('/about'))return J({user:{emailAddress:'t@x.y'}});if(q.method()=='GET'&&!id){a(u.searchParams.get('q').includes('mid-focus.v1.json'));return J({files:[...drive].map(([id,s])=>({id,md5Checksum:md(s)}))})}if(q.method()=='GET')return r.fulfill({body:drive.get(id),headers:{'access-control-allow-origin':'*'}});if(q.method()=='DELETE'){drive.delete(id);return r.fulfill({status:204,headers:{'access-control-allow-origin':'*'}})}
writes++;let s=q.postData(),k=id;if(!id){k='f'+ ++n;s=s.split('\r\n\r\n')[2].split('\r\n--')[0]}JSON.parse(s);drive.set(k,s);return J({id:k,md5Checksum:md(s)})});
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
drive.set('dup',[...drive.values()][0]);drive.set('bad','{oops');await sync(B);a.equal(drive.size,1);a.equal((await D(B)).s.length,1);
// the last sync time and the reason of a failure both survive a reopened app; a stale second tab can't erase them
await A.evaluate(()=>sessionStorage.clear());await A.reload();await A.click('#settings');await A.waitForSelector('text=Last synced just now');await A.keyboard.press('Escape');
const A2=await A.context().newPage();await A2.goto(U);await A.route('https://www.googleapis.com/drive/v3/files?**',r=>r.fulfill({status:500,body:'{}',headers:{'access-control-allow-origin':'*'}}));await A.waitForTimeout(400);await A.click('#settings');await A.click('.btn:has-text("Sync now")');await A.waitForSelector('text=(500)');
await A.evaluate(()=>sessionStorage.clear());await A.reload();await A.click('#settings');await A.waitForSelector('text=Last try: Google Drive didn');await A.waitForSelector('text=Last synced');await A.unroute('https://www.googleapis.com/drive/v3/files?**');await A.keyboard.press('Escape');await A.waitForTimeout(350);await sync(A);
await A2.click('#settings');await A2.waitForSelector('text=Last synced');a.equal(await A2.locator('text=Last try').count(),0);await A2.close();
await A.click('#settings');await A.click('text=Delete the Drive copy');await A.waitForSelector('text=Sync is off.');a.equal(drive.size,0);a.equal((await D(A)).s.length,1);
a.deepEqual(errs,[]);console.log('sync ok');await b.close()})().catch(e=>{console.error(e);process.exit(1)})
