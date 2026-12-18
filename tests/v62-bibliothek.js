// v62: Bibliothek neu gegliedert – Reiter Beispiele · Meine Quizze · Meine Spiele; „Beispiele“ = Designs / Veröffentlicht / Weitere Demos
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const docEl={dataset:{},style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(){},removeAttribute(){},getAttribute(){return null}};
const base={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,localStorage:new Store(),sessionStorage:new Store(),setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},location:{search:'',pathname:'/'},URLSearchParams,matchMedia:()=>({matches:false,addEventListener(){}}),navigator:{},
 document:{addEventListener(){},querySelectorAll(){return[]},querySelector(){return null},documentElement:docEl,head:null,body:{dataset:{}}},window:null};
base.window=base;base.window.addEventListener=()=>{};
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/library.js');
const L=ctx.window.SylasphereLibrary;
const list=JSON.parse(read('data/quiz-list.json'));
const items=list.map((e,i)=>L.exampleItem(e,null,{},i));
const pub=L.publicItem({id:'p1',title:'Freigabe',author:'Josef',publishedAt:5});
const mine=L.cloudItem({id:'m1',title:'Meins'});
// Rubriken
const secs=L.exampleSections([...items,pub,mine]);
ok(secs.map(s=>s.id).join()==='designs,public,demos','genau drei Rubriken: Designs, Veröffentlicht, Weitere Demos');
ok(secs.map(s=>s.icon+' '+s.title).join('|')==='🎨 Designs|📣 Veröffentlicht|🧪 Weitere Demos','Titel mit Symbolen');
const designs=secs[0].items;
ok(designs.map(it=>it.group).join()==='normal,casino,gameday,winterzauber','Designs: je Design genau ein Beispielquiz, Normal → Casino → Gameday → Winterzauber (v67)');
ok(designs.every(it=>it.group!=='demos')&&secs[2].items.every(it=>it.group==='demos')&&secs[2].items.length===list.filter(e=>e.group==='demos').length,'group demos nur unter Weitere Demos');
ok(secs[2].collapsed&&!secs[0].collapsed&&!secs[1].collapsed,'nur Weitere Demos eingeklappt');
ok(!secs.some(s=>s.items.includes(mine)),'eigene Quizze nie unter Beispiele');
// künftiges Design: Katalog-Reihenfolge vor unbekannten, Normal immer zuerst
const cat=[{id:'neon'},{id:'casino',name:'Casino-Nacht',badge:'♠'},{id:'gameday',name:'Gameday',badge:'🏈'},{id:'winterzauber',name:'Winterzauber',badge:'🎄'},{id:'xmas',name:'Weihnachten',badge:'🎄'}];
const more=[L.exampleItem({file:'x.json',group:'xmas'},null,{},0),L.exampleItem({file:'u.json',group:'zzz'},null,{},1),...items];
ok(L.exampleSections(more,{catalog:cat})[0].items.map(it=>it.group).join()==='normal,casino,gameday,winterzauber,xmas,zzz','neues Design erscheint automatisch unter Designs (Katalog-Reihenfolge)');
// Leere Rubriken
ok(L.exampleSections(items).map(s=>s.id).join()==='designs,demos','ohne Veröffentlichte: Rubrik entfällt');
ok(L.exampleSections([]).length===0,'keine Beispiele: keine Rubrik');
// Badges
ok(/^(❓ )?Normal$/.test(L.designLabel('normal'))&&L.designLabel('casino')==='♠ Casino-Nacht'&&L.designLabel('gameday')==='🏈 Gameday'&&L.designLabel('demos')==='','Badge: Normal bzw. Design-Symbol + Name');
const html=L.sectionsHTML(secs,{primary:'start'});
ok(/<span class="lib-tag">(❓ )?Normal<\/span>/.test(html)&&html.includes('<span class="lib-tag">♠ Casino-Nacht</span>')&&html.includes('<span class="lib-tag">🏈 Gameday</span>'),'Design-Karten tragen Design-Badge statt „Beispiel“');
ok(html.includes('📁 Beispiel · Josef'),'Veröffentlicht mit Autor-Badge');
ok((html.match(/<span class="lib-tag">📁 Beispiel<\/span>/g)||[]).length===secs[2].items.length,'Demos behalten „📁 Beispiel“');
ok((html.match(/class="lib-grid lib-sec-grid"/g)||[]).length===3,'jede Rubrik mit normalem Karten-Raster');
ok(/<details class="lib-sec lib-sec--demos" data-sec="demos"><summary class="lib-sec-head"><span class="lib-sec-icon" aria-hidden="true">🧪<\/span><span class="lib-sec-title">Weitere Demos<\/span><span class="lib-sec-count">8<\/span>/.test(html),'Weitere Demos eingeklappt mit Anzahl');
ok(!/lib-sec-thumb|<h3 class="lib-sec-head">[^<]*<span class="lib-sec-icon"[^>]*>[^<]*<\/span><span class="lib-sec-title">(Casino|Gameday)/.test(html),'keine eigene Überschrift pro Design mehr');
ok((html.match(/✎ Als Kopie bearbeiten/g)||[]).length===secs.reduce((n,s)=>n+s.items.length,0),'Bearbeiten bleibt „✎ Als Kopie bearbeiten“');
// Reiter
const lib=read('js/core/library.js');
ok(/const TABS = \[\['examples', '📁 Beispiele'\], \['mine', '☁️ Meine Quizze'\], \['games', '📄 Meine Spiele'\]\];/.test(lib)&&!/\['all', 'Alle'\]/.test(lib),'Reiter: Beispiele · Meine Quizze · Meine Spiele, kein „Alle“');
ok(/filter: TABS\.some\(\(\[id\]\) => id === options\.filter\) \? options\.filter : 'examples'/.test(lib),'Start immer auf „Beispiele“ (außer ausdrücklich gewünscht)');
ok(!/filter:/.test(read('js/views/moderator-view.js').match(/SylasphereLibrary\.mount\([\s\S]{0,400}/)[0]),'Moderieren übergibt keinen anderen Start-Reiter');
ok(/filter: 'mine'/.test(read('js/editor/editor.js')),'Editor startet bei „Meine Quizze“ (Neues Quiz)');
ok(L.filterItems([...items,pub,mine],{filter:'mine',query:'meins'}).length===1&&L.filterItems([...items,pub,mine],{filter:'examples',query:'gameday'}).every(L.isExample),'Suche durchsucht den aktiven Reiter');
ok(/@media\(max-width:600px\)\{\.lib-filter\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/.test(read('css/main.css')),'Handy: drei Reiter in einer Zeile, nichts abgeschnitten');
// Skill, Version
ok(/„🎨 Designs“/.test(read('.claude/skills/neues-design/SKILL.md')),'Skill neues-design: Karte erscheint automatisch unter Designs');
ok(/APP_VERSION = 'v(6[2-9]|[7-9]\d)'/.test(read('js/core/app.js'))&&/## v62 – /.test(read('CHANGELOG.md')),'Version + Changelog v62');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
