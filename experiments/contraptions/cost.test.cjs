'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const B=require('./islands/bay/entry.js'),cost=require('./islands/bay/cost.cjs');
const e=cost.examples();
test('pilot estimate counts syntax once, never comments, line breaks or spelling',()=>{
  const quote=script=>B.estimate({...e.clothA,script});
  const a=quote('let bearing = abs(-2)\nif (bearing > 1) {left = 0} else {right = 1}');
  const b=quote('// free\r\nlet x1=abs((-2));if(x1>1){ left=0 }else{right=1}// note');
  assert.equal(a.lines,2);
  assert.deepEqual(b,{...a,lines:1});
  assert.deepEqual(a.parts,{writes:3,branches:1,operators:2,calls:1,numbers:4});
  assert.equal(quote('left = t > 8 ? 1 : 0').parts.branches,1);
  assert.throws(()=>quote('left = unknown'),/未知变量/);
  assert.throws(()=>B.estimate({...e.four,route:[[1]]}),/路点/);
});
test('only the intermediate points cost two coordinates apiece',()=>{
  assert.deepEqual(Object.values(e).map(data=>{
    const {lines,code,points,total}=B.estimate(data);return [lines,code,points,total];
  }),[[35,115,17,149],[10,50,17,84],[10,50,4,58],[13,52,0,52],
    [13,52,0,52],[14,59,0,59],[35,115,14,143],[10,50,14,78]]);
  const sweep=Object.values(cost.sweep());
  assert.equal(sweep.length,48);
  assert.equal(new Set(sweep.map(o=>o.script)).size,48);
  assert.equal(sweep.filter(o=>B.estimate(o).points===4).length,24);
});
test('the open route never needs the recovery routine before winning',async()=>{
  const a=await B.attempt(e.open),b=await B.attempt(e.simple);
  assert.equal(a.result.step,4727);
  assert.equal(a.result.step,b.result.step);
  const end=(Math.ceil(a.result.step/3)+1)*a.stride;
  assert.deepEqual(a.frames.subarray(0,end),b.frames.subarray(0,end));
  assert.equal((await B.attempt(e.four,{record:false})).result.step,5759);
});
test('both compact sweep examples still win in the unmodified referee',async()=>{
  const all=cost.sweep();
  const rows=await cost.compare({road:all['ground-1.45-0.26-0.85'],sail:all['air-0.4-0-0.98']});
  assert.deepEqual(rows.map(r=>[r.lines,r.code,r.points,r.total,r.win]),
    [[6,36,4,44,32.55],[9,39,0,39,23.84]]);
});
test('feedback recovers a one-degree departure error that the nominal commands cannot',async()=>{
  const save=[];
  await B.attempt(e.open,{save,record:false});
  assert.equal(save.length,900);
  const turned={...e.open,heading:1};
  const live=await B.attempt(turned,{record:false});
  const tape=await B.attempt(turned,{record:false,playback:save});
  assert.ok(live.result.ok);
  assert.equal(tape.result.entered,null);
  assert.equal(tape.result.ok,false);
});
test('swapping the two submissions’ controllers and routes does not move the win to the other chassis',async()=>{
  for(const [pilot,hardware] of [[e.open,e.clothA],[e.clothA,e.open]]){
    const trial={...pilot,design:hardware.design};
    const {result}=await B.attempt(trial,{record:false});
    assert.equal(result.entered,null);
    assert.equal(result.ok,false);
  }
});
