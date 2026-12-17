// v53: Probelauf – Bot-Verhalten je Spielmodus (botAnswer), Bot-Treiber mit der lokalen Engine, Seite + Knöpfe
const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto').webcrypto;
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const timers=[];const fakeTimeout=(fn,ms)=>{timers.push(fn);return timers.length};
const base={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,localStorage:new Store(),sessionStorage:new Store(),setInterval:()=>0,clearInterval:()=>{},setTimeout:fakeTimeout,clearTimeout:()=>{},document:{addEventListener(){},querySelectorAll(){return[]},querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){},classList:{add(){}}}},location:{search:'',href:'http://x/'},URLSearchParams};
base.window=base;base.addEventListener=()=>{};base.removeEventListener=()=>{};base.BroadcastChannel=class{postMessage(){}close(){}addEventListener(){}};base.matchMedia=()=>({matches:false,addEventListener(){}});
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));
load('js/core/quiz-utils.js');load('js/core/session-engine.js');load('js/core/show-formats.js');load('js/core/bots.js');
const T=ctx.SylasphereTypes,Q=ctx.SchmobinQuiz,Bots=ctx.SylasphereBots,Local=ctx.SchmobinSession,S=ctx.SylasphereShow,Kit=ctx.SylasphereTypeKit;
// ---------- 1. Jeder Spielmodus hat ein Bot-Verhalten
const files=T.files;ok(files.length>=25,'alle Spielmodi geladen');
const without=files.filter(f=>typeof T.get(f).botAnswer!=='function');ok(!without.length,'botAnswer in jedem Spielmodus'+(without.length?': fehlt '+without.join(','):''));
// ---------- 2. Antworten passen zum Spielmodus und werden gewertet (Showtime-Quiz, alle 24 Modi)
const quiz=JSON.parse(read('data/'+JSON.parse(read('data/quiz-list.json')).find(e=>/Showtime/.test(e.title||'')).file));
const qs=Q.normalizeQuiz(quiz).quiz.rounds.flatMap(r=>r.questions);
const bot=(skill,seed,extra={})=>Object.assign({rng:Bots.rngFrom(seed),skill,me:'b1',players:[{id:'b1',name:'B',score:0}],game:null,stage:0,state:{}},extra);
let scored=0,bad=[];
qs.forEach(q=>{
  const def=T.get(q.type);if(Q.gameOf(q))return;
  let a=def.botAnswer(q,bot(0.95,'x'+q.id,{stage:9}));
  if(a==null){bad.push(q.type+': keine Antwort');return;}
  try{const r=def.score?def.score(q,a,{base:100,result:def.resolve?def.resolve(q,{b1:{answer:a}}):null,playerId:'b1'}):{points:0};if(Number.isFinite(Number(r.points)))scored++;else bad.push(q.type+': Punkte '+r.points);}
  catch(e){bad.push(q.type+': '+e.message);}
});
ok(!bad.length,'Bot-Antworten lassen sich werten'+(bad.length?': '+bad.join(' | '):''));ok(scored>=18,`Bot-Antworten für ${scored} Fragen`);
// Trefferquote wirkt: Multiple Choice mit 95 % vs. 5 %
const mc=qs.find(q=>q.type==='multiple-choice');const hits=sk=>Array.from({length:400},(_,i)=>T.get('multiple-choice').botAnswer(mc,bot(sk,'mc'+i))===mc.correctAnswer).filter(Boolean).length;
const hi=hits(0.95),lo=hits(0.05);ok(hi>330&&lo<60,`Trefferquote wirkt (95 % → ${hi}/400, 5 % → ${lo}/400)`);
const est=qs.find(q=>q.type==='estimate');const spread=sk=>Array.from({length:200},(_,i)=>Math.abs(T.get('estimate').botAnswer(est,bot(sk,'e'+i))-est.correctAnswer)).reduce((s,x)=>s+x,0);
ok(spread(0.95)<spread(0.2),'Schätzen: gute Bots liegen näher an der Lösung');
const pin=qs.find(q=>q.type==='pinpoint');const P=ctx.SylaspherePinpoint;
const pinHits=sk=>Array.from({length:200},(_,i)=>P.hits(pin,T.get('pinpoint').botAnswer(pin,bot(sk,'p'+i)))).filter(Boolean).length;ok(pinHits(0.95)>150&&pinHits(0.05)<50,'Punktlandung: Kreise nahe dran oder daneben');
// Reihum: nur wer dran ist
const rk=qs.find(q=>q.type==='ranking');const G=Q.gameOf(rk);const g=G.start(rk,['b1','b2'],Date.now(),()=>0.1);
const mine=T.get('ranking').botAnswer(rk,bot(0.9,'r',{game:g,me:g.active})),other=T.get('ranking').botAnswer(rk,bot(0.9,'r',{game:g,me:g.order.find(x=>x!==g.active)}));
ok(mine&&mine.turn===g.turn&&g.pool.includes(mine.item)&&other===null,'Einordnen: nur der aktive Bot legt eine Karte');
const after=G.input(g,rk,g.active,mine,Date.now());ok(after!==g,'Zug wird vom Spiel angenommen');
const td=qs.find(q=>q.type==='time-duel');const tg=Q.gameOf(td).start(td,['b1','b2'],Date.now(),()=>0.2);
const tdA=T.get('time-duel').botAnswer(td,bot(0.9,'t',{game:tg,me:tg.active}));ok(tdA&&(tdA.pass||tdA.text)&&tdA.pos===tg.pos,'Zeitduell: der Bot am Zug handelt (mündlich: passen)');
const ns=qs.find(q=>q.type==='near-miss');const ng=Q.gameOf(ns).start(ns,['b1','b2'],Date.now(),()=>0.3);
const nA=T.get('near-miss').botAnswer(ns,bot(0.9,'n',{game:ng,me:ng.active}));ok(nA&&ns.list.some(e=>e.name===nA.text),'Knapp daneben: nennt einen Namen aus der Liste');
const lq=qs.find(q=>q.type==='letter-quiz');const lg=Q.gameOf(lq).start(lq,['b1'],Date.now(),()=>0.3);const lA=T.get('letter-quiz').botAnswer(lq,bot(0.9,'l',{game:lg,me:lg.active}));
ok(lA&&lq.letters[lA.index]&&lA.turn===lg.turn,'ScrabbleLight: wählt einen offenen Buchstaben');
const cc=qs.find(q=>q.type==='clue-cascade');const waits=Array.from({length:50},(_,i)=>T.get('clue-cascade').botAnswer(cc,bot(0.3,'c'+i,{stage:0}))).filter(x=>x===null).length;
ok(waits>0&&T.get('clue-cascade').botAnswer(cc,bot(0.3,'c',{stage:cc.percents.length-1})),'Stufen-Modi: manche warten, in der letzten Stufe loggen alle ein');
ok(Kit.Bot.typo('Canberra',Bots.rngFrom('a'))!=='Canberra'&&Kit.Bot.typo('Canberra',Bots.rngFrom('a')).length>=7,'Tippfehler-Helfer');
// ---------- 3. Treiber mit der lokalen Engine
const eng=Local.create(quiz);eng.mutate(s=>{s.trial={at:1}});
const notes=[];const d=Bots.create(eng,{count:13,skill:0.6,speed:4,onNote:t=>notes.push(t)});d.start();
let st=eng.load();ok(st.players.length===13&&st.players.every(p=>p.bot),'13 Bots im Raum');
ok(st.players.some(p=>p.name.length>=25)&&new Set(st.players.map(p=>p.name)).size===13,'feste Namen, einer absichtlich lang');
d.setCount(16);ok(eng.load().players.length===16,'bis 16 Bots');d.setCount(99);ok(eng.load().players.length===16,'nie mehr als 16');d.setCount(5);ok(eng.load().players.length===5,'Bots entfernen');
eng.startGame();eng.startQuestion();st=eng.load();
ok(st.questionEndsAt-st.questionStartedAt<=Math.ceil(25000/4)+1600,'Geschwindigkeit 4×: Timer verkürzt');
timers.splice(0).forEach(fn=>fn());st=eng.load();const q0=eng.getCurrent(st).question;
ok(Object.keys(st.answers[q0.id]||{}).length===5,'alle Bots haben (verzögert) geantwortet');
eng.lockQuestion();eng.resolveQuestion();{const s2=eng.load();const recs=Object.values(s2.answers[q0.id]||{});ok(recs.length===5&&recs.every(a=>Number.isFinite(Number(a.awardedPoints)))&&s2.scoredQuestionIds.includes(q0.id),'Wertung wie bei echten Spielern');} // v59: deterministisch (vorher Zufall: alle Bots falsch = kein Punkt)
eng.move(1);eng.startQuestion();d.pause(true);timers.splice(0).forEach(fn=>fn());st=eng.load();const q1=eng.getCurrent(st).question;
ok(!Object.keys(st.answers[q1.id]||{}).length,'Bots pausiert: keine Antworten');
d.pause(false);const n=d.answerNow();ok(n===5&&Object.keys(eng.load().answers[q1.id]||{}).length===5,'„Bots antworten jetzt“');
// Spielmodus ohne Bot-Verhalten → Hinweis, keine Antwort (eigener Raum)
const run=()=>{for(let k=0;k<20&&timers.length;k++)timers.splice(0).forEach(fn=>fn());};
const realGet=T.get;ctx.SylasphereTypes=Object.assign({},T,{get:t=>{const d=realGet(t);if(t!=='multiple-choice')return d;const c=Object.assign({},d);delete c.botAnswer;return c;}}); // Spielmodus ohne Bot-Verhalten simulieren (Typen sind eingefroren)
const e3=Local.create(quiz);const notes3=[];const d3=Bots.create(e3,{count:3,onNote:t=>notes3.push(t)});d3.start();e3.startGame();e3.startQuestion();run();
const q3=e3.getCurrent(e3.load()).question;
ok(q3.type==='multiple-choice'&&notes3.some(t=>/kein Bot-Verhalten/.test(t))&&!Object.keys(e3.load().answers[q3.id]||{}).length,'fehlt botAnswer: Hinweis, Bots geben nichts ab');
ctx.SylasphereTypes=T;d3.stop();
// geplante Züge verfallen beim Weiterschalten (keine Antworten der alten Frage in der neuen)
const e4=Local.create(quiz);const d4=Bots.create(e4,{count:3});d4.start();e4.startGame();e4.startQuestion();
const first=e4.getCurrent(e4.load()).question;e4.lockQuestion();e4.resolveQuestion();e4.move(1);e4.startQuestion();
const pending=timers.splice(0);d4.pause(true);pending.forEach(fn=>fn());const second=e4.getCurrent(e4.load()).question;
ok(second.id!==first.id&&!Object.keys(e4.load().answers[second.id]||{}).length,'alte Bot-Züge landen nie in der nächsten Frage');d4.stop();
ok(eng.load().trial&&!/firebase|Firebase/.test(read('js/core/bots.js').replace(/Nichts davon geht nach Firebase\./,'')),'Probelauf-Raum markiert, Bots ohne Firebase');
// ---------- 4. Themen-Brett + Einsatz-Finale
const show=JSON.parse(read('data/quiz-show-abend.json'));const e2=Local.create(show);const d2=Bots.create(e2,{count:4,skill:0.6,speed:1});d2.start();
e2.startGame();const nq=Q.normalizeQuiz(show).quiz;const bi=nq.rounds.findIndex(r=>r.format==='board');
const ids=e2.load().players.map(p=>p.id);e2.goTo(bi,0);e2.setShow(S.startBoard(nq.rounds[bi],bi,ids,()=>0.4));
let s2=e2.load();timers.splice(0).forEach(fn=>fn());s2=e2.load();
const act=s2.players.find(p=>p.id===s2.show.active);ok(s2.show.phase==='pick'&&act?.pick?.key===S.pickKey(s2.show)&&act.pick.qid,'Themen-Brett: der Bot am Zug wählt ein Feld');
ok(Bots.mayAnswer({show:{kind:'board',phase:'play',current:{by:'a'}}},'b')===false&&Bots.mayAnswer({show:{kind:'board',phase:'play',current:{by:'a'}}},'a')===true,'Brett: nur wer gewählt hat, antwortet');
const fi=nq.rounds.length-1;const fq=nq.rounds[fi].questions[nq.rounds[fi].questions.length-1];
e2.goTo(fi,nq.rounds[fi].questions.length-1);e2.mutate(s=>{s.players.forEach((p,i)=>p.score=100*(i+1))});e2.setShow(S.startFinal(fq.id));timers.splice(0).forEach(fn=>fn());s2=e2.load();
const wid=S.wagerId(fq.id);ok(Object.keys(s2.answers[wid]||{}).length===4&&s2.players.every(p=>s2.answers[wid][p.id].answer.stake<=S.finalMaxStake(p.score)),'Einsatz-Finale: alle Bots setzen (höchstens ihre Punkte)');
// ---------- 5. Seite, Knöpfe, Kennzeichen, keine Firebase-Skripte
const html=read('probelauf.html');
['trial-mod','trial-beamer','trial-phone','trial-beamer-open','trial-count','trial-skill','trial-now','trial-pause','trial-skip','trial-restart'].forEach(id=>ok(html.includes(`id="${id}"`),`probelauf.html: #${id}`));
ok(/data-speed="1"[\s\S]*data-speed="2"[\s\S]*data-speed="4"/.test(html),'Geschwindigkeit 1×/2×/4×');
ok((html.match(/<details/g)||[]).length===3,'Bereiche einklappbar');
ok(!/firebase|cloud-|account|progress-store|reports-store/.test(html),'Probelauf-Seite lädt nichts von Firebase');
const tv=read('js/views/trial-view.js');ok(/mode=local&trial=1/.test(tv)&&/Session\.create/.test(tv)&&/s\.trial = /.test(tv),'lokaler Raum mit Kennzeichen');
ok(/scale\(\$\{k\}\)/.test(tv)&&/STAGE_W = 1920, STAGE_H = 1080/.test(tv),'Beamer-Vorschau gleichmäßig verkleinert');
['moderator','spectator','player'].forEach(v=>ok(/classList\.toggle\('is-trial', Boolean\(next\?\.trial\)\)/.test(read(`js/views/${v}-view.js`)),`${v}: Kennzeichen „Probelauf“`));
ok(/data-lib="trial"[^>]*>🧪 Probelauf/.test(read('js/core/library.js'))&&/openTrial/.test(read('js/core/library.js')),'Bibliothek: „🧪 Probelauf“ an jeder Karte');
ok(/id="ed-trial"[^>]*>🧪 Probelauf/.test(read('editor.html'))&&/openTrial\(/.test(read('js/editor/editor.js')),'Editor: „🧪 Probelauf“ mit dem aktuellen Quiz');
ok(/APP_VERSION = 'v(5[3-9]|[6-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v53')&&/zuletzt \*\*v(5[3-9]|[6-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v53 + Doku');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
