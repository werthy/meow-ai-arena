'use strict';
const fs = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { playerFiles,standalone,workshop } = require('./pack.cjs');

test('player pack includes the same simulation and no solutions',()=>{
  const files=playerFiles();
  assert.deepEqual(files.filter(f=>!f.includes('/')),['PLAYER.md','trial.cjs','blueprint.js','lab.js']);
  for (const f of files) {
    if (f.includes('/')) continue;
    assert.doesNotMatch(fs.readFileSync(join(__dirname,f),'utf8'),/长颈鹿|饭勺|台阶勺|machines\.js|ramp\.json/);
  }
});

test('single-file spectator has no script or stylesheet dependencies',()=>{
  const html=standalone();
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"/);
  assert.match(html,/id="licenses"/);
  assert.match(html,/金球试车场/);
  assert.match(html,/StreetKit\.freshPhysics/);
});

test('the free-build workshop bundles its own editor and offline engine',()=>{
  const html=workshop();
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"/);
  for (const marker of ['奇械工坊','id="licenses"','W.openEditor','class Row','StreetKit.freshPhysics','高架点灯']) {
    assert.ok(html.includes(marker),marker);
  }
  assert.ok(!standalone().includes('W.openEditor'));
  assert.ok(playerFiles().every(p=>!p.includes('workshop')));
});
