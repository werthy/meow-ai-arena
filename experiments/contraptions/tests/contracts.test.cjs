'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const J=require('../rounds/contracts/judge.js');
const U=require('../challenges/unload/dock.js');
const S=require('../challenges/precision/square.js');
const q={x:0,y:0,z:0,w:1};

// Organizer fixtures stay out of the competitors' source bundle.
function pickup(){
  return {design:{name:'试验台',parts:[
    {id:'A',at:[0,.45,0],size:[3.2,.7,2.1],material:'pine'},
    {id:'B',at:[-1.5,1.1,0],size:[.2,.6,2.1],material:'pine'}],
    links:[{kind:'bolt',a:'A',b:'B',p:[-1.5,.8,0]}],
    axles:[-1.1,1.1].map(x=>({on:'A',at:[x,.42],radius:.42,speed:23}))},
    logs:[-1.08,-.46,.16].map(x=>[x,1.11,0]),
    script:'if(x>76.5){m0=1};left=m0==0?1:clamp((70-x)*0.12,-0.5,0.3);right=left'};
}
function ram(stop){
  const d=pickup().design;
  d.parts=[{id:'A',at:[0,.45,0],size:[2.7,.6,2.1],material:'iron'}];
  d.links=[];
  return {design:d,script:'left=x>'+stop+'?1:0;right=left'};
}

test('price and goal cannot be supplied by a bidder, logs start loaded',()=>{
  for(const field of ['score','limit','from','site','mass','bill','heading','seconds','price'])
    assert.throws(()=>J.parse('unload',{...pickup(),[field]:1}),/只接受/);
  const b=pickup();
  b.logs[0]=[2.4,.3,0];
  assert.throws(()=>J.parse('unload',b),/至少高/);
  assert.throws(()=>J.parse('precision',pickup()),/只接受/);
  assert.throws(()=>J.parse('constructor',b),/未知/);
  const rich=ram(10);
  rich.design.fans=Array(6).fill({on:'A',p:[0,.45,0],power:32,angle:90});
  assert.throws(()=>J.parse('precision',rich),/超预算/);
  const a={points:4,cents:8700,step:800};
  assert.ok(J.compare(a,{...a,points:3,cents:500})<0);
  assert.ok(J.compare(a,{...a,cents:8701,step:201})<0);
  assert.ok(J.compare(a,{...a,step:799})>0);
  assert.equal(J.compare({points:0,cents:1},{points:0,cents:99}),0);
});
test('the dock checks both ends of a log and the front edge of a rotated vehicle',()=>{
  assert.ok(U.inside({x:90,y:.33,z:1.8},q,92));
  assert.ok(!U.inside({x:90,y:.33,z:1.9},q,92));
  const r={x:0,y:Math.SQRT1_2,z:0,w:Math.SQRT1_2};
  assert.ok(!U.inside({x:79.6,y:.33,z:0},r,92));
  const o={b:{translation:()=>({x:75}),rotation:()=>r},size:[2,2,4.2]};
  assert.equal(U.front(o),77.1);
  assert.equal(U.front({...o,kind:'wheel'}),77.1);
  const at=[11,1.3,0];
  assert.ok(!S.damaged({x:11,y:1.3,z:0},q,at));
  assert.ok(S.damaged({x:11,y:1.3,z:.35},q,at));
  assert.ok(S.damaged({x:11,y:1.3,z:0},{...q,z:Math.sin(.18)},at));
});
test('return and three simultaneous deliveries earn the fourth point only after a full second',async()=>{
  const r=await J.run('unload',pickup());
  assert.equal(r.score.points,4);
  assert.equal(r.score.cents,2241);
  assert.ok(r.result.logs.every(([x,y,z])=>x>=79&&x<=92&&Math.abs(z)<2.85));
  assert.ok(r.result.crossed<r.result.deliveryStep);
  assert.equal(r.result.bestReturn,180);
  assert.equal(r.events.find(e=>e.type==='home').step+179,r.score.step);
  const b=pickup();
  b.script='left=1;right=1';
  const s=await J.run('unload',b);
  assert.ok(!s.result.ok&&s.score.points<=3);
});
test('a one-metre braking change spares the western cargo, with the same hardware',async()=>{
  const late=await J.run('precision',ram(27)),early=await J.run('precision',ram(28));
  assert.deepEqual(late.bill,early.bill);
  assert.equal(late.score.points,3);
  assert.equal(early.score.points,4);
  assert.ok(late.result.damage[0]>late.result.down);
  assert.equal(early.result.longestHold,540);
  assert.equal(early.result.damage.filter(Boolean).length,0);
});
