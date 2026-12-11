// v55: Korrekturen aus der Testrunde – Neu-Karte oben, Handy-Kopf, Favicon, „keine Antwort“ zählt falsch, Zwischenstand mit allen,
// kein Runden-Multiplikator, Grid-Bonus, Wavelength-Zonenpunkte, Hotspot-Liste, Schlangen-Reihenfolge, Podest, Namen nie abgekürzt
const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto').webcrypto;
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,localStorage:new Store(),sessionStorage:new Store(),setInterval:()=>0,clearInterval:()=>{},setTimeout:()=>0,clearTimeout:()=>{},document:{addEventListener(){},querySelectorAll(){return[]},querySelector:()=>null,documentElement:{setAttribute(){},removeAttribute(){},classList:{add(){}}}},location:{search:'',href:'http://x/'},URLSearchParams};
base.window=base;base.addEventListener=()=>{};base.removeEventListener=()=>{};base.BroadcastChannel=class{postMessage(){}close(){}addEventListener(){}};base.matchMedia=()=>({matches:false,addEventListener(){}});
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));
load('js/core/quiz-utils.js');load('js/core/quiz-validator.js');load('js/core/session-engine.js');load('js/core/standings.js');load('js/core/big-reveal.js');load('js/core/designs.js');load('designs/casino/scenes/casino.js');load('designs/casino/scenes/modes.js');
const Q=ctx.SchmobinQuiz,Kit=ctx.SylasphereTypeKit,St=ctx.SylasphereStandings,BR=ctx.SylasphereBigReveal,WL=ctx.SylasphereWavelength,Casino=ctx.SylasphereCasino,CM=ctx.SylasphereCasinoModes,Local=ctx.SchmobinSession;
const css=read('css/main.css')+read('css/ui.css'),czcss=read('designs/casino/scenes/casino.css');

// ---------- 1. Neu-Karte oben im freien Bereich
{const sv=read('js/views/spectator-view.js');const rule=css.match(/\.beamer-mode-card\{[^}]*\}/)?.[0]||'';
 ok(/position:relative/.test(rule)&&!/position:fixed/.test(rule)&&sv.includes("getElementById('beamer-top')")&&/top\.after\(box\)/.test(sv),'Neu-Karte: im Fluss oben unter der Kopfzeile, kein Overlay');}
// ---------- 2. Handy-Kopfzeile scrollt mit
{const rule=read('css/main.css').match(/\.player-topbar\{[^}]*\}/)?.[0]||'';ok(/position:relative/.test(rule)&&!/sticky|fixed/.test(rule),'Handy-Kopfzeile nicht fixiert');}
// ---------- 3. Favicon/Icons
{const pages=fs.readdirSync(root).filter(f=>f.endsWith('.html'));
 ok(pages.length>=10&&pages.every(f=>{const h=read(f);return h.includes('href="./assets/brand/mark.svg"')&&h.includes('apple-touch-icon.png')}),'alle Seiten: Favicon = SY-Logo + Apple-Touch-Icon');
 const man=JSON.parse(read('manifest.json'));ok(man.icons.some(i=>i.sizes==='512x512'&&i.src.includes('brand'))&&man.icons.some(i=>/maskable/.test(i.purpose||''))&&man.icons.every(i=>fs.existsSync(path.join(root,i.src))),'Manifest-Icons vorhanden');}
// ---------- 4. Keine Antwort zählt als falsch
{const mc={id:'q',type:'multiple-choice',text:'?',options:[{id:'a',text:'A'},{id:'b',text:'B'}],correctAnswer:'b'};
 const players=['a','b','c','d','e','f'].map((id,i)=>({id,name:'P'+i,avatar:'🙂',score:0}));
 const ents=['a','b','c','d','e'].map(id=>({playerId:id,name:id,choice:'b',correct:true,points:100}));
 const m=BR.model(mc,{result:{entries:ents},counts:{a:0,b:5},players});
 ok(m.rate===83&&m.sub==='5 von 6 richtig'&&m.missing.length===1&&m.missing[0].id==='f','83 % · 5 von 6 richtig, einer ohne Antwort');
 ok(BR.beamerHTML(mc,{result:{entries:ents},counts:{a:0,b:5},players}).includes('Keine Antwort'),'Beamer: Zeile „Keine Antwort“');
 const cm=CM.choiceModel(mc,{result:{entries:ents},counts:{a:0,b:5},players,reveal:true});ok(cm.total===6&&cm.missing.length===1,'Casino: Spieler ohne Antwort zählen mit');}
