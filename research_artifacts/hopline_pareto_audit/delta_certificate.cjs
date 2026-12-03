'use strict';
function deltaVerifier(base,profiles){
  const clone=x=>JSON.parse(JSON.stringify(x)); 
  const old=clone(base),P=clone(profiles),nat=x=>Number.isSafeInteger(x)&&x>=0;
  const ix=new Map(old.nodes.map((v,i)=>[v,i])),cap=old.budget+1;
  function validate(g){
    if(!g||!Array.isArray(g.nodes)||!Array.isArray(g.walks)||!Array.isArray(g.rides)||!Array.isArray(g.waitable)||![g.start,g.end,g.budget,g.maxRides,g.firstBy].every(nat)||g.start>g.end||g.end===Number.MAX_SAFE_INTEGER||g.budget===Number.MAX_SAFE_INTEGER)throw Error("graph shape");
    const ns=new Set(g.nodes),ids=new Set();if(ns.size!==g.nodes.length||g.nodes.some(x=>typeof x!=="string")||!ns.has(g.target)||g.waitable.some(v=>!ns.has(v)))throw Error("nodes");
    for(const e of [...g.walks,...g.rides]){if(!e||typeof e.id!=="string"||ids.has(e.id)||!ns.has(e.u)||!ns.has(e.v))throw Error("edge");ids.add(e.id)}
    for(const e of g.walks)if(!nat(e.duration)||!nat(e.distance)||!Array.isArray(e.windows)||e.windows.some(w=>!Array.isArray(w)||w.length!==2||!w.every(nat)||w[0]>=w[1]))throw Error("walk");
    for(const e of g.rides)if(!nat(e.depart)||!nat(e.arrive)||e.depart>e.arrive)throw Error("ride");
  }
  function compatible(g){return ["target","start","end","budget","maxRides","firstBy"].every(k=>g[k]===old[k])&&g.nodes.length===old.nodes.length&&g.nodes.every((v,i)=>v===old.nodes[i])}
  function union(spans){const out=[];for(const [a,b] of spans.filter(x=>x[0]<=x[1]).sort((x,y)=>x[0]-y[0]||x[1]-y[1])){const p=out.at(-1);if(p&&a<=p[1]+1)p[1]=Math.max(p[1],b);else out.push([a,b])}return out}
  function depart(g,e){return union(e.windows.map(([a,b])=>[Math.max(g.start,a),Math.min(g.end-e.duration,b-1,b-e.duration)]))}
  function subtract(a,b){let j=0;const out=[];for(const [l,h] of a){let t=l;while(j<b.length&&b[j][1]<t)j++;let k=j;while(k<b.length&&b[k][0]<=h){if(t<b[k][0])out.push([t,Math.min(h,b[k][0]-1)]);t=Math.max(t,b[k][1]+1);if(t>h)break;k++}if(t<=h)out.push([t,h]);j=k}return out}
  function index(p,t){let l=0,h=p.length;while(l<h){const m=Math.floor((l+h)/2);if(p[m][1]<t)l=m+1;else h=m}return l}
  function scan(g,previous){
    let comparisons=0,intervals=0,skipped=0; 
    const bad=(kind,id,u,v,k,t,shift,cost,a,b)=>({ok:false,comparisons,intervals,skipped,violation:{kind,id,u,v,k,t,arrival:t+shift,cost,lhs:a,rhs:b+cost}});
    function check(kind,id,u,v,k,j,lo,hi,shift,cost){if(lo>hi||u===g.target)return null;intervals++;const a=P[ix.get(u)][k],b=P[ix.get(v)][j];let i=index(a,lo),l=index(b,lo+shift),t=lo;while(t<=hi){const x=a[i],y=b[l];comparisons++;if(x[2]-y[2]>cost)return bad(kind,id,u,v,k,t,shift,cost,x[2],y[2]);const end=Math.min(hi,x[1],y[1]-shift);if(end===x[1])i++;if(end===y[1]-shift)l++;t=end+1}return null}
    const w0=new Map((previous?.walks||[]).map(e=>[e.id,e])),r0=new Map((previous?.rides||[]).map(e=>[e.id,e])),wait0=new Set(previous?.waitable||[]);
    for(const v of new Set(g.waitable)){if(wait0.has(v)){skipped++;continue}for(let k=0;k<=g.maxRides;k++){const err=check("wait",v,v,v,k,k,g.start,g.end-1,1,0);if(err)return err}}
    for(const e of g.walks){let spans=depart(g,e),o=w0.get(e.id);if(o&&o.u===e.u&&o.v===e.v&&o.duration===e.duration&&o.distance<=e.distance){spans=subtract(spans,depart(previous,o));if(!spans.length){skipped++;continue}}for(let k=0;k<=g.maxRides;k++)for(const [a,b] of spans){const err=check("walk",e.id,e.u,e.v,k,k,a,b,e.duration,e.distance);if(err)return err}}
    for(const e of g.rides){const o=r0.get(e.id);if(o&&["u","v","depart","arrive"].every(k=>o[k]===e[k])){skipped++;continue}if(e.depart<g.start||e.arrive>g.end)continue;for(let k=0;k<g.maxRides;k++)if(k||e.depart<=g.firstBy){const err=check("ride",e.id,e.u,e.v,k,k+1,e.depart,e.depart,e.arrive-e.depart,0);if(err)return err}}
    return {ok:true,comparisons,intervals,skipped}
  }
  validate(old);
  if(!Array.isArray(P)||P.length!==old.nodes.length)throw Error("certificate shape");
  for(let v=0;v<P.length;v++){if(!Array.isArray(P[v])||P[v].length!==old.maxRides+1)throw Error("certificate shape");for(const p of P[v]){if(!Array.isArray(p)||!p.length)throw Error("certificate shape");let t=old.start;for(const s of p){if(!Array.isArray(s)||s.length!==3||s[0]!==t||!nat(s[1])||s[1]<t||s[1]>old.end||!nat(s[2])||s[2]>cap||(old.nodes[v]===old.target&&s[2]!==0))throw Error("certificate partition");t=s[1]+1}if(t!==old.end+1)throw Error("certificate coverage")}}
  const initial=scan(old,null);if(!initial.ok)throw Error("base certificate invalid");
  function audit(next){const g=clone(next);validate(g);if(!compatible(g))throw Error("envelope changed");return scan(g,old)}
  function full(next){const g=clone(next);validate(g);if(!compatible(g))throw Error("envelope changed");return scan(g,null)}
  function reuse(next,v,t,k,answer){const g=clone(next),check=audit(g);if(!check.ok)return {status:"certificate_invalid",...check};if(!ix.has(v)||!nat(t)||t<g.start||t>g.end||!nat(k)||k>g.maxRides)throw Error("query");const p=P[ix.get(v)][k],bound=p[index(p,t)][2];if(bound===cap)return {status:"infeasible",bound};if(!answer||!Array.isArray(answer.actions)||answer.distance!==bound)return {status:"unknown",bound};let d=0,at=t,node=v,used=k;const w=new Map(g.walks.map(e=>[e.id,e])),r=new Map(g.rides.map(e=>[e.id,e])),wait=new Set(g.waitable);for(const act of answer.actions){if(!Array.isArray(act)||act.length!==4)return {status:"unknown",bound};const [kind,id,a,b]=act;if(node===g.target||a!==at||!nat(b)||b<a||b>g.end)return {status:"unknown",bound};if(kind==="wait"){if(id!==node||!wait.has(node)||b===a)return {status:"unknown",bound}}else if(kind==="walk"){const e=w.get(id);if(!e||e.u!==node||b-a!==e.duration||!e.windows.some(([l,h])=>l<=a&&a<h&&b<=h)||e.distance>g.budget-d)return {status:"unknown",bound};d+=e.distance;node=e.v}else if(kind==="ride"){const e=r.get(id);if(!e||e.u!==node||e.depart!==a||e.arrive!==b||used>=g.maxRides||(!used&&a>g.firstBy))return {status:"unknown",bound};used++;node=e.v}else return {status:"unknown",bound};at=b}return node===g.target&&d===bound&&at===answer.arrival?{status:"optimal",bound}:{status:"unknown",bound}}
  return {initial,audit,full,reuse}
}
module.exports={deltaVerifier};
