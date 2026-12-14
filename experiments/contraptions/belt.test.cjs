'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const {part,plans:{hull}}=I;
function rotor(ratio=-1,torque=4,speed=4,m='pine'){
 const d=hull('标架','beech',4.4,1.6,1.2,-.48);
 for(const i of [0,1]){
 const x=i?.98:-1.94,id=i?'黄臂':'蓝臂';
 d.parts.push(part(id,[x,1.3,.78],[1.36,.24,.36],m));
 d.links.push({a:'主梁',b:id,p:[x,1.3,.6],kind:'pin',speed:i?0:speed,limits:null,...(i&&ratio?{belt:{from:'蓝臂',ratio,torque}}:{})})
 }
 return d;
}
I.sites.rig={id:'rig',kit:I.kit(),seconds:4,build(e){e.floor(-5,5);return {check(){}}}};

test('both shafts need pins on the same carrier, counted as one motor and one optional belt',()=>{
  const start=rotor(),info=I.inspect(start);
  assert.equal(info.belts,1);
  assert.equal(info.motors,1);
  I.validate(start,{allow:['pin','belt'],limits:{motors:1,belts:1}});
  assert.throws(()=>I.validate(start,{allow:['pin']}),/传动带/);
  assert.throws(()=>I.validate(start,{limits:{belts:0}}),/传动带/);
  for (const change of [l=>l.belt.from='不存在',l=>l.belt.from=l.b,l=>l.belt.torque=35,
    l=>l.belt.torque=0,l=>l.belt.ratio=-4.01,l=>l.belt.ratio=0.24,l=>l.belt.noise=true,
    l=>l.speed=0.1,l=>l.control=I.plans.time(1),l=>l.kind='bolt']) {
    const d=rotor();change(d.links[1]);
    assert.throws(()=>I.parse(JSON.stringify(d)));
  }
  const d=rotor();d.parts[2].at[2]=-.78;d.parts[2].at[0]=-1.86;
  d.links[1].p=[-1.86,1.3,-.6];
  assert.throws(()=>I.validate(d),/间距/);
});

test('ratios are relative to the carrier and transmit rotation in either direction',async()=>{
  for (const ratio of [-2,-1,.5,2]) {
    const r=await I.run(rotor(ratio),'rig'),[a,b]=r.transfers.slice(-4);
    assert.deepEqual(r.belts,[1]);
    assert.ok(Math.abs(a-4)<.002);
    assert.ok(Math.abs(b-4*ratio)<.002);
    assert.ok(r.result.belts[0].peak<=4);
    assert.ok(r.transfers.every(Number.isFinite));
  }
  const free=await I.run(rotor(),'rig',{powered:false});
  assert.ok(Math.abs(free.transfers.at(-3))<.005);
  const d=rotor(-1,6,0);
  d.parts[2].at[0]+=.49; // Weight on the output back-drives the input.
  const r=await I.run(d,'rig',{powered:false});
  assert.equal(I.inspect(d).motors,0);
  assert.ok(r.transfers[120]>3&&r.transfers[121]<-3);
});

