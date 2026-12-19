'use strict';
// Build a clean copy of the public simulator. Do not recursively copy the repo.
const fs=require('node:fs');
const path=require('node:path');
const B=require('./bench.cjs');
const tasks=require('../songwan/tasks.json');
const root=path.resolve(__dirname,'../..');
const local=path.join(root,'.local/workshop');
const seats={
  astra63:'GPT-6.3 Astra',astra62:'GPT-6.2 Astra',terra61:'GPT-6.1 Terra',
  kimi:'Kimi K3.1 Pro',neon:'Gemini 4 Neon',opus:'Claude Opus 5.5',dsh:'DeepSeek Flash'
};
const direct=['astra63','astra62','terra61'];
function home(id){
  if(!Object.hasOwn(seats,id))throw Error('未登记席号');
  return path.join(local,id);
}
function brief(){
  const common=fs.readFileSync(path.join(root,'rounds/songwan/PLAYER.md'),'utf8').replace(/\r\n/g,'\n');
  const start=common.indexOf('## 地图与物理');
  if(start<0)throw Error('缺少地图');
  return [
    '松湾城第二轮 · 开放试车',
    '独立设计机器并编写驾驶脚本。每题目标是在尽量少的模拟内拿到满分，首次满分即停。三题各自从零开始，只能使用本席自己设计的东西，不能借用样车。不要联网。',
    '每趟 45 秒，重力 9.81，物理 180 Hz，控制 20 Hz。允许飞行、解体及抛射，散架与控制费不扣分。先比得分，有分同分比达成时间。每题最多 '+B.budget+' 次有效模拟，格式、装配、脚本报错不占模拟名额，累计 '+B.maxErrors+' 次报错停。可以逐次看结果再改。',
    '单稿为 UTF-8 JSON 对象，必填 design、script，可选 route 和中文 plan（赛前意图或改动原因，展示前 120 字）。只有运木另须 logs。不要提交起点、朝向、限时或宿主代码。每稿至多 120000 字节。',
    common.slice(start).trim()
  ].join('\n\n');
}
function sources(){
  const files=new Map();
  const add=(name,src)=>files.set(name,fs.readFileSync(path.join(root,src)));
  add('LICENSE','../../LICENSE');
  for(const x of ['kit.min.js','APACHE-2.0','THREE-LICENSE'])add('shared/physics/'+x,'../shared/physics/'+x);
  for(const file of [
    'core/joints.js','core/blueprint.js','core/kit.js','core/forces.js','core/fields.js',
    'core/belts.js','core/engine.js','worlds/bay/land.js','challenges/mill/stage.js',
    'challenges/mill/control.js','challenges/mill/submission.js','challenges/timber/cargo.js',
    'challenges/bell/target.js','rounds/songwan/contest.js','rounds/workshop/bench.cjs'
  ])add('contraptions/'+file,file);
  add('sim.cjs','rounds/workshop/sim.cjs');
  const doc=[brief(),'## 三道题',...Object.values(tasks),
    fs.readFileSync(path.join(__dirname,'LOCAL.md'),'utf8').trim()].join('\n\n');
  files.set('START.md',Buffer.from(doc+'\n'));
  const list=Array.from(files,([name,bytes])=>B.sha(bytes)+'  '+name+'\n').join('');
  files.set('SHA256SUMS',Buffer.from(list));
  return files;
}
function kit(dir,verify=false){
  const files=sources();
  if(!verify&&fs.existsSync(dir))throw Error('已有同名目录，拒绝覆盖');
  for(const [name,bytes] of files){
    const file=path.join(dir,name);
    if(!verify){
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,bytes,{flag:'wx'});
    }else if(!fs.readFileSync(file).equals(bytes))throw Error('试车包已变化 '+name);
  }
  return B.sha(files.get('SHA256SUMS'));
}
module.exports={brief,tasks,root,local,seats,direct,home,kit};
if(require.main===module){
  const [, ,id,action]=process.argv;
  if(!direct.includes(id)||!['create','verify'].includes(action))throw Error('kit.cjs <本地席号> create|verify');
  console.log(home(id),kit(home(id),action==='verify'));
}
