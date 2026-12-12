const {test,before}=require('node:test');
const assert=require('node:assert/strict');
require('./kit.min');
require('./world');
before(async()=>StreetKit.R.init());
function trial(mode,k=0) {
  const r=Town.simulate(mode,k);
  assert.equal(r.pieces.length,61);
  assert.equal(r.frames.length,Town.duration*Town.Hz+1);
  for(const frame of r.frames) {
    assert.equal(frame.length,61+r.tools.length);
    assert.ok(frame.every(p=>p.every(Number.isFinite)));
  }
  return r;
}
test('tower stands on its own',()=>{
  const r=trial('still');
  for(const frame of r.frames) frame.forEach(([x,y,z],i)=>{
    const p=r.pieces[i];
    assert.ok(Math.hypot(p.x-x,p.y-y,p.z-z)<.08);
  });
});
test('the lifted module needs both catches and travels continuously',()=>{
  for(const k of [0,1,2]){
    const r=trial('claw',k);
    const loft=r.frames.map(f=>f[60]);
    const end=loft.at(-1);
    assert.ok(loft.slice(1).every((p,i)=>Math.hypot(...p.slice(0,3).map((v,j)=>v-loft[i][j]))<.16));
    if(k===2) {
      assert.equal(r.contacts.length,0);
      assert.ok(end[1]>11 && end[2]<.02);
    } else {
      assert.equal(r.contacts.filter(c=>c.kind==='tool' && c.id===60).length,2);
      assert.ok(loft[310][1]>13 && end[1]<1 && end[2]>5 && end[0]*(k?-1:1)>2);
    }
  }
});
test('blade hits before tower falls and sends pieces beyond the lot',()=>{
  const r=trial('press');
  assert.equal(r.contacts[0].kind,'tool');
  assert.ok(r.frames[r.contacts[0].tick][60][1]>11);
  assert.ok(r.frames.at(-1).slice(0,61).some(p=>p[2]>9));
  assert.ok(r.contacts.some(c=>c.kind==='shop'));
});
test('pulse brings roof down near its origin, replay is repeatable',()=>{
  const r=trial('pulse');
  const end=r.frames.at(-1)[60];
  assert.ok(end[1]<4 && Math.hypot(end[0],end[2])<2);
  assert.equal(r.contacts.length,0);
  assert.deepEqual(Town.simulate('pulse').frames,r.frames);
});
