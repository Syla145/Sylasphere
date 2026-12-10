// v46: Quiz-Bibliothek, Spielbericht (Logik + Regeln), Feinschliff
String.prototype.matches=function(re){return re.test(String(this))};String.prototype.beginsWith=function(s){return String(this).startsWith(s)};
// Deckt .write (kaskadierend von oben) und .validate (für geänderte, nicht-leere Knoten) ab.
const fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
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
const vm=require('vm');const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const ADMIN='admin_uid_1234567890',MOD='mod_uid_1234567890',P1='p1_uid_1234567890';
// ---------- Module in einer Sandbox laden (mit Spielmodi-Registry für Labels/Symbole)
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,setTimeout,clearTimeout,localStorage:new Store(),sessionStorage:new Store(),document:{addEventListener(){},querySelectorAll(){return[]}},location:{search:'',href:'http://x/'},URLSearchParams,URL};base.window=base;base.window.addEventListener=()=>{};
const sb=vm.createContext(base);const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/topics.js');load('js/question-types/registry.js');load('js/question-types/kit.js');sb.window.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));load('js/core/quiz-utils.js');load('js/core/quiz-validator.js');
load('js/core/library.js');load('js/core/game-report.js');load('js/core/reports-store.js');
const L=sb.window.SylasphereLibrary,Rep=sb.window.SylasphereReport,Q=sb.window.SchmobinQuiz;
// ---------- Bibliothek
const show=JSON.parse(read('data/quiz-showtime.json'));
const e=L.estimate(show);ok(e.questions===28&&e.modes.length===24&&e.minutes>=20&&e.minutes<=90,`Schätzung Showtime: ${e.questions} Fragen, ${e.modes.length} Spielmodi, ~${e.minutes} Min`);
ok(L.estimate({quiz:{rounds:[{questions:[{type:'multiple-choice',timer:20}]}]}}).seconds===20+25+20,'Dauer = Timer + Puffer je Frage + Rundenwechsel');
const ex=L.exampleItem({file:'quiz-showtime.json',title:'Showtime'},show,{'quiz-showtime.json':1000});
ok(ex.source==='example'&&ex.playedAt===1000&&ex.modes.length===24,'Beispiel-Eintrag mit „zuletzt gespielt“');
const mine=L.cloudItem({id:'q123abcd',title:'Weihnachten',questionCount:10,modes:'multiple-choice,buzzer',minutes:12,updatedAt:5,lastPlayedAt:9});
ok(mine.key==='cloud:q123abcd'&&mine.modes.length===2&&mine.playedAt===9,'Eintrag aus „Meine Quizze“');
const items=[ex,mine,L.exampleItem({file:'b.json',title:'Party'},null)];
ok(L.filterItems(items,{filter:'mine'}).length===1&&L.filterItems(items,{filter:'examples'}).length===2&&L.filterItems(items,{query:'weih'})[0]===mine,'Filter + Suche');
ok(L.filterItems(items)[0].source==='mine','eigene Quizze zuerst');
const card=L.cardHTML(ex,{primary:'start'});ok((card.match(/<span title=/g)||[]).length===4&&card.includes('+20')&&card.includes('data-lib="start"')&&!card.includes('data-lib="delete"'),'Karte: max. 4 Symbole + „+n“, Beispiel ohne Löschen');
ok(L.cardHTML(mine,{primary:'edit'}).includes('data-lib="delete"')&&L.cardHTML(mine,{primary:'edit'}).indexOf('data-lib="edit"')<L.cardHTML(mine,{primary:'edit'}).indexOf('data-lib="start"'),'eigene Karte: Löschen; im Editor „Bearbeiten“ zuerst');
const f=L.indexFields({quiz:{settings:{cover:'https://example.com/a.jpg'},rounds:[{questions:[{type:'buzzer'}]}]}});ok(f.modes==='buzzer'&&f.minutes>0&&f.cover==='https://example.com/a.jpg','Übersicht: Spielmodi, Dauer, Titelbild');
ok(L.indexFields({quiz:{settings:{cover:'javascript:alert(1)'},rounds:[]}}).cover==='','unsichere Titelbild-Links werden verworfen');
ok(Q.normalizeQuiz({title:'x',settings:{cover:' https://e.com/c.png '},rounds:[]}).quiz.settings.cover==='https://e.com/c.png','Titelbild bleibt beim Normalisieren erhalten');
// ---------- Spielbericht
const players=[{id:'a',name:'Anna',score:200,joinedAt:1},{id:'b',name:'Ben',score:100,joinedAt:2},{id:'c',name:'Clara',score:100,joinedAt:3}];
const qz={quiz:{title:'Testquiz',rounds:[{id:'r',title:'R',questions:[{id:'q1',type:'multiple-choice',text:'Frage eins'},{id:'q2',type:'estimate',text:'Frage zwei; mit Semikolon'},{id:'q3',type:'buzzer',text:'nicht gespielt'}]}]}};
const st={code:'ABC123',quiz:qz,players,scoredQuestionIds:['q1','q2'],answers:{q1:{a:{answer:'x',awardedPoints:100},b:{answer:'y',awardedPoints:0},c:{answer:'x',awardedPoints:100}},q2:{a:{answer:1,awardedPoints:100}}},highlights:[{icon:'🎯',title:'Treffsicher',names:['Anna'],ids:['a']}]};
const r=Rep.build(st,{at:Date.UTC(2026,11,6,19,15),mode:'online'});
ok(r.questions.length===2&&r.questions[0].n===3&&r.questions[0].c===2&&r.questions[1].n===1,'nur gespielte Fragen, Trefferquote');
ok(r.players[0].name==='Anna'&&r.players[0].grid==='rr'&&r.players[1].grid==='f-'&&r.players[1].place===2&&r.players[2].place===2,'pro Spieler r/f/– und Plätze mit Gleichstand');
ok(!JSON.stringify(r).includes('"answer"')&&!JSON.stringify(r).includes('"y"'),'keine Antworttexte im Bericht');
const ord=Rep.questionOrder(r);ok(ord.order[0]===0&&ord.hard.has(0),'schwerste Frage zuerst (🔥)');
const csv=Rep.csv(r);ok(csv.startsWith('﻿')&&csv.includes('Platz;Name;Punkte;richtig;falsch;keine Antwort')&&csv.includes('"Frage zwei; mit Semikolon"')&&csv.includes('1;Anna;200;2;0;0'),'CSV für Excel (BOM, Semikolon, Anführungszeichen)');
const h=Rep.html(r);ok(h.includes('🔥')&&h.includes('Treffsicher')&&h.includes('rep-hard'),'Bericht-HTML mit Markierung und Highlights');
ok(Rep.indexEntry(r).winner==='Anna'&&Rep.indexEntry(r).players===3,'Kurzinfo für „Meine Spiele“');
// ---------- Firebase-Regeln: gameReports
const RS=sb.window.SylasphereReports;
let db={admins:{[ADMIN]:true},moderators:{[MOD]:{grantedAt:1,grantedBy:ADMIN}}};
const id=RS.idFor(r);ok(/^[A-Za-z0-9_-]{4,40}$/.test(id),'Berichts-ID passt zu den Regeln');
const rec={[`gameReports/${MOD}/data/${id}`]:{json:JSON.stringify(r)},[`gameReports/${MOD}/index/${id}`]:Rep.indexEntry(r)};
ok(canWrite(db,MOD,rec),'Moderator speichert eigenen Bericht');
ok(!canWrite(db,P1,{[`gameReports/${P1}/data/${id}`]:{json:'{}'},[`gameReports/${P1}/index/${id}`]:{title:'x',at:1}}),'Spieler ohne Moderator-Rolle nicht');
ok(!canWrite(db,MOD,{[`gameReports/${ADMIN}/index/${id}`]:{title:'x',at:1}}),'nicht in fremde Berichte');
ok(!canWrite(db,MOD,{[`gameReports/${MOD}/data/${id}`]:{json:'x'.repeat(200001)}}),'Größenbegrenzung');
ok(!canWrite(db,MOD,{[`gameReports/${MOD}/sonstwas/${id}`]:{a:1}}),'nur index/data');
const RULES2=JSON.parse(read('firebase-database.rules.json')).rules.gameReports;ok(RULES2.$uid['.read']==="auth != null && auth.uid === $uid",'lesen nur der Besitzer');
// Speichern über reports-store gegen eine Attrappe, die jede Schreiboperation gegen die Regeln prüft
const denied=[];
sb.window.SylasphereAccount={canModerate:()=>true,state:()=>({user:{uid:MOD}}),context:()=>({db:{},modules:{database:{ref:(d,p)=>({path:String(p).replace(/^\/+|\/+$/g,'')}),get:async rf=>({val:()=>{const v=get(db,split(rf.path));return v===undefined?null:clone(v)}}),update:async(rf,patch)=>{const w=Object.fromEntries(Object.entries(patch).map(([k,v])=>[[rf.path,k].filter(Boolean).join('/'),v]));if(!canWrite(db,MOD,w)){denied.push(Object.keys(w).join(','));throw new Error('PERMISSION_DENIED')}for(const[k,v]of Object.entries(w))db=setIn(db,split(k),v)}}}})};
(async()=>{
 const saved=await RS.save(r);ok(saved.id===id&&get(db,split(`gameReports/${MOD}/index/${id}`)).title==='Testquiz','Bericht gespeichert');
 const back=await RS.load(id);ok(back.players.length===3&&back.questions.length===2,'Bericht wieder geladen');
 ok((await RS.list())[0].id===id,'Liste „Meine Spiele“');
 for(let i=0;i<52;i++)await RS.save(Object.assign({},r,{at:r.at+1000+i}));ok((await RS.list()).length===RS.KEEP,`es bleiben die ${RS.KEEP} neuesten`);
 ok(!denied.length,'keine abgelehnte Schreiboperation: '+denied.join(' | '));
 RS.keepLocal('ABC123',r);ok(RS.readLocal('ABC123')?.title==='Testquiz'&&RS.readLocal('ZZZ999')===null,'lokal: Bericht des Raums im Browser');
 // ---------- Feinschliff: Quelltext
 const mod=read('moderator.html'),css=read('css/main.css'),mv=read('js/views/moderator-view.js'),sv=read('js/views/spectator-view.js');
 ok(mod.includes('id="quiz-library"')&&!mod.includes('id="quiz-select"')&&read('editor.html').includes('id="editor-library"'),'Bibliothek statt Dropdown (Moderator + Editor)');
 ok(!/<button id="btn-finish"[^>]*>Beenden<\/button><\/div>/.test(mod)&&/<details id="mod-more"[\s\S]*id="btn-finish"/.test(mod)&&mv.includes("confirm('Quiz wirklich beenden?"),'„Beenden“ im ⋯-Menü, mit Rückfrage');
 ok(css.includes('.version-tag:not(.is-visible){display:none}')&&read('admin.html').includes('version-tag is-visible')&&!read('spieler.html').includes('is-visible">v'),'Versions-Abzeichen nur auf admin.html');
 ok(mv.includes("qrBox.hidden = state.status === 'lobby'")&&sv.includes('modes.slice(0, 5)')&&mv.includes('all.slice(0, 5)'),'Lobby: ein QR-Code, max. 5 Spielmodi');
 ok(read('js/core/join-qr.js').includes("new URL('./', location.href)"),'kurze Beitritts-Adresse');
 ok(css.includes('.beamer .hotspot-stage{--hs-max:calc(70*var(--vh,1vh))}')&&css.includes('.beamer .present-pin small{font-size:clamp'),'Beamer: größere Karte, lesbare Namen');
 ok(mv.includes('await saveReport()')&&read('bericht.html').includes('report-view.js'),'Spielbericht nach dem Spiel + eigene Seite');
 console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
})().catch(err=>{console.error(err);process.exit(1)});
