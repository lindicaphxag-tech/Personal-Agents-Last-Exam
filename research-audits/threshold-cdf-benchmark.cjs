'use strict';
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {cdfThreshold}=require('./threshold-cdf.cjs');
const cases=[{"n":16,"p":7,"q":12,"a":48,"b":768,"peak":3,"basePeak":33,"nontrivial":true},{"n":16,"p":2,"q":3,"a":408,"b":768,"peak":18,"basePeak":33,"nontrivial":true},{"n":16,"p":17,"q":24,"a":300,"b":768,"peak":10,"basePeak":33,"nontrivial":true},{"n":16,"p":3,"q":4,"a":0,"b":768,"peak":1,"basePeak":33,"nontrivial":false},{"n":32,"p":7,"q":12,"a":96,"b":3072,"peak":3,"basePeak":65,"nontrivial":true},{"n":32,"p":2,"q":3,"a":1584,"b":3072,"peak":34,"basePeak":65,"nontrivial":true},{"n":32,"p":17,"q":24,"a":1176,"b":3072,"peak":18,"basePeak":65,"nontrivial":true},{"n":32,"p":3,"q":4,"a":0,"b":3072,"peak":1,"basePeak":65,"nontrivial":false},{"n":64,"p":7,"q":12,"a":192,"b":12288,"peak":3,"basePeak":129,"nontrivial":true},{"n":64,"p":2,"q":3,"a":6240,"b":12288,"peak":66,"basePeak":129,"nontrivial":true},{"n":64,"p":17,"q":24,"a":4656,"b":12288,"peak":34,"basePeak":129,"nontrivial":true},{"n":64,"p":3,"q":4,"a":0,"b":12288,"peak":1,"basePeak":129,"nontrivial":false},{"n":128,"p":7,"q":12,"a":384,"b":49152,"peak":3,"basePeak":257,"nontrivial":true},{"n":128,"p":2,"q":3,"a":24768,"b":49152,"peak":130,"basePeak":257,"nontrivial":true},{"n":128,"p":17,"q":24,"a":18528,"b":49152,"peak":66,"basePeak":257,"nontrivial":true},{"n":128,"p":3,"q":4,"a":0,"b":49152,"peak":1,"basePeak":257,"nontrivial":false}];
for(const x of cases){const g=Array.from({length:x.n},(_,i)=>({total:12,correct:7+i%3}));const a=cdfThreshold(g,x.p,x.q),b=cdfThreshold(g,x.p,x.q,{absorb:false});assert.equal(a.accepted,b.accepted);assert.equal(a.transitions,x.a);assert.equal(b.transitions,x.b);assert.equal(a.peak,x.peak);assert.equal(b.peak,x.basePeak);assert.equal(a.accepted!=='0'&&a.accepted!==a.mass,x.nontrivial);}
const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
const timings=[];
for(const x of cases.filter(x=>x.nontrivial)){
 const g=Array.from({length:x.n},(_,i)=>({total:12,correct:7+i%3}));
 const run=absorb=>cdfThreshold(g,x.p,x.q,{absorb});
 for(let i=0;i<5;i++){run(true);run(false);}
 const a=[],b=[];
 for(let i=0;i<21;i++){for(const flag of (i%2?[false,true]:[true,false])){const t=performance.now();run(flag);(flag?a:b).push(performance.now()-t);}}
 timings.push({...x,optimizedMedianMs:median(a),baselineMedianMs:median(b),repetitions:21});
}
console.log(JSON.stringify({node:process.version,platform:process.platform,arch:process.arch,cases,timings},null,2));
