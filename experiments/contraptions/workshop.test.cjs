'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const W=require('./workshop/assembly.js');
const A=W.assembly;
const {trial}=require('./workshop/trial.cjs');

test('a horizontal cantilever carries its weight and the moment about its support',async()=>{
  const R=StreetKit.freshPhysics();
  await R.init();
  const world=new R.World({x:0,y:-9.81,z:0});
  try {
    world.timestep=1/W.hz;
    function beam(x,w,base) {
      const desc=base?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic();
      const b=world.createRigidBody(desc.setTranslation(x,0,0).setCanSleep(false));
      world.createCollider(R.ColliderDesc.cuboid(w/2,0.2,0.4).setDensity(1).setCollisionGroups(0),b);
      return W.node(b,W.part(base?'anchor':'lever',[x,0,0],[w,0.4,0.8]));
    }
    const a=beam(-0.5,1,true),b=beam(1.25,2.5,false);
    const f=W.fastening(W.bolt('anchor','lever',[0,0,0]),a,b,1/W.hz);
    for (let i=0;i<2*W.hz;i++) {
      W.solve([a,b],[f]);
      world.step();
    }
    const weight=0.4*0.8*2.5*9.81;
    assert.ok(Math.abs(f.force-weight)<0.02);
    assert.ok(Math.abs(f.torque-1.25*weight)<0.02);
  } finally {world.free()}
});

test('drawings need valid attachments, distinct blocks and room for their wheels',()=>{
  const d=W.arch();
  assert.deepEqual(W.parse(JSON.stringify(d)),d);
  assert.ok(W.validate(W.arch({leg:'iron'}))>W.validate(W.arch({leg:'pine'})));
  function invalid(change) {
    const c=structuredClone(d);
    change(c);
    assert.throws(()=>W.validate(c));
  }
  invalid(c=>c.links=[]);
  invalid(c=>c.parts[1].at[1]-=0.1);
  invalid(c=>c.links[0].p[0]+=1);
  invalid(c=>c.axles[0].radius=0.6);
  invalid(c=>c.axles[0].at=c.axles[1].at);
  invalid(c=>c.parts[0].material='constructor');
  invalid(c=>c.parts[0].size[0]=Infinity);
  invalid(c=>c.onCrash='break');
  invalid(c=>c.links.push(c.links[0]));
});

test('a strut can cost a win and a broken rod is still a moving solid',async()=>{
  const a=await W.run(W.arch(),'bell');
  assert.deepEqual(a.events.map(e=>e.type),['ring','gate','break','win']);
  const b=await W.run(W.arch({brace:true}),'bell');
  assert.deepEqual(b.events.map(e=>e.type),['ring','gate']);
  assert.ok(b.result.maxima.every(x=>x<1));
  const t=a.events.find(e=>e.type==='break').tick;
  assert.ok(a.loads[t-1]>=0&&a.loads[t]===-1);
  const end=a.ticks*a.stride;
  assert.ok(a.frames[end+7]>10 && a.frames[end+8]>0.78 && a.frames[end+8]<1.01);
  const locked=await W.run(a.design,'bell',{unbreakable:true});
  assert.equal(locked.result.ok,false);
  assert.ok(locked.result.maxima[0]>1);
  // Same physics up to fracture. A future outcome cannot affect the run-up.
  const start=(t-1)*a.stride;
  assert.deepEqual(a.frames.slice(start,t*a.stride),locked.frames.slice(start,t*a.stride));
});

test('a passive pivot has no script and moving just one spring eye changes the outcome',async()=>{
  const low=await W.run(W.reed(1),'bell');
  const high=await W.run(W.reed(1.1),'bell');
  const veryHigh=await W.run(W.reed(2.9),'bell');
  assert.equal(low.result.ring,null);
  assert.ok(low.result.maxX>10);
  assert.equal(high.result.ok,true);
  assert.ok(high.result.breaks.every(t=>t===null));
  assert.ok(veryHigh.result.ring&&veryHigh.result.gate&&!veryHigh.result.ok);
  const again=await W.run(W.parse(JSON.stringify(high.design)),'bell');
  assert.deepEqual(high.frames,again.frames);
  assert.deepEqual(high.loads,again.loads);
  assert.deepEqual(high.events,again.events);
});

test('the bell does not swing on its own and idle beams stay together',async()=>{
  for (const d of [null,W.arch(),W.reed()]) {
    const r=await W.run(d,'bell',{powered:false,record:false});
    assert.equal(r.result.ok,false);
    assert.ok(r.result.maxX<0.02&&r.result.travel<0.01);
    assert.equal(r.events.length,0);
  }
});

test('both halves of a broken vehicle keep moving and the parcel can still arrive',async()=>{
  const d=W.post();
  const r=await W.run(d,'mail');
  const lock=await W.run(d,'mail',{unbreakable:true});
  assert.deepEqual(r.events.map(e=>e.type),['board','break','land','win']);
  assert.ok(r.result.high>0.06&&r.result.low< -0.06);
  const t=3.5*r.fps;
  assert.ok(r.frames[t*r.stride+7]-r.frames[t*r.stride]>5);
  assert.ok(r.result.tilt>Math.PI*0.95);
  assert.ok(!lock.result.ok&&lock.result.far>15.1);
  assert.equal(r.events[0].step,lock.events[0].step);
  assert.equal((await W.run(W.post({split:false}),'mail')).result.ok,false);
});

