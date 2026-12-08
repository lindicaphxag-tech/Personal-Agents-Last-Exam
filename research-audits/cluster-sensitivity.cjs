'use strict';
const {exactCluster}=require('./exact-cluster-bootstrap.cjs');
function bounds(groups,mode="pooled",options={}){
 const low=[],high=[];for(const {total,min,max} of groups){if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min>max)throw Error("invalid bounds");low.push({total,correct:min});high.push({total,correct:max});}
 const a=exactCluster(low,{...options,mode}),b=exactCluster(high,{...options,mode});return {lower:a,upper:b,quantileBands:a.interval.map((v,i)=>[v,b.interval[i]]),outerInterval:[a.interval[0],b.interval[1]]};
}

function sensitivity(metrics){
 const groups=Object.values(metrics.subjectAccuracy);
 const cmp=(x,y)=>{const [a,b]=x.split("/").map(BigInt),[c,d]=y.split("/").map(BigInt);return a*d-c*b};
 const check=(v,m)=>{if(!v)throw Error(m)};let assertions=0,completions=0;
 function cdf(s,q){return s.support.reduce((n,[x,w])=>n+(cmp(x,q)<=0n?BigInt(w):0n),0n);}
 let x=0xa8193fe;const rand=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0};
 for(let i=0;i<96;i++){
 const gs=Array.from({length:1+rand()%4},()=>{const total=1+rand()%4,min=rand()%(total+1),max=min+rand()%(total-min+1);return {total,min,max}});
 for(const mode of ["pooled","macro"]){const b=bounds(gs,mode);const thresholds=[...new Set([...b.lower.support,...b.upper.support].map(x=>x[0]))];
 function visit(k,arr){if(k===gs.length){const d=exactCluster(arr,{mode});completions++;for(let j=0;j<2;j++){check(cmp(b.lower.interval[j],d.interval[j])<=0n&&cmp(d.interval[j],b.upper.interval[j])<=0n,"quantile envelope");assertions++;}for(const q of [...new Set([...thresholds,...d.support.map(x=>x[0])])]){check(cdf(b.upper,q)<=cdf(d,q)&&cdf(d,q)<=cdf(b.lower,q),"CDF envelope");assertions++;}return;}for(let c=gs[k].min;c<=gs[k].max;c++)visit(k+1,[...arr,{total:gs[k].total,correct:c}]);}
 visit(0,[]);
 }}
 const singleMissing=groups.map((_,i)=>{const gs=groups.map((g,j)=>({total:g.total,min:i===j?0:g.correct,max:i===j?g.total:g.correct}));const b=bounds(gs);return {subject:i+1,quantileBands:b.quantileBands,outerInterval:b.outerInterval};});
 const uncertainty=groups.map(g=>({total:g.total,min:Math.max(0,g.correct-1),max:Math.min(g.total,g.correct+1)}));const allOneError=bounds(uncertainty).outerInterval;
 const hetero=Array.from({length:9},(_,i)=>i<4?{correct:1,total:1}:{correct:0,total:9});const a=exactCluster(hetero),b=exactCluster(hetero,{mode:"macro"});check(cmp(a.interval[1],b.interval[1])<0n,"heterogeneous endpoints");assertions++;
 return {scope:"sharp conditional bounds with fixed group sizes and independent box constraints, not population confidence coverage",assertions,completions,singleMissing,allOneError,heterogeneous:{pooledPoint:"4/49",macroPoint:"4/9",pooledInterval:a.interval,macroInterval:b.interval}};
}
module.exports={bounds,sensitivity};
if(require.main===module){const assert=require('node:assert/strict');const metrics=require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference_fixture/metrics.json');const result=sensitivity(metrics);assert.deepEqual(result,require('./cluster-sensitivity-results.json'));console.log(JSON.stringify(result,null,2));}
