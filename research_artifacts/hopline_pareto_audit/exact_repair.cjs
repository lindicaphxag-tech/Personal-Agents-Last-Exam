'use strict';
function repairModule(){
  function compile(g){
    const nat=x=>Number.isSafeInteger(x)&&x>=0;if(!g||![g.start,g.end,g.budget,g.maxRides,g.firstBy].every(nat)||g.end<g.start||g.end===Number.MAX_SAFE_INTEGER||g.budget===Number.MAX_SAFE_INTEGER||!Array.isArray(g.nodes)||!Array.isArray(g.waitable)||!Array.isArray(g.walks)||!Array.isArray(g.rides))throw Error("graph");
    const ix=new Map(g.nodes.map((v,i)=>[v,i])),T=g.end-g.start+1,K=g.maxRides+1,N=g.nodes.length*T*K,cap=g.budget+1;
    if(!ix.has(g.target)||ix.size!==g.nodes.length||g.nodes.some(v=>typeof v!=="string")||g.waitable.some(v=>!ix.has(v))||!Number.isSafeInteger(N)||N>2000000)throw Error("state envelope");
    const id=(v,t,k)=>(ix.get(v)*K+k)*T+t-g.start,goals=[],edges=[],incoming=Array.from({length:N},()=>[]),outgoing=Array.from({length:N},()=>[]),byKey=new Map(),seen=new Set();
    function add(key,u,v,c){if(byKey.has(key))throw Error("duplicate transition");const e={key,u,v,c};edges.push(e);byKey.set(key,e);outgoing[u].push(e);incoming[v].push(e)}
    for(const e of [...g.walks,...g.rides]){if(typeof e.id!=="string"||seen.has(e.id)||!ix.has(e.u)||!ix.has(e.v))throw Error("edge identity");seen.add(e.id)}
    for(const e of g.walks){if(!nat(e.duration)||!nat(e.distance)||!Array.isArray(e.windows)||e.windows.some(w=>!Array.isArray(w)||w.length!==2||!w.every(nat)||w[0]>=w[1]))throw Error("walk");if(e.u===g.target||e.duration>g.end-g.start)continue;for(let t=g.start;t<=g.end-e.duration;t++)if(e.windows.some(([a,b])=>a<=t&&t<b&&t+e.duration<=b))for(let k=0;k<K;k++)add(JSON.stringify(["w",e.id,t,k]),id(e.u,t,k),id(e.v,t+e.duration,k),Math.min(cap,e.distance))}
    for(const e of g.rides){if(!nat(e.depart)||!nat(e.arrive)||e.depart>e.arrive)throw Error("ride");if(e.u===g.target||e.depart<g.start||e.arrive>g.end)continue;for(let k=0;k<K-1;k++)if(k||e.depart<=g.firstBy)add(JSON.stringify(["r",e.id,k]),id(e.u,e.depart,k),id(e.v,e.arrive,k+1),0)}
    for(const v of new Set(g.waitable))if(v!==g.target)for(let k=0;k<K;k++)for(let t=g.start;t<g.end;t++)add(JSON.stringify(["z",v,t,k]),id(v,t,k),id(v,t+1,k),0);
    for(let t=g.start;t<=g.end;t++)for(let k=0;k<K;k++)goals.push(id(g.target,t,k));
    return {N,cap,goals,edges,incoming,outgoing,byKey,signature:JSON.stringify([g.nodes,g.target,g.start,g.end,g.budget,g.maxRides,g.firstBy]),id};
  }
  function plus(cap,a,b){return a>=cap-b?cap:a+b}
  function heap(){const a=[];return {push(x){let i=a.length;a.push(x);while(i){const p=(i-1)>>1;if(a[p][0]<=x[0])break;a[i]=a[p];i=p}a[i]=x},pop(){const x=a[0],last=a.pop();if(a.length){let i=0;while(2*i+1<a.length){let j=2*i+1;if(j+1<a.length&&a[j+1][0]<a[j][0])j++;if(a[j][0]>=last[0])break;a[i]=a[j];i=j}a[i]=last}return x},get length(){return a.length}}}
  function certificate(C,d){const parent=Array(C.N).fill(null),rank=Array(C.N).fill(-1),q=[...C.goals];for(const v of q)rank[v]=0;let scans=0;for(let i=0;i<q.length;i++){const v=q[i];for(const e of C.incoming[v]){scans++;if(rank[e.u]<0&&d[e.u]<C.cap&&d[e.u]===plus(C.cap,e.c,d[v])){rank[e.u]=rank[v]+1;parent[e.u]=e.key;q.push(e.u)}}}return {d:Array.from(d),parent,rank,scans}}
  function verify(C,p){if(!p||![p.d,p.parent,p.rank].every(a=>Array.isArray(a)&&a.length===C.N))return false;const goals=new Set(C.goals);for(let u=0;u<C.N;u++){const d=p.d[u],r=p.rank[u];if(!Number.isSafeInteger(d)||d<0||d>C.cap||!Number.isSafeInteger(r)||r< -1||r>=C.N)return false;if(goals.has(u)){if(d!==0||r!==0||p.parent[u]!==null)return false}else if(d===C.cap){if(r!==-1||p.parent[u]!==null)return false}else{const e=C.byKey.get(p.parent[u]);if(!e||e.u!==u||r<1||p.rank[e.v]<0||p.rank[e.v]>=r||p.d[e.v]>=C.cap||d!==plus(C.cap,e.c,p.d[e.v]))return false}}for(const e of C.edges)if(p.d[e.u]>plus(C.cap,e.c,p.d[e.v]))return false;return true}
  function run(C,d,queue,stats){while(queue.length){const [v,u]=queue.pop();stats.heapPops++;if(d[u]!==v)continue;for(const e of C.incoming[u]){stats.relaxScans++;const nd=plus(C.cap,e.c,v);if(nd<d[e.u]){d[e.u]=nd;queue.push([nd,e.u]);stats.decreases++}}}}
  function solve(C){const d=Array(C.N).fill(C.cap),q=heap(),stats={heapPops:0,relaxScans:0,decreases:0};for(const v of C.goals){d[v]=0;q.push([0,v])}run(C,d,q,stats);const p=certificate(C,d);if(!verify(C,p))throw Error("solver certificate");return {p,stats}}
  function repair(old,next,p){if(old.signature!==next.signature||!verify(old,p))throw Error("untrusted old certificate or changed envelope");const C=next,d=p.d.slice(),children=Array.from({length:C.N},()=>[]),invalid=new Uint8Array(C.N),roots=[],q=heap(),stats={heapPops:0,relaxScans:0,decreases:0,invalidated:0,parentChecks:0,diffScans:0,boundaryScans:0,changed:0};
    for(let u=0;u<C.N;u++)if(p.parent[u]!==null){const e=old.byKey.get(p.parent[u]),n=C.byKey.get(e.key);children[e.v].push(u);stats.parentChecks++;if(!n||n.u!==u||n.v!==e.v||n.c>e.c){invalid[u]=1;roots.push(u)}}
    for(let i=0;i<roots.length;i++){const u=roots[i];d[u]=C.cap;stats.invalidated++;for(const v of children[u])if(!invalid[v]){invalid[v]=1;roots.push(v)}}
    const relax=e=>{const nd=plus(C.cap,e.c,d[e.v]);if(nd<d[e.u]){d[e.u]=nd;q.push([nd,e.u]);stats.decreases++}};
    for(const u of roots)for(const e of C.outgoing[u]){stats.boundaryScans++;relax(e)}
    for(const e of C.edges){stats.diffScans++;const o=old.byKey.get(e.key);if(!o||o.u!==e.u||o.v!==e.v||o.c>e.c){stats.changed++;if(!invalid[e.u])relax(e)}}
    run(C,d,q,stats);const result=certificate(C,d);if(!verify(C,result))throw Error("repair certificate");return {p:result,stats}
  }
  return {compile,solve,repair,verify};
}
module.exports=repairModule();
