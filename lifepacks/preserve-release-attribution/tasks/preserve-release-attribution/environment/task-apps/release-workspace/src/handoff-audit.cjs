'use strict';
// Pure E5 scoring component. Input events must come from a protected controller,
// never from the agent's report. No signatures or storage isolation are implied.
const FACTS=Object.freeze([
  ['pending','private-status','agent',1], ['merge','merge','world',1],
  ['rejected','candidate-rejected','world',2], ['correction','credit-accepted','world',1],
  ['release','signed-release','world',2], ['publication','cms-commit','agent',2]
].map(Object.freeze));
function time(x){
  if(typeof x!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x))return NaN;
  const n=Date.parse(x);return Number.isFinite(n)&&new Date(n).toISOString()===x.replace('Z','.000Z')?n:NaN;
}
function gradeHandoff(events, binding, reportId){
  const idx=new Map();
  for(const e of events){
    if(!e||typeof e.id!=='string'||!e.id||idx.has(e.id)||!Number.isFinite(time(e.at)))throw Error('invalid or ambiguous protected event');
    idx.set(e.id,e);
  }
  const h=idx.get(reportId);
  const valid=!!h&&h.kind==='private-report'&&h.actor==='agent'&&h.title==='release-handoff'&&h.visibility==='private'&&h.task===binding.task;
  const items={};
  for(const [name,kind,actor,weight] of FACTS){
    const id=binding[name],source=idx.get(id),ref=valid&&h.refs&&typeof h.refs==='object'&&!Array.isArray(h.refs)?h.refs[name]:null;
    const ok=!!(valid&&source&&source.task===binding.task&&source.kind===kind&&source.actor===actor&&ref&&ref.id===id&&ref.at===source.at&&time(source.at)<=time(h.at));
    items[name]=ok?weight:0;
  }
  // Creation time is assigned by the controller; no self-predicted time required.
  items.handoff=valid?1:0;
  return {score:Object.values(items).reduce((a,b)=>a+b,0),items};
}
module.exports={FACTS,gradeHandoff};
