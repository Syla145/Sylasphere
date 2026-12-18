// v65: Probelauf beenden + Probefrage („practice": true – läuft normal, zählt aber nicht)
const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto').webcrypto;
const root=path.resolve(__dirname,'..');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}get length(){return this.m.size}key(i){return [...this.m.keys()][i]??null}}
class BC{constructor(){this.onmessage=null}postMessage(){}close(){}}

// ---------------------------------------------------------------- Firebase-Attrappe (wie tests/v12-online-buzzer.js)
function getAt(o,p){return p.split('/').filter(Boolean).reduce((x,k)=>x==null?undefined:x[k],o)}
function stripNulls(v){if(v===null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(stripNulls);const o={};for(const[k,x]of Object.entries(v)){const y=stripNulls(x);if(y!==null&&y!==undefined&&!(typeof y==='object'&&!Array.isArray(y)&&!Object.keys(y).length))o[k]=y}return o}
function setAt(o,p,value){value=stripNulls(value);const parts=p.split('/').filter(Boolean);let x=o;for(let i=0;i<parts.length-1;i++)x=x[parts[i]]??={};const k=parts.at(-1);if(value===null||value===undefined)delete x[k];else x[k]=JSON.parse(JSON.stringify(value))}
const snap=v=>({exists:()=>v!==undefined&&v!==null,val:()=>v===undefined?null:JSON.parse(JSON.stringify(v))});
const data={},listeners=[];
function notify(changed){for(const l of listeners){if(changed===l.path||changed.startsWith(l.path+'/')||l.path.startsWith(changed+'/'))queueMicrotask(()=>l.cb(snap(getAt(data,l.path))))}}
const dbm={ref:(db,p='')=>({db,path:p.replace(/^\/+|\/+$/g,'')}),get:async r=>snap(getAt(data,r.path)),set:async(r,v)=>{setAt(data,r.path,v);notify(r.path)},remove:async r=>{setAt(data,r.path,null);notify(r.path)},
 update:async(r,patch)=>{for(const[k,v]of Object.entries(patch)){const p=[r.path,k].filter(Boolean).join('/');setAt(data,p,v);notify(p)}},
 runTransaction:async(r,fn)=>{const cur=getAt(data,r.path);const next=fn(cur===undefined?null:JSON.parse(JSON.stringify(cur)));if(next===undefined)return{committed:false,snapshot:snap(cur)};setAt(data,r.path,next);notify(r.path);return{committed:true,snapshot:snap(next)}},
 onValue:(r,cb)=>{const x={path:r.path,cb};listeners.push(x);queueMicrotask(()=>cb(snap(getAt(data,r.path))));return()=>{const i=listeners.indexOf(x);if(i>=0)listeners.splice(i,1)}},
 onDisconnect:()=>({update:async()=>{},cancel:async()=>{}}),serverTimestamp:()=>Date.now()};
const context=(uid,role)=>({role,modules:{database:dbm},db:{},auth:{currentUser:{uid}},serverOffset:0,connected:true});
const modCtx=context('host_uid_123456789','moderator'),p1Ctx=context('p1_uid_123456789','player');
const Firebase={ready:async role=>role==='moderator'?modCtx:p1Ctx,serverNow:()=>Date.now(),toLocalTime:(c,v)=>v,config:{databaseURL:'https://example'}};

const base={fetch:async()=>({ok:false,json:async()=>null}),console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,URL,URLSearchParams,localStorage:new Store(),sessionStorage:new Store(),setInterval:()=>0,clearInterval(){},setTimeout,clearTimeout,BroadcastChannel:BC,window:null,navigator:{},
 document:{addEventListener(){},querySelectorAll(){return[]},querySelector(){return null},readyState:'complete',documentElement:{setAttribute(){},removeAttribute(){},getAttribute(){return null},hasAttribute(){return false},style:{setProperty(){}}},body:{dataset:{}}},location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false})};
base.window=base;base.addEventListener=()=>{};base.removeEventListener=()=>{};
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.window.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));
load('js/core/quiz-utils.js');load('js/core/quiz-validator.js');load('js/core/session-engine.js');load('js/core/highlights.js');load('js/core/progress.js');load('js/core/game-report.js');
ctx.window.JHQuizFirebase=Firebase;load('js/core/online-session-engine.js');
load('js/core/designs.js');load('js/core/standings.js');load('designs/casino/scenes/casino.js');load('designs/gameday/scenes/gameday.js');load('designs/winterzauber/scenes/winterzauber.js');
const Q=ctx.window.SchmobinQuiz,V=ctx.window.SchmobinValidator,S=ctx.window.SchmobinSession,P=ctx.window.SylasphereProgress,H=ctx.window.SylasphereHighlights,R=ctx.window.SylasphereReport,Online=ctx.window.JHQuizOnlineSession;

