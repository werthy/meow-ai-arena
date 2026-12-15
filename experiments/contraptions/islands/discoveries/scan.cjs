'use strict';
// Usage: node scan.cjs A [--compare]  (one JSON row per attempt, stdout)
const I=require('../lab.cjs');
const {ids,course}=require('./courses.cjs');
const fleet=require('./fleet.cjs');
const {controls}=require('./observe.cjs');
const round=x=>Math.round(x*100)/100;
function summary(r){
  const {result,shapes,frames,stride,fps}=r;
  const cargo=shapes.find(o=>!o.own&&o.kind==='package'&&o.style!=='stack');
  const van=shapes.find(o=>o.kind==='courier');
  const last=result.ok?Math.ceil(result.step*fps/r.rate):r.ticks;
  // Look at the star, parcel, and cart separately. Only use samples up to
  // delivery. Initial contact and the verdict itself still use physics ticks.
  function read(o){
    if(!o) return;
    let high=-Infinity,xmax=-Infinity,tip=0,back=0,pit=Infinity;
    const samples=[];
    for (let t=0;t<=last;t++) {
      const h=t*stride+o.id*7,x=frames[h],y=frames[h+1];
      const angle=Math.acos(Math.max(-1,Math.min(1,1-2*(frames[h+3]**2+frames[h+5]**2))));
      high=Math.max(high,y);pit=Math.min(pit,y);tip=Math.max(tip,angle);
      xmax=Math.max(xmax,x);back=Math.max(back,xmax-x);
      if(t===last||t%(fps/2)===0) samples.push([round(x),round(y)]);
    }
    return {x:round(xmax),y:round(high),low:round(pit),tip:Math.round(tip*180/Math.PI),back:round(back),samples};
  }
  return {step:result.step,star:read(shapes[0]),parcel:read(cargo),van:read(van),
    events:r.events.filter(e=>e.tick<=last).map(e=>[e.step,e.type,e.title])};
}
async function scan(group,write,{compare=false}={}){
  if(!['A','B'].includes(group)) throw Error('选择 A 或 B');
  for(const task of ids.filter(k=>k.startsWith(group))){
    const track=course(task);
    for(const {id,d} of fleet.values()){
      const r=await I.run(structuredClone(d),'studio',{track});
      write({task,id,...summary(r)});
      if(!compare||!r.result.ok)continue;
      for(const c of controls(d,track)){
        const other=await I.run(structuredClone(c.d),'studio',{track:c.track,...c.options});
        write({task,id,ctl:c.id,win:r.result.step,...summary(other)});
      }
    }
  }
}
module.exports={scan,summary};
if(require.main===module){
  scan(process.argv[2],row=>console.log(JSON.stringify(row)),{compare:process.argv.includes('--compare')})
    .catch(e=>{console.error(e);process.exitCode=1});
}
