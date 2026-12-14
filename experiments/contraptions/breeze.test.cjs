'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const {hull}=I.plans;
const quick={record:false};
const flat=(rig,material='pine',y=4.6)=>{
  const d=hull('试板',material,3,0.16,2,0,y);
  if (rig) d.parts[0].rig=rig;
  return d;
};
I.sites.tunnel={seconds:4,kit:I.kit(),build(e){
  e.floor(-12,12);return {check(){}};
}};
const fall=d=>I.run(d,'tunnel',{powered:false});
const y=(r,t)=>r.frames[r.stride*t+1];
const near=(x,z)=>assert.ok(Math.abs(x-z)<0.0001);

test('rig options have distinct orientation and cannot escape a course budget on import',()=>{
  const d=flat('sail');
  assert.equal(I.inspect(d).cloth,6);
  assert.deepEqual(I.face(d.parts[0]).n,[0,1,0]);
  assert.throws(()=>I.validate(d,{allow:['gas']}),/风帆/);
  assert.throws(()=>I.parse(JSON.stringify(d),{limits:{cloth:5.99}}),/帆面积/);
  const p=d.parts[0];
  p.shape='fall';
  const face=I.face(p);
  assert.ok(face.n[0]>0&&face.n[1]>0);
  near(face.area,2*Math.hypot(3,0.16));
  p.rig='gas';
  assert.throws(()=>I.validate(d),/方梁/);
  delete p.shape;
  assert.throws(()=>I.validate(d,{limits:{lift:0.1}}),/气囊浮力/);
  near(I.inspect(d).lift,0.6*3*0.16*2);
  p.rig='constructor';
  assert.throws(()=>I.validate(d),/附件/);
  assert.throws(()=>I.yard.normalize({...I.yard.patterns.harbor(),breeze:-10}),/风速/);
});

test('still air slows a falling flat sail; gas lift and material weight are separate',async()=>{
  const plain=await fall(flat()),sail=await fall(flat('sail'));
  assert.ok(y(plain,60)<0.2&&y(sail,60)>3);
  assert.equal(plain.pressure,null);
  assert.ok(sail.pressure[181]>0);
  assert.equal(sail.pressure.length,(sail.ticks+1)*3);
  assert.ok(sail.pressure.every(Number.isFinite));
  const gas=await fall(flat('gas','cork',0.3));
  const heavy=await fall(flat('gas','pine',0.3));
  assert.ok(y(gas,100)>2.5&&y(heavy,100)<0.1);
  assert.equal(gas.drives.length,0);
});

test('a passive tether must stay moored and sails can capsize without any motor',async()=>{
  const lamp=I.example('moor');
  const r=await I.run(lamp,'moor',{powered:false});
  assert.ok(r.result.ok&&r.meters.at(-1).detail.includes('已接地'));
  lamp.parts[1].material='cork';
  const lighter=await I.run(lamp,'moor',quick);
  assert.ok(!lighter.result.ok);
  const boat=I.example('sail'),s=await I.run(boat,'sail',{powered:false});
  assert.ok(s.result.ok&&s.rigs.length===1);
  delete boat.parts[1].rig;
  assert.ok(!(await I.run(boat,'sail',quick)).result.ok);
  const tall=await I.run(I.sample('sail',0,3),'sail',quick);
  assert.ok(!tall.result.ok&&tall.result.lean>90);
});
test('a larger pad can spill the cargo and repeated landings still require continuous rest',async()=>{
  const p=await I.run(I.sample('canopy',1,1.7),'canopy',quick);
  const spill=await I.run(I.sample('canopy',1,1.8),'canopy',quick);
  assert.ok(p.result.ok&&p.result.shock<1);
  assert.ok(spill.result.cracked&&!spill.result.ok&&spill.result.shock>4);
  const flight=h=>I.run(I.sample('airpost',1,h),'airpost',{level:1,powered:false});
  const a=await flight(1.34),b=await flight(1.36),c=await flight(1.38);
  assert.ok(!a.result.ok&&b.result.ok&&!c.result.ok);
  assert.ok(c.result.held>0.3&&c.result.held<0.6);
  assert.ok(b.events.some(e=>e.title==='越过小岛'&&e.step>b.result.step));
  assert.deepEqual((await flight(1.36)).pressure,b.pressure);
  const first=I.example('airpost');
  assert.ok(!(await I.run(first,'airpost',{powered:false})).result.ok);
});

test('removing the low gate exposes a new failure at the floating bridge',async()=>{
  const track=I.yard.patterns.harbor(),ship=I.sample('sail',0,1.5);
  const run=opts=>I.run(ship,'studio',{track,...quick,...opts});
  const r=await run();
  assert.deepEqual(r.events.map(e=>e.type),['point','break','point']);
  assert.match(r.events[0].title,/限高门/);
  assert.ok(!r.result.ok&&(await run({unbreakable:true})).result.ok);
  track.sections[0].value=3;
  const next=await run();
  assert.match(next.events[0].title,/浮桥/);
  assert.ok(!next.result.ok&&next.events[1].type==='break');
  track.sections[1]=I.yard.tile('path',3);
  assert.ok((await run()).result.ok);
});
