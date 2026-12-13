'use strict';
const { isMainThread } = require('node:worker_threads');
const { createHash } = require('node:crypto');
const { simulate, designs, validate } = require('./catchers.js');
const { batch, report, work } = require('./survey.cjs');

async function measure(options) {
  const { result:r } = await simulate({...options,record:false});
  return [r.held,r.longest,r.hit];
}
async function main() {
  const cup = designs.cup;
  const bare = structuredClone(cup);
  bare.parts.pop();
  const finalists = {cup,bare,down:designs.down,noRim:designs.noRim};
  // Use new paired, interleaved starting positions. No tuning on these shifts.
  const shifts = Array.from({length:24},(_,i)=>(i*2-23.5)/100);
  const tasks = [];
  for (const speed of [14,28]) for (const design of Object.values(finalists)) {
    for (const shift of shifts) tasks.push({speed,design,shift});
  }
  const values = await batch(tasks,__filename);
  const groups = {};
  let at = 0;
  for (const speed of [14,28]) for (const [id,design] of Object.entries(finalists)) {
    const rows = values.slice(at,at+shifts.length);
    at += shifts.length;
    groups[id+'/'+speed] = {
      material:Number(validate(design).toFixed(6)),
      success:rows.filter(([held])=>held>=90).length,
      ever:rows.filter(([,peak])=>peak>=90).length,
      pattern:rows.map(([held,,ground])=>held>=90?'Y':ground===null?'·':'x').join('')
    };
  }
  console.table(groups);
  const sha256=createHash('sha256').update(JSON.stringify(values)).digest('hex');
  report('rim.json',{runs:tasks.length,sha256,shifts,groups});
}

if (isMainThread) main();
else work(measure);
