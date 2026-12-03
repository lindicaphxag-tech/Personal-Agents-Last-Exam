'use strict';
const {solve,verify,replay}=require('./proof_routing.cjs');
function oracle(g,v,t,k){
  const q=[[0,v,t,k]], seen=new Map();const ws=new Set(g.waitable);
  while(q.length){
    q.sort((a,b)=>b[0]-a[0]);const [d,u,a,r]=q.pop();
    if(d>g.budget||a>g.end)continue;
    const key=JSON.stringify([u,a,r]);if(seen.has(key))continue;seen.set(key,d);
    if(u===g.target)return d;
    if(ws.has(u)&&a<g.end)q.push([d,u,a+1,r]);
    for(const e of g.walks)if(e.u===u&&e.windows.some(([x,y])=>x<=a&&a<y&&a+e.duration<=y))q.push([d+e.distance,e.v,a+e.duration,r]);
    for(const e of g.rides)if(e.u===u&&e.depart===a&&r<g.maxRides&&(r>0||a<=g.firstBy))q.push([d,e.v,e.arrive,r+1]);
  }
  return null;
}

function runTests(){
  let state=20261203;const rand=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
  let queries=0,feasible=0,comparisons=0,expanded=0;
  for(let i=0;i<600;i++){
    const nodes=["a","b","c","d"],end=3+rand(8),walks=[],rides=[];
    for(let j=0;j<8;j++){
      const u=nodes[rand(4)],v=nodes[rand(4)],a=rand(end+1),b=a+1+rand(end+2-a);
      const windows=[[a,b]];if(rand(3)===0){const c=rand(end+1);windows.push([c,c+1+rand(end+2-c)]);}
      walks.push({id:"w"+j,u,v,duration:rand(4),distance:rand(5),windows});
    }
    for(let j=0;j<4;j++){const depart=rand(end+1);rides.push({id:"r"+j,u:nodes[rand(4)],v:nodes[rand(4)],depart,arrive:depart+rand(end-depart+1)});}
    const g={nodes,walks,rides,target:"d",start:0,end,budget:rand(10),maxRides:rand(3),firstBy:rand(end+1),waitable:nodes.filter(()=>rand(3)!==0)};
    const s=solve(g), c=verify(g,s.profiles);if(!c.ok)throw Error(JSON.stringify({i,g,c}));comparisons+=c.comparisons;expanded+=s.settled;
    for(const v of nodes)for(let k=0;k<=g.maxRides;k++)for(let t=0;t<=end;t++){
      const w=s.query(v,t,k), expected=oracle(g,v,t,k), value=s.profiles[nodes.indexOf(v)][k].find(p=>p[0]<=t&&t<=p[1])[2];
      if((w?.distance??null)!==expected||value!==(expected??g.budget+1)||(w&&!replay(g,v,t,k,w)))throw Error(JSON.stringify({i,g,v,t,k,w,expected,value}));
      queries++;if(w)feasible++;
    }
  }
  const stress=[];
  for(const end of [100,1000,10000,1000000]){
    const g={nodes:["a","b","c","d"],target:"d",start:0,end,budget:5,maxRides:0,firstBy:end,waitable:["a"],rides:[],walks:[{id:"a",u:"a",v:"b",duration:1,distance:1,windows:[[0,end+1]]},{id:"b",u:"b",v:"c",duration:1,distance:1,windows:[[0,end+1]]},{id:"c",u:"c",v:"d",duration:1,distance:1,windows:[[end-1,end]]}]};
    const s=solve(g),c=verify(g,s.profiles),w=s.query("a",0);
    if(!c.ok||!w||w.distance!==3||!replay(g,"a",0,0,w))throw Error("stress");
    const tampered=JSON.parse(JSON.stringify(s.profiles));tampered[0][0]=[[0,end,6]];
    if(verify(g,tampered).ok)throw Error("tampered lower bound accepted");
    stress.push({horizon:end,time_states:4*(end+1),segments:s.profiles.flat(1).reduce((n,p)=>n+p.length,0),settled:s.settled,comparisons:c.comparisons});
  }
  return {seed:20261203,graphs:600,queries,feasible,unreachable_or_over_budget:queries-feasible,comparisons,settled:expanded,stress,tampered_rejected:4};
}
console.log(JSON.stringify(runTests(),null,2));
