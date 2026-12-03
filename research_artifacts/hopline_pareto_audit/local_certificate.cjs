'use strict';
function localModule(){
  const nat=x=>Number.isSafeInteger(x)&&x>=0;
  function auditor(graph,certificate){
    // A one-time trusted, exact snapshot. Do not accept raw graph/label substitutions later.
    const N=graph.N,cap=graph.cap;
    if(!nat(N)||N<1||!nat(cap)||cap<1||!Array.isArray(graph.goals)||!Array.isArray(graph.edges))throw Error("shape");
    const goals=new Set(graph.goals),edges=new Map(),inc=Array.from({length:N},()=>[]),out=Array.from({length:N},()=>[]),child=Array.from({length:N},()=>[]);
    if(goals.size===0||goals.size!==graph.goals.length||[...goals].some(v=>!nat(v)||v>=N))throw Error("goals");
    const valid=e=>e&&typeof e.key==="string"&&e.key.length>0&&nat(e.u)&&e.u<N&&nat(e.v)&&e.v<N&&nat(e.c)&&e.c<=cap&&!goals.has(e.u);
    const add=(e)=>{if(!valid(e)||edges.has(e.key))throw Error("edge");const c={key:e.key,u:e.u,v:e.v,c:e.c};edges.set(c.key,c);inc[c.v].push(c.key);out[c.u].push(c.key)};
    graph.edges.forEach(add);
    const d=certificate.d?.slice(),parent=certificate.parent?.slice(),rank=certificate.rank?.slice(),sum=(a,b)=>a>=cap-b?cap:a+b;
    if(![d,parent,rank].every(a=>Array.isArray(a)&&a.length===N))throw Error("base certificate");
    for(let u=0;u<N;u++){
      if(!nat(d[u])||d[u]>cap||!Number.isSafeInteger(rank[u])||rank[u]<-1||rank[u]>=N)throw Error("base labels");
      if(goals.has(u)){if(d[u]!==0||parent[u]!==null||rank[u]!==0)throw Error("base goal")}
      else if(d[u]===cap){if(parent[u]!==null||rank[u]!==-1)throw Error("base saturated")}
      else{const e=edges.get(parent[u]);if(!e||e.u!==u||rank[e.v]<0||rank[u]!==rank[e.v]+1||d[e.v]>=cap||d[u]!==sum(e.c,d[e.v]))throw Error("base witness");child[e.v].push(u)}
    }
    for(const e of edges.values())if(d[e.u]>sum(e.c,d[e.v]))throw Error("base inequality");
    function check(patch,labelPatch,witnessPatch){
      const stats={edgePatch:0,labelPatch:0,affected:0,bellmanChecks:0,witnessChecks:0,incidentVisits:0,forestVisits:0};
      const bad=reason=>({ok:false,reason,stats});
      if(!Array.isArray(patch)||!Array.isArray(labelPatch)||!Array.isArray(witnessPatch))return bad("patch shape");
      const ep=new Map(),lp=new Map(),wp=new Map(),A=new Set(),todo=[],touch=new Set();
      function mark(u){if(!A.has(u)){A.add(u);todo.push(u)}}
      function edge(key){return ep.has(key)?ep.get(key):edges.get(key)}
      for(const p of patch){if(!p||typeof p.key!=="string"||!p.key||ep.has(p.key)||p.next===undefined)return bad("edge patch");const old=edges.get(p.key);if(p.next===null){if(!old)return bad("delete unknown");ep.set(p.key,null)}else{const e=p.next;if(e.key!==p.key||!valid(e))return bad("edge value");ep.set(p.key,{key:e.key,u:e.u,v:e.v,c:e.c})}
        stats.edgePatch++;
        const next=edge(p.key);
        if(old&&parent[old.u]===old.key&&(!next||next.u!==old.u||next.v!==old.v||next.c>old.c))mark(old.u);
        if(next)touch.add(p.key);
      }
      for(const p of labelPatch){if(!p||!nat(p.u)||p.u>=N||lp.has(p.u)||!nat(p.d)||p.d>cap||p.d===d[p.u]||goals.has(p.u))return bad("label patch");lp.set(p.u,p.d);mark(p.u);stats.labelPatch++;
        for(const key of inc[p.u]){touch.add(key);stats.incidentVisits++}
        for(const key of out[p.u]){touch.add(key);stats.incidentVisits++}
      }
      const value=u=>lp.has(u)?lp.get(u):d[u];
      // Closure under old parent descendants. Outside A, old witness chains stay outside A.
      for(let i=0;i<todo.length;i++)for(const v of child[todo[i]]){stats.forestVisits++;mark(v)}
      stats.affected=A.size;
      for(const key of touch){const e=edge(key);if(!e)continue;stats.bellmanChecks++;if(value(e.u)>sum(e.c,value(e.v)))return bad("Bellman violation: "+key)}
      for(const p of witnessPatch){if(!p||!nat(p.u)||!A.has(p.u)||wp.has(p.u)||typeof p.key!=="string"||!nat(p.rank)||p.rank<1||p.rank>=N||value(p.u)===cap)return bad("witness patch");wp.set(p.u,p)}
      for(const u of A){if(value(u)===cap){if(wp.has(u))return bad("saturated witness");continue}const w=wp.get(u);if(!w)return bad("missing witness");const e=edge(w.key);stats.witnessChecks++;
        if(!e||e.u!==u||value(e.v)>=cap||value(u)!==sum(e.c,value(e.v)))return bad("witness edge");
        if(A.has(e.v)){const next=wp.get(e.v);if(!next||next.rank>=w.rank)return bad("witness cycle or rank");}
      }
      return {ok:true,stats,affected:[...A].sort((a,b)=>a-b)}
    }
    return {check};
  }
  return {auditor}
}
module.exports=localModule();
