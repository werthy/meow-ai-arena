'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const B=require('../rounds/workshop/bench.cjs');
const K=require('../rounds/workshop/kit.cjs');
const L=require('../rounds/songwan/ledger.cjs');

test('standalone workshop has the real simulator, no designs, exact first-round verdict and a first-pass lock',async t=>{
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'bay-open-'));
  t.after(()=>tmp.remove());
  const dir=path.join(tmp.path,'kit');
  const hash=K.kit(dir);
  assert.throws(()=>K.kit(dir),/拒绝覆盖/);
  const manifest=fs.readFileSync(path.join(dir,'SHA256SUMS'),'utf8');
  assert.doesNotMatch(manifest,/entries|tests|archive|records|models|\.local|RESULTS/);
  const sim=require(path.join(dir,'sim.cjs'));
  const a=L.read().find(g=>g.task==='bell'&&g.seat==='astra63').attempts[0];
  const task='bell';
  assert.throws(()=>sim.parse(task,{...a.entry,script:'left=window()'}));
  assert.throws(()=>sim.status('../test'));
  assert.deepEqual(sim.history(task),[]);
  const bad=await sim.trial(task,{...a.entry,heading:33});
  assert.ok(bad.record.error);
  assert.equal(bad.state.valid,0);
  const {record,run,state}=await sim.trial(task,{...a.entry,plan:'响'.repeat(121)});
  assert.equal(record.entry.plan.length,120);
  assert.equal(record.proposal.plan.length,121);
  assert.equal(record.digest,a.digest);
  assert.deepEqual(record.score,a.score);
  assert.equal(run.frames.length,2701*run.stride);
  assert.deepEqual(state,{valid:1,errors:1,won:true,closed:true});
  await assert.rejects(()=>sim.trial(task,a.entry),/已结算/);
  assert.equal(sim.status('mill').closed,false);
  assert.equal(K.kit(dir,true),hash);
  fs.appendFileSync(path.join(dir,'sim.cjs'),' ');
  assert.throws(()=>K.kit(dir,true),/已变化/);
});

test('only complete delivery ends the trial early. Failed drawings have a separate limit',()=>{
  const partial=Array.from({length:35},()=>({task:'timber',score:{points:2}}));
  assert.equal(B.state(partial).closed,false);
  assert.equal(B.state([...partial,partial[0]]).closed,true);
  assert.equal(B.state([...partial,{task:'timber',score:{points:3}}]).won,true);
  assert.equal(B.state(Array(24).fill({error:'bad'})).closed,true);
});
