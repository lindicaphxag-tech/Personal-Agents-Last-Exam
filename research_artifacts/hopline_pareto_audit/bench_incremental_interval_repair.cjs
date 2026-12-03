'use strict';
const {create}=require('./incremental_interval_repair.cjs');
const {solve,verify}=require('./proof_routing.cjs');
function ms(){return Number(process.hrtime.bigint())/1e6}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
const rows=[];
for(const n of [1000,10000,50000]){
  const end=1000000,cap=4,nodes=Array.from({length:n},(_,i)=>'s'+i),target=nodes[n-1];
  const graph={nodes,target,start:0,end,budget:3,maxRides:0,firstBy:0,waitable:[],walks:nodes.slice(0,-1).map((u,i)=>({id:'e'+i,u,v:target,duration:1,distance:1,windows:[[0,end+1]]})),rides:[]};
  const profiles=nodes.map(v=>[v===target?[[0,end,0]]:[[0,end-1,1],[end,end,cap]]]);
  const initial=verify(graph,profiles);if(!initial.ok)throw Error('bad initial profile: '+initial.reason);
  let t=ms();const dynamic=create(graph,profiles);const initMs=ms()-t;
  const edge={id:'new-direct',u:nodes[0],v:target,duration:1,distance:0,windows:[[0,end+1]]};
  t=ms();const update=dynamic.apply({edgePatch:[{id:edge.id,next:edge}],waitableAdd:[]});const incrementalMs=ms()-t;
  if(!update.ok)throw Error('incremental update failed: '+update.reason);
  const updated={...graph,walks:[edge,...graph.walks]};
  t=ms();const full=solve(updated);const fullMs=ms()-t;
  const snap=dynamic.snapshot();
  if(!same(snap.profiles,full.profiles))throw Error('profile mismatch at n='+n);
  const checked=verify(updated,full.profiles);if(!checked.ok)throw Error('full solve certificate failed: '+checked.reason);
  const witness=dynamic.witness(nodes[0],0,0);if(!witness||witness.distance!==0)throw Error('query witness failed');
  rows.push({nodes:n,edges:graph.walks.length,horizon:end,init_ms:+initMs.toFixed(3),incremental_update_ms:+incrementalMs.toFixed(3),full_interval_resolve_ms:+fullMs.toFixed(3),full_resolve_popped:full.popped,full_resolve_settled:full.settled,incremental_relaxed_intervals:update.stats.relaxedIntervals,incremental_queue_pops:update.stats.queuePops,incremental_profile_patches:update.stats.profilePatchIntervals,local_certificate_comparisons:update.certificate.comparisons,profiles_equal:true,witness_distance:witness.distance});
}
console.log(JSON.stringify(rows,null,2));
