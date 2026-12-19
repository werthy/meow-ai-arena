'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const B=require('../rounds/workshop/bench.cjs');
const K=require('../rounds/workshop/kit.cjs');
const L=require('../rounds/songwan/ledger.cjs');
const tool=require('../rounds/workshop/tool.cjs');
const {host,records}=require('../rounds/workshop/host.cjs');

test('simulator calls can scan literals or geometry, with no prototype or arbitrary code access',()=>{
  const base={script:'left=1',design:{parts:[{size:[1]}]}};
  const rows=[{id:3,proposal:base}];
  function scan(scan){return tool.unpack(JSON.stringify({ref:3,scan}),rows).list}
  const a=scan({path:'design.parts.0.size.0',values:[2,3]});
  assert.deepEqual(a.map(x=>x.design.parts[0].size[0]),[1,2,3]);
  assert.deepEqual(scan({find:'left=1',values:['left=0']}).map(x=>x.script),['left=1','left=0']);
  for(const p of ['design.parts.length','__proto__.x','constructor.name','script'])
    assert.throws(()=>scan({path:p,values:[1]}));
  assert.throws(()=>scan({find:'missing',values:[2]}));
  assert.throws(()=>tool.unpack('{"ref":2}',rows));
  assert.deepEqual(tool.remaining(Array(5).fill({valid:0})),{turns:5,fixes:0});
});

test('external tool loop feeds back only its own drawings, preserves replies and stops at first win',async t=>{
  assert.equal(typeof require('../rounds/songwan/host.cjs').ask,'function');
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'bay-tool-'));
  t.after(()=>tmp.remove());
  const a=L.read().find(g=>g.task==='bell'&&g.seat==='astra63').attempts[0];
  let i=0;
  const send=(id,p)=>{
    assert.equal(id,'kimi');
    assert.ok(p.length<12000&&!p.includes('拆风车'));
    if(++i===1)return 'broken';
    if(i===2){assert.match(p,/broken/);return JSON.stringify({...a.entry,script:'left=noSuchVariable'})}
    assert.match(p,/noSuchVariable/);
    return JSON.stringify({ref:1,script:a.entry.script,variants:[{}],probe:{from:0,to:0.5,dt:0.1}});
  };
  for(let j=0;j<2;j++)await host('kimi',['bell'],send,tmp.path,()=>{});
  assert.equal(i,3);
  const turns=records(tmp.path,'bell');
  assert.deepEqual(turns.map(a=>a.valid),[0,0,1]);
  assert.equal(turns[2].probe.samples.length,6);
  assert.equal(B.history(path.join(tmp.path,'runs'),'bell')[1].digest,a.digest);
});

test('standalone workshop has the real simulator, no designs, exact first-round verdict and a first-pass lock',async t=>{
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'bay-open-'));
  t.after(()=>tmp.remove());
  const dir=path.join(tmp.path,'kit');
  const hash=K.kit(dir);
  assert.throws(()=>K.kit(dir),/拒绝覆盖/);
  const manifest=fs.readFileSync(path.join(dir,'SHA256SUMS'),'utf8');
  assert.doesNotMatch(manifest,/entries|tests|archive|records|models|\.local|RESULTS/);
  const sim=require(path.join(dir,'sim.cjs'));
  const a=L.read().find(g=>g.task==='bell'&&g.seat==='astra63').attempts[0];
  const task='bell';
  assert.throws(()=>sim.parse(task,{...a.entry,script:'left=window()'}));
  assert.throws(()=>sim.status('../test'));
  assert.deepEqual(sim.history(task),[]);
  const bad=await sim.trial(task,{...a.entry,heading:33});
  assert.ok(bad.record.error);
  assert.equal(bad.state.valid,0);
  const {record,run,state}=await sim.trial(task,{...a.entry,plan:'响'.repeat(121)});
  assert.equal(record.entry.plan.length,120);
  assert.equal(record.proposal.plan.length,121);
  assert.equal(record.digest,a.digest);
  assert.deepEqual(record.score,a.score);
  assert.equal(run.frames.length,2701*run.stride);
  assert.deepEqual(state,{valid:1,errors:1,won:true,closed:true});
  await assert.rejects(()=>sim.trial(task,a.entry),/已结算/);
  assert.equal(sim.status('mill').closed,false);
  assert.equal(K.kit(dir,true),hash);
  fs.appendFileSync(path.join(dir,'sim.cjs'),' ');
  assert.throws(()=>K.kit(dir,true),/已变化/);
});

test('only complete delivery ends the trial early. Failed drawings have a separate limit',()=>{
  const partial=Array.from({length:35},()=>({task:'timber',score:{points:2}}));
  assert.equal(B.state(partial).closed,false);
  assert.equal(B.state([...partial,partial[0]]).closed,true);
  assert.equal(B.state([...partial,{task:'timber',score:{points:3}}]).won,true);
  assert.equal(B.state(Array(24).fill({error:'bad'})).closed,true);
});
