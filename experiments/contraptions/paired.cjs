'use strict';
const { isMainThread }=require('node:worker_threads');
const { createHash }=require('node:crypto');
const { batch,work,report }=require('./survey.cjs');
const { simulate,designs }=require('./hybrid.js');

async function measure({design,course,variation}) {
  const r=(await simulate({design,speed:14,course,record:false,...variation})).result;
  return [r.held,r.hit,r.cleared,r.top,r.jointError<0.06];
}
function panels() {
  const positions=Array.from({length:24},(_,i)=>({shift:(i*2-23)*0.011}));
  return {
    offset:positions,
    changed:positions.map((p,i)=>({...p,gateShift:(i*7%24*2-23)*0.011,
                                      clearanceShift:(i*13%24*2-23)*0.008})),
    resolution:[{hz:60},{hz:120}]
  };
}
async function main() {
  const tasks=[],groups={};
  for (const [id,design] of [['bare',designs.hybrid],['ramp',designs.ramp]]) {
    for (const [test,panel] of Object.entries(panels())) {
      const records=[];
      for (const v of panel) {
        const indices=[];
        for (const course of ['thin','thick','gate']) {
          const variation=course==='gate'?v:v.hz?{hz:v.hz}:{shift:v.shift};
          const key=JSON.stringify({design,course,variation});
          if (!tasks.includes(key)) tasks.push(key);
          indices.push(tasks.indexOf(key));
        }
        records.push({indices,hz:v.hz||90});
      }
      groups[id+'/'+test]=records;
    }
  }
  const results=await batch(tasks.map(s=>JSON.parse(s)),__filename);
  if (!results.every(r=>r[4])) throw Error('铰链误差超界');
  for (const [key,records] of Object.entries(groups)) {
    const rows=records.map(({indices,hz})=>{
      const [a,b,c]=indices.map(i=>results[i]);
      return [a[0]>=hz,b[1]!==null,c[1]!==null,c[2]!==null,c[3]!==null];
    });
    const n=i=>rows.filter(r=>r[i]).length;
    const wins=rows.map(r=>r[0]&&r[1]&&r[2]);
    groups[key]={total:rows.length,catch:n(0),thick:n(1),gate:n(2),through:n(3),top:n(4),
      sweep:wins.filter(Boolean).length,pattern:wins.map(w=>w?'Y':'·').join('')};
  }
  console.table(groups);
  const sha256=createHash('sha256').update(JSON.stringify(results)).digest('hex');
  report('paired.json',{runs:tasks.length,sha256,groups});
}
if (isMainThread) main();
else work(measure);
