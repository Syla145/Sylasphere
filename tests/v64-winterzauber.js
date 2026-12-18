// v64: Show-Design „Winterzauber“ Paket 1 (Kaminstube, Deko-Schicht, Lobby am Kamin, Adventstürchen, Spielerleiste,
// Geschenke-Podest, Siegerehrung, Handy-Ergebnis, Soundboard-Klänge, Schriften Fraunces + Geist)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false})};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/standings.js');load('designs/winterzauber/scenes/winterzauber.js');load('js/core/soundboard.js');
const Th=sb.SylasphereThemes,D=sb.SylasphereDesigns,W=sb.SylasphereWinterzauber,SB=sb.SylasphereSoundboard;

// ---------- 1. Vorlage, Paket, Katalog, festes Design
ok(exists('design/vorlagen/winterzauber/README.md')&&exists('design/vorlagen/winterzauber/bilder/Main.webp')&&exists('design/vorlagen/winterzauber/html/RundenIntro.html')&&exists('design/vorlagen/winterzauber/tokens-winterzauber.json'),'Vorlage nach design/vorlagen/winterzauber/ entpackt');
ok(!exists('design/vorlagen/sylasphere-design-winterzauber.zip'),'Vorlagen-Zip entfernt');
const def=Th.list().find(t=>t.id==='winterzauber');
ok(def&&def.name==='Winterzauber'&&def.fest===true&&def.calmModerator===true&&def.badge==='🎄'&&def.short==='Winterzauber'&&def.fx,'THEMES: Winterzauber fest, fx, ruhiger Moderator, Hinweis 🎄');
const man=JSON.parse(read('designs/winterzauber/manifest.json'));
ok(man.id==='winterzauber'&&man.name==='Winterzauber'&&man.fest===true&&man.ready===true&&man.scenes.bildschirme==='scenes/winterzauber.js','Manifest: id, Name, fest, Szenen');
ok(JSON.stringify(man.fonts)===JSON.stringify(['Fraunces','Geist']),'Manifest: Schriften Fraunces + Geist');
ok(JSON.parse(read('designs/index.json')).designs.includes('winterzauber'),'designs/index.json listet Winterzauber');
['designs/winterzauber/tokens.css','designs/winterzauber/kulisse.css','designs/winterzauber/scenes/winterzauber.css','css/themes/winterzauber.css','js/themes/winterzauber.js','assets/fonts/fraunces-variable.woff2','assets/fonts/fraunces-italic-variable.woff2','assets/fonts/LICENSE-fraunces.txt','assets/fonts/geist-variable.woff2'].forEach(f=>ok(exists(f),`Datei ${f}`));
ok(/Open Font License/.test(read('assets/fonts/LICENSE-fraunces.txt'))&&/Fraunces/.test(read('CREDITS.md'))&&/Winterzauber/.test(read('CREDITS.md')),'Fraunces: OFL-Lizenz + CREDITS');
const tok=read('designs/winterzauber/tokens.css');ok(tok.includes('--wz-wall:#2b1813')&&tok.includes('--wz-gold:#f4b942')&&tok.includes('--wz-kugel-c:#e2a72e')&&tok.includes('--wz-wool-5:#b8561c')&&tok.includes('fraunces-variable.woff2')&&tok.includes('fraunces-italic-variable.woff2')&&/font-style:italic/.test(tok),'Tokens per Skript aus tokens-winterzauber.json (inkl. Fraunces kursiv)');
const idx=read('css/themes/index.css');ok(['winterzauber.css','designs/winterzauber/tokens.css','designs/winterzauber/kulisse.css','designs/winterzauber/scenes/winterzauber.css'].every(s=>idx.includes(s)),'CSS importiert');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>{const h=read(f);ok(/designs\/winterzauber\/scenes\/winterzauber\.js\?v=\d+/.test(h)&&h.indexOf('designs/winterzauber/scenes/winterzauber.js')>h.indexOf('designs/casino/scenes/modes2.js'),`${f}: Winterzauber-Szenen eingebunden (nach den Casino-Modellen)`);});
// Kontrast + alle Variablen (wie tests/v29-themes.js)
const main=read('css/main.css');const rootBlock=main.slice(main.indexOf(':root{'),main.indexOf('}',main.indexOf(':root{')));
const vars=[...new Set([...rootBlock.matchAll(/(--[a-z0-9-]+):/g)].map(m=>m[1]))].filter(v=>!['--max','--font-body','--font-display','--font-title','--display-transform','--display-spacing','--radius','--radius-sm'].includes(v));
const css=read('css/themes/winterzauber.css');const block=css.slice(css.indexOf('html[data-theme="winterzauber"]{'),css.indexOf('\n}',css.indexOf('html[data-theme="winterzauber"]{')));
const missing=vars.filter(v=>!block.includes(v+':'));ok(block&&!missing.length,`winterzauber.css: alle Variablen (fehlend: ${missing})`);
const hex=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lum=rgb=>{const c=rgb.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const token=n=>{const m=block.match(new RegExp(`${n}:(#[0-9a-fA-F]{3,6})\\b`));return m?hex(m[1]):null};
[['--text','--panel',7],['--text','--bg',7],['--text-soft','--panel',4.5],['--muted','--panel',4.5],['--accent-text','--panel',4.5],['--accent2-text','--panel',4.5],['--success-text','--panel',4.5],['--danger-text','--panel',4.5],['--warning-text','--panel',4.5],['--on-accent','--accent',4.5],['--on-success','--success',4.5]].forEach(([a,b,n])=>{const r=token(a)&&token(b)?ratio(token(a),token(b)):0;ok(r>=n,`Kontrast ${a} auf ${b} = ${r.toFixed(2)} (≥ ${n})`);});
// Kugeln A–D als eingebettete SVG, Buchstabe im Cremekreis
ok((css.match(/data:image\/svg\+xml/g)||[]).length===4&&!/url\("data:[^"]*#/.test(css)&&/%23c8303c/.test(css)&&/%231f7a55/.test(css)&&/%23e2a72e/.test(css)&&/%233c68c9/.test(css),'Antwort-Kugeln A–D als eingebettete SVG (Rot, Tannengrün, Gold, Blau; ohne rohes #)');
ok(/nth-child\(4n\+3\)\{--kugel:[^}]*--kugel-ink:#2b1700\}/.test(css),'Kugel C: Buchstabe dunkel (on-gold)');
ok(/\.question-title\{font-family:"Geist"/.test(css)&&/"SOFT" 100,"opsz" 144/.test(css),'Fragen in Geist, Zierschrift Fraunces weich (SOFT 100, opsz 144)');
// keine fremden Ressourcen / Dateien, keine Figuren/Marken
const sc=read('designs/winterzauber/scenes/winterzauber.css');const kul=read('designs/winterzauber/kulisse.css');const js=read('designs/winterzauber/scenes/winterzauber.js');const fx=read('js/themes/winterzauber.js');
const allCss=css+sc+kul+tok;
ok(!(allCss.match(/https?:\/\/[^'")\s]+/g)||[]).some(u=>!u.startsWith('http://www.w3.org/2000/svg')),'CSS: keine externen Ressourcen');
ok(!/https?:\/\/|\.mp3|\.wav|\.ogg|new Audio/.test(fx+js.replace(/https\?:\\\/\\\//g,'')),'Töne + Grafik im Browser erzeugt');
const words=/\b(Santa|Rudolph|Grinch|Coca|Disney|Frosty|Kevin allein|Home Alone|Jingle Bells|Last Christmas|Stille Nacht)\b/i;
ok(!words.test(allCss+js+fx+JSON.stringify(man)),'keine bekannten Figuren, Filmmotive, Marken oder Lieder');
// Deko-Schicht: aria-hidden, hinter allen Inhalten, keine Schneehauben, ruhige Variante ohne Schnee
ok(/\.wz-deco\{display:block;position:absolute;inset:0;z-index:0;pointer-events:none/.test(kul)&&/\.beamer-stage>main\{position:relative;z-index:1\}/.test(kul),'Deko-Schicht liegt hinter allen Inhalten, ohne Klickziele');
ok(/setAttribute\('aria-hidden', 'true'\)/.test(js)&&/class="wz-garland"[^>]*aria-hidden="true"/.test(W.garlandSVG()),'Deko aria-hidden');
ok(/html\[data-motion="reduced"\] \.wz-snow,html\[data-motion="reduced"\] \.theme-deco--snow\{display:none\}/.test(kul),'ruhige Variante: kein Schneefall');
ok(!/schnee-?haube|snowcap|snow-cap/i.test(allCss+js),'keine Schneehauben auf Kacheln/Schildern');
ok(/#spectator-code::after\{[^}]*data:image\/svg\+xml/.test(sc),'Stechpalme am Raumcode-Schild');
// alle Animationen mit ruhiger Variante
const red=sc.slice(sc.lastIndexOf('Ruhige Variante'));
const animated=[...new Set([...sc.slice(0,sc.lastIndexOf('Ruhige Variante')).matchAll(/(\.[a-z][\w-]*(?:\s[.\w-]+)?)\{[^}]*animation:wz-/g)].map(m=>m[1].trim().split(' ').pop()))];
ok(animated.length>12&&animated.every(c=>red.includes(c)),`ruhige Variante für alle Szenen-Animationen (${animated.filter(c=>!red.includes(c))})`);
ok(/html\[data-motion="reduced"\]\[data-theme="winterzauber"\] #game-question \.answer-btn\.is-selected \.answer-index\{animation:none\}/.test(css)&&/html\[data-motion="reduced"\] \.wz-garland \.wz-bulb\{animation:none\}/.test(kul),'ruhige Variante: Kugel pendelt nicht, Lichter blinken nicht');
ok(!/[^-]\b\d+(vh|vw)\b/.test((sc+kul+css).replace(/var\(--v[hw],1v[hw]\)/g,'')),'kein vh/vw direkt');
ok(/\.wz-bar-name\{[^}]*overflow-wrap:anywhere/.test(sc)&&!/ellipsis|line-clamp/.test(sc),'Namen umbrechen, nie abschneiden');

// ---------- 2. Bildschirme registriert
['lobby','round-intro','player-bar','standings','ceremony','phone-result'].forEach(n=>ok(D.hasScreen(n,'winterzauber'),`Bildschirm ${n}`));

// ---------- 3. Bausteine
const k=W.kugelSVG(2,'C',135);ok(/viewBox="0 0 120 140"/.test(k)&&/fill="#e2a72e"/.test(k)&&/fill="#2b1700">C</.test(k)&&/<circle cx="60" cy="83" r="23" fill="#fdf4e3"\/>/.test(k)&&/<rect x="47" y="13" width="26" height="16" rx="3" fill="#d9a441"\/>/.test(k),'Kugel C: Gold, Buchstabe dunkel im Cremekreis, goldene Kappe mit Öse');
ok(W.KUGELN.map(x=>x.color).join()==='#c8303c,#1f7a55,#e2a72e,#3c68c9','Kugeln A Rot, B Tannengrün, C Gold, D Blau');
const players=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:i===1?'Christoph-Maximilian Langername':'Spieler '+i,avatar:'🦊',score:(n-i)*10,joinedAt:i}));
const ps=players(7);ok(W.woolIndex(ps,'p0')===0&&W.woolIndex(ps,'p5')===0&&W.woolColor(ps,'p1')==='#1f7a55','Plätzchen-Farbe nach Beitritt (wool-1 … wool-5 reihum)');
ok(/class="wz-cookie wz-cookie--m" style="--wool:#c8303c"/.test(W.cookie('#c8303c','🦊','m')),'Plätzchen-Avatar mit Spielerfarbe');
ok(W.roundLabel(2,'Musik & Klänge')==='Runde 2 · Musik & Klänge'&&W.roundLabel(3,'Runde 3')==='Runde 3'&&W.roundLabel(2,'Runde 2 · Finale')==='Runde 2 · Finale','Rundenzeile ohne Doppelung');
// Maus: pro Szene Platz + Gegenstand, gespiegelt rechts vom Loch
const m0=W.mouseSpot('lobby'),m1=W.mouseSpot('round-intro');ok(m0.item==='kaese'&&m0.x===330&&m1.item==='keks'&&m1.x===150,'Maus: Lobby Käse, Intro Keks');
const items=new Set(W.MOUSE_SPOTS.map(s=>s.item));ok(['kaese','keks','geschenk','stern'].every(i=>items.has(i))&&W.MOUSE_SPOTS.every(s=>s.x>=100&&s.x<=1780),'Maus trägt Käse, Keks, Geschenk oder Stern – immer auf der Sockelleiste');
const spots=new Set(['frage|A','frage|B','frage|C','frage|D','frage|E','frage|F'].map(s=>W.mouseSpot(...s.split('|')).index));ok(spots.size>=3,'Maus wechselt bei Fragen den Platz („Finde die Maus“)');
ok(W.mouseSpot('frage','x').flip===(W.mouseSpot('frage','x').x>W.mouseSpot('frage','x').hole),'Maus rechts vom Loch schaut nach links');
const deco=W.decoHTML(W.mouseSpot('ceremony'));ok(/wz-garland/.test(deco)&&/wz-snow/.test(deco)&&/wz-sockel/.test(deco)&&/wz-hole/.test(deco)&&/data-item="keks"/.test(deco),'Deko-Schicht: Girlande, Schnee, Sockelleiste, Loch + Maus');
const g=W.garlandSVG();ok((g.match(/class="wz-bulb"/g)||[]).length===32&&(g.match(/fill="#b8323a"\/><circle r="4"/g)||[]).length===9&&/stroke="#173b2c" stroke-width="26"/.test(g),'Girlande: Lichterkette in Kugelfarben, Schleifen, Tannenbögen');

// ---------- 4. Lobby am Kamin
const quiz={quiz:{title:'Show-Abend',settings:{theme:'winterzauber'},rounds:[{id:'r1',title:'Warm-up',questions:[{id:'a',type:'multiple-choice',category:'Weihnachten',options:[{id:'a',text:'Finnland'},{id:'b',text:'Norwegen'},{id:'c',text:'Kanada'},{id:'d',text:'Island'}],correctAnswer:'a'},{id:'b',type:'estimate',category:'Weihnachten'},{id:'c',type:'buzzer',category:'Musik'}]},{id:'r2',title:'Musik & Klänge',questions:[{id:'d',type:'true-false',category:'Musik'}]}]}};
const l1=W.stockingLayout(7),l2=W.stockingLayout(12),l3=W.stockingLayout(20);
ok(l1.rows===1&&l1.size==='l'&&l1.spots[0].x===10&&l1.spots[6].x===90,'Lobby: bis 7 Strümpfe groß in einer Reihe (10 % … 90 %)');
ok(l2.rows===2&&l2.size==='m'&&l3.rows===3&&l3.size==='s'&&new Set(l3.spots.map(s=>s.x+':'+s.row)).size===20,'Lobby: mehr Gäste in 2–3 Reihen, nie zwei Strümpfe am selben Platz');
const lm=W.lobbyModel({quiz,players:players(30)});ok(lm.count===30&&lm.players.length===23&&lm.more.count===7&&!lm.free&&lm.size==='s','Lobby: ab 25 Gästen 23 Strümpfe + „+n weitere“');
const l5=W.lobbyModel({quiz,players:players(5)});ok(l5.free&&l5.size==='l'&&l5.players[0].wool==='#c8303c','Lobby: ein Strumpf pro Spieler + „freier Haken“');
const lh=W.lobbyHTML({code:'YP5323',quiz,players:players(5)},'local');
ok(/data-morph="code"/.test(lh.html)&&/YP5323/.test(lh.html)&&/Raumcode/.test(lh.html)&&/5 Gäste am Kamin/.test(lh.html)&&/freier Haken/.test(lh.html)&&/Heute am Kamin:/.test(js),'Lobby: Raumcode-Schild, Gäste am Kamin, freier Haken');
ok(/wz-fireplace/.test(lh.html)&&/wz-cat/.test(lh.html)&&/wz-mantel-candles/.test(lh.html)&&/wz-plate-cookies/.test(lh.html)&&/wz-lobby-mouse/.test(lh.html)&&(lh.html.match(/wz-stocking-svg/g)||[]).length===5,'Lobby: Kamin, Kerzen, Plätzchenteller, schlafende Katze, Maus, Strümpfe mit Namen');
ok(/<strong>Spieler 0<\/strong>/.test(lh.html),'Lobby: Name unter dem Strumpf');

// ---------- 5. Runden-Intro: Adventstürchen
const doors=W.adventDoors(2);ok(doors.length===12&&doors.filter(d=>d.open).length===1&&doors.find(d=>d.open).no===2&&new Set(doors.map(d=>d.no)).size===12,'Intro: 12 Türchen, das Türchen der Rundennummer ist offen');
ok([1,2,3,7,13,24].every(r=>W.adventDoors(r).find(d=>d.open).no===r),'Intro: jede Rundennummer hat ihr Türchen');
const st={code:'YP5323',quiz,players:players(5),currentRoundIndex:1,currentQuestionIndex:0,answers:{},scoredQuestionIds:[]};
const im=W.introModel(st,{question:quiz.quiz.rounds[1].questions[0]});ok(im.first&&im.roundNo===2&&im.title==='Musik & Klänge'&&im.count===1,'Intro: Runde + Rundentitel');
const ih=W.introHTML(st,{question:quiz.quiz.rounds[1].questions[0]});ok(/Das nächste Türchen/.test(ih.html)&&/Türchen 2/.test(ih.html)&&/Runde 2/.test(ih.html)&&/wz-door is-open/.test(ih.html)&&/wz-door-leaf/.test(ih.html)&&/wz-moon/.test(ih.html)&&/wz-sleigh-svg/.test(ih.html)&&/wz-intro-tree/.test(ih.html)&&/wz-intro-candles/.test(ih.html)&&/data-mode-host/.test(ih.html)&&/1 Frage</.test(ih.html),'Intro: Kalender, Türchen schwingt auf, Mond + Schlitten, Kerzen, Baum, Platz für Neu-Karte');
ok(/\.wz-door-leaf\{[^}]*transform:rotateY\(-72deg\);animation:wz-door/.test(sc)&&/@keyframes wz-door\{from\{transform:rotateY\(0\)\}\}/.test(sc),'Intro: Türchen schwingt auf (Endzustand offen)');
const sn=W.introHTML(Object.assign({},st,{currentRoundIndex:0,currentQuestionIndex:1}),{question:quiz.quiz.rounds[0].questions[1]});ok(/Nächste Frage/.test(sn.html)&&/Frage 2 \/ 4/.test(sn.html)&&/Runde 1 · Warm-up/.test(sn.html),'Intro: nächste Frage in der Runde = Holzschild');
ok(W.titleSize('Musik & Klänge')==='l'&&W.titleSize('Eine sehr lange Rundenüberschrift mit noch mehr Wörtern')==='xs','Intro: Titel wird kleiner statt abgeschnitten');

// ---------- 6. Spielerleiste
ok(JSON.stringify(W.barLayout(6))==='{"rows":1,"cols":6,"shown":6,"more":0}'&&W.barLayout(12).rows===2&&W.barLayout(12).cols===6&&W.barLayout(13).shown===11&&W.barLayout(13).more===2,'Leiste: ≤6 einzeilig, 7–12 zweizeilig, ab 13 Top 11 + „+n weitere“');
const bst=Object.assign({},st,{players:players(13),questionStartedAt:1,answers:{a:{p0:{answer:'c'}}}});
const bh=W.barHTML(bst,{question:{id:'a'}});ok((bh.match(/wz-dot is-on/g)||[]).length===1&&/\+2 weitere/.test(bh)&&(bh.match(/class="wz-bar-item"/g)||[]).length===11&&/wz-cookie/.test(bh),'Leiste: Plätzchen, grüner Punkt = geantwortet, +2 weitere');

// ---------- 7. Zwischenstand „Wer hat die meisten Geschenke?“
const rows=players(8).map((p,i)=>Object.assign({},p,{place:i+1,prevScore:p.score-5,prevPlace:i+1}));
const view={roundNo:1,roundTitle:'Warm-up',nextTitle:'Musik & Klänge',nextCount:6,hasArrows:false,rows};
const tm=W.tableModel(view,players(8));ok(tm.podium.length===3&&tm.podium.map(p=>p.place).join()==='2,1,3'&&tm.shelves.length===5&&tm.compact&&tm.cols===1,'Zwischenstand: Geschenke-Podest 2–1–3, alle anderen auf Regalen');
ok(tm.podium.find(p=>p.slot===1).gift==='#b8323a'&&tm.podium.find(p=>p.slot===2).gift==='#1e4a37'&&tm.podium.find(p=>p.slot===3).gift==='#8b4fc4','Zwischenstand: Geschenkfarbe nach Platz (Beerenrot, Tannengrün, Violett)');
ok(tm.shelves.every(l=>l.pct>=4&&l.pct<=96)&&tm.shelves[0].pct>tm.shelves[4].pct,'Zwischenstand: Päckchen nach Punkten, immer sichtbar');
const tie=W.tableModel(Object.assign({},view,{rows:rows.map((r,i)=>Object.assign({},r,{place:i<2?1:r.place}))}),players(8));ok(tie.podium.filter(p=>p.slot===1).length===2,'Zwischenstand: Gleichstand = gleiche Podesthöhe');
const sh=W.standingsHTML({players:players(8),standings:{at:1}},view);ok(/Wer hat die meisten Geschenke\?/.test(sh.html)&&/Zwischenstand nach Runde 1 · Warm-up/.test(sh.html)&&/Weiter mit <b>Runde 2 · Musik &amp; Klänge<\/b> · 6 Fragen/.test(sh.html)&&(sh.html.match(/wz-shelf-row/g)||[]).length===5&&/wz-podium-tree/.test(sh.html)&&/wz-podium-candles/.test(sh.html),'Zwischenstand: Titel, Kopfzeile, Fuß, Baum + Kerzen');
ok(/\.wz-pod\.is-1 \.wz-pod-gift\{height:170px/.test(sc)&&/\.wz-pod\.is-2 \.wz-pod-gift\{height:120px/.test(sc)&&/\.wz-pod\.is-3 \.wz-pod-gift\{height:90px/.test(sc),'Zwischenstand: Platz 1 am höchsten');
const big=W.tableModel(Object.assign({},view,{rows:players(20).map((p,i)=>Object.assign(p,{place:i+1}))}),players(20));ok(big.shelves.length===17&&big.cols===3,'Zwischenstand: viele Spieler in Spalten, nie „+n weitere“');

// ---------- 8. Siegerehrung
const fin={players:players(6),scoredQuestionIds:['a','b'],answers:{a:{p0:{awardedPoints:100},p1:{awardedPoints:100}},b:{p0:{awardedPoints:50}}},highlights:[{title:'Buzzer-König',names:['Spieler 2'],detail:'3 Buzzer-Fragen gewonnen'},{title:'Treffsicher',names:['Spieler 0'],detail:'x'}]};
const aw=W.awards(fin);ok(aw[0].title==='Hellster Stern'&&aw[0].names[0]==='Spieler 0'&&aw[0].detail==='2 von 2 richtig','Auszeichnung „Hellster Stern“ aus echten Treffern');
ok(aw.some(a=>a.title==='Schnellste Glocke'&&a.names[0]==='Spieler 2')&&aw.some(a=>a.title==='Nächstes Jahr'&&a.names[0]==='Spieler 5')&&aw.filter(a=>a.title==='Hellster Stern').length===1&&aw.length<=4,'Highlights im Winter-Ton + „Nächstes Jahr“ (letzter Platz)');
const cm=W.ceremonyModel(fin);ok(cm.title==='Spieler 0 gewinnt'&&cm.podium.map(p=>p.slot).join()==='2,1,3','Siegerehrung: Podest 2–1–3');
const ch=W.ceremonyHTML(fin);ok(/Champion des Abends/.test(ch.html)&&/wz-star/.test(ch.html)&&/wz-flakes/.test(ch.html)&&/wz-final-tree/.test(ch.html)&&/wz-gift-stack/.test(ch.html)&&/wz-ceremony-sleigh/.test(ch.html)&&/wz-award/.test(ch.html)&&/wz-pod-ribbon-h/.test(ch.html),'Siegerehrung: goldener Stern, Baum, Geschenke, Schlitten, Schneeflocken, Auszeichnungen');
ok(/\.wz-podium--final \.wz-pod\.is-1 \.wz-pod-gift\{height:250px/.test(sc)&&/is-2 \.wz-pod-gift\{height:170px/.test(sc)&&/is-3 \.wz-pod-gift\{height:120px/.test(sc),'Siegerehrung: echte Stufenhöhen 250/170/120');
const flakeX=[...ch.html.matchAll(/<i style="left:(\d+)px;top:(\d+)px/g)].map(m=>+m[1]);ok(flakeX.length>20&&flakeX.every(x=>x<420||x>=1500),'Schneeflocken nur in den Randstreifen (nie über Titel/Namen)');
ok(W.winnerSize('Christoph-Maximilian Langername gewinnt')==='s','lange Siegernamen kleiner, nicht abgeschnitten');
ok(/teilen den Stern/.test(W.ceremonyModel({players:[{id:'a',name:'A',score:5},{id:'b',name:'B',score:5}]}).title),'Gleichstand: teilen den Stern');

// ---------- 9. Handy-Ergebnis
const pst={code:'X',quiz,players:players(3),currentRoundIndex:0,currentQuestionIndex:0,answers:{a:{p1:{answer:'a',awardedPoints:100}}},scoredQuestionIds:['a'],roundSummaries:{}};
const pm=W.phoneResultModel({state:pst,playerId:'p1',record:{awardedPoints:100},solution:'Finnland',current:{question:quiz.quiz.rounds[0].questions[0]}});
ok(pm.verdict==='Volltreffer'&&pm.points===100&&pm.kugel===0&&pm.letter==='A','Handy: VOLLTREFFER +100 mit Kugel A');
const ph=W.phoneResultHTML({state:pst,playerId:'p1',record:{awardedPoints:100},solution:'Finnland',current:{question:quiz.quiz.rounds[0].questions[0]}});
ok(/Volltreffer/.test(ph)&&/\+100/.test(ph)&&/A · Finnland/.test(ph)&&/Dein Platz/.test(ph)&&/nächste Frage/.test(ph)&&/wz-kugel/.test(ph),'Handy: Ergebnis-Karte wie Vorlage');
ok(W.phoneResultModel({state:pst,playerId:'p2',record:{awardedPoints:0},solution:'x',current:{question:{}}}).verdict==='Daneben'&&W.phoneResultModel({state:pst,playerId:'p2',record:null}).verdict==='Keine Kugel','Handy: daneben / keine Antwort');
ok(W.solutionKugel({options:[{id:'x',text:'A'},{id:'y',text:'B'}]},'B')===1,'Kugel der Lösung auch ohne correctAnswer (online versteckt)');
// Handy-Grundrahmen
ok(/\.btn--primary\{background:#f4b942;color:#2b1700;border-radius:999px/.test(css)&&/text-transform:uppercase/.test(css),'Handy: Gold-Hauptknopf (Kerzengold-Pille)');
ok(/decor: \['snow'\]/.test(fx)&&/\.theme-deco--snow\{/.test(kul),'Handy: leiser Schnee als Hintergrund-Deko');

// ---------- 10. Moderator + Soundboard
ok(/#session-design\[data-design="winterzauber"\]/.test(sc),'Moderator-Hinweis „🎄 Design: Winterzauber“ gestaltet (keine Deko)');
['schlittenglocken','kaminknistern','hoho','glockenschlag','spieluhr'].forEach(n=>ok(SB.EXTRA.includes(n),`Soundboard-Klang ${n}`));
ok(SB.resolve('trommel',man).name==='schlittenglocken'&&SB.resolve('spannung',man).name==='kaminknistern'&&SB.resolve('lachen',man).name==='hoho'&&SB.resolve('richtig',man).name==='glockenschlag'&&SB.resolve('fanfare',man).name==='spieluhr'&&SB.resolve('applaus',man).kind==='builtin'&&SB.resolve('falsch',man).kind==='builtin','Soundboard: Winterzauber-Klänge pro Knopf, Rest Standard');
ok(Object.values(man.soundboard).every(n=>SB.EXTRA.includes(n)),'Manifest nennt nur vorhandene Klänge');

// ---------- 11. Version + Doku
ok(/APP_VERSION = 'v(6[4-9]|[7-9]\d)'/.test(read('js/core/app.js')),'Version v64+');
ok(read('CHANGELOG.md').includes('## v64')&&/Winterzauber/.test(read('CLAUDE.md')),'Doku aktualisiert');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
