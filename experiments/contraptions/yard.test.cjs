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
    const [id,value]=demos[k],track=make(),d=I.sample(id,0,value);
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
