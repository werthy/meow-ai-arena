'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const K=require('../rounds/workshop/kit.cjs');
const B=require('../rounds/workshop/bench.cjs');
const first=require('../rounds/songwan/ledger.cjs');
const ledger=require('../rounds/workshop/ledger.cjs');

test('public results require an unbroken trail, stop immediately and count valid attempts separately',()=>{
  const a=first.read().find(g=>g.task==='bell'&&g.seat==='astra63').attempts[0];
  const hash=B.sha('one test request');
  const group={
    seat:'kimi',task:'bell',name:K.seats.kimi,mode:'tool',status:'won',original:true,
    calls:[{hash,ids:[1]},{hash,ids:[2]}],
    attempts:[{id:1,error:'</script>'},{...a,id:2,number:1}]
  };
  ledger.validate([group],true);
  assert.throws(()=>ledger.validate([group]));
  assert.throws(()=>ledger.validate([group,group],true));
  assert.ok(!ledger.encode([group]).includes('<'));
  const s=ledger.stats([group]).all;
  assert.deepEqual([s.firstDraft,s.by1,s.valid,s.errors,s.calls],[0,1,1,1,2]);
  for(const corrupt of [
    g=>g.status='budget',g=>g.original=false,g=>g.calls[0].ids=[],
    g=>g.attempts[1].number=2,g=>g.attempts[1].error='also failed',
    g=>{g.attempts.push({...g.attempts[1],id:3,number:2});g.calls[1].ids.push(3)},
    g=>g.calls.unshift(...Array(10).fill({hash,ids:[],error:'malformed'}))
  ]){
    const copy=structuredClone(group);
    corrupt(copy);
    assert.throws(()=>ledger.validate([copy],true));
  }
});

test('the ten-minute exercise is separate, timber only and cannot accept another trial after expiry',async t=>{
  const tmp=fs.mkdtempDisposableSync(path.join(os.tmpdir(),'bay-postgame-'));
  t.after(()=>tmp.remove());
  const dir=path.join(tmp.path,'kit');
  K.kit(dir);
  fs.copyFileSync(path.join(__dirname,'../rounds/workshop/extra.cjs'),path.join(dir,'extra.cjs'));
  const main=require(path.join(dir,'sim.cjs'));
  const extra=require(path.join(dir,'extra.cjs'));
  assert.equal(extra.status().closed,false);
  assert.equal(extra.status().valid,0);
  await assert.rejects(()=>extra.trial('mill',{}),/仅用于运木/);
  await extra.trial('timber',{});
  assert.equal(extra.history().length,1);
  assert.deepEqual(main.history('timber'),[]);
  fs.writeFileSync(path.join(dir,'extra/start.json'),JSON.stringify({start:Date.now()-600000}));
  await assert.rejects(()=>extra.trial('timber',{}),/加时结束/);
  assert.equal(extra.status().seconds,0);
});
