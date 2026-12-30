/* Study together on the server, with a minute that lasts 0.3 seconds. node tools/rooms.test.js <bundled, not minified worker.js> */
const {Miniflare}=require('miniflare4'),WebSocket=require('ws'),a=require('assert'),http=require('http'),crypto=require('crypto'),fs=require('fs');
const M=300,nap=ms=>new Promise(r=>setTimeout(r,ms)),O='https://jhamelarostad.github.io',pub=()=>{const e=crypto.createECDH('prime256v1');e.generateKeys();return e.getPublicKey().toString('base64url')};
(async()=>{const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048}),pushes=[];
const hs=http.createServer((q,r)=>{let t='';q.on('data',d=>t+=d).on('end',()=>{r.setHeader('content-type','application/json');if(q.url==='/token')return r.end('{"access_token":"tok"}');if(q.url==='/fcm'){pushes.push(JSON.parse(t).message);return r.end('{}')}r.end(JSON.stringify({keys:[{...publicKey.export({format:'jwk'}),kid:'k1'}]}))})}).listen(8197);
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),jwt=sub=>{const n=Date.now()/1000|0,s=b({alg:'RS256',kid:'k1'})+'.'+b({iss:'https://accounts.google.com',aud:'852281006837-uoiju0d14f6mjd2j7nv29jda7md0htut.apps.googleusercontent.com',sub,iat:n,exp:n+3600});return s+'.'+crypto.sign('sha256',Buffer.from(s),privateKey).toString('base64url')};
const src=fs.readFileSync(process.argv[2],'utf8').replace(/MIN = 6e4/,'MIN = '+M).replace(/18e5/g,String(30*M)).replace('1800000',String(30*M)).replace(/Date\.now\(\) \+ (15000|15e3)/,'Date.now() + 700');
const mf=new Miniflare({modules:true,script:src,compatibilityDate:'2026-08-01',d1Databases:['DB'],durableObjects:{BELL:{className:'Bell',useSQLite:true},DESK:{className:'Desk',useSQLite:true},ROOM:{className:'Room',useSQLite:true}},bindings:{JWKS_URL:'http://127.0.0.1:8197/',FCM_URL:'http://127.0.0.1:8197/fcm',FCM_TOKEN_URL:'http://127.0.0.1:8197/token',FCM_KEY:JSON.stringify({project_id:'p',client_email:'x@y',private_key:privateKey.export({type:'pkcs8',format:'pem'})})}});
const base=await mf.ready;const call=async(p,body,t,m)=>{const r=await mf.dispatchFetch('http://x'+p,{method:m||(body?'POST':'GET'),headers:{Origin:O,...(t?{Authorization:'Bearer '+t}:{})},body:body?JSON.stringify(body):undefined});return{s:r.status,j:await r.json()}};
const d0=new Date().toISOString().slice(0,10),P={};for(const n of ['ana','bob','cat','dan','eve']){const t=(await call('/login',{credential:jwt(n)})).j.token;await call('/name',{name:n},t);P[n]={t,n,key:pub(),got:[]}}
const open=(p,path)=>new Promise((ok,no)=>{const w=new WebSocket(new URL(path,base).href.replace('http','ws'),['mf',p.t],{origin:O});w.on('open',()=>ok(w));w.on('error',no);w.on('unexpected-response',(q,r)=>no(Error('http '+r.statusCode)));w.on('message',(m,bin)=>{const o=bin?m:JSON.parse(m);p.got.push(o);if(o.t==='room')p.st=o;if(o.t==='wait')p.st=o})});
const line=async p=>{p.w=await open(p,'/room/live');await nap(60)},say=(p,o)=>p.w.send(JSON.stringify(o)),take=(p,t)=>{const r=p.got.filter(x=>x.t===t);p.got=p.got.filter(x=>x.t!==t);return r},befriend=async(x,y)=>{await call('/friend',{do:'add',name:y.n,day:d0},x.t);await call('/friend',{do:'accept',name:x.n,day:d0},y.t)};
let k=0;const msg=(p,o={})=>{const i='msg-'+String(++k).padStart(8,'0');say(p,{t:'msg',i,kind:'text',body:'xx',...o});return i},friends=async p=>(await call('/me?day='+d0,null,p.t)).j.friends.map(f=>f.name).sort();
const {ana,bob,cat,dan,eve}=P;await befriend(ana,bob);
// a friend request reaches an open app on its line, a closed one by push
await call('/push',{kind:'fcm',to:'f'.repeat(60)},dan.t);await call('/friend',{do:'add',name:'dan',day:d0},eve.t);await nap(200);a.deepEqual(pushes.map(p=>p.data),[{t:'ask',from:'eve'}]);const dl=await open(dan,'/live');await call('/friend',{do:'add',name:'dan',day:d0},cat.t);await nap(100);a.equal(take(dan,'ask')[0].from,'cat');a.equal(pushes.length,1);dl.close();
// making a room, one at a time, limits on the lengths
let r=await call('/room/new',{key:ana.key,cfg:{focus:12,short:99,long:99,every:1}},ana.t);a.equal(r.s,200);const {id,code}=r.j;a.match(code,/^[A-Z2-9]{6}$/);a.equal((await call('/room/new',{key:ana.key},ana.t)).s,409);await line(ana);a.deepEqual(ana.st.cfg,{focus:12,short:15,long:60,every:2});
await a.rejects(open(bob,'/room/live'));
// a friend of the host walks in by code, a stranger waits, a wrong code finds nothing
a.equal((await call('/room/join',{code:'ZZZZZZ',key:cat.key},cat.t)).s,404);r=await call('/room/join',{code:code.toLowerCase(),key:bob.key},bob.t);a.deepEqual(r.j,{id,in:true});await line(bob);
r=await call('/room/join',{code,key:cat.key},cat.t);a.equal(r.j.in,false);await line(cat);a.equal(cat.st.t,'wait');a.equal(ana.st.waiting[0].n,'cat');a.equal(bob.st.waiting.length,0);a(!JSON.stringify(cat.st).includes(code));
say(cat,{t:'msg',i:'msg-xxxxxxxx',kind:'text',body:'hi'});say(bob,{t:'let',id:ana.st.waiting[0].id,ok:1});await nap(60);a.equal(cat.st.t,'wait');say(ana,{t:'let',id:ana.st.waiting[0].id,ok:1});await nap(80);a.equal(cat.st.t,'room');a.equal(ana.st.members.length,3);
// nothing gets through while the clock stands still
msg(ana);say(ana,{t:'react',i:'msg-00000001',e:'🔥'});say(ana,{t:'call',on:1});await nap(60);a.equal(take(ana,'no').length,3);a.equal(take(bob,'msg').length,0);a.equal(take(bob,'react').length,0);
say(bob,{t:'clock',do:'start'});await nap(50);a.equal(ana.st.c.run,false);say(ana,{t:'clock',do:'start'});await nap(50);a(bob.st.c.run);
// focusing: one message, then a wait that leaving doesn't shorten
take(bob,'no');msg(bob);await nap(40);a.equal(take(ana,'msg').length,1);msg(bob);await nap(40);a.equal(take(bob,'no')[0].next>Date.now(),true);a.equal(take(ana,'msg').length,0);take(bob,'ok');
say(bob,{t:'leave'});await nap(60);a.equal((await call('/room/join',{code,key:bob.key},bob.t)).j.in,true);await line(bob);msg(bob);await nap(40);a.equal(take(bob,'no').length,1);await nap(M);msg(bob,{body:'y'.repeat(1400)});await nap(30);a.match(take(bob,'no')[0].msg,/too long/);msg(bob);await nap(40);a.equal(take(ana,'msg').length,1);
// reactions: only from the list
say(cat,{t:'react',i:'msg-00000001',e:'hello there'});say(cat,{t:'react',i:'msg-00000001',e:'🔥'});await nap(40);a.equal(take(ana,'react').length,1);
// a pause closes it again
say(ana,{t:'clock',do:'pause'});await nap(M+50);msg(cat);await nap(40);a.equal(take(ana,'msg').length,0);take(cat,'no');say(ana,{t:'clock',do:'start'});await nap(30);
// the round ends: those who did 10 minutes may talk freely, bob came back in time too
await nap(12*M+100);a.equal(ana.st.c.phase,'short');a(ana.st.free&&cat.st.free);for(let i=0;i<5;i++)msg(cat);await nap(60);a.equal(take(ana,'msg').length,5);
// dan joins in the break: he keeps the limits
await befriend(ana,dan);
// a call for three, ended by a fourth person
for(const p of [ana,cat]){say(p,{t:'call',on:1})}await nap(60);a.equal(ana.st.call.length,2);a.equal(take(cat,'ice').length,1);const cid=ana.st.members.find(m=>m.n==='cat').id;say(ana,{t:'sig',to:cid,body:'offer'});say(bob,{t:'sig',to:cid,body:'evil'});await nap(40);a.deepEqual(take(cat,'sig').map(x=>x.body),['offer']);
await call('/room/join',{code,key:dan.key},dan.t);await line(dan);a(!dan.st.free);a(dan.st.end4);msg(dan);msg(dan);await nap(40);a.equal(take(dan,'no').length,1);await nap(800);a.equal(take(ana,'callend')[0].why,'four');say(ana,{t:'call',on:1});await nap(30);a.equal(take(ana,'no').length,1);
// files: only pieces that were asked for, never while paused
const fi=msg(ana,{kind:'file',size:300000});await nap(40);a.equal(take(cat,'msg').pop().size,300000);say(cat,{t:'get',i:fi,off:0});await nap(40);const g=take(ana,'get')[0];const piece=(to,off,n)=>{const x=Buffer.alloc(36+n,7);x.write(to,0);x.write(fi.padEnd(24),8);x.writeUInt32BE(off,32);return x};const bins=p=>p.got.filter(Buffer.isBuffer);ana.w.send(piece(g.to,0,1000));ana.w.send(piece(g.to,0,1000));ana.w.send(piece(g.to,262144,1000));await nap(60);a.equal(bins(cat).length,1);a.equal(bins(cat)[0].toString('latin1',0,8),ana.st.me);a.equal(bins(bob).length,0);
say(ana,{t:'msg',i:'msg-toolarge1',kind:'file',size:11*1024*1024,body:'x'});await nap(30);a.match(take(ana,'no').pop().msg,/10 MB/);
// blocking someone: nothing passes either way
const bid=ana.st.members.find(m=>m.n==='bob').id;say(ana,{t:'mute',id:bid});await nap(40);take(bob,'msg');take(ana,'msg');msg(bob);msg(ana);await nap(50);a.equal(take(ana,'msg').filter(m=>m.from===bid).length,0);take(bob,'msg').forEach(m=>a.notEqual(m.from,ana.st.me));
// skipping a focus round opens nothing
say(ana,{t:'clock',do:'skip'});await nap(20);say(ana,{t:'clock',do:'start'});await nap(20);say(ana,{t:'clock',do:'skip'});await nap(20);a.equal(ana.st.c.phase,'long');say(ana,{t:'clock',do:'start'});await nap(30);a(!cat.st.free);
// modes: only between rounds, then a wait of 30 minutes
say(ana,{t:'mode',mode:'watch'});await nap(30);a.equal(ana.st.mode,'pomo');say(ana,{t:'clock',do:'reset'});say(ana,{t:'mode',mode:'watch'});await nap(30);a.equal(ana.st.mode,'watch');say(ana,{t:'mode',mode:'pomo'});await nap(30);a.equal(ana.st.mode,'watch');say(ana,{t:'clock',do:'start'});await nap(20*M);a(!ana.st.free&&ana.st.c.run);
// a new code closes the old one; removed people stay out; the longest-present takes over
say(ana,{t:'code'});await nap(50);a.notEqual(ana.st.code,code);a.equal((await call('/room/join',{code,key:eve.key},eve.t)).s,404);const did=ana.st.members.find(m=>m.n==='dan').id;say(ana,{t:'kick',id:did});await nap(80);a.equal(take(dan,'bye')[0].why,'kicked');a.equal((await call('/room/join',{code:ana.st.code,key:dan.key},dan.t)).s,404);
say(ana,{t:'leave'});await nap(80);a.equal(cat.st.host,cat.st.me);say(cat,{t:'leave'});say(bob,{t:'leave'});await nap(150);
const db=await mf.getD1Database('DB');a.equal((await db.prepare('SELECT count(*) n FROM room').first()).n,0);a.deepEqual(await friends(cat),[],'four people: nobody is added');
// invites: friends only, no doubles, three refusals and then a wait that a new room doesn't end
r=await call('/room/new',{key:ana.key},ana.t);await line(ana);const inv=n=>call('/room/invite',{name:n},ana.t);a.equal((await inv('eve')).s,404);await call('/push',{kind:'fcm',to:'b'.repeat(60)},bob.t);pushes.length=0;
for(let i=0;i<3;i++){a.equal((await inv('bob')).s,200,i);a.equal((await inv('bob')).s,400);await call('/room/no',{room:r.j.id},bob.t)}await nap(80);a.equal(pushes.length,3);a.deepEqual(pushes[0].data,{t:'invite',from:'ana',room:r.j.id});a.equal((await inv('bob')).s,429);say(ana,{t:'leave'});await nap(80);r=await call('/room/new',{key:ana.key},ana.t);await line(ana);a.equal((await inv('bob')).s,429);await nap(31*M);a.equal((await inv('bob')).s,200);
a.equal((await call('/room/join',{room:r.j.id,key:bob.key},bob.t)).j.in,true);
// three together become friends when the room is over
await line(bob);await call('/room/join',{code:ana.st.code,key:eve.key},eve.t);await line(eve);say(ana,{t:'let',id:ana.st.waiting[0].id,ok:1});await nap(60);
// a closed app in a small room is woken by a message
bob.w.close();await nap(80);say(ana,{t:'clock',do:'start'});await nap(30);pushes.length=0;msg(eve);await nap(100);a.deepEqual(pushes.map(p=>p.data.t),['msg']);
for(const p of [ana,bob,eve])await call('/room/leave',{},p.t);await nap(120);a.deepEqual(await friends(eve),['ana','bob']);
// away for 10 minutes: out, and the room is gone
await call('/room/new',{key:cat.key},cat.t);await line(cat);cat.w.close();await nap(11*M);a.equal((await db.prepare('SELECT count(*) n FROM room').first()).n,0);a.equal((await call('/room/new',{key:cat.key},cat.t)).s,200);
// guessing codes
let g429=0;for(let i=0;i<12;i++)if((await call('/room/join',{code:'YYYYY'+'ABCDEFGHJKLM'[i],key:eve.key},eve.t)).s===429)g429++;a.equal(g429,2);
await call('/logout',{},bob.t);a.equal((await db.prepare("SELECT count(*) n FROM push WHERE addr LIKE 'bbb%'").first()).n,0);
await mf.dispose();hs.close();console.log('rooms ok');process.exit(0)})().catch(e=>{console.error(e);process.exit(1)});
