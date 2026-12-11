// v51: Beispiele veröffentlichen (Firestore publicExamples, Bibliothek, Kopie bearbeiten)
const fs=require('fs'),path=require('path'),vm=require('vm');const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};const read=f=>fs.readFileSync(path.join(root,f),'utf8');
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const doc={documentElement:{setAttribute(){},removeAttribute(){},hasAttribute:()=>false,getAttribute:()=>null,style:{setProperty(){}}},createElement:()=>({style:{},append(){}}),querySelector:()=>null,querySelectorAll:()=>[],addEventListener(){},head:{append(){}}};
const sb={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,URL,URLSearchParams,setTimeout:()=>0,clearTimeout(){},localStorage:new Store(),document:doc,location:{search:'',href:'http://x/'},matchMedia:()=>({matches:false})};sb.window=sb;vm.createContext(sb);
const load=f=>vm.runInContext(read(f),sb,{filename:f});
load('js/core/app.js');load('js/core/themes.js');load('js/question-types/kit.js');load('js/question-types/registry.js');load('js/core/quiz-utils.js');load('js/core/library.js');load('js/core/public-examples.js');
const L=sb.SylasphereLibrary,E=sb.SylasphereExamples;
// ---------- 1. Medien prüfen
const quiz={quiz:{title:'Tiere',description:'Test',settings:{cover:'https://firebasestorage.googleapis.com/v0/b/x/o/media%2Fa.webp?alt=media&token=abc'},rounds:[{questions:[
 {id:'q1',type:'image-quiz',image:'https://firebasestorage.googleapis.com/v0/b/x/o/media%2Fb.webp?alt=media&token=t1',options:[]},
 {id:'q2',type:'audio-quiz',audio:'https://firebasestorage.googleapis.com/v0/b/x/o/media%2Fc.mp3?alt=media'},
 {id:'q3',type:'image-quiz',image:'blob:http://localhost/123'},
 {id:'q4',type:'image-quiz',image:'./assets/bilder/eiffelturm.webp',text:'https://example.org/nicht-medien'}]}]}};
