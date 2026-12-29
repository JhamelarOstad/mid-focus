/* The downloaded themes: fetched on the first choice, kept offline, renewed after an update, gone after Erase, and every page usable in each. Needs the site at :8123/mid/. */
const {chromium}=require('/opt/node22/lib/node_modules/playwright'),a=require('assert');
(async()=>{const b=await chromium.launch(),U='http://localhost:8123/mid/';
const mk=async(o={})=>{const c=await b.newContext({viewport:{width:412,height:860},isMobile:true,hasTouch:true,serviceWorkers:'block',timezoneId:'Asia/Dhaka',...o});c.off=false;c.asked=[];await c.route('**/*',r=>{const u=r.request().url();if(/themes\//.test(u)){c.asked.push(u);if(c.off)return r.abort()}return u.startsWith(U)||u.startsWith('blob:')?r.continue():r.abort()});const p=await c.newPage();p.setDefaultTimeout(5000);p.on('pageerror',e=>{console.log('ERR',e.message);process.exitCode=1});await p.goto(U);await p.waitForTimeout(300);return[p,c]};
const cl=p=>p.evaluate(()=>document.documentElement.className.match(/holo|dark|aero|metro|luna/)?.[0]||'light');
const pick=async(p,n)=>{const s=p.locator('#look select[aria-label=Theme]');if(await s.count())await s.selectOption({label:(await s.locator('option').allTextContents()).find(t=>t.startsWith(n))});else{await p.click('#look .spin');await p.locator('.menu button',{hasText:n}).click()}};
await Promise.all([(async()=>{ // no internet, then a download, then offline
 const [p,c]=await mk();a.equal(c.asked.length,0,'nothing is fetched before it is chosen');await p.click('#settings');await p.waitForTimeout(500);a.match((await p.locator('#look option').allTextContents()).join(),/Aero \(\d+ KB\)/);
 c.off=true;await pick(p,'Aero');await p.waitForTimeout(300);a.equal(await cl(p),'light');a.match(await p.textContent('#toast'),/No internet/);a.equal(await p.locator('#look select[aria-label=Theme]').inputValue(),'glass');
 c.off=false;await pick(p,'Aero');await p.waitForFunction(()=>document.documentElement.classList.contains('aero'));a.equal(await p.locator('#look .spin').textContent(),'Aero');a.equal(await p.locator('#look .set').count(),1);
 a.equal(await p.getAttribute('meta[name=theme-color]','content'),'#2F86BE');c.off=true;const n=c.asked.length;await p.reload();await p.waitForTimeout(400);a.equal(await cl(p),'aero');a.equal(c.asked.length,n,'kept');a.equal(await p.locator('style#skin').count(),1);
 // closing Settings during a download doesn't open it again
 c.off=false;await p.click('#settings');await p.click('#look .spin');await p.evaluate(()=>{const r=Look.ready;[...document.querySelectorAll('.menu button')].find(b=>/Luna/.test(b.textContent)).click();closeSheet()});await p.waitForFunction(()=>document.documentElement.classList.contains('luna'));await p.waitForTimeout(200);a.equal(await p.evaluate(()=>dlg.open),false);
 // an older copy is used at once and then renewed; without internet it stays
 const old=()=>p.evaluate(()=>{const o=JSON.parse(localStorage['midfocus.theme.luna']);o.v='old';localStorage['midfocus.theme.luna']=JSON.stringify(o)});await old();c.off=true;await p.reload();await p.waitForTimeout(400);a.equal(await cl(p),'luna');a.equal(await p.getAttribute('#skin','data-k'),'lunaold');c.off=false;await p.reload();await p.waitForFunction(()=>document.querySelector('#skin').dataset.k!=='lunaold');
 // chosen but the file is lost: glass for now, then it comes back
 await p.evaluate(()=>localStorage.removeItem('midfocus.theme.luna'));await p.reload();await p.waitForFunction(()=>document.documentElement.classList.contains('luna'));
 await p.click('#settings');await pick(p,'Holo');a.equal(await cl(p),'holo');a.equal(await p.locator('#skin').count(),0);await pick(p,'Glass');a.equal(await cl(p),'light');
 await p.click('text=Erase everything');await p.click('.btns >> text="Erase"');a.equal(await p.evaluate(()=>Object.keys(localStorage).filter(k=>/theme/.test(k)).length),0)})(),
...['aero','metro','luna'].map(async ui=>{ // everything still works in each
 const [p]=await mk();await p.evaluate(async u=>{await Look.ready(u);Look.set({ui:u})},ui);
 await p.click('#subject');await p.click('.menu >> text=Add subjects');await p.click('text=+ Physics');await p.waitForTimeout(100);a.match(await p.textContent('#subject'),/Physics/);
 await p.click('#mode >> text=Stopwatch');a.equal(await p.evaluate(()=>tm.mode),'watch');await p.click('#mode >> text=Timer');
 await p.click('#clockBtn');await p.click('.chip >> text=50 / 10');await p.click('text="Done"');a.equal(await p.getAttribute('#clock','aria-label'),'50:00');
 await p.click('#nav >> text=Stats');await p.waitForTimeout(200);a(await p.isVisible('text=By subject'));await p.click('#nav >> text=Style');await p.waitForTimeout(200);await p.click('.fonts >> text=LED');a.equal(await p.evaluate(()=>st.font),'led');await p.click('.set:has-text("Outer glow")');a.equal(await p.evaluate(()=>st.glow),true);
 await p.click('#settings');await p.click('#rings >> text=Bowl');a.equal(await p.evaluate(()=>st.ring),'bowl');await p.locator('.spin[aria-label^="Week starts"]').scrollIntoViewIfNeeded();await p.waitForTimeout(200);await p.click('.spin[aria-label^="Week starts"]');await p.click('.menu >> text=Saturday');a.equal(await p.evaluate(()=>st.week),6);await p.click('.x');
 await p.click('#nav >> text=Timer');await p.waitForTimeout(100);await p.evaluate(()=>{st.black=5});await p.click('#play');await p.waitForTimeout(6500);a(await p.evaluate(()=>black));await p.click('#black');await p.click('#play');a.equal(await p.evaluate(()=>tm.run),false);
 for(const w of [320,412,740,1280]){await p.setViewportSize({width:w,height:700});a(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),ui+' '+w)}})]);
console.log('themes ok');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
