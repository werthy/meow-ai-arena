'use strict';
const { isMainThread } = require('node:worker_threads');
const { createHash } = require('node:crypto');
const { simulate, designs, lowerTip, tray, validate } = require('./catchers.js');
const { batch, report, work } = require('./survey.cjs');
const assert = require('node:assert/strict');

const train = [-0.16,0,0.16];
const test = Array.from({length:24},(_,i)=>(i*2-23)/100);

async function measure({ design, shift, speed }) {
  const { result:r } = await simulate({ course:'thin', design, shift, speed, record:false });
  return [r.held,r.longest,r.hit];
}

async function evaluate(items, offsets, speeds) {
  const tasks = [];
  for (const design of items) {
    assert.ok(Math.abs(validate(design)-1.104)<1e-7);
    for (const speed of speeds) for (const shift of offsets) tasks.push({design,shift,speed});
  }
  const size = speeds.length*offsets.length;
  const results = await batch(tasks,__filename);
  return items.map((_,i)=>results.slice(i*size,(i+1)*size));
}

function summarize(rows) {
  return {
    finish:rows.filter(([held])=>held>=90).length,
    ever:rows.filter(([,longest])=>longest>=90).length,
    dropped:rows.filter(([,,hit])=>hit!==null).length
  };
}

async function main() {
  const grid = [];
  for (const rim of [0,0.26]) for (const length of [0.65,0.8,1,1.2]) {
    for (const drop of [0.1,0.2,0.35,0.5,0.65,0.8,1,1.2]) grid.push([length,drop,rim]);
  }
  const practice = await evaluate(grid.map(p=>tray(...p)),train,[14]);
  const ranked = grid.map((p,i)=>({
    id:i, parameters:p, finish:summarize(practice[i]).finish,
    total:practice[i].reduce((s,r)=>s+r[0],0)
  })).sort((a,b)=>b.finish-a.finish || b.total-a.total || a.id-b.id);
  const winners = [0,0.26].map(h=>ranked.find(r=>r.parameters[2]===h));
  console.table(winners);
  // Freeze both blueprints before crossing held-out starting distances and drive settings.
  const [flat, cup] = winners.map(w=>w.parameters);
  const finalists = {
    original:designs.hook, down:lowerTip(0.2), flat:tray(...flat), cup:tray(...cup),
    noRim:tray(cup[0],cup[1],0)
  };
  const validation = await evaluate(Object.values(finalists),test,[14,28]);
  const groups = {};
  Object.keys(finalists).forEach((key,i)=>{
    for (let j=0;j<2;j++) {
      const values = validation[i].slice(j*test.length,(j+1)*test.length);
      groups[key+'/'+(j?28:14)] = {...summarize(values), pattern:values.map(
        ([end,peak,ground])=>end>=90?'Y':ground!==null?'x':peak>=90?'o':'.').join('')};
    }
  });
  console.table(groups);
  const runs = grid.length*train.length + validation.flat().length;
  const sha256=createHash('sha256').update(JSON.stringify({practice,validation})).digest('hex');
  report('catchers.json',{runs,sha256,winners,train,test,groups});
}
if (isMainThread) main();
else work(measure);
