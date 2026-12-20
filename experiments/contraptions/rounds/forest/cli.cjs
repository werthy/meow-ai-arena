'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const readline=require('node:readline');
const S=require('./lab.js');
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=f=>fs.readFileSync(f==='-'?0:f,'utf8').replace(/^\uFEFF/,'');
const help=`北坡伐运 · 本地工程包  /  Node.js 24
node sim.cjs verify
node sim.cjs cases [种子]
node sim.cjs check entry.json
node sim.cjs run entry.json [--seed 7 | --scene site.json] [--set mass=0.5,heading=-5] [--limit 12] [--trace 0.25]
node sim.cjs sweep entry.json [--axis mass=0.32,0.38,0.54 | --seeds 1,2,3] [--limit 30]
node sim.cjs submit entry.json final.json
node sim.cjs pipe
试车不限次数。run 默认跑满 120 秒，sweep 默认使用 7 个练习场。输入文件名 - 表示标准输入。`;
function verify(root){
  const raw=fs.readFileSync(path.join(root,'SHA256SUMS'),'utf8'),seen=new Set();
  for(const line of raw.trimEnd().split('\n')){
    const m=line.match(/^([0-9a-f]{64})  ([a-z0-9_.\-/]+)$/i);
    if(!m||m[2].startsWith('/')||m[2].split('/').includes('..')||seen.has(m[2]))throw Error('清单格式错误');
    const file=path.join(root,m[2]);
    if(sha(fs.readFileSync(file))!==m[1])throw Error('文件已变更 '+m[2]);
    seen.add(m[2]);
  }
  return {files:seen.size,sha256:sha(raw)};
}
function number(s){
  if(typeof s!=='string'||!s.trim()||!Number.isFinite(Number(s)))throw Error('需要数字 '+s);
  return Number(s);
}
function settings(args){
  const flags=new Map();
  for(let i=0;i<args.length;i+=2){
    if(!['--seed','--seeds','--axis','--scene','--limit','--set','--trace'].includes(args[i])||
       !args[i+1]||flags.has(args[i]))throw Error('参数不正确 '+args[i]);
    flags.set(args[i],args[i+1]);
  }
  return Object.fromEntries(flags);
}
function pair(s){
  if(s.split('=').length!==2)throw Error('参数格式须为 字段=值');
  const [key,value]=s.split('=');
  if(!Object.hasOwn(S.fields,key))throw Error('未知工况 '+key);
  return [key,value];
}
function cases(flags){
  const seeds=flags['--seeds'],axis=flags['--axis'];
  if(seeds&&axis)throw Error('一次只选一种批量模式');
  if(seeds)return seeds.split(',').map(s=>({name:'seed '+s,changes:S.sample(number(s))}));
  if(!axis)return S.samples();
  const [key,values]=pair(axis);
  return values.split(',').map(v=>({name:key+'='+v,changes:S.conditions({[key]:number(v)})}));
}
async function simulate({entry,changes,seed,limit,trace,...rest}){
  if(Object.keys(rest).some(k=>k!=='id'))throw Error('未知试车选项');
  if(seed!==undefined){
    if(changes!==undefined)S.conditions(changes);
    changes={...S.sample(seed),...changes};
  }
  const r=await S.run(entry,changes,{limit,record:trace!==undefined});
  const out=S.report(r);
  if(trace!==undefined)out.trace=S.trace(r,trace);
  return out;
}
async function main(args=process.argv.slice(2),root=__dirname){
  const [mode,file,...rest]=args;
  const print=x=>console.log(JSON.stringify(x));
  if(!mode||mode==='--help')return console.log(help);
  if(mode==='verify'&&args.length!==1||mode==='cases'&&rest.length||mode==='pipe'&&args.length!==1)throw Error(help);
  if(mode==='verify')return print(verify(root));
  if(mode==='cases')return print(file===undefined?{fields:S.fields,examples:S.samples()}:S.sample(number(file)));
  if(mode==='pipe'){
    for await(const line of readline.createInterface({input:process.stdin,crlfDelay:Infinity})){
      let id;
      try{
        const msg=JSON.parse(line);id=msg.id;
        print({id,result:await simulate(msg)});
      }catch(e){print({id,error:e.message})}
    }
    return;
  }
  if(!['run','sweep','submit','check'].includes(mode)||!file)throw Error(help);
  const {entry,bill}=S.parse(read(file));
  if(mode==='check'&&!rest.length)return print({name:entry.design.name,bill});
  if(mode==='submit'){
    if(rest.length!==1)throw Error('请指定一个新文件名');
    const text=JSON.stringify(entry)+'\n';
    S.parse(text);
    fs.writeFileSync(rest[0],text,{flag:'wx'});
    return print({file:rest[0],sha256:sha(text),cents:bill.cents});
  }
  const f=settings(rest),limit=f['--limit']?number(f['--limit']):S.seconds;
  if(mode==='sweep'){
    if(Object.keys(f).some(k=>!['--seeds','--axis','--limit'].includes(k)))throw Error('批量模式仅接受 --seeds、--axis 或 --limit');
    return print(await S.sweep(entry,cases(f),{limit}));
  }
  if(mode!=='run'||f['--axis']||f['--seeds']||f['--scene']&&f['--seed'])throw Error(help);
  const changes=f['--seed']?S.sample(number(f['--seed'])):
    f['--scene']?S.conditions(JSON.parse(read(f['--scene']))):{};
  if(f['--set'])for(const s of f['--set'].split(',')){
    const [k,v]=pair(s);changes[k]=number(v);
  }
  print(await simulate({entry,changes,limit,trace:f['--trace']?number(f['--trace']):undefined}));
}
module.exports={...S,main,verify};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
