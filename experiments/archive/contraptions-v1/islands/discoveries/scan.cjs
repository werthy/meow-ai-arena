'use strict';
// Usage: node scan.cjs A [--compare]  (one JSON row per attempt, stdout)
const I=require('../lab.cjs');
const original=require('./courses.cjs');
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
  if(!['A','B','C'].includes(group)) throw Error('选择 A、B 或 C');
  const {ids,course}=group==='C'?require('./shuffle.cjs'):original;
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
// A/B inspired these filters. Apply to C before looking at any of its runs.
function flags(row,comparisons){
  if(row.step===null)return row.events.some(e=>e[2]==='星标重新落回车上')?['重新上车']:[];
  const out=[];
  if(comparisons.some(c=>c.ctl!=='off'&&c.step===null))out.push('简化后失败');
  if([row.star,row.parcel,row.van].some(o=>o?.tip>=90))out.push('翻过直角');
  if(row.star.back>=1)out.push('退回至少一格');
  return out;
}
async function shortlist(group){
  const chosen=[];
  let first,other=[],attempts=0,passed=0,compared=0;
  function finish(){
    if(!first)return;
    const reasons=flags(first,other);
    if(reasons.length)chosen.push({task:first.task,id:first.id,reasons});
  }
  await scan(group,row=>{
    if(row.ctl){other.push(row);compared++;return}
    finish();first=row;other=[];attempts++;if(row.step!==null)passed++;
  },{compare:true});
  finish();
  // Cap the first viewing at 12. Round-robin by course in drawing order.
  const queues=new Map();
  for(const film of chosen){
    if(!queues.has(film.task))queues.set(film.task,[]);
    queues.get(film.task).push(film);
  }
  const watch=[];
  for(let i=0;watch.length<Math.min(12,chosen.length);i++){
    for(const queue of queues.values())if(queue[i]&&watch.length<12)watch.push(queue[i]);
  }
  return {attempts,passed,compared,flagged:chosen.length,watch};
}
module.exports={scan,summary,flags,shortlist};
if(require.main===module){
  const group=process.argv[2];
  const work=process.argv.includes('--shortlist')?shortlist(group).then(x=>console.log(JSON.stringify(x))):
    scan(group,row=>console.log(JSON.stringify(row)),{compare:process.argv.includes('--compare')});
  work.catch(e=>{console.error(e);process.exitCode=1});
}
