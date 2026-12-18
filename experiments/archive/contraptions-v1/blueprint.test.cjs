'use strict';
const assert=require('node:assert/strict');
const test=require('node:test');
const { parseEntry }=require('./blueprint.js');
const { designs, scoop, validate, simulate }=require('./hybrid.js');
const { trial }=require('./trial.cjs');
const { narrow }=require('./narrow.cjs');
const { samples }=require('./ramp.cjs');
require('./catchers.js');
const entry=design=>({ version:1, speed:14, design });

test('exported designs round trip as data, reject invalid assemblies',()=>{
  for (const d of Object.values(designs)) {
    assert.deepEqual(parseEntry(JSON.stringify(entry(d))),entry(d));
  }
  const ok=entry(scoop(narrow()[10]));
  const bad=structuredClone(ok);
  bad.design.arm.parts[0].at[0]=0.45;
  for (const e of [bad,{...ok,speed:99},{...ok,script:'unsupported'},entry({name:'bad',parts:[{}]}),
      entry({name:'bad',parts:[],arm:{}}),entry({...ok.design,name:''}),entry({...designs.plain,parts:[{at:[1,0,0],size:[1,1,1]}]})]) {
    assert.throws(()=>parseEntry(JSON.stringify(e)));
  }
  assert.throws(()=>parseEntry(' '.repeat(16001)));
});

test('folded tray is a real collider, not a scripted trigger',async()=>{
  const d=scoop(narrow()[10]);
  assert.ok(validate(d)>validate({...d,arm:{...d.arm,parts:[]}}));
  const t=await trial(parseEntry(JSON.stringify(entry(d))));
  assert.equal(t.results.thin.caught,true);
  assert.equal(t.results.thick.ballGround,900);
  assert.equal(t.results.gate.ballGround,null);
  const noPower=await simulate({design:d,powered:false,course:'thin'});
  assert.equal(noPower.result.first,null);
  assert.equal(noPower.result.longest,0);
});

test('only the selected ramp clears all three centre maps, not a shifted gate',async()=>{
  const ids=require('./ramp.json').ids[2];
  assert.deepEqual(ids,[1389]);
  const p=samples()[ids[0]];
  assert.deepEqual(designs.ramp.arm,scoop(p).arm);
  assert.deepEqual(designs.hybrid.arm,scoop({...p,ramp:0}).arm);
  const r=(await trial(entry(designs.ramp))).results;
  assert.equal(r.thin.holdEnd,559);
  assert.equal(r.thick.ballGround,803);
  assert.equal(r.gate.ballGround,780);
  const moved=await simulate({design:designs.ramp,course:'gate',gateShift:0.1});
  assert.equal(moved.result.hit,null);
  assert.ok(moved.result.cleared!==null && moved.result.top===null);
});
