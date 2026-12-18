'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
function bench(damping=0) {
  return I.plans.plan('平衡试块',[
    I.part('顶板',[0,0.42,0],[1.6,0.26,1.2],'pine'),
    I.part('脚',[0,0.15,0],[1.55,0.28,1.35],'pine')
  ],[{kind:'shock',a:'脚',b:'顶板',p:[0,0.29,0],travel:1,stiffness:60,damping}]);
}
const run=(d,options={})=>I.run(d,'home',{free:true,...options});
test('preloaded guides pay for their initial energy, not a motor, and accept no clock or speed',()=>{
  const d=bench(),l=d.links[0];
  const info=I.inspect(d);
  assert.deepEqual(info.used,['shock']);
  assert.equal(info.motors,0);
  assert.equal(info.energy,30);
  assert.equal(I.stored(l,0.5),7.5);
  assert.equal(I.stored(l,1.01),0);
  const parse=()=>I.parse(JSON.stringify(d));
  assert.equal(I.validate(parse(),{allow:['shock'],limits:{motors:0,energy:30}}),info.mass);
  assert.throws(()=>I.validate(d,{limits:{energy:29.99}}),/初始弹性势能/);
  assert.throws(()=>I.validate(d,{allow:['spring','slider']}),/弹簧轨/);
  for (const [key,value] of Object.entries({travel:3.01,stiffness:0,damping:-1,control:{},speed:0,q:[0,0.29,0]})) {
    const rejected=bench();
    rejected.links[0][key]=value;
    assert.throws(()=>I.validate(rejected));
  }
  const p=I.pieces.stilt;
  const built=I.combine.combine(I.desk.blank(),p.d,{face:p.face,rule:{limits:{energy:27}}});
  assert.ok(built.warnings.some(w=>w.includes('初始弹性势能')));
  assert.equal(built.info.energy,28);
});
test('cutting electricity keeps a passive spring alive, higher damping reduces the jump',async()=>{
  const r=await run(bench()),s=await run(bench(),{powered:false});
  const middle=await run(bench(2)),damped=await run(bench(8));
  assert.deepEqual(r.result,s.result);
  assert.deepEqual(r.frames,s.frames);
  assert.deepEqual(r.drives,[]);
  assert.ok(r.result.high>middle.result.high&&middle.result.high>damped.result.high);
  assert.ok(r.result.high>2.8&&damped.result.high<1.4);
  for (const a of [r,middle,damped]) {
    assert.ok(a.lengths.every(x=>x>=0&&x<=1.01));
    assert.ok(a.lengths[0]<1e-5);
    assert.ok(a.lengths[30]>0.93);
    const deflection=1-a.lengths.at(-1);
    assert.ok(Math.abs(deflection-I.boardMass(a.design.parts[0])*9.81/60)<0.004);
    assert.deepEqual(a.result,(await run(a.design,{record:false})).result);
  }
  const {tracks}=I.dual.data(r,damped);
  const energy=tracks.find(v=>v.kind==='energy'),stroke=tracks.find(v=>v.kind==='compression');
  assert.ok(Math.abs(energy.left(0)-30)<1e-4);
  assert.ok(energy.left(10)<0.001&&energy.right(10)>1);
  assert.ok(stroke.left(10)<stroke.right(10));
  assert.equal(tracks.some(v=>v.kind==='load'),false);
});
test('a freely extending shock cannot move its own centre of mass through the air',async()=>{
  const d=bench();
  for (const p of d.parts) p.at[1]+=4;
  d.links[0].p[1]+=4;
  const r=await run(d);
  const heights=d.parts.map((_,i)=>t=>r.frames[t*r.stride+7*i+1]);
  const masses=d.parts.map(I.boardMass);
  const height=t=>heights.reduce((sum,f,i)=>sum+f(t)*masses[i],0)/(masses[0]+masses[1]);
  for (const t of [4,10,20,30]) {
    assert.ok(Math.abs(height(t)-(height(0)-4.905*(t/r.fps)**2))<0.01);
  }
  assert.ok(r.lengths[30]>0.98);
});
