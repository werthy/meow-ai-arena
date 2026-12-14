'use strict';
// Replay every candidate in a fresh world. Do not choose a design again
// after seeing the step-size or neighbourhood tests.
const W=require('./fixtures.js');
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const check=require('node:assert/strict');
const plans={
  bell:['plain','braced','low','high','taut'],
  mail:['parcel','long','heavy'],
  stairs:['feet','tires','pine','beech'],
  lantern:['lift','haste','light','weight','tied']
};
const shifts=[-0.4,-0.25,-0.1,-0.05,0,0.05,0.1,0.25,0.4];
const rates=[120,180,240,360];

function calibrationLamp(postHeight,foot,weightHeight) {
  const d=W.scale(weightHeight);
  const dy=postHeight-2.85;
  for (const p of d.parts) {
    if (p.id.endsWith('柱')) {
      p.at[1]+=dy/2;
      p.size[1]+=dy;
      p.material=foot;
    } else p.at[1]+=dy;
  }
  for (const l of d.links) l.p[1]+=dy;
  return d;
}

async function survey() {
  let runs=0;
  const cache=new Map(),hash=createHash('sha256');
  const summary={shifts,rates,rows:{},cross:{},spokes:{}};
  async function race(id,site,rate=W.hz,shift=0,mode='normal',design=W.designs[id]) {
    const key=[id,site,rate,shift,mode].join('/');
    if (!cache.has(key)) {
      const r=await W.run(design,site,{shift,rate,record:false,
        unbreakable:mode==='locked',powered:mode!=='off'});
      runs++;
      hash.update(JSON.stringify([key,r.result,r.events]));
      cache.set(key,{ok:r.result.ok,breaks:r.result.breaks.filter(Boolean).length});
    }
    return cache.get(key);
  }
  const victories=list=>list.map(a=>a.ok?'1':'0').join('');
  for (const [site,ids] of Object.entries(plans)) {
    check.equal((await race('empty',site,W.hz,0,'off',null)).ok,false);
    summary.rows[site]={};
    for (const id of ids) {
      const near=[],resolution=[];
      for (const s of shifts) near.push(await race(id,site,W.hz,s));
      for (const hz of rates) resolution.push(await race(id,site,hz));
      const off=await race(id,site,W.hz,0,'off');
      const locked=await race(id,site,W.hz,0,'locked');
      summary.rows[site][id]={near:victories(near),rates:victories(resolution),
        broken:near.map(a=>a.breaks).join(''),off:off.ok,locked:locked.ok};
    }
  }
  const sites=Object.keys(plans);
  summary.sites=sites;
  // Keep the first 17 entries frozen even if later trials add machines.
  for (const id of Object.values(plans).flat()) {
    const results=[];
    for (const site of sites) results.push(await race(id,site));
    summary.cross[id]=victories(results);
  }
  for (const id of ['plain','braced','low','high','parcel']) {
    const tests=[];
    for (const hz of rates) for (const s of [-0.4,0,0.4]) {
      tests.push(await race(id,id==='parcel'?'mail':'bell',hz,s));
    }
    summary.rows[id==='parcel'?'mail':'bell'][id].grid=victories(tests);
  }
  const locked=[];
  for (const s of shifts) locked.push(await race('parcel','mail',W.hz,s,'locked'));
  summary.rows.mail.parcel.noBreak=victories(locked);
  const fitted=[];
  for (const h of [2.02,2.12,2.23,2.4,2.85]) for (const foot of ['beech','iron']) {
    for (const s of [0.65,0.7,0.75,0.8,0.9,1]) {
      const d=calibrationLamp(h,foot,s);
      for (const x of [-0.4,0,0.4]) fitted.push(await race([h,foot,s].join('-'),'lantern',W.hz,x,'normal',d));
    }
  }
  summary.calibration=victories(fitted).match(/.../g);
  // Freeze the original geometry and the new crossbar before these runs.
  const offsets=[-0.35,-0.22,-0.12,-0.025,0.025,0.12,0.22,0.35];
  summary.extraLamp={offsets};
  for (const id of ['light','tied']) {
    const tests=[];
    for (const hz of rates) for (const x of offsets) tests.push(await race(id,'lantern',hz,x));
    summary.extraLamp[id]=victories(tests);
  }
  // Exploratory grid, including previously inspected central settings.
  for (const material of ['pine','beech','iron']) {
    const tests=[];
    for (const r of [0.78,0.86,0.93]) for (const t of [0.24,0.38,0.5,0.65]) {
      for (const speed of [2.6,3.2,3.6,4.2]) {
        const d=W.walker({cross:true,r,t,speed,material});
        tests.push(await race([material,r,t,speed].join('-'),'stairs',W.hz,0,'normal',d));
      }
    }
    summary.spokes[material]={ok:victories(tests),broken:tests.map(a=>a.breaks).join('')};
  }
  return {...summary,runs,sha256:hash.digest('hex')};
}

if (require.main===module) survey().then(data=>{
  const file=path.join(__dirname,'survey.json');
  if (process.argv.includes('--save')) fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
  else check.deepEqual(data,JSON.parse(fs.readFileSync(file)));
  console.log(data.runs,data.sha256);
}).catch(e=>{console.error(e);process.exitCode=1});
module.exports={survey};
