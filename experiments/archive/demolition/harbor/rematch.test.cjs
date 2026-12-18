'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const P=require('./node.cjs');
const {layouts,training,select,teams,seed}=require('./rematch.cjs');
const {ground}=require('./ground.cjs');
const fit=require('./fit.json'),extra=require('./reverse.json');
const {choice,rows,seed:recordedSeed}=require('./rematch.json');
require('./matches.js');
test('the ground control uses only the 64 public candidates and no crane',()=>{
  const publicRuns=training();
  assert.equal(publicRuns.length,64);
  assert.deepEqual(fit.rows.map(r=>r.key),publicRuns.map(t=>t.key));
  assert.deepEqual(select(fit.rows),fit.choice);
  assert.deepEqual(fit.choice,choice);
  for(const s of P.maps.concat(layouts())){
    const plan=ground(s,choice);
    P.compile(s,plan);
    assert.equal(plan.filter(t=>t.kind==='ram').length,1);
    assert(plan.every(t=>['ram','belt'].includes(t.kind)));
  }
});
test('30 unseen geometries have opposing slants and four fresh program results each',()=>{
  const maps=layouts();
  assert.equal(seed,recordedSeed);assert.equal(maps.length,60);
  assert.equal(new Set(maps.map(s=>s.id)).size,maps.length);
  assert.equal(rows.length,maps.length*teams.length);
  assert(rows.every(r=>!r.invalid&&r.score>=0&&r.score<=100));
  const pair=s=>rows.filter(q=>q.key[1]===s.id);
  for(let i=0;i<maps.length;i+=2){
    const a=maps[i],b=maps[i+1];
    assert.deepEqual({...a,id:b.id,slant:-a.slant},b);
    const first=pair(a),second=pair(b);
    assert.deepEqual(first.map(r=>r.key[2]),teams);
    assert.deepEqual(second.map(r=>r.key[2]),teams);
    for(let j=0;j<teams.length;j++){
      if(i>=36&&i<48&&teams[j]==='A')continue;
      assert.equal(first[j].before,second[j].before);
    }
  }
  assert.deepEqual(teams.map(t=>rows.filter(r=>r.key[2]===t&&r.pass).length),[42,59,0,44]);
  assert.deepEqual(teams.map(t=>maps.filter(s=>{
    const scores=pair(s),m=scores.find(r=>r.key[2]===t);
    return scores.every(r=>m===r||m.score>r.score);
  }).length),[5,46,0,9]);
});
test('matched controls keep the slant-sensitive program static during all 12 reversals',()=>{
  assert.equal(extra.length,12);
  let toggled=0;
  for(const r of extra){
    const [team,source,target]=r.key;
    assert.equal(team,'A');assert.equal(source.slice(0,-1),target.slice(0,-1));assert.notEqual(source,target);
    const base=rows.find(q=>q.key[1]===source&&q.key[2]===team);
    assert.equal(base.before,r.before);
    if(base.pass!==r.pass)toggled++;
  }
  assert.equal(toggled,5);
});
test('the broadcast uses local resources and nine checkable pairs in seven programs',()=>{
  const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
  const html=read('../duel.html'),ids=Array.from(html.matchAll(/ id="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,f] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    assert(!f.includes('://'));assert(fs.existsSync(__dirname+'/../'+f),f);
  }
  for(const [,id] of read('duel.js').matchAll(/\$\('([^']+)'\)/g))assert(ids.includes(id),id);
  assert.equal(PortBroadcast.length,9);
  assert.equal(PortBroadcast.filter(q=>q.tab).length,7);
  assert.equal(new Set(PortBroadcast.map(q=>q.id)).size,9);
  for(const q of PortBroadcast){
    const [a,b]=q.scenes;
    if(q.id!=='mirror')assert.deepEqual(a.s,b.s);
    else{
      assert.deepEqual(a.plan,b.plan);
      assert.equal(a.check[2],b.check[2]);assert.notEqual(a.check[1],b.check[1]);
    }
    if(q.id==='lot')assert.deepEqual(a.plan.slice(1),b.plan.slice(1));
    for(const o of q.scenes)P.compile(o.s,o.plan);
  }
});
test('the selected comparison uses the same fixture as all 96 changes-of-winner checks',()=>{
  const {rounds,report}=require('./series.cjs');
  for(const [i,scene] of PortBroadcast.filter(q=>q.series==='height').entries()){
    const pair=rounds(scene.scenes[0].s.id)[i];
    assert.deepEqual(scene.scenes.map(s=>s.check),pair.map(q=>[q.score,q.pass,q.before,q.after]));
  }
  const {changes,delivered,quays,stages}=report();
  assert.deepEqual(changes,[61,17,18]);assert.deepEqual(delivered,[26,10,14]);
  assert.equal(quays,10);
  assert.deepEqual(stages.map(s=>[s.armWins,s.lighterWon,s.neitherDelivered]),[[9,3,0],[25,23,32],[14,8,24]]);
});
test('the extension keeps the same quay, changes one storey and then one pickup',async()=>{
  const {raise}=require('./lift.cjs');
  require('./sea.js');require('./effects.js');
  const series=PortBroadcast.filter(q=>q.series==='height');
  assert.deepEqual(series.map(q=>q.id),['height','height5','higher']);
  const [a,b,c]=series.map(q=>q.scenes);
  assert.deepEqual({...a[0].s,floors:5},b[0].s);
  assert.deepEqual(a[0].plan,b[0].plan);
  assert.deepEqual([{...a[1].plan[0],y:10}],b[1].plan);
  assert.deepEqual(b[1],c[1]);
  assert.deepEqual(raise(b[0].plan),c[0].plan);
  assert.deepEqual([a,b,c].map(([l,r])=>Math.sign(l.check[0]-r.check[0])),[1,-1,1]);
  for(const [scene,kind] of [[a[0],null],[a[1],'楼板'],[b[0],'屋顶小屋']]){
    const {s,plan,check}=scene;
    const run=await P.play(s,plan,true),j=run.result;
    assert.deepEqual([j.score,j.pass,j.before,j.after],check);
    const events=P.freightEvents(P.preview(s,plan),run);
    assert.equal(events[0]?.name??null,kind);
    if(kind)assert(events[0].pct>=4&&events[0].out<events[0].wet);
  }
});
test('the paired wave replay has identical trajectories over all 901 pre-wave samples',async()=>{
  const [a,b]=PortBroadcast.find(q=>q.id==='mirror').scenes;
  const l=await P.play(a.s,a.plan,true),r=await P.play(b.s,b.plan,true);
  for(let i=0;i<=P.depart*P.hz;i++)assert.deepEqual(l.frames[i],r.frames[i]);
  assert(l.result.pass&&!r.result.pass);
  assert.equal(l.result.after,62.69);assert.equal(r.result.after,45.28);
});
