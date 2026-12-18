'use strict';
const { isMainThread } = require('node:worker_threads');
const { createHash } = require('node:crypto');
const { simulate, scoop } = require('./hybrid.js');
const { batch, report, work } = require('./survey.cjs');

function grid() {
  const out=[];
  for (const length of [3.6,4.2,4.8]) for (const rate of [2.5,3,3.5,4]) {
    for (const pivot of [0.5,1]) for (const reach of [0.4,0.65,0.95]) {
      for (const inset of [0,0.45,0.9]) for (const lip of [0,0.24]) {
        for (const speed of [14,28]) out.push({length,rate,pivot,reach,inset,lip,speed});
      }
    }
  }
  return out;
}

async function measure({p,course,variation}) {
  const r=(await simulate({design:scoop(p),speed:p.speed,course,record:false,...variation})).result;
  if (!(r.jointError<0.06)) throw Error('脱轴 '+JSON.stringify(p));
  return [r.held,r.longest,r.hit,r.cleared,r.top];
}

async function screen(items,course) {
  const results = await batch(items.map(p=>({p,course})),__filename);
  const pass = items.filter((p,i)=>course==='thin' ? results[i][0]>=90 : results[i][2]!==null);
  console.log(course,items.length,pass.length,'high contact',results.filter(r=>r[1]>=90).length);
  return {results,pass};
}

async function main() {
  const items=grid();
  const a=await screen(items,'thin');
  const b=await screen(a.pass,'thick');
  const c=await screen(b.pass,'gate');
  const all=[a.results,b.results,c.results];
  const runs=all.flat().length;
  const sha256=createHash('sha256').update(JSON.stringify(all)).digest('hex');
  console.table((c.pass.length?c.pass:b.pass.length?b.pass:a.pass).slice(0,20));
  report('hybrid.json',{runs,sha256,thin:a.pass.length,thick:b.pass.length,gate:c.pass.length,
    ids:[a,b,c].map(r=>r.pass.map(p=>items.indexOf(p)))});
}

if (require.main===module) {
  if (isMainThread) main();
  else work(measure);
}
module.exports={grid,measure,screen};
