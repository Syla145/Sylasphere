// v44: XP anpassen (admin.html) – Logik, Regeln (echter Regel-Auswerter aus v13) und Ablauf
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
const vm=require('vm');
const ADMIN='admin_uid_1234567890',HOST='host_uid_1234567890',P1='p1_uid_1234567890',P2='p2_uid_1234567890';
// ---------- Logik
const sandbox={window:{},console};vm.createContext(sandbox);
const loadF=f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),sandbox,{filename:f});
loadF('js/core/progress.js');const P=sandbox.window.SylasphereProgress;
let plan=P.adminXpPlan({total:100,day:5e12,dayXp:120,lastRoom:'ABC123'},'add','+50');
ok(plan.ok&&plan.from===100&&plan.to===150&&plan.node.day===5e12&&plan.node.dayXp===120&&plan.node.lastRoom==='ABC123','add: total neu, day/dayXp/lastRoom beibehalten');
plan=P.adminXpPlan(null,'set','300');ok(plan.node.total===300&&plan.node.day===0&&plan.node.dayXp===0&&plan.node.lastRoom==='manuell','fehlender Knoten: day 0, dayXp 0, lastRoom manuell');
ok(P.adminXpPlan({total:30},'add','-100').to===0,'nie unter 0');
ok(!P.adminXpPlan({total:30},'set','abc').ok&&!P.adminXpPlan({total:30},'set','').ok,'keine Zahl → Fehler');
plan=P.adminXpPlan({total:0},'set','300');ok(plan.before.level===1&&plan.after.level===P.levelFor(300)&&plan.gained.includes('🥳')&&!plan.lost.length,'Vorschau: Stufe und neue Emotes');
plan=P.adminXpPlan({total:300},'set','0');ok(plan.lost.includes('🥳')&&!plan.gained.length,'Vorschau: wieder gesperrte Emotes');
ok(P.adminXpPlan({total:1},'set','1.234').to===1234||P.adminXpPlan({total:1},'set','1234').to===1234,'Zahl erkannt');
// ---------- Regeln + Ablauf mit Mock-Datenbank, die jede Schreiboperation gegen die echten Regeln prüft
let db={admins:{[ADMIN]:true},moderators:{[HOST]:{grantedAt:1,grantedBy:ADMIN}},
 players:{[P1]:{profile:{name:'Quirin',board:true},xp:{total:120,day:Date.now()-3600e3,dayXp:120,lastRoom:'OLD111'},games:{OLD111:{xp:120}}},[P2]:{profile:{name:'Dommy',board:false}}},
 leaderboard:{[P1]:{name:'Quirin',xp:120}}};
const denied=[];
function makeCtx(uid){const ref=(d,p)=>({path:String(p).replace(/^\/+|\/+$/g,'')});const snapOf=v=>({val:()=>v===undefined?null:clone(v),exists:()=>v!==undefined});
 const write=(writes)=>{if(!canWrite(db,uid,writes)){denied.push(Object.keys(writes).join(','));throw Object.assign(new Error('PERMISSION_DENIED'),{code:'PERMISSION_DENIED'})}for(const[p,v]of Object.entries(writes))db=setIn(db,split(p),v)};
 return{db:{},auth:{currentUser:{uid,displayName:'Josef'}},modules:{database:{ref,get:async r=>snapOf(get(db,split(r.path))),set:async(r,v)=>write({[r.path]:v}),
  update:async(r,patch)=>write(Object.fromEntries(Object.entries(patch).map(([k,v])=>[[r.path,k].filter(Boolean).join('/'),v]))),remove:async r=>write({[r.path]:null}),
  query:(r,...m)=>({path:r.path,lim:m.find(x=>x&&x.lim)?.lim}),limitToLast:n=>({lim:n}),orderByChild:()=>({})}}}}
