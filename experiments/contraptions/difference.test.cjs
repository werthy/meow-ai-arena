'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
require('./islands/difference.js');
const {data,scene,different}=I.dual;

test('the notebook uses independent, legal, dialable drawings at the same site and setting',()=>{
  const {pages,entry}=I.notebook;
  assert.deepEqual(Object.keys(pages),I.levels.map(s=>s.id));
  for (const page of Object.values(pages)) {
    const [a,b]=page.values.map(n=>entry(page,n));
    assert.ok(scene(a,b)&&different(a,b));
    assert.deepEqual(a.d,I.sample(a.id,a.index,a.n,a.level));
    assert.ok(['wide','side','top','follow'].includes(page.view));
    assert.ok([-1,0,1].includes(page.level));
    assert.notEqual(a.d.parts[0],b.d.parts[0]);
    const p=I.presets[a.id][a.index];
    for (const n of [p.max+p.step,p.min-p.step,p.min+p.step/2,null,NaN]) assert.throws(()=>entry(page,n));
  }
});
test('a gap in successful settings stays visible in a sweep',async()=>{
  const {runs,measure}=require('./islands/survey.cjs');
  const rows=[0,1,1,0,1,0,1,1,1].map((ok,i)=>({label:String(i),result:{ok}}));
  assert.equal(runs(rows),'1 至 2、4、6 至 8');
  const automatic=await measure(I.notebook.pages.relay,3);
  assert.ok(automatic.result.ok&&automatic.broken.length===2&&!automatic.released.length);
  const active=await measure(I.notebook.pages.plate,1.4,{unbreakable:true});
  assert.ok(active.result.ok&&!active.broken.length&&active.released.length===1);
});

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

test('alternate drawings keep the course and both diagnostics, and never mutate a shelf entry',()=>{
  const source={id:'ride',level:1,off:true,safe:true,rule:null,index:0,n:3.2,d:I.example('ride',1)};
  const shelf=[null,{d:source.d},{d:I.example('split')}];
  const list=I.dual.candidates(source,shelf);
  assert.equal(list.length,2);
  assert.ok(list.every(({row:r})=>r.off&&r.safe&&scene(source,r)));
  assert.ok(list[0].reference&&list[0].row.index===1);
  assert.deepEqual(list[0].row.d,I.example('ride',1,1));
  list[1].row.d.parts[0].at[1]=95;
  assert.deepEqual(shelf[2].d,I.example('split'));
  const t={id:'studio',level:0,d:I.example('ride'),track:I.yard.patterns.express()};
  const alt=I.dual.candidates(t);
  assert.equal(alt.length,1);
  assert.deepEqual(alt[0].row.d,I.example('ride',0,1));
  assert.ok(scene(t,alt[0].row));
  assert.equal(I.yard.catalog()[alt[0].row.index].title.split(' · ')[0],'跳跳信封');
});
