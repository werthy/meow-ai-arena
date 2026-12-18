'use strict';
// A separate follow-up, after seeing both batches. Never used by scan.cjs.
const I=require('../lab.cjs');
const {course}=require('./courses.cjs');
const {hull,fan,time}=I.plans;
const {summary}=require('./scan.cjs');
const entries=new Map();
function add(id,tasks,d,aim){
  I.validate(d);
  if(entries.has(id))throw Error('duplicate '+id);
  entries.set(id,{id,d,aim,tasks});
}
const hitch=['A4','B2'];
// Catch the moving deck. Then try to stay on the deck or help it overcome resistance.
for(const [kind,delays] of [['drop',[3.1,3.35,3.6]],['jump',[2.45,2.65,2.85]]]){
  for(const delay of delays)for(const mode of ['plain','stick','boost','both']){
    const d=I.sample('ride',kind==='drop'?0:1,delay);
    if(mode==='stick'||mode==='both')d.parts[0].coil={pole:14,control:time(3.6)};
    if(mode==='boost'||mode==='both')fan(d,5,90,undefined,time(4.55,2.6));
    const aim=(kind==='drop'?'从亭子落下':'自己起跳')+
      ({stick:'，靠磁片吸住车板',boost:'，上车后助推',both:'，吸住车板并助推',plain:'，靠摩擦坐稳'})[mode];
    add(kind+'-'+delay+'-'+mode,hitch,d,aim);
  }
}
// Can a moving platform pick up a stationary, unpowered passenger?
for(const m of ['cork','pine','beech'])for(const w of [0.16,0.3]){
  const d=hull('小板凳','pine',1.22,0.32,0.8,0,1.25);
  for(const x of [-0.44,0.44]){
    const name=x<0?'后腿':'前腿';
    d.parts.push(I.part(name,[x,0.55,0],[w,1.08,0.52],m));
    d.links.push(I.bolt('主梁',name,[x,1.09,0]));
  }
  add('stool-'+m+'-'+w,hitch,d,'邮车撞倒凳腿后把凳面接走');
}
// Bring a parcel ashore. Use an open bow, a pusher at the stern and a short run of thrust.
for(const m of ['cork','pine'])for(const w of [2,3.4,4.6])for(const power of [5,10,16]){
  const d=hull('靠岸船',m,w,0.46,1.4);
  const x=0.16-w/2;
  d.parts.push(I.part('后挡',[x,0.85,0],[0.3,0.76,1.12],'cork'));
  d.links.push(I.bolt('主梁','后挡',[x,0.47,0]));
  fan(d,power,90,undefined,time(0,2.7));
  add('dock-'+m+'-'+w+'-'+power,['A11'],d,'船头靠岸时，让箱子从敞口滑上岸');
}
// One further change after seeing dock-pine-2-16 settle in the target area
// with the parcel still supported by a broken board. All times are seconds.
const timing=new Map();
for(let i=44;i<=64;i++){
  if(i===54)continue; // 2.70 s is the original
  const {d,tasks}=structuredClone(entries.get('dock-pine-2-16'));
  d.fans[0].control.duration=i/20;
  I.validate(d);
  const id='stop-'+(i/20).toFixed(2);
  timing.set(id,{d,id,tasks,aim:'只改停机时刻，让货物落到地面'});
}
async function retry(write,drawings=entries){
  for(const {id,tasks,d} of drawings.values())for(const task of tasks){
    const r=await I.run(structuredClone(d),'studio',{track:course(task)});
    write({task,id,...summary(r)});
  }
}
module.exports={entries,timing,retry};
if(require.main===module)retry(row=>console.log(JSON.stringify(row)),process.argv.includes('--timing')?timing:entries)
  .catch(e=>{console.error(e);process.exitCode=1});
