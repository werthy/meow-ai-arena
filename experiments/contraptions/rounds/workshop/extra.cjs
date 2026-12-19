'use strict';
// Copy beside a generated sim.cjs. One post-round exercise only, no new
// information or sample plans. Original results are never reopened.
const fs=require('node:fs');
const path=require('node:path');
const folder=path.join(__dirname,'extra');
const clock=path.join(folder,'start.json');
function timer(){
  fs.mkdirSync(folder,{recursive:true});
  if(!fs.existsSync(clock))fs.writeFileSync(clock,JSON.stringify({start:Date.now()}),{flag:'wx'});
  const {start}=JSON.parse(fs.readFileSync(clock,'utf8'));
  return Math.max(0,600000-(Date.now()-start));
}
function log(){
  const B=require('./contraptions/rounds/workshop/bench.cjs');
  // Numbered volumes keep the official logger unchanged.
  const records=[];
  let volume,head;
  for(let i=1;;i++){
    volume=B.lab(path.join(folder,String(i)));
    const rows=volume.history('timber');
    records.push(...rows);
    head=B.state(rows);
    if(!head.closed||head.won)break;
  }
  const left=timer();
  return {volume,records,state:{valid:records.filter(a=>a.score).length,seconds:left/1000,
    won:head.won,closed:head.won||left===0}};
}
async function trial(task,value){
  if(task!=='timber')throw Error('仅用于运木加时');
  const {volume,state}=log();
  if(state.closed)throw Error('加时结束');
  const {record,run}=await volume.trial(task,value);
  return {record,run,state:log().state};
}
module.exports={trial,parse:(t,v)=>require('./sim.cjs').parse(t,v),status:()=>log().state,history:()=>log().records};
if(require.main===module)console.log(log().state);
