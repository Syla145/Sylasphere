// v42: Listen-Import, Knapp daneben, Zielsumme, ScrabbleLight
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
const Kit=ctx.window.SylasphereTypeKit;
const show=V.validate(JSON.parse(fs.readFileSync(path.join(root,'data/quiz-showtime.json'),'utf8')));ok(show.valid,'Showtime gültig '+JSON.stringify(show.errors.slice(0,2)));
const all=Q.allQuestions(show.normalized).map(x=>x.question);
const nm=all.find(q=>q.type==='near-miss'), ts=all.find(q=>q.type==='target-sum'), lq=all.find(q=>q.type==='letter-quiz');
ok(nm&&ts&&lq,'Demo-Fragen vorhanden');
// ---------- Listen-Import
const T=Kit.Table;
ok(JSON.stringify(T.parse('Name;Rang;Bild\nElon Musk;1;a.jpg\nJeff Bezos;2;'))==='[{"name":"Elon Musk","value":1,"image":"a.jpg"},{"name":"Jeff Bezos","value":2,"image":""}]','CSV mit ; und Kopfzeile');
ok(T.parse('Kimmich\t"55,5"\nDavies\t60').map(r=>r.value).join()==='55.5,60','Excel (Tab), deutsches Komma');
ok(T.parse('"Musk, Elon",1,x').length===1&&T.parse('"Musk, Elon",1,x')[0].name==='Musk, Elon','Komma-CSV mit Anführungszeichen');
ok(T.number('1.234,5')===1234.5&&T.number('120 Mio')===120&&T.number('')===null,'Zahlen erkennen');
ok(T.parse('Hund;;./a.svg')[0].value===null,'Wert darf leer sein (Zeitduell)');
// ---------- Knapp daneben (reihum)
const G=Q.gameOf(nm);const ids=['a','b','c'];
let g=G.start(nm,ids,1,()=>0.99);ok(g.phase==='play'&&g.active===g.order[0]&&g.waiting.length===3,'Start: reihum, erster ist dran');
const say=(game,id,text)=>G.input(game,nm,id,{turn:game.turn,round:game.round,text},2);
let x=say(g,g.order[1],'Kanada');ok(x===g,'nur wer dran ist');
g=say(g,g.order[0],'Australien');ok(g.picks[g.order[0]][0].value===6&&g.picks[g.order[0]][0].auto,'Wert automatisch aus der Liste');
const t1=g.turn;g=say(g,g.order[1],'australien');ok(g.note.reason==='used'&&g.turn===t1+1&&g.active===g.order[1],'doppelter Name abgelehnt, nochmal dran');
g=say(g,g.order[1],'Atlantis');ok(g.picks[g.order[1]][0].value===null,'unbekannter Name: Wert trägt der Moderator ein');
g=say(g,g.order[2],'Indien');
ok(g.round===1&&g.waiting[0]===g.order[g.order.length-1]&&g.roundOrder.join()===g.order.slice().reverse().join()&&g.used.length===0,'v55: Runde 2 umgekehrt (Schlange), Sperrliste pro Runde geleert');
for(let r=1;r<nm.targets.length;r++)for(const id of g.waiting.slice()){g=say(g,id,['Mexiko','Iran','Peru','Tschad','Sudan','Libyen'][r*3+g.waiting.length%3]||('X'+r+id));}
ok(g.phase==='check','am Ende Werte offen → Prüfphase');
const miss=[];g.order.forEach(id=>g.picks[id].forEach((p,k)=>{if(p.value==null)miss.push([id,k])}));
miss.forEach(([id,k])=>{g=G.act(g,nm,`val:${id}:${k}=7`);});
ok(g.phase==='done'&&G.isOver(g),'nach dem Eintragen fertig');
const pl=G.placements(g,nm);ok(pl[0].rank===1&&pl.every(p=>Number.isFinite(p.distance)),'Platzierung nach Gesamtabstand');
const res=Q.resolveResult(nm,{},{game:g,names:{a:'A',b:'B',c:'C'}});
const pts=id=>Q.scoreAnswer(nm,null,1,res,id).points;
ok(pts(pl[0].playerId)===100&&[100,70,50].includes(pts(pl[2].playerId))||pts(pl[2].playerId)===50,'Punkte 100 / 70 / 50 …');
ok(!('list' in Q.publicQuestion(nm,false))&&Q.publicQuestion(nm,false).targets.length===3,'online: Liste (Werte) versteckt, Ziele sichtbar');
// alle gleichzeitig
const nmAll=Object.assign({},nm,{mode:'all'});let h=G.start(nmAll,ids,1,()=>0.5);
ok(!h.active&&JSON.stringify(G.inputFrom(h,nmAll).sort())==='["a","b","c"]','alle gleichzeitig: alle dürfen');
h=G.input(h,nmAll,'b',{round:0,text:'Kanada'},2);h=G.input(h,nmAll,'a',{round:0,text:'kanada'},3);
ok(h.note.reason==='used'&&h.waiting.includes('a')&&!h.waiting.includes('b'),'wer zuerst nennt, hat den Namen');
// ---------- Zielsumme
const S=Q.gameOf(ts);let s=S.start(ts,['a','b'],1,()=>0.99);
const sayS=(id,text)=>{s=S.input(s,ts,id,{turn:s.turn,round:s.round,text},2);};
for(let r=0;r<ts.picks;r++){sayS(s.active,['Deutschland','Spanien','Belgien','Frankreich','Polen','Schweden'][r*2]);sayS(s.active,['Deutschland','Spanien','Belgien','Frankreich','Polen','Schweden'][r*2+1]);}
ok(s.phase==='done'&&Object.values(s.picks).every(p=>p.length===ts.picks),'jeder nennt N-mal reihum, alles aus der Liste → fertig');
const ps=S.placements(s,ts);const sums=Object.fromEntries(Object.entries(s.picks).map(([id,p])=>[id,p.reduce((a,x)=>a+x.value,0)]));
ok(ps[0].distance===Math.min(...Object.values(sums).map(v=>Math.abs(v-ts.target))),'am nächsten an der Zielsumme gewinnt (drüber = drunter)');
// ---------- ScrabbleLight
const L=Q.gameOf(lq);let l=L.start(lq,['a','b'],1,()=>0.99);
const first=l.active, second=l.order[1];
l=L.input(l,lq,first,{turn:l.turn,index:0,text:'Pasau'},2);ok(l.phase==='judge'&&l.pending.suggest==='fuzzy','Vorschlag ≈ bei Tippfehler, Moderator prüft');
l=L.act(l,lq,'judge:1');ok(l.solved[0]&&l.solved[0].by===first&&l.active===second,'richtig: gelöst, nächster Spieler');
l=L.input(l,lq,second,{turn:l.turn,index:0,text:'Passau'},3);ok(l.phase==='play'&&l.active===second,'gelöste Buchstaben nicht nochmal');
l=L.input(l,lq,second,{turn:l.turn,index:1,text:'Rosenheim'},3);l=L.act(l,lq,'judge:0');ok(!l.solved[1]&&l.active===first,'falsch: der Nächste ist dran');
l=L.act(l,lq,'stop');ok(L.isOver(l)&&l.words.length===lq.letters.length,'Beenden deckt alle Wörter auf');
const lres=Q.resolveResult(lq,{},{game:l,names:{a:'A',b:'B'}});ok(Q.scoreAnswer(lq,null,1,lres,first).points===lq.points&&Q.scoreAnswer(lq,null,1,lres,second).points===0,'Punkte je gelöstem Buchstaben');
const lpub=Q.publicQuestion(lq,false);ok(lpub.letters.every(x=>!x.solution)&&lpub.letters.length===5,'online: Lösungen versteckt, Buchstaben sichtbar');
const lim=Object.assign({},lq,{maxRounds:1});let m=L.start(lim,['a','b'],1,()=>0.5);m=L.act(m,lim,'skip');m=L.act(m,lim,'skip');ok(L.isOver(m)&&m.endReason==='rounds','Rundenlimit beendet das Spiel');
// ---------- Moderator-Ansicht: Eingaben in Panels
const mv=fs.readFileSync(path.join(root,'js/views/moderator-view.js'),'utf8');
ok(mv.includes('btn.dataset.duelInput')&&mv.includes('Game.inputFrom'),'Moderator: Werte-Eingabe im Panel, gleichzeitige Nennungen');
ok(fs.readFileSync(path.join(root,'js/question-types/types/time-duel.js'),'utf8').includes('Kit.Table.importer')&&fs.readFileSync(path.join(root,'js/question-types/types/ranking.js'),'utf8').includes('Kit.Table.importer'),'Listen-Import auch bei Zeitduell und Einordnen');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
