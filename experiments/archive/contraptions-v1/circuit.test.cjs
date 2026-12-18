'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const I=require('./islands/lab.cjs'),C=I.circuit;
const {post,net}=C.sets;

test('a task list stores only rules and fields, including independent snapshots of custom tracks',()=>{
  const raw=post.build(),text=JSON.stringify(raw),copy=C.parse(text);
  assert.deepEqual(copy,raw);
  assert.deepEqual(Object.keys(raw).sort(),['format','kit','name','tasks']);
  raw.tasks[3].track.name='已改名';
  assert.notEqual(copy.tasks[3].track.name,'已改名');
  assert.throws(()=>C.parse(' '.repeat(48001)));
  for (const edit of [
    r=>r.tasks.push(r.tasks[0]),r=>r.tasks=[],r=>r.d=post.example(),r=>r.name=' ',
    r=>r.tasks[2].level=2,r=>r.tasks[0].id='__proto__',r=>r.tasks[0].track=r.tasks[3].track,
    r=>r.tasks[3].track.d=post.start(),r=>r.tasks[4].level=-1,r=>delete r.tasks[5].track,
    r=>r.kit.allow.push('bonus'),r=>r.kit.limits.motors=-1,r=>r.kit.materials=[],
    r=>r.kit.limits=null,r=>r.kit.design=post.example(),r=>r.format='other'
  ]) {
    const file=structuredClone(copy);
    edit(file);
    assert.throws(()=>C.parse(JSON.stringify(file)));
  }
});

test('common kit keeps the lower quota, including zero, and explains field vs extra rules',async()=>{
  const a=I.kit({materials:['pine','wax'],allow:['bolt','fan'],limits:{fans:2,motors:0}});
  const b=I.kit({materials:['rubber','wax'],allow:['bolt','pin'],limits:{fans:1,motors:3,mass:6}});
  assert.deepEqual(C.intersect([a,b]),{materials:['wax'],allow:['bolt'],limits:{fans:1,motors:0,mass:6}});
  assert.throws(()=>C.intersect([a,I.kit({materials:['iron']})]),/共同材料/);
  const spec=net.build(),d=I.example('pillow',1,0),report=C.inspect(spec,d);
  assert.ok(report.extra.some(x=>x.includes('弹性势能')));
  assert.ok(report.blocked.every(r=>!r.length));
  await assert.rejects(C.run(d,spec),/弹性势能/);
  const wrong=C.inspect(C.make('照旧',C.all('bow')),post.start());
  assert.ok(wrong.reasons.length>0);
  assert.ok(wrong.blocked.every(r=>r.length>0));
  assert.equal(wrong.extra.length,0);
});

test('each set accepts one unchanged machine across all its tasks, with no penalty for fracture',async t=>{
  const first={post:4,net:2,crab:1,sea:0,walls:2,arch:2,duet:1};
  const previous=I.sites.studio;
  for (const [name,s] of Object.entries(C.sets)) await t.test(name,async()=>{
    const spec=s.build(),before=structuredClone(spec);
    const {kit}=C.inspect(spec);
    const {dial}=s;
    for (let j=0;j<=Math.round((dial.max-dial.min)/dial.step);j++) {
      I.validate(dial.drawing(+(dial.min+j*dial.step).toFixed(5)),kit);
    }
    const base=await C.run(s.start(),spec);
    assert.equal(base.passed,first[name]);
    const d=s.example(),reference=structuredClone(d);
    const r=await C.run(d,spec);
    assert.equal(r.passed,spec.tasks.length);
    for (const [i,row] of r.rows.entries()) {
      assert.deepEqual(row.design,reference);
      assert.equal(row.course,spec.tasks[i].id);
      assert.equal(row.level,spec.tasks[i].level);
      assert.equal(row.practice,true);
      assert.equal(row.frames,null);
      assert.ok(row.result.ok);
    }
    assert.deepEqual(spec,before);
    assert.deepEqual(d,reference);
    assert.equal(I.sites.studio,previous);
    if (name==='post') {
      const releases=r=>r.rows.map(row=>row.events.find(e=>e.type==='release').step);
      assert.deepEqual(releases(base),[705,705,705,705,705,705]);
      assert.deepEqual(releases(r),[848,707,616,705,705,705]);
      assert.deepEqual(base.rows.map(row=>row.result.ok),[false,true,false,true,true,true]);
      const copy=s.start();copy.links[5].control=d.links[5].control;copy.name=d.name;
      assert.deepEqual(copy,d);
    }
    if (name==='sea') assert.ok(r.rows.every(row=>row.events.some(e=>e.type==='break')));
  });
});

test('progress cannot change the next task or its machine mid-run, and cancel drops all results',async()=>{
  const s=C.sets.crab,d=s.example(),spec=s.build();
  const progress=[];
  const r=await C.run(d,spec,{record:true,progress:(i,row)=>{
    progress.push(i);
    if (!i) {
      spec.tasks.pop();
      d.parts.pop();
      row.design.parts.pop();
    }
  }});
  assert.deepEqual(progress,[0,1]);
  assert.equal(r.rows.length,2);
  assert.deepEqual(r.rows[1].design,s.example());
  assert.ok(r.rows[1].frames.length);
  assert.deepEqual(r.rows[1].result,(await C.run(s.example(),s.build())).rows[1].result);
  let count=0;
  assert.equal(await C.run(s.start(),s.build(),{progress:()=>count++,cancel:()=>!!count}),null);
  assert.equal(count,1);
});
