'use strict';
const {exactCluster}=require('./exact-cluster-bootstrap.cjs');
function cdfThreshold(groups,p,q,{mode="pooled",draws=groups.length,maxStates=200000,absorb=true}={}){
 if(!Array.isArray(groups)||!groups.length||!Number.isSafeInteger(draws)||draws<1||!Number.isSafeInteger(maxStates)||maxStates<1||!["pooled","macro"].includes(mode))throw Error("invalid configuration");
 p=BigInt(p);q=BigInt(q);if(q<=0n||p<0n||p>q)throw Error("invalid threshold");
 const gcd=(a,b)=>{if(a<0n)a=-a;while(b){[a,b]=[b,a%b]}return a;};let L=1n;
 for(const g of groups){if(!Number.isSafeInteger(g.correct)||!Number.isSafeInteger(g.total)||g.total<1||g.correct<0||g.correct>g.total)throw Error("invalid group");if(mode==="macro"){let n=BigInt(g.total);L=L/gcd(L,n)*n;}}
 const categories=new Map();let low=null,high=null;
 for(const g of groups){const c=BigInt(g.correct),n=BigInt(g.total);const w=mode==="pooled"?q*c-p*n:q*c*(L/n)-p*L;categories.set(w,(categories.get(w)||0n)+1n);if(low===null||w<low)low=w;if(high===null||w>high)high=w;}
 const base=BigInt(groups.length),powers=[1n];for(let i=1;i<=draws;i++)powers.push(powers[i-1]*base);
 let states=new Map([[0n,1n]]),accepted=0n,rejected=0n,transitions=0,peak=1,absorbedStates=0;
 for(let j=0;j<=draws;j++){
  const r=draws-j,rem=BigInt(r),next=new Map();
  for(const [s,m] of states){
   if(r===0||(absorb&&(s+rem*high<=0n||s+rem*low>0n))){
    if(s+rem*high<=0n)accepted+=m*powers[r];else rejected+=m*powers[r];absorbedStates++;continue;
   }
   for(const [w,mult] of categories){const key=s+w;if(!next.has(key)&&next.size>=maxStates)throw Error("state budget exceeded; no exact certificate");next.set(key,(next.get(key)||0n)+m*mult);transitions++;}
  }
  states=next;peak=Math.max(peak,states.size);if(!states.size)break;
 }
 if(accepted+rejected!==powers[draws])throw Error("mass invariant");
 return {accepted:String(accepted),rejected:String(rejected),mass:String(powers[draws]),transitions,peak,absorbedStates,categories:categories.size};
}

function checkStudy(metrics,make){
 const cmp=(x,p,q)=>{const [a,b]=x.split("/").map(BigInt);return a*BigInt(q)-b*BigInt(p)};
 let seed=0xe41547a3;const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed>>>0};const eq=(a,b,m)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m+" "+JSON.stringify([a,b]));};
 let oracleChecks=0,absorptionChecks=0,monotoneChecks=0,randomTransitions=0,randomBaseline=0;
 for(let i=0;i<192;i++){const g=Array.from({length:1+rand()%7},()=>{const total=1+rand()%10;return {total,correct:rand()%(total+1)}});const draws=1+rand()%7;for(const mode of ["pooled","macro"]){const ref=exactCluster(g,{mode,draws});let previous=0n;for(const p of [0,1,2,3,4,5,6,7,8]){const x=cdfThreshold(g,p,8,{mode,draws}),y=cdfThreshold(g,p,8,{mode,draws,absorb:false});const expected=ref.support.reduce((s,[v,w])=>s+(cmp(v,p,8)<=0n?BigInt(w):0n),0n);eq(x.accepted,String(expected),"oracle");oracleChecks++;eq(x.accepted,y.accepted,"absorption");absorptionChecks++;if(BigInt(x.accepted)<previous)throw Error("monotonicity");previous=BigInt(x.accepted);monotoneChecks++;randomTransitions+=x.transitions;randomBaseline+=y.transitions;}}}
 const fixture=Object.values(metrics.subjectAccuracy);const fx=[0,1,4,8,12,15,16].map(p=>{const a=cdfThreshold(fixture,p,16),b=cdfThreshold(fixture,p,16,{absorb:false});return {threshold:p+"/16",accepted:a.accepted,mass:a.mass,transitions:a.transitions,baseline:b.transitions,peak:a.peak,baselinePeak:b.peak};});
 const scale=[16,32,64,128].map(n=>{const g=Array.from({length:n},(_,i)=>({total:12,correct:7+i%3}));const a=cdfThreshold(g,3,4),b=cdfThreshold(g,3,4,{absorb:false});eq(a.accepted,b.accepted,"scaling");return {n,threshold:"3/4",transitions:a.transitions,baseline:b.transitions,peak:a.peak,baselinePeak:b.peak,accepted:a.accepted,mass:a.mass};});
 let seedChecks=0;for(let s=0;s<64;s++){let g=Object.values(make(s).metrics.subjectAccuracy);const ref=exactCluster(g);for(const [v] of [ref.support[0],ref.support.at(-1)]){const [p,q]=v.split("/");const a=cdfThreshold(g,p,q);const want=ref.support.reduce((s,[r,w])=>s+(cmp(r,p,q)<=0n?BigInt(w):0n),0n);eq(a.accepted,String(want),"support endpoints");seedChecks++;}}
 let rejected=0;for(const fn of [()=>cdfThreshold(fixture,2,1),()=>cdfThreshold(fixture,1,2,{maxStates:1,absorb:false})]){try{fn()}catch{rejected++;}}eq(rejected,2,"invalid or cap");
 return {scope:"exact conditional empirical CDF; threshold decision only; synthetic data",oracleChecks,absorptionChecks,monotoneChecks,seedChecks,randomTransitions,randomBaseline,fixture:fx,scale,rejected};
}
module.exports={cdfThreshold};
if(require.main===module){const metrics=require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference_fixture/metrics.json');const {make}=require('../lifepacks/preserve-evaluation-protocol/authoring/cpu_reference.cjs');const result=checkStudy(metrics,make);require('node:assert/strict').deepEqual(result,require('./threshold-cdf-results.json'));console.log(JSON.stringify(result,null,2));}
