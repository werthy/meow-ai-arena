'use strict';
const fs=require('node:fs');
const path=require('node:path');
const B=require('./bench.cjs');
const K=require('./kit.cjs');
const json=JSON.stringify;
const protocol=fs.readFileSync(path.join(__dirname,'TOOL.md'),'utf8').replace(/\r\n/g,'\n').trim();
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const turnLimit=8, corrections=2;
function remaining(turns){
  const free=Math.min(corrections,turns.filter(t=>t.valid===0).length);
  return {turns:turnLimit+free-turns.length,fixes:corrections-free};
}
function replaceValue(base,scan,v){
  const out=structuredClone(base);
  if(typeof scan.find==='string'&&scan.find&&typeof out.script==='string'&&
     (typeof v==='string'||Number.isFinite(v))){
    const parts=out.script.split(scan.find);
    if(parts.length!==2)throw Error('scan.find 须在 script 中出现一次');
    out.script=parts.join(String(v));
  }else{
    if(typeof scan.path!=='string'||!Number.isFinite(v))throw Error('scan 需要唯一 find 或数字路径 path');
    const keys=scan.path.split('.');
    let obj=out;
    for(const k of keys.slice(0,-1)){
      if(!obj||typeof obj!=='object'||!Object.hasOwn(obj,k))throw Error('scan 路径不存在');
      obj=obj[k];
    }
    const k=keys.at(-1);
    if(!obj||typeof obj!=='object'||!Object.hasOwn(obj,k)||!Number.isFinite(obj[k])||
      (Array.isArray(obj)&&k==='length'))throw Error('scan 只能改现有数字');
    obj[k]=v;
  }
  return out;
}
function unpack(raw,rows){
  if(typeof raw!=='string'||Buffer.byteLength(raw)>480000)throw Error('调用超过 480000 字节');
  let value;
  try{value=JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'))}
  catch{throw Error('回复须为单个完整 JSON 对象，核对引号、换行、括号和小数格式')}
  if(!object(value))throw Error('需要单个 JSON 对象');
  function baseOf(item,fallback){
    if(!object(item))throw Error('变体须为对象');
    const {ref,...fields}=item;
    if(ref===undefined)return {...fallback,...fields};
    const past=Number.isInteger(ref)&&rows.find(a=>a.id===ref);
    if(!object(past?.proposal))throw Error('ref 须为本题已有图纸的流水号');
    return {...past.proposal,...fields};
  }
  const {probe,scan,variants,...fields}=value;
  const base=baseOf(fields,{});
  if(scan&&variants)throw Error('scan 与 variants 二选一');
  const list=[base];
  if(scan){
    if(!Array.isArray(scan.values)||scan.values.length>35)throw Error('scan.values 应为至多 35 项的数组');
    for(const v of scan.values)list.push(replaceValue(base,scan,v));
  }
  if(variants){
    if(!Array.isArray(variants)||variants.length>35)throw Error('variants 应为至多 35 项的数组');
    for(const item of variants)list.push(baseOf(item,base));
  }
  return {list,probe,scanning:!!scan};
}
const round=n=>+n.toFixed(2);
function inspect(r,probe){
  let idx=0;
  for(let i=1;i<=r.ticks;i++)if(r.meters[i].near<r.meters[idx].near)idx=i;
  const pose=(tick,id=0)=>{
    const j=tick*r.stride+7*id;
    const [x,y,z,u,v,w,q]=r.frames.subarray(j,j+7);
    return [tick/r.fps,x,y,z,Math.atan2(2*(u*w-q*v),1-2*(v*v+w*w))*180/Math.PI,
      1-2*(u*u+w*w)].map(round);
  };
  const logs=r.shapes.filter(s=>s.kind==='log');
  const summary={nearestFrame:pose(idx),logsHere:logs.length?logs.map(l=>pose(idx,l.id).slice(1,4)):undefined};
  if(!object(probe))return summary;
  const name=probe.body||r.shapes[0].part?.id;
  const part=r.shapes.find(s=>s.part?.id===name)||
    (name==='bell'&&r.shapes.find(s=>s.kind==='bell'))||logs.find((s,i)=>'log'+i===name);
  if(!part)return {...summary,notice:'probe 找不到部件'};
  const frames=t=>Math.round(Math.max(0,Math.min(45,Number.isFinite(t)?t:0))*r.fps);
  const step=Math.max(1,frames(probe.dt??0.5));
  const samples=[];
  for(let i=frames(probe.from);i<=frames(probe.to??45)&&samples.length<35;i+=step)samples.push(pose(i,part.id));
  return {...summary,body:name,samples};
}
function prefer(a,b){
  if(!b)return true;
  if(a.score.points!==b.score.points)return a.score.points>b.score.points;
  const quality=r=>r.data.closest?Math.max(...r.data.closest):r.data.touch? -1:r.data.nearest;
  return quality(a)<quality(b);
}
async function execute(sim,task,raw,prior=[]){
  let call;
  try{call=unpack(raw,prior)}
  catch(e){return {valid:0,ids:[],error:e.message}}
  let best,probe,valid=0;
  const ids=[];
  for(const proposal of call.list){
    if(sim.status(task).closed)break;
    const {run,record}=await sim.trial(task,proposal);
    ids.push(record.id);
    if(!run)continue;
    valid++;
    if(prefer(record,best)){
      best=record;
      probe=inspect(run,call.probe);
    }
  }
  return {valid,ids,focus:best?.id,probe};
}
function prompt(task,rows,turns,lastRaw=''){
  if(!Object.hasOwn(K.tasks,task))throw Error('未知题目');
  const s=B.state(rows),left=remaining(turns);
  if(s.closed||left.turns<=0)throw Error('本题结束');
  const header=[K.brief(),K.tasks[task],protocol,
    '本次调用起还有 '+left.turns+' 次交互、'+left.fixes+' 次整条无效的额外纠错、'+(B.budget-s.valid)+' 次有效模拟。'
  ].join('\n\n');
  const tail='\n现在由你操作模拟器。为完成本题，只回工具调用 JSON。';
  let out=header;
  const put=(line,clip=false)=>{
    const room=11980-out.length-tail.length-1;
    if(line.length<=room)out+='\n'+line;
    else if(clip&&room>50)out+='\n'+line.slice(0,room-5)+'…截断';
  };
  const last=turns.at(-1);
  if(last){
    if(last.error)put('上次未执行：'+last.error+'。上次回复：'+lastRaw,true);
    const focus=rows.find(a=>a.id===last.focus)??rows.at(-1);
    if(focus){
      put('重点图纸 ref='+focus.id+'：'+json(focus.proposal),true);
      if(focus.error)put('该稿报错：'+focus.error);
      if(last.probe){
        put('主梁最近帧 nearestFrame、指定部件 samples 均为 [秒,x,y,z,朝向度,up]，logsHere 为该帧原木坐标。'+json(last.probe));
        put('该稿事件 [物理步,事件]：'+json(focus.data.events.slice(0,8)));
      }
      put('流水 [ref,得分,主梁最近水平距离,断裂数,终态x,y,z,三木各自最近距离或钟附近部件中心最高点,首次接触步] 或 [ref,报错]。上次调用从 '+(last.ids[0]??'无')+' 开始');
      const slim=rows.map(a=>a.error?[a.id,a.error]:[a.id,a.score.points,round(a.data.nearest),a.data.breaks.filter(Boolean).length,
        ...a.data.trace.at(-1).slice(1,4),a.data.closest??a.data.reach,a.data.touch]);
      for(const n of [36,18,9,4,1]){
        const line=json(slim.slice(-n));
        if(line.length+out.length+tail.length<11600){put(line);break}
      }
      if(focus.data){
        const lead='重点稿 [秒,x,y,z,水平速,up,路点,运木时三木距主梁]：';
        for(const stride of [1,2,3,5,8,15,45]){
          const line=lead+json(focus.data.trace.filter((_,i,v)=>i%stride===0||i===v.length-1));
          if(line.length+out.length+tail.length<11970){put(line);break}
        }
      }
    }
  }
  return out+tail;
}
module.exports={remaining,unpack,inspect,execute,prompt};
