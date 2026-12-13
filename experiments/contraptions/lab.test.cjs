'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { designs, lowerTip, simulate, validate } = require('./machines.js');

test('equal stock on the same chassis, attached through real faces', () => {
  for (const d of [designs.low,designs.hook,designs.tall,lowerTip(3.5)]) {
    assert.ok(Math.abs(validate(d)-1.104)<1e-8);
  }
  for (const at of [[0,2,0],[0,0,0],[0,0.5,NaN],[6,0,0],[1.8,0.75,0]]) {
    assert.throws(() => validate({ parts: [{ at, size: [1,1,1] }] }));
  }
  assert.throws(() => lowerTip(-1));
});

test('idle towers and disconnected power stay put', async () => {
  for (const course of ['thin','thick']) {
    for (const design of [null,designs.hook]) {
      const { result: r } = await simulate({course,design,powered:false,record:false});
      assert.equal(r.hit,null);
      assert.equal(r.first,null);
      assert.ok(r.carX<0.01 && r.drift<0.01 && r.minY>5.38);
    }
  }
});

test('first toy demo matches on fresh worlds and without recording', async () => {
  const options = { design: designs.hook };
  const a = await simulate(options), b = await simulate(options);
  assert.deepEqual(a.frames,b.frames);
  assert.equal(a.frames.length,(a.steps+1)*a.stride);
  assert.ok(a.frames.every(Number.isFinite));
  assert.deepEqual(a.result,(await simulate({...options,record:false})).result);
  assert.deepEqual(a.result.layers,[5]);
  assert.equal(a.result.longest,194);
  assert.equal(a.result.hit,514);
  assert.equal(a.result.held,0);
  const low = await simulate({design:designs.low});
  assert.deepEqual(low.result.layers,[1]);
  assert.equal(low.result.hit,460);
});

test('lowering one block reverses outcomes on the two towers', async () => {
  const ticks = [];
  for (const course of ['thin','thick']) {
    for (const drop of [0.2,1.5]) {
      const { result: r } = await simulate({ course, design:lowerTip(drop) });
      ticks.push([r.hit,r.held]);
    }
  }
  assert.deepEqual(ticks, [[null,705],[429,0],[332,0],[null,573]]);
});
