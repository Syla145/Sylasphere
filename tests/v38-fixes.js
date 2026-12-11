// v38: Fight-List-Punkte, einstellbare Pixel-Schärfe, Wiederbeitritt nach dem Neuladen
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
const Geo=ctx.window.SylasphereImageReveal;
const code=f=>fs.readFileSync(path.join(root,f),'utf8');
// ---------- Fight List: Punkte = Treffer × je Treffer
const fl=Q.normalizeQuiz({quiz:{title:'t',rounds:[{questions:[{id:'f',type:'fight-list',text:'x',category:'x',points:100,correctAnswers:['Afrika','Asien','Europa','Australien','Antarktis'],pointsPerAnswer:100,maxEntries:5}]}]}}).quiz.rounds[0].questions[0];
const sc=(q,n)=>Q.scoreAnswer(q,null,1,{verdicts:{p:n}},'p').points;
ok(sc(fl,1)===100&&sc(fl,3)===300&&sc(fl,0)===0,'Fight List: 1 Treffer 100, 3 Treffer 300 – das alte Feld „Punkte“ deckelt nicht mehr');
ok(sc(Object.assign({},fl,{maxPoints:250}),3)===250,'Höchstpunkte nur, wenn ausdrücklich gesetzt');
ok(Q.scoreAnswer(fl,null,2,{verdicts:{p:2}},'p').points===200,'v55: kein Runden-Faktor mehr');
ok(fl.points===500&&Q.pointsLabel(fl)==='100 P je Treffer','Anzeige „100 P je Treffer“, Frage-Punkte = höchstmöglich (Statistik)');
ok(Q.pointsLabel({type:'multiple-choice',points:80})==='80 Punkte','andere Spielmodi unverändert');
ok(Q.typeDef('fight-list').pointsField===false&&code('js/editor/editor.js').includes("pointsField !== false"),'Editor: bei Fight List „Punkte je Treffer“ statt „Punkte“');
const show=V.validate(JSON.parse(code('data/quiz-showtime.json')));const demo=Q.allQuestions(show.normalized).map(x=>x.question).find(q=>q.type==='fight-list');
ok(sc(demo,7)===Math.round(7*demo.pointsPerAnswer)&&sc(demo,2)===2*demo.pointsPerAnswer,'Demo-Quiz: Fight List zählt jeden Treffer');
// ---------- Bild-Enthüllung: Pixel-Schärfe einstellbar
ok(Geo.blocksForPercent(100)===3&&Geo.blocksForPercent(0)===256&&Geo.blocksForPercent(50)>Geo.blocksForPercent(60),'v39: Verpixelung in % (100 % = 3 Blöcke, 0 % = scharf)');
ok(Geo.pixelBlocks(0,{pixelPercents:[70,55,40,25,10],percents:[1,1,1,1,1]})===Geo.blocksForPercent(70),'v39: Verpixelung je Stufe einstellbar');

const ir=Q.normalizeQuiz({quiz:{title:'t',rounds:[{questions:[{id:'i',type:'image-reveal',text:'x',category:'x',image:'./a.png',solution:'x',pixelStart:999,pixelEnd:1}]}]}}).quiz.rounds[0].questions[0];
ok(ir.pixelPercents.length===5&&ir.pixelPercents.every(p=>p>=0&&p<=100)&&ir.pixelStart===undefined,'v38-Werte (Blöcke) werden in Prozent je Stufe übernommen');
// ---------- Wiederbeitritt
const pv=code('js/views/player-view.js'), fb=code('js/core/firebase-service.js');
ok(/role === 'moderator' \|\| role === 'player'\s*\?\s*modules\.auth\.browserLocalPersistence/.test(fb),'Spieler-Gastkennung bleibt im Browser (localStorage)');
ok(fb.includes("'player-tab'")&&fb.includes('inMemoryPersistence'),'zweiter Tab im selben Browser: eigener Gast, meldet den ersten nicht ab');
ok(!pv.includes('rotateAnonymous'),'kein Abmelden der Gastkennung mehr beim Beitreten');
ok(pv.includes('Promise.race([Promise.resolve(accountReady)')&&pv.includes('.then(tryRejoin)'),'Wiederbeitritt wartet auf die gespeicherte Anmeldung (sonst „Quirin 2“ als Gast)');
ok(pv.includes("localStorage.setItem(REJOIN_KEY")&&pv.includes('rejoin: autoJoin'),'online: Wiederbeitritts-Daten auch im Browser, Profil bleibt');
(async()=>{
 try{
 const q={id:'m',type:'multiple-choice',text:'x',category:'x',points:100,timer:20,options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctAnswer:'a'};
 const lq={quiz:{title:'S',rounds:[{questions:[q]}]}};
 const host=await Online.create(lq);await host.waitForState();const code6=host.code;
 const p1=new Online(code6,'player',p1Ctx);p1.raw.meta=getAt(data,`rooms/${code6}/meta`);await p1.attach();await p1.waitForState();
 const t=()=>new Promise(r=>setTimeout(r,5));
 await p1.joinPlayer('Dommy','🦊');await t();
 await host.renamePlayer?.(p1.userId,'Dominik');await t();
 if(!host.renamePlayer){const prof=getAt(data,`rooms/${code6}/profiles/${p1.userId}`);prof.name='Dominik';}
 await dbm.update(dbm.ref(null,`rooms/${code6}/profiles/${p1.userId}`),{ready:true});
 // Neuladen: gleiche Kennung tritt wieder bei
 const again=new Online(code6,'player',p1Ctx);again.raw.meta=getAt(data,`rooms/${code6}/meta`);await again.attach();await again.waitForState();
 await again.joinPlayer('Dommy','🐼',{rejoin:true});await t();
 const prof=getAt(data,`rooms/${code6}/profiles/${p1.userId}`);
 ok(prof.name==='Dominik'&&prof.avatar==='🦊'&&prof.ready===true,`Wiederbeitritt: gleicher Spieler, Name vom Moderator + „bereit“ bleiben (${prof.name},${prof.avatar},${prof.ready})`);
 ok(Object.keys(getAt(data,`rooms/${code6}/profiles`)).length===1,'kein „Dommy 2“');
 ok(violations.length===0,'keine Regelverstöße');
 }catch(err){fail++;console.error('FAIL',err.stack)}
 console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
})();
