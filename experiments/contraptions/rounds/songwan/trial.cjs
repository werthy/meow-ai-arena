'use strict';
// Offline steward. One envelope per batch, no tool calls or host-language programs.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const C=require('./contest.js');
const briefs=require('./tasks.json');
const common=fs.readFileSync(path.join(__dirname,'PLAYER.md'),'utf8').replace(/\r\n/g,'\n').trim();
const sha=s=>createHash('sha256').update(s).digest('hex');
const root=path.resolve(__dirname,'../../.local/songwan');
const maxBatches=3;

function checkTask(task){
  if(!Object.hasOwn(briefs,task))throw Error('题号为 timber、bell 或 mill');
}
function folder(seat){
  if(typeof seat!=='string'||!(/^[a-z][a-z0-9-]{0,29}$/).test(seat))throw Error('请指定英文小写席号');
  return path.join(root,seat);
}
function unpack(raw){
  if(typeof raw!=='string'||Buffer.byteLength(raw)>480000)throw Error('整批不能超过 480000 字节');
  const text=raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
  let d;
  try{d=JSON.parse(text)}catch{throw Error('回复不是完整合法 JSON，请检查双引号、转义、小数和括号')}
  const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
  if(!object(d))throw Error('请交一个包含完整首稿的 JSON 对象');
  const {variants=[],...first}=d;
  if(!Array.isArray(variants))throw Error('variants 应为数组');
  return [first,...variants.slice(0,3).map(v=>object(v)?{...first,...v}:null)];
}
async function judge(task,raw){
  checkTask(task);
  let entries;
  try{entries=unpack(raw)}catch(e){return [{error:e.message}]}
  const attempts=[];
  for(const entry of entries){
    try{
      if(!entry)throw Error('变体应为对象');
      const run=await C.run(task,JSON.stringify(entry));
      attempts.push({entry, ...C.feedback(run)});
    }catch(e){attempts.push({error:String(e.message).slice(0,180)})}
  }
  return attempts;
}
function best(attempts){
  let pick=null;
  for(const a of attempts){
    if(a.error)continue;
    if(!pick||C.compare(a.score,pick.score)<0||(!a.score.points&&!pick.score.points))pick=a;
  }
  return pick;
}
function done(batches){
  return batches.length>=maxBatches||batches.some(b=>b.attempts.some(a=>a.result?.ok));
}
function read(seat,task){
  checkTask(task);
  const dir=folder(seat),batches=[];
  for(let i=1;i<=maxBatches;i++){
    const file=path.join(dir,task+'-'+i+'.json');
    if(!fs.existsSync(file))break;
    const b=JSON.parse(fs.readFileSync(file,'utf8'));
    if(b.seat!==seat||b.task!==task||b.batch!==i)throw Error('席位或批次不匹配');
    batches.push(b);
  }
  return batches;
}
// Summarize all trials. Also return the latest batch's representative drawing
// and a sampled trajectory. A 0-point tie is represented by its last valid entry.
function summary(a){
  if(a.error)return {error:a.error};
  const r=a.result,last=a.trace.at(-1);
  return {score:a.score,entered:r.entered,touch:r.touch,nearest:r.nearest,peakAngle:r.peakAngle,
    reach:r.reach,closest:r.closest,broken:r.breaks.filter(Boolean).length,end:last};
}
function report(task,batches,limit=8000){
  const last=batches.at(-1);
  if(!last)return '';
  const pick=best(last.attempts)||last.attempts[0];
  const info=[
    '以下是你自己的试跑数据，按批和稿排列。step、entered（主梁进城）、touch（触碰）单位为物理步。nearest 为主梁最近水平距离，broken 为断裂数。'+
      (task==='bell'?'peakAngle 为最大摆角度数，reach 为钟附近机器部件中心最高点。':'')+
      (task==='timber'?'closest 是每根原木到终点的最近水平距离。':''),
    'end 和轨迹每行为 [秒,x,y,z,水平速度,up,point'+(task==='timber'?',三根原木距主梁的水平距离（各占一列）':'')+']。',
    ...batches.map(b=>'第 '+b.batch+' 批 '+JSON.stringify(b.attempts.map(summary))),
    '上批第 '+(1+last.attempts.indexOf(pick))+' 稿'+(pick.error?'原始回包':'图纸')+'（零分并列时展示最后有效稿）'
  ].join('\n');
  const source=pick.error?last.raw:JSON.stringify(pick.entry);
  const s=info+'\n'+source;
  if(s.length>limit)return (info+'\n'+source).slice(0,limit-10)+'…（已截短）';
  if(!pick.trace)return s;
  for(const stride of [1,2,3,5,10]){
    const trace=pick.trace.filter((_,i,all)=>i%stride===0||i===all.length-1);
    const more=s+'\n轨迹 '+JSON.stringify(trace);
    if(more.length<=limit)return more;
  }
  return s;
}
function prompt(task,batches=[]){
  checkTask(task);
  if(done(batches))throw Error('该题已收工');
  const head=common+'\n\n## 本题\n\n'+briefs[task]+'\n\n';
  const tail='\n现在交《'+C.tasks[task].name+'》第 '+(batches.length+1)+' 批，只回一个 JSON 对象，可带 3 个 variants。';
  return head+report(task,batches,11990-head.length-tail.length)+tail;
}
async function submit(seat,task,raw,digest){
  const dir=folder(seat),previous=read(seat,task);
  const actual=sha(prompt(task,previous));
  if(digest&&digest!==actual)throw Error('提交时题面或批次已有变更，请核对');
  const batch=previous.length+1;
  const b={seat,task,batch,promptHash:actual,raw,attempts:await judge(task,raw)};
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,task+'-'+batch+'.json'),JSON.stringify(b,null,2)+'\n',{flag:'wx'});
  return [...previous,b];
}
async function main(){
  const [seat,task,input]=process.argv.slice(2);
  let batches=read(seat,task);
  if(input){
    if(!/^[a-z][a-z0-9-]{0,27}\.json$/.test(input)||/-[123]\.json$/.test(input))
      throw Error('请在本席目录以 draft.json 等名称提交');
    const file=path.join(folder(seat),input);
    if(!fs.lstatSync(file).isFile())throw Error('需要独立的投稿文件');
    batches=await submit(seat,task,fs.readFileSync(file,'utf8'));
    console.log(report(task,batches));
  }else if(!done(batches))console.log(prompt(task,batches));
  if(done(batches))console.log('已收工',best(batches.flatMap(b=>b.attempts))?.score??'无有效稿');
}
module.exports={sha,folder,unpack,judge,best,done,read,summary,report,prompt,submit,briefs};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
