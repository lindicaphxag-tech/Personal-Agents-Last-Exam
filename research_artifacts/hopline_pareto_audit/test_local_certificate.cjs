'use strict';
const localModule=()=>require('./local_certificate.cjs');
function run(){
  const {auditor}=localModule();let seed=0x8d170f31,assertions=0;const rng=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/4294967296},ri=n=>Math.floor(rng()*n),assert=(x,m)=>{if(!x)throw Error(m);assertions++},clone=x=>JSON.parse(JSON.stringify(x));
  // Independent full Bellman-Ford and explicit goal-rooted tight-edge forest.
  function oracle(g){const d=Array(g.N).fill(g.cap);for(const t of g.goals)d[t]=0;for(let i=0;i<g.N;i++){let ch=false;for(const e of g.edges){const nd=Math.min(g.cap,e.c+d[e.v]);if(nd<d[e.u]){d[e.u]=nd;ch=true}}if(!ch)break}const parent=Array(g.N).fill(null),rank=Array(g.N).fill(-1),q=g.goals.slice();for(const v of q)rank[v]=0;const inc=Array.from({length:g.N},()=>[]);for(const e of g.edges)inc[e.v].push(e);for(let i=0;i<q.length;i++)for(const e of inc[q[i]])if(rank[e.u]<0&&d[e.u]<g.cap&&d[e.u]===e.c+d[e.v]){rank[e.u]=rank[q[i]]+1;parent[e.u]=e.key;q.push(e.u)}return {d,parent,rank}}
  function patchBetween(a,b){const old=new Map(a.edges.map(e=>[e.key,e])),next=new Map(b.edges.map(e=>[e.key,e])),p=[];for(const [key,e] of old){const f=next.get(key);if(!f)p.push({key,next:null});else if(e.u!==f.u||e.v!==f.v||e.c!==f.c)p.push({key,next:f})}for(const [key,e] of next)if(!old.has(key))p.push({key,next:e});return p}
  function candidate(a,b,p,q,patch){const labels=q.d.flatMap((d,u)=>d!==p.d[u]?[{u,d}]:[]),changed=new Set(labels.map(x=>x.u)),old=new Map(a.edges.map(e=>[e.key,e])),next=new Map(b.edges.map(e=>[e.key,e]));for(const u of p.parent.keys())if(p.parent[u]!==null){const e=old.get(p.parent[u]),f=next.get(e.key);if(!f||e.u!==f.u||e.v!==f.v||f.c>e.c)changed.add(u)}
    // Deliberately independent fixed point closure, rather than the verifier's forest BFS.
    for(let i=0;i<a.N;i++){let found=false;for(let u=0;u<a.N;u++)if(p.parent[u]!==null&&!changed.has(u)&&changed.has(old.get(p.parent[u]).v)){changed.add(u);found=true}if(!found)break}
    return {labels,witnesses:[...changed].filter(u=>q.d[u]<a.cap).map(u=>({u,key:q.parent[u],rank:q.rank[u]}))}
  }
  function full(g,q){const o=oracle(g);return o.d.length===q.d.length&&o.d.every((d,i)=>d===q.d[i])}
  const totals={updates:0,states:0,edges:0,local_bellman:0,local_witness:0,local_affected:0,local_incident_visits:0,local_forest_visits:0,local_edge_patch:0,local_label_patch:0,rejected_tamper:0,attempted_tamper:0,zero_cycle_cases:0};
  function check(g,h){const p=oracle(g),q=oracle(h),delta=patchBetween(g,h),c=candidate(g,h,p,q,delta),A=auditor(g,p),z=A.check(delta,c.labels,c.witnesses);assert(z.ok,"valid delta "+z.reason);assert(full(h,q),"full oracle");totals.updates++;totals.states+=h.N;totals.edges+=h.edges.length;for(const [k,v] of Object.entries({local_bellman:z.stats.bellmanChecks,local_witness:z.stats.witnessChecks,local_affected:z.stats.affected,local_incident_visits:z.stats.incidentVisits,local_forest_visits:z.stats.forestVisits,local_edge_patch:z.stats.edgePatch,local_label_patch:z.stats.labelPatch}))totals[k]+=v;
    // A changed candidate with an incorrect explicit label must fail, even if its witness set is adversarial.
    const u=ri(g.N-1),wrong=(q.d[u]+1)%(g.cap+1),labels=c.labels.filter(x=>x.u!==u);if(wrong!==p.d[u])labels.push({u,d:wrong});const tampered=q.d.slice();tampered[u]=wrong;assert(!full(h,{d:tampered}),"tamper differs");totals.attempted_tamper++;assert(!A.check(delta,labels,c.witnesses).ok,"wrong label accepted");totals.rejected_tamper++;
    if(c.witnesses.length){const w=c.witnesses.slice(1);totals.attempted_tamper++;assert(!A.check(delta,c.labels,w).ok,"missing witness accepted");totals.rejected_tamper++}
    return z.stats;
  }
  for(let i=0;i<1200;i++){const N=4+ri(17),cap=1+ri(8),g={N,cap,goals:[N-1],edges:[]};for(let u=0;u<N-1;u++)for(let v=0;v<N;v++)if(rng()<.2)g.edges.push({key:"e"+g.edges.length,u,v,c:ri(cap+1)});const h=clone(g);h.edges=h.edges.filter(()=>rng()>.13);for(const e of h.edges)if(rng()<.18){e.c=ri(cap+1);if(rng()<.2)e.v=ri(N)}for(let j=0;j<3;j++)if(rng()<.5)h.edges.push({key:"new"+j,u:ri(N-1),v:ri(N),c:ri(cap+1)});check(g,h)}
  const g={N:3,cap:5,goals:[2],edges:[{key:"ab",u:0,v:1,c:0},{key:"ba",u:1,v:0,c:0},{key:"exit",u:0,v:2,c:1}]},h={...g,edges:g.edges.slice(0,2)},p=oracle(g),A=auditor(g,p),delta=patchBetween(g,h);
  assert(A.check(delta,[{u:0,d:5},{u:1,d:5}],[]).ok,"cycle deletion");assert(!A.check(delta,[],[{u:0,key:"ab",rank:1},{u:1,key:"ba",rank:2}]).ok,"zero cycle fake");
  totals.zero_cycle_cases=2;
  const stress=[];for(const N of [1000,10000,50000]){const g={N,cap:4,goals:[N-1],edges:Array.from({length:N-1},(_,u)=>({key:"e"+u,u,v:N-1,c:1}))},h=clone(g);h.edges[0].c=2;const p=oracle(g),q=oracle(h),delta=patchBetween(g,h),c=candidate(g,h,p,q,delta),z=auditor(g,p).check(delta,c.labels,c.witnesses);assert(z.ok,"star");stress.push({states:N,full_bellman:h.edges.length,local_bellman:z.stats.bellmanChecks,local_witness:z.stats.witnessChecks,affected:z.stats.affected,patch:z.stats.edgePatch,incident_visits:z.stats.incidentVisits,forest_visits:z.stats.forestVisits})}
  return {assertions,...totals,stress}
}
console.log(JSON.stringify(run(),null,2));
