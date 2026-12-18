// v67: Winterzauber Paket 3 – restliche Spielmodi, Themen-Brett, Einsatz-Finale „Bescherung“, Beispielquiz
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
load('designs/winterzauber/scenes/winterzauber.js');load('designs/winterzauber/scenes/modes.js');load('designs/winterzauber/scenes/modes3.js');
const D=sb.SylasphereDesigns,G3=sb.SylasphereWinterzauberModes3;
const box=()=>({innerHTML:'',dataset:{},querySelector:()=>null,querySelectorAll:()=>[]});
// ---------- 1. Alle Spielmodi haben eine Winterzauber-Szene (Higher/Lower bleibt Standard)
const OWN=['sort','matching'];const DRESS=['pinpoint','hotspot','image-reveal','song-reveal','clue-cascade','grid','gap-text','ranking','target-sum','near-miss','letter-quiz'];
OWN.forEach(t=>ok(D.sceneFor(t,'beamer','winterzauber')&&D.sceneOwnsReveal(t,'winterzauber'),`${t}: eigene Szene inkl. Auflösung`));
DRESS.forEach(t=>ok(D.sceneFor(t,'beamer','winterzauber')&&!D.sceneOwnsReveal(t,'winterzauber'),`${t}: Kaminstuben-Gewand, Auflösung wie bisher`));
ok(D.sceneFor('pinpoint','phone','winterzauber')&&D.sceneFor('matching','phone','winterzauber'),'Handy: Punktlandung (Kleiner/Größer/Neu) + Zuordnen als Sortierliste');
['show-board','final-wager','final-reveal'].forEach(n=>ok(D.hasScreen(n,'winterzauber'),`Bildschirm ${n}`));
const all=read('js/question-types/registry.js').match(/'[a-z-]+'/g).map(s=>s.slice(1,-1));
const known=[...new Set(all)].filter(t=>exists(`js/question-types/types/${t}.js`));
ok(known.length>20&&known.filter(t=>t!=='higher-lower').every(t=>D.sceneFor(t,'beamer','winterzauber'))&&!D.sceneFor('higher-lower','beamer','winterzauber'),`jeder Spielmodus außer Higher/Lower hat eine Winterzauber-Beamer-Szene (fehlt: ${known.filter(t=>t!=='higher-lower'&&!D.sceneFor(t,'beamer','winterzauber'))})`);
const man=JSON.parse(read('designs/winterzauber/manifest.json'));ok(man.scenes.spielmodi3==='scenes/modes3.js'&&man.styles.includes('designs/winterzauber/scenes/modes3.css'),'Manifest listet Paket 3');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>{const h=read(f);ok(h.indexOf('designs/casino/scenes/modes2.js')>-1&&h.indexOf('designs/casino/scenes/modes2.js')<h.indexOf('designs/winterzauber/scenes/modes3.js'),`${f}: Paket 3 nach den Casino-Modellen geladen`);});
ok(/designs\/winterzauber\/scenes\/modes3\.css/.test(read('css/themes/index.css')),'modes3.css importiert');
// ---------- 2. Modelle
const hl=G3.hitList({result:{entries:[{playerId:'a',name:'Anna',mark:{x:1},correct:true,points:100},{playerId:'b',name:'Ben',mark:{x:2},correct:false,points:0},{playerId:'c',name:'Cem',mark:{x:3},correct:true,points:60}]}});
ok(hl.hit.map(e=>e.name).join()==='Anna,Cem'&&hl.miss.map(e=>e.name).join()==='Ben'&&hl.total===3,'Getroffen/Daneben-Liste nach Punkten');
const dn=G3.ladder({percents:[100,80,60,40,20],points:100},2);ok(dn.map(d=>d.label).join()==='Stufe 1,Stufe 2,Stufe 3,Stufe 4,Letzte Chance'&&dn[2].current&&dn[1].past&&dn.map(d=>d.points).join()==='100,80,60,40,20','Punkte-Leiter „Stufe 1–4 / Letzte Chance“');
ok(G3.splitYear('Kevin – Allein zu Haus (1990)').year==='1990'&&G3.splitYear('Kevin – Allein zu Haus (1990)').label==='Kevin – Allein zu Haus'&&G3.splitYear('Stille Nacht 1818').year==='1818'&&G3.splitYear('Nikolaus').year===''&&G3.splitYear('Heilige Drei Könige').label==='Heilige Drei Könige','Sortieren: Jahreszahl wird abgetrennt (nur wenn vorhanden)');
ok(G3.solutionOf({type:'clue-cascade',solution:'Albert Einstein'},{})==='Albert Einstein','Lösung für das Lösungsschild');
// ---------- 3. Eigene Szenen
const players=[1,2,3].map(i=>({id:'p'+i,name:'Spieler '+i,avatar:'🦊',joinedAt:i}));
let c;c=box();G3.sortBeamer({id:'s',type:'sort',text:'Sortiere',items:['B','A','C'],correctOrder:['A','B','C']},c,{players,reveal:true,result:{entries:[{playerId:'p1',name:'Spieler 1',answer:'A · B · C'}]}});
ok(/wzx-sort-no"><b class="wzm-gold">1\.</.test(c.innerHTML)&&/>3\.</.test(c.innerHTML)&&(c.innerHTML.match(/class="wzx-sort-year wzm-gold"/g)||[]).length===3&&/Spieler 1<\/b> alles richtig/.test(c.innerHTML)&&/>Karte</.test(c.innerHTML),'Sortieren: Karten mit Platznummer, Jahreszahl-Feld auf jeder Karte, Ergebniszeile');
ok(/\.wzx-sort\.has-years \.wzx-sort-card\{grid-template-rows:auto 1fr 110px\}/.test(read('designs/winterzauber/scenes/modes3.css')),'Sortieren: Jahreszahl auf allen Karten in derselben Zeile (feste Höhe)');
c=box();G3.sortBeamer({id:'s2',type:'sort',text:'Filme',items:['Kevin (1990)','Grinch (2000)'],correctOrder:['Kevin (1990)','Grinch (2000)']},c,{players,reveal:true,result:{entries:[]}});ok(/has-years/.test(c.innerHTML)&&/wzx-sort-year wzm-gold">1990</.test(c.innerHTML)&&/wzx-sort-label">Kevin</.test(c.innerHTML),'Sortieren mit Jahreszahlen: Titel und Jahr getrennt');
ok(/\.wzx-dress\.has-side \.present-pin small\{display:none\}/.test(read('designs/winterzauber/scenes/modes3.css')),'Hotspot/Punktlandung: keine überlappenden Namensschilder auf dem Bild');
c=box();G3.matchBeamer({id:'m',type:'matching',text:'Zuordnen',pairs:[{left:'Japan',right:'Yen'},{left:'Polen',right:'Złoty'}]},c,{players,reveal:true,result:{entries:[{playerId:'p1',name:'Spieler 1',answer:'Japan → Yen · Polen → Złoty'}]}});
ok((c.innerHTML.match(/<path d=/g)||[]).length===2&&/Richtig zugeordnet/.test(c.innerHTML)&&/2 \/ 2/.test(c.innerHTML),'Zuordnen: Linien + Trefferliste');
// ---------- 4. Einsatz-Finale „Hail Mary“ + Auflösung vom Letzten zum Ersten
const st={players:players.map((p,i)=>Object.assign({},p,{score:300-i*100})),answers:{},show:{kind:'final',phase:'wager',stakes:{p1:100}},quiz:{quiz:{rounds:[]}}};
const fw=G3.finalWagerScreen({state:st,current:{question:{id:'f',category:'Weltraum'}}});ok(/Bescherung/.test(fw.html)&&/wz-sleigh-svg/.test(fw.html)&&/wzx-final-disc/.test(fw.html)&&(fw.html.match(/class="wzx-gift /g)||[]).length===2&&/Setzt eure Punkte/.test(fw.html)&&/Einsatz gesetzt ✓/.test(fw.html)&&/überlegt noch/.test(fw.html)&&/data-mode-host/.test(fw.html),'Finale: Bescherung zwischen zwei Geschenken, Schlitten vor dem Mond, Einsätze geheim, Platz für Neu-Karte');
const rv=G3.finalRevealScreen({state:Object.assign({},st,{show:{kind:'final',phase:'reveal',index:1,rows:[{id:'p3',before:100,after:0,stake:100,correct:false,answer:'x'},{id:'p2',before:200,after:500,stake:300,correct:true,answer:'y'},{id:'p1',before:300,after:300,stake:0,correct:false,answer:'z'}]}}),current:{question:{id:'f'}}});
ok(/Volltreffer! \+300/.test(rv.html)&&/übernimmt Platz 1/.test(rv.html)&&/Aufgedeckt/.test(rv.html)&&/Noch verdeckt/.test(rv.html)&&/vom Letzten zum Ersten/.test(rv.html)&&/Spieler 1 kommt zum Schluss/.test(rv.html),'Finale-Auflösung: Volltreffer, vom Letzten zum Ersten');
// ---------- 5. Themen-Brett: nur wer am Zug ist
ok(/Nur \$\{esc\(p\.name\)\} antwortet, die anderen schauen zu/.test(read('designs/winterzauber/scenes/modes3.js')),'Brett: „nur wer am Zug ist, antwortet“');
ok(/\.show-board\.is-compact \.show-who span\{display:none\}/.test(read('css/main.css')),'Handy-Brett: Namen brechen nicht Buchstabe für Buchstabe um');
// ---------- 6. CSS: Winterzauber-Farben, ruhige Variante, keine fremden Reste
const css=read('designs/winterzauber/scenes/modes3.css');
ok(!/#d9b45a|#0d3a2b|#37e3ff|Cinzel|cz-jeton|czm-|"Graduate"|"Teko"|#ffb21f|#0b1422|#22344f|gd-led|gd-plaque|gdx-|gdm-/.test(css),'keine Casino-/Gameday-Farben, -Schriften oder -Klassen übrig');
ok(!/animation:gd-/.test(css),'keine Animationen aus dem Gameday-Paket');
ok(/html\[data-theme="winterzauber"\] \.wzx \.wzx-q\{[^}]*font-family:"Geist"/.test(css),'Fragetitel in Geist');
ok(/\.rank-line\{[^}]*repeating-linear-gradient\(90deg,#1e4a37/.test(css),'Einordnen auf grünem Filz');
ok(/\.wzx-match-lines path\{stroke:#f4b942/.test(css),'Zuordnen: Goldlinien');
ok(/\.hotspot-stage,[^{]*\{padding:14px;border-radius:10px;background:linear-gradient\(135deg,#d9a441/.test(css),'Punktlandung/Hotspot/Bild-Enthüllung im Goldrahmen');
ok(/html\[data-motion="reduced"\][^{]*\.wzx-sort-card/.test(css),'ruhige Variante');
ok(!/[^-]\b\d+(vh|vw)\b/.test(css.replace(/var\(--v[hw],1v[hw]\)/g,'')),'kein vh/vw direkt');
ok(!/ellipsis|line-clamp/.test(css),'Namen nie gekürzt');
ok(!/https?:\/\/(?!www\.w3\.org)/.test(css+read('designs/winterzauber/scenes/modes3.js')),'keine externen Ressourcen');
// ---------- 7. Beispielquiz (Skill Pflichtteil 5)
const list=JSON.parse(read('data/quiz-list.json'));const ent=list.find(x=>x.file==='beispiel-winterzauber.json');
ok(ent&&ent.group==='winterzauber'&&ent.theme==='winterzauber'&&ent.cover==='./assets/beispiele/winterzauber/bilder/wohnzimmer.svg'&&ent.title==='Beispielquiz – Winterzauber','quiz-list: Beispielquiz Winterzauber bei den Designs');
ok(list.findIndex(x=>x.file==='beispiel-winterzauber.json')===list.findIndex(x=>x.file==='beispiel-gameday.json')+1,'Reihenfolge: nach Gameday');
const bq=JSON.parse(read('data/beispiel-winterzauber.json'));ok((bq.quiz||bq).settings.theme==='winterzauber'&&(bq.quiz||bq).settings.finalWager===true,'Beispielquiz im Winterzauber-Design mit Einsatz-Finale');
ok(exists('assets/beispiele/winterzauber/bilder/wohnzimmer.svg')&&!exists('design/vorlagen/winterzauber/beispiel'),'Assets kopiert, Ordner beispiel/ aus der Vorlage gelöscht');
// ---------- 7b. Themen-Brett: Trefferquote zählt nur, wer am Zug ist (alle Designs)
const sv=read('js/views/spectator-view.js');ok(/state\.show\?\.kind === 'board'[^\n]*othersGuess[^\n]*state\.show\.current\.by/.test(sv)&&(sv.match(/players: answering/g)||[]).length===2,'Brett: Szene bekommt nur den Spieler am Zug (keine falsche „Keine Antwort“-Liste)');
// ---------- 8. Skill + Version
const skill=read('.claude/skills/neues-design/SKILL.md');ok(/Gelernt bei Winterzauber/.test(skill)&&/Easter Egg/.test(skill)&&/Paket 3/.test(skill),'Skill neues-design um Winterzauber-Erfahrungen ergänzt');
ok(/APP_VERSION = 'v(6[7-9]|[7-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v67 – '),'Version + Changelog');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
