'use strict';
const B=require('./entry.js');
const {survey,strategies,entry}=require('./scout.js');
async function main([cmd,from,type]){
  const field=survey(B.map);
  if(cmd==='example'){
    if(from&&!B.places.includes(from)||type&&!Object.hasOwn(strategies,type))throw Error('出发地或偏好无效');
    console.log(JSON.stringify(entry(field,from,type),null,2));return;
  }
  if(cmd!=='compare'&&cmd!=='east')throw Error('node scout.cjs compare | east | example [pasture|quay|village|wood] [short|open|gentle]');
  const rows=[];
  for(const origin of cmd==='east'?['pasture']:B.places)for(const strategy of Object.keys(strategies)){
    const plan=entry(field,origin,strategy,cmd!=='east');
    const r=await B.attempt(plan);
    const {step,entered,nearest,longest}=r.result;
    const middle=plan.route[Math.floor(plan.route.length/2)];
    const m=r.meters.at(-1);
    rows.push({origin,strategy,n:plan.route.length,mid:middle?.join('/'),
      reached:m.point,entered:entered?+(entered/180).toFixed(2):null,
      won:step?+(step/180).toFixed(2):null,nearest,
      airborne:longest?+(longest.steps/180).toFixed(3):0,span:longest?.span});
  }
  console.table(rows);
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1});
