'use strict';
const {exactCluster}=require('./exact-cluster-bootstrap.cjs');
const {solveBudget}=require('./budget-cluster.cjs');
function cmp(x,y){const [a,b]=x.split("/").map(BigInt),[c,d]=y.split("/").map(BigInt);return a*d-c*b;}

function profileSolve(groups,target,{mode="pooled",maxNodes=100000}={}){
 if(!Array.isArray(groups)||!groups.length||!Number.isSafeInteger(target)||!Number.isSafeInteger(maxNodes)||maxNodes<1)throw Error("invalid input");
 const sum=a=>a.reduce((s,v)=>s+v,0);for(const g of groups)if(![g.total,g.min,g.max].every(Number.isSafeInteger)||g.total<1||g.min<0||g.max>g.total||g.min>g.max)throw Error("invalid group");
 if(!Number.isSafeInteger(sum(groups.map(g=>g.max)))||target<sum(groups.map(g=>g.min))||target>sum(groups.map(g=>g.max)))throw Error("infeasible");
 const classes=new Map();groups.forEach((g,i)=>{const v=classes.get(g.total)||[];v.push({...g,i});classes.set(g.total,v);});
 const cl=[...classes.values()].sort((a,b)=>a[0].total-b[0].total);
 const suffixMin=Array(cl.length+1).fill(0),suffixMax=suffixMin.slice();for(let k=cl.length-1;k>=0;k--){suffixMin[k]=suffixMin[k+1]+sum(cl[k].map(g=>g.min));suffixMax[k]=suffixMax[k+1]+sum(cl[k].map(g=>g.max));}
 const extrema=[null,null,null,null],witness=[null,null,null,null],assigned=Array(groups.length);let nodes=0,profiles=0;
 function recClass(k,rem){if(rem<suffixMin[k]||rem>suffixMax[k])return;if(k===cl.length){profiles++;const q=exactCluster(groups.map((g,i)=>({total:g.total,correct:assigned[i]})),{mode}).interval;for(let j=0;j<4;j++){const v=q[j>>1];if(extrema[j]===null||(j%2?cmp(v,extrema[j])>0n:cmp(v,extrema[j])<0n)){extrema[j]=v;witness[j]=assigned.slice();}}return;}
 function gen(left,prev,r){
 if(++nodes>maxNodes)throw Error("profile budget exceeded; no exact certificate");
 if(!left.length){recClass(k+1,r);return;}
 const lo=sum(left.map(g=>Math.max(prev,g.min)))+suffixMin[k+1],hi=sum(left.map(g=>g.max))+suffixMax[k+1];
 if(left.some(g=>g.max<prev)||r<lo||r>hi)return;
 const start=Math.max(prev,Math.min(...left.map(g=>g.min)));
 const end=Math.min(...left.map(g=>g.max),Math.floor((r-suffixMin[k+1])/left.length));
 for(let v=start;v<=end;v++){
  const eligible=left.filter(g=>g.min<=v&&v<=g.max).sort((a,b)=>a.max-b.max||a.i-b.i);
  if(!eligible.length)continue;const g=eligible[0];assigned[g.i]=v;gen(left.filter(t=>t.i!==g.i),v,r-v);
 }
 }
 gen(cl[k],0,rem);
 }
 recClass(0,target);
 if(!profiles)throw Error("no feasible profiles");
 return {quantileBands:[[extrema[0],extrema[1]],[extrema[2],extrema[3]]],outerInterval:[extrema[0],extrema[3]],witness,profiles,nodes,dpCalls:profiles};
}

function profileStudy(metrics){
 let x=0xb21416a9;const rand=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0};const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]))};
 let comparisons=0,witnessChecks=0,profileCountChecks=0;
 for(let t=0;t<200;t++){const gs=Array.from({length:2+rand()%5},()=>{let total=1+rand()%5,min=rand()%(total+1),max=min+rand()%(total-min+1);return {total,min,max}});let target=gs.reduce((s,g)=>s+g.min+rand()%(g.max-g.min+1),0);
 const keys=new Set();function all(i,arr,total){if(i===gs.length){if(total===target)keys.add(JSON.stringify(arr.map((correct,j)=>[gs[j].total,correct]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])));return;}for(let v=gs[i].min;v<=gs[i].max;v++)all(i+1,[...arr,v],total+v);}all(0,[],0);
 for(const mode of ["pooled","macro"]){const a=profileSolve(gs,target,{mode}),b=solveBudget(gs,target,{mode,prune:false});eq(a.quantileBands,b.quantileBands);comparisons++;eq(a.profiles,keys.size);profileCountChecks++;for(let j=0;j<4;j++){let w=a.witness[j];eq(w.reduce((s,v)=>s+v,0),target);eq(w.every((v,i)=>v>=gs[i].min&&v<=gs[i].max),true);eq(exactCluster(w.map((correct,i)=>({correct,total:gs[i].total})),{mode}).interval[j>>1],a.quantileBands[j>>1][j%2]);witnessChecks++;}}}
 const gs=Object.values(metrics.subjectAccuracy).map(g=>({total:g.total,min:Math.max(0,g.correct-1),max:Math.min(g.total,g.correct+1)}));const a=profileSolve(gs,metrics.correct),b=solveBudget(gs,metrics.correct,{prune:false});eq(a.quantileBands,b.quantileBands);eq(a.profiles,b.dpCalls);return {comparisons,witnessChecks,profileCountChecks,fixture:a,labelledFeasible:b.leaves,labelledNodes:b.nodes};
}
module.exports={profileSolve};
if(require.main===module){const r=profileStudy(require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference_fixture/metrics.json'));require('node:assert/strict').deepEqual(r,require('./cluster-profile-results.json'));console.log(JSON.stringify(r,null,2));}
