// v66: Winterzauber Paket 2 – Spielmodus-Szenen am Beamer und Handy (MC, Bild, Audio, Dilemma, Wahr/Falsch, Publikums-Duell, Buzzer, Schätzen, Wavelength, Zeitduell, Fight-List)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({style:{},append(){},setAttribute(){}}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,head:{append(){}},scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false}),CSS:{escape:s=>s}};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/standings.js');load('js/question-types/kit.js');load('js/question-types/registry.js');
['multiple-choice','consensus','fight-list','time-duel','true-false','survey'].forEach(t=>load(`js/question-types/types/${t}.js`));
load('designs/casino/scenes/casino.js');load('designs/casino/scenes/modes.js');load('designs/gameday/scenes/gameday.js');load('designs/gameday/scenes/modes.js');load('designs/winterzauber/scenes/winterzauber.js');load('designs/winterzauber/scenes/modes.js');
const D=sb.SylasphereDesigns,GM=sb.SylasphereWinterzauberModes;
const box=()=>({innerHTML:'',dataset:{},querySelector:()=>null,querySelectorAll:()=>[]});
// ---------- 1. Szenen registriert
const ALL=['multiple-choice','image-quiz','audio-quiz','consensus','true-false','survey','buzzer','estimate','wavelength','time-duel','fight-list'];
ALL.forEach(t=>ok(D.sceneFor(t,'beamer','winterzauber')&&D.sceneOwnsReveal(t,'winterzauber'),`Winterzauber-Beamer-Szene ${t} (inkl. Auflösung)`));
ok(D.sceneFor('estimate','phone','winterzauber')&&D.sceneFor('wavelength','phone','winterzauber'),'Handy-Szenen Schätzen + Wavelength');
ok(D.sceneLive('true-false','winterzauber')&&D.sceneLive('buzzer','winterzauber')&&D.sceneLive('fight-list','winterzauber')&&!D.sceneLive('multiple-choice','winterzauber'),'Live-Szenen: Wahr/Falsch, Buzzer, Fight-List');
ok(D.sceneFor('multiple-choice','beamer','casino')!==D.sceneFor('multiple-choice','beamer','winterzauber'),'Casino-Szenen bleiben unberührt');
const man=JSON.parse(read('designs/winterzauber/manifest.json'));ok(man.scenes.spielmodi==='scenes/modes.js'&&man.styles.includes('designs/winterzauber/scenes/modes.css'),'Manifest listet Paket 2');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>{const h=read(f);ok(/designs\/winterzauber\/scenes\/modes\.js\?v=\d+/.test(h)&&h.indexOf('designs/casino/scenes/modes.js')<h.indexOf('designs/winterzauber/scenes/modes.js'),`${f}: Winterzauber-Spielmodi nach den Casino-Modellen geladen`);});
ok(/designs\/winterzauber\/scenes\/modes\.css/.test(read('css/themes/index.css')),'modes.css importiert');
// ---------- 2. Multiple Choice: Kugel-Kacheln, Auflösung mit Balken + Trefferquote (ohne Antwort = falsch)
const players=[1,2,3,4,5].map(i=>({id:'p'+i,name:'Spieler '+i,avatar:'🦊',joinedAt:i}));
const mc={id:'q1',type:'multiple-choice',text:'Hauptstadt von Australien?',options:[{id:'a',text:'Sydney'},{id:'b',text:'Melbourne'},{id:'c',text:'Canberra'},{id:'d',text:'Perth'}],correctAnswer:'c'};
const res={entries:[{playerId:'p1',choice:'c'},{playerId:'p2',choice:'c'},{playerId:'p3',choice:'a'},{playerId:'p4',choice:'c'}]};
let c=box();GM.mcBeamer(mc,c,{players});ok((c.innerHTML.match(/class="wz-kugel"/g)||[]).length===4&&!/wzm-bar/.test(c.innerHTML),'Frage: 4 Kugel-Kacheln, keine Balken');
c=box();GM.mcBeamer(mc,c,{players,reveal:true,result:res});
ok(/wzm-col is-win/.test(c.innerHTML)&&(c.innerHTML.match(/wzm-col is-lose/g)||[]).length===3,'Auflösung: richtige Kachel hebt sich, andere gedimmt');
ok(/>60 %</.test(c.innerHTML)&&/3 von 5 richtig/.test(c.innerHTML)&&/Ohne Antwort zählt als falsch/.test(c.innerHTML)&&/Keine Antwort: Spieler 5/.test(c.innerHTML),'Trefferquote zählt Spieler ohne Antwort als falsch');
const tiles=GM.kugelTiles({rows:[{votes:3},{votes:1},{votes:0}],maxVotes:3},240);ok(tiles[0].bar===240&&tiles[1].bar===80&&tiles[2].bar===0,'Balkenhöhe nach Stimmen');
ok(/wzm-col is-win"><div class="wzm-bar-wrap">[\s\S]*?class="wz-holly wzm-tile-holly"/.test(c.innerHTML)&&(c.innerHTML.match(/wzm-tile-holly/g)||[]).length===1,'richtige Kachel mit Stechpalme (nur eine)');
// ---------- 3. Bild/Audio: Jumbotron + Equalizer nur bei laufendem Audio
c=box();GM.mediaBeamer(Object.assign({},mc,{type:'image-quiz',image:'x.png'}),c,{players},'image');ok(/wzm-frame/.test(c.innerHTML)&&/wzm-wtile/.test(c.innerHTML),'Bilderquiz: Goldrahmen + Kugel-Kacheln');
c=box();GM.mediaBeamer(Object.assign({},mc,{type:'audio-quiz',audio:'a.mp3'}),c,{players},'audio');ok((c.innerHTML.match(/<i style="--h/g)||[]).length===GM.EQ_BARS&&/Kamin-Radio/.test(c.innerHTML)&&/<audio/.test(c.innerHTML),'Audio-Quiz: Kamin-Radio mit goldenem Equalizer + Audio');
const mcss=read('designs/winterzauber/scenes/modes.css');ok(/\.wzm-media\.is-playing \.wzm-eq i\{[^}]*animation:wzm-eq/.test(mcss)&&!/^\.wzm-eq i\{[^}]*animation/m.test(mcss),'Equalizer läuft nur mit .is-playing');
const mjs=read('designs/winterzauber/scenes/modes.js');ok(/addEventListener\('play'/.test(mjs)&&/addEventListener\('pause'/.test(mjs)&&/sylasphere:media/.test(mjs),'Equalizer hört auf Play/Pause und Song-Ausschnitte');
// ---------- 4. Dilemma: VS, Gleichstand = niemand Punkte
const dl={id:'d',type:'consensus',text:'Kaffee oder Schokolade?',options:[{id:'a',text:'Kaffee'},{id:'b',text:'Schokolade'}]};
c=box();GM.dilemmaBeamer(dl,c,{players,reveal:true,result:{entries:[{playerId:'p1',choice:'a'},{playerId:'p2',choice:'b'}],noMajority:true,winningOptionIds:[]}});
ok(/>VS</.test(c.innerHTML)&&/Gleichstand/.test(c.innerHTML)&&/niemand bekommt Punkte/.test(c.innerHTML)&&!/wzm-col is-win/.test(c.innerHTML),'Dilemma-Gleichstand: niemand gewinnt');
c=box();GM.dilemmaBeamer(dl,c,{players,reveal:true,result:{entries:[{playerId:'p1',choice:'a'},{playerId:'p2',choice:'a'},{playerId:'p3',choice:'b'}],winningOptionIds:['a']}});ok(/wzm-col is-win wzm-dl/.test(c.innerHTML)&&/Mehrheit gewinnt/.test(c.innerHTML),'Dilemma: Mehrheit leuchtet');
// ---------- 5. Wahr/Falsch + Publikums-Duell
const tf={id:'t',type:'true-false',text:'Mond',correctAnswer:'false'};
c=box();GM.trueFalseBeamer(tf,c,{players,answers:{p1:{},p2:{}}});ok(/wzm-wrap--green/.test(c.innerHTML)&&/wzm-wrap--red/.test(c.innerHTML)&&/Welche Seite\?/.test(c.innerHTML)&&/>2</.test(c.innerHTML)&&!/Tipps auf dieser Seite/.test(c.innerHTML),'Wahr/Falsch: Geschenkpapier Grün/Rot, nur Zahl der Tipps (nichts verraten)');
c=box();GM.trueFalseBeamer(tf,c,{players,reveal:true,result:{entries:[{playerId:'p1',choice:'false'},{playerId:'p2',choice:'true'}]}});ok(/wzm-wrap wzm-wrap--red is-win/.test(c.innerHTML)&&/auf dieser Seite · richtig/.test(c.innerHTML)&&/wzm-wrap-holly/.test(c.innerHTML),'Wahr/Falsch: richtige Seite leuchtet mit Stechpalme');
const sv={id:'s',type:'survey',text:'Strand',options:[{id:'a',text:'Handtuch',value:34},{id:'b',text:'Sonnencreme',value:27},{id:'c',text:'Buch',value:9}]};
c=box();GM.surveyBeamer(sv,c,{players});ok((c.innerHTML.match(/<em>noch dunkel<\/em>/g)||[]).length===3&&!/Handtuch/.test(c.innerHTML)&&/100 Gäste befragt/.test(c.innerHTML),'Publikums-Duell: Holzschild-Tafel verdeckt („noch dunkel“, „100 Gäste befragt“)');
c=box();GM.surveyBeamer(sv,c,{players,reveal:true,result:{entries:[{playerId:'p1',choice:'a'}]}});ok(/wzm-sv is-open is-top/.test(c.innerHTML)&&/Handtuch/.test(c.innerHTML)&&/>34</.test(c.innerHTML),'Publikums-Duell: Auflösung mit Werten, Top-Antwort markiert');
// ---------- 6. Buzzer „SNAP!“: Reihenfolge nach Zeit, Schnellster groß
const order=GM.buzzOrder({p2:{submittedAt:1700},p1:{submittedAt:1420},p3:{submittedAt:2050}},1000,players,['p3']);
ok(order.map(o=>o.id).join()==='p1,p2,p3'&&order[0].sec===0.42&&order[2].out,'Buzzer: Reihenfolge nach Zeit, gesperrte markiert');
ok(GM.secText(0.42)==='0,42 s','Zeit mit Komma');
c=box();GM.buzzerBeamer({id:'b',type:'buzzer',text:'Donau?'},c,{players,startedAt:1000,answers:{p2:{submittedAt:1700},p1:{submittedAt:1420}},result:{kind:'buzzer',status:'locked',contenderId:'p1',eliminatedIds:[]}});
ok(/Kling!/.test(c.innerHTML)&&/Zuerst geklingelt/.test(c.innerHTML)&&/wzm-bell-icon/.test(c.innerHTML)&&/0,42 s/.test(c.innerHTML)&&/2\. Spieler 2/.test(c.innerHTML),'Buzzer-Beamer: goldene Glocke „Kling!“, Schnellster, Liste');
ok(/content:"Kling!"/.test(mcss)&&/#submit-answer:not\(\[hidden\]\)::after\{[^}]*inset:0;display:flex;align-items:center;justify-content:center/.test(mcss),'Handy-Buzzer: „Kling!“ exakt mittig');
// ---------- 7. Schätzen: Yard-Skala, Schilder überlappen nie
ok(GM.garlandTicks(150,250).map(t=>t.value).join()==='150,160,170,180,190,200,210,220,230,240,250'&&GM.garlandTicks(0,10).every((t,i)=>t.bulb===GM.BULBS[i%4]),'Girlanden-Skala in 10 Abschnitten mit Glühbirnen');
const tips=[200,203,204,204,206,207,209,210,210,211].map((v,i)=>({frac:(v-150)/100,value:v,name:i===3?'Christoph-Maximilian Langername':'Spieler '+i}));
const lanes=GM.estimateLanes(tips,1500);
const boxes=lanes.map(t=>({lane:t.lane,from:t.frac*1500-22,to:t.frac*1500+30+t.labelW}));
ok(!boxes.some((a,i)=>boxes.some((b,j)=>i!==j&&a.lane===b.lane&&a.from<b.to+12&&b.from<a.to+12)),'Schätzen: Plätzchen + Schild zweier Tipps überlappen nie');
ok(GM.estimateLanes([{frac:.1,value:1,name:'A'},{frac:.9,value:2,name:'B'}]).every(t=>t.lane===0),'weit auseinander = gleiche Bahn');
c=box();GM.estimateBeamer({id:'e',type:'estimate',text:'Knochen',min:150,max:250,unit:'Knochen',correctAnswer:206},c,{players,reveal:true,result:{entries:[{playerId:'p1',name:'Spieler 1',mark:204,points:120,correct:true},{playerId:'p2',name:'Spieler 2',mark:190,points:0}]}});
ok(/Lösung/.test(c.innerHTML)&&/>206</.test(c.innerHTML)&&/wzm-marker/.test(c.innerHTML)&&/class="wz-star wzm-marker-star"/.test(c.innerHTML)&&/wzm-garland/.test(c.innerHTML)&&/nur 2 daneben!/.test(c.innerHTML)&&/Spieler 1<\/b> · 204/.test(c.innerHTML),'Schätzen: Lösung auf dem Holzschild, Goldmarke mit Stern über der Girlande, knappster Tipp');
// ---------- 8. Wavelength: Zonen über den Rand, Linien mit Plakette + Punkten
const wl={id:'w',type:'wavelength',text:'Ananas auf Pizza',target:60,zones:[3,7,11],leftLabel:'Unterschätzt',rightLabel:'Überschätzt',clue:'Ananas'};
c=box();GM.wavelengthBeamer(wl,c,{players});ok(!/wzm-wl-zone/.test(c.innerHTML)&&/Ananas/.test(c.innerHTML)&&/Unterschätzt/.test(c.innerHTML),'Wavelength-Frage: Zonen verdeckt');
c=box();GM.wavelengthBeamer(wl,c,{players,reveal:true,result:{entries:players.map((p,i)=>({playerId:p.id,name:p.name,mark:{v:50+i*4,p:i<3?4:0},points:i<3?200:0}))}});
ok((c.innerHTML.match(/wzm-wl-zone--/g)||[]).length>=3&&(c.innerHTML.match(/class="wzm-wl-tag/g)||[]).length===5&&(c.innerHTML.match(/wzm-wl-line/g)||[]).length===5&&/daneben/.test(c.innerHTML),'Wavelength-Auflösung: Zonen, jede Linie mit Schild (Plätzchen, Name, Punkte)');
const outerR=Number((c.innerHTML.match(/wzm-wl-zone--4" d="M600,610 L[\d.]+,[\d.]+ A(\d+)/)||[])[1]);ok(outerR>GM.WL.rim,'Lösungszonen reichen über den Rand hinaus');
// ---------- 9. Zeitduell + Fight-List
ok(/Am Zug/.test(mjs)&&/Als Nächstes/.test(mjs)&&/danach: /.test(mjs)&&/duelModel/.test(mjs),'Zeitduell: Am Zug / Als Nächstes / danach – Modell für beliebig viele Spieler');
const many=Array.from({length:12},(_,i)=>({id:'m'+i,name:'Mitspieler mit langem Namen '+i,avatar:'🦊',joinedAt:i}));
c=box();GM.fightBeamer({id:'f',type:'fight-list',text:'Kontinente',maxEntries:5,correctAnswers:['Asien']},c,{players:many,answers:{m1:{}}});ok(/wzm-fl-n12/.test(c.innerHTML)&&(c.innerHTML.match(/class="wzm-fl-p/g)||[]).length===12&&!/abgegeben/.test(c.innerHTML),'Fight-List: alle Spieler, bei vielen kurzer Status');
// ---------- 10. CSS-Regeln: ruhige Variante, kein vh/vw, Namen nicht kürzen
const red=mcss.slice(mcss.lastIndexOf('Ruhige Variante'));
const anim=[...new Set([...mcss.slice(0,mcss.lastIndexOf('Ruhige Variante')).matchAll(/(\.[a-z][\w-]*(?:\.[\w-]+)?(?:\s\.[\w-]+)?)\{[^}]*animation:wzm-/g)].map(m=>m[1].trim().split(' ').pop()))];
ok(anim.length>=6&&anim.every(a=>red.includes(a.replace(/^\.wzm-media\.is-playing$/,'.wzm-media.is-playing'))),`alle Animationen mit ruhiger Variante (${anim.filter(a=>!red.includes(a))})`);
ok(!/[^-]\b\d+(vh|vw)\b/.test(mcss.replace(/var\(--v[hw],1v[hw]\)/g,'')),'kein vh/vw direkt');
ok(!/ellipsis|line-clamp/.test(mcss),'Namen werden nie gekürzt');
ok(!/https?:\/\/(?!www\.w3\.org)/.test(mcss+mjs),'keine externen Ressourcen');
// ---------- 11. Winterzauber-Extras: Sanduhr, Goldrahmen im Duell, Wavelength-Goldpunkte, Kugel-Pendeln am Handy
ok(GM.sandClock(null)===null&&GM.sandClock(16000,10000)==='0:06'&&GM.sandClock(5000,10000)==='0:00','Sanduhr: Restzeit 0:06, ohne Zeitlimit keine');
c=box();GM.fightBeamer({id:'f',type:'fight-list',text:'Plätzchen',maxEntries:5,correctAnswers:['Zimtsterne']},c,{players,answers:{},endsAt:Date.now()+6000});ok(/Sanduhr/.test(c.innerHTML)&&/wzm-sand-time/.test(c.innerHTML),'Fight-List: Sanduhr am Beamer');
c=box();GM.wavelengthBeamer(wl,c,{players});ok((c.innerHTML.match(/<circle cx="[\d.]+" cy="[\d.]+" r="5"\/>/g)||[]).length===49,'Wavelength: Goldrand gepunktet');
ok(/\.duel\.wzm-duel \.duel-stage\{[^}]*linear-gradient\(135deg,#d9a441/.test(mcss),'Zeitduell: Bild im Goldrahmen');
ok(/is-selected \.answer-index\{[^}]*animation:wz-swing/.test(read('css/themes/winterzauber.css')),'Handy: Kugel pendelt beim Einloggen');
ok(/endsAt: state\.questionEndsAt/.test(read('js/views/spectator-view.js')),'Beamer reicht das Fragen-Ende an die Szenen weiter');
ok(D.sceneFor('multiple-choice','beamer','gameday')&&D.sceneFor('multiple-choice','beamer','gameday')!==D.sceneFor('multiple-choice','beamer','winterzauber'),'Gameday-Szenen bleiben unberührt');
ok(/APP_VERSION = 'v(6[6-9]|[7-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v66 – '),'Version + Changelog');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
