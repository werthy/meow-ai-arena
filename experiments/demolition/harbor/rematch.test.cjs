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
test('the broadcast uses local resources and six independently checkable pairs',()=>{
  const read=f=>fs.readFileSync(__dirname+'/'+f,'utf8');
  const html=read('../duel.html'),ids=Array.from(html.matchAll(/ id="([^"]+)"/g),m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,f] of html.matchAll(/(?:src|href)="([^"]+)"/g)){
    assert(!f.includes('://'));assert(fs.existsSync(__dirname+'/../'+f),f);
  }
  for(const [,id] of read('duel.js').matchAll(/\$\('([^']+)'\)/g))assert(ids.includes(id),id);
  assert.equal(PortBroadcast.length,6);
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
test('the paired wave replay has identical trajectories over all 901 pre-wave samples',async()=>{
  const [a,b]=PortBroadcast.find(q=>q.id==='mirror').scenes;
  const l=await P.play(a.s,a.plan,true),r=await P.play(b.s,b.plan,true);
  for(let i=0;i<=P.depart*P.hz;i++)assert.deepEqual(l.frames[i],r.frames[i]);
  assert(l.result.pass&&!r.result.pass);
  assert.equal(l.result.after,62.69);assert.equal(r.result.after,45.28);
});
