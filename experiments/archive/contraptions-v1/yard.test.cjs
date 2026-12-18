'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs');
const {patterns,demos,tile,newTrack,normalize,describe,parse,compile,modules}=I.yard;
const run=(d,track,options={})=>I.run(d,'studio',{track,...options});

test('the course format round-trips independently of drawings and never executes imported data',()=>{
  for (const make of Object.values(patterns)) {
    const t=make(),n=normalize(t);
    const json=JSON.stringify(n);
    assert.deepEqual(parse(json),n);
    assert.doesNotMatch(json,/("design"|"parts"|"axles"|"links"|"solutions"|"frames"):/);
    assert.ok(compile(n).practice);
  }
  const t=patterns.lock();
  for (const changes of [
    {format:2},{goal:'constructor'},{surface:'__proto__'},{name:''},{seconds:2},{seconds:7.1},
    {kit:{allow:['flight']}},{kit:{...t.kit,limits:{thrust:-1}}},{name:2},{drift:Infinity},
    {source:'data'}, {design:I.example('dive')},{sections:[{type:'step',value:1,length:4,on:'x'}]},
    {sections:[{type:'path',value:1,length:3}]},{sections:[{type:'no',length:4}]},
    {sections:[tile('step',4,-0.4)]},{sections:[tile('gap',7)]},{sections:[tile('pier')]},
    {sections:Array(7).fill(tile())}
  ]) assert.throws(()=>normalize({...t,...changes}));
  assert.throws(()=>parse(' '.repeat(24001)));
});

test('each course template has a separate, tested development machine',async()=>{
  for (const [k,make] of Object.entries(patterns)) {
    const [id,value,index=0]=demos[k],track=make(),d=I.sample(id,index,value);
    const a=await run(d,track),b=await run(d,parse(JSON.stringify(track)),{record:false});
    assert.ok(a.result.ok&&a.practice,k);
    assert.deepEqual(a.result,b.result,k);
    assert.deepEqual(a.events,b.events,k);
    assert.equal(a.result.checked.length,describe(track).conditions.length);
    assert.ok(a.frames.every(Number.isFinite));
    assert.equal(a.meters.length,track.seconds*60+1);
  }
  assert.equal(Object.hasOwn(I.sites,'studio'),false);
});
test('each modular span can run alone, and changing a course during a run cannot affect its result',async()=>{
  for (const [type,entry] of Object.entries(modules)) {
    const t=newTrack(type,entry.where==='water'?'water':'road','reach',[tile(type,4)]);
    const r=await run(null,t,{record:false});
    assert.equal(r.result.ok,false);
    assert.equal(r.markers.filter(o=>o.kind==='segment').length,1);
  }
  const track=patterns.lock(),d=I.sample('plate',0,0.4);
  const running=run(d,track);track.sections[0].value=0.7;track.kit=I.kit({});
  const r=await running;
  assert.equal(r.track.sections[0].value,2.5);
  assert.equal(r.track.kit.limits.height,2.5);
  assert.ok(r.result.ok);
});
test('missing a mandatory bell or ring cannot be bypassed just by driving to the finish',async()=>{
  for (const type of ['bell','ring']) {
    const t=newTrack('高处','road','reach',[tile(type,4,4.5)]);
    const r=await run(I.sample('ferry',0,0.4),t,{record:false});
    assert.ok(r.result.far>describe(t).line);
    assert.ok(!r.result.ok&&!r.result.checked.length);
  }
  const d=I.example('land'),track=patterns.park();
  track.kit=I.kit({allow:['axle','bolt']});
  await assert.rejects(run(d,track),/风扇/);
});

test('postal objectives are confined to roads, cruise range is checked and older maps still load',()=>{
  const t=patterns.ridge();
  for (const goal of ['hitch','push']) assert.throws(()=>normalize({...t,surface:'water',goal}),/需要陆地/);
  for (const cruise of [0,-1,6.01,NaN,null,'4']) assert.throws(()=>normalize({...t,cruise}),/目标轮速/);
  assert.equal(describe(patterns.boost()).segments[0].start,6.2);
  const older=patterns.lock();
  delete older.cruise;
  assert.equal(parse(JSON.stringify(older)).cruise,3.5);
  for (const v of [0,3]) assert.throws(()=>normalize({...t,sections:[tile('ramp',4,v)]}),/坡顶/);
});

test('a heavier passenger misses the summit but stays on board when a swing door strips the lighter one off',async()=>{
  const a=I.example('ride'),b=I.example('ride',0,1);
  assert.ok(I.inspect(a).mass>I.inspect(b).mass); // includes the shelter left at the start
  assert.ok(I.boardMass(a.parts[0])<I.boardMass(b.parts[0])+I.fanMass);
  const ridge=patterns.ridge(),gate=patterns.express();
  assert.deepEqual(ridge.kit,gate.kit);
  for (const [track,success,miss] of [[ridge,a,b],[gate,b,a]]) {
    const x=await run(success,track),y=await run(miss,track);
    assert.ok(x.result.ok&&!y.result.ok);
    assert.ok(x.events.some(e=>e.title==='星标搭上了邮车'));
    assert.ok(y.events.some(e=>e.title==='星标搭上了邮车'));
    if (track===gate) {
      assert.ok(y.result.vanX>describe(gate).line&&y.result.far<describe(gate).line);
      assert.ok(y.events.some(e=>e.title.includes('离开车板')));
    } else assert.ok(y.result.vanX<5);
  }
});

test('the same magnetic pair changes the outcome when moved ahead of the slope',async()=>{
  const d=I.example('ride'),t=patterns.order();
  const before=await run(d,t);
  t.sections.reverse();
  const after=await run(d,t);
  assert.ok(before.result.ok&&!after.result.ok);
  assert.ok(after.result.vanX<5);
  assert.deepEqual(before.track.sections,patterns.order().sections);
});

test('the star can stay home when the goal is to deliver the unpowered carriage',async()=>{
  const d=I.example('split',0,1),track=patterns.boost();
  const x=await run(d,track);
  assert.ok(x.result.ok&&x.result.far<0.1);
  assert.equal(x.shapes.filter(s=>s.kind==='ramp').length,2);
  assert.ok(!(await run(d,track,{powered:false})).result.ok);
  await assert.rejects(run(I.example('ferry'),track),/轮对/);
  track.sections.push(tile('ring',3,3.5));
  const y=await run(d,track);
  assert.ok(!y.result.ok&&!y.result.ready);
});
