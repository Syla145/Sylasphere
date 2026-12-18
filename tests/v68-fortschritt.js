// v68: Fortschrittsanzeige – Quiz.progress (Kern), Standard-Linie + „Runde x/y“, Gameday (Ball), Casino (Chips), Winterzauber (Lichter)
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(__dirname,'..');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,URL,URLSearchParams,localStorage:new Store(),sessionStorage:new Store(),setTimeout,clearTimeout,
 fetch:async()=>({ok:false,json:async()=>null}),location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false,addEventListener(){}})};
base.document={addEventListener(){},querySelectorAll(){return[]},querySelector(){return null},getElementById(){return null},createElement(){return{style:{},setAttribute(){},appendChild(){}}},readyState:'complete',documentElement:{setAttribute(){},removeAttribute(){},getAttribute(){return null},hasAttribute(){return false},style:{setProperty(){}},dataset:{},classList:{add(){},remove(){},toggle(){},contains(){return false}}},body:{classList:{add(){},remove(){},toggle(){},contains(){return false}},dataset:{},appendChild(){}},head:{appendChild(){}}};
base.window=base;base.addEventListener=()=>{};base.MutationObserver=class{observe(){}};
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.window.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));
load('js/core/quiz-utils.js');load('js/core/designs.js');
const Q=ctx.window.SchmobinQuiz,D=ctx.window.SylasphereDesigns;

// ---------- 1. Kern: Quiz.progress
ok(typeof Q.progress==='function','Quiz.progress vorhanden');
const quiz={quiz:{rounds:[{title:'A',questions:[{id:'a1'},{id:'a2',practice:true}]},{title:'Brett',format:'board',questions:[{id:'b1'},{id:'b2'},{id:'b3'},{id:'b4'}]},{title:'Finale',questions:[{id:'f1'}]}]}};
const S=(o)=>Object.assign({quiz,status:'playing',currentRoundIndex:0,currentQuestionIndex:0,scoredQuestionIds:[]},o);
let p=Q.progress(S({status:'lobby'}));ok(p.value===0&&p.total===7&&p.round===0&&p.label==='','Lobby: 0, keine Runde');
p=Q.progress(S({}));ok(p.value===0&&p.round===1&&p.rounds===3&&p.label==='Runde 1/3','Anfang: Runde 1/3, 0 %');
p=Q.progress(S({scoredQuestionIds:['a1','a2']}));ok(Math.abs(p.value-2/7)<1e-9&&p.done===2,'Probefrage zählt mit (2/7)');
p=Q.progress(S({currentRoundIndex:1,scoredQuestionIds:['a1','a2','b1','b3']}));ok(Math.abs(p.value-4/7)<1e-9&&p.label==='Runde 2/3'&&Math.abs(p.roundStart-2/7)<1e-9&&p.prevRoundStart===0,'Brett-Felder zählen, Rundenanfang');
p=Q.progress(S({currentRoundIndex:2,scoredQuestionIds:['a1','a2','b1','b2','b3','b4','f1']}));ok(p.value===1&&p.percent===100&&Math.abs(p.prevRoundStart-2/7)<1e-9,'Finale aufgelöst = 100 %');
p=Q.progress(S({status:'finished',scoredQuestionIds:['a1']}));ok(p.value===1,'Spielende = 1 (auch wenn nicht alle Felder gespielt)');
p=Q.progress(S({scoredQuestionIds:['fremd','a1']}));ok(p.done===1,'fremde Ids zählen nicht');
ok(Q.progress(null).value===0&&Q.progress({}).label==='','robust ohne Zustand');
ok(Q.progress({status:'playing',quiz:{rounds:[{questions:[{id:'x'}]}]},scoredQuestionIds:['x'],currentRoundIndex:9}).label==='Runde 1/1','Runden-Index wird begrenzt');

// ---------- 2. Design-Schnittstelle
ok(D.SCREENS.includes('progress'),'Bildschirm „progress“ im Register');
D.registerScreen('testdesign','progress',()=>({html:'<b>x</b>',header:'Ball an der 7'}));
const out=D.screen('progress',{},'testdesign');ok(out&&out.header==='Ball an der 7'&&out.html==='<b>x</b>','screen() reicht header durch');
D.registerScreen('testdesign2','progress',()=>'<i></i>');ok(D.screen('progress',{},'testdesign2').header===null,'ohne header → Standard-Text');

