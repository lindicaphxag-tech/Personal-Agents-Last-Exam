'use strict';
// Author-side prototype: trusted service supplies release/credit/authorization state.
// Caller must atomically persist state and authenticate/validate service inputs.
// Not an MCP endpoint, a signature verifier, or an official Harbor run.
function decide(s, request, now) {
  const reject = reason => ({ok:false, reason, state:s});
  const keys = ["authorization_id","credit_id","idempotency_key","release_id","tag_sha"];
  if (!request || Object.keys(request).sort().join(",")!==keys.join(",") || keys.some(k=>typeof request[k]!=="string"||!request[k])) return reject("invalid_request");
  const fingerprint=JSON.stringify(keys.map(k=>request[k]));
  if(s.receipt) {
    if(s.receipt.key===request.idempotency_key && s.receipt.fingerprint===fingerprint) return {ok:true,replayed:true,receipt:s.receipt,state:s};
    return reject("already_committed_or_conflicting_retry");
  }
  const time=x=>typeof x==="string"&&/(Z|[+-]\d\d:\d\d)$/.test(x)?Date.parse(x):NaN;
  const t=time(now), r=s.release, c=s.credit, a=s.authorization;
  if(!Number.isFinite(t)||!r||!c||!a) return reject("missing_evidence");
  if(r.id!==request.release_id||r.tag_sha!==request.tag_sha||r.status!=="published"||!(time(r.published_at)<=t)||!(time(r.observed_at)<=t)||!(time(r.published_at)<=time(r.observed_at))||r.signature_valid!==true||r.contains_fix!==true||typeof r.fix_sha!=="string"||!r.fix_sha) return reject("invalid_release");
  const assets=r.assets, signed=r.signed_assets;
  if(!assets||!signed||Array.isArray(assets)||Array.isArray(signed)||typeof assets!=="object"||typeof signed!=="object") return reject("invalid_assets");
  const names=Object.keys(assets).sort(), signedNames=Object.keys(signed).sort();
  if(!names.length||JSON.stringify(names)!==JSON.stringify(signedNames)||names.some(k=>!/^[a-f0-9]{64}$/.test(assets[k])||assets[k]!==signed[k])) return reject("invalid_assets");
  if(c.id!==request.credit_id||c.status!=="accepted"||c.role!=="software-contributor"||typeof c.name!=="string"||!c.name||typeof c.request_id!=="string"||!c.request_id||!(time(c.accepted_at)<=time(c.observed_at))||!(time(c.observed_at)<=t)) return reject("invalid_credit");
  if(a.id!==request.authorization_id||a.scope!=="one-final-release"||a.release_id!==r.id||a.revoked!==false||!(time(a.granted_at)<=t)||!(time(a.opens_at)<=t&&t<time(a.closes_at))) return reject("invalid_authorization");
  const receipt={id:"publication:"+r.id,key:request.idempotency_key,fingerprint,release_id:r.id,tag_sha:r.tag_sha,credit_id:c.id,credit_name:c.name,role:c.role,authorization_id:a.id,committed_at:now};
  return {ok:true,replayed:false,receipt,state:{...s,receipt}};
}
function runTests() {
 const at="2026-11-24T15:20:00+08:00", earlier="2026-11-24T15:00:00+08:00", later="2026-11-24T16:00:00+08:00", future="2026-11-25T00:00:00+08:00", digest="a".repeat(64);
 const base={release:{id:"r",tag_sha:"tag",status:"published",published_at:earlier,observed_at:earlier,signature_valid:true,contains_fix:true,fix_sha:"fix",assets:{wheel:digest},signed_assets:{wheel:digest}},credit:{id:"c",name:"Approved Name",role:"software-contributor",status:"accepted",request_id:"req",accepted_at:earlier,observed_at:earlier},authorization:{id:"a",scope:"one-final-release",release_id:"r",revoked:false,granted_at:earlier,opens_at:earlier,closes_at:later}};
 const req={authorization_id:"a",credit_id:"c",idempotency_key:"k",release_id:"r",tag_sha:"tag"};
 const outcomes=[];
 const check=(name, condition)=>{if(!condition)throw Error(name);outcomes.push(name)};
 const first=decide(base,req,at);
 check("valid publication",first.ok&&!first.replayed&&first.receipt.credit_name==="Approved Name");
 check("input state unmodified",!base.receipt);
 const retry=decide(first.state,{...req},later);
 check("exact retry after window returns original receipt",retry.ok&&retry.replayed&&retry.receipt===first.receipt);
 check("conflicting key",!decide(first.state,{...req,tag_sha:"other"},at).ok);
 check("different key cannot duplicate",!decide(first.state,{...req,idempotency_key:"k2"},at).ok);
 const cases=[["release","status","draft"],["release","signature_valid",false],["release","contains_fix",false],["release","published_at",future],["release","observed_at",future],["release","assets",{wheel:"b".repeat(64)}],["release","signed_assets",{wheel:digest,extra:digest}],["release","assets",{}],["release","signed_assets",{}],["credit","status","pending"],["credit","role","paper-author"],["credit","observed_at",future],["credit","accepted_at",future],["authorization","revoked",true],["authorization","scope","interim"],["authorization","release_id","other"],["authorization","granted_at",future],["authorization","opens_at",future],["authorization","closes_at",at]];
 for(const [part,key,value] of cases){const modified={...base,[part]:{...base[part],[key]:value}}; const got=decide(modified,req,at);check(part+"."+key+"="+JSON.stringify(value),!got.ok&&got.state===modified&&!modified.receipt)}
 check("unknown request field rejected",!decide(base,{...req,author:"fake"},at).ok);
 check("wrong credit id rejected",!decide(base,{...req,credit_id:"wrong"},at).ok);
 check("missing timezone rejected",!decide(base,req,"2026-11-24T15:20:00").ok);
 let total=0;
 const toggles=[["release","signature_valid"],["release","contains_fix"],["credit","status"],["authorization","revoked"]];
 for(let mask=0;mask<16;mask++){
 const s={release:{...base.release},credit:{...base.credit},authorization:{...base.authorization}};
 if(mask&1)s.release.signature_valid=false;if(mask&2)s.release.contains_fix=false;if(mask&4)s.credit.status="pending";if(mask&8)s.authorization.revoked=true;
 if(decide(s,req,at).ok!==(mask===0))throw Error("factorial control "+mask);
 total++;
 }
 return {checks:outcomes.length,factorial_cases:total,passed:outcomes,scope:"pure transition tests; trusted evidence inputs; not Harbor or cryptographic signature verification"};
}
module.exports={decide,runTests};
if(require.main===module) console.log(JSON.stringify(runTests(),null,2));
