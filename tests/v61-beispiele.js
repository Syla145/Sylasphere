// v61: Beispielquizze pro Design + Gliederung „📁 Beispiele“ (Normal → je Design → Veröffentlicht → Weitere Demos)
const fs=require('fs'),vm=require('vm'),path=require('path');
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,localStorage:new Store(),sessionStorage:new Store(),setTimeout,clearTimeout,setInterval:()=>0,clearInterval(){},location:{search:'',pathname:'/'},URLSearchParams,document:{addEventListener(){},querySelectorAll(){return[]},querySelector(){return null},documentElement:{dataset:{},style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){},toggle(){},contains(){return false}},setAttribute(){},removeAttribute(){},getAttribute(){return null}},head:null,body:{dataset:{}}},matchMedia:()=>({matches:false,addEventListener(){}}),navigator:{},window:null};
base.window=base;base.window.addEventListener=()=>{};
const ctx=vm.createContext(base);const load=f=>vm.runInContext(read(f),ctx,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/core/library.js');
const L=ctx.window.SylasphereLibrary;
// quiz-list.json
const list=JSON.parse(read('data/quiz-list.json'));
ok(list.slice(0,3).map(e=>e.file).join()==='beispiel-normal.json,beispiel-casino.json,beispiel-gameday.json','neue Beispielquizze oben in quiz-list.json');
ok(list.slice(0,3).map(e=>e.group).join()==='normal,casino,gameday'&&list[1].theme==='casino'&&list[2].theme==='gameday','group/theme der Beispielquizze');
ok(list.slice(3).every(e=>e.group==='demos'),'bisherige Beispiele in „demos“');
ok(['quiz-sample.json','quiz-demo-komplett.json'].every(f=>list.some(e=>e.file===f)&&fs.existsSync(path.join(root,'data',f))),'Legacy + Demo komplett bleiben im Repo');
ok(!fs.existsSync(path.join(root,'design/vorlagen/beispielquizze.zip')),'Zip entfernt');
ok(fs.readFileSync(path.join(root,'README.md'),'utf8').includes('# ')&&!/^# Beispielquizze pro Design/m.test(read('README.md')),'README des Repos nicht vom Zip überschrieben');
// Gliederung
const items=list.map((e,i)=>L.exampleItem(e,null,{},i));
ok(items[0].group==='normal'&&items[1].group==='casino'&&items[1].theme==='casino'&&items[5].group==='demos','exampleItem übernimmt group/theme');
ok(L.exampleItem({file:'x.json'},null).group==='demos','ohne group → Weitere Demos');
const pub=L.publicItem({id:'p1',title:'Freigabe',publishedAt:5});
const mine=L.cloudItem({id:'m1',title:'Meins'});
const secs=L.exampleSections([...items,pub,mine]);
ok(secs.map(s=>s.id).join()==='normal,casino,gameday,public,demos','Reihenfolge: Normal, Casino, Gameday, Veröffentlicht, Weitere Demos');
ok(secs.find(s=>s.id==='casino').title==='Casino-Nacht'&&secs.find(s=>s.id==='gameday').title==='Gameday','Design-Abschnitte mit Design-Namen');
ok(secs.find(s=>s.id==='demos').collapsed===true&&secs.filter(s=>s.collapsed).length===1,'nur Weitere Demos eingeklappt');
ok(!secs.some(s=>s.items.some(it=>it.source==='mine')),'eigene Quizze nicht unter Beispiele');
ok(secs.find(s=>s.id==='public').items[0].key==='pub:p1','Veröffentlicht = publicExamples');
// künftiges Design automatisch
const future=L.exampleSections([...items,L.exampleItem({file:'beispiel-xmas.json',group:'xmas'},null,{},99)]);
ok(future.some(s=>s.id==='xmas'&&s.kind==='design'),'weiteres Design mit group bekommt automatisch einen Abschnitt');
ok(L.exampleSections([items[5]]).map(s=>s.id).join()==='demos','leere Abschnitte entfallen');
// HTML
const html=L.sectionsHTML(secs,{primary:'start'});
ok(/<details class="lib-sec lib-sec--demos" data-sec="demos">/.test(html)&&!/data-sec="demos" open/.test(html),'Weitere Demos als eingeklapptes <details>');
ok(L.sectionsHTML(secs,{},new Set(['demos'])).includes('data-sec="demos" open'),'aufgeklappt bleibt aufgeklappt');
ok((html.match(/lib-sec-thumb/g)||[]).length===2&&html.includes('♠')&&html.includes('🏈'),'Vorschaubild je Design');
ok((html.match(/✎ Als Kopie bearbeiten/g)||[]).length===secs.reduce((n,s)=>n+s.items.length,0),'Bearbeiten bleibt „✎ Als Kopie bearbeiten“');
const lib=read('js/core/library.js');
ok(/ui\.filter === 'examples'\s*\n?\s*\? sectionsHTML\(exampleSections/.test(lib),'Filter „📁 Beispiele“ zeigt Abschnitte');
const css=read('css/main.css');ok(/\.lib-sec-grid\{/.test(css)&&/data-motion="reduced"\] details\.lib-sec/.test(css)&&!/\.lib-sec[^{]*\{[^}]*\b\d+v[hw]\b/.test(css),'CSS Abschnitte (ruhige Variante, kein vh/vw)');
ok(/optgroup/.test(read('js/editor/editor.js')),'Editor-Auswahl gruppiert');
// Medien der Beispielquizze: SVG nur mit viewBox → in eingekleideten Casino-/Gameday-Szenen feste Höhe
ok(/czm-dress \.reveal-figure img\[src\$="\.svg"\]\{height:400px/.test(read('designs/casino/scenes/modes2.css'))&&/gdx-dress \.reveal-figure img\[src\$="\.svg"\]\{height:400px/.test(read('designs/gameday/scenes/modes3.css')),'SVG-Bilder in Casino/Gameday nicht winzig');
ok(/\.gdx-board-cell\.is-used \.gdx-board-by\{position:static/.test(read('designs/gameday/scenes/modes3.css')),'Gameday-Brett: Name unter der Punktzahl');
// Regeln + Version
ok(/beispiel-<design-id>\.json/.test(read('CLAUDE.md'))&&/in \*\*allen\*\* `data\/beispiel-\*\.json`/.test(read('CLAUDE.md')),'Regel in CLAUDE.md');
ok(/Beispielquiz \(ab v61, Pflicht\)/.test(read('.claude/skills/neues-design/SKILL.md'))&&/Neuer Spielmodus\?/.test(read('.claude/skills/neues-design/SKILL.md')),'Regel im Skill neues-design');
ok(/APP_VERSION = 'v(6[1-9]|[7-9]\d)'/.test(read('js/core/app.js')),'Version ≥ v61');
ok(/## v61 – /.test(read('CHANGELOG.md')),'Changelog v61');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
