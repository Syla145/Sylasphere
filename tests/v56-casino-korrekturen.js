// v56: Korrekturen aus der Testrunde (Casino + Spielmodi) – Wavelength-Schilder, Lückentext, Hinweis-Kaskade, Buzzer,
// Knapp daneben (Tabelle + Auflösungs-Reihenfolge), Themen-Brett (Mitraten aus), Neu-Karte in der Intro-Karte
const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto').webcrypto;
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,localStorage:new Store(),sessionStorage:new Store(),setInterval:()=>0,clearInterval:()=>{},setTimeout:()=>0,clearTimeout:()=>{},document:{addEventListener(){},querySelectorAll(){return[]},querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){},classList:{add(){}}}},location:{search:'',href:'http://x/'},URLSearchParams};
base.window=base;base.addEventListener=()=>{};base.removeEventListener=()=>{};base.BroadcastChannel=class{postMessage(){}close(){}addEventListener(){}};base.matchMedia=()=>({matches:false,addEventListener(){}});
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));
load('js/core/quiz-utils.js');load('js/core/quiz-validator.js');load('js/core/designs.js');load('designs/casino/scenes/modes.js');
const Q=ctx.SchmobinQuiz,Kit=ctx.SylasphereTypeKit,CM=ctx.SylasphereCasinoModes;

