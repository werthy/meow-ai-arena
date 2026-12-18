'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { folding, simulate, validate, designs } = require('./machines.js');

test('spinning arm has limited travel and no added blocks in this fixture', () => {
  for (const args of [[5.5,1],[3,5],[1,Infinity],[3,1,-2],[4,-2]]) {
    assert.throws(()=>validate(folding(...args)));
  }
  assert.throws(()=>validate({...folding(3,2),parts:designs.low.parts}));
});

test('motion, gate removal and axle power each change the result', async () => {
  const trial = (design,opts)=>simulate({course:'gate',design,...opts});
  const a = await trial(designs.long);
  const b = await trial(folding(4.4,3.5));
  assert.deepEqual([a.result.roof,a.result.cleared,a.result.top,a.result.hit],[131,181,447,577]);
  assert.equal(b.result.cleared,null);
  assert.equal(b.result.hit,null);
  assert.ok(a.result.jointError<0.01 && b.result.jointError<0.01);
  assert.ok((await trial(b.design,{removeGate:true})).result.hit!==null);
  assert.ok((await trial(b.design,{speed:28})).result.hit!==null);
  assert.equal((await trial(folding(4.4,0))).result.hit,null);
  const y = tick=>a.frames[tick*a.stride+7*a.arm+5];
  assert.ok(Math.abs(y(135))>Math.abs(y(180)) && Math.abs(y(450))>0.6);
  assert.deepEqual((await trial(a.design)).frames,a.frames);
});

test('an idle target stays up and the rigid controls fail at different points', async () => {
  for (const design of [null,designs.low,designs.hook]) {
    const {result:r}=await simulate({course:'gate',design});
    assert.equal(r.hit,null);
    assert.ok(r.minY>5.3);
    assert.equal(r.roof!==null,design===designs.hook);
    assert.equal(r.cleared!==null,design===designs.low);
  }
});
