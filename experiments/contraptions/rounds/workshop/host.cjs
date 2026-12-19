'use strict';
// The CLI has no shell access to the workshop. Its only action is a data
// request to the same local simulator used by the standalone seats.
const fs=require('node:fs');
const path=require('node:path');
const B=require('./bench.cjs');
const K=require('./kit.cjs');
const tool=require('./tool.cjs');
const {seats,ask}=require('../songwan/host.cjs');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const store=(f,data)=>fs.writeFileSync(f,JSON.stringify(data),{flag:'wx'});
const file=(dir,n,kind)=>path.join(dir,n+'-'+kind+'.json');
function records(base,task){
  const folder=path.join(base,'calls',task);
  const turns=[];
  for(let i=1;fs.existsSync(file(folder,i,'result'));i++)turns.push(read(file(folder,i,'result')));
  return turns;
}
async function host(id,tasks,send=ask,base=K.home(id),log=console.log){
  if(!Object.hasOwn(seats,id)||!tasks.length||tasks.some(t=>!Object.hasOwn(K.tasks,t)))
    throw Error('用法：node rounds/workshop/host.cjs kimi|neon|opus|dsh timber bell mill');
  const sim=B.lab(path.join(base,'runs'));
  fs.mkdirSync(base,{recursive:true});
  const lock=path.join(base,'busy');
  store(lock,{pid:process.pid});
  try{
    for(const task of tasks){
      const dir=path.join(base,'calls',task);
      fs.mkdirSync(dir,{recursive:true});
      const turns=records(base,task);
      let previous=turns.length?read(file(dir,turns.length,'reply')).raw:'';
      while(tool.remaining(turns).turns>0){
        const n=turns.length+1;
        const prior=sim.history(task);
        const replyFile=file(dir,n,'reply');
        if(prior.length!==turns.reduce((s,t)=>s+t.ids.length,0))
          throw Error('中断的试车流水需先核验，不重复发题');
        if(B.state(prior).closed)break;
        const prompt=tool.prompt(task,prior,turns,previous);
        const hash=B.sha(prompt);
        if(!fs.existsSync(replyFile)){
          log(id,task,n,'request',seats[id][1],prompt.length);
          const raw=await send(id,prompt);
          if(typeof raw!=='string'||!raw.trim())throw Error('未收到回复');
          store(replyFile,{model:seats[id][1],hash,raw});
        }
        const reply=read(replyFile);
        if(reply.hash!==hash||reply.model!==seats[id][1])throw Error('中断时的提示或型号不同');
        const result=await tool.execute(sim,task,reply.raw,prior);
        store(file(dir,n,'result'),result);
        turns.push(result);
        previous=reply.raw;
        log(id,task,n,'returned',result.valid,sim.status(task));
      }
    }
  }finally{fs.unlinkSync(lock)}
}
module.exports={host,records,seats};
if(require.main===module)host(process.argv[2],process.argv.slice(3)).catch(e=>{
  console.error(e.message.slice(0,220));process.exitCode=1;
});