// ---------- 1. Wavelength (Casino): Linien über den Rahmen, Schilder überlappen nie
{const L=CM.wavelengthLayout,G=CM.WL_GEO;ok(typeof L==='function'&&G&&G.laneStart>G.rim,'Layout-Funktion vorhanden, Linien enden außerhalb des Rahmens');
 const rnd=(()=>{let x=7;return()=>{x=(x*16807)%2147483647;return x/2147483647}})();
 for(const n of [6,13]){
   const marks=Array.from({length:n},(_,i)=>({id:'p'+i,name:i%4?'Spieler '+i:'Bernadette-Sophie Langenhaus',v:65+rnd()*25,p:i%3?3:0}));
   const out=L(marks);const boxes=out.map(o=>({x:o.lx-G.boxW/2,y:o.ly-o.h/2,w:G.boxW,h:o.h}));
   let clash=0;for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const a=boxes[i],b=boxes[j];if(Math.min(a.x+a.w,b.x+b.w)>Math.max(a.x,b.x)&&Math.min(a.y+a.h,b.y+b.h)>Math.max(a.y,b.y))clash++;}
   ok(out.length===n&&out.every(o=>o.r>G.rim),`${n} Spieler: alle Linien länger als der Rahmen`);
   ok(clash===0,`${n} Spieler (gehäuft 65–90 %): keine Schilder überlappen (${clash})`);
   const lens=out.map(o=>o.r);ok(new Set(lens).size>1,`${n} Spieler: Linien unterschiedlich lang`);}
 const mjs=read('designs/casino/scenes/modes.js');ok(mjs.includes('czm-wl-zone')&&mjs.includes("wedge(x, y, outer)"),'Lösungs-Keil reicht über den Rahmen hinaus');
 ok(/czm-wl-tag[^"]*is-hit|is-hit' : ' is-miss'/.test(mjs)&&mjs.includes("'daneben · 0'"),'Schild: Treffer grün, daneben grau mit 0');}
// ---------- 2. Lückentext
{const m2=read('designs/casino/scenes/modes2.js');ok(!m2.includes('Der Moderator hat die Antworten geprüft'),'Casino: kein Feld „Der Moderator hat … geprüft“');
 const c2=read('designs/casino/scenes/modes2.css');ok(/\.gap-blank\.is-solution\{[^}]*height:auto[^}]*color:#1a1208/.test(c2),'Casino: Lösung golden IN der Lücke, kein roter Rest');
 ok(/\.gap-blank\.is-solution\{[^}]*var\(--warning\)/.test(read('css/main.css')),'Standard: Lösung golden hervorgehoben');
 ok(read('css/ui.css').includes('#spectator-question:has(.gap-blank.is-solution){flex:none'),'Lösung und Antworten rücken nach oben');}
// ---------- 3. Hinweis-Kaskade: Lösung im Casino sichtbar
{const c2=read('designs/casino/scenes/modes2.css');ok(/czm-dress--clue-cascade \.stage-result\{display:grid/.test(c2)&&c2.includes('.czm-dress .stage-solution{'),'Casino: Lösung als aufgedeckte Karte + Liste wer wann richtig/falsch');}
// ---------- 4. Buzzer mittig
{const c=read('designs/casino/scenes/modes.css');ok(/#submit-answer:not\(\[hidden\]\)::after\{content:"BUZZ!";position:absolute;inset:0;display:flex;align-items:center;justify-content:center/.test(c)&&!/78vw/.test(c),'BUZZ! exakt mittig (absolut, flex), ohne direktes vw');}
// ---------- 5. Knapp daneben
{const P=Kit.PicksUI;const q={id:'n',type:'near-miss',targets:[{text:'a',value:5}],list:[]};
 const game={order:['a','b','c'],picks:{a:[{round:0,text:'X',value:9}],b:[],c:[{round:0,text:'Y',value:5}]},phase:'done',round:1,active:'',waiting:[]};
 const players=[{id:'a',name:'Anna',avatar:'🦊'},{id:'b',name:'Bernadette-Sophie Langenhaus',avatar:'🐼'},{id:'c',name:'Clara',avatar:'🐸'}];
 const hid=P.table(q,game,players,{rowLabel:r=>'Z'+r,hidden:true,footer:{label:'Abstand',cell:()=>'1'}});
 ok(!hid.includes('…')&&!hid.includes('🔒')&&!hid.includes('bei der Auflösung')&&(hid.match(/picks-q">\?/g)||[]).length>=4,'verdeckt/leer: nur „?“');
 ok(hid.includes('Bernadette-Sophie Langenhaus')&&/picks-head/.test(hid),'Kopf: voller Name, Avatar darüber');
 const order=P.revealOrder([{playerId:'a',distance:4},{playerId:'b',distance:Infinity},{playerId:'c',distance:0}]);
 ok(order.join()==='b,a,c','Auflösung: unvollständig/größter Abstand zuerst, Gewinner zuletzt');
 const rev=P.table(q,game,players,{rowLabel:r=>'Z'+r,order,winners:['c']});
 ok(rev.indexOf('Bernadette')<rev.indexOf('Anna')&&rev.indexOf('Anna')<rev.indexOf('Clara')&&/is-staged-reveal/.test(rev)&&/--col:2/.test(rev)&&/is-winner/.test(rev),'Tabelle: Spalte für Spalte, Gewinner zuletzt hervorgehoben');
 ok(/picks-name\{display:block;max-width:none;overflow-wrap:normal;word-break:normal/.test(read('css/ui.css')),'Namen brechen nur an Wortgrenzen');}
// ---------- 6. Themen-Brett: Mitraten standardmäßig aus
{const r=Q.normalizeQuiz({quiz:{title:'t',rounds:[{format:'board',board:{coGuess:true},questions:[]}]}}).quiz.rounds[0];
 ok(r.board.othersGuess===false,'Standard: Mitraten aus (altes coGuess wird ignoriert)');
 const r2=Q.normalizeQuiz({quiz:{title:'t',rounds:[{format:'board',board:{othersGuess:true},questions:[]}]}}).quiz.rounds[0];ok(r2.board.othersGuess===true,'Einstellung „Andere dürfen ohne Punkte mitraten“');
 ok(read('js/editor/editor.js').includes('Andere dürfen ohne Punkte mitraten'),'Editor-Schalter');
 const pv=read('js/views/player-view.js');ok(pv.includes('function watchingOnly')&&pv.includes('ist dran – schau zu')&&/if \(watchingOnly\(current\.question\)\) return; \/\/ v56: beim Themen-Brett/.test(pv),'Handy: „… ist dran – schau zu“, keine Eingabe/kein Speichern');}
// ---------- 7. Neu-Karte in der Intro-Karte
{const sv=read('js/views/spectator-view.js');ok(sv.includes("querySelector('.round-intro, .cz-intro, .cz-deal")&&sv.includes('host.prepend(box)'),'Neu-Karte sitzt oben in der Intro-Karte');}
ok(/APP_VERSION = 'v(5[6-9]|[6-9]\d)'/.test(read('js/core/app.js')),'Version ab v56');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
