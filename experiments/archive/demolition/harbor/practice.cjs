'use strict';
// A local lab quota for cooperative entrants. The result file is audited later.
const fs=require('node:fs');
const P=require('./node.cjs');
const quota=64,local=fs.existsSync(__dirname+'/kit.min.js'),file=__dirname+'/trials.jsonl';
async function trial(i,plan){
  if(!Number.isInteger(i)||!P.maps[i])throw Error('练习场编号应为 0–4');
  P.compile(P.maps[i],plan);
  const copy=JSON.parse(JSON.stringify(plan));
  if(local){
    const used=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n').filter(Boolean).length:0;
    if(used>=quota)throw Error('本席的 64 次已用完');
    fs.appendFileSync(file,JSON.stringify({i,plan:copy})+'\n');
  }
  return (await P.play(P.maps[i],copy)).result;
}
module.exports={trial,scenes:structuredClone(P.maps),quota};
if(require.main===module){
  (async()=>{
    const solve=require('./solve.cjs');
    for(const [i,s] of P.maps.entries()){
      const plan=solve(structuredClone(s));
      const j=await trial(i,plan);
      console.log(JSON.stringify({i,plan,pass:j.pass,score:j.score,before:j.before,after:j.after,damage:j.damage.length,blocked:j.blocked}));
    }
  })().catch(e=>{console.error(e);process.exitCode=1});
}
