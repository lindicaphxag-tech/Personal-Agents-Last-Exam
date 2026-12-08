'use strict';
const {exactCluster}=require('./exact-cluster-bootstrap.cjs');
const {profileSolve}=require('./cluster-profile.cjs');
function compare(x,y){const [a,b]=x.split("/").map(BigInt),[c,d]=y.split("/").map(BigInt);return a*d-c*b;}

function certify(groups,target,{mode="pooled",budget=100,maxStates=200000}={}){
 const sum=a=>a.reduce((s,x)=>s+x,0),min=(a,b)=>compare(a,b)<0n?a:b,max=(a,b)=>compare(a,b)>0n?a:b;
 if(!Array.isArray(groups)||!groups.length||!Number.isSafeInteger(target)||!Number.isSafeInteger(budget)||budget<0||!Number.isSafeInteger(maxStates)||maxStates<1||!["pooled","macro"].includes(mode))throw Error("invalid input");
 for(const g of groups)if(![g.total,g.min,g.max].every(Number.isSafeInteger)||g.total<1||g.min<0||g.max>g.total||g.min>g.max)throw Error("invalid group");
 const l=groups.map(g=>g.min),h=groups.map(g=>g.max);if(!Number.isSafeInteger(sum(h))||target<sum(l)||target>sum(h))throw Error("infeasible");
 let work=0,dpCalls=0,failedDP=0,states=0,pruned=0;const cache=new Map();
 const value=a=>{const g=groups.map((z,i)=>({correct:a[i],total:z.total})).sort((x,y)=>x.total-y.total||x.correct-y.correct),key=JSON.stringify(g);if(!cache.has(key)){dpCalls++;try{const r=exactCluster(g,{mode,maxStates});states+=r.transitions;cache.set(key,r.interval);}catch(e){if(!String(e.message).includes("state budget exceeded"))throw e;failedDP++;cache.set(key,null);}}return cache.get(key);};
 const best=[null,null,null,null],witness=[null,null,null,null];
 function update(a){const q=value(a);if(!q)return;for(let i=0;i<4;i++){const v=q[i>>1];if(best[i]===null||(i%2?compare(v,best[i])>0n:compare(v,best[i])<0n)){best[i]=v;witness[i]=a.slice();}}}
 function feasible(a,b,reverse=false){let x=a.slice(),rem=target-sum(a);for(let k=0;k<x.length;k++){const i=reverse?x.length-1-k:k,d=Math.min(rem,b[i]-x[i]);x[i]+=d;rem-=d;}if(rem!==0)throw Error("witness invariant");return x;}
 function make(a,b,parent){const sl=sum(a),sh=sum(b);if(sl>target||sh<target)return null;
 const lo=a.map((v,i)=>Math.max(v,target-(sh-b[i]))),hi=b.map((v,i)=>Math.min(v,target-(sl-a[i])));if(lo.some((v,i)=>v>hi[i]))return null;
 const low=value(lo),high=value(hi);const ql=low?low.map((x,i)=>max(x,parent.loQ[i])):parent.loQ.slice(),qh=high?high.map((x,i)=>min(x,parent.hiQ[i])):parent.hiQ.slice();
 return {lo,hi,loQ:ql,hiQ:qh};}
 const root=make(l,h,{loQ:["0/1","0/1"],hiQ:["1/1","1/1"]});if(!root)throw Error("infeasible root");update(feasible(root.lo,root.hi));update(feasible(root.lo,root.hi,true));
 let queue=[root],blocked=[];
 const useful=b=>best.some((v,i)=>v===null||(i%2?compare(b.hiQ[i>>1],v)>0n:compare(b.loQ[i>>1],v)<0n));
 function priority(b){let z=0;const num=x=>{const [a,b]=x.split("/").map(Number);return a/b;};for(let i=0;i<4;i++){if(best[i]===null)return 2;z=Math.max(z,i%2?num(b.hiQ[i>>1])-num(best[i]):num(best[i])-num(b.loQ[i>>1]));}return z;}
 while(queue.length&&work<budget){queue=queue.filter(b=>{if(useful(b))return true;pruned++;return false;});if(!queue.length)break;
 let k=0;for(let i=1;i<queue.length;i++)if(priority(queue[i])>priority(queue[k]))k=i;
 const b=queue.splice(k,1)[0];work++;update(feasible(b.lo,b.hi));update(feasible(b.lo,b.hi,true));if(!useful(b)){pruned++;continue;}
 let j=b.lo.findIndex((v,i)=>v!==b.hi[i]);if(j<0){blocked.push(b);continue;}for(let i=j+1;i<b.lo.length;i++)if(b.hi[i]-b.lo[i]>b.hi[j]-b.lo[j])j=i;
 const mid=b.lo[j]+Math.floor((b.hi[j]-b.lo[j])/2),h1=b.hi.slice(),l2=b.lo.slice();h1[j]=mid;l2[j]=mid+1;
 for(const child of [make(b.lo,h1,b),make(l2,b.hi,b)])if(child){if(useful(child))queue.push(child);else pruned++;}
 }
 const frontier=[...queue,...blocked].filter(useful);
 const certificates=best.map((v,i)=>{let a=v===null?"0/1":v,b=v===null?"1/1":v;
 for(const f of frontier){if(i%2)b=max(b,f.hiQ[i>>1]);else a=min(a,f.loQ[i>>1]);}
 return {lower:a,upper:b,witness:witness[i],incumbent:v};});
 const exact=certificates.every(c=>c.incumbent!==null&&compare(c.lower,c.upper)===0n);
 return {certificates,exact,work,dpCalls,failedDP,transitions:states,pruned,frontier:frontier.length,outerInterval:[certificates[0].lower,certificates[3].upper]};
}

