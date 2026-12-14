'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const {balance,corners,pick,preview}=I.fixture;
function near(a,b) {
  assert.ok(Math.abs(a-b)<1e-7,String(a)+' ≠ '+b);
}
test('the inspection table weighs every legal part, both wheels and each fan just once',()=>{
  for (const {id} of I.levels) for (const [index] of I.presets[id].entries()) {
    const d=I.sample(id,index),before=structuredClone(d);
    const r=preview(d,['parts',0],2,{mass:true});
    const b=r.preview.readings;
    near(b.mass,I.inspect(d).mass);
    near(b.floor,I.combine.bottom(d));
    assert.equal(r.shapes.length,d.parts.length+2*d.axles.length);
    assert.equal(r.frames.length,7*r.shapes.length);
    assert.ok([...b.centre,b.air,b.water,...b.span,...r.frames].every(Number.isFinite));
    assert.ok(b.centre.every((v,k)=>v>=b.low[k]&&v<=b.high[k]));
    assert.deepEqual(d,before);
  }
});
test('buoyancy and vertical capacity are signed mass margins, not claims of flight or stability',()=>{
  const d=I.desk.blank(),p=d.parts[0];
  p.size=[1,1,1];
  const b=balance(d);
  near(b.mass,0.7);near(b.water,0.3);near(b.air,-0.7);
  p.material='beech';
  near(balance(d).water,-0.25);
  p.material='cork';p.rig='gas';
  near(balance(d).air,0.36);
  d.fans.push({on:p.id,p:[0.15,0.55,0],power:9.81,angle:60});
  near(balance(d).air,0.36+0.5-I.fanMass);
  near(balance(d).centre[0],0);
  d.fans[0].angle=180;
  near(balance(d).air,0.36-1-I.fanMass);
  const car=balance(I.sample('ferry'));
  assert.ok(car.inside&&car.bottom.length===4);
  const bike=balance(I.sample('turn'));
  assert.ok(!bike.inside&&bike.bottom.length===2);
  const tail=balance(I.sample('plate'));
  assert.ok(!tail.inside&&tail.bottom.length===4);
});
test('ramp centroid, missing faces and inclined picking agree on both slopes',()=>{
  for (const s of [1,-1]) {
    const d=I.sample('airpost',1),p=d.parts[0];
    p.at=[0,1,0];p.size=[2,2,2];p.shape=s>0?'rise':'fall';
    const b=balance(d);
    near(b.centre[0],s/3);near(b.centre[1],2/3);
    assert.equal(corners(p,2).length,0);
    assert.equal(corners(p,-s).length,0);
    assert.equal(corners(p,-2).length,4);
    assert.equal(corners(p,s).length,4);
    assert.equal(corners(p,3).length,3);
    assert.equal(pick(b.shapes,[-s*0.75,1.25,3],[0,0,-1]),null);
    assert.equal(pick(b.shapes,[s*0.75,1.25,3],[0,0,-1]).face,3);
    const top=pick(b.shapes,[s*0.75,3,0],[0,-1,0]);
    near(top.distance,1.25);assert.equal(top.face,0);
  }
});
test('selection follows occlusion order, cylindrical tyres and their flat caps',()=>{
  const cube={at:[0,1,0],size:[2,2,2],kind:'beam',index:0};
  const rim={...cube,at:[0,1,2],size:[2,2,0.2],kind:'wheel',index:1};
  for (const shapes of [[cube,rim],[rim,cube]]) {
    const front=pick(shapes,[0,1,4],[0,0,-1]);
    assert.equal(front.type,'axles');assert.equal(front.i,1);near(front.distance,1.9);
    const back=pick(shapes,[0,1,-4],[0,0,1]);
    assert.equal(back.face,-3);near(back.distance,3);
    assert.equal(pick(shapes,[0.9,1.9,4],[0,0,-1]).type,'parts');
    near(pick(shapes,[0,3,2],[0,-1,0]).distance,1);
    assert.equal(pick(shapes,[0,3,2],[0,1,0]),null);
    assert.equal(pick(shapes,[2,1,0],[-1,0,0]).face,1);
  }
});
test('settling translates all points and keeps assemblies and power directions intact',()=>{
  const d=I.desk.blank();
  I.desk.addPart(d,0,-2,'pole','bolt',I.kit());
  assert.throws(()=>I.validate(d));
  assert.ok(I.combine.settle(d)>0);
  I.validate(d);
  for (const {id} of I.levels) for (const [index] of I.presets[id].entries()) {
    const design=I.sample(id,index),before=balance(design),orig=structuredClone(design);
    const height=I.combine.settle(design),after=balance(design);
    near(after.floor,0.01);near(after.centre[1],before.centre[1]+height);
    near(after.mass,before.mass);near(after.air,before.air);
    assert.equal(after.inside,before.inside);
    for (const type of ['parts','axles','links','fans']) for (const [j,p] of (design[type]||[]).entries()) {
      const prev=orig[type][j];
      for (const key of ['p','q','at']) if (p[key]) {
        p[key].forEach((v,k)=>near(v,prev[key][k]+(k===1?height:0)));
      }
      assert.deepEqual(p.control,prev.control);
    }
    assert.equal(I.combine.settle(design),0);
  }
});
