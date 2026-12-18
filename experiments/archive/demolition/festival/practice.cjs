'use strict';
const fs=require('node:fs');
const root=fs.existsSync(__dirname+'/kit.min.js')?'./':'../street3d/';
for(const name of ['kit.min','world','contract'])require(root+name+'.js');
require(root==='./'?'./engine.js':'../tour/engine.js');
require('./scenes.js');require('./referee.js');require('./simulate.js');
const scenes=require('./practice.json');
async function trial(i,plan){
  if(!Number.isInteger(i)||!scenes[i])throw Error('practice index 0..3');
  Festival.validate(plan);
  if(root==='./'){
    const file=__dirname+'/trials.jsonl';
    const used=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split('\n').length:0;
    if(used>=48)throw Error('48 trials used');
    fs.appendFileSync(file,JSON.stringify({i,plan})+'\n');
  }
  return (await Festival.play(scenes[i],plan)).result;
}
module.exports={trial,scenes};
if(require.main===module){
  (async()=>{
    const solve=require('./solve.cjs');
    for(const [i,s] of scenes.entries()){
      const plan=solve(structuredClone(s));
      console.log(JSON.stringify({i,plan,result:await trial(i,plan)}));
    }
  })();
}
