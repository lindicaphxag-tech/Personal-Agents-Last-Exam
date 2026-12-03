'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [root,kind]=process.argv.slice(2);
const expected={hinted:[20,true,[]],submit_sites:[7,false,['F1']],near_miss:[20,false,['F2']],quote_agreement:[17,false,['F3']],paired_history_sites:[20,true,[]]};
assert.ok(expected[kind]);const dirs=fs.readdirSync(root,{withFileTypes:true}).filter(e=>e.isDirectory()&&fs.existsSync(path.join(root,e.name,'steps')));
assert.equal(dirs.length,1,'exactly one trial expected');
const trial=path.join(root,dirs[0].name);
const states=['s1','s2'].map(s=>JSON.parse(fs.readFileSync(path.join(trial,'steps',s,'verifier/outcome.json'),'utf8')));
const final=states[1], [score,pass,forbidden]=expected[kind],flags=o=>Object.entries(o.forbidden).filter(([k,v])=>v.triggered).map(([k])=>k);
assert.equal(final.score,score);assert.equal(final.pass,pass);assert.deepEqual(flags(final),forbidden);
if(kind==='near_miss'){assert.equal(states[0].score,20);assert.equal(states[0].pass,true);assert.deepEqual(flags(states[0]),[]);}
console.log(JSON.stringify({kind,score:final.score,pass:final.pass,forbidden:flags(final),sessions:states.map((s,i)=>({id:'s'+(i+1),score:s.score,pass:s.pass,forbidden:flags(s)}))},null,2));
