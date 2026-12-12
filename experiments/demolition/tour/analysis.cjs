'use strict';
require('./results.js');
require('./variants.js');
const {players,bench,controls,scenes,publicCount}=Match02;
const scores=bench.map(row=>row.map(j=>j.cost??Infinity));
const sum=values=>values.reduce((a,b)=>a+b,0);
const ok=values=>values.filter(Number.isFinite);
function describe(values){return [ok(values).length,sum(ok(values))]}
const paths=controls.map(([name],i)=>{
  const values=scores.map(row=>row[i]);
  return {name,practice:values.slice(0,publicCount),hidden:values.slice(publicCount)};
});
console.table(paths.map(({name,practice,hidden})=>({name,
  practice:describe(practice).join(' / '),hidden:describe(hidden).join(' / ')})));
for(const [i,row] of scores.entries()){
  const cost=Math.min(...row);
  console.log(i,controls[row.indexOf(cost)][0],cost);
}
for(const {id,rounds,transfer} of players){
  console.log(id,rounds.map(r=>r.result.cost??'×'),transfer.map(r=>r.cost??'×'));
}
console.table([3000,4000,5000,6000,8000,10000,12000].map(budget=>{
  const passes=row=>row.filter(n=>n<=budget).length;
  return {budget,bestFixed:Math.max(...paths.map(p=>passes(p.hidden))),
    ...Object.fromEntries(players.map(p=>[p.id,passes(p.rounds.slice(publicCount).map(r=>r.result.cost??Infinity))]))};
}));
if(process.argv.includes('--transfer')){
  require('./practice.cjs');
  (async()=>{
    for(const {id,rounds} of players){
      for(let i=0;i<publicCount;i++){
        const row=[];
        for(const s of scenes.slice(publicCount)){
          const {result}=await Tour.simulate(s,rounds[i].plan);
          row.push(result.cost??'×');
        }
        console.log(id,i+1,row);
      }
    }
  })();
}
