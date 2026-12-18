'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const C=require('../rounds/songwan/contest.js');
const T=require('../rounds/songwan/trial.cjs');
const L=require('../rounds/songwan/ledger.cjs');
const A=require('../rounds/songwan/review.cjs');
const {bay}=require('../pack.cjs');

test('the same first prompt goes to every seat, and batches stop at a full score',()=>{
  const book=L.read();
  const expected=new Set(Object.keys(C.tasks).flatMap(task=>Object.keys(L.roster).map(s=>task+'/'+s)));
  for(const g of book){
    assert.ok(expected.delete(g.task+'/'+g.seat));
    L.validate(g);
    assert.ok(!Object.hasOwn(g,'raw')&&!Object.hasOwn(g,'trace'));
    for(const a of g.attempts){
      assert.ok(!Object.hasOwn(a,'raw'));
      if(!a.error)assert.ok(T.best(g.attempts));
    }
  }
  assert.equal(expected.size,0);
  const stats=A.summarize(book);
  for(const d of Object.values(stats)){
    assert.equal(d.attempts,d.valid+Object.values(d.invalid).reduce((a,b)=>a+b,0));
    assert.ok(d.first<=d.batch1&&d.batch1<=d.solved&&d.solved<=d.seats);
    assert.ok(d.attempts<=d.seats*12);
  }
  assert.deepEqual(book.filter(g=>g.corrected).map(g=>[g.seat,g.task,g.corrected]),[['kimi','timber',[1,2]]]);
});

test('the report links every seat to its scored drawing and time, including ties',()=>{
  const book=L.read();
  const md=fs.readFileSync(path.join(__dirname,'../rounds/songwan/RESULTS.md'),'utf8');
  for(const g of book){
    const a=T.best(g.attempts),s=a.score;
    const label=s.step?(s.step/180).toFixed(2)+' 秒':g.task==='timber'?'0 根':'未完成';
    const url='index.html#'+g.task+'/'+g.seat+'/'+a.batch+'.'+a.slot;
    assert.ok(md.includes('['+label+']('+url+')'),url);
  }
  for(const [,href] of md.matchAll(/\]\(index\.html#([^)]+)\)/g)){
    const [task,seat,draft,start='0']=href.split('/');
    const g=book.find(g=>g.task===task&&g.seat===seat);
    const a=g?.attempts.find(a=>a.batch+'.'+a.slot===draft);
    assert.ok(a?.entry&&Number(start)>=0&&Number(start)<(a.score.step??8100)/180,href);
  }
});

test('the replay bundles data, runtime and licenses without private logs, CLI or example solutions',()=>{
  const html=bay('rounds/songwan');
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"|file:\/\/\/|localhost:|\.local\/songwan|--api-key|\.agent-models|Examples\.rover/i);
  for(const s of ['id="licenses"','three.js authors','Apache License','meow-ai-arena contributors',
    'SongwanBook','Bay.routeMap','Workshop.paintObjectives','精选片段'])assert.ok(html.includes(s),s);
  const actual=fs.readFileSync(path.join(__dirname,'../rounds/songwan/records.js'),'utf8').replace(/\r\n/g,'\n');
  assert.equal(actual,L.serialize(L.read()));
  assert.ok(!L.serialize([{attempts:[{error:'</script><script>'}]}]).includes('<'));
});

test('the blind judge never loads drawings, the viewer, the logs or the CLI transport',()=>{
  const visited=new Set(),root=path.resolve(__dirname,'..');
  function walk(m){
    if(visited.has(m))return;
    visited.add(m);
    const file=path.relative(root,m.filename).split(path.sep).join('/');
    assert.match(file,/^(?:core\/|worlds\/bay\/land\.js$|challenges\/|rounds\/songwan\/contest\.js$|\.\.\/shared\/physics\/kit\.min\.js$)/);
    m.children.forEach(walk);
  }
  walk(require.cache[require.resolve('../rounds/songwan/contest.js')]);
});