test('a jammed output slows the input, or slips at the selected torque',async()=>{
  const jam=async(t,record=true)=>{
    const d=rotor(-2,t,1.45);
    d.links[1].limits=[-0.52,0.52];
    return I.run(d,'rig',{record});
  };
  const locked=await jam(24),slip=await jam(2);
  assert.ok(Math.abs(locked.transfers.at(-4))<.01);
  assert.ok(Math.abs(locked.transfers.at(-3))<.01);
  assert.equal(locked.result.belts[0].slipStep,null);
  assert.ok(Math.abs(slip.transfers.at(-4)-.95)<.01&&Math.abs(slip.transfers.at(-3))<.01);
  // Check actual orientation, not only the velocity reported by the solver.
  // The driver sees 1.45 rad/s minus the twofold 2 Nm load / its 8 gain.
  const angle=(r,t,i)=>{
    const q=t*r.stride+i*7;
    return 2*Math.atan2(r.frames[q+5],r.frames[q+6]);
  };
  for (const r of [locked,slip]) for (const [k,body] of [1,2].entries()) {
    let total=0;
    for (let t=121;t<=240;t++) total+=r.transfers[t*4+k]/r.fps;
    const movement=i=>angle(r,240,i)-angle(r,120,i);
    assert.ok(Math.abs(total-(movement(body)-movement(0)))<.001);
    if (r===locked) assert.ok(Math.abs(movement(body))<.002);
  }
  assert.ok(slip.result.belts[0].longest>600);
  assert.equal(slip.result.belts[0].peak,2);
  assert.equal(slip.events.find(e=>e.type==='slip').step,slip.result.belts[0].slipStep);
  const quick=await jam(2,false);
  assert.equal(quick.transfers,null);
  assert.deepEqual(quick.result,slip.result);
  assert.deepEqual(quick.events,slip.events);
});

test('copying, clipping, renaming, splitting or removing a belt source preserves valid references',()=>{
  const D=I.desk,d=rotor();
  D.rename(d,1,'主轴');
  assert.equal(d.links[1].belt.from,'主轴');
  assert.throws(()=>I.combine.clip(d,0,['主梁','黄臂']),/主轴/);
  const host=D.blank();D.rename(host,0,'主轴');
  const a=I.combine.combine(host,d,{face:2,flipX:true});
  assert.equal(a.d.links[2].belt.from,a.d.links[1].b);
  assert.notEqual(a.d.links[2].belt.from,'主轴');
  assert.equal(a.d.links[1].speed,-4);
  assert.equal(a.d.links[2].belt.ratio,-1);
  assert.throws(()=>D.split(d,0,'bolt',I.kit()),/传动带/);
  D.mirror(d,2);
  assert.equal(I.inspect(d).belts,2);
  D.remove(d,'parts',1);
  assert.equal(I.inspect(d).belts,0);
  const b=rotor();
  b.parts[1].at[0]-=.3;
  D.split(b,1,'bolt',I.kit());
  assert.equal(b.links[1].belt.from,b.parts[3].id);
  I.validate(b);
  D.convert(b,0,'bolt',I.kit());
  assert.equal(I.inspect(b).belts,0);
});

test('multiple passive belts sharing a tiny shaft cannot spin up from numerical noise',async()=>{
  for (const ratio of [-1,4]) {
    const d=hull('轻轴排','beech',5.4,1.5,1,-.4);
    for (let i=0;i<19;i++) {
      const x=-2.92+i*.28,b='p'+i;
      d.parts.push(part(b,[x,1,.57],[.14,.14,.14],'cork'));
      d.links.push({a:'主梁',b,p:[x,1,.5],kind:'pin',speed:0,limits:null,
        ...i?{belt:{from:'p0',ratio,torque:2}}:{}});
    }
    const r=await I.run(d,'rig');
    assert.ok(r.transfers.every(x=>Math.abs(x)<.005));
    assert.equal(r.result.belts.length,18);
    assert.ok(r.result.belts.every(b=>b.total===0));
  }
});

test('two editable arms share a single motor, with velocity and torque traces in the notebook',async()=>{
  const {d}=I.combine.combine(I.desk.blank(),I.pieces.belt.d);
  assert.equal(I.inspect(d).belts,1);
  assert.equal(I.inspect(d).motors,1);
  const a=await I.run(d,'rig'),b=await I.run(d,'rig',{powered:false});
  const trace=I.dual.data(a,b).tracks.filter(s=>s.kind==='belt');
  assert.equal(trace.length,4);
  for (const [i,s] of trace.entries()) for (const tick of [0,1,120,a.ticks]) {
    assert.equal(s.left(tick),a.transfers[tick*4+i]);
    assert.equal(s.right(tick),b.transfers[tick*4+i]);
  }
});
