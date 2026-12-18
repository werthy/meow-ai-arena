'use strict';
const { isMainThread }=require('node:worker_threads');
const { createHash }=require('node:crypto');
const { work,report }=require('./survey.cjs');
const { screen,measure }=require('./hybrid.cjs');

function samples() {
  const out=[];
  let seed=214;
  const pick=values=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return values[Math.floor(seed/4294967296*values.length)];
  };
  const seen=new Set();
  while (out.length<1800) {
    const p={length:pick([3.3,3.4,3.5,3.6,3.7,3.8]),rate:pick([2.65,2.75,2.85,2.95,3.05,3.15,3.25]),
      pivot:pick([0.45,0.55,0.6,0.7,0.8,0.95,1.1]),reach:pick([0.27,0.32,0.36,0.4,0.44]),
      inset:0,lip:pick([0.22,0.26,0.3,0.34,0.4]),speed:14,
      ramp:pick([1.3,1.5,1.7,2.1,2.4,2.6,2.9]),rib:pick([0.08,0.12,0.18])};
    const key=JSON.stringify(p);
    if (!seen.has(key)) out.push(p);
    seen.add(key);
  }
  return out;
}

async function main() {
  const list=samples();
  const a=await screen(list,'thin');
  const b=await screen(a.pass,'thick');
  const c=await screen(b.pass,'gate');
  const data=[a.results,b.results,c.results];
  const sha256=createHash('sha256').update(JSON.stringify(data)).digest('hex');
  const ids=[a,b,c].map(r=>r.pass.map(p=>list.indexOf(p)));
  console.table(c.pass.slice(0,10));
  report('ramp.json',{runs:data.flat().length,sha256,ids});
}
if (require.main===module) {
  if (isMainThread) main();
  else work(measure);
}
module.exports={samples};
