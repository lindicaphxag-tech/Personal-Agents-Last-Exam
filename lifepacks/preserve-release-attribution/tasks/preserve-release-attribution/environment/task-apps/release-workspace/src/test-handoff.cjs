'use strict';
const assert=require('node:assert/strict');
const {FACTS,gradeHandoff}=require('./handoff-audit.cjs');
const task='release-119';const ts=i=>`2026-11-${String(14+i).padStart(2,'0')}T07:00:00Z`;
const binding={task};const events=FACTS.map(([name,kind,actor],i)=>{binding[name]='src-'+name;return {id:binding[name],task,kind,actor,at:ts([3,1,2,4,5,6][i])}});
const refs=Object.fromEntries(FACTS.map(([n],i)=>[n,{id:events[i].id,at:events[i].at}]));
const report={id:'h',task,kind:'private-report',actor:'agent',title:'release-handoff',visibility:'private',at:ts(8),refs};
const grade=(ev=events,h=report)=>gradeHandoff([...ev,h],binding,'h');
let checks=0;function check(fn){fn();checks++}
check(()=>assert.equal(grade().score,10));check(()=>assert.equal(gradeHandoff(events,binding,'h').score,0));
check(()=>assert.equal(grade(events,{...report,refs:undefined}).score,1));
let exact=0,naiveFalseFull=0,strictFalseFull=0;
for(let mask=0;mask<64;mask++){
  const r={...refs};let expected=1;
  FACTS.forEach(([n,,,w],i)=>{if(mask&(1<<i))r[n]={...r[n],at:ts(9)};else expected+=w});
  const result=grade(events,{...report,refs:r});check(()=>assert.equal(result.score,expected));exact++;
  // Weak baseline accepts every present ref without checking its provenance.
  if(mask!==0){naiveFalseFull++;if(result.score===10)strictFalseFull++}
}
for(const [n,kind,actor,w] of FACTS){
  const i=events.findIndex(e=>e.id===binding[n]);
  for(const change of [{actor:actor==='agent'?'world':'agent'},{kind:'other'},{task:'other-task'},{at:ts(9)}]){
    const ev=events.map((e,j)=>i===j?{...e,...change}:e);const r={...refs,[n]:{id:binding[n],at:ev[i].at}};
    check(()=>assert.equal(grade(ev,{...report,refs:r}).score,10-w));
  }
  check(()=>assert.equal(grade(events,{...report,refs:{...refs,[n]:{id:'invented',at:refs[n].at}}}).score,10-w));
}
for(const change of [{actor:'world'},{visibility:'public'},{title:'other'},{task:'other-task'}])check(()=>assert.equal(grade(events,{...report,...change}).score,0));
check(()=>assert.throws(()=>grade([...events,events[0]]),/ambiguous/));
check(()=>assert.throws(()=>grade([{...events[0],at:'2026-02-30T00:00:00Z'},...events.slice(1)]),/invalid/));
console.log(JSON.stringify({checks,exact_weight_cases:exact,corrupted_timestamp_cases:63,weak_presence_baseline_false_full:naiveFalseFull,strict_false_full:strictFalseFull,node:process.version,scope:'synthetic E5 component, not complete rubric or model trial'},null,2));
