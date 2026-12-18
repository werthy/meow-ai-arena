const {test}=require('node:test');
const assert=require('node:assert/strict');
require('./kit.min');require('./world');require('./contract');
const simulate=(plan,full=false)=>Town.simulate('contract',plan,full);

test('schedule validates ranges, order and consistency before simulating',()=>{
  for(const p of [1,['claw'],['pulse:71'],['glide:-21'],['press:00'],['press:-0'],
    ['press:1','clawL'],['front'],['pulse:30','press:5'],['glide:4','back','back']]){
    assert.throws(()=>Contract.schedule(p));
  }
  const s=Contract.schedule(['clawR','pulse:25','back','front']);
  assert.deepEqual(s.actions.map(a=>a.start),[0,10,16,22]);
  assert.equal(s.seconds,31);
});
test('extent includes overhanging cap and rotated corners',()=>{
  const p=Town.layout().at(-1);
  const a=Contract.measure([p],[[6,2.95,0,0,0,0,1]]);
  assert.deepEqual(a.outside,[0]);assert.deepEqual(a.above,[0]);
  assert.ok(Math.abs(a.height-4.06)<1e-8 && Math.abs(a.excess-.1)<1e-8);
  const b=Contract.measure([p],[[0,1,0,0,0,Math.SQRT1_2,Math.SQRT1_2]]);
  assert.ok(Math.abs(b.height-3.1)<1e-8);
});
test('inspection uses the entire structure, tests three rule sets',async()=>{
  const r=await simulate(['clawL']);
  assert.ok(r.frames[0][60][1]<1);
  const score=Contract.judge(r);
  assert.ok(score.height>10 && score.mixed===null && score.strict===null && score.economic>0);
  assert.equal(Contract.judge({...r,settled:false}).economic,null);
});
test('a real incident triggers one charge per shop part',async()=>{
  const r=await simulate(['press:-16']);
  const s=Contract.judge(r);
  assert.ok(s.damage.length>0);
  assert.equal(new Set(s.damage.map(d=>d.name)).size,s.damage.length);
  assert.ok(s.repair>0);assert.equal(s.strict,null);
  assert.equal(s.mixed,s.tools+s.cleanup+s.repair);
});
test('a later action preserves the earlier trajectory, replay matches batch scoring',async()=>{
  const short=await simulate(['pulse:70'],true);
  const full=await simulate(['pulse:70','back'],true);
  for(let i=0;i<=6*Town.Hz;i++)assert.deepEqual(full.frames[i].slice(0,61),short.frames[i]);
  assert.ok(full.contacts.some(c=>c.kind==='tool' && c.tick>6*Town.Hz));
  const s=Contract.judge(full);
  assert.deepEqual(s,Contract.judge(await simulate(['pulse:70','back'])));
  assert.ok(s.damage.some(c=>c.part===0));assert.equal(s.mixed,null);
});