// ---------- 5. Zwischenstand: Top 3 groß, alle übrigen kompakt
{const players=Array.from({length:13},(_,i)=>({id:'p'+i,name:i===4?'Bernadette-Sophie von Hohenzollern':'P'+i,avatar:'🙂',score:i*10}));
 const s={quiz:{quiz:{rounds:[{id:'r1',title:'R1',questions:[{id:'q1'}]},{id:'r2',title:'R2',questions:[{id:'q2'}]}]}},players,currentRoundIndex:0,roundSummaries:[],standings:{roundId:'r1'}};
 const v=St.view(s);const h=St.beamerHTML(v);
 ok((h.match(/class="standings-row/g)||[]).length===3&&(h.match(/standings-small"/g)||[]).length===10&&!/weitere/.test(h),'13 Spieler: 3 groß + 10 kompakt, kein „+n weitere“');
 ok(/--cols:2/.test(h)&&h.includes('Bernadette-Sophie von Hohenzollern'),'zweispaltig, voller Name');
 const ph=St.phoneHTML(v,'p0');ok(players.every(p=>ph.includes(p.name)),'Handy: alle Spieler');
 const tm=Casino.towersModel?Casino.towersModel(v):null;ok(!tm||(tm.towers.length===3&&tm.rest.length===10&&!tm.more),'Casino: Top 3 als Türme, Rest kompakt');}
// ---------- 6. Runden-Multiplikator entfernt
{const n=Q.normalizeQuiz({quiz:{title:'t',rounds:[{pointsMultiplier:2,questions:[{id:'x',type:'true-false',text:'?',category:'c',points:100,correctAnswer:'true'}]}]}}).quiz;
 ok(!('pointsMultiplier' in n.rounds[0]),'alter Multiplikator wird entfernt');
 const e=Local.create({quiz:{title:'t',rounds:[{pointsMultiplier:3,questions:[{id:'x',type:'true-false',text:'?',category:'c',points:100,correctAnswer:'true'}]}]}});const a=e.joinPlayer('Anna','🦊');e.startGame();e.startQuestion();e.submitAnswer(a,true);e.lockQuestion();e.resolveQuestion();
 ok(e.load().players[0].score===100,'Engine rechnet ohne Multiplikator');
 ok(!read('js/editor/editor.js').includes("'Punkte-Multiplikator'"),'Editor: kein Multiplikator-Feld mehr');}
// ---------- 7. Grid: Punkte je Feld + einstellbarer Bonus
{const g=Q.normalizeQuiz({quiz:{title:'t',rounds:[{questions:[{id:'g',type:'grid',text:'x',category:'c',points:20,bonus:50}]}]}}).quiz.rounds[0].questions[0];
 ok(g.bonus===50&&Q.pointsLabel(g)==='20 P je richtigem Feld · +50 Bonus für volles Grid','Grid: Chip mit Feldpunkten und Bonus');
 ok(read('js/question-types/types/grid.js').includes('Bonus für ein komplett richtiges Grid'),'Grid: Bonus im Editor einstellbar');}
// ---------- 8. Wavelength: feste Zonenpunkte
{const w=Q.normalizeQuiz({quiz:{title:'t',rounds:[{questions:[{id:'w',type:'wavelength',text:'x',category:'c',clue:'y',target:50,points:100}]}]}}).quiz.rounds[0].questions[0];
 const sc=v=>Q.scoreAnswer(w,{v},1,null,'p');
 ok(sc(51).points===200&&sc(55).points===100&&sc(59).points===50&&sc(70).points===0,'Volltreffer 200, Nah dran 100, Grob 50, außerhalb 0');
 ok(sc(55).detail==='Nah dran · 100 P','Detail „Nah dran · 100 P“');
 ok(WL.legendText(w)==='Volltreffer +200 · Nah dran +100 · Grob +50 · außerhalb 0','Legende mit echten Punkten');
 const own=Object.assign({},w,{zonePoints:[300,150,20]});ok(Q.scoreAnswer(own,{v:50},1).points===300&&Q.scoreAnswer(own,{v:58},1).points===20,'Zonenpunkte im Editor einstellbar');
 ok(ctx.SylasphereTypes.get('wavelength').pointsField===false,'allgemeines Feld „Punkte“ entfällt');}
// ---------- 9. Hotspot: Getroffen/Daneben-Liste
{const h=Kit.hitListHTML([{playerId:'a',name:'Anna',mark:{x:1,y:1},correct:true,points:100},{playerId:'b',name:'Bernadette-Sophie',mark:{x:9,y:9},correct:false,points:0}],[{id:'a',name:'Anna',avatar:'🦊'},{id:'b',name:'Bernadette-Sophie',avatar:'🐼'}]);
 ok(/✓ Getroffen \(1\)/.test(h)&&/✗ Daneben \(1\)/.test(h)&&h.includes('🦊')&&h.includes('Bernadette-Sophie')&&h.includes('100 P'),'Liste „Getroffen“/„Daneben“ mit Avatar, Name, Punkten');
 ok(read('js/question-types/types/hotspot.js').includes('hitListHTML'),'Hotspot nutzt die Liste');}
