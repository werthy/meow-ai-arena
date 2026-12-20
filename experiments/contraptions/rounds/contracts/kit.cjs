'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {rates,money}=require('../../core/prices.js');
const tasks=require('./tasks.json');
const root=path.resolve(__dirname,'../..');
const local=path.join(root,'.local/contracts');
const sha=data=>createHash('sha256').update(data).digest('hex');
const read=file=>fs.readFileSync(path.join(root,file),'utf8').replace(/\r\n/g,'\n');
const files=['core/joints.js','core/blueprint.js','core/kit.js','core/forces.js','core/fields.js',
  'core/belts.js','core/engine.js','core/prices.js','worlds/bay/land.js',
  'challenges/mill/stage.js','challenges/mill/control.js','challenges/mill/submission.js',
  'challenges/timber/cargo.js','challenges/unload/dock.js','challenges/precision/square.js','rounds/contracts/judge.js'];
const sources=new Map(files.map(f=>[path.basename(f,'.js'),read(f)]));
const hand=read('rounds/songwan/PLAYER.md').split('## 地图与物理')[1].trim();
const protocol=read('rounds/contracts/TOOL.md').trim();
// Keep the first edition reproducible for the signed-off match.
const amended=hand
  .replace('slider 沿局部 x 伸缩，另填 speed [0,6] 与 travel [0.05,4]。',
    'slider 沿两梁公共接触面的法线从 a 指向 b 伸展。b 装在 a 上方就向上伸，装在前端才向前伸。speed 和 travel 均为单个数字，范围分别为 [0,6] 和 [0.05,4]。')
  .replace('joint0 等按有转速的接头在 links 中的下标。从 0 编号。',
    'jointN 的 N 是该接头在整个 links 数组中从 0 开始的下标，包括不带电机的接头。例如前面有五个 bolt，接着的 slider 用 joint5。');
function brief(task,archived=false){
  if(!Object.hasOwn(tasks,task))throw Error('题号错误');
  return [protocol,'源码目录 '+[...sources.keys()].join('、')+'。',
    '预算 100 币，按装机规格结算，各品种数量汇总后分别四舍五入到分，轮子按对、梁和气囊按实体立方米（气囊加价）、帆按面积、风机按台加额定推力，其余按件。控制免费。超支退稿。单价 '+
      Object.entries(rates).map(([key,rate])=>key+'='+Number(money(rate))).join(' '),
    tasks[task],archived?hand:amended].join('\n\n');
}
function excerpt(file,line){
  if(!sources.has(file)||!Number.isSafeInteger(line)||line<1)throw Error('请按目录中的短名和正整数行号查阅');
  const rows=sources.get(file).split('\n');
  if(line>rows.length)throw Error('起始行超过文件末尾');
  let text='';
  for(let i=line-1;i<rows.length;i++){
    const row=(i+1)+' '+rows[i]+'\n';
    if(text.length+row.length>4400)break;
    text+=row;
  }
  return text;
}
// Identical source-only simulator for the organizer to reproduce in an empty folder.
// Operators, viewer assets, calibration vehicles, inspection cases and old entries stay out.
function bundle(){
  const output=new Map(files.map(f=>['contraptions/'+f,fs.readFileSync(path.join(root,f))]));
  for(const f of ['kit.min.js','APACHE-2.0','THREE-LICENSE'])
    output.set('shared/physics/'+f,fs.readFileSync(path.join(root,'../shared/physics',f)));
  output.set('LICENSE',fs.readFileSync(path.join(root,'../../LICENSE')));
  output.set('tasks.json',fs.readFileSync(path.join(__dirname,'tasks.json')));
  const list=Array.from(output,([f,b])=>sha(b)+'  '+f+'\n').join('');
  output.set('SHA256SUMS',Buffer.from(list));
  return output;
}
function install(dir){
  const files=bundle();
  fs.mkdirSync(dir);
  for(const [name,data] of files){
    const f=path.join(dir,name);
    fs.mkdirSync(path.dirname(f),{recursive:true});
    fs.writeFileSync(f,data,{flag:'wx'});
  }
  return sha(files.get('SHA256SUMS'));
}
module.exports={sha,root,local,tasks,brief,excerpt,bundle,install};
if(require.main===module&&process.argv[2]==='--brief'){
  console.log(brief(process.argv[3],process.argv[4]==='--original'));
}else if(require.main===module){
  fs.mkdirSync(local,{recursive:true});
  const dir=fs.mkdtempSync(path.join(local,'public-'));
  console.log(dir,install(path.join(dir,'kit')));
}
