'use strict';
const W=require('./fixtures.js');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');

async function compare() {
  const hash=createHash('sha256'),cache=new Map();
  const screens=[-0.25,0,0.25];
  const shifts=[-0.4,-0.25,-0.1,-0.05,0,0.05,0.1,0.25,0.4];
  const rates=[120,180,240,360];
  async function tryOne(d,shift,rate=W.hz) {
    const key=JSON.stringify([d,shift,rate]);
    if (!cache.has(key)) {
      const {result,events}=await W.run(d,'mail',{shift,rate,record:false});
      hash.update(JSON.stringify([key,events,result]));
      cache.set(key,{ok:Number(result.ok),land:events.find(e=>e.type==='land')?.step??null,
        win:events.find(e=>e.type==='win')?.step??null});
    }
    return cache.get(key);
  }
  async function screen(n,r,s,drive) {
    const d=W.rail(n,r,s,drive),row=[];
    for (const x of screens) row.push((await tryOne(d,x)).ok);
    return row.join('');
  }
  const first=[],second=[],allPass=[];
  for (const n of [2,3,4]) for (const r of [0.42,0.48,0.54,0.6,0.64]) {
    for (const s of [8,10,12,14]) first.push(await screen(n,r,s,'all'));
  }
  for (const r of [0.54,0.56,0.58,0.6,0.62,0.64]) for (const s of [10,11,12,13,14,15,16]) {
    for (const drive of ['all','rear','front']) {
      const line=await screen(4,r,s,drive);
      second.push(line);
      if (line==='111') allPass.push([r,s,drive]);
    }
  }
  assert.deepEqual(allPass,[[0.58,15,'all']]);
  const comparison={};
  for (const id of ['rail','parcel']) {
    const d=W.designs[id],grid=[];
    for (const rate of rates) {
      let row='';
      for (const x of shifts) row+=(await tryOne(d,x,rate)).ok;
      grid.push(row);
    }
    comparison[id]={grid,central:await tryOne(d,0)};
  }
  return {screens,first,second,allPass,shifts,rates,comparison,
    runs:cache.size,sha256:hash.digest('hex')};
}
if (require.main===module) compare().then(data=>{
  const file=path.join(__dirname,'delivery.json');
  if (process.argv.includes('--save')) fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  else assert.deepEqual(data,JSON.parse(fs.readFileSync(file)));
  console.log(data.runs,data.sha256);
}).catch(e=>{console.error(e);process.exitCode=1});
module.exports={compare};
