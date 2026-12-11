// v41: Wavelength, Punktlandung, Lückentext im Brett/Einsatz-Finale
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
const WL=ctx.window.SylasphereWavelength, PP=ctx.window.SylaspherePinpoint;
const show=V.validate(JSON.parse(fs.readFileSync(path.join(root,'data/quiz-showtime.json'),'utf8')));ok(show.valid,'Showtime gültig');
const all=Q.allQuestions(show.normalized).map(x=>x.question);
const wl=all.find(q=>q.id==='show_wl_kaffee'), pp=all.find(q=>q.id==='show_pp_rom');
ok(all.filter(q=>q.type==='wavelength').length===2&&all.filter(q=>q.type==='pinpoint').length===2,'je 2 Demo-Fragen');
// ---------- Wavelength
ok([80,82,78,84,76,88,72,90,70,91,69].map(v=>WL.zonePoints(wl,v)).join()==='4,4,4,3,3,2,2,2,2,0,0','Zonen 4/3/2/0 bei ±2/±6/±10');
const sc=(q,a,r,id)=>Q.scoreAnswer(q,a,1,r||null,id||'p').points;
ok(sc(wl,{v:81})===200&&sc(wl,{v:75})===100&&sc(wl,{v:71})===50&&sc(wl,{v:50})===0&&sc(wl,null)===0,'v55: Punkte +200 / +100 / +50 / 0 (fest je Zone)');
const wide=Object.assign({},wl,{zones:[5,10,20]});ok(sc(wide,{v:88})===100,'Zonenbreite einstellbar');
const pub=Q.publicQuestion(wl,false);ok(!('target' in pub)&&pub.leftLabel==='kalt'&&pub.clue==='Kaffee','online: Zielposition versteckt, Pole + Begriff sichtbar');
const nwl=Q.normalizeQuiz({quiz:{title:'t',rounds:[{questions:[{id:'w',type:'wavelength',text:'x',category:'x',clue:'y',target:150,zones:[9,2,1]}]}]}}).quiz.rounds[0].questions[0];
ok(nwl.target===100&&nwl.zones[0]<=nwl.zones[1]&&nwl.zones[1]<=nwl.zones[2],'Werte begrenzt, Zonen aufsteigend');
// ---------- Punktlandung
const ans={a:{answer:{x:pp.targetX+1,y:pp.targetY,rad:3,r:pp.imageRatio||0.7742}},b:{answer:{x:pp.targetX,y:pp.targetY,rad:8}},c:{answer:{x:pp.targetX+30,y:pp.targetY,rad:10}},d:{answer:{x:pp.targetX,y:pp.targetY,rad:3}}};
const res=Q.resolveResult(pp,ans,{});
ok(JSON.stringify(res.winners.sort())==='["a","d"]'&&res.best===3,'kleinster richtiger Kreis gewinnt (Gleichstand: beide)');
ok(sc(pp,ans.a.answer,res,'a')===100&&sc(pp,ans.b.answer,res,'b')===0&&sc(pp,ans.c.answer,res,'c')===0,'nur der Sieger punktet – Treffer mit größerem Kreis und daneben = 0');
ok(PP.hits(pp,{x:0,y:0,rad:100})===true,'Kreis darf übers ganze Bild gehen');
ok(Q.resolveResult(pp,{x:{answer:{x:pp.targetX+30,y:pp.targetY,rad:5}}},{}).winners.length===0,'keiner getroffen → keine Punkte');
const ppub=Q.publicQuestion(pp,false);ok(!('targetX' in ppub)&&!('targetY' in ppub)&&ppub.image,'online: Zielpunkt versteckt');
// ---------- Lückentext im Brett/Finale
const gap=all.find(q=>q.type==='gap-text');
ok(Q.BOARD_TYPES.includes('gap-text'),'Lückentext im Themen-Brett und Einsatz-Finale erlaubt');
ok(Q.judge(gap,'falsch',{result:{verdicts:{p:true}},playerId:'p'})===true&&Q.judge(gap,gap.correctAnswers[0],{result:{verdicts:{p:false}},playerId:'p'})===false,'Finale: Moderator-✓/✗ entscheidet');
ok(Q.judge(gap,gap.correctAnswers[0])===true&&Q.judge(gap,'')===false,'ohne Prüfung: exakter Treffer');
const fq={quiz:{title:'F',settings:{finalWager:true},rounds:[{questions:[all.find(q=>q.type==='multiple-choice')]},{questions:[gap]}]}};
ok(V.validate(fq).valid,'Quiz mit Lückentext als Einsatz-Finale ist gültig');
// ---------- Lokal: ganze Frage
const lq={quiz:{title:'S',rounds:[{questions:[pp]}]}};
const e=Session.create(lq);const A=e.joinPlayer('A','🦊'),B=e.joinPlayer('B','🐼');e.startGame();e.startQuestion();
e.submitAnswer(A,{x:pp.targetX,y:pp.targetY,rad:4});e.submitAnswer(B,{x:pp.targetX,y:pp.targetY,rad:12});e.lockQuestion();e.resolveQuestion();
const st=e.load();ok(st.players.find(p=>p.id===A).score===100&&st.players.find(p=>p.id===B).score===0&&st.questionResults[pp.id].winners[0]===A,'lokal: Sieger 100, größerer Kreis 0');
ok(st.questionResults[pp.id].entries.every(x=>x.mark&&x.mark.rad>0),'Auflösung: Kreise für den Beamer');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
