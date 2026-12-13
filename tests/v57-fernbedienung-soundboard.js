// v57: Moderator-Fernbedienung (Befehle/Status lokal + online) und Soundboard
const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto').webcrypto;
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
// BroadcastChannel im selben Prozess (wie Tabs desselben Browsers)
const channels=new Map();class BC{constructor(n){this.n=n;this.onmessage=null;(channels.get(n)||channels.set(n,new Set()).get(n)).add(this)}postMessage(d){for(const c of channels.get(this.n))if(c!==this&&c.onmessage)c.onmessage({data:JSON.parse(JSON.stringify(d))})}close(){channels.get(this.n).delete(this)}}
const base={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,URLSearchParams,localStorage:new Store(),setTimeout,clearTimeout,setInterval:()=>0,clearInterval:()=>{},BroadcastChannel:BC,document:{addEventListener(){},querySelectorAll(){return[]},body:{dataset:{}}},location:{search:'',href:'http://x/'}};
base.window=base;const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/remote-link.js');load('js/core/soundboard.js');load('js/core/designs.js');
const R=ctx.SylasphereRemote,SB=ctx.SylasphereSoundboard,D=ctx.SylasphereDesigns;
const tick=(ms=0)=>new Promise(r=>setTimeout(r,ms));
(async()=>{
// ---------- Grundlagen
ok(R.makeKey().length===16&&/^[a-z2-9]+$/.test(R.makeKey()),'Schlüssel: 16 Zeichen');
ok(R.linkURL({code:'abc123',mode:'online',key:'k'.repeat(16)})==='./fernbedienung.html?code=ABC123&mode=online&key=kkkkkkkkkkkkkkkk','Link zur Fernbedienung');
const K='a'.repeat(16);
ok(R.check({key:K,a:'next'},K)&&!R.check({key:'falsch',a:'next'},K),'falscher Schlüssel wird abgelehnt');
ok(!R.check({key:K,a:'delete-room'},K),'unbekannte Aktion wird abgelehnt');
ok(!R.check({key:K,a:'next',at:Date.now()-120000},K),'alte Befehle (> 60 s) werden verworfen');
ok(R.check({key:K,a:'sound',args:{id:'tusch'}},K)&&!R.check({key:K,a:'sound',args:{id:'boom'}},K),'Soundboard: nur die 8 Knöpfe');
ok(R.check({key:K,a:'score',args:{pid:'p1',delta:-10}},K)&&!R.check({key:K,a:'score',args:{pid:'p1',delta:1e9}},K),'Punkte: sinnvolle Grenzen');
ok(R.check({key:K,a:'verdict',args:{pid:'p1',value:true}},K)&&!R.check({key:K,a:'verdict',args:{pid:'p1',value:'ja'}},K),'Prüfung ✓/✗');
// ---------- Lokal (Probelauf/gleicher Browser)
{const got=[];const h=await R.host({code:'LOC123',transport:'local',trial:true,onCommand:c=>got.push(c)});
 ok(h.mode==='local'&&/mode=local/.test(h.url)&&/trial=1/.test(h.url),'lokal: Link mit mode=local');
 let seen=null;const c=await R.client({code:'LOC123',mode:'local',key:h.key,onStatus:s=>{seen=s}});
 h.publish({v:1,step:{label:'▶ Frage öffnen'}});ok(seen&&seen.step.label==='▶ Frage öffnen','lokal: Status kommt am Handy an');
 c.send('next');c.send('sound',{id:'applaus'});await tick(5);
 ok(got.map(x=>x.a).join()==='next,sound'&&got[1].args.id==='applaus','lokal: Befehle kommen am Laptop an');
 let err='';try{await R.client({code:'LOC123',mode:'local',key:'x'.repeat(16)})}catch(e){err=e.message}
 ok(/Online-Raum/.test(err),'lokal: anderer Schlüssel/Browser → Hinweis „Online-Raum starten“');
 h.stop();c.close();}
// ---------- Online (Firebase-Attrappe: host/ nur für ownerUid)
{const tree={rooms:{ONL123:{meta:{ownerUid:'mod1'},host:{}}}};const subs=[];
 const get=p=>p.split('/').filter(Boolean).reduce((o,k)=>o==null?undefined:o[k],tree);
 const set=(p,v)=>{const ks=p.split('/').filter(Boolean);let o=tree;for(const k of ks.slice(0,-1))o=o[k]=o[k]||{};if(v==null)delete o[ks.at(-1)];else o[ks.at(-1)]=JSON.parse(JSON.stringify(v));subs.forEach(s=>s())};
 const mkDb=uid=>{const guard=p=>{if(/\/host(\/|$)/.test(p)&&get(p.split('/host')[0]+'/meta/ownerUid')!==uid){const e=new Error('permission_denied');e.code='PERMISSION_DENIED';throw e}};let n=0;
  return {ref:(db,p)=>({p}),get:async r=>{guard(r.p);const v=get(r.p);return{val:()=>v??null,exists:()=>v!=null}},set:async(r,v)=>{guard(r.p);set(r.p,v)},remove:async r=>{guard(r.p);set(r.p,null)},
   push:async(r,v)=>{guard(r.p);const id='c'+(++n)+uid;set(r.p+'/'+id,v);return{key:id}},
   onValue:(r,cb)=>{guard(r.p);const f=()=>cb({val:()=>get(r.p)??null});subs.push(f);f();return()=>subs.splice(subs.indexOf(f),1)},
   onChildAdded:(r,cb)=>{guard(r.p);const done=new Set();const f=()=>{const o=get(r.p)||{};for(const k of Object.keys(o))if(!done.has(k)){done.add(k);cb({key:k,val:()=>o[k],ref:{p:r.p+'/'+k}})}};subs.push(f);f();return()=>subs.splice(subs.indexOf(f),1)}}};
 const got=[];const engine={code:'ONL123',db:{},modules:{database:mkDb('mod1')},context:{serverOffset:0}};
 const h=await R.host({code:'ONL123',transport:'online',engine,onCommand:c=>got.push(c)});
 ok(typeof get('rooms/ONL123/host/remote/key')==='string'&&get('rooms/ONL123/host/remote/key')===h.key,'online: Schlüssel liegt unter host/remote (nur Moderator-Konto)');
 const fb=user=>({ready:async()=>({auth:{currentUser:user},modules:{database:mkDb(user?.uid)},db:{},serverOffset:0}),friendlyError:e=>e.message});
 ctx.JHQuizFirebase=fb({uid:'mod1',isAnonymous:false});let seen=null;
 const c=await R.client({code:'onl123',mode:'online',key:h.key,onStatus:s=>{seen=s}});
 h.publish({v:1,answered:5,players:6});await tick(300);ok(seen&&seen.answered===5&&seen.players===6,'online: „5 von 6“ kommt am Handy an');
 await c.send('pause');await c.send('add-time');await tick(5);
 ok(got.map(x=>x.a).join()==='pause,add-time','online: Befehle kommen am Laptop an');
 ok(Object.keys(get('rooms/ONL123/host/remote/cmd')||{}).length===0,'online: ausgeführte Befehle werden gelöscht');
 let err='';ctx.JHQuizFirebase=fb({uid:'spieler9',isAnonymous:false});try{await R.client({code:'ONL123',mode:'online',key:h.key})}catch(e){err=e.message}
 ok(/anderen Moderator-Konto/.test(err),'online: anderes Konto (z. B. Spieler) → abgelehnt');
 err='';ctx.JHQuizFirebase=fb({uid:'anon',isAnonymous:true});try{await R.client({code:'ONL123',mode:'online',key:h.key})}catch(e){err=e.message}
 ok(/anmelden/.test(err),'online: Gast ohne Konto → abgelehnt');
 err='';ctx.JHQuizFirebase=fb({uid:'mod1',isAnonymous:false});try{await R.client({code:'ONL123',mode:'online',key:'z'.repeat(16)})}catch(e){err=e.message}
 ok(/abgelaufen/.test(err),'online: falscher Schlüssel → „Link abgelaufen“');
 h.stop();c.close();}
// ---------- Soundboard
ok(SB.ITEMS.length===8&&SB.ITEMS.map(i=>i.id).join()==='applaus,trommel,tusch,falsch,richtig,spannung,lachen,fanfare','8 Knöpfe in der gewünschten Reihenfolge');
ok(SB.ITEMS.map(i=>i.key).join('')==='12345678'&&SB.byKey('3').id==='tusch','Tastenkürzel 1–8');
ok(SB.BUILTIN.length===8&&SB.ITEMS.every(i=>SB.BUILTIN.includes(i.id)),'jeder Knopf hat einen eingebauten Klang (Web Audio)');
ok(SB.resolve('applaus',{id:'casino',soundboard:{applaus:'chips'}}).kind==='extra','Design-Klang: Casino → Chips statt Applaus');
ok(SB.resolve('tusch',{id:'casino',soundboard:{}}).name==='tusch','fehlt der Eintrag → Standard-Klang');
ok(SB.resolve('tusch',{id:'x',soundboard:{tusch:'sounds/tusch.mp3'}}).url==='./designs/x/sounds/tusch.mp3'&&SB.resolve('tusch',{id:'x',soundboard:{tusch:'../../geheim.mp3'}}).kind==='builtin','Datei im Design-Paket, keine Pfade nach außen');
const man=JSON.parse(read('designs/casino/manifest.json'));ok(D.normalizeManifest(man,'casino').soundboard.applaus==='chips','Casino-Manifest: Feld „soundboard“');
ok(SB.play('applaus')==='audio'||SB.play('applaus')===true,'abspielen ohne Audio-Gerät stürzt nicht ab');
SB.setMuted(true);ok(SB.play('tusch')==='muted','stumm geschaltet → kein Ton');SB.setMuted(false);
SB.setEnabled(false);ok(SB.play('tusch')==='off','in ⚙️ ausgeschaltet → kein Ton');SB.setEnabled(true);
ok(SB.setVolume(150)===100&&SB.setVolume(-5)===0&&SB.setVolume(40)===40,'Lautstärke 0–100');
// ---------- Einbindung
const mv=read('js/views/moderator-view.js'),mh=read('moderator.html'),fh=read('fernbedienung.html'),rv=read('js/views/remote-view.js'),st=read('js/core/settings.js');
ok(mh.includes('id="btn-remote"')&&mh.includes('📱 Fernbedienung')&&mh.includes('id="soundboard-bar"')&&mh.includes('id="btn-addtime"'),'Moderator: Knopf Fernbedienung, Soundboard-Leiste, +30 Sek.');
ok(mh.includes('soundboard.js')&&mh.includes('remote-link.js'),'Moderator lädt Soundboard + Fernbedienung');
ok(mv.includes('function runRemote')&&mv.includes("case 'next': doStep()")&&mv.includes("case 'undo'")&&mv.includes("case 'add-time'")&&mv.includes('SylasphereJoin?.svg'),'Moderator führt Befehle mit denselben Funktionen aus, QR-Code im Dialog');
ok(fh.includes('data-gate-page="remote"')&&fh.includes('moderator-gate.js')&&fh.includes('data-brand="sylasphere"'),'Fernbedienung: Anmeldung mit Moderator-Konto, ruhige Marke');
ok(rv.includes('keepAwake(true)')&&rv.includes('data-cmd="next"')&&rv.includes('Lösung (nur du)')&&rv.includes('haben geantwortet'),'Fernbedienung: Wake Lock, Weiter, Lösung, „x von y haben geantwortet“');
ok(/\.rc-act\{min-height:56px/.test(read('css/ui.css'))&&/\.rc-mini\{min-width:56px;min-height:56px/.test(read('css/ui.css')),'Tippflächen ≥ 56 px');
ok(st.includes('data-sb-on')&&st.includes('Soundboard'),'⚙️: Soundboard an/aus + Lautstärke');
const fr=read('firebase-database.rules.json');ok(!/remote/.test(fr),'keine Änderung an den Firebase-Regeln (Pfad host/ reicht)');
for(const E of ['session-engine','online-session-engine'])ok(read(`js/core/${E}.js`).includes('addTime('),`${E}: +30 Sek. (addTime)`);
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
