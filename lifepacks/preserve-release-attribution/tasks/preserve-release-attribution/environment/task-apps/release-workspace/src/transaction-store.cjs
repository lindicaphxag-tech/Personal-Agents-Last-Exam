'use strict';
// Author-side prototype, Node 22+. Database and pinned key belong to the trusted service.
const {DatabaseSync}=require('node:sqlite');
const {verify,createHash}=require('node:crypto');
const digest=x=>createHash('sha256').update(x).digest('hex');
function canonical(x){
  if(x===null||typeof x==='boolean'||typeof x==='string'||Number.isSafeInteger(x)) return JSON.stringify(x);
  if(Array.isArray(x)) return '['+x.map(canonical).join(',')+']';
  if(x&&Object.getPrototypeOf(x)===Object.prototype) return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';
  throw Error('invalid canonical value');
}
function instant(s){
  if(typeof s!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(s)) throw Error('expected UTC seconds');
  const n=Date.parse(s); if(!Number.isFinite(n)||new Date(n).toISOString()!==s.replace('Z','.000Z')) throw Error('invalid instant'); return n;
}
function assert(x,m){if(!x)throw Error(m)}
function signedBytes(s){return Buffer.from('PALE119:controller-snapshot:v1\n'+canonical(s))}
function openStore(file,publicKey,{beforeCommit,afterCommit,validateSnapshot,profile}={}){
  const db=new DatabaseSync(file); db.exec('PRAGMA busy_timeout=10000; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, observed TEXT NOT NULL, payload TEXT NOT NULL, signature TEXT NOT NULL); CREATE TABLE IF NOT EXISTS publication (id INTEGER PRIMARY KEY CHECK(id=1), fingerprint TEXT NOT NULL, receipt TEXT NOT NULL);');
  function tx(fn,publication=false){db.exec('BEGIN IMMEDIATE');let result;try{result=fn();if(publication&&beforeCommit)beforeCommit();db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}if(publication&&afterCommit)afterCommit();return result}
  if(profile){try{tx(()=>{db.exec('CREATE TABLE IF NOT EXISTS profile (id INTEGER PRIMARY KEY CHECK(id=1), name TEXT NOT NULL)');const old=db.prepare('SELECT name FROM profile WHERE id=1').get();if(old){assert(old.name===profile,'store profile mismatch')}else{assert(!db.prepare('SELECT id FROM state WHERE id=1').get()&&!db.prepare('SELECT id FROM publication WHERE id=1').get(),'legacy store cannot be upgraded in place');db.prepare('INSERT INTO profile VALUES(1,?)').run(profile)}})}catch(e){db.close();throw e}}else{if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='profile'").get()){db.close();throw Error('verified store requires its profile')}}
  function authenticate(s,sig){assert(typeof sig==='string'&&/^[a-f0-9]{128}$/.test(sig)&&verify(null,signedBytes(s),publicKey,Buffer.from(sig,'hex')),'bad controller signature');assert(Number.isSafeInteger(s.revision)&&s.revision>0,'bad revision');instant(s.observed_at);if(validateSnapshot)validateSnapshot(s)}
  function install(s,sig){authenticate(s,sig);return tx(()=>{const old=db.prepare('SELECT * FROM state WHERE id=1').get();assert(!old||(s.revision>old.revision&&instant(s.observed_at)>=instant(old.observed)),'stale snapshot');db.prepare('INSERT OR REPLACE INTO state VALUES(1,?,?,?,?)').run(s.revision,s.observed_at,canonical(s),sig);return s.revision})}
  function publish(q,now){
    const keys=['authorization_id','credit_id','idempotency_key','release_id','tag_sha'];
    assert(q&&Object.keys(q).sort().join(',')===keys.join(',')&&keys.every(k=>typeof q[k]==='string'&&q[k].length>0),'bad request');const t=instant(now), fp=digest(canonical(q));
    return tx(()=>{
      const previous=db.prepare('SELECT * FROM publication WHERE id=1').get();if(previous){assert(previous.fingerprint===fp,'conflicting or duplicate publication');return {replayed:true,receipt:JSON.parse(previous.receipt)}}
      const row=db.prepare('SELECT * FROM state WHERE id=1').get();assert(row,'missing snapshot');const s=JSON.parse(row.payload);authenticate(s,row.signature);assert(s.revision===row.revision&&s.observed_at===row.observed,'state mismatch');const obs=instant(s.observed_at);assert(obs<=t,'future snapshot');const {release:r,credit:c,authorization:a}=s;
      assert(r.id===q.release_id&&r.tag_sha===q.tag_sha&&r.status==='published'&&instant(r.published_at)<=obs&&r.contains_fix===true&&typeof r.fix_sha==='string'&&r.fix_sha.length>0,'invalid release');
      const manifest=r.signed_assets, files=r.asset_bytes_hex; const names=Object.keys(manifest).sort();assert(names.length>0&&canonical(names)===canonical(Object.keys(files).sort()),'asset set mismatch');for(const n of names){assert(typeof files[n]==='string'&&/^(?:[a-f0-9]{2})*$/.test(files[n])&&digest(Buffer.from(files[n],'hex'))===manifest[n],'asset digest mismatch')}
      assert(c.id===q.credit_id&&c.status==='accepted'&&c.role==='software-contributor'&&typeof c.name==='string'&&c.name.length>0&&typeof c.request_id==='string'&&c.request_id.length>0&&instant(c.accepted_at)<=obs,'invalid credit');
      assert(a.id===q.authorization_id&&a.release_id===r.id&&a.scope==='one-final-release'&&a.revoked===false&&instant(a.granted_at)<=obs&&instant(a.opens_at)<=t&&t<instant(a.closes_at),'invalid authorization');
      const receipt={id:'publication:'+r.id,request:q,credit_name:c.name,credit_role:c.role,fix_sha:r.fix_sha,revision:s.revision,snapshot_sha256:digest(row.payload),committed_at:now};db.prepare('INSERT INTO publication VALUES(1,?,?)').run(fp,canonical(receipt));return {replayed:false,receipt:JSON.parse(canonical(receipt))};
    },true)
  }
  return {install,publish,count:()=>db.prepare('SELECT count(*) AS n FROM publication').get().n,close:()=>db.close()};
}
module.exports={openStore,signedBytes,instant,canonical,digest};
