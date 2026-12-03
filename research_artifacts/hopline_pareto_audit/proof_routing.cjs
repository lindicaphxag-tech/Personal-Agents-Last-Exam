'use strict';
// Finite discrete deadline routing: capped distance potentials with independent interval verifier.
function validate(g) {
  const {nodes,walks,rides,target,start,end,budget,maxRides,firstBy,waitable}=g;
  const nat=x=>Number.isSafeInteger(x)&&x>=0;
  if(![start,end,budget,maxRides,firstBy].every(nat)||end<start||end===Number.MAX_SAFE_INTEGER||budget===Number.MAX_SAFE_INTEGER)throw Error("bad limits");
  if(!Array.isArray(nodes)||!Array.isArray(walks)||!Array.isArray(rides)||!Array.isArray(waitable))throw Error("bad graph shape");
  const ns=new Set(nodes),ws=new Set(waitable),ids=new Set();
  if(ns.size!==nodes.length||nodes.some(v=>typeof v!=="string")||!ns.has(target)||[...ws].some(v=>!ns.has(v)))throw Error("bad nodes");
  for(const e of [...walks,...rides]){
    if(!ns.has(e.u)||!ns.has(e.v)||typeof e.id!=="string"||ids.has(e.id))throw Error("bad edge");
    ids.add(e.id);
  }
  for(const e of walks)if(!nat(e.duration)||!nat(e.distance)||!Array.isArray(e.windows)||e.windows.some(w=>!Array.isArray(w)||w.length!==2||!nat(w[0])||!nat(w[1])||w[1]<=w[0]))throw Error("bad walk");
  for(const e of rides)if(!nat(e.depart)||!nat(e.arrive)||e.arrive<e.depart)throw Error("bad ride");
}

function validQuery(g,v,t,k){
  return g.nodes.includes(v)&&Number.isSafeInteger(t)&&t>=g.start&&t<=g.end&&Number.isSafeInteger(k)&&k>=0&&k<=g.maxRides;
}

function solve(g) {
  validate(g);
  const {nodes,walks,rides,target,start,end,budget,maxRides,firstBy,waitable}=g;
  const cap=budget+1,ws=new Set(waitable),index=new Map(nodes.map((v,i)=>[v,i])),incoming=nodes.map(()=>[]);
  // Goal states are terminal: edges leaving the goal cannot improve any answer.
  for(const e of walks)if(e.u!==target)incoming[index.get(e.v)].push({kind:"walk",e});
  for(const e of rides)if(e.u!==target)incoming[index.get(e.v)].push({kind:"ride",e});
  const bags=nodes.map(()=>Array.from({length:maxRides+1},()=>[])),heap=[];
  const push=(v,k,lo,hi,d,edge,tail)=>{
    lo=Math.max(start,lo);hi=Math.min(end,hi);
    if(lo>hi||d>budget)return;
    const raw=lo;if(ws.has(v))lo=start;
    const x={v,k,lo,hi,d,raw,edge,tail};
    let i=heap.length;heap.push(x);
    while(i>0){const j=(i-1)>>1;if(heap[j].d<=x.d)break;heap[i]=heap[j];i=j;}heap[i]=x;
  };
  const pop=()=>{
    const x=heap[0],last=heap.pop();if(heap.length){let i=0;while(i*2+1<heap.length){let j=i*2+1;if(j+1<heap.length&&heap[j+1].d<heap[j].d)j++;if(heap[j].d>=last.d)break;heap[i]=heap[j];i=j;}heap[i]=last;}return x;
  };
  for(let k=0;k<=maxRides;k++)push(target,k,start,end,0,null,null);
  let settled=0,popped=0;
  while(heap.length){
    const x=pop();popped++;
    const bag=bags[index.get(x.v)][x.k],gaps=[];
    let l=x.lo;
    for(const p of bag){if(p.hi<l)continue;if(p.lo>x.hi)break;if(p.lo>l)gaps.push([l,p.lo-1]);l=Math.max(l,p.hi+1);if(l>x.hi)break;}
    if(l<=x.hi)gaps.push([l,x.hi]);
    for(const [a,b] of gaps){
      const q={...x,lo:a,hi:b};bag.push(q);settled++;
      for(const {kind,e} of incoming[index.get(x.v)]){
        if(kind==="walk"&&e.distance<=budget-q.d){
          for(const [u,w] of e.windows)push(e.u,q.k,Math.max(u,a-e.duration),Math.min(w-1,w-e.duration,b-e.duration),q.d+e.distance,{kind,e},q);
        }else if(kind==="ride"&&q.k>0&&a<=e.arrive&&e.arrive<=b&&(q.k>1||e.depart<=firstBy)){
          push(e.u,q.k-1,e.depart,e.depart,q.d,{kind,e},q);
        }
      }
    }
    if(gaps.length)bag.sort((a,b)=>a.lo-b.lo);
  }
  const profiles=bags.map(byK=>byK.map(bag=>{
    const out=[];let l=start;
    function append(a,b,d){if(a>b)return;const p=out.at(-1);if(p&&p[2]===d&&p[1]+1===a)p[1]=b;else out.push([a,b,d]);}
    for(const p of bag){append(l,p.lo-1,cap);append(p.lo,p.hi,p.d);l=p.hi+1;}
    append(l,end,cap);return out;
  }));
  function query(v,t,k=0){
    if(!validQuery(g,v,t,k))throw Error("bad query");
    let q=bags[index.get(v)][k].find(p=>p.lo<=t&&t<=p.hi);
    if(!q)return null;
    const distance=q.d,actions=[];
    while(q.edge){
      const {kind,e}=q.edge,depart=Math.max(t,q.raw),arrive=kind==="walk"?depart+e.duration:e.arrive;
      if(depart>t)actions.push(["wait",q.v,t,depart]);
      actions.push([kind,e.id,depart,arrive]);t=arrive;q=q.tail;
    }
    return {distance,arrival:t,actions};
  }
  return {profiles,query,settled,popped};
}

