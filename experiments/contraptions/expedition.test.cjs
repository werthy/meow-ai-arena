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
    const dummy=I.plans.hull('闲置木块',kit.materials[0],0.5,0.25,0.5);
    assert.equal((await I.run(dummy,id,quick)).result.ok,false,'idle block succeeds');
    assert.ok(I.presets[id].length);
    const start=I.sample(id);
    const result=await I.run(start,id,quick);
    assert.equal(result.result.ok,false,'starting drawing already completes the standard challenge');
    assert.equal(result.practice,false);
    for (const [i,o] of I.presets[id].entries()) {
      const label=id+' '+o.title;
      const count=Math.round((o.max-o.min)/o.step);
      assert.ok(count>0&&count<10000&&Math.abs(o.min+count*o.step-o.max)<1e-6,label);
      for (const level of [-1,0,1]) {
        const key=label+' '+level;
        assert.deepEqual(I.sample(id,i,o.start,level),I.sample(id,i,o.start),key+' changes the drawing on its own');
        // Check every selectable notch, including changes in shape and material.
        for (let j=0;j<=count;j++) I.validate(I.sample(id,i,+(o.min+j*o.step).toFixed(5),level),kit);
        for (const value of [o.start,o.solutions[level+1]]) {
          const j=(value-o.min)/o.step;
          assert.ok(j>=-1e-6&&j<=count+1e-6&&Math.abs(j-Math.round(j))<1e-6,key+' cannot be dialled in');
        }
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
test('course restrictions work equally on imports and prebuilt drawings, and label all overrides',async()=>{
  const d=I.example('lift'),rule=I.sites.lift.kit;
  d.parts.forEach(p=>p.at[1]++);
  d.links.forEach(l=>l.p[1]++);
  assert.throws(()=>I.parse(JSON.stringify(d),rule),/初始高度/);
  await assert.rejects(I.run(d,'lift'),/初始高度/);
  assert.ok((await I.run(d,'lift',{...quick,free:true})).practice);
  assert.ok((await I.run(d,'lift',{...quick,rule:{limits:{height:2}}})).practice);
  await assert.rejects(I.run(I.example('turn'),'feet'),/轮对/);
  await assert.rejects(I.run(I.example('hover'),'marble'),/风扇/);
  assert.equal(I.validate(I.example('marble'),I.sites.marble.kit)>0,true);
});
test('the pressure plate needs actual contact at the exit, not just at the start',async()=>{
  const a=await I.run(I.sample('plate'),'plate');
  const b=await I.run(I.example('plate'),'plate');
  assert.ok(a.meters.some(m=>m.down)&&!a.meters.at(-1).down);
  assert.ok(!a.result.ok&&b.result.ok&&b.result.passed);
  assert.ok(b.meters[b.events.find(e=>e.type==='win').tick].down);
  assert.ok(b.events.find(e=>e.type==='release').step<b.result.step);
});
test('the shock limit belongs to the glass, not to the vehicle',async()=>{
  const slow=await I.run(I.sample('glass'),'glass'),fast=await I.run(I.example('glass'),'glass');
  assert.ok(slow.result.cracked&&!slow.result.ok);
  assert.ok(fast.result.ok&&!fast.result.cracked);
  assert.ok(slow.result.shock>fast.result.shock);
  assert.equal(slow.events.filter(e=>e.type==='crack').length,1);
  assert.ok(fast.meters.every(m=>!m.cracked));
});
test('a disintegrated ramp still has working collision surfaces',async()=>{
  const r=await I.run(I.example('marble',1),'marble',{level:1});
  assert.ok(r.result.ok);
  assert.ok(r.result.breaks.every(n=>n>0&&n<r.result.step));
  assert.ok(r.result.breaks[0]<r.events.find(e=>e.type==='point').step);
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
