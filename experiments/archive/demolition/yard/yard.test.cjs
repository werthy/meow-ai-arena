'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const Y=require('./node.cjs');
require('./plans.js');require('./preview.js');
test('a stationary site cannot pass any task, and untouched stores remain stable',async()=>{
  for(let i=0;i<3;i++){
    const {result}=await Y.simulate(i,{devices:[]});
    assert.equal(result.pass,false);
    assert.equal(result.damage.length,0);
    if(i===2)assert(result.crossed&&result.percent===0);
  }
});
test('invalid paths cannot start inside a building or pass through the floor',async()=>{
  await assert.rejects(Y.simulate(0,Y.design([Y.rail(6,3,0,-3.5)])),/重叠/);
  assert.throws(()=>Y.validate(Y.design([Y.plate(3,8,[[0,0,1,0]])])),/超界/);
  assert.throws(()=>Y.validate(Y.design([Y.wall(4,-8,5,1.1)])),/限速/);
  assert.throws(()=>Y.validate(Y.design([],Y.spin(.4,1))),/档位/);
});
test('timing variants keep price, geometry, key positions and initial layout unchanged',()=>{
  for(const [level,items] of Y.examples.entries())for(const [i,[,base]] of items.entries()){
    const original=structuredClone(base),{plan}=Y.retime(level,i);
    assert.deepEqual(base,original);
    assert.equal(Y.validate(base),Y.validate(plan));
    assert.deepEqual(Y.trial(level,plan).preview(0),Y.trial(level,base).preview(0));
    assert.notDeepEqual(plan,base);
    if(Y.timings[level][i].scale){
      plan.devices[0].path.forEach((point,j)=>{point[0]=base.devices[0].path[j][0]});
    }else plan.pulse.at=base.pulse.at;
    assert.deepEqual(plan,base);
  }
});
test('low pieces in the missing corner do not count, and cargo follows ship coordinates',()=>{
  const p={w:2,h:.2,d:2};
  assert.equal(Y.inZone(p,[8,1,3,0,0,0,1]),false);
  assert.equal(Y.inZone(p,[8,1,6,0,0,0,1]),true);
  assert.equal(Y.inZone(p,[8,3,6,.70710678,0,0,.70710678]),false);
  const hull=[5,1,8,0,0,Math.SQRT1_2,Math.SQRT1_2];
  assert(Y.onboard([4,1,8],hull));
  assert(!Y.onboard([6,1,8],hull));
});
for(const [index,examples] of Y.examples.entries())test(Y.lots[index].title+' / blind rehearsal and replay',async()=>{
  const outcomes=[];
  for(const [name,plan] of examples){
    const t=Y.trial(index,plan),r=await Y.simulate(index,plan,true);
    assert.equal(r.frames.length,Y.hz*Y.end+1);
    assert.deepEqual((await Y.simulate(index,plan)).result,r.result);
    for(const k of [0,135,270,394,531,720]){
      const ghost=t.preview(k/Y.hz);
      assert.deepEqual(ghost.slice(0,t.parts.length),t.preview(0).slice(0,t.parts.length));
      for(let j=t.parts.length;j<t.parts.length+plan.devices.length;j++){
        assert(ghost[j].every((n,l)=>Math.abs(n-r.frames[k][j][l])<.00001));
      }
    }
    const j=r.result;
    console.log(index+14,name,j.pass,j.percent,j.damage.length,j.cost,j.gap??j.maxTilt??'');
    assert.equal(new Set(j.damage.map(x=>x.id)).size,j.damage.length);
    assert(j.percent>=0&&j.percent<=100);
    if(index===1){
      assert.equal(j.landed,j.gap===0);
      if(!j.landed)assert(j.obstruction!=null&&j.event>Y.handoff*Y.hz);
    }
    if(index===2){
      assert(j.crossed&&j.event>Y.handoff*Y.hz);
      assert(j.tiltTick>0&&j.tiltTick<=j.event);
      const [,,,x,,z]=r.frames[j.tiltTick].at(-1);
      assert.equal(Y.round(Math.acos(1-2*(x*x+z*z))*180/Math.PI),j.maxTilt);
      assert(r.frames[j.event-1].at(-1)[0]<Y.hull.finish&&r.frames[j.event].at(-1)[0]>=Y.hull.finish);
      for(const id of j.accepted)
        for(let k=j.event-44;k<=j.event;k++)assert(Y.onboard(r.frames[k][id],r.frames[k].at(-1)));
    }
    outcomes.push(j);
  }
  assert(outcomes.some(j=>j.pass)&&outcomes.some(j=>!j.pass));
  if(index===0)assert(outcomes.some(j=>j.damage.length>0));
  if(index===2)assert(outcomes.some(j=>j.maxTilt>30));
});
