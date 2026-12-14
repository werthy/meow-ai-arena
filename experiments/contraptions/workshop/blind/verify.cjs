'use strict';
const {deepEqual,ok}=require('node:assert/strict');
const {createHash}=require('node:crypto');
const W=require('../courses.js');
const {rules,identity,judge,problem,prompt}=require('./judge.cjs');
const lock=require('./B01.lock.json');
const entries=require('./entries.js');

const seats={a:['a1'],b:['b1'],c:['c1'],k:['k1','k2']};
const shifts=[-0.4,-0.25,-0.1,-0.05,0,0.05,0.1,0.25,0.4];

function checkVersion(strict=true) {
  const {runtime,...recipe}=identity();
  deepEqual(recipe,{rules:lock.rules,files:lock.files});
  if (strict) deepEqual(runtime,lock.runtime);
}

async function audit() {
  const out={};
  for (const attempts of Object.values(seats)) {
    const previous=[];
    ok(attempts.length<=3);
    for (const key of attempts) {
      const raw=JSON.stringify(entries[key]);
      const request=previous.length?await prompt(previous):problem;
      const r=await judge(raw);
      ok(r.valid);
      out[key]={
        request:createHash('sha256').update(request).digest('hex'),
        reply:createHash('sha256').update(raw).digest('hex'),
        fingerprint:r.fingerprint,ok:r.ok,events:r.events.map(e=>[e.step,e.type,e.title]),
        x:r.result.maxX
      };
      previous.push(key==='k1'?'• '+raw:raw);
    }
  }
  deepEqual(Object.keys(out),Object.keys(entries));
  return out;
}

async function aftershow() {
  const out={shifts};
  for (const [key,{machine}] of Object.entries(entries)) {
    const cells=[];
    for (const shift of shifts) {
      const pair=[];
      for (const unbreakable of [false,true]) {
        const r=await W.run(machine,rules.course,{...rules,unbreakable,shift,record:false});
        const step=type=>r.events.find(e=>e.type===type)?.step??null;
        pair.push([step('ring'),step('gate'),step('break'),step('win')]);
      }
      cells.push(pair);
    }
    out[key]=cells;
  }
  return out;
}

if (require.main===module) (async()=>{
  const practice=process.argv.includes('--practice');
  checkVersion(!practice);
  const record=require('./record.json');
  deepEqual(await audit(),record.blind);
  console.log(practice?'Practice':'B01','· 5/5 drawings, prompts, events and replay hashes match.');
  deepEqual(await aftershow(),record.aftershow);
  console.log('B01 · 90/90 post-match checks match.');
})().catch(e=>{console.error(e);process.exitCode=1});

module.exports={audit,aftershow,checkVersion,seats};
