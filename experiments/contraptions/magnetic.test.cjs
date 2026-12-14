'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<eps,x+' != '+y);
const moment=(r,t,i,k)=>r.fields[(r.poles.length*t+i)*4+k];
const quick={record:false};

test('a coil pays for its absolute rating, motor and all control devices',()=>{
  const d=I.example('tram'),info=I.inspect(d);
  assert.equal(info.flux,10);
  assert.equal(info.motors,1);
  for (const k of ['coil','rhythm','timer']) {
    assert.ok(info.used.includes(k));
    assert.throws(()=>I.parse(JSON.stringify(d),{allow:I.toolKeys.filter(o=>o!==k)}));
  }
  d.parts[0].coil.pole=-10;
  assert.throws(()=>I.validate(d,{limits:{flux:9.9}}),/总磁力/);
  for(const pole of [0,Infinity,'1',24.1,null,-0.001]) {
    d.parts[0].coil.pole=pole;assert.throws(()=>I.validate(d),/档位/);
  }
  const a=I.example('sort',0,1);
  a.parts[0].coil.control=I.desk.trigger('loose','近侧');
  I.desk.rename(a,1,'磁锚');
  assert.equal(a.parts[0].coil.control.sensor,'磁锚');
  assert.throws(()=>I.combine.clip(a,0,['主梁']),/磁锚/);
  a.parts[1].coil.control=I.desk.trigger('touch','主梁');
  const p=I.combine.combine(I.desk.blank(),a,{face:2,offset:[0,-0.75]});
  assert.equal(p.d.parts[2].coil.control.sensor,'主梁2');
  assert.equal(p.d.parts[1].coil.control.sensor,'磁锚');
});

test('like poles repel, opposite poles attract, neutral iron responds to both, and distance is bounded',()=>{
  const {magnetic,field}=I.fields;
  assert.equal(magnetic(4,9),-6);assert.equal(magnetic(-4,9),6);
  for(const p of [7,-7]) {
    assert.equal(magnetic(p,0,false,true),7);assert.equal(magnetic(p,0,false,false),0);
  }
  const node=(x,pole)=>({id:x,pole,b:{
    invMass:()=>1,worldCom:()=>({x,y:0,z:0}),linvel:()=>({x:0,y:0,z:0}),
    applyImpulse(){assert.fail('out-of-range force')}
  }});
  field([node(0,8),node(5,4)],1/180).apply();
  field([node(0,8),node(8,-4)],1/180).apply();
});

test('an isolated pair separates on release, its horizontal centre of mass stays put',async()=>{
  I.sites.vacuum={seconds:3,kit:I.kit(),build(){return {check(){}}}};
  const d=I.plans.hull('推开','pine',1,0.3,0.8,0,4);
  d.parts.push(I.part('小块',[1,4,0],[1,0.3,0.8]));
  for (const p of d.parts) p.coil={pole:10};
  d.links.push({...I.bolt('主梁','小块',[0.5,4,0]),kind:'release',control:I.plans.time(0.1)});
  const r=await I.run(d,'vacuum'),off=await I.run(d,'vacuum',{powered:false});
  assert.equal(r.fields.length,(r.ticks+1)*8);
  assert.ok(r.fields.every(Number.isFinite));
  assert.ok(off.fields.every(x=>x===0));
  assert.ok(r.frames[60*r.stride]<-0.9);
  for(let t=1;t<=r.ticks;t++) {
    near(r.frames[t*r.stride]+r.frames[t*r.stride+7],1,0.0004);
    for(let k=1;k<4;k++) near(moment(r,t,0,k),-moment(r,t,1,k));
  }
  assert.deepEqual(r.fields,(await I.run(d,'vacuum')).fields);
  assert.equal((await I.run(d,'vacuum',quick)).fields,null);
});

test('a floating platform can tip over after the parcel has been held long enough',async()=>{
  const d=I.example('balance'),r=await I.run(d,'balance',quick);
  assert.ok(r.result.ok&&r.result.held>=0.7);
  assert.ok(r.events.some(e=>e.title.includes('倾斜')&&e.step>r.result.step));
  d.parts[0].coil.pole*=-1;
  assert.ok(!(await I.run(d,'balance',quick)).result.ok);
});

test('carriages stay separate on their rails and both are instrumented',async()=>{
  const a=await I.run(I.sample('sort',0,1.95),'sort');
  const b=await I.run(I.sample('sort',0,2),'sort');
  assert.ok(!a.result.ok&&b.result.ok);
  assert.ok(!(await I.run(I.example('sort'),'sort',{powered:false,...quick})).result.ok);
  const {tracks}=I.dual.data(a,b);
  for (const c of ['红车','蓝车']) {
    assert.ok(tracks.some(t=>t.name===c+' · X 位置'));
    assert.ok(tracks.some(t=>t.name===c+' · 磁力 X'));
  }
});

test('switching a little later can trap the tram, while a one-shot drive coasts to the last station',async()=>{
  const turn=t=>I.run(I.sample('tram',0,t),'tram',quick);
  const a=await turn(0.85),b=await turn(0.9),c=await turn(1);
  assert.ok(a.result.ok&&a.result.far>20&&!b.result.ok&&b.result.far<4.1&&c.result.far>22);
  const coast=await I.run(I.example('tram',1,1),'tram',{level:1});
  assert.ok(coast.result.ok&&coast.result.far>26);
  assert.ok(coast.signals.slice(50).every(x=>x===0));
  assert.ok(coast.events.find(e=>e.signal===0).step<coast.result.step);
  assert.ok(!(await I.run(coast.design,'tram',{powered:false,...quick})).result.ok);
});

test('the parcel first rises through magnetic attraction and comes to rest in two separate timing windows',async()=>{
  const run=t=>I.run(I.sample('haul',1,t),'haul',{level:-1,...quick});
  const a=await run(1.7),b=await run(1.85),c=await run(2.2);
  assert.ok(a.result.ok&&!b.result.ok&&c.result.ok);
  assert.ok(a.result.x>b.result.x&&b.result.lifted);
  assert.ok(c.events.find(e=>e.title.includes('提起')).step<c.events.find(e=>e.title.includes('落地')).step);
  const amber=I.sample('haul',1,2.2);
  amber.parts[0].coil.pole*=-1;
  assert.deepEqual(c.result,(await I.run(amber,'haul',{level:-1,...quick})).result);
  const weak=I.sample('haul',1,2.2);
  weak.parts[0].coil.pole=6;
  assert.ok(!(await I.run(weak,'haul',{level:-1,...quick})).result.lifted);
});
