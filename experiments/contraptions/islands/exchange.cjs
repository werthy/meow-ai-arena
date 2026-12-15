'use strict';
// Local audit only. No new drawings or levels. Do not infer the number of
// possible solutions from the number of unchanged samples that travel well.
const assert=require('node:assert/strict');
const I=require('./lab.cjs');

async function tracePlate(d) {
  // Observe the same contacts as the switch, after the usual judge has run.
  const original=I.sites.plate;
  let last='';
  const changes=[];
  I.sites.tracePlate={...original,build(e){
    const judge=original.build(e),check=judge.check,plate=e.all.find(o=>o.kind==='plate');
    judge.check=()=>{
      check();
      if(e.won!==null&&e.index>e.won) return;
      const parts=e.all.filter(o=>o.own&&e.contact(plate,o));
      const ids=parts.map(o=>o.part.id).join('、');
      if(ids===last) return;
      changes.push([e.index,ids]);last=ids;
      for(const o of parts) assert.equal(e.connectedTo(o),false,o.part.id);
    };
    return judge;
  }};
  try {
    const r=await I.run(d,'tracePlate',{record:false});
    assert.deepEqual(changes,[[170,'后远横木'],[175,'后远横木、后近横木']]);
    console.log('地砖上的零件（到过线为止）',changes);
    return r;
  } finally {delete I.sites.tracePlate}
}

async function example(){
  const d=I.sample('feet'),quick={record:false};
  assert.deepEqual(d,I.walker({cross:true}),'与早期工坊的榉木十字脚逐项核对');
  for (const id of ['feet','plate']) {
    const r=await I.run(d,id,quick),locked=await I.run(d,id,{...quick,unbreakable:true});
    const outcome=x=>x.result.ok?'第 '+x.result.step+' 步达标':'未达标';
    console.log(I.sites[id].title,'常规',outcome(r),'防断',outcome(locked));
    assert.equal(r.result.ok,id==='plate');
    assert.equal(locked.result.ok,id==='feet');
    if(id==='plate'){
      assert.ok(!locked.events.some(o=>o.title==='压板点亮'));
      const traced=await tracePlate(d);
      assert.deepEqual(traced.result,r.result);
      assert.deepEqual(traced.events,r.events);
    }
  }
  for (const material of [0,1]) for (const level of [-1,0,1]) {
    const machine=I.sample('feet',0,material);
    for (const unbreakable of [false,true]) {
      const r=await I.run(machine,'plate',{level,unbreakable,record:false});
      assert.equal(r.result.ok,!unbreakable,machine.name+' '+level);
    }
  }
  console.log('两种脚材 × 三档压板宽度的对照一致');
}

async function exchange(){
  let home=0,away=0,legal=0,extra=0,passed=0;
  const from=new Set(),to=new Set();
  for (const {id} of I.levels) for (const [i,p] of I.presets[id].entries()) {
    const d=I.example(id,0,i),info=I.inspect(d);
    for (const s of I.levels) {
      const rejected=I.violations(info,s.kit).length>0;
      const r=await I.run(d,s.id,{record:false,free:rejected});
      if(s.id===id){
        assert.ok(!rejected&&r.result.ok,p.title);home++;continue;
      }
      away++;
      if(rejected){if(r.result.ok) extra++;continue}
      legal++;
      if(!r.result.ok) continue;
      passed++;from.add(id+'/'+i);to.add(s.id);
      console.log(I.sites[id].title,p.title,'→',s.title,'第',r.result.step,'步');
    }
  }
  console.log({home,away,legal,passed,sources:from.size,targets:to.size,extraWithoutLimits:extra});
}

example().then(()=>process.argv.includes('--all')&&exchange()).catch(e=>{console.error(e);process.exitCode=1});
