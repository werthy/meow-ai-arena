'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs'),R=I.range;
const run=async({d,spec})=>R.experiment(d,spec);
const both=id=>Promise.all(R.sample(id).lanes.map(run));
const cargo=r=>r.result.range.cargo;

test('the free field is ungraded, absent from the map, isolated and reproducible from the exported pair',async()=>{
  const before=Object.keys(I.sites);
  for (const [id,p] of Object.entries(R.examples)) {
    const pair=R.sample(id),saved=JSON.stringify(pair);
    const restored=R.parse(saved);
    assert.deepEqual(restored,pair);
    const results=await Promise.all(restored.lanes.map(run));
    assert.equal(JSON.stringify(restored),saved);
    assert.ok(I.dual.data(...results).tracks.some(t=>t.name===p.metric),id);
    for (const [i,r] of results.entries()) {
      assert.equal(r.practice,true);
      assert.equal(r.course,'range');
      assert.equal(r.result.step,null);
      assert.equal(r.events.some(e=>e.type==='win'),false);
      assert.equal(r.ticks,r.fps*8);
      assert.deepEqual(r.range,pair.lanes[i].spec);
      assert.ok(r.frames.every(Number.isFinite));
      assert.ok(r.meters.every(m=>Number.isFinite(m.angle+m.speed+m.wet)));
      const repeat=await R.experiment(pair.lanes[i].d,pair.lanes[i].spec,false);
      assert.deepEqual(repeat.result,r.result);
      assert.deepEqual(repeat.events,r.events);
    }
  }
  assert.deepEqual(Object.keys(I.sites),before);
});

test('field setup rejects out-of-range, non-numeric and unexpected controls before allocating a world',async()=>{
  const raw=R.sample('timber');
  for (const input of [[],null,{terrain:'constructor'},{safe:'on'},{off:1},{power:true},{step:0.47},
    {drop:0},{mass:-0.1},{rise:undefined},{x:3},{speed:Infinity},{wind:NaN},{z:null},{current:'0'}]) {
    assert.throws(()=>R.normalize(input));
  }
  assert.throws(()=>R.parse('x'.repeat(70001)),/上限/);
  assert.throws(()=>R.parse('{}'),/自由场/);
  assert.throws(()=>R.pair(raw.lanes.slice(0,1)),/两组/);
  raw.lanes[0].d.parts[0].size[0]=0;
  assert.throws(()=>R.parse(JSON.stringify(raw)));
  await assert.rejects(()=>R.experiment(null),/图纸/);
  for (const [k,[,lo,hi]] of Object.entries(R.params)) {
    assert.equal(R.normalize({[k]:lo})[k],lo);
    assert.equal(R.normalize({[k]:hi})[k],hi);
  }
});

test('raising and launching a machine does not offset the drawing or apply a second impulse to its wheels',async()=>{
  const d=I.pieces.wagon.d,original=structuredClone(d);
  const a=await R.experiment(d,{mass:0.3,rise:1.65,drop:0.22,speed:4,x:1,z:-0.4});
  const b=await R.experiment(d,{mass:0.3,drop:0.22,x:1,z:-0.4});
  assert.deepEqual(d,original);
  for (const o of a.shapes.filter(o=>o.own||o.kind==='package')) {
    const j=o.id*7;
    assert.ok(Math.abs(a.frames[j+1]-b.frames[j+1]-1.65)<1e-5);
    assert.ok(Math.abs(a.frames[j+a.stride]-a.frames[j]-4/60)<0.003);
  }
  const box=a.shapes.find(o=>o.kind==='package');
  assert.equal(box.at[0],1);assert.equal(box.at[2],-0.4);
  const highest=Math.max(...a.shapes.filter(o=>o.own).map(o=>a.frames[7*o.id+1]+o.size[1]/2));
  assert.ok(Math.abs(a.frames[7*box.id+1]-highest-0.35-0.22)<1e-5);
  const c=await R.experiment(d,{off:true});
  assert.ok(c.result.far<0.05);
  assert.ok(b.result.far>5);
});

test('the step one notch higher does not flip the wooden feet, and the gap can catch the wagon',async()=>{
  const [a,b]=await both('timber');
  assert.deepEqual(a.design,b.design);
  assert.ok(a.result.lean>90&&a.result.range.star.x<2);
  assert.ok(b.result.lean<30&&b.result.range.star.x>10);
  assert.ok(a.result.range.barrier>b.result.range.barrier);
  const [c,d]=await both('gap');
  assert.ok(c.result.range.star.x>20&&c.result.range.pit===null);
  assert.ok(d.result.range.pit>0&&d.result.range.star.y<0);
});

test('loose cargo can leave a broken bracket, catch on the lintel by itself, or submerge a pine hull',async()=>{
  const [a,b]=await both('tray');
  assert.deepEqual(a.result.breaks,[61,null,null,null]);
  assert.deepEqual(b.result.breaks,[63,null,null,null]);
  assert.equal(a.result.range.departed,565);
  assert.equal(b.result.range.departed,null);
  assert.ok(cargo(a).y<0.5&&cargo(b).y>2);
  const safe=await R.experiment(b.design,{...b.range,safe:true});
  assert.ok(safe.result.breaks.every(n=>n===null));
  const [c,d]=await both('roof');
  assert.ok(c.result.range.star.x>20&&d.result.range.star.x>20);
  assert.equal(c.result.range.barrier,null);
  assert.ok(c.result.range.boxHit>0&&d.result.range.boxHit===null);
  assert.ok(cargo(c).x<5&&cargo(d).x>20);
  const [e,f]=await both('raft');
  assert.ok(e.result.range.water>0&&f.result.range.water>0);
  assert.ok(cargo(e).y>0&&cargo(f).y<-4);
  assert.ok(f.result.lean>90&&e.result.lean<1);
});

test('a stronger breeze has different effects in the air and on the ground and a current carries an unpowered plank',async()=>{
  const [a,b]=await both('wind');
  assert.ok(b.result.high>a.result.high);
  assert.ok(b.result.range.star.x<a.result.range.star.x-5);
  const d=I.desk.blank();
  const c=await R.experiment(d,{terrain:'water',current:-1,off:true});
  assert.ok(c.result.range.star.x<-4);
});
