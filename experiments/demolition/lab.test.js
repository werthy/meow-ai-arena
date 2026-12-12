const test=require('node:test');
const assert=require('node:assert/strict');
const {scene,run,prepare}=require('./engine');
const solve=require('./planner');
const {trial}=require('./trial');
const s=scene(), good=solve(s), cheap=good.slice(0,6);

test('planner receives each scene through stdin, including three variants',()=>{
  const rows=trial();
  assert.deepEqual(rows.map(r=>r.cost),[120,80,120,160]);
  assert.ok(rows.every(r=>r.planner==='全部收好'));
  assert.ok(rows.some(r=>r.fixed!=='全部收好'));
});
test('reject invalid moves before simulation',()=>{
  for(const p of [null,{},[null],[{id:0,x:320}], [{id:1,x:NaN}], [{id:1,x:300.5}],
    [{id:1,x:120}],[{id:2,x:254}],[good[0],good[0]],Array(17).fill(good[0])])
    assert.throws(()=>prepare(s,p));
});
test('price, height and shop contact are separate outcomes',()=>{
  const a=run(s,good,false);
  assert.ok(a.result.ok);
  assert.equal(a.result.cost,120);
  assert.equal(a.frames.length,0);
  assert.match(run(s,good.slice(0,-1),false).result.reason,/黄线/);
  const {result}=run(s,cheap,false);
  assert.equal(result.ok,false);
  assert.equal(result.hit.shop,'便利店');
  assert.equal(run(s,good.slice(2,8),false).result.hit.shop,'蛋糕店');
  assert.equal(result.hit.id,25);
  assert.ok(result.outside.tick<result.hit.tick);
});
test('every step is recorded, replay is identical after another run',()=>{
  const a=run(s,cheap);
  run(s,[]);
  assert.deepEqual(run(s,cheap),a);
  assert.deepEqual(run(s,cheap,false).result,a.result);
  assert.equal(a.frames.length,a.ticks+1);
  assert.ok(a.frames.every(f=>f.length===s.blocks.length && f.flat().every(Number.isFinite)));
});
