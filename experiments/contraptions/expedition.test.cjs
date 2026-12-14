'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const quick={record:false};
const summary=r=>[r.result,...r.events];
test('each course starts empty, offers a real tuning problem and has a legal working example at every setting',async t=>{
  for (const site of I.levels) await t.test(site.id,async()=>{
    const {id,kit}=site;
    assert.equal(site.variants.length,3);
    assert.equal((await I.run(null,id,quick)).result.ok,false);
    assert.ok(I.presets[id].length);
    const start=I.sample(id);
    const result=await I.run(start,id,quick);
    assert.equal(result.result.ok,false,'starting drawing already completes the standard challenge');
    assert.equal(result.practice,false);
    for (const [i,o] of I.presets[id].entries()) {
      const label=id+' '+o.title;
      for (const n of [o.min,o.max,o.start]) I.validate(I.sample(id,i,n),kit);
      for (const level of [-1,0,1]) {
        const key=label+' '+level;
        const d=I.example(id,level,i),before=JSON.stringify(d);
        const r=await I.run(I.parse(before,kit),id,{...quick,level});
        assert.equal(r.result.ok,true,key);
        assert.equal(r.events.filter(e=>e.type==='win').length,1,key);
        assert.equal(r.events.find(e=>e.type==='win').step,r.result.step,key);
        assert.equal(JSON.stringify(r.design),before,'solver changed the drawing');
        assert.equal(r.practice,false);
        assert.equal(r.frames,null);
        assert.ok(Number.isFinite(r.mass));
      }
    }
  });
});
test('a bottom impact can solve the dive without any release mechanism',async()=>{
  const d=I.example('dive');
  assert.equal(d.links.length,1);
  assert.equal(d.links[0].kind,'bolt');
  const r=await I.run(d,'dive'),control=await I.run(d,'dive',{unbreakable:true});
  assert.equal(control.result.passed,true);
  assert.equal(control.result.ok,false);
  assert.ok(control.practice);
  const snap=r.events.find(e=>e.type==='break');
  assert.ok(snap.step<r.result.step&&snap.load>=1);
  assert.equal(r.result.ok,true);
  assert.deepEqual(summary(r),summary(await I.run(d,'dive',quick)));
  assert.ok(r.frames[(snap.tick-1)*r.stride+8]<-4.79);
  assert.equal(r.loads[snap.tick],-1);
  assert.equal((await I.run(I.example('dive',0,1),'dive')).events.some(e=>e.type==='release'),true);
});
test('a one-degree change in cross-current can decide delivery',async()=>{
  const a=await I.run(I.sample('strait',0,-29),'strait',quick);
  const b=await I.run(I.sample('strait',0,-30),'strait',quick);
  assert.ok(!a.result.ok&&b.result.ok);
  assert.ok(Math.abs(b.result.offset)<0.3);
});
test('flight needs thrust, landing may lose both wings and replay order stays stable',async()=>{
  for (const id of ['hover','rings','land']) {
    const d=I.example(id),r=await I.run(d,id);
    assert.equal((await I.run(d,id,{...quick,powered:false})).result.ok,false);
    assert.deepEqual(summary(r),summary(await I.run(d,id,quick)));
    assert.equal(r.ticks+1,r.meters.length);
    for (const [values,k] of [[r.frames,r.stride],[r.signals,r.drives.length],[r.loads,d.links.length]]) {
      assert.equal(values.length,(r.ticks+1)*k);
      assert.ok(values.every(Number.isFinite));
    }
    if (id==='land') assert.equal(r.result.breaks.filter(n=>n&&n<r.result.step).length,2);
  }
});
