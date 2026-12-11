// v45: Zwischenstand nach jeder Runde, große Auflösung, Fehler (Lobby-Plätze, Neu-Karte, Siegerehrung)
// Deckt .write (kaskadierend von oben) und .validate (für geänderte, nicht-leere Knoten) ab.
const fs=require('fs'),path=require('path'),vm=require('vm'),crypto=require('crypto').webcrypto;const root=path.resolve(__dirname,'..');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
const RULES=JSON.parse(fs.readFileSync(path.join(root,'firebase-database.rules.json'),'utf8')).rules;
const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const split=p=>String(p).split('/').filter(Boolean);
function get(tree,parts){return parts.reduce((o,k)=>o==null||typeof o!=='object'?undefined:o[k],tree)}
function strip(v){if(v===null||v===undefined)return undefined;if(typeof v!=='object')return v;const o={};for(const[k,x]of Object.entries(v)){const y=strip(x);if(y!==undefined)o[k]=y}return Object.keys(o).length?o:undefined}
function setIn(tree,parts,value){tree=clone(tree)||{};if(!parts.length)return strip(value)||{};let o=tree;for(let i=0;i<parts.length-1;i++){if(typeof o[parts[i]]!=='object'||o[parts[i]]===null)o[parts[i]]={};o=o[parts[i]]}const v=strip(value);if(v===undefined)delete o[parts.at(-1)];else o[parts.at(-1)]=v;return strip(tree)||{}}
class Snap{constructor(tree,parts){this.t=tree;this.p=parts}_v(){return get(this.t,this.p)}
 child(p){if(p===null||p===undefined)throw new Error('child(null)');return new Snap(this.t,[...this.p,...split(String(p))])}
 parent(){return new Snap(this.t,this.p.slice(0,-1))}
 val(){const v=this._v();return v===undefined?null:clone(v)} exists(){return this._v()!==undefined}
 isString(){return typeof this._v()==='string'} isNumber(){return typeof this._v()==='number'} isBoolean(){return typeof this._v()==='boolean'}
 hasChild(p){return this.child(p).exists()} hasChildren(a){const v=this._v();if(!a)return !!v&&typeof v==='object';return a.every(k=>this.hasChild(k))}}
function evalRule(expr,vars){const names=Object.keys(vars);try{return Boolean(new Function(...names,`return (${expr});`)(...names.map(n=>vars[n])))}catch(e){return false}}
// Liefert für einen Pfad die Regelknoten entlang des Weges plus $-Variablen
function walk(parts){const nodes=[{node:RULES,depth:0,vars:{}}];let cur=RULES,vars={};for(let i=0;i<parts.length;i++){if(!cur)break;const k=parts[i];let next=cur[k];if(next===undefined){const w=Object.keys(cur).find(x=>x.startsWith('$'));if(w){next=cur[w];vars=Object.assign({},vars,{[w]:k})}}cur=next;nodes.push({node:cur,depth:i+1,vars:clone(vars)})}return nodes}
function canWrite(db,uid,writes){ // writes: {path:value} (multi-path update)
 let after=clone(db);for(const[p,v]of Object.entries(writes))after=setIn(after,split(p),v);
 const auth=uid?{uid}:null;const now=Date.now();
 for(const p of Object.keys(writes)){const parts=split(p);const nodes=walk(parts);let allowed=false;
  for(const {node,depth,vars} of nodes){if(!node)break;if(node['.write']!==undefined){const r=node['.write'];const res=typeof r==='boolean'?r:evalRule(r,Object.assign({auth,now,root:new Snap(db,[]),data:new Snap(db,parts.slice(0,depth)),newData:new Snap(after,parts.slice(0,depth))},vars));if(res){allowed=true;break}}}
  if(!allowed)return false;
  // .validate an Pfad + Vorfahren + Nachfahren mit nicht-leeren neuen Daten
  const checkValidate=(parts2)=>{const nodes2=walk(parts2);const last=nodes2[nodes2.length-1];if(!last||!last.node||last.depth!==parts2.length)return true;const r=last.node['.validate'];if(r===undefined)return true;const nd=new Snap(after,parts2);if(!nd.exists())return true;return typeof r==='boolean'?r:evalRule(r,Object.assign({auth,now,root:new Snap(db,[]),data:new Snap(db,parts2),newData:nd},last.vars))};
  for(let d=1;d<=parts.length;d++)if(!checkValidate(parts.slice(0,d)))return false;
  const visit=(val,pp)=>{if(val&&typeof val==='object')for(const[k,x]of Object.entries(val)){const np=[...pp,k];if(!checkValidate(np))throw 0;visit(x,np)}};
  try{visit(strip(writes[p]),parts)}catch(_){return false}
 }
 return true}


