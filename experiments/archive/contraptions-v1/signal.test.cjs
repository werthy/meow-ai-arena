'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const replay=(id,d,options={})=>I.run(d,id,options);
test('an overshoot disqualifies the return, not a clean reversal',async()=>{
  const late=await replay('home',I.sample('home',0,2.3));
  assert.ok(late.result.miss&&late.result.reached&&!late.result.ok);
  assert.ok(late.frames[late.ticks*late.stride]<0);
  for (const i of [0,1]) {
    const r=await replay('home',I.example('home',0,i));
    const flip=r.events.find(e=>e.signal===-1);
    assert.ok(r.frames[r.stride*flip.tick]<r.result.far-0.7);
    assert.ok(r.result.far>=7&&r.result.far<=8.6);
    assert.equal(r.events.at(-1).title,'回到起点');
  }
});
test('two pressure plates admit both connected and autonomous solutions',async()=>{
  const cars=await replay('split',I.example('split'));
  const arms=await replay('split',I.example('split',0,1));
  assert.ok(cars.result.ok&&arms.result.ok);
  assert.ok(cars.result.breaks[0]>0&&arms.result.breaks.every(x=>x===null));
  assert.ok(cars.result.held>0.85&&arms.result.held>7);
  const fast=await replay('split',I.sample('split',0,10));
  assert.ok(!fast.result.ok&&fast.result.held>0.5&&fast.result.held<0.85);
  assert.ok(fast.meters.some(m=>m.lamps.west&&m.lamps.east));
  const stalled=I.example('split');
  for (const a of stalled.axles) if (a.on==='东车') a.speed=0;
  const half=await replay('split',stalled);
  assert.ok(!half.result.ok&&half.meters.some(m=>m.lamps.west)&&!half.meters.some(m=>m.lamps.east));
});
test('a single lift held at the top does not count as repeated travel',async()=>{
  const d=I.example('pulse',1);
  const r=await replay('pulse',d,{level:1});
  assert.equal(r.result.count,3);
  assert.deepEqual(r.events.filter(e=>e.type==='point').map(e=>e.title.includes('高灯')),[true,false,true,false,true,false]);
  for (const l of d.links) delete l.control;
  const stuck=await replay('pulse',d,{level:1});
  assert.ok(!stuck.result.ok&&stuck.result.count===0&&stuck.result.high>3.5);
});
test('when the star must stay parked, an overloaded joint can deliver the bell with no release',async()=>{
  const d=I.example('relay',0,1),r=await replay('relay',d);
  assert.ok(r.result.ok&&r.result.free&&r.result.far< -2.5);
  assert.equal(r.events.filter(e=>e.type==='break'&&e.step<r.result.step).length,2);
  assert.ok(!r.events.some(e=>e.type==='release'));
  assert.ok(!(await replay('relay',d,{unbreakable:true})).result.ok);
  const harder=I.sample('relay',1,I.materialKeys.indexOf('iron'));
  const locked=await replay('relay',harder);
  assert.ok(!locked.result.ok&&locked.result.breaks.every(n=>n===null));
  const wrong=structuredClone(d);
  wrong.parts.reverse();
  const lost=await replay('relay',wrong);
  assert.ok(lost.result.lost&&!lost.result.ok);
  const wedge=await replay('relay',I.sample('relay'));
  assert.ok(!wedge.result.ok&&wedge.result.blocked);
});
