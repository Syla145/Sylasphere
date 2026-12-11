// v54: Feste Show-Designs (Manifest "fest", gilt auf allen Geräten, ⚙️ ausgegraut, Ausnahmen Editor-Vorschau/Probelauf)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.has(k)?this.m.get(k):null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
function page(pathname='/spieler.html',search=''){
  const attrs={};const docEl={setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]},hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}}};
  const doc={documentElement:docEl,createElement:()=>({style:{setProperty(){}},dataset:{},append(){},prepend(){},setAttribute(){},classList:{add(){},remove(){},toggle(){}},querySelector:()=>null,querySelectorAll:()=>[]}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},body:{append(){},prepend(){}},head:{append(){}}};
  const sb={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URLSearchParams,setTimeout:()=>0,clearTimeout(){},localStorage:new Store(),document:doc,location:{pathname,search,href:'http://x'+pathname+search},matchMedia:()=>({matches:false})};sb.window=sb;vm.createContext(sb);
  vm.runInContext(read('js/core/themes.js'),sb);return {T:sb.SylasphereThemes,ls:sb.localStorage,attrs};
}
// ---------- 1. Manifest + Katalog
const idx=JSON.parse(read('designs/index.json')).designs;
const cat=(()=>{const p=page();return p.T.list();})();
idx.forEach(id=>{
  const m=JSON.parse(read(`designs/${id}/manifest.json`));
  const hasScenes=Boolean(m.scenes&&Object.keys(m.scenes).length);
  const t=cat.find(x=>x.id===id);
  if(hasScenes)ok(m.fest===true&&t&&t.fest===true,`${id}: Design mit eigenen Szenen ist fest (Manifest + Katalog)`);
  else ok(!m.fest&&!(t&&t.fest),`${id}: Design ohne Szenen bleibt wählbar`);
});
ok(JSON.parse(read('designs/casino/manifest.json')).fest===true,'Casino: "fest": true');
const skill=read('.claude/skills/neues-design/SKILL.md');ok(/"fest": true/.test(skill)&&/NFL, Weihnachten, Silvester, TV-Show, Krimi/.test(skill),'Bauanleitung (Skill) hält „fest“ fest');
// ---------- 2. Spieler mit eigenem Design → Casino-Quiz → festes Design
let p=page('/spieler.html');
p.T.setDeviceTheme('retro');ok(p.T.current()==='retro','eigenes Geräte-Design gilt ohne Quiz');
p.T.applyQuiz({quiz:{settings:{theme:'pub'}}});ok(p.T.current()==='retro'&&!p.T.fixedTheme(),'Quiz ohne festes Design: eigene Wahl gilt');
p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});ok(p.T.current()==='casino'&&p.attrs['data-theme']==='casino','Casino-Quiz: Spieler sieht Casino trotz eigenem Design');
ok(p.T.fixedTheme()?.name==='Casino-Nacht','fixedTheme() nennt das Design');
ok(p.T.deviceTheme()==='retro','gespeicherte Wahl bleibt erhalten');
p.T.setDeviceTheme('kart');ok(p.T.current()==='casino','Ändern während des festen Quiz wirkt nicht');
p.T.applyQuiz({quiz:{settings:{theme:'light'}}});ok(p.T.current()==='kart'&&!p.T.fixedTheme(),'danach Quiz ohne festes Design → eigene Wahl gilt wieder');
// ---------- 3. ?theme= und Vorschau-Designs werden ignoriert
p=page('/zuschauer.html','?code=ABC&theme=geo');p.ls.setItem('sylasphere:theme-preview','legends');
ok(p.T.apply('neon')==='geo','ohne festes Quiz wirkt ?theme= wie bisher');
p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});ok(p.T.current()==='casino','Beamer: ?theme= und Vorschau-Design werden bei festem Design ignoriert');
p=page('/moderator.html','?code=ABC&mode=local');p.ls.setItem('sylasphere:device-theme','tactical');p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});ok(p.T.current()==='casino','Moderator/Fernbedienung: festes Design');
// ---------- 4. Ausnahmen: Editor-Vorschau und Probelauf
p=page('/editor.html','?theme=geo');p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});ok(!p.T.fixedTheme()&&p.T.current()==='geo','Editor-Vorschau: ?theme= bleibt erlaubt');
p=page('/vorschau.html','?theme=kart&embed=1');p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});ok(p.T.current()==='kart','vorschau.html: Design-Vorschau bleibt erlaubt');
p=page('/zuschauer.html','?code=X&mode=local&trial=1&theme=retro');p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});ok(p.T.current()==='retro','Probelauf (?trial=1): Vorschau-Designs erlaubt');
// ---------- 5. ⚙️ ausgegraut mit Hinweis; Animationen/Ton bleiben
const set=read('js/core/settings.js');
ok(/Dieses Quiz läuft im Design „\$\{esc\(fixed\.name\)\}“ – das Design ist vom Moderator festgelegt\./.test(set),'⚙️: Hinweis-Text');
ok(/fixedTheme\?\.\(\)/.test(set)&&/disabled aria-disabled="true"/.test(set)&&/is-locked/.test(set),'⚙️: Design-Auswahl ausgegraut');
ok(/data-motion-toggle/.test(set)&&!/data-motion-toggle[^>]*\$\{dis\}/.test(set),'Animationen reduzieren bleibt einstellbar');
ok(/\.settings-themes\.is-locked\{[^}]*pointer-events:none/.test(read('css/ui.css')),'ausgegraute Auswahl nicht anklickbar');
// Reduzierte Animationen auch bei festem Design
p=page('/spieler.html');p.T.applyQuiz({quiz:{settings:{theme:'casino'}}});p.T.setMotion('reduced');ok(p.T.reducedMotion()&&p.T.current()==='casino','Animationen reduzieren wirkt, Design bleibt');
ok(/APP_VERSION = 'v(5[4-9]|[6-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v54')&&/zuletzt \*\*v(5[4-9]|[6-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v54 + Doku');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
