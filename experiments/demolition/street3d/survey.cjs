'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./kit.min');require('./world');require('./contract');
const output=path.resolve(__dirname,'../.local/survey.jsonl');
function casesForSurvey(){
  const plans=[[],['clawL'],['clawR']];
  for(const kind of ['pulse','press','glide']){
    for(let i=kind==='pulse'?15:-20;i<=(kind==='pulse'?70:20);i++){
      const token=kind+':'+i;
      plans.push([token]);
      if(kind==='pulse')plans.push(['clawL',token],['clawR',token]);
      if(i%5===0)plans.push([token,'front'],[token,'back'],[token,'front','back'],[token,'back','front']);
    }
  }
  // Complete both sweep orders and single sweeps for every main action.
  for(const [token] of plans.filter(p=>p.length===1&&p[0].includes(':'))){
    if(Number(token.split(':')[1])%5!==0)
      plans.push([token,'front'],[token,'back'],[token,'front','back'],[token,'back','front']);
  }
  // Complete the Cartesian product, retaining the original 805 case IDs.
  const known=new Set(plans.map(p=>p.join(' ')));
  for(const p of plans.filter(p=>p[0]?.includes(':'))){
    for(const c of ['clawL','clawR']){
      const next=[c,...p];
      if(!known.has(next.join(' ')))plans.push(next);
    }
  }
  return plans;
}
async function run(){
  const plans=casesForSurvey();
  const [worker,workers,offset=0]=process.argv.slice(2).map(Number);
  if(!Number.isInteger(workers)||!Number.isInteger(worker)||worker<0||worker>=workers)throw Error('worker number and count required');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  const file=output+'.'+offset+'.'+worker;
  const existing=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n').map(JSON.parse):[];
  const fd=fs.openSync(file,'a');
  try{
    for(let i=offset+worker;i<plans.length;i+=workers){
      if(i-offset<existing.length*workers){
        const row=existing[Math.floor((i-offset)/workers)];
        if(row.i!==i||JSON.stringify(row.plan)!==JSON.stringify(plans[i]))throw Error('survey cache mismatch');
        continue;
      }
      const plan=plans[i];
      const result=Contract.judge(await Town.simulate('contract',plan,false));
      fs.writeSync(fd,JSON.stringify({i,plan,result})+'\n');
    }
  }finally{fs.closeSync(fd)}
}
if(require.main===module)run();
module.exports={casesForSurvey,output};
