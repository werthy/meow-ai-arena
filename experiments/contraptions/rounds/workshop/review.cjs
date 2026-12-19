'use strict';
// Organizer-only counterfactuals using public entries. No model requests,
// added submissions, modified scores or feedback to contestants.
const assert=require('node:assert/strict');
const C=require('../songwan/contest.js');
const L=require('./ledger.cjs');
const B=require('../../challenges/mill/submission.js');
const timber=require('../../challenges/timber/cargo.js');
const json=JSON.stringify;
const valid=g=>g.attempts.filter(a=>a.entry);
const full=(g,a)=>a.score.points===(g.task==='timber'?3:1);

// Keep the judge running. Independently measure cargo in the exact footprint
// regardless of motion, and the normal one-second hold with a lower ceiling.
async function cargo(a){
  const entry=C.parse('timber',json(a.entry));
  const mission=timber.mission(entry.logs),build=mission.build;
  let spatial=0,low=0,streak=0;
  const zero={x:0,y:0,z:0};
  mission.build=(e,spawn)=>{
    const judge=build(e,spawn);
    const logs=e.all.filter(s=>s.kind==='log').map(o=>o.b);
    assert.equal(logs.length,3);
    return {...judge,check(){
      judge.check();
      let inside=0,lowStill=0;
      for(const b of logs){
        const p=b.translation(),q=b.rotation();
        if(!timber.settled(p,q,zero,zero))continue;
        inside++;
        if(p.y<=2&&timber.settled(p,q,b.linvel(),b.angvel()))lowStill++;
      }
      spatial=Math.max(spatial,inside);
      streak=lowStill===3?streak+1:0;
      low=Math.max(streak,low);
    }};
  };
  const {result,rate}=await B.attempt(entry,{record:false,mission});
  assert.deepEqual(C.score('timber',result),a.score);
  return {spatial,low:low>=rate};
}
async function rules(book){
  const report={};
  for(const g of book){
    const rows=valid(g);
    const first=fn=>rows.find(fn)?.number??null;
    const out={attempts:rows.length,full:first(a=>full(g,a)),touch:first(a=>a.touch),
      partial:first(a=>a.score.points>0),intact:rows.filter(a=>a.breaks===0).length};
    if(g.task==='timber'){
      for(const a of rows){
        const r=await cargo(a);
        if(r.spatial>0)out.anyInZone??=a.number;
        if(r.spatial===3)out.allInZone??=a.number;
        if(r.low)out.lowCeiling??=a.number;
      }
      out.approach=rows.filter(a=>a.nearest<=5).length;
      out.closest=Math.min(...rows.map(a=>a.nearest));
    }
    report[g.task+'/'+g.seat]=out;
    console.log(g.task,g.seat,json(out));
  }
  return report;
}
// A controlled 2x2x2 comparison. Both recorded attempts have the exact
// same physical design. Hold it fixed even when exchanging route or code.
async function cross(book){
  const g=book.find(g=>g.seat==='kimi'&&g.task==='mill');
  const row=n=>valid(g).find(a=>a.number===n);
  assert.deepEqual(row(12).entry.design,row(36).entry.design);
  const data=[];
  for(const route of [12,36])for(const driver of [12,36])for(const vmax of [8,13]){
    const base=row(driver).entry;
    assert.ok(base.script.startsWith('let vmax = '+(driver===12?8:13)+';'));
    const entry={...base,route:row(route).entry.route,
      script:base.script.replace(/^let vmax = \d+;/,'let vmax = '+vmax+';')};
    const r=await C.run('mill',json(entry));
    const {entered,touch,step,nearest}=r.result;
    if(route===driver&&json(entry)===json(base))assert.deepEqual(C.score('mill',r.result),row(driver).score);
    const speed=touch==null?null:r.meters[Math.floor((touch-1)*r.fps/r.rate)].speed;
    data.push({route,driver,vmax,entered,touch,step,nearest,speed});
  }
  return data;
}
// Compare actual trials, not requested variants or empty slots. A failed
// preflight takes a first-round submission slot but is not a physical run.
function totals(book,previous=require('../songwan/ledger.cjs').read()){
  const groups={},stats=L.stats(book);
  for(const key of ['timber','bell','mill','local','tool','all']){
    const sample=book.filter(g=>key==='all'||g.task===key||g.mode===key);
    const before=sample.map(g=>previous.find(o=>o.task===g.task&&o.seat===g.seat));
    const prior=n=>before.filter(g=>valid(g).slice(0,n).some(a=>full(g,a))).length;
    const wins=sample.map(L.win).filter(Boolean);
    const passed=(a,s)=>s.points===a.score.points;
    const directions=wins.map(a=>[.5,1,1.5,2].map(d=>{
      const both=d===2?Object.values(a.offsets):[a.sweep[-d],a.sweep[d]];
      return both.every(s=>passed(a,s));
    }));
    const {n,by1,by4,by12,by36}=stats[key];
    const count=i=>directions.filter(row=>row[i]).length;
    groups[key]={n,old1:prior(1),old4:prior(4),old12:prior(12),by1,by4,by12,by36,
      '±0.5':count(0),'±1':count(1),'±1.5':count(2),'±2':count(3),all9:directions.filter(row=>row.every(Boolean)).length};
  }
  const calls=book.flatMap(g=>g.calls||[]);
  return {groups,tools:{calls:calls.length,scans:calls.filter(c=>c.scan).length,probes:calls.filter(c=>c.measured).length}};
}
async function main(){
  const book=L.read();
  L.validate(book);
  if(process.argv[2]==='--rules')await rules(book);
  else if(process.argv[2]==='--cross')console.table(await cross(book));
  else if(process.argv[2]==='--totals'){
    const {groups,tools}=totals(book);
    console.table(groups);console.log(tools);
  }else throw Error('请选择 --rules / --cross / --totals');
}
module.exports={cargo,rules,cross,totals};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