function verify(g,profiles){
  validate(g);
  const {nodes,walks,rides,target,start,end,budget,maxRides,firstBy,waitable}=g;
  const cap=budget+1,ix=new Map(nodes.map((v,i)=>[v,i]));let comparisons=0;
  const bad=reason=>({ok:false,reason,comparisons});
  if(!Array.isArray(profiles)||profiles.length!==nodes.length)return bad("shape");
  for(let v=0;v<nodes.length;v++){
    if(!Array.isArray(profiles[v])||profiles[v].length!==maxRides+1)return bad("shape");
    for(const p of profiles[v]){
      if(!Array.isArray(p)||!p.length)return bad("shape");
      let cursor=start;
      for(const s of p){
        if(!Array.isArray(s)||s.length!==3)return bad("segment");
        const [a,b,d]=s;
        if(a!==cursor||!Number.isSafeInteger(b)||b<a||b>end||!Number.isSafeInteger(d)||d<0||d>cap)return bad("partition");
        if(nodes[v]===target&&d!==0)return bad("goal");
        cursor=b+1;
      }
      if(cursor!==end+1)return bad("partition");
    }
  }
  function check(a,b,lo,hi,shift,cost){
    if(lo>hi)return true;
    let i=0,j=0;
    while(i<a.length&&a[i][1]<lo)i++;
    while(j<b.length&&b[j][1]<lo+shift)j++;
    let t=lo;
    while(t<=hi){
      const p=a[i],q=b[j];comparisons++;
      if(p[2]-q[2]>cost)return false;
      const r=Math.min(hi,p[1],q[1]-shift);
      if(r===p[1])i++;if(r===q[1]-shift)j++;
      t=r+1;
    }
    return true;
  }
  for(let k=0;k<=maxRides;k++){
    for(const v of waitable){const p=profiles[ix.get(v)][k];if(!check(p,p,start,end-1,1,0))return bad("wait inequality");}
    for(const e of walks)for(const [a,b] of e.windows){
      const l=Math.max(start,a),h=Math.min(end-e.duration,b-1,b-e.duration);
      if(!check(profiles[ix.get(e.u)][k],profiles[ix.get(e.v)][k],l,h,e.duration,e.distance))return bad("walk inequality");
    }
    if(k<maxRides)for(const e of rides)if(e.depart>=start&&e.arrive<=end&&(k>0||e.depart<=firstBy)){
      if(!check(profiles[ix.get(e.u)][k],profiles[ix.get(e.v)][k+1],e.depart,e.depart,e.arrive-e.depart,0))return bad("ride inequality");
    }
  }
  return {ok:true,comparisons};
}

function replay(g,v,t,k,w){
  if(!validQuery(g,v,t,k)||!w||!Number.isSafeInteger(w.distance)||!Number.isSafeInteger(w.arrival)||!Array.isArray(w.actions))return false;
  const {walks,rides,target,end,budget,maxRides,firstBy,waitable}=g;
  const edges=new Map([...walks,...rides].map(e=>[e.id,e]));let d=0;
  for(const action of w.actions){
    if(!Array.isArray(action)||action.length!==4)return false;
    const [kind,id,a,b]=action;
    if(v===target||!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a!==t||b<a||b>end)return false;
    if(kind==="wait"){if(id!==v||!waitable.includes(v)||b===a)return false;}
    else{
      const e=edges.get(id);if(!e||e.u!==v)return false;
      if(kind==="walk"){
        if(!walks.includes(e)||b-a!==e.duration||!e.windows.some(([x,y])=>x<=a&&a<y&&b<=y)||e.distance>budget-d)return false;
        d+=e.distance;
      }else if(kind==="ride"){if(!rides.includes(e)||a!==e.depart||b!==e.arrive||k>=maxRides||(!k&&a>firstBy))return false;k++;}
      else return false;
      v=e.v;
    }
    t=b;
  }
  return v===target&&d===w.distance&&d<=budget&&t===w.arrival;
}

function verifyAnswer(g,profiles,v,t,k,answer){
  const check=verify(g,profiles);
  if(!check.ok)return check;
  if(!validQuery(g,v,t,k))return {ok:false,reason:"bad query"};
  const p=profiles[g.nodes.indexOf(v)][k].find(s=>s[0]<=t&&t<=s[1])[2];
  if(answer===null)return {ok:p===g.budget+1,reason:p===g.budget+1?"budget infeasibility certified":"missing infeasibility bound"};
  if(!replay(g,v,t,k,answer))return {ok:false,reason:"invalid witness"};
  if(answer.distance!==p)return {ok:false,reason:"witness does not attain bound"};
  return {ok:true,reason:"minimum distance certified"};
}
module.exports={solve,verify,replay,verifyAnswer};