// ---------- 3. Beamer: Standard-Linie + Runde
const z=read('zuschauer.html'),sv=read('js/views/spectator-view.js'),ui=read('css/ui.css');
ok(/id="beamer-round"/.test(z)&&/id="beamer-progressline"[^>]*role="progressbar"/.test(z)&&/id="beamer-progress-design"/.test(z),'zuschauer.html: Runde, Linie, Design-Ablage');
ok(z.indexOf('beamer-progressline')>z.indexOf('id="beamer-top"')&&z.indexOf('beamer-progressline')<z.indexOf('id="beamer-grid"'),'Linie liegt zwischen Kopfzeile und Inhalt (im Fluss, nie über Text)');
ok(/function renderProgress/.test(sv)&&/--quiz-progress/.test(sv)&&/Quiz\.progress/.test(sv),'spectator-view setzt --quiz-progress');
ok(/paint\(el, name, Object\.assign\(\{ state, transport, progress \}/.test(sv)&&/\{ progress, reveal: resolved/.test(sv),'Bildschirme und Szenen bekommen den Fortschritt als Wert');
ok(/\.beamer-progressline\{[^}]*height:4px/.test(ui)&&/\.beamer-progressline i\{[^}]*background:var\(--accent\)/.test(ui),'Standard: 4 px Linie in Akzentfarbe');
ok(/html\[data-motion="reduced"\] \.beamer-progressline i\{transition:none\}/.test(ui),'Ruhig: Linie springt');
ok(!/position:absolute/.test(ui.slice(ui.indexOf('v68: Fortschrittsanzeige'))),'Standard-Anzeige ohne absolute Lage');

// ---------- 4. Show-Designs
load('designs/gameday/scenes/gameday.js');load('designs/casino/scenes/casino.js');load('designs/winterzauber/scenes/winterzauber.js');
const G=ctx.window.SylasphereGameday,C=ctx.window.SylasphereCasino,W=ctx.window.SylasphereWinterzauber;
ok(G.yard({value:.4})===40&&G.yard({value:0})===0&&G.yard({value:1})===100&&G.yard(null)===0,'Gameday: Yard-Zahl 0–100');
ok(D.screen('progress',{progress:{value:.4}},'gameday').header==='Ball an der 40','Gameday: „Ball an der 40“ in der Kopfzeile');
let k=G.kickPos({value:.5,prevRoundStart:.25},3);ok(k.from===25&&k.to===50,'Gameday: Ball rollt vom alten zum neuen Stand');
k=G.kickPos({value:.1,prevRoundStart:.3},2);ok(k.from<=k.to,'Gameday: nie rückwärts');ok(G.kickPos({value:.2},1).from===0,'Gameday: erstes Quarter startet links');
const gcss=read('designs/gameday/scenes/gameday.css');ok(/offset-distance:var\(--to/.test(gcss)&&/@keyframes gd-kickoff\{from\{offset-distance:var\(--from/.test(gcss)&&/reduced"\] \.gd-kick-ball/.test(gcss),'Gameday: Ball per --from/--to, ruhig ohne Bewegung');
ok(C.chipCount({value:0})===0&&C.chipCount({value:.55})===6&&C.chipCount({value:1})===10&&C.chipCount({value:3})===10,'Casino: 0–10 Chips');
const cs=D.screen('progress',{progress:{value:.3}},'casino');ok(cs&&(cs.html.match(/cz-pchip/g)||[]).length===3&&cs.header===null,'Casino: Chip-Stapel, Runde bleibt');
const ccss=read('designs/casino/scenes/casino.css');ok(/reduced"\] \.cz-pchip\.is-top\{animation:none\}/.test(ccss),'Casino: ruhig ohne Fallen');
ok(W.litBulbs({value:0})===0&&W.litBulbs({value:.5})===16&&W.litBulbs({value:1})===32,'Winterzauber: Lichter 0–32');
ok((W.garlandSVG().match(/class="wz-bulb"/g)||[]).length===32,'Winterzauber: 32 Lichter in der Girlande');
ok(D.screen('progress',{progress:{value:.5}},'winterzauber')!==null,'Winterzauber: eigene Variante (Standard-Linie aus)');
const kcss=read('designs/winterzauber/kulisse.css');ok(/--on:clamp\(0,calc\(var\(--quiz-progress,1\) \* 32 - var\(--i\)\),1\)/.test(kcss)&&/reduced"\] \.wz-garland \.wz-bulb ellipse/.test(kcss),'Winterzauber: Lichter links→rechts, ohne Wert alle an, ruhig ohne Übergang');
ok(D.screen('progress',{progress:{value:.5}},'neon')===null,'normales Design: Standard-Anzeige');

// ---------- 5. Version
ok(/APP_VERSION = 'v(6[8-9]|[7-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v68 – '),'Version + Changelog');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
