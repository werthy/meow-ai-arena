'use strict';
// The operator starts a single named subscription seat. No API or model fallback.
const path=require('node:path');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const T=require('./trial.cjs');
const seats={
  kimi:['kimi','kimi-code/k3.1-pro'],
  neon:['agy','gemini-4-neon-high'],
  opus:['agy','claude-opus-5-5-high'],
  dsh:['dsh','deepseek-flash']
};
function ask(seat,prompt){
  const [provider,model]=seats[seat];
  const dir=path.resolve(__dirname,'../../models');
  const args=provider==='dsh'?['dsh.py']:['ask.py','ask',provider,'--model',model];
  if(provider!=='dsh')args.push('--cli-timeout','900');
  const result=spawnSync('python',['-I','-X','utf8','-B',...args],{
    input:prompt,encoding:'utf8',cwd:dir,timeout:provider==='dsh'?360000:970000,windowsHide:true,maxBuffer:2000000
  });
  if(result.status!==0||!result.stdout?.trim()){
    throw Error(result.stderr?.trim().slice(-250)||'模型未返回内容，检查本机入口或超时情况');
  }
  return result.stdout.trim();
}
async function host(seat,tasks,send=ask){
  if(!Object.hasOwn(seats,seat)||!tasks.length||tasks.some(t=>!Object.hasOwn(T.briefs,t)))
    throw Error('请明确指定席号 kimi / neon / opus / dsh 和题号 timber / bell / mill，可连续列出多题');
  const dir=T.folder(seat);
  fs.mkdirSync(dir,{recursive:true});
  for(const task of tasks){
    let batches=T.read(seat,task);
    while(!T.done(batches)){
      const action=[seat,task,batches.length+1].join(' ');
      const message=T.prompt(task,batches);
      const stamp=T.sha(message);
      // A saved reply survives an interrupted simulation. Never repeat the
      // request automatically if its reply is already on disk.
      const file=path.join(dir,task+'-reply'+(batches.length+1)+'.txt');
      if(fs.existsSync(file))throw Error('已收到回包，需先核对上次中断记录');
      console.log(action,'sending',seats[seat][1],message.length,stamp.slice(0,12));
      const raw=send(seat,message);
      fs.writeFileSync(file,raw,{flag:'wx'});
      batches=await T.submit(seat,task,raw,stamp);
      const scores=batches.at(-1).attempts.map(a=>a.error?'invalid':a.score);
      console.log(action,JSON.stringify(scores));
    }
  }
}
module.exports={seats,host,ask};
if(require.main===module)host(process.argv[2],process.argv.slice(3)).catch(e=>{
  console.error(e.message);process.exitCode=1;
});
