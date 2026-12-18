'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../rounds/songwan/contest.js');
const T=require('../rounds/songwan/trial.cjs');
const {delivery,settled}=require('../challenges/timber/cargo.js');
const {rover}=require('../entries/rover.js');
const cloth=require('../entries/cloth.js');
const json=JSON.stringify;

// Organizer controls only. The host never imports these drawings.
function hauler(){
  const design=rover(0.65);
  design.parts[0].size=[3.4,0.44,2.2];
  design.axles[0].at[0]=-1.12;
  design.axles[1].at[0]=1.12;
  for(const sign of [-1,1]){
    const id='挡板'+sign;
    design.parts.push({id,at:[sign*1.32,1.18,0],size:[0.22,0.6,2.2],material:'beech'});
    design.links.push({a:'主梁',b:id,p:[sign*1.32,0.88,0],kind:'bolt'});
  }
  return {plan:'慢速过林场，前后立板，接近栈桥中心刹车',design,logs:[-0.7,0,0.7].map(x=>[x,1.2,0]),
    route:[[35,-44],[48,-39],[56,-29],[61,-15],[62,-3],[65,0],[74,0]],
    script:`let err=wrap(atan2(dz,dx)-heading)
let turn=clamp(1.3*err-0.24*turnRate,-1,1)
let gas=0.46*max(0,1-abs(err)*0.9)
left=gas+turn
right=gas-turn
if (dist<4 && point<last){point=point+1}
if (x>80) {left=0
right=0}`};
}
function striker(){
  const design=rover(0.56);
  design.axles.forEach(a=>a.speed=18);
  design.fans=[-1,-0.4,0.4,1].map(x=>({on:'主梁',p:[x,0.57,0],power:26,angle:0}));
  return {plan:'进门后同时启动垂直风扇',design,
    script:'left=1\nright=1\nfan0=t>5.3 && t<6.7\nfan1=fan0\nfan2=fan0\nfan3=fan0'};
}
test('foreign fields, starting positions, invalid cargo and host code are rejected',()=>{
  const d=hauler();
  for(const v of [{plan:''},{from:'quay'},{heading:0},{logs:[]},{mission:{}},{limit:90},
    {logs:[[0,1,0],...d.logs.slice(1)]},{logs:[[0,1.2,0.76],...d.logs.slice(1)]},
    {logs:[[0.5,1.2,0],...d.logs.slice(1)]},{script:'left=process.exit(0)'}])
    assert.throws(()=>C.parse('timber',json({...d,...v})));
  const w=hauler();
  w.logs[0]=[-2.03,0.7,0.75];
  assert.throws(()=>C.parse('timber',json(w)),/轮子/);
  assert.throws(()=>C.parse('bell',json(d)));
  assert.throws(()=>C.parse('constructor',json(d)));
  assert.throws(()=>C.parse('mill','风'.repeat(40001)),/120/);
  assert.equal(C.parse('bell',json(striker())).heading,180);
});
test('entire rotating log must fit horizontally, with speed and height limits',()=>{
  const q={x:0,y:0,z:0,w:1},zero={x:0,y:0,z:0},p={x:84,y:0.33,z:2};
  assert.ok(settled(p,q,zero,zero));
  for(const patch of [{z:2.01},{x:93.8},{y:0.24},{y:6.01}])
    assert.ok(!settled({...p,...patch},q,zero,zero));
  assert.ok(!settled(p,q,{...zero,x:0.76},zero));
  assert.ok(!settled(p,q,zero,{...zero,y:1.51}));
  const yaw={...q,y:Math.SQRT1_2,w:Math.SQRT1_2};
  assert.ok(settled({...p,z:2.6},yaw,zero,zero));
  assert.ok(!settled({...p,x:93.2},yaw,zero,zero));
});
test('no pooling of old deliveries or interrupted intervals',()=>{
  const c=delivery(180);
  for(let n=1;n<180;n++)c.update(n,[true,true,true]);
  assert.equal(c.read().delivered,0);
  c.update(180,[true,false,false]);
  for(let n=181;n<=360;n++)c.update(n,[false,true,true]);
  assert.deepEqual(c.read(),{delivered:2,deliveryStep:360,stable:2});
  c.update(361,[false,false,false]);
  assert.deepEqual(c.read(),{delivered:2,deliveryStep:360,stable:0});
});
test('published map, scoring and feedback work in all three events',async()=>{
  for(const [task,entry,step,points] of [['timber',hauler(),5092,3],['bell',striker(),1189,1],
    ['mill',{...cloth.entry(),plan:'对照'},4952,1]]){
    const r=await C.run(task,json(entry));
    const f=C.feedback(r);
    assert.deepEqual(f.score,{points,step});
    assert.equal(f.result.ok,true);
    assert.equal(f.trace[0].length,task==='timber'?10:7);
    assert.ok(Math.abs(f.trace.at(-1)[0]-step/180)<0.03);
    if(task==='bell')assert.ok(f.result.touch<=step&&f.result.peakAngle>=15);
  }
});
test('passing under the bell cannot score, malformed variants still count',async()=>{
  const base={plan:'负对照',design:rover(),script:'left=1;right=1'};
  const a=await T.judge('bell',json({...base,variants:[{script:'invalid'},null,{logs:[]},{}]}));
  assert.equal(a.length,4);
  assert.ok(a.slice(1).every(v=>v.error));
  assert.equal(a[0].result.ok,false);
  assert.equal(a[0].result.touch,null);
  assert.ok(a[0].result.nearest<1);
  assert.equal((await T.judge('bell','{')).length,1);
  const log=[{batch:1,attempts:a}];
  assert.ok(!T.done(log));
  assert.ok(T.done([...log,...log,...log]));
  assert.ok(T.done([{attempts:[{result:{ok:true}}]}]));
  const p=T.prompt('bell',log);
  assert.ok(p.includes('负对照')&&p.length<=12000&&!p.includes('垂直风扇'));
  assert.throws(()=>T.folder('../'));
  assert.throws(()=>T.read('test','../test'));
});
test('variants are independent. Only non-zero scores use elapsed steps',()=>{
  const items=T.unpack('{"script":"A","plan":"a","variants":[{"plan":"b"},{"script":"B"}]}');
  assert.deepEqual(items[2],{script:'B',plan:'a'});
  const data=[{points:0,step:null},{points:0,step:null},{points:1,step:40},
    {points:1,step:32},{points:2,step:100}].map(score=>({score}));
  assert.equal(C.compare(data[0].score,data[1].score),0);
  assert.equal(T.best(data.slice(0,2)),data[1]);
  assert.equal(T.best(data.slice(0,-1)),data[3]);
  assert.equal(T.best(data),data[4]);
});
