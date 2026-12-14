'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const W=require('./workshop/fixtures.js');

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
