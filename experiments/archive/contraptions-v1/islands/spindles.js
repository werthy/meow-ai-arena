(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,plans:{add,hull}}=I;
  function frame(name,{ratio=-1,torque=4,speed=3.2,left='pine',right=left,width=1.3,other=width,
    a=0.39,b=-a,height=1.36}={}) {
    const d=hull(name,'beech',4.4,1.6,1.18,-0.5);
    for (const i of [0,1]) {
      const x=i?0.92:-1.92,id=i?'蓝臂':'黄臂';
      d.parts.push(part(id,[x+(i?b:a),height,0.78],[i?other:width,0.23,0.38],i?right:left));
      d.links.push({a:'主梁',b:id,p:[x,height,0.59],kind:'pin',speed:i?0:speed,limits:null,
        ...i?{belt:{from:'黄臂',ratio,torque}}:{}});
    }
    return d;
  }
  add('duet','相向短针',['蓝轮反向转速比','倍',0.72,1.28,0.01],0.95,[1,1,1],
    n=>frame('相向短针',{ratio:-n}),
    '两根针相向转动。第一次能碰巧对上，但转得稍慢的一头每圈都会多落后一截。');
  add('duet','独臂大横针',['轴心高度','格',1.7,2.32,0.01],1.7,[2.01,2.18,2.31],h=>{
    const d=hull('独臂大横针','pine',3.8,2.45,1.18,-0.50);
    d.parts.push(part('长针',[-0.5,h,0.78],[3.26,0.24,0.38],'beech'));
    d.links.push({kind:'pin',a:'主梁',b:'长针',p:[-0.5,h,0.59],speed:2.67,limits:null});
    return d;
  },'把轴心挪到两个光点的中间。一根针每转半圈就同时扫过两边，不用皮带，换高度时也要跟着调。');
  add('weight','借力秤',['铸铁臂长','格',0.7,2,0.01],2,[1.25,1.4,1.65],
    n=>frame('借力秤',{speed:0,torque:8,left:'iron',right:'beech',a:n*0.4,b:0.67,width:n,other:1.76,height:1.44}),
    '黄轮轴旁的铸铁向下转，交叉带拉起蓝轮上的榉木臂。加长铸铁既增加重量和力臂，也缩短它能转过的角度。');
  add('slip','松带纺车',['传动扭矩上限','',0.05,8,0.05],8,[2,1,0.5],
    torque=>frame('松带纺车',{width:1.44,ratio:-2,torque,speed:1.45,a:0}),
    '让右臂先顶住挡块。扭矩传得太多时，左臂一并被拖停。让带子在受阻时滑动，仍然能压住右边。');
  function walker(speed,together) {
    const d=hull(together?'齐拍木脚':'错步木脚','pine',3.3,0.34,0.8,-0.5,0.72);
    // Stagger the rear shafts so they can share the drive. All four are
    // ordinary pins. The separate limbs touch the floor with their own edges.
    for (const s of [1,-1]) for (const i of [0,1]) {
      const x=-0.5+(i?1:-1)*(s>0?1.26:1);
      const id=(s>0?'近':'远')+(i?'前':'后');
      d.parts.push(part(id,[x,0.72,s*0.575],i&&!together?[0.245,1.42,0.35]:[1.8,0.245,0.35],'pine'));
      const drive=!d.links.length;
      d.links.push({a:'主梁',b:id,p:[x,0.72,s*0.4],kind:'pin',speed:drive?-speed:0,limits:null,
        ...drive?{}:{belt:{from:'近后',ratio:1,torque:5}}});
    }
    return d;
  }
  add('gait','错步木脚',['后脚转速','弧度/秒',1,6,0.05],5,[4,4,3],v=>walker(v,false),
    '前后脚的长边相隔四分之一圈。加速会改变哪只脚先撞上地面，也可能把整台机器掀翻。');
  add('gait','齐拍木脚',['后脚转速','弧度/秒',1,6,0.05],2,[3,3,3],v=>walker(v,true),
    '四块木头平放，一根转轴拖着三根从动轴。过坎时各根皮带都可能单独打滑。');
  if (typeof module!=='undefined') module.exports=I;
})();
