const C=require('../core.js'),a=require('assert');const M=6e4,T=C.Timer;
const L=(y,m,d,h=0,i=0)=>new Date(y,m-1,d,h,i).getTime();
// midnight
let s=[{id:'a',sid:'a',s:L(2026,12,31,23,40),e:L(2027,1,1,0,25),sub:'x'}],d=C.buildDays(s);
a.equal(d['2026-12-31'].t,20*M);a.equal(d['2027-01-01'].t,25*M);a.equal(C.streak(d,'2027-01-01'),1);
// streak: 24:58 no, 24:59.5 yes; survives until end of next day; gap breaks
const mk=(...x)=>Object.fromEntries(x.map(([k,m])=>[k,{t:m*M,by:{}}]));
a.equal(C.streak(mk(['2026-12-26',30],['2026-12-27',25]),'2026-12-28'),2);a.equal(C.streak(mk(['2026-12-26',30]),'2026-12-28'),0);a.equal(C.streak(mk(['2026-12-27',24.9]),'2026-12-28'),0);
a.equal(C.bestStreak(mk(['2026-02-27',30],['2026-02-28',30],['2026-03-01',30],['2026-03-03',30])),3);
// the weekly day off (Friday 2026-12-25): skipped it neither breaks nor counts, studied it counts, any other gap still breaks
{const F=[['',5]],ok=(...k)=>mk(...k.map(x=>['2026-12-'+x,30])),s=(d,t,r=F)=>C.streak(d,'2026-12-'+t,r);
a.equal(s(ok(23,24,26),26),3);a.equal(s(ok(23,24,26),26,[['',-1]]),1);a.equal(s(ok(23,24,25,26),26),4);a.equal(s(ok(23,24),25),2);a.equal(s(ok(23,24),26),2);a.equal(s(ok(23,24),27),0);a.equal(s(ok(23,26),26),1);a.equal(s({},26),0);
a.equal(C.bestStreak(ok(16,17,19,20,23,24,26),F),4);a.equal(C.bestStreak(ok(16,17,19,20,23,24,26)),2);
// a new day off leaves the weeks before it alone; changed back the same day, nothing is left behind
const S=C.setRest(F,0,'2026-12-26');a.deepEqual(S,[['',5],['2026-12-26',0]]);a.equal(s(ok(23,24,26,28),28,S),4);a.deepEqual(C.setRest(S,5,'2026-12-26'),F);a.deepEqual(F,[['',5]]);
let L=F;for(let i=0;i<90;i++)L=C.setRest(L,i%7,C.addDays('2027-01-01',i));a(L.length<=60&&L[0][0]==='');a.deepEqual(C.cleanCards({rest:{u:1,v:L}},2e12).rest.v,L);
for(const v of [[],[['',7]],[['2026-01-01',5]],[['',5],['x',1]],[['',5],['2026-02-02',1],['2026-02-01',2]],'5'])a.deepEqual(C.cleanCards({rest:{u:1,v}},2e12).rest,{u:0,v:F});}
// DST: every day of the year splits into whole days
const y=C.splitDays(L(2026,1,1),L(2027,1,1));a.equal(y.length,365);a.equal(y.reduce((p,q)=>p+q[1],0),L(2027,1,1)-L(2026,1,1));
a.equal(C.daysBetween('2026-01-01','2027-01-01'),365);
a.deepEqual(C.weekKeys('2026-12-28',1,0)[0],'2026-12-28');a.equal(C.weekKeys('2026-12-28',6,0)[0],'2026-12-26');a.equal(C.weekKeys('2026-12-28',0,-1)[0],'2026-12-20');
// alarms: later today, tomorrow once passed, only on their days; reminders that repeat keep their time of day
const al=(t,days,ms)=>new Date(C.alarmAfter({t,days,on:true},ms)),tue=L(2026,12,29,17,0);a.equal(+al('18:00',0,tue),L(2026,12,29,18));a.equal(+al('17:00',0,tue),L(2026,12,30,17));a.equal(+al('07:00',1<<2,tue),L(2027,1,5,7));a.equal(C.alarmAfter({t:'07:00',days:0,on:false},tue),Infinity);
a.equal(C.remNext({at:L(2026,12,20,9),rep:'day'},tue),L(2026,12,30,9));a.equal(C.remNext({at:L(2026,12,20,9),rep:'week'},tue),L(2027,1,3,9));
// cards from a file: nothing odd gets in, lines in notes stay
{const c=C.cleanCards({todo:[{id:'a',text:'x'},{id:'a',text:'twice'},{id:'__proto__',text:'y'},5],pad:[{id:'p',text:'1\r\n2'}],alarm:[{id:'q',t:'25:00'}],deck:{u:1,l:{todo:[20,0,8,5],timer:[0,0,9,9]}}},tue);a.deepEqual([c.todo.length,c.pad[0].text,c.alarm.length,Object.keys(c.deck.l)],[1,'1\n2',0,['timer']]);a.deepEqual(C.cleanCards(null,tue),C.noCards());}
// the board: the moved card stays, what it lands on goes below it
a.deepEqual(C.settle({a:[0,0,4,4],b:[0,4,4,4],c:[4,0,4,4]},'a').b,[0,4,4,4]);{const r=C.settle({a:[0,2,4,4],b:[0,4,4,4],c:[0,8,4,4]},'a');a.deepEqual([r.a,r.b,r.c],[[0,2,4,4],[0,6,4,4],[0,10,4,4]]);}
// timer
const st={focus:25,short:5,long:15,cycles:4};let t=T.start(T.fresh(st,'pomo'),1e12);
a.equal(C.clock(T.left(t,1e12)),'25:00');a.equal(C.clock(T.left(t,1e12+1)),'25:00');a.equal(C.clock(T.left(t,1e12+1000)),'24:59');
let r=T.pause(t,1e12+10*M);a.equal(r.seg.e-r.seg.s,10*M);t=T.start(r.t,1e12+60*M);a.equal(T.endAt(t),1e12+75*M);a.equal(T.left(t,1e12+500*M),0);
r=T.pause(t,1e12+500*M);a.equal(r.seg.e-r.seg.s,15*M);a.notEqual(r.seg.id,t.sid+'-0');
a.equal(T.elapsed(t,0),10*M); // clock set backwards
let c=T.fresh(st,'pomo'),seq=[];for(let i=0;i<9;i++){const[n,k]=T.next(c,st);seq.push(n);c=T.fresh(st,'pomo',n,k)}a.equal(seq.join(),'short,focus,short,focus,short,focus,long,focus,short');
a.equal(C.clock(3600e3*3+61e3,true),'3:01:01');a.equal(C.dur(145*M),'2h 25m');
// import
a.throws(()=>C.clean({},0));a.throws(()=>C.clean([],0));
const j=C.clean({app:'midfocus',sessions:[{id:'q',sid:'q',s:1e12,e:1e12+5,sub:'<b>'},{id:'<img>',sid:'q',s:1,e:2},null,{id:'z',sid:'z',s:2e12,e:1e12}],subjects:[{id:'1',name:'Chem',color:'red;}'}],exams:[{id:'e',name:'x',day:'2026-02-31'}],notes:{'__proto__':'x',ok:'n\n'}},2e12);
a.equal(j.sessions.length,1);a.equal(j.sessions[0].sub,'');a.equal(j.subjects[0].color,'#7C3AED');a.equal(j.exams.length,0);a.equal(j.notes.ok,'n');
const m=C.merge({sessions:[],subjects:[{id:'9',name:'chem',color:'#000000'}],exams:[],notes:{}},{sessions:[{id:'q',sid:'q',s:1,e:2,sub:'1'}],subjects:j.subjects,exams:[],notes:{}});a.equal(m.sessions[0].sub,'9');a.equal(m.subjects.length,1);
a.equal(C.merge(m,m).sessions.length,1);
a.equal(C.settings({focus:1e9,font:'evil',vol:'x'},{focus:25,font:'dots',vol:80},{focus:[1,180],font:['dots'],vol:[0,100]}).focus,180);
for(const h of ['#FFFFFF','#FFB13D','#FF8FBA','#46CFE6','#000000','#FFFF00'])a(C.lum(C.onGlass(h))<=.11,h),a(C.lum(C.onBlack(h))>=.17,h);
// notes: marks, lists, Enter, putting marks on and off
{const f=t=>C.note(t).map(l=>(l.t?'T':'')+(l.m?`(${l.d}${l.m})`:'')+l.r.map(([x,k])=>k?`[${k}:${x}]`:x).join('')).join('/');
const T=(i,o)=>{const g=f(i);a.equal(g,o)};
T('**b** *i* _u_ ==h== ~~s~~','[b:b] [i:i] [u:u] [h:h] [s:s]');T('***x***','[bi:x]');T('*a **b***','[i:a ][ib:b]');T('**a *b***','[b:a ][bi:b]');T('2*3*4 a_b_c x == y == z','2*3*4 a_b_c x == y == z');T('** a **','** a **');T('_**==x==**_','[ubh:x]');T('* a\n- b\n• c\n  1. d\na) e\n5 * 6','(0•)a/(0•)b/(0•)c/(11.)d/(0a))e/5 * 6');T('Title\nbody','TTitle/body');T('**কোষ** ও _টিস্যু_','[b:কোষ] ও [u:টিস্যু]');T('H**2**O','H[b:2]O');T('____ and **','____ and **');T('*a* *b*','[i:a] [i:b]');T('**a** x **b**','[b:a] x [b:b]');T('iv. x','(0iv.)x');T('Dr. Khan','Dr. Khan');
const e=(s,w)=>{const i=s.indexOf('|');const[t,c]=C.enter(s.replace('|',''),i,i);const g=t.slice(0,c)+'|'+t.slice(c);a.equal(g,w)};
e('1. a|','1. a\n2. |');e('1. a|\n2. b\n3. c','1. a\n2. |\n3. b\n4. c');e('• a\n• |','• a\n|');e('A. x|','A. x\nB. |');e('h. x\ni. y|','h. x\ni. y\nj. |');e('i. y|','i. y\nii. |');e('iv. y\nv. z|','iv. y\nv. z\nvi. |');e('  a) q|w','  a) q\n  b) |w');e('9) x|','9) x\n10) |');e('pl|ain','pl\n|ain');
const g=(s,m,w)=>{const i=s.indexOf('|'),q=s.replace('|',''),j=q.indexOf('|'),u=q.replace('|','');const[t,x,y]=C.toggleMark(u,i,j<0?i:j,m);const r=t.slice(0,x)+'|'+t.slice(x,y)+'|'+t.slice(y);a.equal(r,w)};
g('a |b| c','**','a **|b|** c');g('a **|b|** c','**','a |b| c');g('a |**b**| c','**','a |b| c');g('wo|rd','*','*|word|*');g('**|x|**','*','***|x|***');g('***|x|***','*','**|x|**');g('***|x|***','**','*|x|*');g('|1. a\n2. b|','_','1. _|a_\n2. _b|_');g('a | b','**','a **||** b');g('H|2|O','*','*|H2O|*');}
// the order of the cards on a phone: only known cards, each once, and the newest wins on its own
{const o=C.cleanCards({order:{u:5,l:['alarm','timer','x','alarm','todo'],lock:1}},tue);a.deepEqual(o.order,{u:5,lock:1,l:['alarm','todo']});const n=C.noCards();n.deck={u:9,l:{todo:[0,0,5,5]}};n.order={u:2,l:['notes']};const g=C.mergeCards(o,n,tue);a.deepEqual([g.order.u,g.deck.u],[5,9])}
// note tiles: new ones first, then the dragged order; blank ones and strangers are skipped; the newest order wins
{const n=(id,c,text)=>({id,c,u:c,text:text||id}),d=C.cleanCards({pad:[n('a',1),n('b',2),n('c',3),n('d',4),n('e',5,'  ')],tiles:{u:7,l:['b','zz','a','b','__proto__']}},tue);a.deepEqual(d.tiles.l,['b','zz','a']);a.equal(C.tiles(d).map(x=>x.id).join(''),'dcba');a.equal(C.tiles(C.mergeCards(d,C.cleanCards({tiles:{u:8,l:['a','c']}},tue),tue)).map(x=>x.id).join(''),'dbac')}
console.log('core ok',process.env.TZ);