const mc=E.mediaCheck(quiz);
ok(mc.total===5,'alle Medien-Links gefunden (Titelbild, Bild, Audio, blob, Repo-Datei)');
ok(mc.problems.length===2&&mc.problems.some(p=>/Token/.test(p.reason))&&mc.problems.some(p=>/blob/.test(p.reason)),'Warnung: Speicher-Link ohne Token + blob:');
ok(!E.mediaCheck({quiz:{rounds:[{questions:[{image:'https://firebasestorage.googleapis.com/v0/b/x/o/a.png?alt=media&token=1'}]}]}}).problems.length,'Download-Link mit Token = für alle lesbar');
// ---------- 2. Dokument = Kopie + Metadaten
const d=E.buildDoc(quiz,{author:'Josef',authorUid:'u1',now:5});
ok(d.title==='Tiere'&&d.description==='Test'&&d.author==='Josef'&&d.authorUid==='u1'&&d.publishedAt===5&&d.questionCount===4,'Titel, Beschreibung, Autor, Datum, Fragen');
ok(JSON.parse(d.json).quiz.title==='Tiere','Quiz als JSON-Kopie');
quiz.quiz.title='Geändert';ok(JSON.parse(d.json).quiz.title==='Tiere','spätere Änderung am Original ändert das Beispiel nicht');
let big=false;try{E.buildDoc({quiz:{title:'x',blob:'x'.repeat(E.MAX_JSON+10)}})}catch(e){big=/zu groß/.test(e.message)}ok(big,'zu große Quizze werden abgelehnt (Firestore 1 MiB)');
const keys=Object.keys(d).sort().join();const rules=read('firestore.rules');
const allowed=(/hasOnly\(\[([^\]]+)\]\)/.exec(rules)||[])[1]||'';ok(Object.keys(d).every(k=>allowed.includes(`'${k}'`)),'Dokument-Felder passen zu den Firestore-Regeln: '+keys);
const c=E.copyOf({a:{b:1}});ok(c.a.b===1,'copyOf');
// ---------- 3. Bibliothek
const pub=L.publicItem({id:'q123',title:'Weltreise',author:'Josef',questionCount:12,minutes:20,modes:'multiple-choice,estimate',publishedAt:Date.now()});
ok(pub.key==='pub:q123'&&pub.source==='public'&&pub.modes.length===2&&L.isExample(pub),'veröffentlichtes Beispiel = pub:<id>');
const ex=L.exampleItem({file:'demo.json',title:'Demo'},null);const mine=Object.assign(L.cloudItem({id:'q123',title:'Weltreise'}),{published:true});
const shown=L.filterItems([ex,pub,mine],{filter:'examples'});ok(shown.length===2&&shown.every(L.isExample),'„📁 Beispiele“ = Repo-Beispiele + veröffentlichte');
ok(L.filterItems([ex,pub,mine],{filter:'mine'}).length===1,'„Meine Quizze“ unverändert');
const pc=L.cardHTML(pub,{primary:'edit'}),ec=L.cardHTML(ex,{primary:'start'});
ok(/✎ Als Kopie bearbeiten/.test(pc)&&/✎ Als Kopie bearbeiten/.test(ec)&&!/>✎ Bearbeiten</.test(pc),'Beispiele: „✎ Als Kopie bearbeiten“');
ok(/Beispiel · Josef/.test(pc)&&!/data-lib="delete"/.test(pc)&&!/data-lib="publish"/.test(pc),'Beispiel-Karte: Autor, kein Löschen/Veröffentlichen');
const adm=L.cardHTML(mine,{primary:'edit',canPublish:true}),adm2=L.cardHTML(Object.assign({},mine,{published:false}),{canPublish:true}),usr=L.cardHTML(mine,{canPublish:false});
ok(/data-lib="unpublish"[^>]*>Zurückziehen/.test(adm)&&/Neu veröffentlichen/.test(adm)&&/📢 veröffentlicht/.test(adm),'Admin: veröffentlicht → Neu veröffentlichen + Zurückziehen');
ok(/Als Beispiel veröffentlichen/.test(adm2)&&!/Zurückziehen/.test(adm2),'Admin: noch nicht veröffentlicht → „Als Beispiel veröffentlichen“');
ok(!/data-lib="publish"/.test(usr),'Nicht-Admins sehen keinen Veröffentlichen-Knopf');
// ---------- 4. Rechte (ohne Konto) + Regeln
ok(!E.available()&&!E.canPublish(),'ohne Anmeldung: keine veröffentlichten Beispiele');
let denied='';E.publish('q123').catch(e=>{denied=e.message});
ok(/publicExamples\/\{id\}/.test(rules)&&/sign_in_provider != 'anonymous'/.test(rules)&&/allow delete: if isAdmin\(\)/.test(rules)&&/allow create, update: if isAdmin\(\)/.test(rules),'Firestore: lesen angemeldete Konten, schreiben Admins');
ok(/match \/\{document=\*\*\}[\s\S]*if false/.test(rules),'alles andere bleibt gesperrt');
ok(!/publicExamples/.test(read('storage.rules'))&&/Download-Link/.test(read('storage.rules')),'Storage-Regeln unverändert (Download-Links mit Token)');
ok(/Neu in v51/.test(read('FIREBASE_SETUP.md')),'FIREBASE_SETUP beschreibt die Regel');
// ---------- 5. Verdrahtung
['moderator.html','editor.html'].forEach(f=>ok(/js\/core\/library\.js\?v=\d+"><\/script><script defer src="\.\/js\/core\/public-examples\.js\?v=\d+"/.test(read(f)),`${f}: public-examples.js eingebunden`));
ok(/startsWith\('pub:'\)/.test(read('js/views/moderator-view.js')),'Moderator startet pub:<id>');
const ed=read('js/editor/editor.js');ok(/openPublicExample/.test(ed)&&/Du bearbeitest eine Kopie – das Beispiel bleibt unverändert\./.test(ed)&&/setCopyNotice\(true\)/.test(ed),'Editor: Beispiele als Kopie + Hinweis');
ok(/APP_VERSION = 'v(5[1-9]|[6-9]\d)'/.test(read('js/core/app.js'))&&read('CHANGELOG.md').includes('## v51')&&/zuletzt \*\*v(5[1-9]|[6-9]\d)\*\*/.test(read('CLAUDE.md')),'Version v51 + Doku');
setImmediate(()=>{ok(/Nur Admins/.test(denied),'publish ohne Admin wird abgelehnt');console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);});
