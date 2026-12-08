'use strict';
const {exactCluster,exhaustive}=require('./exact-cluster-bootstrap.cjs');
function cmp(x,y){const [a,b]=x.split("/").map(BigInt),[c,d]=y.split("/").map(BigInt);return a*d-c*b;}

function solveBudget(groups,target,{mode="pooled",maxNodes=100000,prune=true}={}){
 if(!groups.length||!Number.isSafeInteger(target)||!Number.isSafeInteger(maxNodes)||maxNodes<1)throw Error("invalid input");
 for(const g of groups)if(![g.total,g.min,g.max].every(Number.isSafeInteger)||g.total<1||g.min<0||g.max>g.total||g.min>g.max)throw Error("invalid group");
 const sum=a=>a.reduce((s,x)=>s+x,0);const low=groups.map(g=>g.min),high=groups.map(g=>g.max);
 if(!Number.isSafeInteger(sum(high))||target<sum(low)||target>sum(high))throw Error("infeasible");
 const cache=new Map();let nodes=0,leaves=0,pruned=0,calls=0;const extrema=[null,null,null,null],witness=[null,null,null,null];
 function evalAt(a){const pairs=groups.map((g,i)=>({total:g.total,correct:a[i]})).sort((x,y)=>x.total-y.total||x.correct-y.correct);const key=JSON.stringify(pairs);if(!cache.has(key)){cache.set(key,exactCluster(pairs,{mode}).interval);calls++;}return cache.get(key);}
 function record(a){const q=evalAt(a);for(let j=0;j<4;j++){const v=q[j>>1];if(extrema[j]===null||(j%2?cmp(v,extrema[j])>0n:cmp(v,extrema[j])<0n)){extrema[j]=v;witness[j]=a.slice();}}}
 function visit(l,h){
  if(++nodes>maxNodes)throw Error("node budget exceeded; no exact certificate");
  let sl=sum(l),sh=sum(h);if(sl>target||sh<target)return;
  const a=l.map((v,i)=>Math.max(v,target-(sh-h[i]))),b=h.map((v,i)=>Math.min(v,target-(sl-l[i])));
  if(a.some((v,i)=>v>b[i]))return;
  if(a.every((v,i)=>v===b[i])){leaves++;record(a);return;}
  if(prune){const ql=evalAt(a),qu=evalAt(b);if(extrema.every((v,j)=>v!==null&&(j%2?cmp(qu[j>>1],v)<=0n:cmp(ql[j>>1],v)>=0n))){pruned++;return;}}
  let i=a.findIndex((v,j)=>v!==b[j]);for(let j=i+1;j<a.length;j++)if(b[j]-a[j]>b[i]-a[i])i=j;
  let mid=Math.floor((a[i]+b[i])/2);const h1=b.slice(),l2=a.slice();h1[i]=mid;l2[i]=mid+1;visit(a,h1);visit(l2,b);
 }
 // Feasible warm starts from both ends, with no claim of optimality.
 for(const order of [groups.map((_,i)=>i),groups.map((_,i)=>i).reverse()]){let a=low.slice(),r=target-sum(a);for(const i of order){const d=Math.min(r,high[i]-a[i]);a[i]+=d;r-=d;}record(a);}
 visit(low,high);return {quantileBands:[[extrema[0],extrema[1]],[extrema[2],extrema[3]]],outerInterval:[extrema[0],extrema[3]],witness,nodes,leaves,pruned,dpCalls:calls};
}

function independentOracle(groups,target,mode){let best=[null,null,null,null],leaves=0;function visit(i,arr,total){if(i===groups.length){if(total!==target)return;leaves++;const g=arr.map((correct,j)=>({correct,total:groups[j].total}));const support=exhaustive(g,mode);let mass=BigInt(g.length)**BigInt(g.length);const q=[1n,39n].map(p=>{let s=0n;for(const [x,w] of support){s+=BigInt(w);if(s*40n>=mass*p)return x;}throw Error("missing");});for(let j=0;j<4;j++)if(best[j]===null||(j%2?cmp(q[j>>1],best[j])>0n:cmp(q[j>>1],best[j])<0n))best[j]=q[j>>1];return;}for(let x=groups[i].min;x<=groups[i].max;x++)visit(i+1,[...arr,x],total+x);}visit(0,[],0);return {bands:[[best[0],best[1]],[best[2],best[3]]],leaves};}

function study(metrics){let x=0x18e7cbad;const rand=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0};let comparisons=0,witnessChecks=0,oracleLeaves=0;const assert=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));};
 for(let t=0;t<80;t++){const gs=Array.from({length:2+rand()%4},()=>{const total=1+rand()%5,min=rand()%(total+1),max=min+rand()%(total-min+1);return {total,min,max}}),target=gs.reduce((s,g)=>s+g.min+rand()%(g.max-g.min+1),0);
 for(const mode of ["pooled","macro"]){const a=solveBudget(gs,target,{mode}),o=independentOracle(gs,target,mode);assert(a.quantileBands,o.bands);comparisons++;oracleLeaves+=o.leaves;for(let j=0;j<4;j++){const w=a.witness[j];assert(w.reduce((s,v)=>s+v,0),target);assert(w.every((v,i)=>v>=gs[i].min&&v<=gs[i].max),true);assert(exactCluster(w.map((correct,i)=>({correct,total:gs[i].total})),{mode}).interval[j>>1],a.quantileBands[j>>1][j%2]);witnessChecks++;}}}
 const gs=Object.values(metrics.subjectAccuracy).map(g=>({total:g.total,min:Math.max(0,g.correct-1),max:Math.min(g.total,g.correct+1)}));const target=metrics.correct;
 const a=solveBudget(gs,target),b=solveBudget(gs,target,{prune:false});assert(a.quantileBands,b.quantileBands);const box=[exactCluster(gs.map(g=>({total:g.total,correct:g.min}))).interval[0],exactCluster(gs.map(g=>({total:g.total,correct:g.max}))).interval[1]];
 const bad=[()=>solveBudget(gs,0),()=>solveBudget(gs,target,{maxNodes:1})];for(const fn of bad){let rejected=false;try{fn()}catch{rejected=true;}assert(rejected,true);}
 return {scope:"fixed aggregate correct count and per-cluster box constraints; exact conditional quantiles, not population coverage",comparisons,witnessChecks,oracleLeaves,fixture:{target,boxOuterInterval:box,branchBound:a,unpruned:b},invalidRejected:bad.length};
}
module.exports={solveBudget};
if(require.main===module){const result=study(require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference_fixture/metrics.json'));require('node:assert/strict').deepEqual(result,require('./budget-cluster-results.json'));console.log(JSON.stringify(result,null,2));}
