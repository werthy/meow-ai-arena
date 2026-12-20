'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {bay}=require('../pack.cjs');
const L=require('../rounds/contracts/ledger.cjs');
const {money}=require('../core/prices.js');
const source=name=>readFileSync(path.join(__dirname,'../rounds/contracts',name),'utf8');
const book=L.read();
const Bay={};
vm.runInNewContext(source('picks.js'),{Bay,BayBids:book});
function end(task,key){
  const [seat,id]=key.split('.');
  const g=book.groups.find(g=>g.task===task&&g.seat===seat);
  assert.ok(g,key);
  const row=id==='x'?g.inspection:g.bids.find(a=>a.id===Number(id));
  assert.ok(row,key);
  const complete=task==='unload'?row.score.points===4:row.score.points>0;
  return complete?Math.ceil(row.score.step/3):2700;
}
test('both drawings and every note on the shared timeline are reachable',()=>{
  const pairs=new Set();
  for(const {task,keys,cues,start=0} of Bay.tenderPicks){
    const key=task+'/'+keys.join('/');
    assert.ok(!pairs.has(key));pairs.add(key);
    assert.equal(keys.length,2);
    const limit=Math.max(...keys.map(k=>end(task,k)));
    assert.ok(start>=0&&Math.round(start*60)<=limit);
    assert.equal(cues[0][0],0);
    let last=-1;
    for(const [time,note] of cues){
      assert.ok(time>last&&note.length>8&&Math.round(time*60)<=limit,key);
      last=time;
    }
  }
  for(const task of ['unload','precision']){
    assert.ok(pairs.has(task+'/codex.x/kimi.x'));
    const ids=book.groups.filter(g=>g.task===task).map(g=>g.seat+'.'+g.state.best);
    assert.ok(pairs.has(task+'/'+ids.join('/')));
  }
});
test('the review lists the actual award, quote, time and inspection for each bid',()=>{
  const text=source('RESULTS.md');
  for(const g of book.groups){
    const {id,number,entry,score}=g.bids.find(a=>a.id===g.state.best);
    const row=text.split('\n').find(row=>row.includes(entry.design.name));
    assert.ok(row);
    const result=row.replaceAll('**','').trim();
    assert.ok(result.endsWith('| '+[number+' / '+id,score.points,money(score.cents),
      (score.step/180).toFixed(2)+' 秒',g.inspection.score.points].join(' | ')+' |'),result);
  }
  for(const [,key] of text.matchAll(/\]\(index\.html#([^)]+)\)/g)){
    const [task,left,right,s='0']=key.split('/');
    assert.ok(['unload','precision'].includes(task));
    if(!left||left==='test')continue;
    assert.ok(+s>=0&&Math.round(+s*60)<=Math.max(end(task,left),end(task,right)),key);
  }
});
test('the standalone viewer embeds the kit and its licenses but excludes operator data',()=>{
  const html=bay('rounds/contracts');
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"|file:\/\/\/|localhost:|\.local\/contracts|--api-key|\.agent-models|Examples\.rover/i);
  assert.doesNotMatch(source('records.js'),/\\Users\\|\/Users\/|\b(?:authorization|api[_-]?key|password|secret)\b|https?:\/\/|"(?:feedback|memo|raw)":/i);
  for(const s of ['id="licenses"','three.js authors','Apache License','meow-ai-arena contributors',
    'Bay.tenderPicks','Bay.watchBids','globalThis.BayBids','按新价重选','离车停稳','图纸对照'])assert.ok(html.includes(s),s);
});
