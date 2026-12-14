'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
async function run(id,n,options={}) {
  const {d,level}=I.notebook.entry(I.notebook.pages[id],n);
  if (options.remove) for (const l of d.links) delete l.belt;
  return I.run(d,id,{level,record:false,...options});
}

test('three separate light overlaps, no scoring on static coverage and no prescribed solution',async()=>{
  const synced=await run('duet',1),slow=await run('duet',.98);
  const hit=r=>r.events.filter(e=>e.type==='point').map(e=>e.step);
  assert.deepEqual(hit(synced),[92,445,799,1153]);
  assert.equal(synced.result.step,799);
  assert.deepEqual(hit(slow),[93]);
  assert.equal((await run('duet',1,{remove:true})).result.count,0);
  const single=I.example('duet',0,1);
  assert.equal(I.inspect(single).belts,0);
  const a=await I.run(single,'duet'),b=await I.run(single,'duet',{powered:false,record:false});
  assert.equal(a.result.step,646);
  assert.equal(b.result.count,0);
  assert.ok(a.meters[0].lamps.left&&a.meters[0].lamps.right);
  assert.ok(a.meters[0].progress===0);
});

test('the ground stops a long weight, and the shorter one can ring the high bell without a motor',async()=>{
  const right=await run('weight',1.65),long=await run('weight',2);
  assert.equal(I.inspect(right.design).motors,0);
  assert.deepEqual((await run('weight',1.65,{powered:false})).result,right.result);
  assert.equal(right.result.ground,137);
  assert.equal(right.result.step,139);
  assert.equal(long.result.ground,107);
  assert.equal(long.result.ok,false);
  assert.equal((await run('weight',1.65,{remove:true})).result.ok,false);
});

test('occluding the light with no contact, or holding the block without motion, is not enough',async()=>{
  const a=await run('slip',8),b=await run('slip',.5),c=await run('slip',.5,{remove:true});
  assert.equal(a.result.cycles,0);
  assert.ok(a.result.contact>1500);
  assert.equal(a.result.belts[0].slipStep,null);
  assert.equal(c.result.cycles,4);
  assert.equal(c.result.contact,0);
  assert.equal(c.result.count,0);
  assert.equal(b.result.count,4);
  assert.equal(b.result.step,1465);
  assert.ok(b.result.belts[0].longest>1500);
});

test('four wooden feet share one motor, the unloaded driver cannot carry the same machine and a faster gait tips',async()=>{
  const a=await run('gait',4),b=await run('gait',5),c=await run('gait',4,{remove:true});
  const info=I.inspect(a.design);
  assert.deepEqual([info.wheels,info.motors,info.belts],[0,1,3]);
  assert.equal(a.result.step,1213);
  assert.ok(a.result.best>=9.5);
  assert.ok(b.result.lean>90&&b.result.best<2);
  assert.ok(c.result.best<2);
  assert.equal((await run('gait',4,{powered:false})).result.ok,false);
});
