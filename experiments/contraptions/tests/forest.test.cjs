'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('../challenges/mill/control.js');
const F=require('../challenges/forest/run.js');
const S=require('../challenges/forest/site.js');
const truck=require('../rounds/forest/calibration.js');
function plain(v=.16){
  const board={id:'A',at:[0,.48,0],size:[2.8,.44,2.35],material:'pine'};
  return {design:{name:'试验板',parts:[board],links:[],axles:
    [-1,1].map(x=>({on:'A',at:[x,.46],radius:.46,speed:15}))},script:'left='+v+';right=left'};
}
test('site settings and pilot observations are separate from a sealed submission',async()=>{
  assert.deepEqual(F.conditions(F.sample(0)),F.sample(0));
  assert.notDeepEqual(F.sample(1),F.sample(0));
  for(let i=0;i<100;i++)F.conditions(F.sample(i));
  assert.throws(()=>F.sample(-1));
  for(const c of [{mass:0},{mass:null},{treeX:NaN},{berth:1},{startZ:-100},{seed:0},{heading:'4'}])
    assert.throws(()=>F.conditions(c));
  const a=plain();
  for(const k of ['startX','mass','limit','from','heading','onGround','phase','seed','score','price','logs'])
    assert.throws(()=>F.parse({...a,[k]:1}));
  const s=B.sensors.slice();
  F.parse({...a,script:'left=clamp(treeX-x,0,1);right=held'});
  for(const k of ['treeX','held','mass','seed'])assert.throws(()=>F.parse({...a,script:k+'=1;left=1'}));
  assert.throws(()=>F.parse({...a,script:'left=mass'}));
  assert.deepEqual(B.sensors,s);
  assert.throws(()=>B.compile('left=treeX',a.design));
  await assert.rejects(F.run(a,{},{limit:121}));
  const r=await F.run({...a,script:'left=0;right=0'},{heading:-7,startZ:-56.3},{limit:2,record:true});
  assert.equal(r.result.phase,0);
  assert.equal(r.practice,true);
  assert.ok(Math.abs(r.meters[0].heading+7*Math.PI/180)<1e-6);
  assert.equal(r.meters[0].baseZ,-56.3);
  assert.ok(Math.abs(r.frames[2]+56.3)<1e-4);
  assert.ok(Math.abs(r.meters[0].logAY-1)<1e-6);
});
test('a slow push is insufficient. A priced blade can cut with sustained contact',async()=>{
  const a=plain(),b={...a,saw:'A'};
  assert.throws(()=>F.parse({...a,saw:'no'}));
  assert.throws(()=>F.parse({...truck(),saw:'fork'}));
  assert.equal(F.parse(b).bill.cents,F.parse(a).bill.cents+800);
  assert.equal((await F.run(a,{},{limit:7})).score.points,0);
  assert.equal((await F.run(b,{},{limit:5})).score.points,0);
  const r=await F.run(b,{},{limit:8,record:true});
  assert.equal(r.result.method,'saw');
  assert.ok(r.result.firstLand>r.result.marks[0]);
  assert.equal(r.shapes.filter(o=>o.kind==='log').length,1);
  assert.ok(r.events.find(e=>e.type==='saw').step+179<=r.result.marks[0]);
  assert.equal(r.meters.at(-1).cut,1);
  assert.equal(r.result.phase,1);
  const crash=await F.run(plain(.55),{},{limit:7});
  assert.equal(crash.result.method,'impact');
  assert.equal(crash.result.phase,1);
  // At this oblique angle the solver brakes the wedge just before contact is reported.
  const oblique=await F.run(truck(true),{heading:-6},{limit:3});
  assert.equal(oblique.result.method,'impact');
  assert.ok(oblique.result.maxHit>2);
  const miss=await F.run(truck(),{heading:8,treeZ:-57.2},{limit:4});
  assert.equal(miss.result.method,null);
  assert.equal(miss.result.phase,0);
});
test('the empty field uses the same trees and berth, without any vehicle',async()=>{
  const r=await F.preview({treeX:28.7,berth:.7});
  assert.equal(r.design,null);
  assert.ok(!r.shapes.some(o=>o.own));
  assert.equal(r.shapes.find(o=>o.kind==='log').at[0],28.7);
  assert.equal(r.shapes.find(o=>o.style==='deck').at[2],.7);
});
test('a dedicated side saw can make the round trip below the impact threshold',async()=>{
  const a=truck.saw(),{saw,...without}=a;
  const r=await F.run(a);
  assert.equal(r.result.method,'saw');
  assert.ok(r.result.maxHit<1.5);
  assert.deepEqual(r.result.marks,[859,1370,5152,6572,11979]);
  assert.deepEqual(r.score,{points:5,step:11979,cents:6538});
  assert.equal((await F.run(without,{},{limit:9})).result.phase,0);
});

test('the entire cylinder must fit on the shifted ship',()=>{
  const q={x:0,y:0,z:0,w:1};
  assert.ok(S.inHold({x:100,z:3},q,.9));
  assert.ok(!S.inHold({x:100,z:3},q,0));
  assert.ok(!S.inHold({x:95.2,z:0},q,0));
  assert.ok(S.inHold({x:95.5,z:0},q,0));
  assert.ok(!S.inHold({x:95.5,z:0},{...q,y:Math.SQRT1_2,w:Math.SQRT1_2},0));
});
test('a single physical log must land, ride, settle off the truck and stay there until its intact return',async()=>{
  const a=truck(),before=JSON.stringify(a);
  const r=await F.run(a,{},{record:true});
  assert.equal(JSON.stringify(a),before);
  assert.equal(r.practice,false);
  assert.deepEqual(r.score,{points:5,step:11304,cents:4899});
  assert.deepEqual(r.result.marks,[305,802,4540,5964,11304]);
  assert.ok(r.result.firstLand>305&&r.result.firstLand+90<=802);
  assert.ok(r.result.carry>=50&&r.result.breaks.every(k=>k===null));
  const at=i=>r.meters[Math.ceil(r.result.marks[i]/3)];
  assert.equal(at(1).held,1);
  assert.equal(at(2).held,1);
  assert.equal(at(3).held,0);
  assert.ok(at(3).rest>=1.5&&at(3).aboard===1);
  assert.ok(at(4).aboard&&at(4).home>=1&&at(4).homeDistance<=5);
  assert.ok(at(4).logX>95&&at(4).logX<105);
  const short=await F.run(a,{},{limit:38});
  assert.equal(short.score.points,4);
  assert.equal(short.result.ok,false);
  assert.deepEqual(short.result.marks,r.result.marks.slice(0,-1));
});
test('changing only the load leaves a real failure, and taller rails can recover it',async()=>{
  const a=truck(),b=truck(true);
  assert.equal(a.script,b.script);
  assert.deepEqual(a.route,b.route);
  const lost=await F.run(a,{mass:.5});
  assert.equal(lost.score.points,2);
  assert.ok(lost.result.carry<50);
  const delivered=await F.run(b,{mass:.5});
  assert.deepEqual(delivered.score,{points:5,cents:4941,step:11445});
});
