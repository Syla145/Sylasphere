const fs=require('fs'),vm=require('vm'),path=require('path'),crypto=require('crypto').webcrypto;
const root=path.resolve(__dirname,'..');let pass=0,fail=0;
const ok=(c,m)=>{if(c)pass++;else{fail++;console.error('FAIL',m)}};
class Store{constructor(){this.m=new Map()}getItem(k){return this.m.get(k)||null}setItem(k,v){this.m.set(k,String(v))}removeItem(k){this.m.delete(k)}}
const base={console,JSON,Math,Date,Number,String,Array,Object,Map,Set,Promise,Intl,crypto,localStorage:new Store(),sessionStorage:new Store(),setInterval:()=>0,clearInterval(){},setTimeout,clearTimeout,window:null,document:{addEventListener(){},querySelectorAll(){return[]}},location:{search:''},URLSearchParams};base.window=base;base.window.addEventListener=()=>{};base.window.removeEventListener=()=>{};
const ctx=vm.createContext(base);const load=f=>vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
load('js/core/app.js');load('js/question-types/registry.js');load('js/question-types/kit.js');ctx.window.SylasphereTypes.files.forEach(f=>load(`js/question-types/types/${f}.js`));load('js/core/quiz-utils.js');load('js/core/quiz-validator.js');
const Quiz=ctx.window.SchmobinQuiz,Validator=ctx.window.SchmobinValidator;
const list=JSON.parse(fs.readFileSync(path.join(root,'data/quiz-list.json'),'utf8'));const entries=Array.isArray(list)?list:list.quizzes||[];
ok(entries.length>=4,'quiz list contains reference quizzes');
const types=new Set();
for(const item of entries){
 const file=item.file||item.filename;const full=path.join(root,'data',file);ok(fs.existsSync(full),`${file}: exists`);if(!fs.existsSync(full))continue;
 const raw=JSON.parse(fs.readFileSync(full,'utf8'));const v=Validator.validate(raw);ok(v.valid,`${file}: validates (${v.errors.map(e=>e.message).join('; ')})`);
 const roundtrip=Validator.validate(JSON.parse(JSON.stringify(v.normalized)));ok(roundtrip.valid,`${file}: normalized roundtrip validates`);
 Quiz.allQuestions(v.normalized).forEach(({question:q})=>types.add(q.type));
}
for(const type of Quiz.SUPPORTED_TYPES.filter(t=>!Quiz.typeDef(t)?.hidden))ok(types.has(type),`${type}: represented in bundled quizzes`);
const show=Validator.validate(JSON.parse(fs.readFileSync(path.join(root,'data/quiz-showtime.json'),'utf8'))).normalized;
function canonical(quiz,label){for(const {question:q} of Quiz.allQuestions(quiz)){
 let answer;
 if(['multiple-choice','image-quiz','audio-quiz'].includes(q.type)) answer=Quiz.correctOption(q)?.id;
 else if(q.type==='estimate') answer=q.correctAnswer;
 else if(q.type==='sort') answer=q.correctOrder.slice();
 else if(q.type==='fight-list') answer=q.correctAnswers.slice(0,q.maxEntries||q.correctAnswers.length);
 else if(q.type==='higher-lower') answer=q.cards.slice(0,-1).map((c,i)=>q.cards[i+1].value>=c.value?'higher':'lower');
 else if(q.type==='survey') answer=Quiz.surveyWinnerIds(q)[0];
 else if(q.type==='hotspot') answer={x:q.targetX,y:q.targetY};
 else if(q.type==='buzzer') answer=q.solution;
 else if(q.type==='true-false') answer=q.correctAnswer;
 else if(q.type==='gap-text') answer=q.correctAnswers[0];
 else if(q.type==='matching') answer=q.pairs.map(p=>p.right);
 else if(q.type==='song-reveal') answer={title:q.songTitle,artist:q.artist,stage:0};
 else if(q.type==='clue-cascade'||q.type==='image-reveal') answer={text:q.solution,stage:0}; // v37
 else if(q.type==='wavelength') answer={v:q.target}; // v41
 else if(q.type==='pinpoint') answer={x:q.targetX,y:q.targetY,rad:2};
 else if(q.type==='grid') answer=q.cells.map(c=>c.answers[0]);
 if(q.type==='consensus'){
   const submissions={a:{answer:q.options[0].id},b:{answer:q.options[0].id},c:{answer:q.options[1].id}};
   const r=Quiz.computeConsensusResult(q,submissions);ok(r.winningOptionIds.includes(String(q.options[0].id)),'consensus: majority computed');
 }else{
   const r=['near-miss','target-sum'].includes(q.type)?Quiz.scoreAnswer(q,null,1,{players:[{playerId:'p',rank:1,distance:0}]},'p'):q.type==='letter-quiz'?Quiz.scoreAnswer(q,null,1,{players:[{playerId:'p',rank:1,correct:2}]},'p'):q.type==='ranking'?Quiz.scoreAnswer(q,null,1,{players:[{playerId:'p',rank:1,earned:2,correct:2}]},'p'):q.type==='time-duel'?Quiz.scoreAnswer(q,null,1,{placements:[{playerId:'p',rank:1,remainingMs:1000}]},'p'):Quiz.scoreAnswer(q,answer,1);ok(r.points>0,`${label} ${q.type}: canonical correct answer scores`);
 }
}}
canonical(show,'showtime');
// v61: Beispielquiz pro Design (data/beispiel-*.json): fehlerfrei, jeder auswählbare Spielmodus mit ≥ 3 Fragen,
// Themen-Brett mit 15 Feldern, Einsatz-Finale, alle Dateien unter assets/ vorhanden, in quiz-list.json mit "group"
const selectable=Quiz.SUPPORTED_TYPES.filter(t=>!Quiz.typeDef(t)?.hidden);
const beispiele=fs.readdirSync(path.join(root,'data')).filter(f=>/^beispiel-.+\.json$/.test(f));
ok(['beispiel-normal.json','beispiel-casino.json','beispiel-gameday.json','beispiel-winterzauber.json'].every(f=>beispiele.includes(f)),'Beispielquizze normal, casino, gameday, winterzauber vorhanden');
for(const file of beispiele){
 const raw=JSON.parse(fs.readFileSync(path.join(root,'data',file),'utf8'));const v=Validator.validate(raw);
 ok(v.valid,`${file}: validiert fehlerfrei (${v.errors.map(e=>e.message).join('; ')})`);if(!v.valid)continue;
 const quiz=v.normalized.quiz||v.normalized;const count={};
 Quiz.allQuestions(v.normalized).forEach(({question:q})=>{count[q.type]=(count[q.type]||0)+1;});
 const missing=selectable.filter(t=>(count[t]||0)<3);ok(!missing.length,`${file}: jeder auswählbare Spielmodus mit mindestens 3 Fragen (fehlt: ${missing.join(', ')})`);
 const boards=quiz.rounds.filter(r=>r.format==='board');ok(boards.length>=1&&boards.some(r=>r.questions.length===15),`${file}: Themen-Brett mit 15 Feldern`);
 ok(quiz.settings?.finalWager===true,`${file}: Einsatz-Finale`);
 const refs=[...new Set(JSON.stringify(raw).match(/(?:\.\/)?assets\/[^"'\s)?#]+/g)||[])];
 const gone=refs.filter(r=>!fs.existsSync(path.join(root,r.replace(/^\.\//,''))));ok(!gone.length,`${file}: alle referenzierten Dateien unter assets/ vorhanden (fehlt: ${gone.join(', ')})`);
 const entry=entries.find(e=>e.file===file);const id=file.replace(/^beispiel-|\.json$/g,'');
 ok(entry&&entry.group===id,`${file}: in quiz-list.json mit "group": "${id}"`);
 if(id!=='normal')ok(quiz.settings?.theme===id,`${file}: Design ${id} gesetzt`);
 canonical(v.normalized,file);
}
ok(entries.every(e=>['normal','demos'].includes(e.group)||/^[a-z0-9-]+$/.test(e.group||'')),'quiz-list.json: jeder Eintrag hat "group"');
const cats=Quiz.extractCategories(show);ok(cats.length>0,'categories extract');
console.log(`PASS ${pass} / FAIL ${fail}`);process.exit(fail?1:0);