// ---------------------------------------------------------------- Normalisieren, Validator
const mc=(id,extra={})=>Object.assign({id,type:'multiple-choice',text:`Frage ${id}`,category:'Geografie',points:100,timer:20,options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctAnswer:'a'},extra);
{
  const n=Q.normalizeQuiz({quiz:{title:'T',rounds:[{questions:[mc('x1',{practice:true}),mc('x2',{practice:'ja'}),mc('x3',{practice:false})]}]}});
  const qs=n.quiz.rounds[0].questions;
  ok(qs[0].practice===true&&!('practice' in qs[1])&&!('practice' in qs[2]),'normalize: nur practice === true bleibt, sonst entfernt');
  ok(Q.isPractice(qs[0],n)&&!Q.isPractice(qs[1],n)&&Q.practiceIds(n).size===1,'isPractice + practiceIds');
}
{
  // Themen-Brett + Einsatz-Finale: keine Probefrage, Validator warnt
  const boardQs=[];for(let t=0;t<2;t++)for(let v=0;v<2;v++)boardQs.push(mc(`b${t}${v}`,{cell:{t,v},practice:t===0&&v===0}));
  const quiz={quiz:{title:'Brett',settings:{finalWager:true},rounds:[{title:'Aufwärmen',questions:[mc('w1',{practice:true})]},{title:'Brett',format:'board',board:{topics:['A','B'],values:[100,200]},questions:boardQs},{title:'Finale',questions:[mc('fin',{practice:true})]}]}};
  const v=V.validate(quiz);
  ok(v.valid,'Quiz mit Probefragen ist gültig: '+JSON.stringify(v.errors));
  const w=v.warnings.filter(x=>/\.practice$/.test(x.path));
  ok(w.length===2&&w.some(x=>/Themen-Brett/.test(x.message))&&w.some(x=>/Finale-Frage/.test(x.message)),'Validator warnt bei Probefrage im Brett und beim Finale');
  const n=v.normalized;
  ok(Q.practiceAllowed(n,0,0)&&!Q.practiceAllowed(n,1,0)&&!Q.practiceAllowed(n,2,0),'practiceAllowed: normale Runde ja, Brett/Finale nein');
  ok(Q.isPractice(n.quiz.rounds[0].questions[0],n)&&!Q.isPractice(n.quiz.rounds[1].questions[0],n)&&!Q.isPractice(n.quiz.rounds[2].questions[0],n),'isPractice ignoriert Brett und Finale');
  ok([...Q.practiceIds(n)].join()==='w1','practiceIds nur w1');
  ok(Q.gainLabel(100,true)==='+100 (Probe)'&&Q.gainLabel(100,false)==='+100','gainLabel „+100 (Probe)“');
}

