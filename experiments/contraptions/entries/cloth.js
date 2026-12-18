// A single ordinary beam with the existing sail covering and two wheel pairs.
// Every command comes from the entrant. The referee does not know this entry.
(function(){
  'use strict';
  const node=typeof module!=='undefined',parts=node?require('./parts.js'):Examples.parts;
  const profiles={
    clothA:{steer:0.30,trim:0,base:0.98},
    clothB:{steer:0.40,trim:0.064,base:0.88}
  };
  function drawing(){
    const d=parts.hull('帆布车','cork',5.4,0.18,1.5,0,0.97);
    d.parts[0].rig='sail';
    return parts.wheels(d,[-1.93,1.57],0.97,0.96,24);
  }
  const extra={
    base:'',
    side:'\n\n// 对照 · 车顶朝上的分量不足四分之一就制动\nif (up < 0.25) { left = 0; right = 0 }',
    full:'\n\n// 对照 · 连续离地超过四分之一秒就让轮子全速转\nm1 = onGround ? 0 : m1 + dt\nif (m1 > 0.25) { left = 1; right = 1 }'
  };
  function make({steer,trim,base},version='base'){
    if(!Object.hasOwn(extra,version))throw Error('没有这个对照版本');
    const script=`// 地面上看目标方向，左右轮差速。没有中间路点。
let err = wrap(atan2(dz, dx) - heading)
let turn = clamp(err * ${steer} - turnRate * 0.08, -1, 1)
let gas = min(1, (speed + 11) / 23.04)

// 没有外部接触时，两侧一起加减速，试着调车头的仰角。
// m0 累计角度偏差。电机可以反转。
let deviation = ${trim} - pitch
if (!onGround) {
  m0 = clamp(m0 + deviation * dt * 0.3, -0.8, 0.8)
  gas = ${base} + m0 + 4 * deviation - 0.65 * pitchRate
  turn = 0
} else {
  m0 = 0
}
left = gas + turn
right = gas - turn`+extra[version];
    return {from:'pasture',heading:0,route:[],design:drawing(),script};
  }
  const cloth={make,profiles,entry:(name='clothA',version)=>make(profiles[name],version)};
  if(node)module.exports=cloth;
  else Examples.cloth=cloth;
})();
