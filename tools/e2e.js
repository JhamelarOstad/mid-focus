// Serve the parent folder of a copy named "mid" on port 8123, then: node e2e.js 1 (parts 1 to 4). Needs Playwright.
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),a=require('assert'),fs=require('fs');
const U='http://localhost:8123/mid/';
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
const errs=[],seen='localStorage["midfocus.news"]='+JSON.stringify(JSON.stringify(fs.readFileSync(__dirname+'/../app.js','utf8').match(/NEWS = { id: '[^']+', seen: '([^']+)'/)[1]));const mk=async(o={})=>{const c=await b.newContext({viewport:{width:412,height:780},deviceScaleFactor:2,hasTouch:true,isMobile:true,timezoneId:'Asia/Dhaka',serviceWorkers:'block',...o});await c.addInitScript("if(location.protocol[0]=='h')"+seen);if(!o.fx)await c.addInitScript(()=>{if(location.protocol[0]=='h'&&!localStorage['midfocus.settings'])localStorage['midfocus.settings']='{"dv":2,"autoBreak":false,"autoFocus":false,"fx":"none","full":false,"anim":false}'});await c.route('https://mid-focus.jhost.workers.dev/**',r=>r.abort());/* a still stand-in, because hours of fake time would draw every frame */await c.addInitScript(()=>{const o={mount:()=>({set(){},time(){},stop(){},resize(){},color(){}})};Object.defineProperty(window,'Companions',{get:()=>new Proxy({},{get:()=>o,set:()=>true}),set(){}})});const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));return p};
const shot=(p,n)=>p.screenshot({path:'/tmp/midfocus/shots/'+n+'.png'});fs.mkdirSync('/tmp/midfocus/shots',{recursive:true});
const D=k=>p.evaluate(k=>JSON.parse(localStorage.getItem('midfocus.'+k)),k);
const part=process.argv[2];let p;
if(part=='1'){p=await mk();await p.clock.install({time:new Date('2026-12-28T23:40:00+06:00')});await p.goto(U);await p.clock.runFor(500);
a.equal(await p.getAttribute('#clock','aria-label'),'25:00');
await p.click('#subject');await p.click('text=+ Chemistry');await p.clock.runFor(400);
await p.click('#play');await p.clock.runFor(5100);a.match(await p.getAttribute('#clock','aria-label'),/^24:5[45]/);await shot(p,'1-run');
await p.clock.runFor(6500);a(await p.isVisible('#black'));await p.clock.runFor(2000);await shot(p,'2-black');
a.match(await p.getAttribute('#bclock','aria-label'),/^24:4/);
await p.click('#black');await p.clock.runFor(300);a(!(await p.evaluate(()=>black)));a((await D('timer')).run);
// reload mid-run
await p.reload();await p.clock.runFor(300);a.match(await p.getAttribute('#clock','aria-label'),/^24:4/);
// ends in black screen, across midnight
await p.clock.runFor(15000);a(await p.isVisible('#black'));await p.clock.runFor(25*60000);
a(!(await p.evaluate(()=>black)));a(await p.isVisible('text=Focus done.'));await shot(p,'3-done');
let db=await D('data');a.equal(db.sessions.length,1);a.equal(db.sessions[0].e-db.sessions[0].s,25*60000);
await p.fill('#sheet input','Benzene <img src=x onerror=alert(1)>');await p.click('text=Start break');await p.clock.runFor(1000);
db=await D('data');a.equal(Object.values(db.notes)[0].slice(0,7),'Benzene');a.equal((await D('timer')).phase,'short');
a.equal(await p.textContent('#today strong'),'5m'); // the 25 min were 20 before midnight, 5 after
// closed for 3 hours while the break ran
await p.goto('about:blank');await p.clock.fastForward(3*3600e3);await p.goto(U);await p.clock.runFor(400);a(await p.isVisible('text=Your break has ended.'));await p.click('text=Start focus');await p.clock.runFor(130000);
// skip keeps the time, discard drops it
await p.keyboard.press('x');await p.clock.runFor(500);await p.click('#skip');await p.clock.runFor(400);a(await p.isVisible('text=2m saved.'));a.equal((await D('data')).sessions.length,2);await p.click('text=Discard');a.equal((await D('data')).sessions.length,1);await p.clock.runFor(500);
// stopwatch + change of subject mid-run
await p.click('text=Stopwatch');await p.click('#play');await p.clock.runFor(9*60000);await p.click('#black');await p.click('#subject');await p.click('text=+ Physics');await p.clock.runFor(8000);await p.clock.runFor(60*60000);await p.click('#black');a.match(await p.getAttribute('#clock','aria-label'),/^1:09:/);await shot(p,'4-watch');
await p.click('#skip');await p.clock.runFor(300);a(await p.isVisible('text=Nice work.'));await p.click('#sheet >> text="Done"');db=await D('data');a.equal(db.sessions.length,3);a.notEqual(db.sessions[1].sub,db.sessions[2].sub);
// sample history for looks
await p.evaluate(()=>{const now=Date.now(),d=JSON.parse(localStorage['midfocus.data']);const S=d.subjects.map(s=>s.id);for(let i=1;i<14;i++)for(let j=0;j<1+i*7%4;j++){const s=now-i*864e5-j*36e5*1.5;d.sessions.push({id:'h'+i+j,sid:'h'+i+j,s,e:s+(25+i*13%40)*6e4,sub:S[(i+j)%2]})}d.exams=[{id:'x1',name:'HSC 2027',day:'2027-04-15'}];localStorage['midfocus.data']=JSON.stringify(d)});
await p.reload();await p.clock.runFor(500);await shot(p,'5-home');await p.click('#nav >> text=Stats');await p.clock.runFor(500);await p.screenshot({path:'/tmp/midfocus/shots/6-stats.png',fullPage:true});
await p.click('text=Share this week');await p.clock.runFor(500);await p.waitForFunction(()=>document.querySelector('.share')?.src.length>99);fs.writeFileSync('/tmp/midfocus/shots/7-share.png',Buffer.from((await p.evaluate(()=>document.querySelector('.share').src)).split(',')[1],'base64'));await p.keyboard.press('Escape');
await p.click('.list button');await p.clock.runFor(300);await shot(p,'8-edit');await p.click('text=Delete');const nb=(await D('data')).sessions.length;await p.click('#toast >> text=Undo');a((await D('data')).sessions.length>nb);
await p.click('#nav >> text=Style');await p.clock.runFor(900);await p.screenshot({path:'/tmp/midfocus/shots/9-style.png',fullPage:true});
for(const f of ['LED','Serif','Thin','Rounded','Clean']){await p.click('.fonts >> text='+f)}
await p.click('.fonts >> text=LED');await p.click('[aria-label=Amber]');await p.click('.chip >> text=Blossom');await p.click('text=Try the black screen');await p.clock.runFor(2500);await shot(p,'10-led');await p.click('#black');await p.click('.chip >> text=Breathing');await p.click('.fonts >> text=Serif');await p.click('text=Try the black screen');await p.clock.runFor(3500);await shot(p,'11-serif');await p.click('#black');
await p.click('#nav >> text=Clock');await p.clock.runFor(400);await shot(p,'12-serif-glass');
await p.click('#settings');await p.clock.runFor(400);await p.evaluate(()=>{const d=document.querySelector('dialog');d.style.maxHeight='none'});await p.setViewportSize({width:412,height:2300});await shot(p,'13-settings');await p.setViewportSize({width:412,height:780});
// export -> erase -> import
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('.btn >> text="Export"')]);await dl.saveAs('/tmp/midfocus/bk.json');const n0=(await D('data')).sessions.length;
await p.click('text=Erase everything');await p.click('.btns >> text="Erase"');a.equal(await D('data'),null);await p.clock.runFor(400);await p.click('#settings');await p.setInputFiles('input[type=file]','/tmp/midfocus/bk.json');await p.waitForFunction(n=>JSON.parse(localStorage['midfocus.data']||'{}').sessions?.length===n,n0);a.equal((await D('settings')).font,'serif');
await p.clock.runFor(400);await p.click('#settings');fs.writeFileSync('/tmp/midfocus/bad.json','{"a":1}');await p.setInputFiles('input[type=file]','/tmp/midfocus/bad.json');await p.waitForSelector('text=That file isn’t');}
if(part=='2'){// auto-start chain while away must not count focus time
p=await mk();await p.clock.install({time:new Date('2026-12-28T10:00:00+06:00')});await p.goto(U);await p.evaluate(()=>localStorage['midfocus.settings']=JSON.stringify({fx:"none",full:false,anim:false,autoBreak:true,autoFocus:true}));await p.reload();await p.click('#play');await p.goto('about:blank');await p.clock.fastForward(5*3600e3);await p.goto(U);await p.clock.runFor(300);a.equal((await D('data')).sessions.length,1);a.equal((await D('timer')).run,false);
// live auto chain
await p.keyboard.press('Escape');await p.click('#play');await p.clock.runFor(56*60000);a.equal((await D('data')).sessions.length,3);a.equal((await D('timer')).phase,'short');a(await p.isVisible('#black'));await p.click('#black');await p.clock.runFor(300);a(await p.isVisible('text=Add note'));
// the set runs by itself to the end of the long break, then waits
await p.evaluate(()=>{for(const [k,v] of [['focus',2],['short',1],['long',1],['cycles',2]])put1(k,v)});await p.click('#reset');await p.clock.runFor(200);await p.click('#reset');await p.click('#play');const n1=(await D('data')).sessions.length;await p.clock.runFor(30*60000);a.equal((await D('data')).sessions.length,n1+2);a.equal((await D('timer')).run,false);a.equal((await D('timer')).phase,'focus');
// old saved "off" becomes the new default, a choice made since then stays
a.deepEqual(await p.evaluate(()=>[readSet({autoBreak:false,autoFocus:false,goal:60}),readSet({dv:2,autoBreak:false,autoFocus:true}),readSet(null)].map(s=>[s.autoBreak,s.autoFocus,s.goal])),[[true,true,60],[false,true,120],[true,true,120]]);await p.context().close();
}if(part=='3'){// two tabs finishing the same round
{const c=await b.newContext({timezoneId:'Asia/Dhaka',serviceWorkers:'block'});await c.addInitScript("if(location.protocol[0]=='h')"+seen);await c.addInitScript(()=>{const o={mount:()=>({set(){},time(){},stop(){},resize(){},color(){}})};Object.defineProperty(window,'Companions',{get:()=>new Proxy({},{get:()=>o,set:()=>true}),set(){}})});await c.addInitScript(()=>{localStorage['midfocus.settings']='{"dv":2,"autoBreak":false,"fx":"none"}'});p=await c.newPage();const q=await c.newPage();await c.clock.install({time:new Date('2026-12-28T10:00:00+06:00')});await p.goto(U);await q.goto(U);await p.click('#play');await p.clock.runFor(26*60000);await q.clock.runFor(26*60000);const x=await D('data');a.equal(x.sessions.length,1);await c.close()}
}if(part=='4'){// desktop, small phone, landscape
p=await mk({viewport:{width:1280,height:800},isMobile:false,hasTouch:false,deviceScaleFactor:1});await p.goto(U);await p.keyboard.press(' ');await p.waitForTimeout(500);await shot(p,'14-desktop');await p.keyboard.press('b');await p.waitForTimeout(500);await shot(p,'15-desktop-black');await p.mouse.move(100,100);await p.waitForTimeout(700);await p.mouse.move(110,110);await p.mouse.move(200,200);a(!(await p.evaluate(()=>black)));await p.context().close();
p=await mk({viewport:{width:320,height:568}});await p.goto(U);await p.waitForTimeout(400);await shot(p,'16-small');a.equal(await p.evaluate(()=>document.documentElement.scrollWidth),320);await p.setViewportSize({width:740,height:340});await p.click('#play');await p.keyboard.press('b');await p.waitForTimeout(400);await shot(p,'17-land');await p.context().close();
// real service worker: offline reload under a sub-path
p=await mk({serviceWorkers:'allow'});await p.goto(U);await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(500);await p.context().setOffline(true);await p.goto(U+'?utm=1');a.equal(await p.getAttribute('#clock','aria-label'),'25:00');
const rg=await p.evaluate(async()=>(await (await fetch('rings/tide.mp3')).blob()).size);a(rg>5e4);}
console.log(part,'ok; page errors:',errs);await b.close()})().catch(e=>{console.error(e);process.exit(1)})
