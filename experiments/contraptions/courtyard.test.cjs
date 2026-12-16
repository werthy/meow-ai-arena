'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/courtyard/models.js');
const {designs,translated,classify}=require('./islands/courtyard/lab.cjs');
const {cart,kite}=I.courtyard;
const run=(d,options)=>I.run(d,'courtyard',options);

test('the courtyard can travel as a single offline file with the same solver',()=>{
  const {courtyard,playerFiles}=require('./pack.cjs');
  const html=courtyard();
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"/i);
  assert.ok(!playerFiles().some(p=>p.includes('courtyard')));
  for(const tag of ['id="licenses"','StreetKit.freshPhysics','推倒','C.kite(','C.cart(','C.decorate(']){
    assert.ok(html.includes(tag),tag);
  }
});

test('unattended windmill turns without collapsing or moving the masonry',async()=>{
  const r=await run(null);
  assert.equal(r.ticks,8*60);
  assert.equal(r.result.ok,false);
  assert.deepEqual(r.events,[]);
  assert.ok(r.result.lowest>4.18&&r.result.shift<0.02);
  const rotor=r.shapes.find(o=>o.kind==='sails');
  assert.ok(Math.abs(r.frames[r.stride*r.fps+7*rotor.id+5])>0.2);
  assert.equal(r.shapes.filter(o=>o.kind==='gate'||o.kind==='wall').length,24);
  for(const d of [cart('beech',18),kite('beech',0.44)]){
    const off=await run(d,{powered:false,record:false});
    assert.equal(off.result.ok,false);
    assert.deepEqual(off.result.touches,{});
  }
});

test('two blueprints pass the same opening on opposite sides of the lintel',async()=>{
  for(const airborne of [false,true]){
    const design=airborne?kite('beech',0.44):cart('beech',18);
    const raw=JSON.stringify(design);
    const r=await run(design);
    const repeat=await run(I.parse(raw));
    assert.deepEqual(r.frames,repeat.frames);
    assert.deepEqual(r.result,repeat.result);
    assert.deepEqual(r.events,repeat.events);
    const v=r.result;
    assert.equal(v.step,1440);
    assert.ok(v.firstFall>0&&v.firstFall<v.step);
    assert.equal(v.lost,0);
    assert.equal(v.touches['gate-own'],undefined);
    assert.equal(classify(v).cleanWin,airborne);
    let y;
    for(let t=1;t<=r.ticks;t++){
      if(r.frames[t*r.stride]>=I.courtyard.gateX){y=r.frames[t*r.stride+1];break}
    }
    assert.ok(airborne?y>4:y<1);
    const first=v.touches['mill-own'];
    assert.equal(r.shapes[first.part].kind,airborne?'sails':'storey');
    const firstFloor=r.shapes.find(o=>o.kind==='storey');
    const x=r.frames[r.stride*r.ticks+firstFloor.id*7];
    assert.ok(airborne?x<11:x>13);
    const top=r.shapes.find(o=>o.kind==='millhouse');
    const topX=r.frames[r.stride*r.ticks+top.id*7];
    assert.ok(airborne?topX>11:topX<9);
  }
});

test('a loose wing is allowed, a displaced brick from falling sails is not',async()=>{
  const loose=await run(kite('beech',0.45));
  assert.equal(loose.result.ok,true);
  assert.ok(loose.result.breaks.every(Boolean));
  const stronger=await run(kite('beech',0.48));
  const v=stronger.result;
  assert.equal(v.ok,false);
  assert.equal(v.down,true);
  assert.equal(v.wall,true);
  assert.equal(v.gate,false);
  assert.equal(v.touches['wall-own'],undefined);
  assert.equal(stronger.shapes[v.touches['wall-mill'].other].kind,'sails');
  assert.ok(v.touches['wall-mill'].step<v.firstDamage);
  assert.equal(v.lost,1);
  assert.ok(v.shift>2);
  assert.equal(stronger.meters.at(-1).lost,v.lost);
  assert.ok(!stronger.events.some(e=>e.type==='win'));
});

test('a late accident can revoke an apparent success',async()=>{
  const r=await run(cart('pine',22));
  assert.ok(r.result.firstFall<r.result.firstDamage);
  assert.equal(r.result.ok,false);
  assert.ok(r.meters.some(m=>m.down&&!m.lost));
  assert.ok(r.meters.at(-1).lost);
});

test('comparison batches and translated controls do not alter the original scene',async()=>{
  assert.deepEqual(['old','coarse','fine','layouts'].map(k=>designs(k).length),[51,90,16,20]);
  I.sites.control=translated('mill',1);
  try{
    const variant=await I.run(null,'control'),base=await run(null);
    for(const [i,o] of base.shapes.entries()){
      const move=o.fixed||['gate','wall'].includes(o.kind)?0:1;
      assert.equal(variant.shapes[i].at[0],o.at[0]+move);
    }
    assert.ok(variant.result.shift<0.02&&variant.result.lowest>4.18);
  }finally{delete I.sites.control}
});
