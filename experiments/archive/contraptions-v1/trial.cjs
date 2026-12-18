'use strict';
const fs=require('node:fs');
const { parseEntry,simulate,validate,courses }=require('./blueprint.js');

async function trial(entry) {
  const { design,speed }=entry;
  const results={};
  for (const course of Object.keys(courses)) {
    const run=await simulate({course,design,speed,record:false});
    const r=run.result;
    results[course]={
      firstTower:r.first, layers:r.layers, touchGate:r.roof, crossGate:r.cleared,
      topCrate:r.top, ballGround:r.hit, caught:r.held>=run.hz,
      holdEnd:r.held, holdBest:r.longest, minimumHeight:r.minY,
      maxTravel:r.carX, maxJointError:r.jointError
    };
  }
  return { name:design.name, addedVolume:validate(design), speed, hz:90, results };
}
if (require.main===module) {
  (async()=>{
    const file=process.argv[2];
    if (!file) throw Error('用法 node trial.cjs 图纸.json 或 node trial.cjs -');
    const input=fs.readFileSync(file==='-'?0:file,'utf8').replace(/^\uFEFF/,'');
    console.log(JSON.stringify(await trial(parseEntry(input)),null,2));
  })().catch(err=>{ console.error(err.message); process.exitCode=1; });
}
module.exports={trial};
