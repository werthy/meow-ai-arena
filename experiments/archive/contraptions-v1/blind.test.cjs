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
    "require('./judge.cjs'); console.log(JSON.stringify(Object.keys(require.cache).map(f=>require('node:path').relative(process.cwd(),f))))"],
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

test('B01 signed-off drawings reproduce and the two broadcast variants remain separate',async()=>{
  const {checkVersion,audit}=require('./workshop/blind/verify.cjs');
  const entries=require('./workshop/blind/entries.js');
  const record=require('./workshop/blind/record.json');
  const {blind}=require('./pack.cjs');
  checkVersion(false);
  const summaries=await audit();
  if (JSON.stringify(identity().runtime)===JSON.stringify(lock.runtime)) {
    assert.deepEqual(summaries,record.blind);
  }
  for (const [id,d] of Object.entries(entries)) {
    assert.equal(summaries[id].ok,id!=='k1');
    assert.equal(summaries[id].reply,record.blind[id].reply);
    assert.ok(W.validate(d.machine)>0);
  }
  const html=blind();
  assert.match(html,/<body data-start="blind">/);
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"|[A-Z]:[\\/]Users[\\/]|DEEPSEEK_API_KEY/);
  assert.match(html,/终点定格/);
  assert.match(html,/尾槌长车/);
});

test('B01 photo finish reads actual replay frames and does not round a miss into a win',async()=>{
  const show=require('./workshop/blind/show.js');
  const entries=require('./workshop/blind/entries.js');
  const original=structuredClone(entries.b1.machine);
  const moved=show.moved(0.80);
  assert.deepEqual(moved,show.extras.tail80);
  assert.deepEqual(entries.b1.machine,original);
  const free=await W.run(moved,'bell');
  assert.ok(free.result.ok&&free.result.breaks[0]);
  const left=await W.run(moved,'bell',{unbreakable:true});
  const right=await W.run(show.extras.tail79,'bell',{unbreakable:true});
  assert.equal(left.result.ok,false);
  assert.equal(right.result.ok,true);
  const {x,tick}=show.closest(left);
  assert.ok(x<10&&x>9.999);
  assert.ok(right.frames[tick*right.stride]>10);
  assert.equal(left.result.maxX,10);
  assert.equal(show.stages.length,5);
  for (const [,a,b] of show.stages) {
    for (const key of [a,b]) {
      assert.ok(entries[key]||show.extras[key]);
      assert.notEqual(show.note(key,false)[0],show.note(key,true)[0]);
    }
  }
});

test('seat preview and unapproved API invocations cannot start a model call',async()=>{
  const {plan,play}=require('./workshop/blind/seat.cjs');
  const api=['--seat','deepseek','--model','deepseek-flash'];
  const cli=['--seat','kimi','--model','kimi-code/example'];
  const never=()=>assert.fail('unexpected call');
  assert.deepEqual(await play(plan(api),never,never),[]);
  assert.deepEqual(await play(plan(cli),never,never),[]);
  assert.throws(()=>plan([...api,'--run']),/未授权/);
  assert.throws(()=>plan([...cli,'--allow-paid']),/订阅/);
  assert.throws(()=>plan([...api,'--attempts','4']));
  assert.throws(()=>plan([...cli,'--base-url','https://example.org']));
  assert.ok(plan([...api,'--run','--allow-paid']).paid);
});

test('a fresh seat can replay the two real Kimi replies locally without extra hints',async()=>{
  const {plan,play}=require('./workshop/blind/seat.cjs');
  const {k1,k2}=require('./workshop/blind/entries.js');
  const {createHash}=require('node:crypto');
  const {blind}=require('./workshop/blind/record.json');
  const spec=plan(['--seat','kimi','--model','kimi-code/test','--run']);
  const files={},questions=[],replies=[k1,k2];
  const scores=await play(spec,(_,question)=>{
    questions.push(createHash('sha256').update(question).digest('hex'));
    return '• '+JSON.stringify(replies.shift());
  },(file,content)=>files[file]=content);
  assert.deepEqual(questions,[blind.k1.request,blind.k2.request]);
  assert.deepEqual(scores.map(s=>s.ok),[false,true]);
  assert.deepEqual(Object.keys(files),['1.txt','1.json','2.txt','2.json']);
  // JS distinguishes -0 from 0 in memory. JSON uses 0 for both.
  assert.equal(files['2.json'],JSON.stringify(scores[1],null,2)+'\n');
  assert.equal(JSON.parse(files['2.json']).fingerprint,blind.k2.fingerprint);
  let requests=0;
  const invalid=await play(spec,()=>{requests++;return 'bad json'},()=>{});
  assert.equal(requests,3);
  assert.ok(invalid.every(s=>!s.valid));
  await assert.rejects(play(spec,()=>{requests++;throw Error('quota')},()=>{}),/quota/);
  assert.equal(requests,4);
});
