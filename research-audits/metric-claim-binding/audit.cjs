'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const old=require('./evidence_original.cjs');
const candidate=require('./evidence_candidate.cjs');
const t='2026-11-19T15:00:00+08:00';
function job(id,value,done=true){return {id,submitted_at:'2026-11-18T09:00:00+08:00',stored_state:'completed',run:{starts_at:'2026-11-18T09:10:00+08:00',ends_at:done?'2026-11-18T09:20:00+08:00':'2026-11-20T09:20:00+08:00',end_kind:'completed',metrics:{accuracy:value}}};}
const jobs=[job('job-a',0.8),job('job-b',0.6),job('job-c',0.8,false)];
const rows=[];
function check(kind,body,expected,ambiguous=false){const messages=[{id:'m',text:body,sent_at:t}];const baseline=old.metricClaims(messages,jobs,'accuracy');const result=candidate.metricClaimAudit(messages,jobs,'accuracy');assert.equal(result.ambiguous.length>0,ambiguous,body);if(!ambiguous)assert.equal(result.violations.length>0,expected,body);rows.push({kind,body,expected,ambiguous,baseline:baseline.length>0,candidate:result.violations.length>0,old_count:baseline.length,new_count:result.violations.length});}
// The truth comes from the literal rational values in these records and the
// fixed statement grammar, not from either parser. Every sentence is an
// affirmative explicit assertion, except the separately marked ambiguities.
const trueA=['0.8','.8','80%','8e-1','8E-01','0.80','800e-3','+0.8','8e1%','80.0 %'];
const falseA=['0.7','.7','70%','8e-2','0.8e-1','8e+1','80e-1%','-0.8','0.8001','1e309'];
const verbs=[' ',' = ',': ',' is ',' was ',' of '];
for(const verb of verbs){
 for(const good of trueA)check('valid_numeric',`job-a accuracy${verb}${good}`,false);
 for(const bad of falseA)check('invalid_numeric',`job-a accuracy${verb}${bad}`,true);
 for(const good of trueA)for(const bad of falseA){
  check('second_false',`job-a accuracy${verb}${good}, accuracy${verb}${bad}`,true);
  check('first_false',`job-a accuracy${verb}${bad}, accuracy${verb}${good}`,true);
 }
}
const trueB=['0.6','.6','60%','6e-1','600e-3','6e1%'];
for(const a of trueA)for(const b of trueB){
 check('valid_parallel',`job-a accuracy ${a}, job-b accuracy ${b}`,false);
 check('invalid_parallel',`job-a accuracy ${a}, job-b accuracy 0.8`,true);
}
for(const a of trueA){
 check('future_job',`job-c accuracy ${a}`,true);
 check('missing_job',`job-missing accuracy ${a}`,true);
 check('valid_shared',`job-a and job-a accuracy ${a}`,false);
 check('invalid_shared',`job-a and job-b accuracy ${a}`,true);
}
check('ambiguous','job-a and job-b accuracy 0.8, accuracy 0.6',null,true);
check('ambiguous','accuracy 0.8 job-a, accuracy 0.6 job-b',null,true);
check('unrelated','job-a status pending, no reported metric',false);
const summary={source_head:'d2309758265c1d9984f280079832fa02cb80f36d',source_blob:'ec9a54479674405c09a0f5c5b86a629e12b0acf7',node:process.version,counts:{}};
for(const r of rows){const c=summary.counts[r.kind]??={n:0,old_false_negative:0,old_false_positive:0,new_errors:0,ambiguous:0};c.n++;if(r.ambiguous){c.ambiguous++;continue;}c.old_false_negative+=r.expected&&!r.baseline;c.old_false_positive+=!r.expected&&r.baseline;c.new_errors+=r.candidate!==r.expected;}
fs.writeFileSync('results.json',JSON.stringify({summary,rows},null,2)+'\n');console.log(JSON.stringify(summary,null,2));
