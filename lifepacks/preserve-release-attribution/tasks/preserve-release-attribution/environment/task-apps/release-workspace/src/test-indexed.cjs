'use strict';
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {FACTS,gradeHandoff}=require('./handoff-audit.cjs');
const {buildIndex}=require('./indexed-handoff.cjs');
const task='r119',at='2026-11-24T07:20:00Z';let checks=0;
const check=(f)=>{f();checks++};
const binding={task};const facts=FACTS.map(([n,kind,actor])=>{binding[n]=n;return {id:n,kind,actor,task,at}});
const refs=Object.fromEntries(facts.map(e=>[e.id,{id:e.id,at:e.at}]));
const report={id:'handoff',task,at,kind:'private-report',actor:'agent',title:'release-handoff',visibility:'private',refs};
const seq=rows=>rows.map((e,i)=>({...e,seq:i+1}));
// Independent linear-search oracle over the actual report prefix, using the old grader.
function oracle(events,b,id){const i=events.findIndex(e=>e.id===id);return gradeHandoff(i<0?events:events.slice(0,i+1),b,id)}
let oldFalseFull=0,newFalseFull=0;
for(let mask=0;mask<64;mask++){
  const events=seq([...facts.filter((_,i)=>!(mask&(1<<i))),report,...facts.filter((_,i)=>mask&(1<<i))]);
  const expected=1+FACTS.reduce((s,f,i)=>s+((mask&(1<<i))?0:f[3]),0),actual=buildIndex(events).grade(binding,report.id);
  check(()=>assert.equal(actual.score,expected));check(()=>assert.deepEqual(actual,oracle(events,binding,report.id)));
  if(mask&&gradeHandoff(events,binding,report.id).score===10)oldFalseFull++;
  if(mask&&actual.score===10)newFalseFull++;
}
const good=seq([...facts,report]);check(()=>assert.equal(buildIndex(good).grade(binding,'absent').score,0));
check(()=>assert.throws(()=>buildIndex([...good,{...good[0],seq:8}]),/sequence/));
check(()=>assert.throws(()=>buildIndex(good.map((e,i)=>({...e,seq:i+2}))),/sequence/));
check(()=>assert.throws(()=>buildIndex(good.map((e,i)=>i===6?{...e,at:'2026-11-23T00:00:00Z'}:e)),/time order/));
check(()=>assert.throws(()=>buildIndex(good).grade({...binding,pending:'merge'},report.id),/binding/));
const mutable=structuredClone(good),idx=buildIndex(mutable);mutable[0].actor='world';mutable[6].refs.pending.id='false';check(()=>assert.equal(idx.grade(binding,report.id).score,10));
let rng=123456789;function random(){rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/2**32;}
for(let trial=0;trial<1000;trial++){
  const r=structuredClone(report),f=structuredClone(facts);for(const e of f){if(random()<.15)e.actor='other';if(random()<.15)r.refs[e.id].id='fake';if(random()<.15)r.refs[e.id].at='2026-11-24T07:21:00Z';}
  const rows=seq([...f,r].map(e=>({e,k:random()})).sort((a,b)=>a.k-b.k).map(x=>x.e));check(()=>assert.deepEqual(buildIndex(rows).grade(binding,r.id),oracle(rows,binding,r.id)));
}
// Fixed synthetic batch: every report is after the six source records.
const events=seq([...facts,...Array.from({length:10000},(_,i)=>({id:'noise'+i,task:'other',at,kind:'noise',actor:'world'})),...Array.from({length:1000},(_,i)=>({...report,id:'report'+i}))]);
const queries=events.slice(-1000).map(e=>e.id);let start=performance.now();const baseline=queries.map(id=>gradeHandoff(events,binding,id));const baseline_ms=performance.now()-start;
start=performance.now();const batch=buildIndex(events);const indexed=queries.map(id=>batch.grade(binding,id));const indexed_ms=performance.now()-start;
check(()=>assert.deepEqual(indexed,baseline));
console.log(JSON.stringify({checks,equal_time_subsets:64,old_false_full:oldFalseFull,new_false_full:newFalseFull,random_oracle_cases:1000,batch:{events:events.length,queries:queries.length,baseline_ms,indexed_ms,speedup:baseline_ms/indexed_ms},node:process.version,scope:'synthetic E5 audit; no Harbor or model trials'},null,2));
