// v50: Design-Revolution Phase C3 – Casino-Szenen Paket 3 (restliche Spielmodi, Themen-Brett, Einsatz-Finale)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({style:{},append(){},setAttribute(){}}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,head:{append(){}},scripts:[],visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console:Object.assign({},console,{warn(){}}),JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false}),CSS:{escape:s=>s}};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/designs.js');load('js/core/show-formats.js');load('js/question-types/kit.js');load('js/question-types/registry.js');
load('designs/casino/scenes/casino.js');load('designs/casino/scenes/modes.js');load('designs/casino/scenes/modes2.js');
const D=sb.SylasphereDesigns,M2=sb.SylasphereCasinoModes2,S=sb.SylasphereShow;
// ---------- 1. Registrierung
const OWN=['higher-lower','sort','matching'];
const DRESS=['pinpoint','hotspot','song-reveal','image-reveal','clue-cascade','grid','gap-text','ranking','target-sum','near-miss','letter-quiz'];
OWN.forEach(t=>ok(D.sceneFor(t,'beamer','casino')&&D.sceneOwnsReveal(t,'casino'),`${t}: eigene Szene inkl. Auflösung`));
DRESS.forEach(t=>ok(D.sceneFor(t,'beamer','casino')&&!D.sceneOwnsReveal(t,'casino'),`${t}: eingekleidet, Auflösung wie bisher darunter`));
ok(D.sceneOwnsReveal('multiple-choice','casino'),'v49-Szenen besitzen ihre Auflösung weiterhin');
ok(!D.sceneOwnsReveal('sort','neon')&&!D.sceneFor('sort','beamer','neon'),'andere Designs: bisherige Darstellung');
ok(D.sceneFor('pinpoint','phone','casino')&&D.sceneFor('matching','phone','casino'),'Handy: Punktlandung (Kleiner/Größer/Neu) + Zuordnen (ziehen + ▲▼)');
ok(D.sceneLive('higher-lower','casino')&&!D.sceneLive('song-reveal','casino'),'Höher/Tiefer zeichnet bei neuen Tipps neu');
ok(['show-board','final-wager','final-reveal'].every(n=>read('js/core/designs.js').includes(`'${n}'`)),'neue Bildschirme im Register');
['zuschauer.html','spieler.html','moderator.html'].forEach(f=>ok(/designs\/casino\/scenes\/modes2\.js\?v=\d+/.test(read(f)),`${f}: modes2.js eingebunden`));
ok(/designs\/casino\/scenes\/modes2\.css/.test(read('css/themes/index.css')),'modes2.css importiert');
ok(JSON.parse(read('designs/casino/manifest.json')).scenes.spielmodi2==='scenes/modes2.js','Manifest listet Paket 3');
// ---------- 2. Modelle
const players=['a','b','c'].map((id,i)=>({id,name:['Anna','Bernadette-Sophie Langername','Chris'][i],avatar:'🦊',score:[300,200,100][i]}));
const hq={id:'h',cards:[{label:'Eiffelturm',value:330},{label:'Big Ben',value:96},{label:'Burj',value:828}]};
let hm=M2.hlModel(hq,{players,answers:{a:{answer:['lower','higher']},b:{answer:['higher','higher']}}});
ok(hm.cards[0].open&&!hm.cards[1].open&&hm.steps[0].up.length===1&&hm.steps[0].down.length===1&&hm.steps[0].expected===null,'Höher/Tiefer: nur erste Karte offen, Tipps je Übergang');
hm=M2.hlModel(hq,{players,reveal:true,result:{entries:[{playerId:'a',answer:'Niedriger · Höher'}]}});
ok(hm.cards.every(c=>c.open)&&hm.steps[0].expected==='lower'&&hm.steps[1].expected==='higher'&&hm.steps[0].down[0].id==='a','Höher/Tiefer Auflösung (auch aus Antwort-Texten)');
const sm=M2.sortModel({id:'s',items:['C','A','B'],correctOrder:['A','B','C']},{reveal:true,result:{entries:[{playerId:'a',name:'Anna',answer:'A · B · C'},{playerId:'b',name:'B',answer:'B · A · C'}]}});
ok(sm.items.join()==='A,B,C'&&sm.all.length===1&&sm.part[0].hits===1,'Sortieren: richtige Reihenfolge + Treffer');
const mm=M2.matchModel({id:'m',pairs:[{left:'Paris',right:'Frankreich'},{left:'Rom',right:'Italien'}]},{reveal:true,result:{entries:[{playerId:'a',name:'Anna',answer:'Paris → Frankreich · Rom → Italien'},{playerId:'b',name:'B',answer:'Paris → Italien · Rom → Frankreich'}]}});
ok(mm.rows[0].hits===2&&mm.rows[1].hits===0&&mm.links.length===2&&mm.links.every(l=>l.to>=0),'Zuordnen: Antworten „links → rechts“ werden richtig gezählt');
const pm=M2.pinpointModel({},{result:{entries:[{playerId:'a',mark:{rad:8},correct:true},{playerId:'b',mark:{rad:3},correct:true},{playerId:'c',mark:{rad:2},correct:false}]}});
ok(pm.best.playerId==='b'&&pm.hits.length===2&&pm.miss.length===1,'Punktlandung: kleinster Treffer gewinnt');
ok(M2.shortName('Bernadette-Sophie Langername')==='Bernadette-Sophie Langername','v55: Namen werden nie gekürzt (auch nicht auf dem Brett)');
// ---------- 3. Themen-Brett
const round={id:'r',format:'board',board:{topics:['Erdkunde','Tiere'],values:[100,300]},questions:[{id:'q1',cell:{t:0,v:0}},{id:'q2',cell:{t:1,v:0}},{id:'q3',cell:{t:0,v:1}},{id:'q4',cell:{t:1,v:1}}]};
const show={kind:'board',phase:'play',order:['a','b'],cycle:['a','b'],active:'a',used:{q2:{by:'b',correct:true}},current:{qid:'q3',by:'a',value:300},doubles:[],seq:3};
const st={quiz:{quiz:{rounds:[round]}},currentRoundIndex:0,show,players};
const bm=M2.boardModel(st);
ok(bm&&bm.cols===2&&bm.cells.length===4&&bm.cells.find(c=>c.picked).value===300&&bm.cells.find(c=>c.used).right&&bm.cur.topic==='Erdkunde','Brett-Modell: Felder, gewählt, gespielt');
const bs=D.screen('show-board',{state:st},'casino');
ok(bs&&/Anna wählt: Erdkunde für 300/.test(bs.html||bs),'Brett-Titel „Anna wählt: Erdkunde für 300“');
ok(!M2.boardModel({...st,show:{kind:'final'}}),'kein Brett im Finale');
// ---------- 4. Einsatz-Finale
const fq={id:'f',type:'estimate',category:'Bauwerke'};
const fw=D.screen('final-wager',{state:{show:{kind:'final',phase:'wager',stakes:{}},answers:{[S.wagerId('f')]:{a:{answer:100}}},players},current:{question:fq}},'casino');
const fwh=fw.html||fw;ok(/All-in\?/.test(fwh)&&/Setzt eure Chips/.test(fwh)&&/Bauwerke/.test(fwh)&&(fwh.match(/Einsatz gesetzt/g)||[]).length===1&&/überlegt noch/.test(fwh),'Finale: All-in?, Thema, wer gesetzt hat');
const rows=[{id:'c',answer:'1',stake:50,before:100,after:150,correct:true},{id:'b',answer:'2',stake:200,before:200,after:400,correct:true},{id:'a',answer:'3',stake:0,before:300,after:300,correct:false}];
const fr=D.screen('final-reveal',{state:{show:{kind:'final',phase:'reveal',rows,index:1},players,questionResults:{}},current:{question:fq}},'casino');
const frh=fr.html||fr;
ok(/Aufgedeckt/.test(frh)&&/Noch verdeckt/.test(frh)&&/Bernadette-Sophie Langername/.test(frh)&&/200 → 400/.test(frh)&&/übernimmt Platz 1/.test(frh),'Finale-Auflösung: Jetzt-Karte mit Einsatz, alt → neu, übernimmt Platz 1');
ok(frh.indexOf('Chris')<frh.indexOf('Jetzt')&&frh.lastIndexOf('Anna')>frh.indexOf('Noch verdeckt')&&/vom Letzten zum Ersten/.test(frh),'Reihenfolge vom Letzten zum Ersten');
ok(!D.screen('final-reveal',{state:{show:{kind:'final',phase:'wager'},players},current:{question:fq}},'casino'),'Auflösungs-Bildschirm nur in der Phase reveal');
// ---------- 5. Verdrahtung Beamer/Handy/Medien
const sv=read('js/views/spectator-view.js');
ok(/sceneOwnsReveal/.test(sv)&&/'show-board'/.test(sv)&&/'final-wager'/.test(sv)&&/'final-reveal'/.test(sv),'Beamer nutzt neue Bildschirme + sceneOwnsReveal');
const pv=read('js/views/player-view.js');
ok(/function stakeQuick/.test(pv)&&/All-in/.test(pv)&&(pv.match(/stakeQuick\(/g)||[]).length>=3,'Handy: Einsatz-Schnellknöpfe 0/¼/½/All-in (Finale + Doppelfeld)');
ok(/sylasphere:media/.test(read('js/core/media-player.js'))&&/sylasphere:media/.test(read('designs/casino/scenes/modes.js')),'Song-Roulette folgt dem Medienspieler');
const css=read('designs/casino/scenes/modes2.css');
ok(/html\[data-motion="reduced"\]/.test(css),'ruhige Variante für Animationen');
ok(!/\d+vh|\d+vw/.test(css.replace(/var\(--v[hw],1v[hw]\)/g,'')),'kein vh/vw direkt');
ok(/min-height:44px|min-width:44px|height:44px/.test(css),'Tippflächen ≥ 44 px am Handy');
const js=read('designs/casino/scenes/modes2.js');ok(!/https?:\/\//.test(js.replace(/\/\/.*$/gm,'')),'keine externen Ressourcen');
// ---------- 6. Version + Doku
ok(/APP_VERSION = 'v(50|5[1-9]|[6-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v50')&&/zuletzt \*\*v(50|5[1-9]|[6-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v50 + Doku');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
