'use strict';
const {create}=require('./incremental_interval_repair.cjs');
const {solve,verifyAnswer}=require('./proof_routing.cjs');
function ms(){return Number(process.hrtime.bigint())/1e6}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
const rows=[];
for(const n of [1000,10000,50000]){
  const end=1000000,cap=4,nodes=Array.from({length:n},(_,i)=>'s'+i),target=nodes[n-1];
  const base={nodes,target,start:0,end,budget:3,maxRides:0,firstBy:0,waitable:[],walks:nodes.slice(0,-1).map((u,i)=>({id:'e'+i,u,v:target,duration:1,distance:1,windows:[[0,end+1]]})),rides:[]};
  const initialProfiles=nodes.map(v=>[v===target?[[0,end,0]]:[[0,end-1,1],[end,end,cap]]]);
  for(const batch of [1,Math.max(1,Math.floor(n/100))]){
    const dynamicGraph={...base,walks:base.walks.slice()},edges=Array.from({length:batch},(_,i)=>({id:'new-'+batch+'-'+i,u:nodes[i],v:target,duration:1,distance:0,windows:[[0,end+1]]}));
    let t=ms();const dynamic=create(dynamicGraph,initialProfiles);const initMs=ms()-t;
    t=ms();const update=dynamic.apply({edgePatch:edges.map(e=>({id:e.id,next:e})),waitableAdd:[]});const incrementalMs=ms()-t;
    if(!update.ok)throw Error('incremental update failed: '+update.reason);
    const updated={...base,walks:[...edges,...base.walks]};
    t=ms();const full=solve(updated);const fullSolveMs=ms()-t;
    const snap=dynamic.snapshot();if(!same(snap.profiles,full.profiles))throw Error('profile mismatch n='+n+' batch='+batch);
    t=ms();const fullWitness=full.query(nodes[0],0,0),fullProof=verifyAnswer(updated,full.profiles,nodes[0],0,0,fullWitness);const fullProofMs=ms()-t;
    if(!fullProof.ok)throw Error('full proof failed: '+fullProof.reason);
    t=ms();const incWitness=dynamic.witness(nodes[0],0,0);const incrementalQueryMs=ms()-t;
    if(!incWitness||incWitness.distance!==fullWitness.distance)throw Error('incremental query mismatch');
    const fullTotal=fullSolveMs+fullProofMs,incrementalTotal=incrementalMs+incrementalQueryMs;
    rows.push({nodes:n,base_edges:base.walks.length,update_edges:batch,update_density_pct:+(100*batch/n).toFixed(3),horizon:end,init_ms:+initMs.toFixed(3),incremental_update_ms:+incrementalMs.toFixed(3),incremental_query_ms:+incrementalQueryMs.toFixed(3),incremental_update_plus_query_ms:+incrementalTotal.toFixed(3),full_interval_resolve_ms:+fullSolveMs.toFixed(3),full_resolve_plus_proof_ms:+fullTotal.toFixed(3),amortized_break_even_updates:fullTotal>incrementalTotal?Math.ceil(initMs/(fullTotal-incrementalTotal)):null,full_resolve_popped:full.popped,full_resolve_settled:full.settled,incremental_relaxed_intervals:update.stats.relaxedIntervals,incremental_queue_pops:update.stats.queuePops,incremental_profile_patches:update.stats.profilePatchIntervals,local_certificate_comparisons:update.certificate.comparisons,profiles_equal:true,witness_distance:incWitness.distance});
  }
}
console.log(JSON.stringify(rows,null,2));
