'use strict';
const fs=require('node:fs'),path=require('node:path');
require('./kit.min');require('./world');require('./contract');
const dir=path.join(__dirname,'runs');
async function trial(plan) {
  Contract.schedule(plan);
  if(!fs.existsSync(path.join(__dirname,'SEAT')))throw Error('请使用独立席位');
  fs.mkdirSync(dir,{recursive:true});
  const n=fs.readdirSync(dir).filter(f=>/^\d+\.json$/.test(f)).length+1;
  if(n>40)throw Error('40 次已用尽');
  const file=path.join(dir,n+'.json');
  const copy=JSON.parse(JSON.stringify(plan));
  fs.writeFileSync(file,JSON.stringify({n,plan:copy}),{flag:'wx'});
  const run=await Town.simulate('contract',copy,false);
  const result=Contract.judge(run);
  fs.writeFileSync(file,JSON.stringify({n,plan:copy,result}));
  return result;
}
module.exports=trial;
if(require.main===module)trial(process.argv.slice(2)).then(r=>console.log(JSON.stringify(r)));