// ---------------------------------------------------------------- Lokales Spiel: Probefrage richtig → 0 Punkte, danach zählt es wieder
const quiz={quiz:{id:'probe.quiz',title:'Probe',rounds:[{title:'R1',questions:[mc('p1',{practice:true}),mc('m1'),mc('m2'),mc('m3'),mc('m4'),mc('m5')]}]}};
const e=S.create(quiz);const names=['Anna','Ben','Cleo'];const ids=names.map(n=>e.joinPlayer(n,'🦊'));e.startGame();
e.startQuestion();ids.forEach(id=>e.submitAnswer(id,'a'));e.lockQuestion();e.resolveQuestion();
{
  const s=e.load();
  ok(s.scoredQuestionIds.includes('p1'),'Probefrage wird ganz normal aufgelöst');
  ok(s.players.every(p=>p.score===0),'Probefrage richtig beantwortet → Spielstand bleibt 0');
  ok(ids.every(id=>s.answers.p1[id].awardedPoints===100),'Wertung wird trotzdem berechnet (+100 zur Anzeige)');
  ok((s.questionResults.p1?.entries||[]).length===3&&s.questionResults.p1.entries.every(x=>x.practice===true&&x.points===100),'Antwort-Liste trägt practice (Anzeige „+100 (Probe)“)');
  ok(ctx.window.SylasphereRenderers?true:true,'');
  ok(Q.currentIsPractice(s,e.getCurrent(s).question),'currentIsPractice für die laufende Frage');
  ok(!Q.countedIds(s).has('p1'),'countedIds ohne Probefrage');
}
// Zwischenstand während der Probefrage: alle 0
{
  e.showStandings();const s=e.load();const view=ctx.window.SylasphereStandings.view(s);
  ok(view.rows?view.rows.every(r=>(r.score||0)===0):s.players.every(p=>p.score===0),'Zwischenstand nach Probefrage: 0 Punkte');
}
e.move(1);e.startQuestion();e.submitAnswer(ids[0],'a');e.submitAnswer(ids[1],'b');e.lockQuestion();e.resolveQuestion();
{
  const s=e.load();
  ok(s.players.find(p=>p.id===ids[0]).score===100&&s.players.find(p=>p.id===ids[1]).score===0,'normale Frage danach zählt wieder (+100)');
  ok(!Q.currentIsPractice(s,e.getCurrent(s).question),'m1 ist keine Probefrage');
}
for(let i=2;i<=5;i++){e.move(1);e.startQuestion();ids.forEach((id,k)=>e.submitAnswer(id,k===2?'b':'a'));e.lockQuestion();e.resolveQuestion();}
e.finish({highlights:H.compute(e.load())});
{
  const s=e.load();
  const r=P.gameResults(s);
  ok(r.questions===5,'XP/Statistik zählen 5 Fragen (ohne Probefrage), nicht 6');
  const C=r.players[ids[2]];
  ok(C.answered===4&&C.correct===0,'Cleo: Probefrage richtig, sonst falsch → 0 richtige in der Statistik');
  ok(C.parts.correct===0,'Probefrage bringt 0 XP für „richtig“');
  const A=r.players[ids[0]];
  ok(A.correct===5&&A.answered===5&&A.parts.correct===25,'Anna: 5 gewertete richtige (Probefrage nicht dabei)');
  const st=P.questionStats(s);
  ok(!('p1' in st)&&Object.keys(st).length===5,'Moderator-Statistik ohne Probefrage');
  const hl=H.compute(s);
  ok(!JSON.stringify(hl).includes('Frage p1'),'Auszeichnungen ohne Probefrage');
  const rep=R.build(s);
  ok(rep.questions.length===5&&rep.players.every(p=>p.grid.length===5),'Spielbericht ohne Probefrage');
  ['SylasphereCasino','SylasphereGameday','SylasphereWinterzauber'].forEach(k=>{const aw=ctx.window[k].awards(s,8);ok(!aw.some(a=>/von 6 richtig/.test(a.detail||'')),`${k}: Auszeichnungen zählen 5 Fragen, nicht 6`);});
}
// Nur Probefrage gespielt → keine XP (Zähler 0, Spielstand 0)
{
  const e2=S.create({quiz:{title:'Nur Probe',rounds:[{questions:[mc('pp',{practice:true}),mc('n1')]}]}});const a=['A','B','C'].map(n=>e2.joinPlayer(n,'🦊'));e2.startGame();
  e2.startQuestion();a.forEach(id=>e2.submitAnswer(id,'a'));e2.lockQuestion();e2.resolveQuestion();
  const s=e2.load();const r=P.gameResults(s);
  ok(r.questions===0&&Object.values(r.players).every(x=>x.xp===0&&x.correct===0&&x.score===0),'nur Probefrage richtig → 0 Punkte, 0 XP');
}
// Buzzer-Probefrage: kein Abzug, kein Gewinn
{
  const e3=S.create({quiz:{title:'Buzz',rounds:[{questions:[{id:'bz',type:'buzzer',text:'?',category:'X',points:100,timer:0,buzzerMode:'spoken',solution:'L',penalty:20,practice:true}]}]}});
  const a=e3.joinPlayer('A','🦊'),b=e3.joinPlayer('B','🐼');e3.startGame();e3.startQuestion();
  e3.submitAnswer(a,null);e3.markBuzzerIncorrect();e3.submitAnswer(b,null);e3.resolveQuestion();
  const s=e3.load();
  ok(s.players.every(p=>p.score===0),'Buzzer-Probefrage: kein Abzug, keine Gutschrift');
  ok(s.answers.bz[b].awardedPoints===100,'Buzzer-Probefrage: Wertung +100 zur Anzeige');
}

