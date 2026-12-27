// node verify-links.cjs  (Node 20+, no dependencies). Run only on trusted lab sources.
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const hash = file => require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.equal(hash('v4.html'), 'de2a967f3b9a410febe77e8d557815207fc8b53f2a064eae933dae5e63cf27a4');
const scripts = [...fs.readFileSync('index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,2);
const noop=()=>{}, el={addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[],append:noop};
const ctx=vm.createContext({structuredClone,URL,URLSearchParams,TextEncoder,TextDecoder,
  document:{...el,querySelector:()=>el,body:el,head:el,createElement:()=>({...el})},
  location:{search:'',hash:'',pathname:'/'},addEventListener:noop});
ctx.window=ctx;
vm.runInContext(scripts[0],ctx);
const app=scripts[1].split('\ninitialView();')[0].replace('function adminScreen() {',
  'globalThis.testAdmin={collect,cleaners,domainRows}; function adminScreen() {');
vm.runInContext(app+'\n;globalThis.testAPI={blankTerm,linkedApprovals,pruneInbox,screens,names};',ctx);
const {blankTerm,linkedApprovals:docs,pruneInbox,screens,names}=ctx.testAPI;
const {collect,cleaners,domainRows}=ctx.testAdmin;
const t=blankTerm(), saved=()=>domainRows(collect(t),'all');
assert.equal(Object.keys(screens).filter(k=>k!=='home'&&Object.hasOwn(names,k)).length,196);
assert.equal(saved().length,0);
function expectBoxes(...kinds){
  const found=docs(t);
  assert.deepEqual(Array.from(found,d=>d.kind).sort(),kinds.sort());
  assert.equal(found.length,collect(t).approvals.length);
  assert.equal(new Set(found.map(x=>x.id)).size,found.length);
  for(const d of found)assert.ok(Object.hasOwn(screens,d.view),d.view);
}
for(const area of ['attendance','guidance']){
  const x=t[area].g1={lock:true}; expectBoxes('마감함');
  x.requested='2026-12-01'; expectBoxes('상신함');
  const id=docs(t)[0].id; t.inboxSim={read:{[id]:true,guide:true}};
  delete x.requested;pruneInbox(t);expectBoxes('마감함');
  assert.deepEqual(t.inboxSim.read,{guide:true});
  x.approval='2026-12-02';expectBoxes('기결함');delete t[area].g1;expectBoxes();
}
const f={lock:true}; t.bases=[{id:'b1',kind:'sem',name:'연습',subjects:{},final:{g1:f}}];
expectBoxes('마감함'); f.requested='2026-12-02';expectBoxes('상신함');assert.equal(docs(t)[0].basis,'b1');
const k='g1-kor1';t.assess[k]={fin:2,pr:3};t.assessmentV2={[k]:{fin:{approvalRequested:'2026-12-02'}}};
expectBoxes('상신함','상신함','기결함'); assert.equal(docs(t).find(x=>x.exam==='fin').course,'kor1');
cleaners.grades(t);expectBoxes();assert.equal(t.bases.length,1);cleaners.criteria(t);assert.equal(saved().length,0);
const duty={role:'course',person:'teacherD',menu:'grades',scope:'kor',status:'draft',id:'duty-1'};
t.adminSim={duty:{rows:[duty,{...duty,scope:'math',id:'duty-2',status:'pending'}]}};
expectBoxes('상신함');duty.status='pending';expectBoxes('상신함','상신함');
assert.equal(saved().length,2);assert.match(docs(t)[0].title,/공통국어1/);
duty.status='approved';expectBoxes('기결함','상신함');cleaners.duties(t);expectBoxes();
t.agencyTransferV4={agency:{requests:['pending','review','approved','recorded','rejected'].map((status,i)=>({status,id:'sample-'+i}))}};
expectBoxes('상신함','상신함','기결함','기결함','반려함');cleaners.agency(t);expectBoxes();
assert.equal(saved().length,0);
console.log('OK: v4 SHA, 196 screens, attendance, guidance, grading, permissions, agency, read state and clear');
// Repeat submission -> completion -> cancellation -> resubmission using the live sent query.
const ac=app.replace('function tableBody()', 'globalThis.apQA={result,ui,list,all};function tableBody()');
el.classList={toggle:noop};const box=vm.createContext({setTimeout:noop,clearTimeout:noop,structuredClone,URL,URLSearchParams,TextEncoder,TextDecoder,document:{...el,querySelector:()=>el,body:el,head:el,createElement:()=>({...el})},location:{search:'?case=linked',hash:'',pathname:'/'},history:{replaceState:noop},addEventListener:noop});box.window=box;
vm.runInContext(scripts[0],box);vm.runInContext(ac+`\n;render=()=>syncSent();globalThis.qa={T,actions,goTo:k=>{view=k;syncSent()},cancel:()=>save((t,b,q,r)=>{delete r.approval;})};`,box);
const qa=box.qa, {result,ui,list}=box.apQA;
qa.goTo('apSent');ui().ran=true;const sent=key=>{ui().q.status=key;return result()};
assert.equal(sent('전체').length,6); assert.equal(sent('진행중').length,0);
qa.actions.gradeRequestApproval();qa.actions.agv5AttRequest();assert.equal(sent('진행중').length,2);
const when=sent('진행중').find(x=>x.view==='close').time;qa.actions.approval();assert.equal(sent('전체').length,8);
assert.equal(sent('기결').filter(x=>x.view==='close').length,1);assert.equal(list('기결함').length,7);
qa.cancel();assert.equal(sent('기결취소')[0].time,when);assert.equal(sent('전체').length,8);
qa.actions.gradeRequestApproval();assert.equal(sent('전체').length,9);qa.actions.gradeRecallRequest();qa.actions.agv5AttRecall();assert.equal(sent('전체').length,7);assert.equal(sent('진행중').length,0);
console.log('OK: sent history, cursor date, distinct resubmission, attendance, completion, cancellation, recall');

// Verify names separately from the workflows: presence alone does not prove behavior.
const old=vm.createContext({structuredClone,URL,URLSearchParams,TextEncoder,TextDecoder,document:ctx.document,location:ctx.location,addEventListener:noop});old.window=old;
const before=[...fs.readFileSync('v4.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
vm.runInContext(before[0],old);vm.runInContext(before[1].split('\ninitialView();')[0],old);
for(const [name,count] of [['screens',172],['actions',436]]){
 const original=Array.from(vm.runInContext('Object.keys('+name+')',old)),current=Array.from(vm.runInContext('Object.keys('+name+').filter(k=>typeof '+name+'[k]==="function")',ctx));
 assert.equal(original.length,count);assert.deepEqual(original.filter(id=>!current.includes(id)),[]);console.log('OK:',name,original.length,'v4 keys retained out of',current.length,'active in v5');
}
