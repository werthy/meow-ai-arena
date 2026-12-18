'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {spawnSync} = require('node:child_process');
const {parse} = require('../challenges/mill/judge.cjs');
const {player} = require('../pack.cjs');
const {entry} = require('../entries/cloth.js');

test('fixed practice starts accept the workbench export but reject overrides', () => {
  const {from, heading, ...data} = entry();
  assert.deepEqual(parse(JSON.stringify(data)), entry());
  for (const extra of [{from:'quay'}, {heading:1}, {limit:1}, {route:[[12,200]]},
    {script:'x = 0'}, {playback:[]}, {pilot:'anything'}, {powered:false}]) {
    assert.throws(() => parse(JSON.stringify({...data, ...extra})));
  }
  assert.throws(() => parse(' '.repeat(120001)), /120 KB/);
});

test('the isolated player kit can judge one JSON entry with no examples or archive', t => {
  const temp = fs.mkdtempDisposableSync(path.join(os.tmpdir(), 'mill-test-'));
  t.after(() => temp.remove());
  const dir = temp.path;
  const kit = player(dir);
  assert.equal(player(dir), kit);
  const manifest = fs.readFileSync(path.join(kit, 'SHA256SUMS'), 'utf8').trim().split('\n');
  const names = manifest.map(line => {
    const [digest, name] = line.split('  ');
    const bytes = fs.readFileSync(path.join(kit, name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), digest);
    assert.doesNotMatch(name, /entries|archive|viewer|\.local|models|tests/);
    if (!name.endsWith('kit.min.js')) {
      assert.doesNotMatch(bytes.toString(), /山羊号|帆布甲|clothA|27\.51 秒|侧翻停轮/);
    }
    return name;
  });
  for (const file of ['LICENSE', 'shared/physics/THREE-LICENSE', 'shared/physics/APACHE-2.0', 'PLAYER.md']) {
    assert.ok(names.includes(file));
  }
  const file = path.join(dir, 'entry.json');
  const run = data => {
    fs.writeFileSync(file, '\uFEFF' + JSON.stringify(data));
    return spawnSync(process.execPath, ['contraptions/challenges/mill/judge.cjs', file],
      {cwd:kit, encoding:'utf8', windowsHide:true});
  };
  const success = run(entry());
  assert.equal(success.status, 0, success.stderr);
  const verdict = JSON.parse(success.stdout);
  assert.equal(verdict.result.step, 4952);
  assert.equal(verdict.controlCost.total, 52);
  const invalid = run({...entry(), heading:-1});
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.match(invalid.stderr, /朝东/);
  fs.writeFileSync(path.join(kit, 'private.json'), '{}');
  assert.throws(() => player(dir), /已变化/);
});
