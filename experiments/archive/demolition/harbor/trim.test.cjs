'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('./node.cjs');
const {table,steps,shift}=require('./trim.cjs');
const {samples,report,seed,delta}=require('./validation.cjs');
const tuning=require('./trim.json'),confirmation=require('./validation.json');
require('./matches.js');
const pair=PortBroadcast.find(m=>m.id==='mirror').scenes;

test('the browser and study share one control for the scheduled release position',()=>{
  const original=pair[0].plan;
  assert.equal(shift,P.shift);
  assert.deepEqual(shift(original,0),original);
  assert.throws(()=>shift(original,2.25),/偏移/);
  assert.throws(()=>shift(original,.01),/偏移/);
  for(const d of steps){
    const plan=shift(original,d);
    const [grab,...others]=plan;
    assert.deepEqual(others,original.slice(1));
    assert.deepEqual(grab.path.map(v=>v.slice(0,3).concat(v[4])),original[0].path.map(v=>v.slice(0,3).concat(v[4])));
    assert.deepEqual(grab.path.map(v=>v[3]),original[0].path.map(v=>v[3]>0?P.round(v[3]+d):v[3]));
    for(const q of pair)P.compile(q.s,plan);
  }
  assert.equal(original[0].path.at(-1)[3],5.3);
});
test('the chosen offset solves the broadcast pair and reproduces the archived loads',async()=>{
  assert.equal(tuning.length,204);
  const best=table(tuning).sort((a,b)=>b.mean-a.mean)[0];
  assert.equal(best.shift,delta);
  for(const q of pair){
    const {result:j}=await P.play(q.s,shift(q.plan,delta),true);
    const expected=tuning.find(r=>r.key[0]===q.s.id&&r.key[1]===delta);
    assert(j.pass);
    assert.equal(j.score,expected.score);assert.equal(j.after,93.38);
  }
});
test('new paired samples are disjoint from tuning layouts and all outcomes are included',()=>{
  assert.equal(confirmation.seed,seed);assert.equal(confirmation.delta,delta);
  const old=require('./rematch.cjs').layouts();
  const key=q=>JSON.stringify([q.z,q.boats,q.wave,Math.abs(q.slant)]);
  const maps=samples();
  assert(!maps.some(s=>old.some(q=>key(s)===key(q))));
  assert.equal(new Set(maps.map(key)).size,48);
  assert.deepEqual(confirmation.rows.map(r=>r.key),maps.flatMap(s=>[[s.id,0],[s.id,.75]]));
  const {groups,comparison}=report(confirmation.rows);
  assert.deepEqual(groups.map(q=>[q.pass,q.pairs,q.score,q.worst]),[[78,36,72.03,10.85],[96,48,76.86,60.04]]);
  assert.deepEqual(comparison,{won:58,tied:1,lost:37,rescued:18,broke:0});
});
