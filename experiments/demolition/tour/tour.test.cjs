const test=require('node:test'),assert=require('node:assert/strict');
const {scenes}=require('./practice.cjs');
const hidden=require('./hidden.json');
const controls=require('./controls.cjs'),bench=require('./controls.json');

test('frozen practice and hidden set, stable untouched shapes and solvability witnesses',()=>{
  assert.deepEqual(require('./pack.cjs').manifest(hidden),require('./freeze.json'));
  const all=[...scenes,...hidden];
  assert.equal(new Set(all.map(s=>JSON.stringify(s))).size,7);
  for(const [i,s] of all.entries()){
    const count=s.wings.reduce((n,w)=>n+w.floors*12+Number(w.cap!==null),Number(s.bridge));
    assert.equal(Tour.layout(s).length,count);
    assert(bench[i][0].settled&&bench[i][0].height>4&&!bench[i][0].damage.length);
    assert(bench[i].some(j=>j.cost!==null));
  }
});

test('waypoints interpolate, park, and limit each jaw independently',()=>{
  const path=[[1,0,17,0,3],[11,2,10,0,1]];
  assert.deepEqual(Tour.point(path,0),path[0].slice(1));
  assert.deepEqual(Tour.point(path,6),[1,13.5,0,2]);
  assert.deepEqual(Tour.point(path,30),path[1].slice(1));
  const jaw={type:'jaw',path:[[0,0,17,0,1],[1,1,17,0,2]]};
  assert.throws(()=>Tour.schedule([jaw]),/speed/);
  assert.throws(()=>Tour.schedule([{type:'blade',path:[[0,0,2,0],[19,0,2,12]]}]),/park/);
  assert.throws(()=>Tour.schedule([{type:'pulse',at:0,power:20}]));
  const [a]=controls[3][1];
  assert.throws(()=>Tour.schedule([a,a]),/duplicate/);
  for(const [,plan] of controls)Tour.schedule(plan);
});

test('equipment touching shop body counts even if no panel hit it',async()=>{
  const r=await Tour.simulate(scenes[0],[{type:'blade',path:[[0,8,2,-12],[40,8,2,12]]}]);
  assert(r.result.damage.some(d=>d.id===r.pieces.length&&d.part===0));
  assert.equal(r.result.cost,null);
});

test('overlapping paths replay the same terminal state and preserve every piece',async()=>{
  const r=await Tour.simulate(scenes[0],controls[4][1],true);
  assert.equal(r.tools.length,3);
  assert.equal(r.frames.length,Tour.seconds*Town.Hz+1);
  assert(r.frames.every(f=>f.length===r.pieces.length+3));
  assert.deepEqual(r.result,bench[0][4]);
  const loft=r.pieces.findIndex(p=>p.kind==='loft');
  assert(r.frames[4*90][loft][1]>r.pieces[loft].y+1);
});