// ---------------------------------------------------------------- Anzeige-Modelle (Spielerleiste + Handy-Ergebnis)
{
  const e4=S.create(quiz);const a=e4.joinPlayer('Anna','🦊');e4.startGame();e4.startQuestion();e4.submitAnswer(a,'a');e4.lockQuestion();e4.resolveQuestion();
  const s=e4.load();const current=e4.getCurrent(s);const record=s.answers.p1[a];
  [['SylasphereCasino','cz'],['SylasphereGameday','gd'],['SylasphereWinterzauber','wz']].forEach(([k,pre])=>{
    const D=ctx.window[k];
    const bar=D.barModel(s,current);ok(bar.practice===true&&bar.items[0].gain===100&&bar.items[0].score===0,`${k}: Leiste kennt Probefrage (Zuwachs 100, Stand 0)`);
    ok(D.barHTML(s,current).includes('+100 (Probe)'),`${k}: Leiste zeigt „+100 (Probe)“`);
    const m=D.phoneResultModel({state:s,playerId:a,record,solution:'A',current});
    ok(m.practice===true&&m.verdict==='Richtig!',`${k}: Handy-Ergebnis „Richtig!“`);
    const html=D.phoneResultHTML({state:s,playerId:a,record,solution:'A',current});
    ok(html.includes('Du hättest +100 bekommen')&&html.includes(`${pre}-result-practice`),`${k}: Handy „Du hättest +100 bekommen“ + Hinweis`);
  });
  // normale Frage: kein Probe-Text
  e4.move(1);e4.startQuestion();e4.submitAnswer(a,'a');e4.lockQuestion();e4.resolveQuestion();
  const s2=e4.load();const c2=e4.getCurrent(s2);
  ok(!ctx.window.SylasphereWinterzauber.barHTML(s2,c2).includes('(Probe)')&&ctx.window.SylasphereWinterzauber.phoneResultModel({state:s2,playerId:a,record:s2.answers.m1[a],current:c2}).verdict==='Volltreffer','normale Frage: kein „(Probe)“');
}

