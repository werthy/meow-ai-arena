'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
require('./islands/difference.js');
const {data,scene,different}=I.dual;

test('comparing the same course locates the first observable divergence of matching objects',async()=>{
  const d=I.example('dive');
  const a=await I.run(d,'dive'),b=await I.run(d,'dive',{unbreakable:true});
  const p=data(a,b),hit=a.events.find(e=>e.type==='break').tick;
  assert.equal(p.split.name,'星标');
  assert.ok(p.split.tick>hit&&p.split.tick<hit+15);
  const t=p.tracks.find(s=>s.kind==='load');
  assert.equal(t.left(hit),null);
  assert.ok(t.right(hit)>=100);
  assert.equal(p.tracks.at(-1).left(hit),1);
  assert.equal(p.tracks.at(-1).right(hit),0);
  assert.equal(data(a,a).split,null);
  assert.ok(p.extrema(p.best,15).max<p.extrema(p.best).max);
  assert.throws(()=>data(a,{...b,course:'relay'}));
  assert.throws(()=>data(a,{...b,level:1}));
});
test('a stationary star does not hide a moving fragment and parallel joints are distinct',async()=>{
  const a=await I.run(I.sample('relay',1,2),'relay');
  const b=await I.run(I.sample('relay',1,3),'relay');
  const s=data(a,b);
  assert.equal(s.split.name,'细颈');
  assert.equal(s.early.owner.b,1);
  assert.equal(s.best.owner.b,2);
  const r=await I.run(I.example('glass'),'glass');
  const loads=data(r,r).tracks.filter(t=>t.kind==='load');
  assert.equal(loads.length,4);
  for (const [i,series] of loads.entries()) {
    for (let t=0;t<=r.ticks;t++) {
      assert.equal(series.left(t),series.right(t));
      assert.equal(series.left(t),r.loads[t*4+i]<0?null:r.loads[t*4+i]*100);
    }
  }
});
test('a different custom map cannot be mistaken for a second run of this one',()=>{
  const a={id:'studio',level:0,d:I.example('plate'),track:I.yard.patterns.lock()};
  const b=structuredClone(a);
  assert.ok(scene(a,b)&&!different(a,b));
  b.safe=true;
  assert.ok(scene(a,b)&&different(a,b));
  b.track.sections[1].length++;
  assert.ok(!scene(a,b));
});
