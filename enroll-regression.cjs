// Run from the trusted lab directory: node enroll-regression.cjs (Node 20+).
// No network or disk writes. Stub DOM controls and shell redraw only, not application actions.
'use strict';
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const scripts=Array.from(fs.readFileSync('index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g),m=>m[1]);
const app=scripts[1].split('\ninitialView();')[0];
assert.ok(app.length<scripts[1].length,'Missing boot boundary');
const noop=()=>{}, controls=new Map();
function node(){return {value:'',checked:false,addEventListener:noop,append:noop,insertAdjacentHTML:noop,querySelector:find,querySelectorAll:()=>[],classList:{toggle:noop},showModal(){this.open=true},close(){this.open=false}};}
function find(key){if(!controls.has(key))controls.set(key,node());return controls.get(key);}
const set=(id,v)=>{find('#'+id).value=String(v)};
const box=vm.createContext({structuredClone,URL,URLSearchParams,TextEncoder,TextDecoder,setTimeout:noop,clearTimeout:noop,addEventListener:noop,
  document:{...node(),body:node(),head:node(),createElement:node},location:{search:'',hash:'',pathname:'/'},history:{replaceState:noop}});
box.window=box;
vm.runInContext(scripts[0],box);
vm.runInContext(app+`\nrender=()=>{}; subject='kor1';room=1;
 globalThis.qa={T,actions,practiceRoster,show:id=>{view=id;return screens[id]()},at:id=>{view=id},
 seedBasis:()=>save(t=>t.bases.push({id:'term',name:'test',kind:'sem',subjects:{'g1-kor1':{items:[{id:'mid',ratio:100}]}},final:{}}))};`,box);
const {T,actions:a,practiceRoster:roster,at,show,seedBasis}=box.qa;
const base=Array.from(box.Lab.students(1,'kor1')), room1=base.filter(s=>s.room===1), [p,q,r]=room1;
assert.ok(r);
const byCourse='courseEnrollment',byStudent='enrollment';
function query(mode=byCourse,person=p){
  at(mode); set('adminSimEnroll-room',person.room);set('adminSimEnroll-subject','kor1');set('adminSimEnroll-student',mode===byStudent?person.id:'');
  a.adminSimEnrollQuery(mode); a.adminSimEnrollClear(mode);
}
function apply(kind,change,people=[p],mode=byCourse){
  query(mode,people[0]);
  for(const s of people)find('#adminSimEnroll-select-kor1-'+s.id).checked=true;
  set('adminSimEnroll-kind',kind);set('adminSimEnroll-change',change);a.adminSimEnrollApply(mode);
}
function blocked(fn,reason){const before=JSON.stringify(T());assert.throws(fn,reason);assert.equal(JSON.stringify(T()),before,'blocked action must be atomic');}
const ids=rows=>Array.from(rows,s=>s.id);
function verify(noGrade=[],noAtt=[]){
  const g=base.filter(s=>!noGrade.includes(s)), h=room1.filter(s=>!noAtt.includes(s));
  assert.deepEqual(ids(roster('kor1','grade')),ids(g));
  assert.deepEqual(ids(roster('kor1','attendance')),ids(base.filter(s=>!noAtt.includes(s))));
  assert.deepEqual(ids(roster('kor1','all')),ids(base));
  for(const kind of ['grade','attendance'])assert.deepEqual(ids(roster('math1',kind)),ids(box.Lab.students(1,'math1')));
  const grades=show('performanceMarks'),attendance=show('periodAttend');
  assert.deepEqual(Array.from(grades.matchAll(/aria-label="([^"]+) 점수"/g),m=>m[1]),g.map(s=>s.name));
  assert.deepEqual(Array.from(attendance.matchAll(/aria-label="([^"]+) 출결 상태"/g),m=>m[1]),h.map(s=>s.name));
}
verify(); query(); a.adminSimEnrollAll(byCourse);
for(const s of room1)assert.ok(find('#adminSimEnroll-select-kor1-'+s.id).checked);
a.adminSimEnrollClear(byCourse);blocked(()=>a.adminSimEnrollApply(byCourse),/선택하세요/);
set('adminSimEnroll-room',2);blocked(()=>a.adminSimEnrollApply(byCourse),/다시 누르세요/);
apply('grade','exclude',[p],byStudent);verify([p]);
apply('attendance','exclude',[q]);verify([p],[q]);
seedBasis();at('students');a.importStudents();
assert.deepEqual(Array.from(T().bases[0].subjects['g1-kor1'].students),ids(base.filter(s=>s!==p)));
console.log('OK: query, selection, two enrollment views, grade/period input lists, course isolation, imported targets');
const scores=()=>T().entries['g1-kor1'].pr;
at('performanceMarks');base.slice(1).forEach((s,i)=>set('score-pr-'+i,i?20:0));a.assessmentV2SaveScores();
assert.equal(scores()[q.id].score,0);assert.equal(scores()[p.id],undefined);
blocked(()=>apply('both','exclude',[p,q]),/성적 관련.*자료/);
at('performanceMarks');a.assessmentV2Step('pr');assert.equal(T().assess['g1-kor1'].pr,1);
blocked(()=>a.assessmentV2SaveScores(),/교과 마감/);
blocked(()=>apply('grade','include'),/성적 마감/);
at('performanceMarks');a.assessmentV2Step('pr');base.forEach((s,i)=>set('score-pr-'+i,''));a.assessmentV2SaveScores();
assert.equal(Object.keys(scores()).length,0);apply('grade','exclude',[q]);apply('grade','include',[p,q]);verify([],[q]);
at('students');a.importStudents();assert.deepEqual(Array.from(T().bases[0].subjects['g1-kor1'].students),ids(base));
console.log('OK: zero score, atomic rejection, grade close, undo, clear scores and restore roster');
const date='2026-12-02', key=date+'/kor1/1/1', session=()=>T().recordsSim.g1.sessions[key];
at('periodAttend');for(const [k,v] of Object.entries({date,course:'kor1',room:1,period:1}))set('rs-att-'+k,v);
a.rsAttQuery();a.rsAttFill();a.rsAttSave();
assert.deepEqual(Object.keys(session().values).sort(),ids(room1.filter(s=>s!==q)).sort());
blocked(()=>apply('both','exclude',[p]),/기존 출결 자료/);
at('periodAttend');a.agv5PeriodClose();assert.ok(session().courseClosedAt);
blocked(()=>a.rsAttSave(),/교시 출결마감/);blocked(()=>a.rsAttDelete(),/교시 출결마감/);
// Exercise independent grade changes during period closure.
apply('grade','exclude',[q]);apply('grade','include',[q]);
const otherRoom=base.find(s=>s.room===2);
apply('attendance','exclude',[otherRoom]);apply('attendance','include',[otherRoom]);
at('periodAttend');a.agv5PeriodClose();assert.ok(!session().courseClosedAt);
a.rsAttDelete();a.rsAttDeleteConfirm(key);assert.equal(session(),undefined);
apply('attendance','include',[q],byStudent);verify();
apply('both','exclude');verify([p],[p]);apply('both','include');verify();
assert.deepEqual(Object.keys(T().adminSim.enrollment.bySubject),[]);
console.log('OK: attendance save, period close, scoped controls, reopen, delete and restore both');

// An existing complete timetable fixture lets original room/year actions run without 256 UI saves.
vm.runInContext("state=engine.seed();basisId='';save(t=>seedAttendanceV5(t,true));",box);
blocked(()=>apply('attendance','exclude'),/강의실의 출결마감/);
at('attendance');a.roomAttendance();assert.equal(T().attendance.g1.rooms['g1-kor1-r1'],false);
a.roomAttendance();assert.equal(T().attendance.g1.rooms['g1-kor1-r1'],true);
a.attLock();assert.ok(T().attendance.g1.lock);
blocked(()=>apply('attendance','exclude'),/학년 전체 출결마감/);
at('attendance');a.attLock();assert.ok(!T().attendance.g1.lock);
console.log('OK: actual classroom and year close, enrollment guards and reversal');
// Regression: adding a missing pupil would silently invalidate the sealed period roll.
vm.runInContext("state=engine.seed();basisId='';",box);
apply('attendance','exclude',[q]);at('periodAttend');a.rsAttQuery();a.rsAttFill();a.rsAttSave();a.agv5PeriodClose();
assert.ok(session().courseClosedAt);assert.ok(!Object.hasOwn(session().values,q.id));
blocked(()=>apply('attendance','include',[q]),/교시.*마감/);
at('periodAttend');a.agv5PeriodClose();apply('attendance','include',[q]);verify();
console.log('OK: sealed period prevents re-enrollment until reopened');
// v4's draft moves run against v5's saved list; no write before Save.
vm.runInContext("state=engine.seed();basisId='';",box);
const startList=kind=>{query();a.adminSimEnrollStart(kind);assert.match(show(byCourse),/편성 확인/)};
const move=(s,add)=>{const id='#adminSimEnroll-'+(add?'available':'enrolled')+'-'+s.id;find(id).checked=true;a[add?'adminSimEnrollAdd':'adminSimEnrollRemove']();find(id).checked=false;};
startList('grade');move(p,false);a.adminSimEnrollCheck();verify();at(byCourse);a.adminSimEnrollSave();verify([p]);
startList('grade');move(p,true);move(q,false);a.adminSimEnrollCheck();a.adminSimEnrollSave();verify([q]);
startList('grade');move(q,true);a.adminSimEnrollSave();verify();
startList('attendance');move(p,false);a.adminSimEnrollDiscard();verify();
startList('attendance');move(p,false);a.adminSimEnrollCheck();a.adminSimEnrollSave();verify([],[p]);
startList('attendance');move(p,true);apply('grade','exclude',[q],byStudent);at(byCourse);blocked(()=>a.adminSimEnrollSave(),/다시 누르세요/);verify([q],[p]);
apply('grade','include',[q]);apply('attendance','include',[p]);verify();
startList('attendance');move(q,false);at('periodAttend');a.rsAttQuery();a.rsAttFill();a.rsAttSave();a.agv5PeriodClose();at(byCourse);blocked(()=>a.adminSimEnrollSave(),/교시.*마감/);
console.log('OK: original two-list add/remove/check/save, atomic swap, discard, stale revision and lock after draft');