test('both a powered four-bar and a gravity-driven one can keep the lantern up',async()=>{
  assert.ok((await W.run(W.lift(),'lantern')).result.ok);
  assert.equal((await W.run(W.lift(),'lantern',{powered:false})).result.reach,null);
  assert.equal((await W.run(W.lift(3),'lantern')).result.ok,false);
  const a=await W.run(W.scale(),'lantern',{powered:false});
  const b=await W.run(W.scale(0.7),'lantern',{powered:false});
  assert.ok(a.result.ok&&a.result.endHold>=1);
  assert.ok(!b.result.ok&&b.result.longest>=1&&b.result.endHold===0);
  assert.ok(b.result.reach<a.result.reach);
  assert.equal(b.result.breaks.filter(Boolean).length,2);
});

test('there is no compulsory chassis or axle and a wheel-free walker climbs',async()=>{
  const d=W.walker();
  assert.equal(d.axles.length,0);
  assert.ok((await W.run(d,'stairs')).result.ok);
  assert.equal((await W.run(d,'stairs',{powered:false})).result.ok,false);
  const spun=await W.run(W.designs.beech,'stairs');
  assert.equal(spun.result.breaks.filter(Boolean).length,4);
  assert.equal(spun.result.ok,true);
  assert.equal((await W.run(W.designs.pine,'stairs')).result.ok,false);
});

test('unoccupied courses cannot award a win',async()=>{
  for (const site of Object.keys(W.courses)) {
    const r=await W.run(null,site,{record:false});
    assert.equal(r.result.ok,false);
  }
});

test('one strut helps the offset lamp but hinders the car under the bell',async()=>{
  for (const shift of [-0.4,0.4]) {
    for (const tied of [false,true]) {
      const options={shift,record:false};
      assert.equal((await W.run(W.scale(0.6,tied),'lantern',options)).result.ok,tied);
      assert.equal((await W.run(W.arch({brace:tied}),'bell',options)).result.ok,!tied);
    }
  }
});

test('the visual building operations can reproduce the bell car from an empty beam',async()=>{
  const d=A.blank();
  A.newAxle(d,0);
  A.newAxle(d,0);
  A.newPart(d,0,2);
  A.resize(d,1,1,2.4);
  d.parts[1].material='beech';
  A.slide(d,1,[0.65,0.2,0]);
  assert.deepEqual(d.parts[1].at,[0.65,1.92,0]);
  assert.deepEqual(d.links[0].p,[0.65,0.72,0]);
  const rebuilt=await W.run(W.parse(JSON.stringify(d)),'bell');
  const fixture=await W.run(W.arch(),'bell');
  assert.deepEqual(rebuilt.frames,fixture.frames);
  assert.deepEqual(rebuilt.result,fixture.result);
});

test('moving an attachment keeps wheel centres and spring eyes on the correct beams',()=>{
  const d=W.reed();
  A.slide(d,1,[-0.25,0.4,0]);
  assert.deepEqual(d.links[1].q,[0.4,1.1,0]);
  assert.deepEqual(d.links[0].p,[0.24,0.72,0]);
  A.moveEye(d,1,'q',[0.4,8,0]);
  assert.deepEqual(d.links[1].q,[0.4,3.12,0]);
  A.slide(d,0,[0.5,0.1,0]);
  assert.deepEqual(d.links[1].q,[0.9,3.22,0]);
  assert.deepEqual(d.axles[0].at,[-0.44,0.53]);
  W.validate(d);
  A.kind(d,0,'bolt');
  A.kind(d,1,'strut');
  W.validate(d);
  A.erase(d,'parts',1);
  assert.equal(d.links.length,0);
  W.validate(d);
  assert.throws(()=>A.erase(d,'parts',0));
});

test('CLI evaluates data only and agrees with replay event steps',async()=>{
  const d=W.post();
  const {scores}=await trial(JSON.stringify(d),'mail');
  const displayed=await W.run(d,'mail');
  assert.deepEqual(scores[0].events,displayed.events);
  assert.deepEqual(scores[0].result,displayed.result);
  await assert.rejects(trial('{"program":"start"}','all'));
  await assert.rejects(trial(JSON.stringify(d),'toString'));
});

test('the unjointed mail board can deliver by sliding as well as the split car',async()=>{
  const a=await W.run(W.designs.rail,'mail');
  const b=await W.run(W.designs.parcel,'mail');
  assert.ok(a.result.ok&&b.result.ok);
  assert.equal(a.design.links.length,0);
  assert.equal(a.design.axles.length,4);
  // As the board slows at the stop, its free parcel overtakes the front.
  const offset=2.5*a.fps*a.stride;
  const box=a.shapes.find(o=>o.kind==='mail').id;
  assert.ok(a.frames[offset+box*7]-a.frames[offset]>a.design.parts[0].size[0]/2);
  assert.equal(a.events.find(e=>e.type==='land').step,b.events.find(e=>e.type==='land').step);
});
