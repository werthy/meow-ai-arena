'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const L=require('../rounds/contracts/ledger.cjs');
const K=require('../rounds/contracts/kit.cjs');
const B=require('../rounds/contracts/bench.cjs');
const {inspect}=require('../rounds/contracts/inspect.cjs');

test('the published inspection opens the original seal and both seats received the same first brief',()=>{
  const book=L.read();
  L.validate(book);
  assert.equal(book.groups.reduce((n,g)=>n+g.state.valid,0),96);
  assert.equal(book.groups.reduce((n,g)=>n+g.state.errors,0),16);
  assert.equal(book.inventory.length,57);
  for(const task of Object.keys(K.tasks)){
    const groups=book.groups.filter(g=>g.task===task);
    const edition=B.prompt(task,[],'',true);
    assert.ok(groups.every(g=>g.calls[0].hash===K.sha(edition)));
    assert.match(edition,/slider 沿局部 x/);
    const newEdition=B.prompt(task,[]);
    assert.doesNotMatch(newEdition,/slider 沿局部 x/);
    assert.match(newEdition,/接触面的法线/);
    assert.match(newEdition,/joint5/);
  }
  book.reveal.unload.mass-=.01;
  assert.throws(()=>L.checkSeal(book.reveal));
});
test('the ledger rejects swapped selection, forged bills and unaccounted trials',()=>{
  for(const change of [g=>g.state.best++,g=>g.bids[0].score.cents++,g=>g.calls.at(-1).ids.pop()]){
    const book=L.read();
    change(book.groups[0]);
    assert.throws(()=>L.validate(book));
  }
  const book=L.read();
  assert.ok(book.groups.every(g=>g.bids.every(a=>!('raw' in a||'memo' in a||'feedback' in a))));
  book.groups[0].bids[0].entry.plan='</script>';
  assert.ok(!L.encode(book).includes('</script>'));
});
test('contact observer preserves the official tally and distinguishes cargo still on a vehicle',async()=>{
  const g=L.read().groups.find(g=>g.task==='unload'&&g.seat==='kimi');
  const a=g.bids.find(a=>a.id===g.state.best);
  const events=await inspect(g.task,a);
  assert.equal(a.score.points,3);
  assert.deepEqual(events.find(e=>e.key==='load3').onVehicle,[true,true,true]);
  assert.ok(!events.some(e=>e.clear));
});
test('the same demolition plans run on the published and sealed sites',async()=>{
  const book=L.read();
  const g=book.groups.find(g=>g.task==='precision'&&g.seat==='kimi');
  const a=g.bids.find(a=>a.id===g.state.best);
  for(const site of [false,true]){
    const events=site?await inspect(g.task,{entry:a.entry,...g.inspection},book.reveal.precision):
      await inspect(g.task,a);
    assert.equal(events.find(e=>e.key==='impact').step,1003);
    assert.equal(events.some(e=>e.title?.includes('西侧货柜受损')),site);
  }
});
