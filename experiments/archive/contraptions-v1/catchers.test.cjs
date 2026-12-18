'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { designs, tray, validate, simulate } = require('./catchers.js');
const { winners } = require('./catchers.json');

test('watchable designs are the two grid winners, all four use equal stock', () => {
  for (const [i,id] of ['flat','cup'].entries()) {
    assert.deepEqual(designs[id], tray(...winners[i].parameters));
  }
  for (const id of ['flat','cup','down','noRim']) {
    assert.ok(Math.abs(validate(designs[id])-1.104)<1e-8);
  }
});

test('the same contacts drive the win condition and spectator clock', async () => {
  for (const [id,speed,holds] of [['cup',14,true],['noRim',14,false],['down',14,true],
                                    ['down',28,false],['cup',28,true]]) {
    const { result:r, holding, hz } = await simulate({design:designs[id],speed});
    assert.equal(holding.at(-1),r.held);
    assert.equal(Math.max(...holding),r.longest);
    assert.equal(r.held>=hz,holds);
    assert.ok(r.longest>=hz);
    assert.ok(holding.every((n,t) => !n || n === holding[t-1]+1));
  }
});
