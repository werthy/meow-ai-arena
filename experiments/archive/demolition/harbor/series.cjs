'use strict';
// How often does the sequence in "加盖一层" actually change winners?
// Reuse the paired outcomes, without counting the unchanged arm twice as new data.
const assert=require('node:assert/strict');
const {samples}=require('./validation.cjs');
const measurements=require('./height.json'),raised=require('./lift.json');
function rounds(id){
  const find=(floors,team)=>measurements.find(q=>q.key[0]===id&&q.key[1]===floors&&q.key[2]===team);
  const five=find(5,'G');
  const series=[[find(4,'B+'),find(4,'G')],[find(5,'B+'),five],[raised.find(q=>q.key[0]===id),five]];
  for(const [a,b] of series){
    assert(a&&b&&a.key[1]===b.key[1]);
    assert.notEqual(a.score,b.score,'tied scores need a separate outcome');
  }
  return series;
}
function report(){
  const maps=samples(),sets=maps.map(s=>rounds(s.id));
  const stages=['four','five','higher'].map((stage,i)=>{
    const count=f=>sets.filter(series=>f(...series[i])).length;
    return {stage,armWins:count((a,b)=>a.score<b.score),
      loadOrderChanged:count((a,b)=>(a.before-b.before)*(a.after-b.after)<0),
      lighterWon:count((a,b)=>(a.before-b.before)*(a.score-b.score)<0),
      bothDelivered:count((a,b)=>a.pass&&b.pass),neitherDelivered:count((a,b)=>!a.pass&&!b.pass),
      failedBeatDelivered:count((a,b)=>a.pass!==b.pass&&(a.pass?b.score>a.score:a.score>b.score))};
  });
  const changes=[0,0,0],delivered=[0,0,0],quays=new Set();
  for(const [k,series] of sets.entries()){
    const winners=series.map(([a,b])=>a.score>b.score?0:1);
    const flips=winners.slice(1).filter((t,i)=>winners[i]!==t).length;
    changes[flips]++;
    if(winners.every((team,i)=>series[i][team].pass))delivered[flips]++;
    if(flips===2)quays.add(Math.floor(k/2));
  }
  return {stages,changes,delivered,quays:quays.size};
}
if(require.main===module){
  const {stages,changes,delivered,quays}=report();
  console.table(stages);
  console.log('0/1/2 changes of winner, all and with each winner delivering',changes,delivered);
  console.log('distinct quays with two changes',quays);
}
module.exports={rounds,report};
