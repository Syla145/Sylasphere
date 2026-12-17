// v58: Show-Design „Gameday“ Paket 1 (Lobby-Feld, Kickoff, Spielerleiste, Halbzeit-Tabelle, Siegerehrung, Handy-Ergebnis, Soundboard-Klänge)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false})};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/standings.js');load('designs/gameday/scenes/gameday.js');load('js/core/soundboard.js');
const Th=sb.SylasphereThemes,D=sb.SylasphereDesigns,G=sb.SylasphereGameday,SB=sb.SylasphereSoundboard;

// ---------- 1. Paket, Katalog, festes Design
const def=Th.list().find(t=>t.id==='gameday');
ok(def&&def.name==='Gameday'&&def.fest===true&&def.calmModerator===true&&def.badge==='🏈'&&def.short==='Gameday'&&def.fx,'THEMES: Gameday fest, ruhiger Moderator, Hinweis 🏈');
const man=JSON.parse(read('designs/gameday/manifest.json'));
ok(man.id==='gameday'&&man.name==='Gameday'&&man.fest===true&&man.ready===true&&man.scenes.bildschirme==='scenes/gameday.js','Manifest: id, Name, fest, Szenen');
ok(JSON.stringify(man.fonts)===JSON.stringify(['Graduate','Teko','Geist']),'Manifest: Schriften Graduate, Teko, Geist');
ok(JSON.parse(read('designs/index.json')).designs.includes('gameday'),'designs/index.json listet Gameday');
['designs/gameday/tokens.css','designs/gameday/kulisse.css','designs/gameday/scenes/gameday.css','css/themes/gameday.css','js/themes/gameday.js','assets/fonts/graduate-400.woff2','assets/fonts/LICENSE-graduate.txt','design/vorlagen/gameday/README.md','design/vorlagen/gameday/bilder/Main.webp'].forEach(f=>ok(exists(f),`Datei ${f}`));
ok(!exists('design/vorlagen/sylasphere-design-gameday.zip'),'Vorlagen-Zip entfernt');
ok(/Open Font License/.test(read('assets/fonts/LICENSE-graduate.txt'))&&/Graduate/.test(read('CREDITS.md')),'Graduate: OFL-Lizenz + CREDITS');
const tok=read('designs/gameday/tokens.css');ok(tok.includes('--gd-turf:#1d5a33')&&tok.includes('--gd-amber:#ffb21f')&&tok.includes('--gd-helmet-c:#f2c21b')&&tok.includes('graduate-400.woff2'),'Tokens aus tokens-gameday.json');
const idx=read('css/themes/index.css');ok(['gameday.css','designs/gameday/tokens.css','designs/gameday/kulisse.css','designs/gameday/scenes/gameday.css'].every(s=>idx.includes(s)),'CSS importiert');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>ok(/designs\/gameday\/scenes\/gameday\.js\?v=\d+/.test(read(f)),`${f}: Gameday-Szenen eingebunden`));
// Kontrast + alle Variablen (wie tests/v29-themes.js)
const main=read('css/main.css');const rootBlock=main.slice(main.indexOf(':root{'),main.indexOf('}',main.indexOf(':root{')));
const vars=[...new Set([...rootBlock.matchAll(/(--[a-z0-9-]+):/g)].map(m=>m[1]))].filter(v=>!['--max','--font-body','--font-display','--font-title','--display-transform','--display-spacing','--radius','--radius-sm'].includes(v));
const css=read('css/themes/gameday.css');const block=css.slice(css.indexOf('html[data-theme="gameday"]{'),css.indexOf('\n}',css.indexOf('html[data-theme="gameday"]{')));
const missing=vars.filter(v=>!block.includes(v+':'));ok(block&&!missing.length,`gameday.css: alle Variablen (fehlend: ${missing})`);
const hex=h=>{h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};
const lum=rgb=>{const c=rgb.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
const token=n=>{const m=block.match(new RegExp(`${n}:(#[0-9a-fA-F]{3,6})\\b`));return m?hex(m[1]):null};
[['--text','--panel',7],['--text','--bg',7],['--text-soft','--panel',4.5],['--muted','--panel',4.5],['--accent-text','--panel',4.5],['--accent2-text','--panel',4.5],['--success-text','--panel',4.5],['--danger-text','--panel',4.5],['--warning-text','--panel',4.5],['--on-accent','--accent',4.5],['--on-success','--success',4.5]].forEach(([a,b,n])=>{const r=token(a)&&token(b)?ratio(token(a),token(b)):0;ok(r>=n,`Kontrast ${a}/${b} = ${r.toFixed(2)} ≥ ${n}`);});
// keine fremden Ressourcen / Dateien
const allCss=css+read('designs/gameday/scenes/gameday.css')+read('designs/gameday/kulisse.css')+tok;
ok(!(allCss.match(/https?:\/\/[^'")\s]+/g)||[]).some(u=>!u.startsWith('http://www.w3.org/2000/svg')),'CSS: keine externen Ressourcen');
ok(!/https?:\/\/|\.mp3|\.wav|\.ogg|new Audio/.test(read('js/themes/gameday.js')+read('designs/gameday/scenes/gameday.js').replace(/https\?:\\\/\\\//g,'')),'Töne + Grafik im Browser erzeugt');
// keine echten Ligen/Teams/Logos
const words=/\b(NFL|Super ?Bowl|Patriots|Chiefs|Packers|Cowboys|Eagles|Steelers|49ers|Raiders|Seahawks|Broncos|Lombardi)\b/i;
ok(!words.test(allCss+read('designs/gameday/scenes/gameday.js')+read('js/themes/gameday.js')+JSON.stringify(man)),'keine echten Ligen, Teams oder Pokale');
// alle Animationen mit ruhiger Variante
const sc=read('designs/gameday/scenes/gameday.css');const red=sc.slice(sc.lastIndexOf('Ruhige Variante'));
const animated=[...new Set([...sc.slice(0,sc.lastIndexOf('Ruhige Variante')).matchAll(/(\.[a-z][\w-]*(?:\s[.\w-]+)?)\{[^}]*animation:gd-/g)].map(m=>m[1].trim().split(' ').pop()))];
ok(animated.length>8&&animated.every(c=>red.includes(c)),`ruhige Variante für alle Animationen (${animated.filter(c=>!red.includes(c))})`);
ok(!/[^-]\b\d+(vh|vw)\b/.test(sc.replace(/var\(--v[hw],1v[hw]\)/g,'')),'kein vh/vw direkt');
ok(/\.gd-bar-name\{[^}]*overflow-wrap:anywhere/.test(sc)&&!/ellipsis|line-clamp/.test(sc),'Namen umbrechen, nie abschneiden');

// ---------- 2. Bildschirme registriert
['lobby','round-intro','player-bar','standings','ceremony','phone-result'].forEach(n=>ok(D.hasScreen(n,'gameday'),`Bildschirm ${n}`));
ok(/data-mode-host/.test(read('js/views/spectator-view.js')),'Neu-Karte sitzt in der Kickoff-/Spielzug-Tafel');

// ---------- 3. Bausteine
const h=G.helmetSVG(2,'C',170);ok(/viewBox="0 0 140 110"/.test(h)&&/fill="#f2c21b"/.test(h)&&/fill="#1a1100">C</.test(h)&&/<circle cx="65" cy="42" r="17" fill="#ffffff"\/>/.test(h),'Helm C: Gelb, Buchstabe dunkel im weißen Kreis');
ok(G.HELMETS.map(x=>x.color).join()==='#2f6fe0,#e2482f,#f2c21b,#7a4fd6','Helme A Blau, B Rot-Orange, C Gelb, D Violett');
const gcss=read('css/themes/gameday.css');ok((gcss.match(/data:image\/svg\+xml/g)||[]).length===4&&!/url\("data:[^"]*#/.test(gcss),'Antwort-Helme A–D als eingebettete SVG (ohne rohes #)');
const players=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:i===1?'Christoph-Maximilian Langername':'Spieler '+i,avatar:'🦊',score:(n-i)*10,joinedAt:i}));
const ps=players(7);ok(G.jerseyIndex(ps,'p0')===0&&G.jerseyIndex(ps,'p5')===0&&G.jerseyColor(ps,'p1')==='#e2482f','Trikot-Farbe nach Beitritt, 5 Farben im Kreis');
ok(G.quarterLabel(2,'Musik & Sounds')==='2. Quarter · Musik & Sounds'&&G.quarterLabel(3,'Runde 3')==='3. Quarter'&&G.quarterLabel(2,'Runde 2 · Finale')==='2. Quarter · Finale','„Quarter“ statt Runde, ohne Doppelung');
ok(G.footballText('▲1 seit der letzten Runde')==='▲1 seit dem letzten Quarter','Handy-Texte im Football-Ton');

// ---------- 4. Lobby
const quiz={quiz:{title:'Show-Abend',settings:{theme:'gameday'},rounds:[{id:'r1',title:'Warm-up',questions:[{id:'a',type:'multiple-choice',category:'Musik',options:[{id:'a',text:'Sydney'},{id:'b',text:'Melbourne'},{id:'c',text:'Canberra'},{id:'d',text:'Perth'}],correctAnswer:'c'},{id:'b',type:'estimate',category:'Musik'},{id:'c',type:'buzzer',category:'Sport'}]},{id:'r2',title:'Musik & Sounds',questions:[{id:'d',type:'multiple-choice',category:'Geschichte & Politik'}]}]}};
const spots=G.fieldSpots(13);ok(spots.length===13&&spots.every(s=>s.x>=18&&s.x<=82&&s.y>=15&&s.y<=85),'Lobby: Plätze zwischen den Endzonen');
ok(new Set(spots.map(s=>s.x+':'+s.y)).size===13,'Lobby: keine zwei Spieler auf demselben Platz');
const lm=G.lobbyModel({quiz,players:players(30)});ok(lm.count===30&&lm.players.length===23&&lm.more.count===7&&!lm.free&&lm.size==='s','Lobby: ab 25 Spielern 23 + „+n weitere“');
const l5=G.lobbyModel({quiz,players:players(5)});ok(l5.free&&l5.size==='l','Lobby: gestrichelter freier Platz');
const lh=G.lobbyHTML({code:'YP5323',quiz,players:players(5)},'local');
ok(/data-morph="code"/.test(lh.html)&&/YP5323/.test(lh.html)&&/Raumcode/.test(lh.html)&&/5 Spieler auf dem Feld/.test(lh.html)&&/SYLA/.test(lh.html)&&/SPHERE/.test(lh.html)&&/Heute auf dem Plan:/.test(read('designs/gameday/scenes/gameday.js'))&&/frei/.test(lh.html),'Lobby: Anzeigetafel, Feld mit Endzonen, Spielmodi');
ok(/gd-yard-num[^>]*>50</.test(lh.html),'Lobby: Yard-Zahlen bis 50');

// ---------- 5. Runden-Intro
const st={code:'YP5323',quiz,players:players(5),currentRoundIndex:1,currentQuestionIndex:0,answers:{},scoredQuestionIds:[]};
const im=G.introModel(st,{question:quiz.quiz.rounds[1].questions[0]});ok(im.first&&im.quarter==='2. Quarter'&&im.title==='Musik & Sounds'&&im.count===1,'Intro: Quarter + Rundentitel');
const ih=G.introHTML(st,{question:quiz.quiz.rounds[1].questions[0]});ok(/Kickoff/.test(ih.html)&&/Nächstes Quarter/.test(ih.html)&&/2\. Quarter/.test(ih.html)&&/gd-kick-ball/.test(ih.html)&&/data-mode-host/.test(ih.html)&&/1 Frage</.test(ih.html),'Intro: Kickoff-Ball, LED-Tafel, Neu-Karten-Platz');
const sn=G.introHTML(Object.assign({},st,{currentRoundIndex:0,currentQuestionIndex:1}),{question:quiz.quiz.rounds[0].questions[1]});ok(/Nächster Spielzug/.test(sn.html)&&/Frage 2 \/ 4/.test(sn.html),'Intro: nächste Frage = neuer Spielzug');
ok(G.titleSize('Musik & Sounds')==='l'&&G.titleSize('Eine sehr lange Rundenüberschrift mit vielen Wörtern')==='xs','Intro: Titel wird kleiner statt abgeschnitten');

// ---------- 6. Spielerleiste
ok(JSON.stringify(G.barLayout(6))==='{"rows":1,"cols":6,"shown":6,"more":0}'&&G.barLayout(12).rows===2&&G.barLayout(12).cols===6&&G.barLayout(13).shown===11&&G.barLayout(13).more===2,'Leiste: ≤6 einzeilig, 7–12 zweizeilig, ab 13 Top 11 + „+n weitere“');
const bst=Object.assign({},st,{players:players(13),questionStartedAt:1,answers:{a:{p0:{answer:'c'}}}});
const bh=G.barHTML(bst,{question:{id:'a'}});ok((bh.match(/gd-dot is-on/g)||[]).length===1&&/\+2 weitere/.test(bh)&&(bh.match(/class="gd-bar-item"/g)||[]).length===11,'Leiste: grüner Punkt = geantwortet, +2 weitere');

// ---------- 7. Halbzeit-Tabelle
const rows=players(8).map((p,i)=>Object.assign({},p,{place:i+1,prevScore:p.score-5,prevPlace:i+1}));
const view={roundNo:1,roundTitle:'Warm-up',nextTitle:'Musik & Sounds',nextCount:6,hasArrows:false,rows};
const tm=G.tableModel(view,players(8));ok(tm.podium.length===3&&tm.podium.map(p=>p.place).join()==='2,1,3'&&tm.lanes.length===5&&tm.compact&&tm.cols===1,'Tabelle: Podest 2–1–3, alle anderen als Bahnen');
ok(tm.lanes.every(l=>l.pct>=4&&l.pct<=96)&&tm.lanes[0].pct>tm.lanes[4].pct,'Tabelle: Ball nach Punkten, immer sichtbar');
const tie=G.tableModel(Object.assign({},view,{rows:rows.map((r,i)=>Object.assign({},r,{place:i<2?1:r.place}))}),players(8));ok(tie.podium.filter(p=>p.slot===1).length===2,'Tabelle: Gleichstand = gleiche Podesthöhe');
const sh=G.standingsHTML({players:players(8),standings:{at:1}},view);ok(/Halbzeit-Tabelle/.test(sh.html)&&/nach dem 1\. Quarter · Warm-up/.test(sh.html)&&/Weiter mit <b>2\. Quarter · Musik &amp; Sounds<\/b> · 6 Fragen/.test(sh.html)&&(sh.html.match(/gd-lane-row/g)||[]).length===5,'Tabelle: Titel, Kopfzeile, Fuß');
const big=G.tableModel(Object.assign({},view,{rows:players(20).map((p,i)=>Object.assign(p,{place:i+1}))}),players(20));ok(big.lanes.length===17&&big.cols===3,'Tabelle: viele Spieler in Spalten, nie „+n weitere“');

// ---------- 8. Siegerehrung
const fin={players:players(6),scoredQuestionIds:['a','b'],answers:{a:{p0:{awardedPoints:100},p1:{awardedPoints:100}},b:{p0:{awardedPoints:50}}},highlights:[{title:'Buzzer-König',names:['Spieler 2'],detail:'3 Buzzer-Fragen gewonnen'},{title:'Treffsicher',names:['Spieler 0'],detail:'x'}]};
const aw=G.awards(fin);ok(aw[0].title==='MVP'&&aw[0].names[0]==='Spieler 0'&&aw[0].detail==='2 von 2 richtig','Auszeichnung MVP aus echten Treffern');
ok(aw.some(a=>a.title==='Schnellster Snap'&&a.names[0]==='Spieler 2')&&aw.some(a=>a.title==='Nächste Saison'&&a.names[0]==='Spieler 5')&&aw.filter(a=>a.title==='MVP').length===1&&aw.length<=4,'Highlights im Football-Ton + Nächste Saison (letzter Platz)');
const cm=G.ceremonyModel(fin);ok(cm.title==='Spieler 0 gewinnt'&&cm.podium.map(p=>p.slot).join()==='2,1,3','Siegerehrung: Podest 2–1–3');
const ch=G.ceremonyHTML(fin);ok(/Final · Champion/.test(ch.html)&&/gd-trophy/.test(ch.html)&&/gd-confetti/.test(ch.html)&&/gd-award/.test(ch.html),'Siegerehrung: Pokal, Konfetti, Auszeichnungen');
ok(/\.gd-podium--final \.gd-pod\.is-1 \.gd-pod-block\{height:250px/.test(sc)&&/is-2 \.gd-pod-block\{height:170px/.test(sc)&&/is-3 \.gd-pod-block\{height:120px/.test(sc),'Siegerehrung: echte Stufenhöhen 250/170/120');
ok(G.winnerSize('Christoph-Maximilian Langername gewinnt')==='s','lange Siegernamen kleiner, nicht abgeschnitten');

// ---------- 9. Handy-Ergebnis
const pst={code:'X',quiz,players:players(3),currentRoundIndex:0,currentQuestionIndex:0,answers:{a:{p1:{answer:'c',awardedPoints:100}}},scoredQuestionIds:['a'],roundSummaries:{}};
const pm=G.phoneResultModel({state:pst,playerId:'p1',record:{awardedPoints:100},solution:'Canberra',current:{question:quiz.quiz.rounds[0].questions[0]}});
ok(pm.verdict==='Touchdown'&&pm.points===100&&pm.helmet===2&&pm.letter==='C','Handy: TOUCHDOWN +100 mit Helm C');
const ph=G.phoneResultHTML({state:pst,playerId:'p1',record:{awardedPoints:100},solution:'Canberra',current:{question:quiz.quiz.rounds[0].questions[0]}});
ok(/Touchdown/.test(ph)&&/\+100/.test(ph)&&/C · Canberra/.test(ph)&&/Dein Platz/.test(ph)&&/nächste Spielzug/.test(ph),'Handy: Ergebnis-Karte wie Vorlage');
ok(G.phoneResultModel({state:pst,playerId:'p2',record:{awardedPoints:0},solution:'x',current:{question:{}}}).verdict==='Incomplete'&&G.phoneResultModel({state:pst,playerId:'p2',record:null}).verdict==='Kein Spielzug','Handy: daneben / keine Antwort');
ok(G.solutionHelmet({options:[{id:'x',text:'A'},{id:'y',text:'B'}]},'B')===1,'Helm der Lösung auch ohne correctAnswer (online versteckt)');

// ---------- 10. Moderator + Soundboard
ok(/#session-design\[data-design="gameday"\]/.test(sc)&&/background:#1d5a33/.test(sc),'Moderator-Hinweis „🏈 Design: Gameday“ gestaltet');
['menge','drumline','airhorn','pfiff','stadionorgel','marschfanfare'].forEach(n=>ok(SB.EXTRA.includes(n),`Soundboard-Klang ${n}`));
ok(SB.resolve('applaus',man).name==='menge'&&SB.resolve('falsch',man).name==='pfiff'&&SB.resolve('tusch',man).name==='airhorn'&&SB.resolve('richtig',man).kind==='builtin','Soundboard: Gameday-Klänge pro Knopf, Rest Standard');
ok(Object.values(man.soundboard).every(n=>SB.EXTRA.includes(n)),'Manifest nennt nur vorhandene Klänge');

// ---------- 11. Version + Doku
ok(/APP_VERSION = 'v(5[89]|[6-9]\d)'/.test(read('js/core/app.js')),'Version v58+');
ok(read('CHANGELOG.md').includes('## v58')&&/Gameday/.test(read('CLAUDE.md')),'Doku aktualisiert');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