function getAt(rootObj,pathStr){return pathStr.split('/').filter(Boolean).reduce((o,k)=>o==null?undefined:o[k],rootObj)}
function stripNulls(v){if(v===null||typeof v!=='object')return v;if(Array.isArray(v))return v.map(stripNulls);const o={};for(const[k,x]of Object.entries(v)){const y=stripNulls(x);if(y!==null&&y!==undefined&&!(typeof y==='object'&&!Array.isArray(y)&&!Object.keys(y).length))o[k]=y}return o}
const violations=[];
function setAt(rootObj,pathStr,value){value=stripNulls(value);const parts=pathStr.split('/').filter(Boolean); let o=rootObj; for(let i=0;i<parts.length-1;i++)o=o[parts[i]]??={}; const k=parts.at(-1); if(value===null||value===undefined) delete o[k]; else o[k]=JSON.parse(JSON.stringify(value));}
function snap(v){return{exists:()=>v!==undefined&&v!==null,val:()=>v===undefined?null:JSON.parse(JSON.stringify(v))}}
const data={}; const listeners=[];
function notify(changed){for(const l of listeners){if(changed===l.path||changed.startsWith(l.path+'/')||l.path.startsWith(changed+'/')) queueMicrotask(()=>l.cb(snap(getAt(data,l.path))))}}
const dbm={
 ref:(db,p='')=>({db,path:p.replace(/^\/+|\/+$/g,'')}),
 get:async r=>snap(getAt(data,r.path)),
 set:async(r,v)=>{setAt(data,r.path,v);notify(r.path)},
 remove:async r=>{setAt(data,r.path,null);notify(r.path)},
 update:async(r,patch)=>{const keys=Object.keys(patch).map(k=>[r.path,k].filter(Boolean).join('/'));for(const a of keys)for(const b of keys)if(a!==b&&b.startsWith(a+'/'))throw new Error('update failed: values argument contains a path '+a+' that is ancestor of another path '+b);
  for(const k of keys){const m=k.match(/^rooms\/[^/]+\/buzzerBlocked\/[^/]+$/);if(m)violations.push('moderator deletes whole '+k+' (PERMISSION_DENIED with v10 rules)')}
  for(const [k,v] of Object.entries(patch)){const p=[r.path,k].filter(Boolean).join('/');const m=p.match(/^rooms\/[^/]+\/answers\/([^/]+)\/([^/]+)$/);if(m&&v!==null&&r.writer!=='host'){const rec=stripNulls(v);if(!('answer' in rec)||!('submittedAt' in rec))throw new Error('PERMISSION_DENIED: answer record needs answer+submittedAt at '+p)}}
  for(const [k,v] of Object.entries(patch)){const p=[r.path,k].filter(Boolean).join('/');setAt(data,p,v);notify(p)}},
 runTransaction:async(r,fn)=>{const cur=getAt(data,r.path);const next=fn(cur===undefined?null:JSON.parse(JSON.stringify(cur)));if(next===undefined)return{committed:false,snapshot:snap(cur)};setAt(data,r.path,next);notify(r.path);return{committed:true,snapshot:snap(next)}},
 onValue:(r,cb)=>{const x={path:r.path,cb};listeners.push(x);queueMicrotask(()=>cb(snap(getAt(data,r.path))));return()=>{const i=listeners.indexOf(x);if(i>=0)listeners.splice(i,1)}},
 onDisconnect:()=>({update:async()=>{},cancel:async()=>{}}),
 serverTimestamp:()=>Date.now()
};
function context(uid,role){return{role,modules:{database:dbm},db:{},auth:{currentUser:{uid}},serverOffset:0,connected:true}}
const modCtx=context('host_uid_123456789','moderator'), p1Ctx=context('p1_uid_123456789','player'), p2Ctx=context('p2_uid_123456789','player'), specCtx=context('spec_uid_123456789','spectator');
let playerCall=0;
const Firebase={
 ready:async role=>role==='moderator'?modCtx:role==='spectator'?specCtx:(playerCall++===0?p1Ctx:p2Ctx),
 serverNow:()=>Date.now(),toLocalTime:(ctx,v)=>v,
 rotateAnonymous:async()=>({uid:'rotated_uid_123456789'})
};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,localStorage:new Store(),sessionStorage:new Store(),setInterval:()=>0,clearInterval:()=>{},setTimeout,clearTimeout,window:null,document:{addEventListener(){},querySelectorAll(){return[]}},location:{search:''},URLSearchParams};base.window=base;base.window.addEventListener=()=>{};base.window.removeEventListener=()=>{};base.JHQuizFirebase=Firebase;
const ctx=vm.createContext(base); const load=f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
load('js/core/app.js');load('js/core/topics.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.window.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));load('js/core/quiz-utils.js');ctx.window.JHQuizFirebase=Firebase;load('js/core/online-session-engine.js');
const Online=ctx.window.JHQuizOnlineSession; const quiz=JSON.parse(fs.readFileSync(path.join(root,'data/quiz-showtime.json'),'utf8'));


load('js/core/quiz-validator.js');load('js/core/session-engine.js');
const Q=ctx.window.SchmobinQuiz,V=ctx.window.SchmobinValidator,Session=ctx.window.SchmobinSession;
const tick=(ms=10)=>new Promise(r=>setTimeout(r,ms));
load('js/core/standings.js');load('js/core/big-reveal.js');load('js/views/moderator-flow.js');
const St=ctx.window.SylasphereStandings,BR=ctx.window.SylasphereBigReveal,Flow=ctx.window.SylasphereModeratorFlow;
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
// ---------- Ablauf: Zwischenstand nur am Rundenende, nicht nach der letzten Runde
const base0={status:'playing',players:3,hasQuestion:true,started:true,open:false,resolved:true,isFirst:false,isLast:false};
ok(Flow.next(Object.assign({},base0,{roundEnd:true,standingsOn:true,standingsShown:false})).key==='standings','Rundenende → 📊 Zwischenstand');
const nx=Flow.next(Object.assign({},base0,{roundEnd:true,standingsOn:true,standingsShown:true,nextRound:'Runde 2'}));ok(nx.key==='next'&&nx.label.includes('Nächste Runde: Runde 2'),'danach „Nächste Runde: …“');
ok(Flow.next(Object.assign({},base0,{roundEnd:true,standingsOn:false})).key==='next','abgeschaltet → direkt weiter');
ok(Flow.next(Object.assign({},base0,{roundEnd:false,standingsOn:true})).label==='➜ Nächste Frage','mitten in der Runde: nächste Frage');
ok(Flow.next(Object.assign({},base0,{isLast:true,roundEnd:false,standingsOn:true})).key==='finish','nach der letzten Runde: Siegerehrung');
// ---------- Logik
const qz={quiz:{settings:{},rounds:[{id:'r1',title:'Runde 1',questions:[{}]},{id:'r2',title:'Runde 2',questions:[{},{}]},{id:'r3',title:'Runde 3',questions:[{}]}]}};
const pl=(a,b,c)=>[{id:'a',name:'Anna',avatar:'🐼',score:a,joinedAt:1},{id:'b',name:'Ben',avatar:'🦄',score:b,joinedAt:2},{id:'c',name:'Clara',avatar:'🐐',score:c,joinedAt:3}];
let s={quiz:qz,currentRoundIndex:0,players:pl(100,300,200),roundSummaries:[],standings:{roundId:'r1',at:1}};
ok(St.enabled(s)&&St.roundInfo(s).shown&&St.roundInfo(s).next.title==='Runde 2','eingeschaltet (Standard), gezeigt, nächste Runde');
ok(!St.enabled({quiz:{quiz:{settings:{roundStandings:false}}}}),'pro Quiz abschaltbar');
let v=St.view(s);ok(!v.hasArrows&&v.rows.every(r=>r.move==null)&&v.rows[0].id==='b'&&v.rows[0].gain===300,'erster Zwischenstand: ohne Pfeile, Gewinn = Punkte');
s={quiz:qz,currentRoundIndex:1,players:pl(400,300,450),roundSummaries:[{roundId:'r1',standings:[{id:'b',score:300},{id:'c',score:200},{id:'a',score:100}]}],standings:{roundId:'r2',at:2}};
v=St.view(s);const row=id=>v.rows.find(r=>r.id===id);
ok(v.hasArrows&&row('c').move===1&&row('a').move===1&&row('b').move===-2,'Pfeile seit der letzten Runde (▲1 / ▼2)');
ok(St.moveLabel(row('b'))==='▼2'&&St.moveLabel(row('c'))==='▲1'&&row('a').gain===300,'Beschriftung und Rundengewinn');
let t=St.phoneText(v,'a');ok(t.place===2&&t.gapText==='Du bist auf Platz 2 – 50 P hinter Clara'&&/▲1/.test(t.moveText),'Handy: „Platz 2 – 50 P hinter Clara“');
t=St.phoneText(v,'c');ok(t.gapText==='Du führst – 50 P vor Anna','Handy: „Du führst – 50 P vor Anna“');
t=St.phoneText(St.view(Object.assign({},s,{players:pl(400,400,100)})),'a');ok(/Gleichstand auf Platz 1 mit Ben/.test(t.gapText),'Gleichstand wird benannt');
const html=St.beamerHTML(v);ok(html.includes('📊 Zwischenstand')&&html.includes('Als Nächstes: <b>Runde 3</b>')&&(html.match(/standings-row/g)||[]).length===3,'Beamer-HTML: Top-Liste und nächste Runde');
const many=St.view(Object.assign({},s,{players:Array.from({length:8},(_,i)=>({id:'p'+i,name:'P'+i,score:i*10}))}));ok((St.beamerHTML(many).match(/class="standings-row/g)||[]).length===3&&(St.beamerHTML(many).match(/standings-small"/g)||[]).length===5&&!St.beamerHTML(many).includes('weitere'),'Beamer: Top 3 groß, alle übrigen kompakt (v55)');
ok(St.phoneHTML(many,'p0').includes('(du)'),'Handy: eigener Platz auch außerhalb der Top 5');
// ---------- Engines (lokal + online): showStandings, Zurücksetzen beim Weitergehen
const qdata=JSON.parse(read('data/quiz-showtime.json'));
(async()=>{
 const code=Session.create(qdata).code;const e=new Session(code);e.joinPlayer('Anna','🐼');e.joinPlayer('Ben','🦄');e.startGame();
 const n0=e.load().quiz.quiz.rounds[0].questions.length;e.goTo(0,n0-1);e.startQuestion();e.lockQuestion();e.resolveQuestion();
 e.showStandings();let st=e.load();ok(St.roundInfo(st).shown&&st.roundSummaries.some(x=>x.roundId===st.quiz.quiz.rounds[0].id),'lokal: Zwischenstand gesetzt, Rundenstand gemerkt');
 e.move(1);st=e.load();ok(!st.standings&&st.currentRoundIndex===1&&st.currentQuestionIndex===0,'lokal: weiter → nächste Runde, Zwischenstand weg');
 e.showStandings();e.restart();ok(!e.load().standings&&!e.load().roundSummaries.length,'lokal: Nochmal spielen setzt zurück');
 // online
 const host=await Online.create(qdata);await host.waitForState();const c=host.code;
 const p1=new Online(c,'player',p1Ctx);p1.raw.meta=getAt(data,`rooms/${c}/meta`);await p1.attach();await p1.waitForState();
 await p1.joinPlayer('Anna','🦊');await tick();await host.startGame();await tick();
 const hq=host.raw.hostQuiz.quiz;await host.goTo(0,hq.rounds[0].questions.length-1);await tick();await host.startQuestion();await tick();await host.lockQuestion();await tick();await host.resolveQuestion();await tick(20);
 await host.showStandings();await tick(20);
 ok(St.roundInfo(p1.load()).shown&&St.roundInfo(host.load()).shown,'online: Spieler und Moderator sehen den Zwischenstand');
 ok(St.view(p1.load()).rows.length===1&&St.phoneHTML(St.view(p1.load()),p1.userId).includes('Dein Platz'),'online: Handy-Text');
 await host.move(1);await tick(20);ok(!p1.load().standings&&p1.load().currentRoundIndex===1,'online: weiter → Zwischenstand weg');
 // große Auflösung online: Einträge mit gewählter Option, Zuschauer bekommt Zahlen ohne Einzelantworten
 const ri=1;const qi=hq.rounds[ri].questions.findIndex(q=>q.type==='consensus');await host.goTo(ri,qi);await tick();await host.startQuestion();await tick();
 const cq=hq.rounds[ri].questions[qi];await p1.submitAnswer(p1.userId,cq.options[2].id);await tick();await host.lockQuestion();await tick();await host.resolveQuestion();await tick(20);
 const pst=p1.load();const res=pst.questionResults[cq.id];ok(res?.entries?.[0]?.choice===String(cq.options[2].id),'online: Eintrag enthält die gewählte Option');
 const m=BR.model(p1.getCurrent(pst).question,{result:res,counts:pst.publicStats?.counts,players:pst.players});ok(m&&m.options[2].count===1&&m.options[2].avatars.length===1,'online: Balken mit Anzahl und Avatar');
 // Modell lokal: Prozent, richtig/falsch, Dilemma ohne Mehrheit
 const mc={id:'q',type:'multiple-choice',text:'?',options:[{id:'a',text:'A'},{id:'b',text:'B'},{id:'c',text:'C'}],correctAnswer:'b'};
 const ents=[{playerId:'a',name:'Anna',choice:'b',correct:true,points:100},{playerId:'b',name:'Ben',choice:'b',correct:true,points:100},{playerId:'c',name:'Clara',choice:'a',correct:false,points:0}];
 const mm=BR.model(mc,{result:{entries:ents},counts:{a:1,b:2,c:0},players:pl(0,0,0)});ok(mm.rate===67&&mm.headline==='67 %'&&mm.options[1].correct&&!mm.options[0].correct&&mm.options[1].avatars.length===2,'67 % lagen richtig, richtige Option markiert, Avatare');
 const bh=BR.beamerHTML(mc,{result:{entries:ents},counts:{a:1,b:2,c:0},players:pl(0,0,0)});ok(bh.includes('is-correct')&&bh.includes('is-wrong')&&bh.includes('2 von 3 richtig')&&bh.includes('✓ richtig'),'Beamer-HTML: hervorgehoben/abgedunkelt');
 ok(BR.phoneLine(mc,{result:{entries:ents}},'c').includes('du leider nicht')&&BR.phoneLine(mc,{result:{entries:ents}},'a').includes('du auch ✓'),'Handy-Zeile');
 const cons={id:'k',type:'consensus',text:'?',options:[{id:'a',text:'A'},{id:'b',text:'B'}]};ok(BR.model(cons,{result:{noMajority:true,entries:[{playerId:'a',choice:'a'},{playerId:'b',choice:'b'}]}}).headline==='Keine Mehrheit','Dilemma: „Keine Mehrheit“');
 ok(['multiple-choice','true-false','image-quiz','audio-quiz','consensus','survey'].every(t=>BR.supports({type:t}))&&!BR.supports({type:'estimate'})&&!BR.supports({type:'hotspot'}),'große Auflösung genau für die 6 Spielmodi mit Antwortverteilung');
 // ---------- Fehler: Quelltext-Prüfungen
 const pv=read('js/views/player-view.js'),mv=read('js/views/moderator-view.js'),css=read('css/main.css'),sv=read('js/views/spectator-view.js');
 ok(mv.includes("lobby ? state.players.map(p => Object.assign({}, p, { place: '' }))")&&pv.includes("lobby ? state.players.map(p => Object.assign({}, p, { place: '' }))"),'Lobby: keine Platzierungen (Moderator + Handy)');
 ok(pv.includes("const big = fresh && !state.questionStartedAt")&&pv.includes('mode-chip is-new'),'Neu-Karte groß nur vor der Frage, sonst eine Zeile');
 ok(css.includes('.player-layout[data-status="finished"] .player-topbar{position:relative')&&pv.includes("els['game-panel'].dataset.status = state.status"),'Siegerehrung: Kopfzeile verdeckt das Podest nicht');
 ok(sv.includes('renderStandings(shownEl)')&&sv.includes('SylasphereBigReveal?.supports'),'Beamer nutzt Zwischenstand und große Auflösung');
 ok(['moderator.html','spieler.html','zuschauer.html'].every(f=>read(f).includes('js/core/standings.js'))&&['spieler.html','zuschauer.html'].every(f=>read(f).includes('js/core/big-reveal.js')),'Skripte eingebunden');
 ok(read('js/editor/editor.js').includes('roundStandings')&&Q.normalizeQuiz?Q.normalizeQuiz({title:'x',rounds:[]})?.settings?.roundStandings!==false:true,'Editor: Schalter „Zwischenstand nach jeder Runde“');
 console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
