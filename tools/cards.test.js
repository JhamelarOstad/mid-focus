/* The Clock tab on a computer: moving, resizing, to-dos, notes, alarms and reminders. Needs the site at :8123/mid/. */
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),a=require('assert');const U='http://localhost:8123/mid/';
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const c=await b.newContext({viewport:{width:1440,height:900},serviceWorkers:'block',timezoneId:'Asia/Dhaka'});const p=await c.newPage();p.on('pageerror',e=>{console.log('ERR',e.message,e.stack.slice(0,300))});p.setDefaultTimeout(4000);
await p.addInitScript(()=>{localStorage['midfocus.news']='"3.0.0 beta 1"'});await p.clock.install({time:new Date('2026-12-29T17:00:00+06:00')});await p.goto(U);await p.clock.runFor(1500);
const D=()=>p.evaluate(()=>Cards.read()),box=k=>p.locator('.s-'+k).boundingBox();
const drag=async(x,y,dx,dy)=>{await p.mouse.move(x,y);await p.mouse.down();for(let i=1;i<=8;i++){await p.mouse.move(x+dx*i/8,y+dy*i/8);await p.clock.runFor(20)}};
// move the calendar by its header
let q=await box('calendar');await drag(q.x+40,q.y+25,300,200);await p.mouse.up();await p.clock.runFor(600);await p.waitForTimeout(450);let q2=await box('calendar');console.log('moved',q2.x-q.x,q2.y-q.y);
let l=(await D()).deck.l;const over=Object.values(l).some((r,i,A)=>A.some((s,j)=>j!==i&&r[0]<s[0]+s[2]&&s[0]<r[0]+r[2]&&r[1]<s[1]+s[3]&&s[1]<r[1]+r[3]));a(!over,'no overlap');
// let go, a card glides from under the pointer and never jumps back first (the page's clock stands still here, so the animation is looked at right away)
{const g=await box('calendar');await drag(g.x+40,g.y+25,-250,60);const at=await box('calendar');await p.evaluate(()=>addEventListener('pointerup',()=>{window.dropX=document.querySelector('.s-calendar').getBoundingClientRect().left},{once:true}));await p.mouse.up();a(Math.abs(await p.evaluate(()=>dropX)-at.x)<30,'jumped back');await p.clock.runFor(600);await p.waitForTimeout(450)}
// drag from the big digits, no sheet opens
q=await box('timer');await drag(q.x+q.width/2,q.y+190,60,40);await p.mouse.up();await p.clock.runFor(400);await p.waitForTimeout(400);a.equal(await p.evaluate(()=>dlg.open),false);
await p.click('.foot .link');await p.clock.runFor(500);await p.waitForTimeout(400);a.deepEqual((await D()).deck.l,{});
// resize the timer by its corner
q=await box('timer');await p.mouse.move(q.x+50,q.y+50);await drag(q.x+q.width-3,q.y+q.height-3,300,200);await p.mouse.up();await p.clock.runFor(600);await p.waitForTimeout(450);q2=await box('timer');console.log('timer',q.width,q.height,'->',q2.width,q2.height,await p.evaluate(()=>getComputedStyle(document.querySelector('#clock')).fontSize));
q=await box('timer');await drag(q.x+q.width-3,q.y+q.height-3,-700,-700);await p.mouse.up();await p.clock.runFor(600);await p.waitForTimeout(450);q2=await box('timer');console.log('small timer',q2.width,q2.height);
q=await box('calendar');await drag(q.x+q.width-3,q.y+q.height-3,-300,-300);await p.mouse.up();await p.clock.runFor(600);await p.waitForTimeout(450);
// esc cancels
let was=JSON.stringify((await D()).deck);q=await box('todo');await drag(q.x+60,q.y+20,-300,100);await p.keyboard.press('Escape');await p.mouse.up();a.equal(JSON.stringify((await D()).deck),was);
await p.focus('.s-week .rs.c');await p.keyboard.press('ArrowDown');a.notEqual(JSON.stringify((await D()).deck),was);
await p.click('.foot .link');await p.clock.runFor(500);await p.waitForTimeout(400);
// locked: nothing moves by mouse or keys, the switch and what was saved stay after a reload; unlocked it moves again
const top=async()=>{await p.evaluate(()=>scrollTo(0,0));q=await box('todo')};
await top();await drag(q.x+60,q.y+20,0,60);await p.mouse.up();await p.clock.runFor(600);await p.waitForTimeout(400);const L0=JSON.stringify((await D()).deck.l);a.notEqual(L0,'{}');
await p.click('.foot .set');a.equal((await D()).deck.lock,1);a.equal(await p.isVisible('.foot .link'),false);await top();await drag(q.x+60,q.y+20,-300,100);await p.mouse.up();a.equal(await p.locator('.s-todo .rs.c').isVisible(),false);await p.reload();await p.clock.runFor(900);a.equal(await p.isChecked('.foot input'),true);await top();await drag(q.x+60,q.y+20,-300,100);await p.mouse.up();a.equal(JSON.stringify((await D()).deck.l),L0);
await p.click('.foot .set');await top();await drag(q.x+60,q.y+20,0,80);await p.mouse.up();await p.clock.runFor(600);await p.waitForTimeout(400);a.notEqual(JSON.stringify((await D()).deck.l),L0);a.equal((await D()).deck.lock,undefined);await p.click('.foot .link');await p.clock.runFor(500);await p.waitForTimeout(400);
// to-do
await p.fill('.s-todo .field','Algebra <b>x</b>');await p.keyboard.press('Enter');await p.click('.s-todo .tick');a.equal((await D()).todo[0].done,1);await p.click('text=Clear done');a.equal((await D()).todo.length,0);await p.clock.runFor(500);await p.waitForTimeout(400);await p.click('#toast button');a.equal((await D()).todo.length,1);
// notes: typing with marks and lists, undo, deleting beside a hidden mark, the tile, an emptied note goes away
{const T=()=>p.evaluate(()=>document.querySelector('.ned').textContent),k=p.keyboard,settle=async()=>{await p.clock.runFor(900);await p.waitForTimeout(450)};
await p.click('[aria-label="New note"]');await settle();await k.type('Benzene\n* six **pi** electrons\nplanar\n\n1. one\ntwo\n\nend');const N1='Benzene\n• six **pi** electrons\n• planar\n1. one\n2. two\nend';a.equal(await T(),N1);
for(let i=0;i<30;i++)await k.press('Control+z');a.equal(await T(),'');for(let i=0;i<30;i++)await k.press('Control+y');a.equal(await T(),N1);await settle();a.equal((await D()).pad[0].text,N1);
await k.press('Control+a');await k.type('word');await k.press('Control+b');a.equal(await T(),'**word**');await k.press('End');await k.type(' x');for(let i=0;i<3;i++)await k.press('Backspace');a.equal(await T(),'**word*');await k.type('* a');
await k.press('Control+a');await p.click('[aria-label=Numbers]');await p.click('[aria-label=Highlight]');a.equal(await T(),'1. ==**word** a==');await p.click('[aria-label=Highlight]');a.equal(await T(),'1. **word** a');
await k.press('Control+End');await p.evaluate(()=>{const d=new DataTransfer();d.setData('text/plain','\r\n<b>2');document.querySelector('.ned').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}))});a.equal(await T(),'1. **word** a\n<b>2');
await p.click('#sheet >> text="Done"');await settle();a.equal(await p.locator('.tile').innerText(),'1.\nword a\n<b>2');a.equal(await p.locator('.tile b').innerText(),'word');
await p.click('.tile');await settle();await k.press('Control+a');await k.press('Backspace');await p.click('#sheet >> text="Done"');await settle();a.equal((await D()).pad.length,0);
await p.evaluate(()=>Cards.open('notes'));await settle();await k.type('line 1');await k.press('Escape');await settle();a.equal((await D()).pad[0].text,'line 1');
await p.evaluate(()=>Cards.edit(d=>{for(let i=0;i<5;i++)d.pad.push({id:'m'+i,text:'Tile '+i,c:10+i,u:10})}));const L=()=>p.evaluate(()=>[...document.querySelectorAll('.tile')].map(x=>x.dataset.id).length+Core.tiles(Cards.read()).map(x=>x.id).slice(1).join()),deck=JSON.stringify((await D()).deck);a.equal(await L(),'6m4,m3,m2,m1,m0');
const bx=id=>p.locator('[data-id='+id+']').boundingBox();await p.locator('.s-notes').scrollIntoViewIfNeeded();let f=await bx('m0'),g=await bx('m4');await drag(f.x+20,f.y+10,g.x-f.x,g.y-f.y);await p.mouse.up();await settle();a.equal(await L(),'6m0,m4,m3,m2,m1');a.equal(await p.evaluate(()=>dlg.open),false);
f=await bx('m1');g=await bx('m4');await drag(f.x+20,f.y+10,g.x-f.x,g.y-f.y);await k.press('Escape');await p.mouse.up();await settle();a.equal(await L(),'6m0,m4,m3,m2,m1');a.equal(JSON.stringify((await D()).deck),deck);await p.evaluate(()=>Cards.edit(d=>{d.pad=d.pad.filter(x=>x.text==='line 1')}))}
// alarm rings, loops, snoozes, stops; a one-time alarm turns itself off
await p.click('[aria-label="New alarm"]');await p.fill('#sheet input[type=time]','17:10');await p.fill('#sheet [aria-label=Name]','Tea');await p.click('#sheet >> text=Save');await p.clock.runFor(600);await p.waitForTimeout(450);
await p.click('[aria-label="New reminder"]');await p.fill('#sheet [aria-label=Reminder]','Stretch');await p.fill('#sheet input[type=time]','17:30');await p.click('#sheet .btn.pri');await p.clock.runFor(600);await p.waitForTimeout(450);a.equal((await D()).rem.length,1);
const wait=async m=>{await p.clock.runFor(m*6e4);await p.evaluate(()=>Cards.check());await p.clock.runFor(300);await p.waitForTimeout(300)};
console.log(await p.evaluate(()=>Cards.upcoming().map(x=>[x.kind,new Date(x.at).toTimeString().slice(0,5)])));
await wait(11);console.log('open after 11 min:',await p.evaluate(()=>dlg.open&&dlg.textContent),await p.evaluate(()=>[audio.loop,audio.paused]),(await D()).alarm);