function study(metrics){
 const eq=(a,b)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error("mismatch "+JSON.stringify([a,b]));},ok=(v,m)=>{if(!v)throw Error(m)};
 let seed=0x8d375add;const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0;};
 let containment=0,nesting=0,exactMatches=0,witnessChecks=0;
 for(let i=0;i<96;i++){const gs=Array.from({length:2+rand()%4},()=>{const total=1+rand()%5,min=rand()%(total+1),max=min+rand()%(total-min+1);return {total,min,max}});const target=gs.reduce((s,g)=>s+g.min+rand()%(g.max-g.min+1),0);
 for(const mode of ["pooled","macro"]){const truth=profileSolve(gs,target,{mode}).quantileBands.flat();let previous=null;
 for(const budget of [0,1,4,16,1000]){const r=certify(gs,target,{mode,budget});for(let j=0;j<4;j++){const c=r.certificates[j];ok(compare(c.lower,truth[j])<=0n&&compare(c.upper,truth[j])>=0n,"containment");containment++;if(previous){ok(compare(c.lower,previous.certificates[j].lower)>=0n&&compare(c.upper,previous.certificates[j].upper)<=0n,"nested");nesting++;}if(c.witness){eq(c.witness.reduce((s,x)=>s+x,0),target);ok(c.witness.every((x,k)=>x>=gs[k].min&&x<=gs[k].max),"witness feasibility");eq(exactCluster(c.witness.map((correct,k)=>({correct,total:gs[k].total})),{mode}).interval[j>>1],c.incumbent);witnessChecks++;}}if(budget===1000){ok(r.exact,"exact final");eq(r.certificates.map(c=>c.lower),truth);exactMatches++;}previous=r;}}}
 const g=Object.values(metrics.subjectAccuracy).map(z=>({total:z.total,min:Math.max(0,z.correct-1),max:Math.min(z.total,z.correct+1)}));
 const fixture=[0,1,8,32,128,512,4096].map(budget=>{const r=certify(g,metrics.correct,{budget});return {budget,exact:r.exact,outerInterval:r.outerInterval,dpCalls:r.dpCalls,work:r.work,frontier:r.frontier,certificates:r.certificates.map(c=>[c.lower,c.upper])};});
 const stateLimited=certify(g,metrics.correct,{budget:16,maxStates:1});ok(!stateLimited.exact&&stateLimited.failedDP>0,"state limit must not assert exact");const truth=profileSolve(g,metrics.correct).quantileBands.flat();stateLimited.certificates.forEach((c,i)=>ok(compare(c.lower,truth[i])<=0n&&compare(c.upper,truth[i])>=0n,"state cap certificate"));
 const scaling=[8,16,32,64].map(n=>{const gs=Array.from({length:n},()=>({total:12,min:7,max:9}));const r=profileSolve(gs,8*n);let coeff=[1n];for(let i=0;i<n;i++){const next=Array(coeff.length+2).fill(0n);for(let k=0;k<coeff.length;k++)for(let d=0;d<3;d++)next[k+d]+=coeff[k];coeff=next;}return {n,labelledFeasible:String(coeff[n]),profiles:r.profiles,nodes:r.nodes,outerInterval:r.outerInterval};});
 return {scope:"conditional bootstrap quantile optimization, not population coverage",containment,nesting,exactMatches,witnessChecks,fixture,stateLimited:{exact:stateLimited.exact,failedDP:stateLimited.failedDP,outerInterval:stateLimited.outerInterval},scaling};
}
module.exports={certify,study};
if(require.main===module){const r=study(require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference_fixture/metrics.json'));require('node:assert/strict').deepEqual(r,require('./anytime-cluster-results.json'));console.log(JSON.stringify(r,null,2));}
