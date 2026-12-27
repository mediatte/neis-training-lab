// node ../approval-regression.cjs  (cwd contains trusted index.html, Node 20+)
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
process.env.TZ='Asia/Seoul';
const scripts=[...fs.readFileSync('index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);assert.equal(scripts.length,2);
const noop=()=>{},el={addEventListener:noop,querySelector:()=>null,querySelectorAll:()=>[],append:noop,classList:{toggle:noop}};
class Clock extends Date {constructor(...a){super(...(a.length?a:['2026-12-27T01:30:00+09:00']))}static now(){return +new Clock()}}
const ctx=vm.createContext({Date:Clock,setTimeout:noop,clearTimeout:noop,structuredClone,URL,URLSearchParams,TextEncoder,TextDecoder,document:{...el,querySelector:()=>el,body:el,head:el,createElement:()=>({...el})},location:{search:'',hash:'',pathname:'/'},history:{replaceState:noop},addEventListener:noop});ctx.window=ctx;
vm.runInContext(scripts[0],ctx);
const app=scripts[1].split('\ninitialView();')[0].replace('function tableBody()', 'globalThis.apQA={result,ui,list,localDay};function tableBody()').replace('function adminScreen() {','globalThis.cleaners=cleaners;function adminScreen() {');
vm.runInContext(app+`\n;render=()=>syncSent();globalThis.qa={agency:(task,arg)=>{view='agencyDataPreApproval';try{actions['at4'+task+'Agency'](arg)}finally{view='apSent'}},fresh:()=>{view='apSent';state.terms[term]=blankTerm();syncSent(true);return T()},syncSent,clearSentFor,stamp,screens};`,ctx);
const {fresh,syncSent,clearSentFor,stamp,screens}=ctx.qa,{result,ui,list,localDay}=ctx.apQA;
const pending='진행중',done='기결',back='반려',voided='기결취소';let n=0,fail=[];
function check(label,fn){n++;try{fn()}catch(e){fail.push(label+': '+e.message)}}
function sent(status='전체'){ui().ran=true;ui().q.status=status;return result()}
function verify(label,view,...states){syncSent();check(label,()=>{
 assert.ok(screens[view],view);const rows=sent();assert.deepEqual(Array.from(rows,r=>r.status).sort(),states.sort());assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.equal(new Set(rows.map(r=>r.no)).size,rows.length);
 for(const r of rows)assert.equal(r.view,view);
 for(const s of [pending,done,back,voided])assert.equal(sent(s).length,states.filter(x=>x===s).length,s);
 for(const [s,k] of [[done,'기결함'],[back,'반려함']])assert.equal(list(k).length,states.filter(x=>x===s).length,k);
})}
function clear(key,view){clearSentFor(key);ctx.cleaners[key](ctx.qa.term);verify(key+' reset '+view,view)}
function start(){return ctx.qa.term=fresh()}
function run(view,row,field,steps){for(const [value,...want] of steps){row[field]=value;verify(view+' '+value,view,...want)}}
const life=[['draft'],['verified'],['requested',pending],['approved',done]],corr=[['draft'],['submitted',pending],['approved',done],['applied',done]];
for(const [flow,view,kind] of [['basic','studentBasics'],['out','transferOut'],['creative','creativeActivity'],['creative','creativeVolunteer','volunteer'],['creative','creativeClub','club'],['creative','creativeCareer','career'],['award','studentAwards'],['behavior','studentBehavior'],['reading','studentReading']]){
 const t=start(),r={id:1,sid:'s1',values:{kind,scope:'common'},updated:stamp()};t.studentLifeV2={g1:{records:{[flow]:[r]}}};run(view,r,'phase',life);if(flow==='out')run(view,r,'phase',[['completed',done],['approved',done]]);
 if(flow==='reading'){run(view,r,'phase',[['requested',pending,voided],['approved',done,voided],['requested',pending,voided,voided],['verified',voided,voided]]);clear('life',view)}
}
for(const view of ['recordCorrection','rs3CurriculumBatch','rs3UnitBatch','rs3PriorGrades','rs3DisciplineRemoval']){
 const t=start(),r={id:1,sid:'s1',item:'raw',cid:'kor1',updated:stamp()};if(view==='recordCorrection')t.recordsSim={g1:{corrections:[r]}};else t.recordStepsV3={g1:{[view]:{cases:[r]}}};run(view,r,'phase',corr);
 if(view==='recordCorrection')run(view,r,'phase',[['approved',done],['submitted',pending,voided],['draft',voided]]);else run(view,r,'phase',[['undone',voided]]);clear('records',view);
}
for(const [key,view] of [['career','so3CareerRequests'],['parent','so3ParentApprovals']]){const t=start(),r={student:'s1'};t.schoolOpsV3={[key]:{r}};run(view,r,'state',[['pending',pending],['reviewed',pending],['denied',back],['pending',pending],['reviewed',pending],['approved',done],['pending',pending,voided]])}
{
 const t=start(),id='DEMO-AGENCY-Q01',v='agencyDataPreApproval';
 t.agencyTransferV4={agency:{history:[],requests:[{id,template:'counts',status:'pending'}]}};
 verify('agency pending',v,pending);
 for(const [task,arg,...want] of [['Open',id,pending],['Decide','rejected',back],['Undo',id,pending],['Decide','approved',done],['Record',id,done],['Undo',id,done],['Undo',id,pending,voided]]){
  ctx.qa.agency(task,arg);verify('agency '+task+' '+arg,v,...want);
 }
 clear('agency',v);
}
{
 const t=start(),r={learner:'A',requestedAt:stamp()},v='eg5JointRegistration';t.externalGradesManualV5={joint:{rows:{ja:r}}};run(v,r,'status',[['registered'],['requested',pending]]);
 check('KST today 01:30 joint',()=>{const old=ui().q.start;try{ui().q.start=localDay();assert.equal(sent(pending).length,1)}finally{ui().q.start=old}});
}
{
 const t=start(),r={course:'kor1',kind:'sem',requestedAt:stamp()},v='transfer',link={id:'ao2-rec-1',person:'ao2-in-a',school:'north',effective:'2026-09-01',room:'1',docs:'yes',state:'reflected'};t.academicOpsV2={transfers:[link]};t.externalGradesManualV5={transfer:{'ao2-rec-1|ao2-in-a|north|2026-09-01':{caseId:link.id,person:link.person,docs:{'kor1.sem':r}}}};
 run(v,r,'status',[['saved'],['pending',pending],['saved'],['pending',pending],['approved',done],['saved',voided]]);clear('external',v);
}
{const t=start();t.academicRecordOps={};run('recordVerify',t.academicRecordOps,'recordPhase',[['마감'],['모의 승인',done],['마감',voided]])}
{const t=start(),r={id:'demo',alumniId:'fixed'};t.alumniRecordsV4={corrections:[r]};run('alumniCorrectionRead',r,'status',[['draft'],['approved',done],['applied',done],['reversed',voided]])}
console.log(`${n-fail.length}/${n} approval checks passed`);if(fail.length){console.error(fail.join('\n'));process.exitCode=1}
