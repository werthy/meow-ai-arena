'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const I=require('./islands/lab.cjs');
const {check}=require('./islands/discoveries/build.cjs');
const lineup=require('./islands/discoveries/lineup.cjs');
const {ids,course}=require('./islands/discoveries/shuffle.cjs');
const {flags}=require('./islands/discoveries/scan.cjs');
const {discoveries}=require('./pack.cjs');

test('each shuffled objective has three different legal sections',()=>{
  assert.equal(ids.length,7);
  const tracks=ids.map(course);
  assert.equal(new Set(tracks.map(t=>t.goal)).size,7);
  assert.equal(tracks.filter(t=>t.surface==='water').length,2);
  for(const spec of tracks){
    assert.equal(spec.sections.length,3);
    assert.equal(new Set(spec.sections.map(s=>s.type)).size,3);
    assert.deepEqual(I.yard.compile(spec).spec,spec);
  }
});

test('power-off failures alone are not an invitation to watch',()=>{
  const x={step:210,star:{tip:18,back:0.1},events:[]};
  assert.deepEqual(flags(x,[{ctl:'off',step:null}]),[]);
  assert.equal(flags(x,[{ctl:'clear2',step:null}]).length,1);
  assert.equal(flags({...x,parcel:{tip:110}},[]).length,1);
  assert.equal(flags({...x,step:null,events:[[7,'point','星标重新落回车上']]},[]).length,1);
});

test('one offline show contains only the chosen inputs and every cut has a matching verdict',async()=>{
  check();
  const html=discoveries();
  assert.doesNotMatch(html,/<script\s+src=|<link rel="stylesheet"/);
  assert.match(html,/id="licenses"/);
  assert.match(html,/StreetKit\.freshPhysics/);
  const Workshop={};
  for(const f of ['films.js','cuts.js']){
    vm.runInNewContext(readFileSync(join(__dirname,'islands/discoveries',f),'utf8'),{Workshop});
  }
  const {reels,cuts}=JSON.parse(JSON.stringify(Workshop));
  assert.deepEqual(Object.keys(reels),lineup.map(x=>x.key));
  assert.deepEqual(Object.keys(cuts),Object.keys(reels));
  for(const [key,clips] of Object.entries(reels)){
    assert.equal(cuts[key].versions.length,clips.length);
    for(const [i,c] of clips.entries()){
      const input={...clips[0],...c};
      const {d,track,step,options}=input;
      const expected=lineup.find(x=>x.key===key).runs[i];
      assert.deepEqual(input,JSON.parse(JSON.stringify(expected)));
      const r=await I.run(d,'studio',{track,...options});
      assert.equal(r.result.step,step,key+' '+i);
      const stop=step===null?r.ticks/r.fps:step/r.rate;
      assert.ok(cuts[key].look<stop);
    }
  }
});