// ---------- 10. Nenn-Spiele: Schlange + Sperrliste je Runde
{const nm=Q.normalizeQuiz({quiz:{title:'t',rounds:[{questions:[{id:'n',type:'near-miss',text:'x',category:'c',targets:[{text:'a',value:1},{text:'b',value:2},{text:'c',value:3}],list:[{name:'Alpha',value:1},{name:'Beta',value:2}]}]}]}}).quiz.rounds[0].questions[0];
 ok(nm.dupScope==='round','Standard: doppelt verboten innerhalb einer Runde');
 const G=Q.gameOf(nm);let g=G.start(nm,['a','b','c'],0,()=>0.5);const r1=g.roundOrder.slice();
 const say=(g,id,t)=>G.input(g,nm,id,{turn:g.turn,round:g.round,text:t});
 g=say(g,g.active,'Alpha');g=say(g,g.active,'Beta');const blocked=say(g,g.active,'Alpha');ok(blocked.note.reason==='used','in derselben Runde gesperrt');
 g=say(g,g.active,'Gamma');ok(g.round===1&&g.roundOrder.join()===r1.slice().reverse().join()&&g.active===r1[2],'Runde 2 umgekehrt – wer zuletzt dran war, fängt an');
 g=say(g,g.active,'Alpha');ok(g.note.reason==='ok','Runde 2: Sperrliste geleert');
 g=say(g,g.active,'X');g=say(g,g.active,'Y');ok(g.round===2&&g.roundOrder.join()===r1.join(),'Runde 3 wieder wie Runde 1');
 const whole=Object.assign({},nm,{dupScope:'game'});let h=G.start(whole,['a','b'],0,()=>0.5);h=G.input(h,whole,h.active,{turn:h.turn,round:h.round,text:'Alpha'});h=G.input(h,whole,h.active,{turn:h.turn,round:h.round,text:'Beta'});h=G.input(h,whole,h.active,{turn:h.turn,round:h.round,text:'Alpha'});
 ok(h.note.reason==='used','„im ganzen Spiel“: auch in Runde 2 gesperrt');
 const o=Kit.PicksUI.orderHTML(G.normalize(G.start(nm,['a','b','c'],0,()=>0.5)),[{id:'a',name:'Anna',avatar:'🦊'},{id:'b',name:'Ben',avatar:'🐼'},{id:'c',name:'Clara',avatar:'🐸'}]);
 ok(/is-active/.test(o)&&/als Nächstes/.test(o)&&/Runde 1/.test(o),'Reihenfolge sichtbar: dran + als Nächstes');
 const ts=ctx.SylasphereTypes.get('target-sum');const tq={id:'t',type:'target-sum',text:'x',category:'c'};ts.normalize(tq);ok(tq.dupScope==='round','Zielsumme: gleiche Einstellung');}
// ---------- 11. Podest mit echten Stufenhöhen
{const h=n=>Number((css.match(new RegExp(`\\.podium \\.podium-place--${n}\\{--step:(\\d+)px`))||[])[1]||0);
 ok(h(1)>h(2)&&h(2)>h(3)&&h(3)>0,'Standard-Podest: 1 > 2 > 3');
 const ch=n=>Number((czcss.match(new RegExp(`\\.cz-podium-place\\.is-${n} \\.cz-podium-block\\{[^}]*height:(\\d+)px`))||[])[1]||0);
 ok(ch(1)>ch(2)&&ch(2)>ch(3)&&ch(3)>0,'Casino-Podest: 1 > 2 > 3');}
// ---------- 12. Namen nie abgekürzt
{const nameSel=['podium-place strong','standings-name b','standings-small-name','picks-name','duel-name','reaction-name','present-pin small','cz-rest-name'];
 const bad=nameSel.filter(sel=>{const re=new RegExp(`\\.${sel.replace(/ /g,' \\.?').replace('.?','')}[^{]*\\{[^}]*(text-overflow:ellipsis|line-clamp)`);return re.test(css+czcss)});
 ok(!bad.length,'keine ellipsis/line-clamp an Namen: '+bad.join(', '));
 ok(!/slice\(0, *\d+\)\s*\+\s*'…'/.test(read('designs/casino/scenes/modes2.js'))&&!read('designs/casino/scenes/modes2.js').includes("' …' : ''"),'Casino-Seitenkarten kürzen keine Namen');}
// ---------- Editor-Fehler: passender Hinweis bei der Bild-Enthüllung
{const adv=Kit.mediaAdvice('https://example.com/bild.jpg','image',{needsCors:true});ok(adv.some(a=>/Bild-Enthüllung/.test(a.text))&&!adv.some(a=>/Song/.test(a.text)),'Bild-Enthüllung: Bild-Hinweis statt Song-Hinweis');}
ok(read('js/core/app.js').includes("APP_VERSION = 'v55'"),'Version v55');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
