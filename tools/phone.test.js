/* The Clock tab on a phone: holding a card's name and moving it, scrolling, the lock, and a phone keyboard in a note. Needs the site at :8123/mid/. */
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),a=require('assert');
(async()=>{const b=await chromium.launch(),c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.stack));p.setDefaultTimeout(4000);
await p.addInitScript(()=>{localStorage['midfocus.news']='"2.0.0 cards"'});await p.goto('http://localhost:8123/mid/');await p.waitForTimeout(500);const s=await c.newCDPSession(p);
const O=()=>p.evaluate(()=>[...document.querySelectorAll('.slot')].map(x=>x.dataset.c).join()),TOP='timer,today,streak,week,',t=(type,x,y)=>s.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
const move=async(k,dy,wait,shot)=>{await p.evaluate(k=>document.querySelector('.s-'+k).scrollIntoView({block:'center'}),k);await p.waitForTimeout(250);const q=await p.locator('.s-'+k+' h3').boundingBox();let y=q.y+8;await t('touchStart',q.x+10,y);await p.waitForTimeout(wait);for(let i=0;i<16;i++){y+=dy/16;await t('touchMove',q.x+10,y);await p.waitForTimeout(25)}await p.waitForTimeout(100);if(shot)await p.screenshot({path:shot});await t('touchEnd');await p.waitForTimeout(450)};
a.equal(await O(),TOP+'calendar,reminders,todo,notes,alarm');
await move('todo',-250,450,process.argv[2]);a.equal(await O(),TOP+'calendar,todo,reminders,notes,alarm');a.deepEqual(await p.evaluate(()=>Cards.read().order.l),['calendar','todo','reminders','notes','alarm']);a.deepEqual(await p.evaluate(()=>Cards.read().deck.l),{});
let y0=await p.evaluate(()=>scrollY);await move('notes',-200,30);a.equal(await O(),TOP+'calendar,todo,reminders,notes,alarm');
await move('calendar',-500,450);a.equal(await O(),TOP+'calendar,todo,reminders,notes,alarm');
await p.locator('.foot input').check();await move('todo',-300,450);a.equal(await O(),TOP+'calendar,todo,reminders,notes,alarm');await p.reload();await p.waitForTimeout(400);a.equal(await O(),TOP+'calendar,todo,reminders,notes,alarm');a.equal(await p.locator('.foot input').isChecked(),true);
await p.locator('.foot input').uncheck();await p.tap('.foot .link');await p.waitForTimeout(300);a.equal(await O(),TOP+'calendar,reminders,todo,notes,alarm');
// a phone's keyboard composes whole words and doesn't ask before it changes the text
await p.evaluate(()=>Cards.open('notes'));await p.waitForTimeout(500);const ch=x=>s.send('Input.insertText',{text:x}),word=async w=>{for(let i=1;i<=w.length;i++)await s.send('Input.imeSetComposition',{text:w.slice(0,i),selectionStart:i,selectionEnd:i});await ch(w)},T=()=>p.evaluate(()=>document.querySelector('.ned').textContent);
await word('title');await p.keyboard.press('Enter');await ch('*');await ch(' ');await word('কোষ');for(const x of ' **')await ch(x);await word('bold');for(const x of '** ')await ch(x);await word('next');await p.keyboard.press('Enter');await word('two');a.equal(await T(),'title\n• কোষ **bold** next\n• two');
await p.tap('#sheet >> text="Done"');await p.waitForTimeout(400);a.equal(await p.locator('.tile b').innerText(),'bold');
a.deepEqual(errs,[]);console.log('phone ok');await b.close()})().catch(e=>{console.error(e);process.exit(1)})
