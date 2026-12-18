'use strict';
// Reproduce the time-only comparisons. --all includes a small deterministic sweep.
const assert=require('node:assert/strict');
const Y=require('./node.cjs');
require('./plans.js');
const full=process.argv.includes('--all');
async function main(){
  let valid=0,invalid=0,flips=0;
  for(const [level,seq] of Y.examples.entries())for(const [index,[name,plan]] of seq.entries()){
    const {result:base}=await Y.simulate(level,plan);
    const changes=full?[.5,.6,.7,.8,.9].map(scale=>({scale})):[Y.timings[level][index]];
    if(full&&plan.pulse)for(const at of [1,1.6,2,2.4,3,4,5,6,7])changes.push({at});
    const label=r=>[r.pass?'通过':'未交付',r.percent+'%',r.damage.length+'件移位',
      level===1?'离地'+r.gap:level===2?'峰值'+r.maxTilt+'°':''].join(' ').trim();
    console.log(name,base.cost+'币',label(base));
    for(const change of changes){
      const {plan:q,note}=Y.retime(level,index,change);
      try{Y.validate(q)}catch(e){
        if(!full||!e.message.includes('限速'))throw e;
        console.log(' ',note,e.message);invalid++;continue;
      }
      const {result:r}=await Y.simulate(level,q);
      assert.equal(r.cost,base.cost);
      if(r.pass!==base.pass)flips++;
      valid++;
      console.log(' ',note,label(r));
    }
  }
  console.log({valid,invalid,flips});
}
main().catch(e=>{console.error(e);process.exitCode=1});
