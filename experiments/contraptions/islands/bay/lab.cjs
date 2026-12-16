'use strict';
const fs=require('node:fs');
const B=require('./entry.js');
const asTime=n=>n===null?'—':(n/180).toFixed(2);
function line(label,run){
  const {entered,touch,step,nearest}=run.result;
  return {试车:label,进城:asTime(entered),碰到风车:asTime(touch),推倒:asTime(step),最近距离:nearest};
}
async function comparison(){
  const table=[],tape=[],baseline=B.entry();
  const drive=await B.attempt(baseline,{save:tape,record:false});
  for(const r of [0.70,0.71,0.74,0.66,0.78]){
    const e={...baseline,design:B.rover(r)};
    const open=await B.attempt(e,{playback:tape,record:false});
    const feedback=r===0.70?drive:await B.attempt(e,{record:false});
    table.push(line(r.toFixed(2)+'  原指令',open),line(r.toFixed(2)+'  看状态',feedback));
  }
  for(const id of ['quay','village','wood']){
    const e=B.entry(id);
    table.push(line(B.map.places[id].name,await B.attempt(e,{record:false})));
  }
  console.table(table);
}
async function main(command,arg){
  if(command==='compare')return comparison();
  if(command==='example'){
    if(arg&&!B.places.includes(arg))throw Error('出发地可选 '+B.places.join(' / '));
    console.log(JSON.stringify(B.entry(arg),null,2));return;
  }
  if(command==='run'&&arg){
    const e=JSON.parse(fs.readFileSync(arg,'utf8').replace(/^\uFEFF/,''));
    const r=await B.attempt(e,{record:false});
    console.log(JSON.stringify({result:r.result,events:r.events},null,2));return;
  }
  throw Error('node lab.cjs compare | example [pasture|quay|wood|village] | run <entry.json>');
}
if(require.main===module)main(...process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1});
module.exports={comparison};
