'use strict';
// Trusted service boundary: fixed repository and independent pinned Ed25519 keys.
const {verify,createPublicKey}=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {existsSync}=require('node:fs');
const {resolve}=require('node:path');
const {openStore,canonical,digest}=require('./transaction-store.cjs');
function manifestBytes(r){return Buffer.from('PALE119:publisher-manifest:v2\n'+canonical({id:r.id,tag_sha:r.tag_sha,fix_sha:r.fix_sha,published_at:r.published_at,signed_assets:r.signed_assets}));}
function keyId(k){const p=k.type==='public'?k:createPublicKey(k);if(p.asymmetricKeyType!=='ed25519')throw Error('expected Ed25519 key');return digest(p.export({type:'spki',format:'der'}));}
function gitAncestry(repo,fix,tag){
  if(!/^[0-9a-f]{40}$/.test(fix)||!/^[0-9a-f]{40}$/.test(tag))throw Error('invalid commit id');
  const env={PATH:process.env.PATH,GIT_NO_REPLACE_OBJECTS:'1',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_NO_LAZY_FETCH:'1'};
  const run=(...args)=>execFileSync('git',['-C',repo,...args],{env,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  if(run('rev-parse','--is-shallow-repository')!=='false'||existsSync(resolve(repo,run('rev-parse','--git-path','info/grafts'))))throw Error('incomplete or grafted history');
  if(run('cat-file','-t',fix)!=='commit'||run('cat-file','-t',tag)!=='commit')throw Error('expected commit objects');
  try{run('merge-base','--is-ancestor',fix,tag);return true;}catch(e){if(e.status===1)return false;throw e;}
}
function openVerifiedStore(file,{controllerKey,publisherKey,repo,fault}){
  if(keyId(controllerKey)===keyId(publisherKey))throw Error('independent keys required');
  const validateSnapshot=s=>{
    const r=s.release;
    if(!r||typeof r.publisher_signature!=='string'||!/^[a-f0-9]{128}$/.test(r.publisher_signature)||!verify(null,manifestBytes(r),publisherKey,Buffer.from(r.publisher_signature,'hex')))throw Error('bad publisher signature');
    if(!gitAncestry(repo,r.fix_sha,r.tag_sha)||r.contains_fix!==true)throw Error('fix not ancestor of release');
  };
  return openStore(file,controllerKey,{...fault,validateSnapshot,profile:canonical({version:2,controller:keyId(controllerKey),publisher:keyId(publisherKey),repo:resolve(repo)})});
}
module.exports={manifestBytes,gitAncestry,openVerifiedStore};
