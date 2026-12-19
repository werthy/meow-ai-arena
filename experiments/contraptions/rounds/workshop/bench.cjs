'use strict';
// One evaluation path for both the standalone lab and the command tool.
// The organizer replays every public entry against the frozen first-round judge.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const C=require('../songwan/contest.js');
const budget=36, maxErrors=24;
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const json=JSON.stringify;
const digest=r=>sha(json(C.feedback(r)));
function taskKey(task){
  if(!Object.hasOwn(C.tasks,task))throw Error('题号须为 timber、bell、mill');
  return task;
}
function normalize(value){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('请提交单份图纸对象');
  // A long explanation is metadata. Preserve it in the private request.
  const plan=typeof value.plan==='string'&&value.plan.trim()?value.plan.trim():'未附说明';
  return {...value,plan:[...plan].slice(0,120).join('')};
}
function parse(task,value){
  return C.parse(taskKey(task),json(normalize(value)));
}
function history(folder,task){
  const dir=path.join(folder,taskKey(task));
  if(!fs.existsSync(dir))return [];
  return fs.readdirSync(dir).filter(f=>/^\d{3}\.json$/.test(f)).sort().map((f,i)=>{
    const a=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
    if(a.task!==task||a.id!==i+1||Number(f.slice(0,3))!==a.id)throw Error('流水号不连续');
    return a;
  });
}
function state(rows){
  const valid=rows.filter(r=>r.score).length,errors=rows.length-valid;
  const won=rows.some(a=>a.score?.points===(a.task==='timber'?3:1));
  return {valid,errors,won,closed:won||valid>=budget||errors>=maxErrors};
}
function telemetry(r){
  const {result:b,events,trace}=C.feedback(r);
  return {step:b.step,entered:b.entered,touch:b.touch,nearest:b.nearest,high:b.high,wet:b.wet,
    breaks:b.breaks,reach:b.reach,peakAngle:b.peakAngle,closest:b.closest,logs:b.logs,
    events:events.map(e=>[e.step,e.title]),trace};
}
function lab(folder){
  async function trial(task,value){
    const rows=history(folder,task),s=state(rows);
    if(s.closed)throw Error('本题已结算');
    const dir=path.join(folder,task);
    fs.mkdirSync(dir,{recursive:true});
    const filename=path.join(dir,String(rows.length+1).padStart(3,'0')+'.json');
    const record={task,id:rows.length+1,at:new Date().toISOString()};
    let run;
    try{
      const raw=typeof value==='string'?value:json(value);
      if(typeof raw!=='string'||Buffer.byteLength(raw)>120000)throw Error('单稿上限 120000 字节');
      const proposal=JSON.parse(raw.replace(/^\uFEFF/,''));
      record.proposal=proposal;
      const entry=normalize(proposal);
      run=await C.run(task,json(entry));
      Object.assign(record,{number:s.valid+1,entry,score:C.score(task,run.result),digest:digest(run),data:telemetry(run)});
    }catch(e){
      record.error=e instanceof SyntaxError?'JSON 无法解析':String(e.message).slice(0,180);
    }
    fs.writeFileSync(filename,json(record),{flag:'wx'});
    return {record,run,state:state([...rows,record])};
  }
  return {trial,parse,history:task=>history(folder,task),status:task=>state(history(folder,task))};
}
module.exports={lab,sha,digest,budget,maxErrors,history,state,normalize,parse,telemetry};
