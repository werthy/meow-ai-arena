(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {add,hull,wheels,time}=I.plans;
  add('turn','蜡尾小车',['远轮转速','弧度/秒',7,18,0.25],10,[12.5,14,15],speed=>{
    const d=wheels(hull('蜡尾小车','wax',2.6,0.52,1.55,0,0.5),[0.67],0.5,0.49,10);
    d.axles[0].far=speed;
    return d;
  },'近轮恒定 10，远轮快一点就往近侧转。蜡尾拖在地上，转弯时侧滑的阻力很小。');
  add('ferry','早班车',['发车延时','秒',0,3,0.1],0,[0.4,0.8,0.6],
    t=>wheels(hull('早班车','pine',2.5,0.38,1.25,0,0.62),[-0.85,0.85],0.54,0.53,9,time(t)),
    '有时前轮刚好搭上，后轮还在往下掉。看桥边托的是车底还是轮子。');
  add('feet','十字脚',['脚的材料','',0,5,1,I.materialKeys.map(m=>I.materials[m].label)],1,[1,0,0],n=>{
    const d=I.walker({cross:true});
    const m=I.materialKeys[n];
    d.name='十字脚 · '+I.materials[m].label;
    for (const p of d.parts.slice(1)) p.material=m;
    return d;
  },'断开的横木散落在地上。主轴仍能带动每只脚剩下的那一半。留意松木和榉木接下来的几步。');
  add('feet','高跷虫',['步频','弧度/秒',1,6,0.1],1.6,[3.2,4,4.2],speed=>I.walker({speed}),
    '高跷每转半圈向前蹬一次。调得太快，腾空时就可能错过下一步。');
  add('glass','弹簧摇篮',['轮速','弧度/秒',3,22,1],5,[9,11,13],speed=>{
    const d=I.rail(2,0.58,speed),h=0.58+0.25+0.7;
    d.name='弹簧摇篮';
    d.parts.push(I.part('摇篮',[0,h+0.11,0],[1.8,0.22,1.04]));
    for (const s of [-1,1]) for (const z of [-0.45,0.45]) {
      d.links.push(I.rod('邮板','摇篮',[1.24*s,0.83,z],[0.75*s,h,z],'spring'));
    }
    return d;
  },'相同的落差，前后轮落下的间隔不同。弹簧会接住箱子，也可能恰好把它颠起来。');
  add('glass','八轮邮板',['轮速','弧度/秒',3,22,1],9,[9,12,17],speed=>I.rail(4,0.58,speed),
    '让不同轮对依次越过落差，木板就能分几次下降。换成两对轮看看箱子的冲击。');
  if (typeof module!=='undefined') module.exports=I;
})();
