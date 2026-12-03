'use strict';
const assert=require('node:assert/strict');
const {create}=require('./incremental_interval_repair.cjs');
const {solve,verifyAnswer}=require('./proof_routing.cjs');
const g={nodes:['s','t','x'],target:'t',start:0,end:5,budget:3,maxRides:0,firstBy:0,waitable:[],walks:[{id:'e',u:'s',v:'t',duration:1,distance:1,windows:[[0,6]]}],rides:[]};
const exact=solve(g),a=create(g,exact.profiles);
assert.equal(a.witness('s',0).distance,1);
assert.equal(a.witness('x',0),null);
for(const q of [['s',0.5,0],['s',-1,0],['s',6,0],['z',0,0],['s',0,-1],['s',0,1]])assert.throws(()=>a.witness(...q),/bad query/);
const before=a.snapshot();const exposed=a.snapshot();exposed.graph.walks[0].distance=0;exposed.graph.walks[0].windows[0][0]=4;exposed.profiles[0][0][0][2]=0;
assert.deepEqual(a.snapshot(),before,'snapshot must not alias solver state');
assert.equal(a.witness('s',0).distance,1);
for(const u of [{end:6},{profilePatch:[]},{waitableRemove:'s'},{edgePatch:0},{edgePatch:[{id:'',next:{id:'',u:'s',v:'t',duration:1,distance:0,windows:[[0,6]]}}]},{edgePatch:[{id:'e',next:null}]}]){
 assert.equal(a.apply(u).ok,false);assert.deepEqual(a.snapshot(),before,'failed update must be atomic');
}
const weak=exact.profiles.map(a=>a.map(p=>p.map(s=>s.slice())));weak[0]=[[[0,5,0]]];const weakSolver=create(g,weak);assert.throws(()=>weakSolver.witness('s',0),/no attaining witness/);
const nodes=Array.from({length:30},(_,i)=>'v'+i),target=nodes.at(-1),chain={nodes,target,start:0,end:100,budget:40,maxRides:0,firstBy:0,waitable:[],walks:nodes.slice(0,-1).map((u,i)=>({id:'e'+i,u,v:nodes[i+1],duration:1,distance:1,windows:[[0,101]]})),rides:[]};
const b=create(chain,solve(chain).profiles);
const shortcut={id:'shortcut',u:nodes.at(-2),v:target,duration:1,distance:0,windows:[[0,101]]};
const first=b.apply({edgePatch:[{id:shortcut.id,next:shortcut}]});assert.equal(first.ok,true);assert.equal(first.mode,'full_rebuild');
let snap=b.snapshot();assert.deepEqual(snap.profiles,solve(snap.graph).profiles);assert.equal(b.witness(nodes[0],0).distance,28);assert.equal(b.witness(nodes[0],100),null);
assert.equal(b.reindex().ok,true);
const next={id:'direct',u:nodes[0],v:target,duration:1,distance:0,windows:[[0,101]]};
const second=b.apply({edgePatch:[{id:next.id,next}]});assert.equal(second.ok,true);assert.equal(second.mode,'incremental');snap=b.snapshot();assert.deepEqual(snap.profiles,solve(snap.graph).profiles);
assert.equal(verifyAnswer(snap.graph,snap.profiles,nodes[0],0,0,b.witness(nodes[0],0)).ok,true);
console.log('Adversarial contract: query bounds, snapshot aliasing, atomic rejection, weak potentials, fallback and reindex passed');
