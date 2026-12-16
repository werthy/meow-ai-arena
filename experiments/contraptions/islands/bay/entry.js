// Participant files. Nothing in the map or referee refers to this drawing,
// its waypoints or its control program.
(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('./control.js'):Bay,I=node?B.I:Workshop;
  function rover(radius=0.70){
    const y=Number((radius+0.01).toFixed(6));
    const d=I.plans.hull('山羊号','beech',2.6,0.6,2.1,0,y);
    return I.plans.wheels(d,[-0.8,0.8],y,radius,20);
  }
  const script=`// 每秒运行 20 次。正前方指东时，朝向是 0。
let error = wrap(atan2(dz, dx) - heading)
let turn = clamp(1.45 * error - 0.26 * turnRate, -1, 1)
let gas = 0.85 * max(0, 1 - abs(error) * 0.8)

// 弯急时降速。左右轮可以反转。
let limit = abs(error) > 0.55 ? 5 : 30
gas = gas - max(0, speed - limit) * 0.07
left = gas + turn
right = gas - turn

// 提前看向下一点，最后一点是风车
if (dist < 6 && point < last) {
  point = point + 1
}`;
  const recovery=({reverse=1.2,turn=0.32,forward=1,side=-1}={})=>`// 卡住半秒后先倒车。再卡住，换个方向试。
// m0 累计低速时间，m1 记录动作剩余时间，m2 记方向。
if (speed < 1.25 && t > 1 && up > 0.25) {
  m0 = m0 + dt
} else {
  m0 = 0
}
if (m1 <= 0 && m0 > 0.5) {
  m1 = ${reverse} + ${turn} + ${forward}
  m0 = 0
  m2 = m2 == 0 ? ${side} : -m2
}
if (m1 > 0) {
  if (m1 > ${turn+forward}) {
    left = -0.82
    right = -0.82
  } else {
    if (m1 > ${forward}) {
      left = 0.35 + m2 * 0.64
      right = 0.35 - m2 * 0.64
    } else {
      left = 0.8
      right = 0.8
    }
  }
  m1 = m1 - dt
}`;
  const ridge=[[-74,-23],[-58,-32],[-43,-32],[-28,-26],[-14,-27],[0,-30],[26,-28],
    [43,-28],[53,-30],[61,-18],[61,-5],[55,0],[39,0],[28,0]];
  function driver(rescue,settings){
    return rescue?script+'\n\n'+recovery(settings):script;
  }
  function north(rescue=true,settings){
    return {...entry(),route:ridge.map(p=>p.slice()),script:driver(rescue,settings)};
  }
  const stops={
    pasture:[[-62,17],[-48,34],[-25,44],[16,39],[40,38],[56,29],[62,15],[61,2],[54,0],[37,0],[28,0]],
    village:[[-12,44],[16,39],[40,38],[56,29],[62,15],[61,2],[54,0],[37,0],[28,0]],
    wood:[[35,-44],[49,-39],[57,-28],[61,-16],[61,-1],[53,0],[36,0],[27,0]],
    quay:[]
  };
  function entry(from='pasture'){
    const heading=from==='quay'?180:0;
    return {from,heading,route:stops[from].map(p=>p.slice()),design:rover(),
      script:from==='quay'?'// 车头朝向城门，全程直开。\nleft = 1\nright = 1':script};
  }
  function validateEntry(data){
    if(!data||typeof data!=='object')throw Error('缺少参赛作品');
    const design=I.parse(JSON.stringify(data.design));
    const {script}=data;
    B.compile(script,design);
    return {...B.validate(data),design,script};
  }
  async function attempt(data,{record=true,save,playback,progress}={}){
    const {design,script,...trial}=validateEntry(data);
    const next=B.compile(script,design);
    if(playback&&playback.length!==B.seconds*B.hz)throw Error('录制的指令长度不符');
    let frame=0;
    trial.pilot=s=>{
      const out=playback?playback[frame]:next(s);
      if(save)save.push({...out});
      frame++;
      return out;
    };
    return B.run(design,trial,{record,progress});
  }
  Object.assign(B,{rover,entry,script,north,driver,validateEntry,attempt});
  if(node)module.exports=B;
})();
