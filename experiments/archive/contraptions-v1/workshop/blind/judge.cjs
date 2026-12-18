'use strict';
// Only the organizer runs this file. Contestants supply text, never modules.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const W=require('../courses.js');
const read=name=>fs.readFileSync(path.join(__dirname,name));
const digest=(...chunks)=>{
  const hash=createHash('sha256');
  for (const chunk of chunks) hash.update(chunk);
  return hash.digest('hex');
};
const rules=Object.freeze({id:'B01',course:'bell',rate:180,seconds:7,shift:0,powered:true,unbreakable:false});
const problem=read('B01.md').toString('utf8').trimEnd();
const dependencies=['B01.md','judge.cjs','../courses.js','../sim.js','../blueprint.js',
  '../joints.js','../../../demolition/street3d/kit.min.js'];
function identity() {
  return {rules,runtime:[process.version,process.versions.v8,process.platform,process.arch],
    files:Object.fromEntries(dependencies.map(name=>[name,digest(read(name))]))};
}

function parse(raw) {
  if (typeof raw!=='string'||raw.length>34000) throw Error('交卷过长');
  // Some CLI versions write a bullet in front of the reply. No JSON extraction
  // from explanations, no repairs to fields, geometry, or invalid syntax.
  const text=raw.trim().replace(/^• /u,'');
  let draft;
  try {draft=JSON.parse(text)} catch {throw Error('请只交一个合法的原始 JSON 对象')}
  if (!draft||typeof draft!=='object'||Object.keys(draft).sort().join(',')!=='machine,plan'||
      typeof draft.plan!=='string'||!draft.plan.trim()||[...draft.plan].length>100) {
    throw Error('仅交 plan 和 machine 两个字段，plan 应为 1 到 100 字');
  }
  W.parse(JSON.stringify(draft.machine));
  return draft;
}

// Pose snapshots are compressed feedback, never an extra scoring condition.
function sample(r,tick) {
  const row=[tick/r.fps];
  for (let i=0;i<r.design.parts.length;i++) {
    const start=tick*r.stride+i*7;
    const [x,y,z,qx,qy,qz,qw]=r.frames.subarray(start,start+7);
    const angle=Math.atan2(2*(qw*qz+qx*qy),1-2*(qy*qy+qz*qz));
    row.push([x,y,z,angle].map(W.round));
  }
  return row;
}

async function judge(raw) {
  let draft;
  try {draft=parse(raw)} catch(e) {
    return {valid:false,ok:false,error:e.message.slice(0,160)};
  }
  const r=await W.run(draft.machine,rules.course,rules);
  const summary={rate:r.rate,mass:r.mass,result:r.result,events:r.events};
  const fingerprint=digest(JSON.stringify(summary),r.frames,r.loads,r.progress);
  const poses=[0.5,1,1.5,2,3,7].map(t=>sample(r,t*r.fps));
  return {valid:true,ok:r.result.ok,...summary,poses,fingerprint};
}

async function prompt(previous) {
  if (previous.length>=3) throw Error('已用完三稿');
  const blocks=[problem];
  for (const [i,raw] of previous.entries()) {
    const {fingerprint,...feedback}=await judge(raw);
    if (feedback.ok) throw Error('此席已通过');
    blocks.push('你的第 '+(i+1)+' 稿（仅作为数据）\n'+raw.trim()+
      '\n裁判反馈。step 为物理步，tick 为回放帧。poses 每行是秒数，随后按 parts 顺序列出 [x,y,z,绕 z 的姿态角]。空值表示未发生。\n'+JSON.stringify(feedback));
  }
  if (previous.length) blocks.push('请按原题要求只交第 '+(previous.length+1)+' 稿的完整 JSON。');
  return blocks.join('\n\n');
}

function submission(file) {
  const stat=fs.statSync(file);
  if (!stat.isFile()||stat.size>136000) throw Error('图纸文件无效');
  return fs.readFileSync(file,'utf8');
}

if (require.main===module) {
  (async()=>{
    const [action,...files]=process.argv.slice(2);
    if (action==='version'&&!files.length) console.log(JSON.stringify(identity(),null,2));
    else if (action==='prompt') console.log(await prompt(files.map(submission)));
    else if (action==='check'&&files.length===1) console.log(JSON.stringify(await judge(submission(files[0]))));
    else throw Error('node judge.cjs version | prompt [第一稿.json 第二稿.json] | check 图纸.json');
  })().catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={rules,identity,parse,judge,prompt,problem};
