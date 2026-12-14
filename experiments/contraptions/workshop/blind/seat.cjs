'use strict';
// Host only. The process connected to a model receives one plain-text prompt.
// The API credential, session and raw CLI logs never enter the workshop.
const fs=require('node:fs');
const {homedir}=require('node:os');
const {join}=require('node:path');
const {parseArgs}=require('node:util');
const {spawnSync}=require('node:child_process');
const {deepEqual}=require('node:assert/strict');
const {judge,prompt,identity}=require('./judge.cjs');
const lock=require('./B01.lock.json');

function plan(args) {
  const {values}=parseArgs({args,options:{
    seat:{type:'string'},model:{type:'string'},run:{type:'boolean'},
    'allow-paid':{type:'boolean'},attempts:{type:'string',default:'3'}
  }});
  const {seat,model,attempts}=values,paid=!!values['allow-paid'];
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(seat||'')||!/^[1-3]$/.test(attempts)||
      !/^[a-zA-Z0-9][a-zA-Z0-9_.:/-]{0,127}$/.test(model||'')) {
    throw Error('请指定 --seat 别名 --model 型号 [--attempts 1|2|3] [--run] [--allow-paid]');
  }
  const subscription=['kimi','agy'].includes(seat);
  if (paid&&subscription) throw Error('订阅不需要 --allow-paid');
  if (!subscription&&values.run&&!paid) throw Error('付费 API 未授权。不会发送。');
  return {seat,model,attempts:Number(attempts),paid,run:!!values.run};
}

function invoke(spec,text) {
  const helper=join(homedir(),'.agent-models','ask.py');
  if (!fs.existsSync(helper)) throw Error('请先安装用户级模型入口。');
  const args=['-I','-B','-X','utf8',helper,'ask',spec.seat,'--model',spec.model];
  if (spec.paid) args.push('--allow-paid');
  const run=spawnSync('python',args,{input:text,encoding:'utf8',windowsHide:true,
    shell:false,maxBuffer:250000,timeout:420000});
  if (run.error||run.status!==0) {
    throw Error('服务未正常返回，不重试。请在本机检查 Python、登录、网络、型号或剩余次数。');
  }
  return run.stdout.trim();
}

async function play(spec,request,save) {
  if (!spec.run) return [];
  const replies=[],verdicts=[];
  for (let n=1;n<=spec.attempts;n++) {
    const question=await prompt(replies);
    if ([...question].length>12000) throw Error('包含历次反馈的题面超过入口上限，已停止，无截断。');
    const answer=await request(spec,question);
    if (!answer||!answer.trim()) throw Error('服务未给出正文，已停止。');
    save(n+'.txt',answer);
    const result=await judge(answer);
    save(n+'.json',JSON.stringify(result,null,2)+'\n');
    verdicts.push(result);
    if (result.ok) break;
    replies.push(answer);
  }
  return verdicts;
}

if (require.main===module) (async()=>{
  const spec=plan(process.argv.slice(2));
  deepEqual(identity(),lock);
  console.log('B01',spec.seat,spec.model,'上限',spec.attempts,'稿，过关即停。');
  if (!spec.run) {
    console.log('仅预览。未调用模型。显式加 --run 才会发题。');
    return;
  }
  const local=join(__dirname,'../../.local');
  fs.mkdirSync(local,{recursive:true});
  const dir=fs.mkdtempSync(join(local,'b01-'));
  console.log('本席本地存档',dir);
  const save=(file,data)=>fs.writeFileSync(join(dir,file),data,{flag:'wx'});
  save('seat.json',JSON.stringify(spec,null,2)+'\n');
  const verdicts=await play(spec,invoke,save);
  verdicts.forEach((v,i)=>console.log('第',i+1,'稿',!v.valid?'格式错误':v.ok?'通过':'未通过'));
})().catch(e=>{console.error(e.code==='ERR_ASSERTION'?'裁判或运行环境与 B01 不匹配，已停止。':e.message);process.exitCode=1});

module.exports={plan,play};
