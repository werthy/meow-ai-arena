'use strict';
// Entry point at the root of a generated simulator kit.
const fs=require('node:fs');
const path=require('node:path');
const api=require('./contraptions/rounds/workshop/bench.cjs').lab(path.join(__dirname,'runs'));
module.exports=api;
if(require.main===module)(async()=>{
  const [task,file]=process.argv.slice(2);
  if(!file){console.log(api.status(task));return}
  const {record:r,state}=await api.trial(task,fs.readFileSync(file,'utf8'));
  console.log(JSON.stringify({id:r.id,state,error:r.error,score:r.score,...r.data}));
})().catch(e=>{console.error(e.message);process.exitCode=1});
