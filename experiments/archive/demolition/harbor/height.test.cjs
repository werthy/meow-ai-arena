'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./node.cjs');
const {heights,plans,report,verify}=require('./height.cjs');
const {samples}=require('./validation.cjs');
const archive=require('./height.json');
const {raise,report:compare}=require('./lift.cjs');

test('three to five storeys settle without tools or contact with the neighbors',async()=>{
  const layouts=samples();
  for(const floors of heights)for(const s of [layouts[0],layouts.at(-1)]){
    const site={...s,floors},{count}=P.describe(site);
    assert.equal(count,floors*12+1);
    const {frames,result}=await P.play(site,[],true);
    assert(result.safe&&result.intact);assert.equal(result.score,0);
    for(const [i,pose] of frames.at(-1).slice(0,count).entries())
      assert(Math.hypot(...[0,1,2].map(k=>pose[k]-frames[0][i][k]))<.08);
  }
});
test('the four-storey control matches the original validation set exactly',()=>{
  verify(archive);
  const data=report(archive);
  assert.equal(data.length,9);
  const group=data.filter(r=>r.height===4);
  assert.deepEqual(group.slice(0,2).map(q=>q.pass),[78,96]);
  for(const r of data)assert(r.pass<=96&&r.wins<=96&&r.pairs*2<=r.pass);
  assert.deepEqual(data.filter(q=>q.variant==='B+').map(q=>[q.pass,q.pairs,q.below,q.lost]),
    [[76,37,4,16],[96,48,0,0],[51,24,4,41]]);
  const five=archive.filter(q=>q.key[1]===5);
  assert.equal(five.filter((q,i)=>q.key[2]==='G'&&q.pass&&!five[i-1].pass&&!five[i-2].pass).length,8);
});
test('each height uses a solver-generated grab and a roof-relative direct control',()=>{
  for(const floors of heights){
    const site={...samples()[0],floors};
    const [b,adjusted,direct]=plans(site);
    assert.deepEqual(b.slice(1),adjusted.slice(1));
    assert.equal(direct.length,1);
    assert.equal(direct[0].y,P.round(2.2*floors-1));
    for(const plan of [b,adjusted,direct])P.compile(site,plan);
  }
});
test('raising only the pickup and loaded leg helps some five-storey scenes and hurts others',()=>{
  const s={...samples()[0],floors:5};
  const [,plan]=plans(s),raised=raise(plan),expected=structuredClone(plan);
  assert.deepEqual(plan[0].path.slice(1,5).map(p=>p[2]),[5.88,5.88,6.43,6.43]);
  for(const [i,h] of [8.08,8.08,8.63,8.63].entries())expected[0].path[i+1][2]=h;
  assert.deepEqual(raised,expected);P.compile(s,raised);
  const {summary,rescued,broke}=compare(require('./lift.json'));
  assert.deepEqual(summary.map(q=>[q.pass,q.pairs,q.below,q.lost]),[[51,24,4,41],[63,30,16,17]]);
  assert.equal(rescued,30);assert.equal(broke,18);
});