// get() für query: gibt alles zurück (reicht für den Test)
sandbox.window.JHQuizFirebase={};loadF('js/core/progress-store.js');const Store=sandbox.window.SylasphereProgressStore;
(async()=>{
 const adminCtx=makeCtx(ADMIN),hostCtx=makeCtx(HOST),p1Ctx=makeCtx(P1);
 ok(!canWrite(db,HOST,{[`leaderboard/${P1}/xp`]:500}),'Moderator darf fremde Bestenliste nicht ändern');
 ok(!canWrite(db,ADMIN,{[`leaderboard/${P2}`]:{name:'Dommy',xp:0}}),'Admin legt keine neuen Bestenlisten-Einträge an (Opt-in bleibt beim Spieler)');
 const accounts=await Store.adminAccounts(adminCtx,[P1,P2]);ok(accounts.length===2&&accounts.find(a=>a.uid===P1).xp===120&&accounts.find(a=>a.uid===P2).name==='Dommy','Kontenliste mit Name und XP');
 let r=await Store.adminSetXp(adminCtx,{uid:P1,name:'Quirin',mode:'add',amount:'80',reason:'Offline-Abend'});
 ok(r.plan.to===200&&db.players[P1].xp.total===200&&db.players[P1].xp.dayXp===120&&db.players[P1].xp.lastRoom==='OLD111','P1: total geändert, Rest beibehalten');
 ok(r.leaderboard&&db.leaderboard[P1].xp===200&&db.leaderboard[P1].name==='Quirin','Bestenliste mit aktualisiert');
 const logs=Object.values(db.adminLog||{});ok(logs.length===1&&logs[0].by===ADMIN&&logs[0].uid===P1&&logs[0].from===120&&logs[0].to===200&&logs[0].reason==='Offline-Abend','Protokoll: wer, für wen, alt → neu, Grund');
 r=await Store.adminSetXp(adminCtx,{uid:P2,name:'Dommy',mode:'set',amount:'40'});
 ok(db.players[P2].xp.total===40&&db.players[P2].xp.day===0&&db.players[P2].xp.lastRoom==='manuell'&&!r.leaderboard&&!db.leaderboard[P2],'P2 ohne XP-Knoten: angelegt, nicht in der Bestenliste');
 ok(Object.keys(db.adminLog).length===2&&!('reason' in Object.values(db.adminLog).find(e=>e.uid===P2)),'Grund ist optional');
 ok(!canWrite(db,HOST,{[`players/${P1}/xp/total`]:9999})&&!canWrite(db,P1,{[`players/${P1}/xp/total`]:9999}),'Nicht-Admins können XP weiterhin nicht frei setzen');
 ok(!canWrite(db,HOST,{'adminLog/1733700000000_abc':{at:1,by:HOST,uid:P1,from:1,to:2}}),'Protokoll nur für Admins');
 const key=Object.keys(db.adminLog)[0];ok(!canWrite(db,ADMIN,{[`adminLog/${key}`]:null}),'Protokoll-Einträge nicht löschbar/überschreibbar');
 ok(!canWrite(db,ADMIN,{'adminLog/1733700000000_abc':{at:1,by:HOST,uid:P1,from:1,to:2}}),'Protokoll: „by“ muss der Admin selbst sein');
 // Nächstes normales Spiel: Moderator schreibt games/<Raum> + xp wie in saveGame – muss mit beiden Knoten weiter klappen
 db=setIn(db,split('rooms/NEW222/meta'),{ownerUid:HOST,createdAt:1,quizTitle:'T',schemaVersion:1});
 db=setIn(db,split(`rooms/NEW222/profiles/${P1}`),{name:'Quirin',avatar:'🦊',joinedAt:1,active:true});db=setIn(db,split(`rooms/NEW222/profiles/${P2}`),{name:'Dommy',avatar:'🐢',joinedAt:1,active:true});
 const now=Date.now();
 for(const uid of [P1,P2]){const prev=db.players[uid].xp;const cap=P.adminXpPlan?P.applyDayCap(prev,60,now,'NEW222'):null;
  const rec={at:now,quizTitle:'T',rank:1,players:3,questions:5,answered:5,correct:3,xp:cap.grant};
  ok(canWrite(db,HOST,{[`players/${uid}/games/NEW222`]:rec,[`players/${uid}/xp`]:cap.node}),`nächstes Spiel nach Admin-Änderung erlaubt (${uid===P1?'gleicher Tag':'Knoten mit day 0'})`);
  db=setIn(db,split(`players/${uid}/games/NEW222`),rec);db=setIn(db,split(`players/${uid}/xp`),cap.node);}
 ok(db.players[P1].xp.total===260&&db.players[P1].xp.dayXp===180&&db.players[P2].xp.total===100,'XP zählt danach normal weiter');
 ok(canWrite(db,P1,{[`leaderboard/${P1}`]:{name:'Quirin',xp:260}}),'Spieler kann seinen Bestenlisten-Eintrag weiter selbst abgleichen');
 // UI vorhanden
 const html=fs.readFileSync(path.join(root,'admin.html'),'utf8'),view=fs.readFileSync(path.join(root,'js/views/admin-view.js'),'utf8');
 ok(html.includes('⭐ XP anpassen')&&html.includes('id="xp-search"')&&view.includes('startXp(context)')&&view.includes('confirm('),'admin.html: Bereich mit Suche und Rückfrage');
 ok(!denied.length,'keine abgelehnte Schreiboperation im Ablauf: '+denied.join(' | '));
 console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
})();
