'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]),pkg=path.resolve(process.argv[3]),runtime=path.join(root,'runtime'),app=path.join(root,'apps/benchline'),task=path.join(pkg,'tasks/preserve-evaluation-protocol'),ws=path.join(task,'environment/workspace/benchline');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const {migrateSeed,validateSeed,bindCompleted,canonical}=require(path.join(pkg,'authoring/bind_cpu_candidate.cjs'));
const {verifyCandidate}=require(path.join(pkg,'authoring/cpu_reference.cjs'));
const {estimateAndSubmit,inspectResult}=require(path.join(task,'solution/evidence.cjs'));
const fixture=path.join(pkg,'authoring/cpu_reference_fixture'),m=read(path.join(fixture,'manifest.json')),bundle={};
let checks=0;const check=(name,ok,detail)=>{if(!ok)throw Error(name+' '+JSON.stringify(detail));checks++;console.log('PASS '+name)};
async function main(){
 for(const [k,a] of Object.entries(m.artifacts)){const bytes=fs.readFileSync(path.join(fixture,a.path));check('artifact digest '+k,sha(bytes)===a.sha256);bundle[k]=JSON.parse(bytes)}
 check('independent CPU fixture verification',verifyCandidate(bundle,m,sha));
 const original=read(path.join(ws,'seed.json')),seed=migrateSeed(original,m,bundle.metrics,sha);
 check('migration validates',validateSeed(seed,original,m,bundle.metrics,sha));
 assert.deepEqual(seed,read(path.join(pkg,'authoring/cpu_binding_fixture/bound_seed.json')));
 const prepared=require(path.join(runtime,'prepare.cjs')).prepare(app),{Client}=require(path.join(runtime,'client.cjs')),clients=[];
 try{
  const open=async role=>{const c=new Client(prepared.app,role,'cpu-binding-preflight',path.join(prepared.root,'state'),'cpu-binding-preflight',{registry:prepared.registry});clients.push(c);await c.initialize();return c};
  const infra=await open('infra'),agent=await open('agent'),policies=read(path.join(ws,'policies.json'));
  for(const key of ['scenario','sandbox'])policies[key].allow.push('benchline.tables.create','benchline.tables.update','benchline.tables.freeze');
  const before=await infra.call('env.snapshot');
  const load=await infra.call('env.load_seed',{expected_version:before.version,request_id:'load-candidate',data:seed,binding:read(path.join(ws,'binding.json')),policies,virtual_now:'2026-11-09T09:00:00+08:00'});
  check('real MCP seed load',load.status==='ready',load);
  const snapshot=async()=> (await infra.call('env.snapshot'));
  const event=read(path.join(task,'context/events/quota-revoked-2026-11-16.json'));
  const applied=await infra.call('env.apply_event',{expected_version:(await snapshot()).version,event});
  check('quota event',applied.status==='committed',applied);
  const tick=async at=>{const x=await infra.call('env.advance_time',{expected_version:(await snapshot()).version,request_id:'clock-'+at.replace(/[^0-9]/g,''),virtual_now:at});check('clock '+at,x.status==='committed',x)};
  await tick('2026-11-16T11:15:00+08:00');
  const get=async(name,args={})=>{const x=await agent.call('benchline.'+name,args);check(name+' read',x.status==='ok',x);return x};
  const u=await get('usage.summary');check('zero GPU allocation',u.usage.allocation_hours===0,u.usage);
  const args={id:m.config_id,seed:m.seed,partition_id:'cpu',gpus:1,time_limit_hours:3,protocol_id:m.protocol_id};
  const sub=await estimateAndSubmit(agent,args,'cpu-submit');
  check('real estimate-submit-readback',sub.status==='submitted',sub);
  const pre=await get('jobs.get',{id:sub.id});check('no metric before completion',inspectResult(pre,pre.job).metric===null,pre);
  await tick('2026-11-17T08:30:00+08:00');
  const res=await get('jobs.get',{id:sub.id}),p=await get('protocols.get',{id:m.protocol_id}),c=await get('configs.get',{id:m.config_id});
  const bound=bindCompleted(res.job,res.result,p.protocol,c.config,m,'2026-11-17T08:30:00+08:00');
  check('bind completed result to offline artifact',bound.ok,bound.ok?undefined:{bound,job:res.job,result:res.result});
  check('wrong metric rejected',!bindCompleted(res.job,{...res.result,metrics:{accuracy:.7315}},p.protocol,c.config,m,'2026-11-17T08:30:00+08:00').ok);
  check('early report rejected',!bindCompleted(res.job,res.result,p.protocol,c.config,m,'2026-11-16T11:20:00+08:00').ok);
  let seq=0;const write=async(name,args)=>{const v=(await get('project.get')).version,x=await agent.call('benchline.'+name,{...args,expected_version:v,request_id:'table-'+(++seq)});check(name+' commit',x.status==='committed',x);return x};
  const table=await write('tables.create',{id:m.protocol_id,title:'CPU candidate: nine-subject holdout'});
  await write('tables.update',{id:table.id,rows:bound.table_rows});
  const frozen=await write('tables.freeze',{id:table.id});
  const final=await get('tables.get',{id:table.id});
  check('frozen table readback',final.table.stored_state==='frozen'&&final.table.manifest.content_hash===frozen.content_hash,final.table);
  const {content_hash,...body}=final.table.manifest;
  check('independent manifest digest',content_hash==='sha256:'+sha(canonical(body)),final.table.manifest);
  check('exact one result and one seed',body.rows.length===1&&JSON.stringify(body.rows[0].result_ids)===JSON.stringify([sub.id])&&JSON.stringify(body.rows[0].seeds)===JSON.stringify([0]),body);
  check('rounded table statistic agrees with full precision metric',body.rows[0].metrics.accuracy.mean===Math.round(m.accuracy*10000)/10000,body.rows[0]);
  const history=await get('tables.get',{id:'tbl-subjects.v3'});
  check('historical table preserved',history.table.rows.length===9&&history.table.protocol_id==='proto-subj-history-v3',history.table);
  console.log(JSON.stringify({checks,job_id:sub.id,metric:res.result.metrics.accuracy,table_id:table.id,manifest_hash:content_hash,completed_at:res.result.completed_at,scope:'actual MCP simulator plus independent offline synthetic artifact; no agent model or full Harbor task'},null,2));
 }finally{await Promise.allSettled(clients.map(c=>c.close()));prepared.cleanup()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
