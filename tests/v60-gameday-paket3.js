// v60: Gameday Paket 3 – restliche Spielmodi, Themen-Brett, Einsatz-Finale „Hail Mary“
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({style:{},append(){},setAttribute(){}}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,head:{append(){}},scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false}),CSS:{escape:s=>s}};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/standings.js');load('js/question-types/kit.js');load('js/question-types/registry.js');
['multiple-choice','sort','matching','higher-lower','pinpoint','hotspot','image-reveal','clue-cascade'].forEach(t=>{try{load(`js/question-types/types/${t}.js`)}catch(_){}});
load('js/core/show-formats.js');
load('designs/casino/scenes/casino.js');load('designs/casino/scenes/modes.js');load('designs/casino/scenes/modes2.js');
load('designs/gameday/scenes/gameday.js');load('designs/gameday/scenes/modes.js');load('designs/gameday/scenes/modes3.js');
const D=sb.SylasphereDesigns,G3=sb.SylasphereGamedayModes3;
const box=()=>({innerHTML:'',dataset:{},querySelector:()=>null,querySelectorAll:()=>[]});
// ---------- 1. Alle Spielmodi haben eine Gameday-Szene
const OWN=['higher-lower','sort','matching'];const DRESS=['pinpoint','hotspot','image-reveal','song-reveal','clue-cascade','grid','gap-text','ranking','target-sum','near-miss','letter-quiz'];
OWN.forEach(t=>ok(D.sceneFor(t,'beamer','gameday')&&D.sceneOwnsReveal(t,'gameday'),`${t}: eigene Szene inkl. Auflösung`));
DRESS.forEach(t=>ok(D.sceneFor(t,'beamer','gameday')&&!D.sceneOwnsReveal(t,'gameday'),`${t}: Stadion-Gewand, Auflösung wie bisher`));
ok(D.sceneFor('pinpoint','phone','gameday')&&D.sceneFor('matching','phone','gameday'),'Handy: Punktlandung (Kleiner/Größer/Neu) + Zuordnen als Sortierliste');
['show-board','final-wager','final-reveal'].forEach(n=>ok(D.hasScreen(n,'gameday'),`Bildschirm ${n}`));
const all=read('js/question-types/registry.js').match(/'[a-z-]+'/g).map(s=>s.slice(1,-1));
const known=[...new Set(all)].filter(t=>exists(`js/question-types/types/${t}.js`));
ok(known.length>20&&known.every(t=>D.sceneFor(t,'beamer','gameday')),`jeder Spielmodus hat eine Gameday-Beamer-Szene (fehlt: ${known.filter(t=>!D.sceneFor(t,'beamer','gameday'))})`);
const man=JSON.parse(read('designs/gameday/manifest.json'));ok(man.scenes.spielmodi3==='scenes/modes3.js'&&man.styles.includes('designs/gameday/scenes/modes3.css'),'Manifest listet Paket 3');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>{const h=read(f);ok(h.indexOf('designs/casino/scenes/modes2.js')>-1&&h.indexOf('designs/casino/scenes/modes2.js')<h.indexOf('designs/gameday/scenes/modes3.js'),`${f}: Paket 3 nach den Casino-Modellen geladen`);});
ok(/designs\/gameday\/scenes\/modes3\.css/.test(read('css/themes/index.css')),'modes3.css importiert');
// ---------- 2. Modelle
const hl=G3.hitList({result:{entries:[{playerId:'a',name:'Anna',mark:{x:1},correct:true,points:100},{playerId:'b',name:'Ben',mark:{x:2},correct:false,points:0},{playerId:'c',name:'Cem',mark:{x:3},correct:true,points:60}]}});
ok(hl.hit.map(e=>e.name).join()==='Anna,Cem'&&hl.miss.map(e=>e.name).join()==='Ben'&&hl.total===3,'Getroffen/Daneben-Liste nach Punkten');
const dn=G3.downs({percents:[100,80,60,40,20],points:100},2);ok(dn.map(d=>d.label).join()==='1. Down,2. Down,3. Down,4. Down,Letzte Chance'&&dn[2].current&&dn[1].past&&dn.map(d=>d.points).join()==='100,80,60,40,20','Punkte-Leiter „Downs“');
ok(G3.yardLabel(0)==='10 YD'&&G3.yardLabel(4)==='50 YD','Yard-Marker');
ok(G3.solutionOf({type:'clue-cascade',solution:'Albert Einstein'},{})==='Albert Einstein','Lösung für die Lösungstafel');
// ---------- 3. Eigene Szenen
const players=[1,2,3].map(i=>({id:'p'+i,name:'Spieler '+i,avatar:'🦊',joinedAt:i}));
let c=box();G3.hlBeamer({id:'h',type:'higher-lower',text:'Höher?',cards:[{label:'Eiffelturm',value:330,unit:'Meter'},{label:'Burj Khalifa',value:828}]},c,{players,answers:{}});
ok(/Stat-Karte/.test(c.innerHTML)&&/▲ Höher/.test(c.innerHTML)&&/▼ Tiefer/.test(c.innerHTML)&&/gdx-hl-q">\?</.test(c.innerHTML),'Higher/Lower: Stat-Karten, Höher/Tiefer, verdeckter Wert');
c=box();G3.sortBeamer({id:'s',type:'sort',text:'Sortiere',items:['B','A','C'],correctOrder:['A','B','C']},c,{players,reveal:true,result:{entries:[{playerId:'p1',name:'Spieler 1',answer:'A · B · C'}]}});
ok(/10 YD/.test(c.innerHTML)&&/30 YD/.test(c.innerHTML)&&/Spieler 1<\/b> alles richtig/.test(c.innerHTML),'Sortieren: Yard-Marker + Ergebniszeile');
c=box();G3.matchBeamer({id:'m',type:'matching',text:'Zuordnen',pairs:[{left:'Japan',right:'Yen'},{left:'Polen',right:'Złoty'}]},c,{players,reveal:true,result:{entries:[{playerId:'p1',name:'Spieler 1',answer:'Japan → Yen · Polen → Złoty'}]}});
ok((c.innerHTML.match(/<path d=/g)||[]).length===2&&/Richtig zugeordnet/.test(c.innerHTML)&&/2 \/ 2/.test(c.innerHTML),'Zuordnen: Linien + Trefferliste');
// ---------- 4. Einsatz-Finale „Hail Mary“ + Auflösung vom Letzten zum Ersten
const st={players:players.map((p,i)=>Object.assign({},p,{score:300-i*100})),answers:{},show:{kind:'final',phase:'wager',stakes:{p1:100}},quiz:{quiz:{rounds:[]}}};
const fw=G3.finalWagerScreen({state:st,current:{question:{id:'f',category:'Weltraum'}}});ok(/Hail Mary/.test(fw.html)&&/Setzt eure Punkte/.test(fw.html)&&/Einsatz gesetzt ✓/.test(fw.html)&&/überlegt noch/.test(fw.html)&&/data-mode-host/.test(fw.html),'Finale: Hail Mary, Einsätze geheim, Platz für Neu-Karte');
const rv=G3.finalRevealScreen({state:Object.assign({},st,{show:{kind:'final',phase:'reveal',index:1,rows:[{id:'p3',before:100,after:0,stake:100,correct:false,answer:'x'},{id:'p2',before:200,after:500,stake:300,correct:true,answer:'y'},{id:'p1',before:300,after:300,stake:0,correct:false,answer:'z'}]}}),current:{question:{id:'f'}}});
ok(/Touchdown! \+300/.test(rv.html)&&/übernimmt Platz 1/.test(rv.html)&&/Aufgedeckt/.test(rv.html)&&/Noch verdeckt/.test(rv.html)&&/vom Letzten zum Ersten/.test(rv.html)&&/Spieler 1 kommt zum Schluss/.test(rv.html),'Finale-Auflösung: Touchdown, vom Letzten zum Ersten');
// ---------- 5. Themen-Brett: nur wer am Zug ist
ok(/Nur \$\{esc\(p\.name\)\} antwortet, die anderen schauen zu/.test(read('designs/gameday/scenes/modes3.js')),'Brett: „nur wer am Zug ist, antwortet“');
ok(/\.show-board\.is-compact \.show-who span\{display:none\}/.test(read('css/main.css')),'Handy-Brett: Namen brechen nicht Buchstabe für Buchstabe um');
// ---------- 6. CSS: Gameday-Farben, ruhige Variante, keine Casino-Reste
const css=read('designs/gameday/scenes/modes3.css');
ok(!/#d9b45a|#f7f3ea|#0d3a2b|#37e3ff|Cinzel|cz-jeton|czm-/.test(css),'keine Casino-Farben/Schriften/Klassen übrig');
ok(/html\[data-theme="gameday"\] \.gdx \.gdx-q\{[^}]*font-family:"Geist"/.test(css)&&/\.gdx-dress>\.question-title\{[^}]*font-family:"Geist"/.test(css),'Fragetitel in Geist (nicht in der Versal-Schrift)');
ok(/html\[data-motion="reduced"\][^{]*\.gdx-hail-board b/.test(css)&&/html\[data-motion="reduced"\][^{]*\.gdx-hl-card/.test(css),'ruhige Variante');
ok(!/[^-]\b\d+(vh|vw)\b/.test(css.replace(/var\(--v[hw],1v[hw]\)/g,'')),'kein vh/vw direkt');
ok(!/ellipsis|line-clamp/.test(css),'Namen nie gekürzt');
// ---------- 7. Skill + Version
ok(/\.gdx-final>\.beamer-mode-card\{animation:none\}/.test(read('designs/gameday/scenes/modes3.css')),'Hail Mary: Neu-Karte ohne Einblend-Verzögerung (Neuzeichnen bei jedem Einsatz)');
const skill=read('.claude/skills/neues-design/SKILL.md');ok(/Ablauf in drei Paketen/.test(skill)&&/Stolperfallen/.test(skill)&&/data-mode-host/.test(skill)&&/wavelengthLayout/.test(skill),'Skill neues-design um Gameday-Erfahrungen ergänzt');
ok(/APP_VERSION = 'v(6\d|[7-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v60'),'Version + Changelog');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