await p.click('#sheet >> text=Snooze');await p.clock.runFor(300);a(await p.evaluate(()=>audio.paused));await wait(6);a.match(await p.evaluate(()=>dlg.open&&dlg.textContent),/Tea/);await p.click('#sheet >> text="Stop"');await p.clock.runFor(300);
await wait(15);a.match(await p.evaluate(()=>dlg.open&&dlg.textContent),/Stretch/);await p.click('#sheet >> text="Done"');a.equal((await D()).rem.length,0);
// closed for two days: an alarm that passed says so and doesn't ring
await p.clock.runFor(300);await p.evaluate(()=>Cards.edit(d=>d.alarm.push({id:'z',t:'08:00',days:0,on:true,name:'',c:1,u:Date.now()})));await p.goto('about:blank');await p.clock.fastForward(2*864e5);await p.goto(U);await p.clock.runFor(1500);a.equal(await p.evaluate(()=>dlg.open),false);console.log(await p.textContent('.s-alarm .none'));a.equal((await D()).alarm.find(x=>x.id=='z').on,false);
// the real clock: a background worker rings it by itself, in only one of two tabs
const c2=await b.newContext({serviceWorkers:'block'});await c2.addInitScript(()=>{localStorage['midfocus.news']='"3.0.0 beta 1"'});const x=await c2.newPage(),y=await c2.newPage();await x.goto(U);await y.goto(U);await x.evaluate(()=>Cards.edit(d=>d.rem.push({id:'r',text:'Now',at:Date.now()+3000,c:1,u:Date.now()})));await x.waitForTimeout(5000);const o=[await x.evaluate(()=>dlg.open),await y.evaluate(()=>dlg.open)];console.log('rang in tabs',o);a.equal(o.filter(Boolean).length,1);
console.log('cards ok');await b.close()})().catch(e=>{console.error(e);process.exit(1)})
