// v47: Design-Revolution Phase B – Marke, Design-Pakete, Szenen-System, Beamer-Bühne, Übergänge, Design nur pro Quiz
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');const exists=f=>fs.existsSync(path.join(root,f));
// ---------- Sandbox mit einfachem document (Attribute) für themes.js
const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}}};
const doc={documentElement:docEl,createElement:()=>({}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:null,visibilityState:'visible'};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const sb={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,URL,setTimeout,clearTimeout,localStorage:new Store(),sessionStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false})};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/themes.js');load('js/core/designs.js');load('js/core/motion.js');
const Th=sb.window.SylasphereThemes,D=sb.window.SylasphereDesigns,M=sb.window.SylasphereMotion;
// ---------- 6. Design nur pro Quiz
const quiz={quiz:{settings:{theme:'kart'},rounds:[{title:'A',questions:[]},{title:'B',theme:'geo',questions:[]}]}};
Th.applyQuiz(quiz,1);ok(Th.current()==='kart'&&attrs['data-theme']==='kart','altes Runden-Design wird ignoriert – Quiz-Design gilt');
ok(!read('js/editor/editor.js').includes("'Design dieser Runde'")&&!read('js/core/quiz-validator.js').includes('Unbekanntes Design „${round.theme}“'),'Editor/Prüfung ohne Runden-Design');
// ---------- 1. Marke
Th.setBrand(true);ok(attrs['data-brand']==='sylasphere'&&!('data-theme' in attrs),'Marken-Seite: kein Spiel-Design');
Th.setBrand(false);ok(!('data-brand' in attrs)&&attrs['data-theme']==='kart','Sitzung: Design des Quiz wieder aktiv');
const brand=read('css/brand.css');
ok(['#0a0a0c','#141418','#a99cff','#120f2a','#6f9bff','#ffb547','#39d6a0','#ff7aa2'].every(c=>brand.includes(c)),'brand.css: Farben aus tokens-sylasphere.json');
ok(/--sy-radius-lg:22px/.test(brand)&&/--sy-space-4:16px/.test(brand)&&/--sy-font:"Geist"/.test(brand),'brand.css: Radien, Abstände, Schrift Geist');
ok(/html\[data-brand\],html\[data-brand\]\[data-theme\]\{/.test(brand),'Marke überstimmt jedes Design');
const brandPages=['index','moderator','editor','profil','admin','spielmodi','bericht'];
ok(brandPages.every(p=>/data-brand="sylasphere"/.test(read(p+'.html'))),'Nicht-Spiel-Seiten tragen data-brand');
ok(!/data-brand=/.test(read('spieler.html'))&&!/data-brand=/.test(read('zuschauer.html')),'Spieler und Beamer bleiben im Design des Quiz');
const pages=fs.readdirSync(root).filter(f=>f.endsWith('.html'));
ok(pages.every(p=>read(p).includes('./assets/brand/mark.svg')&&read(p).includes('css/brand.css')),'Sprechblasen-Logo + brand.css auf allen Seiten');
ok(pages.every(p=>{const h=read(p);return h.indexOf('css/brand.css')>h.indexOf('css/themes/index.css')}),'brand.css nach den Designs eingebunden');
ok(exists('assets/brand/mark.svg')&&exists('assets/brand/wordmark.svg')&&read('assets/brand/mark.svg').includes('#a99cff'),'Logo-Dateien (SVG)');
ok(exists('assets/fonts/geist-variable.woff2')&&exists('assets/fonts/cinzel-variable.woff2')&&exists('assets/fonts/teko-variable.woff2'),'Schriften lokal');
ok(/Geist[\s\S]*Cinzel[\s\S]*Teko/.test(read('CREDITS.md'))&&read('CREDITS.md').includes('Open Font License'),'CREDITS.md mit Lizenzen');
// ---------- 2. Design-Pakete
const index=JSON.parse(read('designs/index.json'));const themeIds=Th.list().map(t=>t.id);
ok(themeIds.every(id=>index.designs.includes(id))&&index.designs.includes('casino'),'alle Designs + Casino als Pakete gelistet');
for(const id of index.designs){const m=D.normalizeManifest(JSON.parse(read(`designs/${id}/manifest.json`)),id);
 ok(m.id===id&&['frei','premium'].includes(m.stufe)&&Array.isArray(m.fonts)&&typeof m.tokens==='string'&&typeof m.scenes==='object'&&exists(`designs/${id}/scenes`),`Paket ${id}: manifest + scenes/`);}
const casino=JSON.parse(read('designs/casino/manifest.json'));ok(casino.stufe==='premium'&&casino.ready===false&&!Object.keys(casino.scenes).length,'Casino: Paket ohne Szenen, noch nicht auswählbar');
ok(!themeIds.includes('casino'),'Casino noch nicht in der Design-Auswahl');
const ct=read('designs/casino/tokens.css');ok(ct.includes('--casino-felt:#0d3a2b')&&ct.includes('--casino-gold:#d9b45a')&&ct.includes('--casino-neon-pink:#ff4fb0')&&/assets\/fonts\/cinzel-variable\.woff2/.test(ct)&&/teko-variable/.test(ct),'Casino-Tokens und Schriften');
ok(exists('design/vorlagen/casino/README.md')&&exists('design/vorlagen/casino/bilder/Main.webp')&&!exists('design/vorlagen/sylasphere-design-casino.zip'),'Vorlage entpackt, Zip gelöscht');
// ---------- 3. Szenen-System mit Rückfall
sb.window.SylasphereThemes.current=()=>'kart';
const box={dataset:{}};
ok(D.render('beamer',{type:'multiple-choice'},box,{})===false,'ohne Szene: bisherige Darstellung');
let drawn=0;D.registerScene('kart','multiple-choice',{beamer:()=>{drawn++;}});
ok(D.render('beamer',{type:'multiple-choice'},box,{})===true&&drawn===1&&box.dataset.scene==='kart:multiple-choice:beamer','Szene zeichnet, wenn vorhanden');
ok(D.render('phone',{type:'multiple-choice'},box,{})===false,'andere Ansicht ohne Szene → Rückfall');
D.registerScene('kart','estimate',{beamer:()=>false});ok(D.render('beamer',{type:'estimate'},box,{})===false,'Szene darf ablehnen (false) → Rückfall');
D.registerScene('kart','buzzer',{beamer:()=>{throw new Error('kaputt')}});const warn=console.warn;console.warn=()=>{};ok(D.render('beamer',{type:'buzzer'},box,{})===false,'Fehler in einer Szene → Rückfall, kein Absturz');console.warn=warn;
sb.window.SylasphereThemes.isBrand=()=>true;ok(D.render('beamer',{type:'multiple-choice'},box,{})===false,'auf Marken-Seiten keine Szenen');
ok(D.viewOf({role:'spectator'})==='beamer'&&D.viewOf({role:'moderator'})==='moderator'&&D.viewOf({role:'player'})==='phone','Ansicht aus der Rolle');
const rend=read('js/question-types/renderers.js');ok((rend.match(/if \(scene\(/g)||[]).length===3,'renderPlayer/renderModerator/renderPresent fragen zuerst die Szene');
// ---------- 4. Beamer-Bühne
const z=read('zuschauer.html'),css=read('css/main.css'),sv=read('js/views/spectator-view.js');
ok(/<div id="beamer-stage" class="beamer-stage"><header/.test(z)&&z.includes('</main></div>'),'Beamer: Kopfzeile + Inhalt auf der Bühne');
ok(/body\.is-staged \.beamer-stage\{--vw:19\.2px;--vh:10\.8px;[^}]*width:1920px;height:1080px;transform:translate\(-50%,-50%\) scale\(var\(--stage-scale,1\)\)/.test(css),'Bühne 1920×1080, gleichmäßig skaliert');
ok(sv.includes('Math.min(innerWidth / STAGE_W, innerHeight / STAGE_H)'),'Skalierung = kleinere Seite');
{const rest=css.replace('body.is-staged{overflow:hidden;height:100vh','').replace(/var\(--v[hw],1v[hw]\)/g,'').replace(/-\d*\.?\d+v[hw]/g,'');ok(!/\d(vh|vw)\b/.test(rest)&&(css.match(/var\(--vh,1vh\)/g)||[]).length>50,'vh/vw laufen über --vh/--vw (in der Bühne 1080/1920)');}
ok(css.includes('body:not(.is-staged) .beamer .question-image')&&css.includes('.beamer-page:not(.is-staged) .presenter-shell'),'Medienregeln greifen nicht in die Bühne (nichts bricht anders um)');
// ---------- 5. Übergänge
const st={status:'playing',currentRoundIndex:0,currentQuestionIndex:0,questionStartedAt:1,scoredQuestionIds:[],players:[]};
const k1=M.phaseKey(st,{question:{id:'q1'}}),k2=M.phaseKey(Object.assign({},st,{scoredQuestionIds:['q1']}),{question:{id:'q1'}}),k3=M.phaseKey(Object.assign({},st,{players:[{id:'a',score:5}]}),{question:{id:'q1'}});
ok(k1!==k2&&k1===k3,'Übergang nur bei Phasenwechsel (Auflösung), nicht bei Punkte-/Antwort-Änderungen');
ok(M.vtName('p-ab c/1')==='m-p-ab_c_1','gültige view-transition-names');
let ran=0;sb.window.SylasphereThemes.reducedMotion=()=>true;ok(M.run(()=>{ran++})===false&&ran===1,'Animationen reduzieren → sofort, ohne Übergang');
const mo=read('js/core/motion.js');ok(mo.includes("view === 'beamer'")&&/phone: 2\d\d/.test(mo)&&mo.includes('skipTransition')&&mo.includes('sylasphere:motion-slow'),'View Transition nur am Beamer, Handy ≤ 300 ms, Sicherung, Leistungs-Ausweichstufe');
ok(['spectator','player','moderator'].every(v=>read(`js/views/${v}-view.js`).includes('Motion.run(() => renderNow(next)')),'Beamer, Handy, Moderator nutzen die Übergänge');
ok(/data-morph="code"/.test(z)&&/data-morph="score"/.test(read('spieler.html'))&&sv.includes('data-morph="p-'),'Raumcode, Punkte, Spieler morphen');
ok(/html\[data-motion="reduced"\]::view-transition-group/.test(css)&&/prefers-reduced-motion:reduce\)\{::view-transition-group/.test(css),'reduced motion: keine View-Transition-Animation');
// ---------- 7. Repo-Umbenennung
ok(read('js/editor/media-library.js').includes("repo: 'Sylasphere'")&&read('README.md').includes('https://syla145.github.io/Sylasphere/')&&read('CLAUDE.md').includes('https://syla145.github.io/Sylasphere/'),'Repo heißt Sylasphere');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
