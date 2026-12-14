'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const shot=(id,n,index=0,level=0,flags={})=>I.run(I.sample(id,index,n),id,{level,...flags});

test('clearing the bar still leaves time and landing constraints',async()=>{
  const a=await shot('skip',0,0,1),b=await shot('skip',0.2,0,1);
  assert.ok(a.result.passed&&b.result.passed&&a.result.at>b.result.at);
  assert.ok(a.result.held<0.5&&!a.result.ok&&b.result.ok);
  assert.deepEqual(b.result,(await shot('skip',0.2,0,1,{powered:false})).result);
  const slow=await shot('skip',1,0,1);
  assert.ok(slow.result.passed&&!slow.result.ok);
  assert.ok(slow.events.some(e=>e.title==='横杆擦到机器'));
  assert.deepEqual(I.dual.data(a,b).tracks.find(t=>t.kind==='compression').joints,[0,0]);
});
test('the sprung roof compresses under the lintel and opens again before striking the bell',async()=>{
  const low=await shot('bow',10),ready=await shot('bow',20),late=await shot('bow',31);
  assert.ok(!low.result.ok&&!low.result.passed);
  assert.ok(late.result.passed&&!late.result.ok);
  assert.ok(ready.result.ok&&ready.result.contact);
  const pass=ready.events.find(e=>e.title==='星标穿过门洞');
  const win=ready.events.find(e=>e.type==='win');
  assert.ok(pass.step<win.step);
  assert.ok(ready.lengths[pass.tick]<ready.lengths[win.tick]-0.3);
  assert.ok(ready.frames[pass.tick*ready.stride+8]<1.6);
  assert.equal((await shot('bow',2.8,1)).result.ok,true);
  assert.equal((await shot('bow',2.8,1,0,{powered:false})).result.ok,false);
});
test('a collapsing spring bed can catch earlier, but the next notch loses support with intact glass',async()=>{
  const bed=n=>shot('pillow',n,1,1);
  const r=await bed(1.27),s=await bed(1.28),control=await shot('pillow',1.27,1,1,{unbreakable:true});
  assert.ok(r.result.ok&&control.result.ok&&r.result.step<control.result.step);
  assert.ok(!s.result.ok&&!s.result.cracked&&s.result.held===0);
  assert.equal(r.result.shock,s.result.shock);
  assert.equal(r.result.breaks.filter(Boolean).length,10);
  assert.equal(s.result.breaks.filter(Boolean).length,11);
  assert.equal(I.inspect(r.design).energy,0);
  const rule={...I.sites.pillow.kit,limits:{...I.sites.pillow.kit.limits,energy:0}};
  assert.throws(()=>I.validate(I.example('pillow',1),rule),/初始弹性势能/);
  assert.equal((await shot('pillow',1.27,1,1,{rule})).result.step,r.result.step);
  assert.equal((await shot('pillow',1.28,1,1,{unbreakable:true})).result.ok,true);
  assert.equal(I.dual.data(r,s).tracks.filter(t=>t.kind==='load').length,24);
});
test('touching both walls once does not count as arresting the fall',async()=>{
  const wax=await shot('brace',0),rubber=await shot('brace',5);
  assert.ok(wax.events.some(e=>e.title==='同时抵住两壁')&&wax.events.some(e=>e.title==='滑到白线下方'));
  assert.ok(!wax.result.ok&&rubber.result.ok);
  assert.ok(!(await shot('brace',2,0,1)).result.ok);
  const one=await shot('brace',34,1,1);
  assert.equal(one.design.links.length,1);
  assert.ok(one.result.ok&&one.result.held>=1.5);
  assert.ok(!(await shot('brace',32,1,1)).result.ok);
});
test('paired inspection maps the right-hand joint number even with reordered drawings',async()=>{
  const d=I.example('glass'),b=structuredClone(d);
  b.links.reverse();
  const p=I.dual.data(await I.run(d,'glass'),await I.run(b,'glass'));
  assert.deepEqual(p.tracks.filter(t=>t.kind==='load').map(t=>t.joints),[[0,3],[1,2],[2,1],[3,0]]);
});
