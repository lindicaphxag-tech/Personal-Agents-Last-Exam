'use strict';
// Exact finite empirical cluster bootstrap; no stochastic sampling in the certificate.
function exactCluster(groups,{mode="pooled",draws=groups.length,maxStates=200000}={}){
 if(!Array.isArray(groups)||!groups.length||!Number.isSafeInteger(draws)||draws<1||!Number.isSafeInteger(maxStates)||maxStates<1||!["pooled","macro"].includes(mode))throw Error("invalid configuration");
 const gcd=(a,b)=>{a=a<0n?-a:a;while(b){[a,b]=[b,a%b]}return a};
 let lcm=1n;
 for(const g of groups){if(!Number.isSafeInteger(g.correct)||!Number.isSafeInteger(g.total)||g.total<=0||g.correct<0||g.correct>g.total)throw Error("invalid group");const n=BigInt(g.total);if(mode==="macro")lcm=lcm/gcd(lcm,n)*n;}
 const reduce=(a,b)=>{const d=gcd(a,b);return [a/d,b/d]};
 const categories=new Map();
 for(const g of groups){let a=BigInt(g.correct),b=BigInt(g.total);if(mode==="macro"){a*=lcm/b;b=lcm;}const key=a+","+b;const item=categories.get(key)||{a,b,w:0n};item.w++;categories.set(key,item);}
 let states=new Map([["0,0",{a:0n,b:0n,w:1n}]]),transitions=0,peak=1;
 for(let k=0;k<draws;k++){const next=new Map();for(const x of states.values())for(const z of categories.values()){const a=x.a+z.a,b=x.b+z.b,key=a+","+b;let y=next.get(key);if(!y){if(next.size>=maxStates)throw Error("state budget exceeded; no exact certificate");y={a,b,w:0n};next.set(key,y);}y.w+=x.w*z.w;transitions++;}states=next;peak=Math.max(peak,states.size);}
 const fractions=new Map();for(const x of states.values()){const [a,b]=reduce(x.a,x.b),key=a+"/"+b;const y=fractions.get(key)||{a,b,w:0n};y.w+=x.w;fractions.set(key,y);}
 const sorted=[...fractions.values()].sort((x,y)=>{const d=x.a*y.b-y.a*x.b;return d<0n?-1:d>0n?1:0});
 const mass=BigInt(groups.length)**BigInt(draws);if(sorted.reduce((s,x)=>s+x.w,0n)!==mass)throw Error("mass invariant");
 function quantile(p,q){p=BigInt(p);q=BigInt(q);if(q<=0n||p<=0n||p>q)throw Error("invalid quantile");let sum=0n;for(const x of sorted){sum+=x.w;if(sum*q>=mass*p)return x.a+"/"+x.b;}throw Error("quantile missing");}
 return {mass:String(mass),support:sorted.map(x=>[x.a+"/"+x.b,String(x.w)]),interval:[quantile(1,40),quantile(39,40)],peak,transitions,distinctGroups:categories.size};
}

function exhaustive(groups,mode,draws=groups.length){
 const gcd=(a,b)=>{while(b){[a,b]=[b,a%b]}return a};let common=1n;for(const g of groups){let n=BigInt(g.total);common=common/gcd(common,n)*n;}
 const counts=new Map();function visit(k,a,b){if(k===draws){let d=gcd(a,b),key=(a/d)+"/"+(b/d);counts.set(key,(counts.get(key)||0n)+1n);return;}for(const g of groups){let c=BigInt(g.correct),n=BigInt(g.total);if(mode==="macro"){c*=common/n;n=common;}visit(k+1,a+c,b+n);}}visit(0,0n,0n);return [...counts.entries()].sort((x,y)=>{let [a,b]=x[0].split("/").map(BigInt),[c,d]=y[0].split("/").map(BigInt);return a*d<c*b?-1:a*d>c*b?1:0}).map(([k,w])=>[k,String(w)]);
}

