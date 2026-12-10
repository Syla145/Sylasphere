// v48: Design-Revolution Phase C1 – Casino-Szenen Paket 1 (Lobby, Runden-Intro, Spielerleiste, Zwischenstand, Siegerehrung, Moderator-Hinweis, Handy-Rahmen)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false})};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/standings.js');load('designs/casino/scenes/casino.js');
const Th=sb.SylasphereThemes,D=sb.SylasphereDesigns,C=sb.SylasphereCasino,S=sb.SylasphereStandings;
// ---------- 1. Casino ist ein auswählbares Design
const casino=Th.list().find(t=>t.id==='casino');
ok(casino&&casino.name==='Casino-Nacht'&&casino.fx&&casino.calmModerator&&casino.badge==='♠'&&casino.short==='Casino','THEMES: Casino-Nacht mit ruhigem Moderator + Hinweis ♠');
const m=JSON.parse(read('designs/casino/manifest.json'));ok(m.ready===true&&m.scenes.bildschirme==='scenes/casino.js'&&exists('designs/casino/scenes/casino.js')&&exists('designs/casino/scenes/casino.css'),'Manifest: bereit, Szenen-Datei vorhanden');
const idx=read('css/themes/index.css');ok(/casino\.css/.test(idx)&&/designs\/casino\/tokens\.css/.test(idx)&&/designs\/casino\/scenes\/casino\.css/.test(idx),'CSS: Design, Tokens und Szenen importiert');
// Farbvariablen vollständig + Kontrast (wie tests/v29-themes.js)
const main=read('css/main.css');const rootBlock=main.slice(main.indexOf(':root{'),main.indexOf('}',main.indexOf(':root{')));
const vars=[...new Set([...rootBlock.matchAll(/(--[a-z0-9-]+):/g)].map(x=>x[1]))].filter(v=>!['--max','--font-body','--font-display','--font-title','--display-transform','--display-spacing','--radius','--radius-sm'].includes(v));
const css=read('css/themes/casino.css');const start=css.indexOf('html[data-theme="casino"]{');const block=css.slice(start,css.indexOf('\n}',start));
const missing=vars.filter(v=>!block.includes(v+':'));ok(start>0&&!missing.length,`casino.css: alle Variablen (fehlend: ${missing})`);
const hex=h=>{h=h.replace('#','');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))};const lum=c=>{c=c.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const ratio=(a,b)=>{const x=lum(a),y=lum(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05)};const tok=n=>{const r=block.match(new RegExp(`${n}:(#[0-9a-fA-F]{6})\\b`));return r?hex(r[1]):null};
[['--text','--panel',7],['--text','--bg',7],['--muted','--panel',4.5],['--accent-text','--panel',4.5],['--accent2-text','--panel',4.5],['--success-text','--panel',4.5],['--danger-text','--panel',4.5],['--on-accent','--accent',4.5],['--on-success','--success',4.5]].forEach(([f,b,n])=>{const r=tok(f)&&tok(b)?ratio(tok(f),tok(b)):0;ok(r>=n,`Kontrast ${f}/${b} = ${r.toFixed(2)} ≥ ${n}`);});
ok(ratio(hex('#141414'),hex('#f7f3ea'))>=7&&ratio(hex('#c8102e'),hex('#f7f3ea'))>=4.5,'Spielkarten: Schwarz/Rot auf Creme gut lesbar');
ok(/nth-child\(4n\+1\) \.answer-index::after\{content:"♠"\}/.test(css)&&/content:"♥"/.test(css)&&/content:"♦"/.test(css)&&/content:"♣"/.test(css),'A–D = ♠♥♦♣ (Buchstabe + Symbol, nie nur Farbe)');
ok(!/https?:\/\//.test(css+read('designs/casino/scenes/casino.css')+read('designs/casino/scenes/casino.js').replace(/https\?:\\\/\\\//g,'')),'keine externen Ressourcen');
ok(!/\.mp3|\.wav|\.ogg|new Audio/.test(read('js/themes/casino.js')),'Töne im Browser erzeugt');
// ---------- 2. Bildschirm-Haken (designs.js)
['lobby','round-intro','player-bar','standings','ceremony','phone-result'].forEach(n=>ok(D.SCREENS.includes(n)&&D.hasScreen(n,'casino'),`Bildschirm ${n} registriert`));
ok(D.screen('lobby',{},'neon')===null&&!D.hasScreen('lobby','kart'),'andere Designs: bisherige Darstellung');
D.registerScreen('test','lobby',()=>{throw new Error('kaputt')});ok(D.screen('lobby',{},'test')===null,'Fehler im Bildschirm → bisherige Darstellung');
Th.apply('casino');Th.setBrand(true);ok(!D.hasScreen('lobby'),'Marken-Seite (Moderator): keine Casino-Bildschirme');Th.setBrand(false);ok(D.hasScreen('lobby'),'Beamer/Handy im Casino-Design: Bildschirme aktiv');
// ---------- 3. Daten
const players=n=>Array.from({length:n},(_,i)=>({id:'p'+i,name:i===1?'Christoph-Maximilian Langername':'Spieler '+i,avatar:'🦊',score:(n-i)*10,joinedAt:i}));
const quiz={quiz:{title:'Show-Abend',settings:{theme:'casino'},rounds:[{id:'r1',title:'Warm-up',questions:[{id:'a',type:'multiple-choice',category:'Musik'},{id:'b',type:'estimate',category:'Musik'},{id:'c',type:'buzzer',category:'Sport'}]},{id:'r2',title:'Runde 2 · Finale',questions:[{id:'d',type:'multiple-choice',category:'Geschichte & Politik'}]}]}};
// Jetons: feste Farbe nach Beitritt
const ps=players(10);ok(C.chipIndex(ps,'p0')===0&&C.chipIndex(ps,'p9')===1&&C.chipColor(ps,'p2')===C.CHIPS[2],'Jeton-Farbe nach Beitritts-Reihenfolge, 8 Farben im Kreis');
ok(C.chipIndex(ps.slice().reverse(),'p3')===3,'Farbe unabhängig von der Punkte-Reihenfolge');
// Lobby: Plätze rund um den Tisch, Raumcode, Spielmodi
const seats=C.seats(6);ok(seats.length===6&&seats[0].x===50&&seats[0].y<10&&seats.every(s=>s.x>=10&&s.x<=90&&s.y>=7&&s.y<=93),'Lobby: 6 Plätze rund um das Oval, Start oben');
const lm=C.lobbyModel({quiz,players:players(25)});ok(lm.count===25&&lm.players.length===19&&lm.more.count===6&&lm.size==='s','Lobby: ab 21 Spielern 19 Plätze + „+n weitere“');
const lh=C.lobbyHTML({code:'YP5323',quiz,players:players(3)},'local');ok(/data-morph="code"/.test(lh.html)&&/YP5323/.test(lh.html)&&/data-morph="p-p0"/.test(lh.html)&&/Platz nehmen/.test(lh.html)&&/3 Spieler am Tisch/.test(lh.html)&&/SHOW-ABEND|Show-Abend · Casino-Nacht/.test(lh.html),'Lobby: Neon-Code, Jetons mit Morph-Namen, Kopfzeile');
ok(/Heute am Tisch:/.test(read('designs/casino/scenes/casino.js'))&&/Scannen &amp; mitspielen/.test(lh.html),'Lobby: QR rechts + „Heute am Tisch“');
// Runden-Intro: Walzen Runde / Thema / Fragen
const im=C.introModel({quiz,currentRoundIndex:0,currentQuestionIndex:0},{question:quiz.quiz.rounds[0].questions[0]});
ok(im.first&&im.reels.map(r=>r.text).join('|')==='Runde 1|Musik|3 Fragen','Runden-Intro: Walzen bleiben auf Runde / Thema / Fragenanzahl stehen');
const im2=C.introModel({quiz,currentRoundIndex:1,currentQuestionIndex:0},{question:quiz.quiz.rounds[1].questions[0]});ok(im2.reels[2].text==='1 Frage'&&im2.reels[1].size==='xs','Einzahl „1 Frage“, langes Thema → kleinere Schrift statt abschneiden');
ok(C.roundLabel(2,'Runde 2 · Finale')==='Runde 2 · Finale'&&C.roundLabel(1,'Warm-up')==='Runde 1 · Warm-up','Rundentitel ohne doppeltes „Runde 2 · Runde 2“');
const ih=C.introHTML({quiz,currentRoundIndex:0,currentQuestionIndex:0},{question:quiz.quiz.rounds[0].questions[0]});ok(/cz-slot/.test(ih.html)&&(ih.html.match(/cz-reel"/g)||[]).length===3&&/cz-bulbs/.test(ih.html),'Spielautomat mit 3 Walzen + Lauflichtern');
const ih2=C.introHTML({quiz,currentRoundIndex:0,currentQuestionIndex:1},{question:quiz.quiz.rounds[0].questions[1]});ok(/cz-deal/.test(ih2.html)&&!/cz-slot/.test(ih2.html)&&/Frage 2 \/ 4/.test(ih2.html),'Weitere Fragen der Runde: Karte statt Spielautomat');
// Spielerleiste
const L=C.barLayout;ok(JSON.stringify([L(3),L(6)].map(x=>[x.rows,x.cols,x.shown,x.more]))==='[[1,3,3,0],[1,6,6,0]]','Leiste: bis 6 einzeilig');
ok(JSON.stringify([L(7),L(12)].map(x=>[x.rows,x.cols,x.shown,x.more]))==='[[2,4,7,0],[2,6,12,0]]','Leiste: 7–12 zweizeilig');
ok(JSON.stringify([L(13),L(30)].map(x=>[x.rows,x.cols,x.shown,x.more]))==='[[2,6,11,2],[2,6,11,19]]','Leiste: ab 13 die besten 11 + „+n weitere“');
const st={quiz,players:players(14),answers:{a:{p0:{answer:'x'},p3:{answer:'y'}}},questionStartedAt:1,scoredQuestionIds:[]};
const bm=C.barModel(st,{question:{id:'a'}});ok(bm.items.length===11&&bm.items[0].id==='p0'&&bm.items[0].answered&&!bm.items[1].answered&&bm.items[3].answered,'Leiste: Rangfolge, grüner Punkt = hat geantwortet');
const bh=C.barHTML(st,{question:{id:'a'}});ok(/\+3 weitere/.test(bh)&&(bh.match(/cz-dot is-on/g)||[]).length===2&&/data-morph="p-p0"/.test(bh)&&/Christoph-Maximilian Langername/.test(bh),'Leiste: „+3 weitere“, Punkte, volle Namen, Morph');
ok(/\.cz-bar-name\{[^}]*overflow-wrap:anywhere/.test(read('designs/casino/scenes/casino.css'))&&!/\.cz-bar-name\{[^}]*(ellipsis|nowrap)/.test(read('designs/casino/scenes/casino.css')),'Namen umbrechen, nie abschneiden');
// Zwischenstand: Chip-Türme
const ps2=[{id:'a',name:'Anna',score:499,joinedAt:1},{id:'b',name:'Ben',score:459,joinedAt:2},{id:'c',name:'Cem',score:0,joinedAt:3}];
const stand={quiz,players:ps2,currentRoundIndex:1,standings:{roundId:'r2',at:5},roundSummaries:[{roundId:'r1',standings:[{id:'a',score:100},{id:'b',score:200},{id:'c',score:50}]}]};
const v=S.view(stand);const tm=C.towersModel(v,ps2);
ok(tm.towers[0].id==='a'&&tm.towers[0].lead&&tm.towers[0].chips===28&&tm.towers[2].chips===0,'Türme: Höhe ∝ Punkte, „Führt“ über Platz 1');
ok(tm.towers[0].move==='▲1'&&tm.towers[1].move==='▼1'&&tm.swaps&&tm.towers[0].startOrder===1,'Türme: ▲/▼ und Platztausch (Start in alter Reihenfolge)');
const sh=C.standingsHTML(stand,v);ok(/Die Türme wachsen/.test(sh.html)&&/data-count-to="499"/.test(sh.html)&&/Zwischenstand nach Runde 2 · Finale/.test(sh.html)&&typeof sh.mount==='function','Zwischenstand: Titel, Hochzählen, Morph-Animation');
// Siegerehrung: Jackpot, Podest, 4 Auszeichnungen
const fin={quiz,players:ps2,scoredQuestionIds:['a','b','c'],answers:{a:{a:{awardedPoints:100},b:{awardedPoints:0}},b:{a:{awardedPoints:50},b:{awardedPoints:80}},c:{a:{awardedPoints:20}}},highlights:[{title:'Treffsicher',names:['Anna'],detail:'bei 3 von 3 Fragen gepunktet'},{title:'Punkte-Rakete',names:['Anna'],detail:'+100 P'}]};
const aw=C.awards(fin);ok(aw.length===4&&aw[0].title==='Treffsicher'&&aw.some(a=>a.title==='Glückssträhne'&&/3 richtige/.test(a.detail)),'4 Auszeichnungen aus echten Daten (Highlights + Glückssträhne …)');
const cm=C.ceremonyModel(fin);ok(cm.title==='Anna gewinnt'&&cm.podium.map(p=>p.id).join()==='b,a,c'&&cm.podium[1].slot===1,'Podest 2-1-3, Sieger-Titel');
const tie=C.ceremonyModel({players:[{id:'x',name:'X',score:5},{id:'y',name:'Y',score:5}]});ok(tie.tie&&/teilen den Jackpot/.test(tie.title),'Gleichstand: geteilter Jackpot');
ok(/7 7 7/.test(C.ceremonyHTML(fin).html)&&/Jackpot/.test(C.ceremonyHTML(fin).html),'Jackpot 7-7-7');
// Handy-Ergebnis
const pr=C.phoneResultModel({state:stand,playerId:'b',record:{awardedPoints:100},solution:'C · Canberra'});ok(pr.verdict==='Richtig'&&pr.points===100&&pr.place.place===2&&/40 P hinter Anna/.test(pr.place.gapText)&&/▼1/.test(pr.place.moveText),'Handy: „+100“, Platz 2 · 40 P hinter Anna, Veränderung');
ok(/\+100/.test(C.phoneResultHTML({state:stand,playerId:'b',record:{awardedPoints:100},solution:'x'}))&&C.phoneResultModel({state:stand,playerId:'c',record:null}).verdict==='Keine Antwort','Ergebnis-Karte HTML + ohne Antwort');
// ---------- 4. Einbindung
const sv=read('js/views/spectator-view.js');ok(["'lobby'","'ceremony'","'round-intro'","'standings'","'player-bar'"].every(n=>sv.includes(`paintScreen(`)&&sv.includes(n)),'Beamer nutzt alle Bildschirme');
const pv=read('js/views/player-view.js');ok(pv.includes("screen('phone-result'")&&pv.includes('dataset.chip'),'Handy: Ergebnis-Karte + Jeton-Farbe');
const mv=read('js/views/moderator-view.js');ok(/function syncCalmDesign/.test(mv)&&mv.includes('calmModerator')&&read('moderator.html').includes('id="session-design"'),'Moderator: ruhige Marke + Hinweis „♠ Design: Casino“');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>ok(/designs\/casino\/scenes\/casino\.js\?v=\d+/.test(read(f)),`${f}: Szenen eingebunden`));
// ---------- 5. Ruhige Variante
const sc=read('designs/casino/scenes/casino.css');const red=sc.slice(sc.indexOf('Ruhige Variante'));
['.cz-reel-strip','.cz-bulbs i','.cz-stack i','.cz-seven-strip','.cz-podium-block','.cz-seat.is-new .cz-jeton','.cz-neon-code','.cz-result','.cz-award'].forEach(s=>ok(red.includes(`html[data-motion="reduced"] ${s}`),`ruhige Variante: ${s}`));
ok(/calm \|\| !m\.swaps/.test(read('designs/casino/scenes/casino.js')),'Platztausch (FLIP) nur bei voller Bewegung');
// ---------- Version + Doku
ok(/APP_VERSION = 'v(4[89]|[5-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v48')&&/zuletzt \*\*v(4[89]|[5-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v48 + Doku');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
