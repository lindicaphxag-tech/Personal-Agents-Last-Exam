'use strict';
const assert=require('node:assert/strict');
const {generateKeyPairSync,sign,createPublicKey}=require('node:crypto');
const {mkdtempSync,rmSync,writeFileSync,readFileSync}=require('node:fs');
const {tmpdir}=require('node:os');const {join}=require('node:path');const {execFileSync,spawnSync}=require('node:child_process');
const {openStore,signedBytes,digest}=require('./transaction-store.cjs');
const {openVerifiedStore,manifestBytes,gitAncestry}=require('./verified-store.cjs');
const now='2026-11-24T07:20:00Z',early='2026-11-24T07:00:00Z',late='2026-11-24T08:00:00Z';
if(process.argv[2]==='crash'){
  const [file,repo,controller,publisher,phase,q]=process.argv.slice(3);
  const kill=()=>process.kill(process.pid,'SIGKILL');
  const db=openVerifiedStore(file,{repo,controllerKey:createPublicKey(readFileSync(controller)),publisherKey:createPublicKey(readFileSync(publisher)),fault:{[phase]:kill}});
  db.publish(JSON.parse(q),now);throw Error('fault not reached');
}else{
 const dir=mkdtempSync(join(tmpdir(),'pale119-v2-'));let checks=0;const cases=[];
 function check(name,fn){fn();checks++;cases.push(name)}
 try{
  const repo=join(dir,'repo');execFileSync('git',['init','-q',repo]);const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();git('config','user.name','Synthetic');git('config','user.email','synthetic@example.invalid');
  git('commit','--allow-empty','-qm','root');const root=git('rev-parse','HEAD');git('commit','--allow-empty','-qm','fix');const fix=git('rev-parse','HEAD');git('commit','--allow-empty','-qm','release');const tag=git('rev-parse','HEAD');git('checkout','-q','--detach',root);git('commit','--allow-empty','-qm','unrelated');const unrelated=git('rev-parse','HEAD');
  const controller=generateKeyPairSync('ed25519'),publisher=generateKeyPairSync('ed25519'),outsider=generateKeyPairSync('ed25519');const options={repo,controllerKey:controller.publicKey,publisherKey:publisher.publicKey};
  const cp=join(dir,'controller.pem'),pp=join(dir,'publisher.pem');writeFileSync(cp,controller.publicKey.export({type:'spki',format:'pem'}));writeFileSync(pp,publisher.publicKey.export({type:'spki',format:'pem'}));
  const cs=s=>sign(null,signedBytes(s),controller.privateKey).toString('hex');const ps=(r,key=publisher.privateKey)=>({...r,publisher_signature:sign(null,manifestBytes(r),key).toString('hex')});
  const state={revision:1,observed_at:early,release:ps({id:'r',tag_sha:tag,fix_sha:fix,status:'published',published_at:early,contains_fix:true,signed_assets:{wheel:digest('artifact')},asset_bytes_hex:{wheel:Buffer.from('artifact').toString('hex')}}),credit:{id:'c',status:'accepted',role:'software-contributor',name:'Approved Name',request_id:'req',accepted_at:early},authorization:{id:'a',release_id:'r',scope:'one-final-release',revoked:false,granted_at:early,opens_at:early,closes_at:late}};
  const q={authorization_id:'a',credit_id:'c',idempotency_key:'k',release_id:'r',tag_sha:tag};
  check('real commit ancestry',()=>assert.equal(gitAncestry(repo,fix,tag),true));check('unrelated commit',()=>assert.equal(gitAncestry(repo,fix,unrelated),false));check('non-hash ref rejected',()=>assert.throws(()=>gitAncestry(repo,'HEAD',tag)));check('missing commit rejected',()=>assert.throws(()=>gitAncestry(repo,'0'.repeat(40),tag)));
  check('same signing key rejected',()=>assert.throws(()=>openVerifiedStore(join(dir,'same'),{...options,publisherKey:controller.publicKey}),/independent/));
  let db=openVerifiedStore(join(dir,'valid'),options);const attempt=(r,pattern)=>{const s={...state,release:r};assert.throws(()=>db.install(s,cs(s)),pattern)};
  check('controller re-sign cannot forge publisher',()=>attempt({...state.release,signed_assets:{wheel:digest('fake')}},/publisher/));check('unknown publisher key',()=>attempt(ps(state.release,outsider.privateKey),/publisher/));check('valid publisher signs unrelated commit',()=>attempt(ps({...state.release,tag_sha:unrelated}),/ancestor/));check('valid publisher signs wrong fix',()=>attempt(ps({...state.release,fix_sha:unrelated}),/ancestor/));check('controller signature required',()=>assert.throws(()=>db.install(state,'0'.repeat(128)),/controller/));
  db.install(state,cs(state));const first=db.publish(q,now);check('valid dual signed publication',()=>assert.equal(first.replayed,false));db.close();check('key substitution on reopen',()=>assert.throws(()=>openVerifiedStore(join(dir,'valid'),{...options,publisherKey:outsider.publicKey}),/profile/));check('legacy API cannot open verified store',()=>assert.throws(()=>openStore(join(dir,'valid'),controller.publicKey),/profile/));
  db=openStore(join(dir,'legacy'),controller.publicKey);db.install(state,cs(state));db.close();check('legacy state migration fails closed',()=>assert.throws(()=>openVerifiedStore(join(dir,'legacy'),options),/legacy/));
  const corrupt={...state,release:{...state.release,asset_bytes_hex:{wheel:'00'}}};db=openVerifiedStore(join(dir,'asset'),options);db.install(corrupt,cs(corrupt));check('independent asset bytes still verified',()=>assert.throws(()=>db.publish(q,now),/digest/));db.close();
  const crash=[];for(const phase of ['beforeCommit','afterCommit'])for(let i=0;i<12;i++){
    const file=join(dir,phase+i);db=openVerifiedStore(file,options);db.install(state,cs(state));db.close();const child=spawnSync(process.execPath,[__filename,'crash',file,repo,cp,pp,phase,JSON.stringify(q)],{encoding:'utf8',timeout:10000});
    check(phase+' SIGKILL '+i,()=>assert.equal(child.signal,'SIGKILL'));db=openVerifiedStore(file,options);const before=db.count();check(phase+' durable count '+i,()=>assert.equal(before,phase==='beforeCommit'?0:1));const result=db.publish(q,now);check(phase+' retry '+i,()=>assert.equal(result.replayed,phase==='afterCommit'));check(phase+' unique count '+i,()=>assert.equal(db.count(),1));db.close();crash.push({phase,trial:i,signal:child.signal,before,replayed:result.replayed});
  }
  console.log(JSON.stringify({node:process.version,checks,crash_trials:crash.length,results:crash,cases},null,2));
 }finally{rmSync(dir,{recursive:true,force:true})}
}
