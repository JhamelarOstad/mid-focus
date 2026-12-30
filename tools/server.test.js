const {Miniflare}=require('miniflare4'),a=require('assert'),http=require('http'),crypto=require('crypto'),fs=require('fs');
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10);
(async()=>{const {publicKey,privateKey}=crypto.generateKeyPairSync('rsa',{modulusLength:2048});const other=crypto.generateKeyPairSync('rsa',{modulusLength:2048}).privateKey;
const hs=http.createServer((q,r)=>{r.end(JSON.stringify({keys:[{...publicKey.export({format:'jwk'}),kid:'k1'}]}))}).listen(8199);
const b=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),AUD='852281006837-uoiju0d14f6mjd2j7nv29jda7md0htut.apps.googleusercontent.com';
const jwt=(sub,o={},key=privateKey,h={})=>{const n=Date.now()/1000|0,s=b({alg:'RS256',kid:'k1',...h})+'.'+b({iss:'https://accounts.google.com',aud:AUD,sub,iat:n,exp:n+3600,email:'secret@x.y',name:'Real Name',...o});return s+'.'+crypto.sign('sha256',Buffer.from(s),key).toString('base64url')};
const mf=new Miniflare({modules:true,script:fs.readFileSync(process.argv[2],'utf8'),compatibilityDate:'2026-08-01',d1Databases:['DB'],durableObjects:{BELL:{className:'Bell',useSQLite:true},DESK:{className:'Desk',useSQLite:true},ROOM:{className:'Room',useSQLite:true}},bindings:{JWKS_URL:'http://127.0.0.1:8199/'},ratelimits:{RL:{namespace_id:'1',simple:{limit:60,period:60}}}});
const O='https://jhamelarostad.github.io';const call=async(m,p,body,t,origin=O)=>{const r=await mf.dispatchFetch('http://x'+p,{method:m,headers:{Origin:origin,'CF-Connecting-IP':call.ip||'1.1.1.1',...(t?{Authorization:'Bearer '+t}:{})},body:body?JSON.stringify(body):undefined});return{s:r.status,h:r.headers,j:r.status==204?{}:await r.json()}};
// sign-in: forged, wrong audience, expired, alg none all refused
for(const c of [jwt('1',{},other),jwt('1',{aud:'evil'}),jwt('1',{exp:1}),jwt('1',{iss:'evil'}),b({alg:'none',kid:'k1'})+'.'+b({sub:'1'})+'.','x',null])a.equal((await call('POST','/login',{credential:c})).s,401);
const U={};for(const n of ['ana','bob','cat','dan']){const r=await call('POST','/login',{credential:jwt('g-'+n)});a.equal(r.s,200);U[n]=r.j.token}
a.equal((await call('GET','/me?day='+iso(Date.now()),null,'junk')).s,401);a.equal((await call('GET','/me')).s,401);
const nm=(t,n)=>call('POST','/name',{name:n},t);
for(const n of ['ab','a'.repeat(21),'a b c','আমার','.abc','a..b','admin','f_u.c_k_me','sh1thead','a<b>c'])a.equal((await nm(U.ana,n)).s,400,n);
a.equal((await call('POST','/friend',{do:'add',name:'bob',day:iso(Date.now())},U.ana)).s,400);
for(const n in U){const r=await nm(U[n],n.toUpperCase());a.equal(r.j.name,n)}
const free=(await call('POST','/login',{credential:jwt('g-x')})).j.token;a.equal((await nm(free,'ANA')).s,409);a.equal((await nm(U.ana,'ana2')).s,400);
const d0=iso(Date.now()),me=async(n,day=d0)=>(await call('GET','/me?day='+day,null,U[n])).j,act=(n,w,o)=>call('POST','/friend',{do:w,name:o,day:d0},U[n]);
await call('POST','/stats',{day:d0,today:100,streak:5,month:900},U.ana);await call('POST','/stats',{day:d0,today:30,streak:2,month:60},U.bob);
a.equal((await call('POST','/stats',{day:d0,today:-1,streak:5,month:900},U.ana)).s,400);a.equal((await call('POST','/stats',{day:'2020-01-01',today:1,streak:5,month:900},U.ana)).s,400);
// a request shows no numbers to either side
await act('ana','add','BOB');let x=await me('ana'),y=await me('bob');a.deepEqual([x.sent,x.friends,y.asks,y.friends],[['bob'],[],['ana'],[]]);a(!JSON.stringify([x,y]).includes('900'));
// can't accept your own request, or one that was never made
a.equal((await act('ana','accept','bob')).s,404);a.equal((await act('cat','accept','ana')).s,404);a.deepEqual((await me('ana')).friends,[]);
await act('bob','accept','ana');a.deepEqual((await me('bob')).friends,[{id:(await me('bob')).friends[0].id,name:'ana',today:100,streak:5,month:900}]);a.equal((await me('ana')).friends[0].today,30);
// a friend's id is steady, different for every viewer, and not the stored hash
{const i=(await me('bob')).friends[0].id;a.match(i,/^[\w-]{22}$/);a.equal((await me('bob')).friends[0].id,i);a.notEqual((await me('ana')).friends[0].id,i);const g=(await (await mf.getD1Database('DB')).prepare('SELECT gid FROM user').all()).results.map(x=>x.gid);a(!g.some(x=>x.includes(i)));}
a.deepEqual((await me('cat')),{name:'cat',change:30,friends:[],asks:[],sent:[],blocked:[]});
// tomorrow: yesterday's time is not today's, the streak still stands; then it lapses
a.deepEqual((await me('bob',iso(Date.now()+DAY))).friends[0].today,0);a.equal((await me('bob',iso(Date.now()+DAY))).friends[0].streak,5);a.equal((await me('bob',iso(Date.now()+2*DAY-6e4))).friends[0]?.streak??5,5);
// both ask each other -> friends
await act('cat','add','dan');await act('dan','add','cat');a.equal((await me('cat')).friends[0].name,'dan');
// block: no numbers, no trace, a new request looks normal and never arrives
await act('ana','block','bob');a.deepEqual((await me('bob')).friends,[]);a.deepEqual((await me('ana')).friends,[]);a.deepEqual((await me('ana')).blocked,['bob']);
let r=await act('bob','add','ana');a.equal(r.s,200);a.deepEqual(r.j.sent,['ana']);a.deepEqual((await me('ana')).asks,[]);a.equal((await act('ana','accept','bob')).s,404);a.equal((await act('bob','accept','ana')).s,404);a(!JSON.stringify(await me('bob')).match(/block.*ana|900/));
await act('ana','unblock','bob');a.deepEqual((await me('bob')).sent,[]);
// block someone whose request is waiting
await act('cat','add','ana');await act('ana','block','cat');a.deepEqual((await me('ana')).asks,[]);a.deepEqual((await me('cat')).sent,['ana']);await act('ana','unblock','cat');
// decline, cancel, remove
await act('bob','add','ana');await act('ana','decline','bob');a.deepEqual((await me('bob')).sent,[]);await act('bob','add','ana');await act('bob','cancel','ana');a.equal((await act('ana','accept','bob')).s,404);
await act('cat','remove','dan');a.deepEqual((await me('dan')).friends,[]);
// what is stored
const db=await mf.getD1Database('DB');let dump=JSON.stringify([(await db.prepare('SELECT * FROM user').all()).results,(await db.prepare('SELECT * FROM login').all()).results]);for(const w of ['g-ana','secret@','Real Name',U.ana])a(!dump.includes(w),w);
// turn off deletes everything and signs out everywhere
const t2=(await call('POST','/login',{credential:jwt('g-ana')})).j.token;await act('dan','add','ana');a.equal((await call('DELETE','/me',null,U.ana)).s,200);a.equal((await call('GET','/me?day='+d0,null,t2)).s,401);a.deepEqual((await me('dan')).sent,[]);a.equal((await db.prepare('SELECT count(*) n FROM link').first()).n,0);a.equal((await db.prepare("SELECT count(*) n FROM user WHERE name='ana'").first()).n,0);
await call('POST','/logout',{},U.bob);a.equal((await call('GET','/me?day='+d0,null,U.bob)).s,401);
// CORS
a.equal((await call('GET','/key',null,null,'https://evil.example')).h.get('access-control-allow-origin'),null);a.equal((await call('OPTIONS','/me')).h.get('access-control-allow-origin'),O);
// bell: only real push services, sane times
call.ip='2.2.2.2';const id='a'.repeat(40),at=Date.now()+36e5;for(const to of ['https://evil.example/x','http://fcm.googleapis.com/x','https://fcm.googleapis.com.evil.com/','https://a@fcm.googleapis.com/','https://127.0.0.1/','https://fcm.googleapis.com:8443/x',5])a.equal((await call('POST','/bell',{id,to,at})).s,400,to);
a.equal((await call('POST','/bell',{id,to:'https://fcm.googleapis.com/fcm/send/x',at})).s,200);a.equal((await call('POST','/bell',{id,to:'https://fcm.googleapis.com/fcm/send/x',at:at+DAY})).s,400);a.equal((await call('POST','/bell',{id,at:0})).s,200);a.equal((await call('POST','/bell',{id:'short',at:0})).s,400);
const k=(await call('GET','/key')).j.key;a.equal(Buffer.from(k,'base64url').length,65);a.equal((await call('GET','/key')).j.key,k);
// flood
let n429=0;call.ip='3.3.3.3';for(let i=0;i<70;i++)if((await call('POST','/login',{credential:'x'})).s==429)n429++;a(n429>=9,'rate '+n429);
await mf.dispose();
// the ring itself: outgoing push caught locally, signature checked against the public key
let got=null;const src=fs.readFileSync(process.argv[2],'utf8').replace(/u\d?\.protocol !== .https:. \|\| u\d?\.port \|\| u\d?\.username \|\| !PUSH_HOSTS\.test\(u\d?\.hostname\)/,'false');
const ps=http.createServer((q,r)=>{got={h:q.headers,at:Date.now(),n:(got?got.n:0)+1};r.statusCode=got.n==1?503:201;r.end()}).listen(8198);
const m2=new Miniflare({modules:true,script:src,compatibilityDate:'2026-08-01',d1Databases:['DB'],durableObjects:{BELL:{className:'Bell',useSQLite:true},DESK:{className:'Desk',useSQLite:true},ROOM:{className:'Room',useSQLite:true}}});const p2=async(p,o)=>(await m2.dispatchFetch('http://x'+p,o?{method:'POST',body:JSON.stringify(o)}:{})).json();
const key=(await p2('/key')).key,due=Date.now()+900;await p2('/bell',{id,to:'http://127.0.0.1:8198/s',at:due});await p2('/bell',{id:'b'.repeat(40),to:'http://127.0.0.1:8198/never',at:due});await p2('/bell',{id:'b'.repeat(40),at:0});
await new Promise(r=>setTimeout(r,6500));a.equal(got.n,2,'one busy answer, one retry, cancelled one silent');const [,t,kk]=got.h.authorization.match(/^vapid t=(.+), k=(.+)$/);a.equal(kk,key);const raw=Buffer.from(key,'base64url'),pub=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')}}),q=t.split('.');
a(crypto.verify('sha256',Buffer.from(q[0]+'.'+q[1]),{key:pub,dsaEncoding:'ieee-p1363'},Buffer.from(q[2],'base64url')));a.equal(JSON.parse(Buffer.from(q[1],'base64url')).aud,'http://127.0.0.1:8198');
await m2.dispose();hs.close();ps.close();console.log('server ok')})().catch(e=>{console.error(e);process.exit(1)})
