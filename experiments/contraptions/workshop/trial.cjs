'use strict';
// Same data-only entry point as the assembly table. No spectator presets.
const fs=require('node:fs');
const W=require('./courses.js');

async function trial(source,site,options={}) {
  const drawing=W.parse(source);
  const sites=site==='all'?Object.keys(W.courses):[site];
  const scores=[];
  for (const course of sites) {
    const r=await W.run(drawing,course,{...options,record:false});
    scores.push({course,rate:r.rate,mass:r.mass,events:r.events,result:r.result});
  }
  return {machine:drawing.name,scores};
}
if (require.main===module) {
  const [file,site='all',mode='normal',shift='0']=process.argv.slice(2);
  (async()=>{
    if (!file||!['normal','off','locked'].includes(mode)) {
      throw Error('node trial.cjs 图纸.json [all|bell|mail|stairs|lantern] [normal|off|locked] [偏移]');
    }
    if (fs.statSync(file).size>128000) throw Error('文件过大');
    const source=fs.readFileSync(file,'utf8');
    const options={powered:mode!=='off',unbreakable:mode==='locked',shift:Number(shift)};
    console.log(JSON.stringify(await trial(source,site,options),null,2));
  })().catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={trial};
