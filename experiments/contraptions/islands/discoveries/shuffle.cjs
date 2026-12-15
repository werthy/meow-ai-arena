'use strict';
// Generate a new route per goal without seeing the drawings, or calling physics.
const {createHash}=require('node:crypto');
const I=require('../yard.js');
const {course:source,ids:deck}=require('./courses.cjs');
const seed='90c9b6f/3967c82';
const byGoal=Object.keys(I.yard.goals);
const ids=byGoal.map((_,i)=>'C'+(i+1));
function shuffled(rows,label){
  const rank=i=>createHash('sha256').update([seed,label,i].join('/')).digest('hex');
  return rows.map((v,i)=>[rank(i),v]).sort(([a],[b])=>a<b?-1:a>b?1:0).map(r=>r[1]);
}
const water=shuffled(byGoal.filter(g=>!I.yard.postal(g)),'water').slice(0,2);
function course(id){
  const goal=byGoal[ids.indexOf(id)],surface=water.includes(goal)?'water':'road';
  const old=deck.map(source);
  const sample=(arr,label)=>shuffled(arr,id+label)[0];
  const terrain=sample(old.filter(o=>o.surface===surface),'terrain');
  const objective=sample(old.filter(o=>o.goal===goal),'goal');
  const options={seconds:objective.seconds,bell:objective.bell,cruise:objective.cruise,
    breeze:terrain.breeze,current:terrain.current};
  const pool=old.flatMap(c=>c.sections).filter(s=>['both',surface].includes(I.yard.modules[s.type].where));
  const sections=[];
  for(const s of shuffled(pool,id+'route')){
    if(!sections.some(k=>k.type===s.type))sections.push(s);
    if(sections.length===3)break;
  }
  return I.yard.normalize(I.yard.newTrack('重排 '+id,surface,goal,sections,options));
}
module.exports={course,ids};
