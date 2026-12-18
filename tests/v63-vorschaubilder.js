// v63: Vorschaubilder (cover) für die Design-Beispiele + Badge „❓ Normal“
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
const want={normal:'sonnensystem.svg',casino:'roulette-tableau.svg',gameday:'spielfeld.svg'};
for(const [g,f] of Object.entries(want)){const e=list.find(x=>x.group===g);ok(e&&e.cover===`./assets/beispiele/${g}/bilder/${f}`,`${g}: cover ${f}`);}
ok(list.filter(e=>e.cover).every(e=>/^\.\/assets\//.test(e.cover)&&fs.existsSync(path.join(root,e.cover.slice(2)))),'alle cover lokal unter assets/ und vorhanden (keine fremden Links)');
ok(list.filter(e=>e.group!=='demos').every(e=>e.cover),'jede Design-Karte hat ein Vorschaubild');
const it=L.exampleItem(list[0],{quiz:{settings:{cover:'./anders.png'}}},{},0);ok(it.cover===list[0].cover,'cover aus quiz-list.json hat Vorrang vor settings.cover');
ok(L.exampleItem({file:'x.json'},{quiz:{settings:{cover:'./eigen.png'}}}).cover==='./eigen.png','ohne Listen-cover: settings.cover der Datei');
const css=L.coverStyle(L.exampleItem(list[1],null,{},1));ok(css.includes('roulette-tableau.svg')&&/background-size:cover/.test(css),'Karte zeigt das Vorschaubild');
ok(L.designLabel('normal')==='❓ Normal'&&L.designLabel('casino')==='♠ Casino-Nacht','Badge ❓ Normal, Casino behält ♠');
ok(/Vorschaubild der Karte: Feld `"cover"`/.test(read('.claude/skills/neues-design/SKILL.md')),'Skill: cover für neue Designs');
ok(/APP_VERSION = 'v(6[3-9]|[7-9]\d)'/.test(read('js/core/app.js'))&&/## v63 – /.test(read('CHANGELOG.md')),'Version + Changelog v63');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
