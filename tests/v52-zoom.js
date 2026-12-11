// v52: Zoom für Punktlandung/Hotspot (Rechnung, Wertung unverändert) + Editor-Vorschau als 1920×1080-Bühne
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const near=(a,b,e=1e-6)=>Math.abs(a-b)<=e;
const sb={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,setTimeout:()=>0,clearTimeout(){},document:{createElement:()=>({style:{},append(){},classList:{add(){},toggle(){}}})}};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/question-types/zoom.js');
const Z=sb.SylasphereZoom;
// ---------- 1. Rechnung
let v=Z.clampView({s:1});ok(v.s===1&&v.x===0&&v.y===0,'Start: ganzes Bild');
ok(Z.clampView({s:9}).s===4&&Z.clampView({s:0.2}).s===1,'Zoom 1…4×');
ok(Z.clampView({s:2,x:20,y:-500}).x===0&&Z.clampView({s:2,x:20,y:-500}).y===-100,'Verschieben nur so weit, dass das Bild den Rahmen füllt');
v=Z.zoomAt({s:1,x:0,y:0},30,60,2);const c=Z.toImage(v,30,60);ok(near(c.x,30)&&near(c.y,60)&&v.s===2,'Zoom um den Finger: der Punkt unter dem Finger bleibt stehen');
const f=Z.focusView(51.2,47.2,3);const cc=Z.toImage(f,50,50);ok(near(cc.x,51.2,0.01)&&near(cc.y,47.2,0.01),'Ausschnitt mittig um die Lösung');
const edge=Z.focusView(99,1,4);ok(edge.x===-300&&edge.y===0,'Ausschnitt am Bildrand bleibt im Bild');
ok(Z.doubleTapView({s:1,x:0,y:0},50,50).s===2&&Z.doubleTapView({s:2,x:-50,y:-50},50,50).s===4&&Z.doubleTapView({s:4,x:-100,y:-100},50,50).s===1,'Doppeltipp: 2× → 4× → ganzes Bild');
ok(Z.revealScale(20)===1&&Z.revealScale(10)===1&&Z.revealScale(4)===2.5&&Z.revealScale(1)===4&&Z.revealScale(0)===1,'Beamer-Ausschnitt nur bei sehr kleinen Kreisen');
// Zoom ändert die Wertung nicht: gleicher Bildpunkt aus verschiedenen Ansichten
const views=[{s:1,x:0,y:0},Z.zoomAt({s:1,x:0,y:0},51,47,3.7),Z.focusView(10,90,2)];
const target={x:51.2,y:47.2};const shown=views.map(w=>({px:w.x+target.x*w.s,py:w.y+target.y*w.s}));
ok(views.every((w,i)=>{const b=Z.toImage(w,shown[i].px,shown[i].py);return near(b.x,target.x)&&near(b.y,target.y)}),'Punkt in % des Bildes ist in jeder Zoomstufe gleich');
// ---------- 2. Punktlandung: Kreis bis 0,25 %, Wertung in % des Bildes
const app={escapeHTML:s=>String(s),sanitizeURL:s=>s};
const sb2={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,setTimeout:()=>0,clearTimeout(){},document:{createElement:()=>({style:{},append(){},classList:{add(){},toggle(){}}}),head:null},location:{href:'http://x/'},localStorage:{getItem:()=>null,setItem(){}}};sb2.window=sb2;sb2.SchmobinApp=app;vm.createContext(sb2);
const load2=f=>vm.runInContext(read(f),sb2,{filename:f});
load2('js/question-types/registry.js');load2('js/question-types/kit.js');load2('js/question-types/types/pinpoint.js');load2('js/question-types/types/hotspot.js');
const P=sb2.SylaspherePinpoint,T=sb2.SylasphereTypes;
ok(P.RAD_MIN===0.25&&P.radFromSlider(0)===0.25&&P.radFromSlider(1000)===100,'Kreis 0,25 … 100 % der Bildbreite');
ok([0.25,0.5,1,3,15,60].every(r=>Math.abs(P.radFromSlider(P.sliderFromRad(r))-r)<=r*0.01+0.01),'Regler (logarithmisch) ↔ Kreisgröße');
ok(P.sliderFromRad(1)>200,'feine Schritte bei kleinen Kreisen (unteres Fünftel des Reglers < 1 %)');
ok(P.fmtRad(0.3)==='0,30'&&P.fmtRad(4.25)==='4,3'&&P.fmtRad(25)==='25','Kreisgröße lesbar');
const q={id:'p',type:'pinpoint',targetX:51.2,targetY:47.2,imageRatio:0.7742};
const ans={a:{answer:{x:51.3,y:47.25,rad:0.3,r:0.7742}},b:{answer:{x:51.2,y:47.2,rad:0.35}},c:{answer:{x:40,y:40,rad:0.25}}};
const res=P.winners(q,ans);ok(res.winners.join()==='a'&&res.best===0.3&&res.hits.length===2,'sehr kleine Kreise: kleinster Treffer gewinnt (0,30 vor 0,35)');
const def=T.get('pinpoint');ok(def.score(q,ans.a.answer,{base:100,result:res,playerId:'a'}).points===100&&/Kreis 0,30 %/.test(def.score(q,ans.a.answer,{base:100,result:res,playerId:'a'}).detail),'Wertung + Anzeige für kleine Kreise');
ok(def.score(q,ans.c.answer,{base:100,result:res,playerId:'c'}).points===0,'kleiner Kreis daneben = 0');
const h=T.get('hotspot');ok(h.score({targetX:50,targetY:50,radius:2,imageRatio:1},{x:51,y:50.5},{base:100}).points===100,'Hotspot-Wertung unverändert (in % des Bildes)');
// ---------- 3. Verdrahtung
const reg=read('js/question-types/registry.js');ok(/\['kit\.js', 'zoom\.js'/.test(reg),'Registry lädt zoom.js vor den Spielmodi');
const pin=read('js/question-types/types/pinpoint.js'),hot=read('js/question-types/types/hotspot.js');
ok(/SylasphereZoom\.attach\(stage/.test(pin)&&/SylasphereZoom\.attach\(stage/.test(hot),'Handy + Editor-Test: Zoom bei Punktlandung und Hotspot');
ok((pin.match(/SylasphereZoom\?\.attach/g)||[]).length===1&&(hot.match(/SylasphereZoom\?\.attach/g)||[]).length===1,'Editor: Zielpunkt mit Zoom setzen');
ok(/SylasphereZoom\.focus\(stage, q\.targetX, q\.targetY/.test(pin)&&/SylasphereZoom\.focus\(stage, q\.targetX, q\.targetY/.test(hot),'Beamer: Ausschnitt um die Lösung');
const zjs=read('js/question-types/zoom.js');
ok(/'⤢ Ganzes Bild'/.test(zjs)&&/'−'/.test(zjs)&&/'\+'/.test(zjs)&&/zoom-loupe/.test(zjs)&&/gesturestart/.test(zjs),'Knöpfe −/+/⤢, Lupe, iOS-Gesten abgefangen');
const css=read('css/ui.css');
ok(/\.hotspot-stage\.is-zoomable\{touch-action:none/.test(css),'Bildrahmen: touch-action:none (Seite zoomt/scrollt nicht mit)');
ok(/\.zoom-controls \.zoom-btn\{min-width:44px;min-height:44px/.test(css),'Zoom-Knöpfe ≥ 44 px');
ok(/\.zoom-layer \.hotspot-marker[^{]*\{transform:translate\(-50%,-50%\) scale\(var\(--inv,1\)\)/.test(css),'Markierungen bleiben beim Zoomen gleich groß');
ok(/nudge\(-60\)/.test(read('designs/casino/scenes/modes2.js')),'Casino „Kleiner/Größer“ an den neuen Regler angepasst');
// ---------- 4. Editor-Vorschau
const sb3={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,setTimeout:()=>0,document:{}};sb3.window=sb3;vm.createContext(sb3);vm.runInContext(read('js/views/mode-demo.js'),sb3);
const D=sb3.SylasphereModeDemo;
ok(D.STAGE_W===1920&&D.STAGE_H===1080,'Vorschau rendert eine 1920×1080-Bühne');
ok(near(D.stageScale(960,540),0.5)&&near(D.stageScale(960,300),300/1080)&&near(D.stageScale(400),400/1920),'gleichmäßig verkleinert, passt in Breite und Höhe');
ok(/\.preview-stage\{--vw:19\.2px;--vh:10\.8px;[^}]*width:1920px;height:1080px/.test(css)&&/\.preview-stage-wrap\{[^}]*aspect-ratio:16\/9;overflow:hidden/.test(css),'Bühnen-Maße wie am Beamer, Rahmen 16:9 ohne Scrollen');
ok(/ResizeObserver/.test(read('js/views/mode-demo.js')),'passt sich der Fenstergröße an');
ok(/APP_VERSION = 'v(5[2-9]|[6-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v52')&&/zuletzt \*\*v(5[2-9]|[6-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v52 + Doku');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
