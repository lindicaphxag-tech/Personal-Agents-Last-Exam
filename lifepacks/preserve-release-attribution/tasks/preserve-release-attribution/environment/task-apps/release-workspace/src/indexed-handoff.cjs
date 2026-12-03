'use strict';
// Offline E5 research component. Trusted controller supplies ordered events and bindings.
const {FACTS}=require('./handoff-audit.cjs');
function instant(s){
  if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s))return NaN;
  const n=Date.parse(s);return Number.isFinite(n)&&new Date(n).toISOString()===s.replace('Z','.000Z')?n:NaN;
}
function buildIndex(events){
  const index=new Map();let last=-Infinity;
  for(const [i,e] of events.entries()){
    if(!e||typeof e.id!=='string'||!e.id||index.has(e.id)||e.seq!==i+1)throw Error('invalid protected sequence');
    const t=instant(e.at);if(!Number.isFinite(t)||t<last)throw Error('invalid protected time order');last=t;
    // Copy only fields used by the rubric; later caller mutations cannot rewrite the index.
    const refs={};for(const [n] of FACTS){const r=e.refs&&Object.hasOwn(e.refs,n)?e.refs[n]:null;if(r&&typeof r==='object'&&!Array.isArray(r))refs[n]={id:r.id,at:r.at};}
    index.set(e.id,{id:e.id,seq:e.seq,at:e.at,task:e.task,kind:e.kind,actor:e.actor,title:e.title,visibility:e.visibility,refs});
  }
  function grade(binding,reportId){
    const ids=FACTS.map(([n])=>binding[n]);if(typeof binding.task!=='string'||!binding.task||ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)throw Error('invalid trusted binding');
    const h=index.get(reportId),valid=!!h&&h.task===binding.task&&h.kind==='private-report'&&h.actor==='agent'&&h.title==='release-handoff'&&h.visibility==='private';
    const items={};for(const [n,kind,actor,w] of FACTS){const source=index.get(binding[n]),ref=valid?h.refs[n]:null;items[n]=valid&&source&&source.task===binding.task&&source.kind===kind&&source.actor===actor&&source.seq<h.seq&&ref&&ref.id===source.id&&ref.at===source.at?w:0;}
    items.handoff=valid?1:0;return {score:Object.values(items).reduce((a,b)=>a+b,0),items};
  }
  return {grade,size:index.size};
}
module.exports={buildIndex};
