'use strict';
const {create}=require('./incremental_interval_repair.cjs');
const {solve,verifyAnswer}=require('./proof_routing.cjs');
function ms(){return Number(process.hrtime.bigint())/1e6}
function same(a,b){return JSON.stringify(a)===JSON.stringify(b)}
const rows=[];
for(const n of [1000,10000]){
  const end=1000000,budget=n+2,cap=budget+1,nodes=Array.from({length:n},(_,i)=>'c'+i),target=nodes[n-1];
  const graph={nodes,target,start:0,end,budget,maxRides:0,firstBy:0,waitable:[],walks:nodes.slice(0,-1).map((u,i)=>({id:'chain-'+i,u,v:nodes[i+1],duration:1,distance:1,windows:[[0,end+1]]})),rides:[]};
  const profiles=nodes.map((v,i)=>{const steps=n-1-i;if(!steps)return [[ [0,end,0] ]];const last=end-steps;return [[ [0,last,steps],[last+1,end,cap] ]]});
  let t=ms();const dynamic=create(graph,profiles);const initMs=ms()-t;
  const edge={id:'shortcut',u:nodes[n-2],v:target,duration:1,distance:0,windows:[[0,end+1]]};
  t=ms();const update=dynamic.apply({edgePatch:[{id:edge.id,next:edge}],waitableAdd:[]});const incrementalMs=ms()-t;
  if(!update.ok)throw Error('chain incremental update failed: '+update.reason);
  const updated={...graph,walks:[edge,...graph.walks]};
  t=ms();const full=solve(updated);const fullSolveMs=ms()-t;
  const snap=dynamic.snapshot();if(!same(snap.profiles,full.profiles))throw Error('chain profile mismatch n='+n);
  t=ms();const fw=full.query(nodes[0],0,0),fp=verifyAnswer(updated,full.profiles,nodes[0],0,0,fw);const fullProofMs=ms()-t;
  if(!fp.ok)throw Error('chain full proof failed: '+fp.reason);
  t=ms();const iw=dynamic.witness(nodes[0],0,0);const incQueryMs=ms()-t;
  if(!iw||iw.distance!==n-2||iw.distance!==fw.distance)throw Error('chain witness mismatch');
  rows.push({topology:'directed_chain_cascade',nodes:n,base_edges:n-1,update_edges:1,horizon:end,init_ms:+initMs.toFixed(3),incremental_update_ms:+incrementalMs.toFixed(3),incremental_query_ms:+incQueryMs.toFixed(3),incremental_update_plus_query_ms:+(incrementalMs+incQueryMs).toFixed(3),full_interval_resolve_ms:+fullSolveMs.toFixed(3),full_resolve_plus_proof_ms:+(fullSolveMs+fullProofMs).toFixed(3),incremental_relaxed_intervals:update.stats.relaxedIntervals,incremental_queue_pops:update.stats.queuePops,incremental_profile_patches:update.stats.profilePatchIntervals,mode:update.mode,local_certificate_comparisons:update.certificate?.comparisons??null,full_resolve_popped:full.popped,full_resolve_settled:full.settled,profiles_equal:true,witness_distance:iw.distance});
}
console.log(JSON.stringify(rows,null,2));
