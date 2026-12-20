'use strict';
// One protocol and prompt generator. Only the explicitly named external seat may call its CLI.
const fs=require('node:fs');
const path=require('node:path');
const K=require('./kit.cjs');
const B=require('./bench.cjs');
const {ask,seats}=require('../songwan/host.cjs');
const models={kimi:seats.kimi[1],codex:'Codex'};
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const write=(f,value)=>fs.writeFileSync(f,JSON.stringify(value),{flag:'wx'});
function folder(id,task,base=K.local){
  if(!Object.hasOwn(models,id)||!Object.hasOwn(K.tasks,task))throw Error('席号或题号错误');
  return path.join(base,id,task);
}
const file=(dir,n,type)=>path.join(dir,n+'-'+type+'.json');
function history(dir){
  const turns=[];
  while(fs.existsSync(file(dir,turns.length+1,'result')))turns.push(read(file(dir,turns.length+1,'result')));
  return turns;
}
const prior=(dir,n)=>n?read(file(dir,n,'reply')).raw:'';
function view(task,dir){
  const t=history(dir),s=B.state(t);
  return s.closed?JSON.stringify(s):B.prompt(task,t,prior(dir,t.length));
}
async function host(id,task,{base,send,log=console.log}={}){
  const dir=folder(id,task,base);
  fs.mkdirSync(dir,{recursive:true});
  const lock=path.join(dir,'busy');
  write(lock,process.pid);
  try{
    const turns=history(dir);
    let previous=prior(dir,turns.length);
    while(!B.state(turns).closed){
      const n=turns.length+1;
      const prompt=B.prompt(task,turns,previous),hash=K.sha(prompt);
      const reply=file(dir,n,'reply');
      if(!fs.existsSync(reply)){
        if(!send)throw Error('缺少选手');
        log(id,task,n,'request',models[id],hash.slice(0,12));
        const raw=await send(id,prompt);
        if(typeof raw!=='string'||!raw.trim())throw Error('没有收到答复');
        write(reply,{model:models[id],hash,raw});
      }
      const saved=read(reply);
      if(saved.hash!==hash||saved.model!==models[id])throw Error('提示或席号不一致，停止');
      const result=await B.execute(task,saved.raw,turns);
      write(file(dir,n,'result'),result);
      turns.push(result);
      previous=saved.raw;
      const s=B.state(turns);
      log(id,task,n,'返回',JSON.stringify(s),result.rows.map(r=>r.score?.points??'-').join(','));
      if(id==='codex')break;
    }
    return turns;
  }finally{fs.unlinkSync(lock)}
}
module.exports={history,host,view,folder,file,models};
async function main(){
  const [task,mode]=process.argv.slice(2);
  if(mode==='--kimi'){
    if(task==='both'){
      for(const key of Object.keys(K.tasks))await host('kimi',key,{send:ask});
    }else await host('kimi',task,{send:ask});
    return;
  }
  const dir=folder('codex',task);
  if(!mode)return console.log(view(task,dir));
  if(mode!=='--post')throw Error('用法：node rounds/contracts/seat.cjs unload|precision [--post | --kimi]');
  const raw=fs.readFileSync(0,'utf8').replace(/^\uFEFF/,'').trim();
  await host('codex',task,{send:()=>raw,log:()=>{}});
  console.log(view(task,dir));
}
if(require.main===module)main().catch(e=>{console.error(e.message.slice(0,260));process.exitCode=1});
