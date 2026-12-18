'use strict';
// Re-score the same traces. No model sees a counterfactual during the round.
require('./bench.js');require('./players.js');
const {rows,demos}=FairBench;
const cases=[
  ...FairPlayers.map(p=>[p.id,p.rounds.slice(4).map(r=>r.result)]),
  ...demos.map(([name],k)=>[name,rows.slice(4).map(r=>r[k])])
];
function sum(results,fn){return results.reduce((n,r)=>n+fn(r),0).toFixed(2)}
console.table(cases.map(([name,results])=>({
  name,round:sum(results,r=>r.score),
  collapseOnly:sum(results,r=>r.done),
  protected:sum(results,r=>r.score*r.safe/100),
  fullRetention:sum(results,r=>r.score*r.inside/100)
})));
if(process.argv.includes('--sweep')){
  require('./practice.cjs');
  (async()=>{
    for(const p of FairPlayers)for(const [i,{plan,result}] of p.rounds.entries()){
      if(!plan.some(a=>a.type==='sweep'))continue;
      const {result:off}=await Festival.play(FairBench.all[i],plan.filter(a=>a.type!=='sweep'));
      console.log(p.id,i+1,'score',result.score,'->',off.score,'retention',result.inside,'->',off.inside,
        'protection',result.safe,'->',off.safe);
    }
  })();
}