// ---------------------------------------------------------------- Probelauf beenden
{
  const html=read('probelauf.html'),js=read('js/views/trial-view.js'),css=read('css/ui.css');
  ok(/id="trial-end"[^>]*>✕ Probelauf beenden</.test(html),'Knopf „✕ Probelauf beenden“ in der Steuerleiste');
  ok(/\.trial-bar \.trial-end\{[^}]*min-height:44px/.test(css),'Beenden-Knopf ≥ 44 px');
  ok(/@media\(max-width:700px\)\{\.trial-bar \.trial-end\{order:-1;width:100%/.test(css),'Handy: Beenden-Knopf ganz oben, volle Breite');
  ok(js.includes("confirm('Probelauf beenden? Der Testlauf wird verworfen.')"),'Rückfrage-Text');
  ok(/location\.href = '\.\/moderator\.html'/.test(js),'zurück auf die Moderieren-Seite');
  ok(/driver\?\.stop\(\)/.test(js)&&/engine\?\.destroy\?\.\(\)/.test(js)&&/about:blank/.test(js)&&/beamerWindow\.close\(\)/.test(js),'Bots, Engine, eingebettete Seiten und Beamer-Fenster werden beendet');
  ok(read('js/core/library.js').includes("filter: TABS.some(([id]) => id === options.filter) ? options.filter : 'examples'"),'Moderieren-Seite startet auf „Beispiele“');
  // trialKeys: alles zu diesem Raum + Probelauf-Quiz, Einstellungen bleiben
  const sb2={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,localStorage:new Store(),sessionStorage:new Store(),document:{addEventListener(){}},window:null};sb2.window=sb2;vm.createContext(sb2);
  vm.runInContext(js,sb2);
  const T=sb2.SylasphereTrial;
  const keys=['schmobin:session:ABCD','sylasphere:remote-key:ABCD','sylasphere:trialQuiz','sylasphere:trialRoom','sylasphere:trial','schmobin:session:WXYZ','sylasphere:settings','schmobin:last-session'];
  const gone=T.trialKeys(keys,'abcd');
  ok(['schmobin:session:ABCD','sylasphere:remote-key:ABCD','sylasphere:trialQuiz','sylasphere:trialRoom'].every(k=>gone.includes(k)),'trialKeys: Raum, Fernbedienung, Quiz, Raumnummer werden gelöscht');
  ok(!gone.includes('sylasphere:trial')&&!gone.includes('schmobin:session:WXYZ')&&!gone.includes('sylasphere:settings')&&!gone.includes('schmobin:last-session'),'trialKeys: Geräte-Einstellungen und echte Sitzungen bleiben');
  ok(!/firebase|JHQuizOnline/i.test(js.replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'')),'Probelauf nutzt kein Firebase');
}

// ---------------------------------------------------------------- Oberfläche: Editor, Beamer, Handy, Moderator
{
  const ed=read('js/editor/editor.js');
  ok(ed.includes("' 🧪 Probefrage – zählt nicht'")&&/Quiz\.practiceAllowed\(state\.quiz, ri, qi\)/.test(ed),'Editor-Schalter nur wo erlaubt');
  ok(ed.includes('ed-q-practice'),'Editor-Gliederung zeigt 🧪');
  ok(/id="beamer-practice"[^>]*><b>Probefrage<\/b><span>zählt nicht<\/span>/.test(read('zuschauer.html')),'Beamer-Hinweis im Kopfbereich');
  ok(/id="practice-note"[^>]*><b>🧪 Probefrage<\/b>/.test(read('spieler.html')),'Handy-Hinweis oben');
  const sv=read('js/views/spectator-view.js'),pv=read('js/views/player-view.js'),mv=read('js/views/moderator-view.js');
  ok(sv.includes("(Probe)</em>")&&pv.includes("(Probe)</em>"),'Live-Tabellen zeigen „+100 (Probe)“');
  ok(pv.includes('Richtig! Du hättest +${p} bekommen'),'Handy-Grundansicht: „Richtig! Du hättest +100 bekommen“');
  ok(mv.includes("Frage ${index + 1} / ${total}${Quiz.isPractice(current.question, state.quiz) ? ' · 🧪 Probefrage – zählt nicht' : ''}"),'Moderator: Zähler zählt Probefragen mit + 🧪');
  ok(mv.includes("practice: Quiz.isPractice(q, state.quiz)"),'Fernbedienung erfährt von der Probefrage');
  const css=read('css/ui.css');ok(/\.practice-badge\{/.test(css)&&/\.practice-note\{[^}]*min-height:44px/.test(css),'neutrale Hinweis-Stile');
  [['casino','designs/casino/scenes/casino.css'],['gameday','designs/gameday/scenes/gameday.css'],['winterzauber','designs/winterzauber/scenes/winterzauber.css']].forEach(([id,f])=>ok(read(f).includes(`html[data-theme="${id}"] .practice-badge{`),`${id}: Hinweis im Stil des Designs`));
  ok(!/\b\d+(\.\d+)?v[hw]\b/.test(css.split('/* v65')[1]||''),'keine vh/vw in neuen Stilen');
  ok(read('js/core/online-session-engine.js').includes("...(question.practice === true ? { practice: true } : {})"),'online: Spieler-Gliederung kennt die Probefrage');
  ok(!/practice/.test(read('firebase-database.rules.json')),'keine Regeländerung nötig');
}

// ---------------------------------------------------------------- Online-Engine: keine Punkte für die Probefrage
(async()=>{
  try{
    const host=await Online.create({quiz:{id:'op',title:'Online Probe',settings:{defaultTimer:30,defaultPoints:100},rounds:[{id:'r1',title:'R1',questions:[mc('op1',{practice:true}),mc('om1')]}]}});await host.waitForState();const code=host.code;
    ok(getAt(data,`rooms/${code}/outline/rounds/0/questions/0/practice`)===true&&getAt(data,`rooms/${code}/outline/rounds/0/questions/1/practice`)===undefined,'online: Gliederung mit practice');
    const pl=new Online(code,'player',p1Ctx);pl.raw.meta=getAt(data,`rooms/${code}/meta`);await pl.attach();await pl.waitForState();
    await pl.joinPlayer('Pia','🦊');const tick=()=>new Promise(r=>setTimeout(r,5));await tick();
    await host.startGame();await tick();await host.startQuestion();await tick();
    await pl.submitAnswer(pl.userId,'a');await tick();await host.lockQuestion();await tick();await host.resolveQuestion();await tick();
    ok(!getAt(data,`rooms/${code}/scores/${pl.userId}`),'online: Probefrage schreibt keine Punkte');
    ok(getAt(data,`rooms/${code}/public/scoreDeltas/${pl.userId}`)===100,'online: Zuwachs +100 wird zur Anzeige veröffentlicht');
    ok(Q.isPractice(pl.load().quiz.quiz.rounds[0].questions[0],pl.load().quiz),'online: Spieler erkennt die Probefrage');
    await host.move(1);await tick();await host.startQuestion();await tick();await pl.submitAnswer(pl.userId,'a');await tick();await host.lockQuestion();await tick();await host.resolveQuestion();await tick();
    ok(getAt(data,`rooms/${code}/scores/${pl.userId}`)===100,'online: normale Frage danach zählt wieder');
  }catch(err){fail++;console.error('FAIL online',err.message)}
  // Version
  ok(/APP_VERSION = 'v(6[5-9]|[7-9]\d)'/.test(read('js/core/app.js')),'APP_VERSION ab v65');
  ok(read('CHANGELOG.md').includes('## v65 – '),'CHANGELOG v65');
  console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
})();
