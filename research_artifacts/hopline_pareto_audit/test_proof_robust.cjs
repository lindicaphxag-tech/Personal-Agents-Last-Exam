'use strict';
const {solve,verify,replay,verifyAnswer}=require('./proof_routing.cjs');
function oracle(g,v,t,k){
  const q=[[0,v,t,k]],seen=new Set(),ws=new Set(g.waitable);
  while(q.length){
    q.sort((a,b)=>b[0]-a[0]);const [d,u,a,r]=q.pop();
    if(d>g.budget||a>g.end)continue;
    const key=JSON.stringify([u,a,r]);if(seen.has(key))continue;seen.add(key);
    if(u===g.target)return d;
    if(ws.has(u)&&a<g.end)q.push([d,u,a+1,r]);
    for(const e of g.walks)if(e.u===u&&e.windows.some(([x,y])=>x<=a&&a<y&&a+e.duration<=y))q.push([d+e.distance,e.v,a+e.duration,r]);
    for(const e of g.rides)if(e.u===u&&e.depart===a&&r<g.maxRides&&(r>0||a<=g.firstBy))q.push([d,e.v,e.arrive,r+1]);
  }
  return null;
}

function runRobustTests(){
  let state=20261204;
  const rand=n=>{
    state=(state+0x6D2B79F5)|0;
    let t=state;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);
    return Math.floor(((t^(t>>>14))>>>0)/4294967296*n);
  };
  const stats={seed:20261204,graphs:1200,queries:0,feasible:0,unreachable_or_over_budget:0,comparisons:0,settled:0,answer_checks:0,regimes:{all:0,none:0,mixed:0},zero_walks:0,zero_rides:0,goal_outgoing:0,tampered_rejected:0};
  const require=(b,info)=>{if(!b)throw Error(JSON.stringify(info));};
  for(let i=0;i<stats.graphs;i++){
    const nodes=Array.from({length:2+rand(5)},(_,i)=>"v"+i),target=nodes.at(-1),start=rand(6),end=start+2+rand(10),walks=[],rides=[];
    const node=()=>nodes[rand(nodes.length)];
    for(let j=0,n=2+rand(15);j<n;j++){
      const u=node(),v=node(),windows=[];
      for(let h=0,m=rand(4);h<m;h++){
        const a=Math.max(0,start-2)+rand(end-Math.max(0,start-2)+2);
        windows.push([a,a+1+rand(5)]);
      }
      const duration=rand(5),distance=rand(6);
      walks.push({id:"w"+j,u,v,duration,distance,windows});
      if(duration===0&&distance===0)stats.zero_walks++;
      if(u===target)stats.goal_outgoing++;
    }
    for(let j=0,n=rand(10);j<n;j++){
      const depart=Math.max(0,start-1)+rand(end-Math.max(0,start-1)+3),arrive=depart+rand(5),u=node(),v=node();
      rides.push({id:"r"+j,u,v,depart,arrive});
      if(arrive===depart)stats.zero_rides++;
      if(u===target)stats.goal_outgoing++;
    }
    let waitable=i%3===0?nodes.slice():i%3===1?[]:nodes.filter(()=>rand(2)===0);
    if(i%3===2&&(waitable.length===0||waitable.length===nodes.length))waitable=nodes.slice(0,1);
    stats.regimes[waitable.length===0?"none":waitable.length===nodes.length?"all":"mixed"]++;
    const g={nodes,walks,rides,target,start,end,budget:rand(12),maxRides:rand(4),firstBy:start+rand(end-start+1),waitable};
    const s=solve(g),c=verify(g,s.profiles);require(c.ok,{i,g,c});stats.comparisons+=c.comparisons;stats.settled+=s.settled;
    for(const v of nodes)for(let k=0;k<=g.maxRides;k++)for(let t=start;t<=end;t++){
      const w=s.query(v,t,k),expected=oracle(g,v,t,k),value=s.profiles[nodes.indexOf(v)][k].find(p=>p[0]<=t&&t<=p[1])[2];
      require((w?.distance??null)===expected&&value===(expected??g.budget+1)&&(!w||replay(g,v,t,k,w)),{i,g,v,t,k,w,expected,value});
      stats.queries++;if(w)stats.feasible++;else stats.unreachable_or_over_budget++;
      if(t===start&&k===0){require(verifyAnswer(g,s.profiles,v,t,k,w).ok,{i,v,t,k,w});stats.answer_checks++;}
    }
  }
  const g={nodes:["a","b"],target:"b",start:0,end:5,budget:3,maxRides:2,firstBy:5,waitable:["a"],rides:[{id:"goal-loop",u:"b",v:"b",depart:0,arrive:0}],walks:[{id:"w",u:"a",v:"b",duration:1,distance:1,windows:[[0,6]]}]};
  const s=solve(g),w=s.query("a",0);
  const zero=s.profiles.map(byK=>byK.map(()=>[[0,5,0]]));
  const high=JSON.parse(JSON.stringify(s.profiles));high[0][0]=[[0,5,4]];
  const badPartition=JSON.parse(JSON.stringify(s.profiles));badPartition[0][0]=[[1,5,1]];
  const tests=[
    ["fractional time",{distance:1,arrival:2,actions:[["wait","a",0,.5],["walk","w",.5,1.5]]},s.profiles],
    ["false infeasibility",null,s.profiles],
    ["distance mismatch",{...w,distance:0},s.profiles],
    ["lower bound not attained",w,zero],
    ["inflated bound",w,high],
    ["missing partition start",w,badPartition],
    ["unknown edge",{...w,actions:[["walk","missing",0,1]]},s.profiles],
    ["fractional wait with integer final arrival",{distance:1,arrival:2,actions:[["wait","a",0,.5],["wait","a",.5,1],["walk","w",1,2]]},s.profiles],
  ];
  for(const [name,answer,p] of tests){require(!verifyAnswer(g,p,"a",0,0,answer).ok,{name});stats.tampered_rejected++;}
  require(verifyAnswer(g,s.profiles,"a",0,0,w).ok,"valid positive control");
  // Goal self-loops and outgoing edges must not interfere with terminal states.
  for(let k=0;k<=2;k++)for(let t=0;t<=5;t++)require(verifyAnswer(g,s.profiles,"b",t,k,s.query("b",t,k)).ok,"terminal state");
  stats.terminal_controls=18;
  return stats;
}
console.log(JSON.stringify(runRobustTests(),null,2));