function runStudy(metrics,make){
 const groups=Object.values(metrics.subjectAccuracy);
 const check=(v,m)=>{if(!v)throw Error(m)};
 let x=0x1877a09,assertions=0;const rand=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0};const eq=(a,b,m)=>{check(JSON.stringify(a)===JSON.stringify(b),m);assertions++};
 for(let i=0;i<256;i++){let n=1+rand()%5;const gs=Array.from({length:n},()=>{let total=1+rand()%12;return {total,correct:rand()%(total+1)}});for(const mode of ["pooled","macro"]){let draws=1+rand()%5;const d=exactCluster(gs,{mode,draws});eq(d.support,exhaustive(gs,mode,draws),"oracle "+i+" "+mode);eq(d.support,exactCluster(gs.slice().reverse(),{mode,draws}).support,"permutation");}}
 const base=exactCluster(groups);eq(base.support,exactCluster(groups,{mode:"macro"}).support,"equal sizes");
 const val=s=>{let [a,b]=s.split("/").map(Number);return a/b};
 let mcDifferent=0,maxEndpointError=0;const trials=64,B=2048;for(let r=0;r<trials;r++){let vals=[];for(let b=0;b<B;b++){let c=0,t=0;for(let k=0;k<groups.length;k++){let g=groups[rand()%groups.length];c+=g.correct;t+=g.total;}vals.push(c/t);}vals.sort((a,b)=>a-b);const interval=[vals[Math.ceil(.025*B)-1],vals[Math.ceil(.975*B)-1]];const error=Math.max(...interval.map((v,i)=>Math.abs(v-val(base.interval[i]))));if(error>1e-12)mcDifferent++;maxEndpointError=Math.max(maxEndpointError,error);}
 let seedChecks=0,peak=0,transitions=0;for(let s=0;s<128;s++){let g=Object.values(make(s).metrics.subjectAccuracy);let a=exactCluster(g);let b=exactCluster(g,{mode:"macro"});eq(a.support,b.support,"equal size "+s);peak=Math.max(peak,a.peak);transitions+=a.transitions;seedChecks++;}
 const leaveOneOut=groups.map((_,i)=>{const a=exactCluster(groups.filter((_,j)=>i!==j));return {omitted:i+1,interval:a.interval};});
 const hetero=[{correct:1,total:1},{correct:0,total:9},{correct:4,total:5}];const unequal={pooled:exactCluster(hetero),macro:exactCluster(hetero,{mode:"macro"})};check(JSON.stringify(unequal.pooled.support)!==JSON.stringify(unequal.macro.support),"estimands must differ");assertions++;
 for(const bad of [[],[{correct:2,total:1}],[{correct:0,total:0}]]){let threw=false;try{exactCluster(bad)}catch{threw=true;}check(threw,"bad input");assertions++;}
 let threw=false;try{exactCluster(groups,{maxStates:1})}catch{threw=true;}check(threw,"state budget");assertions++;
 return {scope:"synthetic EEG fixture; exact conditional empirical bootstrap, not exact population coverage",assertions,exhaustiveComparisons:512,permutationComparisons:512,seedChecks,baseline:{mass:base.mass,supportSize:base.support.length,interval:base.interval,decimal:base.interval.map(val),peak:base.peak,transitions:base.transitions,distinctGroups:base.distinctGroups,priorMonteCarlo:metrics.clusterBootstrap95},monteCarlo:{trials,replicates:B,differentIntervals:mcDifferent,maxEndpointError},seedStudy:{peak,transitions},leaveOneOut,unequal:{pooled:unequal.pooled.interval,macro:unequal.macro.interval}};
}
module.exports={exactCluster,exhaustive,runStudy};
if(require.main===module){const assert=require('node:assert/strict');const metrics=require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference_fixture/metrics.json');const {make}=require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference.cjs');const result=runStudy(metrics,make);assert.deepEqual(result,require('./exact-cluster-results.json'));console.log(JSON.stringify(result,null,2));}
