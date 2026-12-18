'use strict';
// Try pricing the submitted pilot and its data. No changes to the course or score.
const B=require('./entry.js'),S=require('./scout.js'),C=require('./cloth.js');
const seconds=n=>n==null?null:+(n/180).toFixed(2);
const open=()=>S.entry(S.survey(B.map),'pasture','open',false);
const retained=[3,8,11,13];
function examples(){
  const car=open(),simple={...car,script:B.script};
  return {open:car,simple,four:{...simple,route:retained.map(i=>car.route[i])},
    clothA:C.entry('clothA'),clothB:C.entry('clothB'),stop:C.entry('clothA','side'),
    north:B.north(),stuck:B.north(false)};
}
async function cut(){
  let {simple:e}=examples(),tries=0;
  const size=()=>e.route.length;
  for(;;){
    const before=size();
    for(let i=0;i<size();i++){
      const trial={...e,route:e.route.filter((_,j)=>i!==j)};
      tries++;
      if(!(await B.attempt(trial,{record:false})).result.ok)continue;
      e=trial;i--;
    }
    if(size()===before)break;
  }
  return {tries,route:e.route};
}
// Two small sweeps with no changes to the machines, heading or route.
function ground(entry,gain,brake,gas){
  const script=`let err = wrap(atan2(dz, dx) - heading)
let turn = clamp(err * ${gain} - turnRate * ${brake}, -1, 1)
let gas = ${gas} * max(0, 1 - abs(err) * 0.8)
left = gas + turn
right = gas - turn
if (dist < 6 && point < last) { point = point + 1 }`;
  return {...entry,script};
}
function air(entry,steer,trim,base){
  const script=`let err = wrap(atan2(dz, dx) - heading)
let turn = clamp(err * ${steer} - turnRate * 0.08, -1, 1)
let gas = min(1, (speed + 11) / 23.04)
if (!onGround) {
  gas = ${base} + 4 * (${trim} - pitch) - 0.65 * pitchRate
  turn = 0
}
left = gas + turn
right = gas - turn`;
  return {...entry,script};
}
function sweep(){
  const {four,clothA}=examples(),entries={};
  for(const gain of [1,1.45,1.9,2.35])for(const brake of [0.15,0.26])for(const gas of [0.7,0.85,1]){
    entries[['ground',gain,brake,gas].join('-')]=ground(four,gain,brake,gas);
  }
  for(const steer of [0.25,0.3,0.4])for(const trim of [0,0.04,0.064,0.08])for(const base of [0.88,0.98]){
    entries[['air',steer,trim,base].join('-')]=air(clothA,steer,trim,base);
  }
  return entries;
}
async function compare(entries){
  const rows=[];
  for(const [name,e] of Object.entries(entries)){
    const {result:r}=await B.attempt(e,{record:false});
    const {lines,logic,code,points,total}=B.estimate(e);
    rows.push({name,lines,logic,code,points,total,entered:seconds(r.entered),touch:seconds(r.touch),win:seconds(r.step)});
  }
  return rows;
}
const angles=[-1,-0.5,0,0.5,1];
async function headings(){
  const {open,clothA,clothB,simple,four}=examples(),grid=sweep();
  const pilots={open,simple,four,road:grid['ground-1.45-0.26-0.85'],clothA,clothB,sail:grid['air-0.4-0-0.98']};
  const rows=[];
  for(const [name,e] of Object.entries(pilots)){
    const row={name,total:B.estimate(e).total};
    for(const heading of angles){
      const {result}=await B.attempt({...e,heading},{record:false});
      row[heading+'°']=seconds(result.step);
    }
    rows.push(row);
  }
  return rows;
}
// Drive the same machines with the exact command sequence from the 0° run.
// Keep all waypoints and the public judge. Only the feedback is disconnected.
async function feedback(){
  const {open,simple,clothA}=examples(),rows=[];
  for(const [name,e] of Object.entries({open,simple,clothA})){
    const save=[],r=await B.attempt(e,{save});
    for(const heading of angles){
      const test={...e,heading};
      const replay=await B.attempt(test,{playback:save,record:heading===0});
      const live=heading===0?r:await B.attempt(test,{record:false});
      if(heading===0&&!Buffer.from(r.frames.buffer).equals(Buffer.from(replay.frames.buffer)))
        throw Error(name+' 原点指令重放不一致');
      rows.push({name,heading,commands:save.length,liveEntry:seconds(live.result.entered),
        liveWin:seconds(live.result.step),replayEntry:seconds(replay.result.entered),
        replayWin:seconds(replay.result.step)});
    }
  }
  return rows;
}
async function swap(){
  const e=examples(),rows=[];
  for(const pilot of ['open','simple','four','clothA','clothB']){
    for(const machine of ['open','clothA']){
      const trial={...e[pilot],design:e[machine].design};
      const {result}=await B.attempt(trial,{record:false});
      rows.push({pilot,machine,airSpan:result.longest?.span,entered:seconds(result.entered),
        touch:seconds(result.touch),win:seconds(result.step)});
    }
  }
  return rows;
}
async function main([cmd='compare',name]){
  if(cmd==='cut')console.log(await cut());
  else if(cmd==='compare')console.table(await compare(examples()));
  else if(cmd==='headings')console.table(await headings());
  else if(cmd==='feedback')console.table(await feedback());
  else if(cmd==='swap')console.table(await swap());
  else if(cmd==='sweep'){
    const rows=await compare(sweep());
    for(const kind of ['ground','air']){
      const group=rows.filter(r=>r.name.startsWith(kind));
      const count=k=>group.filter(r=>r[k]!=null).length;
      console.log({kind,total:group.length,cost:[...new Set(group.map(r=>r.total))],
        entered:count('entered'),touch:count('touch'),won:count('win')});
      console.table(group.filter(r=>r.win!=null).sort((a,b)=>a.win-b.win));
    }
  }else if(cmd==='example'){
    const options={...examples(),...sweep()};
    if(!Object.hasOwn(options,name))throw Error('可用作品名见 compare 或 sweep');
    console.log(JSON.stringify(options[name],null,2));
  }else throw Error('node cost.cjs compare | cut | sweep | headings | feedback | swap | example <name>');
}
if(require.main===module)main(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1});
module.exports={examples,cut,sweep,compare};
