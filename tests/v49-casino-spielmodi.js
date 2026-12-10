// v49: Design-Revolution Phase C2 – Casino-Szenen Paket 2 (Spielmodi am Beamer und Handy)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({style:{},append(){},setAttribute(){}}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,head:{append(){}},scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false}),CSS:{escape:s=>s}};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/standings.js');load('js/question-types/kit.js');load('js/question-types/registry.js');
['multiple-choice','consensus','fight-list','time-duel','true-false','survey'].forEach(t=>load(`js/question-types/types/${t}.js`));
load('designs/casino/scenes/casino.js');load('designs/casino/scenes/modes.js');
const D=sb.SylasphereDesigns,M=sb.SylasphereCasinoModes,T=sb.SylasphereTypes;
// ---------- 1. Szenen registriert (Beamer + Handy)
const BEAMER=['multiple-choice','image-quiz','audio-quiz','consensus','true-false','survey','buzzer','estimate','wavelength','time-duel','fight-list'];
BEAMER.forEach(t=>ok(D.sceneFor(t,'beamer','casino'),`Beamer-Szene ${t}`));
ok(D.sceneFor('estimate','phone','casino')&&D.sceneFor('wavelength','phone','casino'),'Handy-Szenen: Schätzen (Feinknöpfe) + Wavelength (Rot/Schwarz, etwas links/rechts)');
ok(!D.sceneFor('multiple-choice','beamer','neon'),'andere Designs: bisherige Darstellung');
ok(D.sceneLive('true-false','casino')&&D.sceneLive('fight-list','casino')&&!D.sceneLive('audio-quiz','casino'),'nur Wahr/Falsch + Fight List zeichnen bei neuen Antworten neu (Audio läuft weiter)');
const man=JSON.parse(read('designs/casino/manifest.json'));ok(man.scenes.spielmodi==='scenes/modes.js'&&exists('designs/casino/scenes/modes.css'),'Manifest listet Spielmodus-Szenen');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>ok(/designs\/casino\/scenes\/modes\.js\?v=\d+/.test(read(f)),`${f}: modes.js eingebunden`));
ok(/designs\/casino\/scenes\/modes\.css/.test(read('css/themes/index.css')),'modes.css importiert');
// ---------- 2. Multiple Choice: Stimmen, Gewinner, Quote
const players=['a','b','c','d','e'].map((id,i)=>({id,name:id.toUpperCase(),avatar:'🦊',joinedAt:i}));
const mc={id:'q',type:'multiple-choice',text:'?',options:[{id:'a',text:'Sydney'},{id:'b',text:'Melbourne'},{id:'c',text:'Canberra'},{id:'d',text:'Perth'}],correctAnswer:'c'};
const entries=[['a','c'],['b','c'],['c','a'],['d','b'],['e','c']].map(([p,c])=>({playerId:p,name:p,choice:c,correct:c==='c'}));
const m=M.choiceModel(mc,{result:{entries},players},['c']);
ok(m.rows.map(r=>r.votes).join()==='1,1,3,0'&&m.rows[2].win&&m.percent===60,'MC: Chipstapel je Karte + 60 % lagen richtig');
ok(m.rows.map(r=>r.letter+r.suit).join(' ')==='A♠ B♥ C♦ D♣'&&m.rows[1].red&&m.rows[2].red&&!m.rows[0].red,'A–D = ♠♥♦♣, Rot für ♥♦ (nie Farbe allein)');
ok(m.rows[2].voters.length===3,'Avatare der Spieler an ihrer Karte');
// ---------- 3. Dilemma: Gleichstand = niemand bekommt Punkte (Spiellogik)
const dq={id:'k',type:'consensus',options:[{id:'x',text:'Kaffee'},{id:'y',text:'Schokolade'}]};
const def=T.get('consensus');
const tie=def.resolve(dq,{a:{answer:'x'},b:{answer:'x'},c:{answer:'y'},d:{answer:'y'}});
ok(tie.noMajority&&tie.tie&&!tie.winningOptionIds.length,'Dilemma 2:2 → keine Mehrheit');
ok(def.score(dq,'x',{base:100,result:tie}).points===0&&/Gleichstand/.test(def.score(dq,'x',{base:100,result:tie}).detail),'Dilemma Gleichstand → 0 Punkte für alle');
const maj=def.resolve(dq,{a:{answer:'x'},b:{answer:'x'},c:{answer:'y'}});ok(!maj.noMajority&&maj.winningOptionIds.join()==='x'&&def.score(dq,'x',{base:100,result:maj}).points===100,'Dilemma Mehrheit 2:1 → volle Punkte');
ok(/Gleichstand an der Spitze/.test(def.help.scoring),'Erklärung: Gleichstand = keine Punkte');
const dm=M.dilemmaModel(dq,{result:Object.assign({},tie,{entries:[{playerId:'a',choice:'x'},{playerId:'b',choice:'x'},{playerId:'c',choice:'y'},{playerId:'d',choice:'y'}]}),players});ok(dm.noMajority&&dm.tied,'Dilemma-Szene erkennt Gleichstand');
ok(/Gleichstand/.test(read('js/core/big-reveal.js')),'große Auflösung nennt Gleichstand');
// ---------- 4. Schätzfrage + Wavelength
const em=M.estimateModel({min:150,max:250,correctAnswer:206,unit:'Knochen'},{result:{entries:[{playerId:'a',name:'A',mark:204},{playerId:'b',name:'B',mark:205},{playerId:'c',name:'C',mark:230}]},players});
ok(em.targetFrac===0.56&&em.best.length===1&&em.best[0].name==='B'&&em.tips.find(t=>t.id==='a').lane!==em.tips.find(t=>t.id==='b').lane,'Schätzen: Lösung auf dem Rad, knappster Tipp, dichte Tipps auf eigener Bahn');
const wm=M.wavelengthModel({target:70,zones:[2,6,10],leftLabel:'kalt',rightLabel:'heiß',clue:'Kaffee'},{result:{entries:[{playerId:'a',name:'A',mark:{v:69,p:4}},{playerId:'b',name:'B',mark:{v:20,p:0}}]},players});
ok(wm.best.name==='A'&&wm.left==='kalt'&&wm.clue==='Kaffee','Wavelength: Zeiger + wer am nächsten lag');
const wjs=read('designs/casino/scenes/modes.js');ok(/segments\(24, 0, R\)/.test(wjs)&&!/is-green[^}]*wavelength/.test(wjs),'Wavelength-Kessel rot/schwarz ohne Grün und ohne Zahlen');
// ---------- 5. Audio-Quiz: Roulettekessel
const l=M.rouletteLanding(10,10+3*(360/M.POCKETS)+2);ok(l.pocket===3&&Math.abs(l.angle-(10+3*360/M.POCKETS))<1e-9,'Kugel bleibt in einem Fach liegen');
ok(/addEventListener\('play', start\)/.test(wjs)&&/addEventListener\('ended', stop\)/.test(wjs)&&/b -= speed \* 2\.2/.test(wjs),'Kessel dreht nur, solange Audio läuft; Kugel gegen die Drehrichtung');
// ---------- 6. Zeitduell: beliebig viele Spieler
const many=Array.from({length:14},(_,i)=>({id:'p'+i,name:'P'+i,avatar:'🦊'}));
const game={phase:'play',order:many.map(p=>p.id),active:'p13',clocks:Object.fromEntries(many.map(p=>[p.id,30000])),runningSince:1000,eliminated:['p0','p1'],pos:4};
const dmod=M.duelModel(game,many,6000);
ok(dmod.active.id==='p13'&&dmod.active.ms===25000&&dmod.next.id==='p2'&&dmod.then.id==='p3'&&dmod.alive===12&&dmod.total===14,'Zeitduell: Am Zug + Uhr, Als Nächstes (überspringt Ausgeschiedene), danach – 14 Spieler');
const two=M.duelModel({phase:'play',order:['a','b'],active:'a',clocks:{a:5000,b:9000},eliminated:[]},players,0);ok(two.next.id==='b'&&!two.then,'Zeitduell zu zweit');
ok(!M.duelModel(null,players).active,'Zeitduell vor dem Start');
ok(M.fmtClock(14000)==='0:14'&&M.fmtClock(4200)==='0:04,2','Uhr-Format');
// ---------- 7. Fight List
const fq={id:'f',type:'fight-list',correctAnswers:['Afrika','Asien','Europa','Antarktika'],maxEntries:4};
const fm=M.fightModel(fq,{result:{entries:[{playerId:'a',name:'A',answer:'Afrika · Asien'},{playerId:'b',name:'B',answer:'Europa · Mond'}]},players});
ok(fm.found===3&&fm.solutions.find(s=>s.text==='Antarktika').found===false&&fm.rows[0].hits===2,'Fight List: gefundene Begriffe + Treffer je Spieler');
// ---------- 8. Einbindung + ruhige Variante
const sv=read('js/views/spectator-view.js');ok(/sceneOwns/.test(sv)&&/startedAt: state\.questionStartedAt/.test(sv),'Beamer: Szene übernimmt die Auflösung (Buzzer-Zeit aus dem Start)');
ok(/latest \|\| update/.test(read('js/core/motion.js')),'Übergänge zeichnen nie einen veralteten Stand');
ok(read('js/views/player-view.js').includes("dataset.type ="),'Handy kennt den Spielmodus (Casino-Buzzer)');
const css=read('designs/casino/scenes/modes.css');
['.czm-card-inner','.czm-stack i','.czm-needle','.czm-buzzer.is-open .czm-bz-btn','.czm-media.is-playing .czm-wave i','.czm-sv.is-open'].forEach(s=>ok(css.includes(`html[data-motion="reduced"] ${s}`),`ruhige Variante: ${s}`));
ok(/reduced\(\)\) \{ losers\.forEach/.test(wjs)&&/if \(reduced\(\)\) \{ w = w1/.test(wjs),'Karten-Flip und Kessel ohne Bewegung bei reduzierter Bewegung');
ok(/#game-panel\[data-type="buzzer"\] #submit-answer/.test(css)&&/min-height:48px/.test(css),'Handy: BUZZ-Knopf, Tippflächen ≥ 44 px');
ok(!/https?:\/\//.test(css+wjs.replace(/https\?:\\\/\\\//g,'')),'keine externen Ressourcen');
// ---------- Version + Doku
ok(/APP_VERSION = 'v(49|[5-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v49')&&/zuletzt \*\*v(49|[5-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v49 + Doku');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
