'use strict';
const { isMainThread } = require('node:worker_threads');
const { createHash } = require('node:crypto');
const { simulate, designs, folding } = require('./machines.js');
const { batch, report, work } = require('./survey.cjs');

async function measure(options) {
  const { result:r }=await simulate({course:'gate',record:false,...options});
  if (!Number.isFinite(r.jointError) || r.jointError>0.06) throw Error('脱轴 '+JSON.stringify(options));
  return [r.roof,r.cleared,r.top,r.hit,Math.round(r.jointError*10000)];
}

async function main() {
  const tasks=[], sets=[];
  function group(key,options,variations) {
    sets.push([key,tasks.length,variations.length]);
    for (const v of variations) tasks.push({...options,...v});
  }
  const maps=[];
  for (const shift of [-0.5,0,0.5]) for (const gateShift of [-0.3,0,0.3]) {
    for (const clearanceShift of [-0.2,0,0.2]) maps.push({shift,gateShift,clearanceShift});
  }
  const open = [-0.5,0,0.5].map(shift=>({shift,removeGate:true}));
  group('empty',{design:null},maps);
  for (const speed of [14,28]) {
    for (const id of ['low','hook']) {
      group(id+'/'+speed,{design:designs[id],speed},maps);
      group('open/'+id+'/'+speed,{design:designs[id],speed},open);
    }
    for (const l of [3.2,4.4]) for (const rate of [0,2.5,3.5]) {
      const opts={design:folding(l,rate),speed};
      const key=[l,rate,speed].join('/');
      group(key,opts,maps);
      group('open/'+key,opts,open);
      if (rate) group('steps/'+key,opts,[{hz:60},{hz:120}]);
    }
  }
  const results=await batch(tasks,__filename);
  const groups={};
  for (const [key,at,n] of sets) {
    const rows=results.slice(at,at+n);
    const [roof,cleared,top,hit]=[0,1,2,3].map(i=>rows.filter(r=>r[i]!==null).length);
    groups[key]={ n,roof,cleared,top,hit, maxError:Math.max(...rows.map(r=>r[4]))/10000,
      pattern:rows.map(([roof,cleared,top,hit])=>hit!==null?'Y':top!==null?'T':
        cleared!==null?'P':roof!==null?'G':'·').join('') };
  }
  console.table(groups);
  const sha256=createHash('sha256').update(JSON.stringify(results)).digest('hex');
  report('gate.json',{runs:tasks.length,sha256,groups});
}
if (isMainThread) main();
else work(measure);
