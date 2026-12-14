'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const {hull,time,when,fan,wheels}=I.plans;
I.sites.runway={kit:I.kit(),seconds:7,build(e){e.floor(-45,50);return {check(){}}}};
const run=(d,opts={})=>I.run(d,'runway',opts);
const pos=(r,i=0,k=0,t=r.ticks)=>r.frames[t*r.stride+i*7+k];
const beat=(pattern,beat,duration=0,delay=0)=>({...time(delay,duration),pattern,beat});
const cart=control=>wheels(hull('邮车','pine',2.6,0.36,1,0,0.58),[-0.9,0.9],0.51,0.5,9,control);

test('the timer, sensor and beat controls can each be restricted, also on import',()=>{
  const d=cart({...when('loose','主梁',0.3),pattern:'turn',beat:0.55});
  const json=JSON.stringify(d);
  for (const k of ['timer','switch','rhythm']) {
    assert.throws(()=>I.parse(json,{allow:I.toolKeys.filter(id=>id!==k)}));
  }
  assert.deepEqual(I.parse(json),d);
  for (const c of [{beat:0.3},{beat:0,pattern:'turn'},{pattern:'cycle'},{beat:0.3,pattern:'other'},
    {beat:0.19,pattern:'pulse'},{beat:12.01,pattern:'turn'}]) {
    assert.throws(()=>I.validate(cart({...time(),...c})),/节拍/);
  }
  const release=I.example('plate');
  release.links[0].control=beat('cycle',0.6);
  assert.throws(()=>I.validate(release),/一次性/);
});
test('oscillation, single reversal and pauses all start at the delayed sensor edge',()=>{
  for (const [pattern,states] of [['turn',[1,-1,-1,-1]],['cycle',[1,-1,1,-1]],['pulse',[1,0,1,0]]]) {
    const clock=I.command({...when('loose','侧梁',0.1,0.8),pattern,beat:0.2},180);
    for (let i=0;i<185;i++) {
      const signal=clock(i,(type,id)=>type==='loose'&&id==='侧梁'&&(i===7||i===180));
      assert.equal(signal,states[Math.floor((i-25)/36)]??0);
    }
  }
});

test('idle axles stay nearly at rest across sizes without pinning the cart in place',async()=>{
  for (const r of [0.23,0.33,0.5,0.73,1.25]) {
    const d=wheels(hull('原地','pine',3.6,0.4,1,0,r+0.06),[-1.3,1.3],r+0.01,r,0);
    const idle=await run(d);
    for (let t=0;t<=idle.ticks;t++) assert.ok(Math.abs(pos(idle,0,0,t))<0.055);
  }
  const cruise=await run(cart(time(0,1)));
  assert.equal(cruise.signals[120*2],0);
  assert.ok(pos(cruise)>17&&pos(cruise,0,0,60)<2.5);
});
test('parts can escape, start their own motors one step later and leave the star parked',async()=>{
  const d=I.sample('plate',0,0.45);
  d.parts.reverse();
  d.axles.forEach(a=>a.control=when('loose','主梁'));
  const r=await run(d),cut=r.events.find(e=>e.type==='release');
  assert.ok(cut);
  for (const e of r.events.filter(e=>e.type==='power')) assert.equal(e.step,cut.step+1);
  assert.ok(r.result.far<-2.1&&pos(r,1)>24);
  const off=await run(d,{powered:false});
  assert.deepEqual(off.result.breaks,[null]);
  assert.ok(!off.signals.some(Boolean)&&pos(off,1)<0.01);
  const tie={kind:'rope',a:'主梁',b:'车尾',p:[0,0.62,0],q:[-2.2,0.32,0],slack:3};
  d.links.push(tie);
  const connected=await run(d);
  assert.ok(connected.result.breaks[0]&&!connected.result.breaks[1]);
  assert.ok(pos(connected,1)<0.02);
});
test('reversing an axle or fan changes force and leaves inertia intact',async()=>{
  const d=cart(beat('turn',2));
  const r=await run(d);
  assert.equal(r.signals[120*2],1);
  assert.equal(r.signals[121*2],-1);
  assert.ok(pos(r,0,0,150)>pos(r,0,0,120)+1);
  assert.ok(pos(r)<-8);
  const reverse=r.events.filter(e=>e.signal<0);
  assert.deepEqual(reverse.map(e=>e.step),[361,361]);
  assert.deepEqual(r.events,(await run(d,{record:false})).events);
  const z=fan(hull('风车','wax',2.6,0.36,1,0,0.21),4,90,undefined,beat('turn',1.5));
  const s=await run(z);
  assert.ok(pos(s,0,0,170)>7&&pos(s)<-20);
});
test('reversed rails retract and a winch pays out without feeding endless cable',async()=>{
  const d=I.sample('lift',0,1.5);
  for (const l of d.links) l.control=beat('cycle',1.3);
  const r=await run(d);
  for (const t of [72,216]) assert.ok(pos(r,2,1,t)>3.6);
  for (const t of [144,288]) assert.ok(pos(r,2,1,t)<0.82);
  const m=I.sample('well',1,2.5);
  m.links.forEach(l=>{if(l.kind==='winch') l.control=beat('cycle',2)});
  const s=await run(m);
  assert.ok(pos(s,0,1,120)>2.5&&pos(s,0,1,240)<0.25&&pos(s,0,1,360)>2.5);
  for (const [i,l] of m.links.entries()) if (l.kind==='winch') {
    const initial=I.length(l.p,l.q)+l.slack;
    for(let t=0;t<=s.ticks;t++) {
      const len=s.lengths[t*m.links.length+i];
      assert.ok(len<=initial+0.00001&&len>=initial-l.travel-0.00001);
    }
  }
});
