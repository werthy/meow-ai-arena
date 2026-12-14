'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
const {identity,parse,judge,prompt,problem}=require('./workshop/blind/judge.cjs');
const lock=require('./workshop/blind/B01.lock.json');
const W=require('./workshop/fixtures.js');
const reply=machine=>JSON.stringify({plan:'仅作裁判单元测试',machine});

test('B01 fixes the task, sources and settings without importing the gallery',async()=>{
  const {runtime,...recipe}=identity();
  assert.deepEqual(recipe,{files:lock.files,rules:lock.rules});
  assert.equal(runtime.length,4);
  assert.equal(await prompt([]),problem);
  for (const machine of Object.values(W.designs)) assert.ok(!problem.includes(machine.name));
  assert.doesNotMatch(problem,/fixtures|\.local|\.json|README|^[A-Z]:/m);
  const loaded=execFileSync(process.execPath,['-e',
    "require('./judge.cjs'); console.log(JSON.stringify(Object.keys(require.cache)))"],
  {cwd:join(__dirname,'workshop/blind'),encoding:'utf8'});
  assert.doesNotMatch(loaded,/fixtures|archive|survey|delivery|stage\.js/);
});

test('B01 ignores damage, rejects rule overrides and never edits a machine to make it pass',async()=>{
  const raw=reply(W.arch());
  const verdict=await judge('• '+raw+'\n');
  assert.equal(verdict.ok,true);
  assert.equal(verdict.rate,180);
  assert.ok(verdict.result.breaks.some(Boolean));
  assert.deepEqual(parse(raw).machine,W.arch());
  const again=await judge(raw);
  assert.deepEqual(again,verdict);
  for (const bad of ['context '+raw,raw+raw,'{"plan":"x","machine":{}}',
    JSON.stringify({...JSON.parse(raw),unbreakable:true}),reply({...W.arch(),speed:99})]) {
    assert.equal((await judge(bad)).valid,false);
  }
});

test('a seat gets only its own observations, stops on success or after three replies',async()=>{
  const miss=reply(W.arch({brace:true}));
  const draft=await prompt([miss]);
  assert.ok(draft.startsWith(problem));
  assert.match(draft,/第 2 稿/);
  assert.ok(draft.includes(miss));
  assert.match(draft,/"poses":/);
  assert.doesNotMatch(draft,/fingerprint/);
  await assert.rejects(prompt([reply(W.arch())]),/已通过/);
  await assert.rejects(prompt([miss,miss,miss]),/三稿/);
});
