'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {bay} = require('../pack.cjs');
const root = path.resolve(__dirname, '..');

test('the judge loads only the runtime, task and map, without example designs', () => {
  const start = require.resolve('../challenges/mill/submission.js');
  require(start);
  const seen = new Set();
  function visit(module) {
    if (seen.has(module)) return;
    seen.add(module);
    const file = path.relative(root, module.filename).split(path.sep).join('/');
    assert.match(file, /^(?:core\/|worlds\/bay\/land\.js$|challenges\/mill\/|\.\.\/shared\/physics\/kit\.min\.js$)/);
    for (const child of module.children) visit(child);
  }
  visit(require.cache[start]);
});

test('the page works from the active tree and packs all scripts and licenses', () => {
  const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const [,file] of page.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    const local = path.posix.normalize(file);
    assert.match(local, /^(?:core|viewer|worlds|challenges|entries)\/|^\.\.\/shared\/physics\/kit\.min\.js$/);
    assert.ok(fs.statSync(path.join(root, local)).isFile());
  }
  const html = bay();
  assert.doesNotMatch(html, /<script\s+src=|<link rel="stylesheet"|file:\/\/\/|localhost:/i);
  for (const label of ['id="licenses"', 'three.js authors', 'Apache License',
    'meow-ai-arena contributors', 'StreetKit.freshPhysics', '松湾城', '侧翻']) {
    assert.ok(html.includes(label), label);
  }
});
