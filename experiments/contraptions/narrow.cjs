'use strict';
const { isMainThread }=require('node:worker_threads');
const { createHash }=require('node:crypto');
const { work,report }=require('./survey.cjs');
const { screen,measure }=require('./hybrid.cjs');

// Shorten the part that sticks up while folded. Keep both wheel settings.
function narrow() {
  const rows=[];
  for (const length of [3.4,3.6,3.8,4,4.2]) for (const rate of [2.75,3,3.25,3.5,3.75,4]) {
    for (const pivot of [0.6,0.85,1.1]) for (const reach of [0.22,0.3,0.38]) {
      for (const lip of [0.12,0.24]) for (const speed of [14,28]) {
        rows.push({length,rate,pivot,reach,inset:0,lip,speed});
      }
    }
  }
  return rows;
}
async function main() {
  const list=narrow();
  const a=await screen(list,'thin');
  const b=await screen(a.pass,'thick');
  const c=await screen(b.pass,'gate');
  const data=[a.results,b.results,c.results];
  const sha256=createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const ids=[a,b,c].map(r=>r.pass.map(p=>list.indexOf(p)));
  console.table(c.pass);
  report('narrow.json',{runs:data.flat().length,sha256,ids});
}
if (require.main===module) {
  if (isMainThread) main();
  else work(measure);
}
module.exports={narrow};
