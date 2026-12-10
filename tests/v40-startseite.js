// v40: Startseite am Desktop ohne Scrollen (Zweispalten-Layout, Größen nach Fensterhöhe)
const fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
const code=f=>fs.readFileSync(path.join(root,f),'utf8');const ui=code('css/ui.css'),html=code('index.html');
ok(html.includes('<main class="container home-main">'),'Startseite: main hat die Klasse home-main');
ok(/@media \(min-width:1000px\)\{\s*\.home-main\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(440px,560px\)/.test(ui),'Desktop: Überschrift links, Beitreten + Kacheln rechts');
ok(/\.home-main \.hero\.hero--compact h1\{font-size:clamp\(3rem,min\(calc\(6\.4\*var\(--vw,1vw\)\),calc\(12\*var\(--vh,1vh\)\)\)/.test(ui),'Überschrift richtet sich nach der Fensterhöhe (v47: vh/vw über --vh/--vw)');
ok(/@media \(min-width:1000px\) and \(max-height:880px\)\{[\s\S]*?role-card p\{display:none\}/.test(ui),'Laptop-Höhe: Kachel-Texte ausgeblendet');
ok(/@media \(min-width:1000px\) and \(max-height:680px\)\{[\s\S]*?hero-badge/.test(ui),'sehr niedrig: Abzeichen + Untertitel aus');
const block=ui.slice(ui.indexOf('/* v40: Startseite'));ok(!/#[0-9a-f]{3,6}\b|rgb\(/i.test(block),'keine festen Farben (Designs bleiben zuständig)');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
