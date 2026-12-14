(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,bolt}=I;
  const {plan,add,time,hull,fan,wheels}=I.plans;
  add('viaduct','一字桥',['桥长','格',2,5.6,0.05],3.5,[3,4,5.15],
    w=>hull('一字桥','pine',w,0.18,2.4),
    '只用一片薄板。两端都搭上路面后，再看车轮爬上来的瞬间，桥会不会往前挪。');
  add('viaduct','三折桥',['桥高','格',0.14,0.6,0.01],0.54,[0.25,0.34,0.42],h=>{
    const d=hull('三折桥','pine',4.15,h,2.2);
    for (const s of [-1,1]) {
      const p=part(s<0?'上坡':'下坡',[s*2.4125,0.01+h/2,0],[0.675,h,2.2],'pine');
      p.shape=s<0?'rise':'fall';
      d.parts.push(p);
      d.links.push(bolt('主梁',p.id,[s*2.075,0.01+h/2,0]));
    }
    return d;
  },'两头各接一片斜面。坡脚能让车轮爬上较高的桥，坡太陡又可能让邮车在坡顶打滑。');

  add('brake','千层软垫',['分成几段','段',1,9,1],1,[3,4,4],count=>{
    const d=plan('千层软垫',[]),w=1.4/count;
    for (let i=0;i<count;i++) {
      const x=-1.65+(i+0.5)*w;
      const p=part('木'+(i+1),[x,0.505,0],[w,0.99,2.05],'cork');
      d.parts.push(p);
      if (i) d.links.push(bolt('木'+i,p.id,[x-w/2,0.505,0]));
    }
    return d;
  },'总长度、总质量和材质都一样。分段以后，最先被撞的那块能先动起来。开防断做一次对照，看看邮车还停不停得住。');
  add('brake','弹簧座',['两板间距','格',0.2,2,0.05],1.5,[0.9,0.7,0.5],gap=>{
    const d=hull('弹簧座','cork',0.38,0.99,2,-1.46);
    const at=-1.27+gap;
    d.parts.push(part('锚座',[at+0.34,0.505,0],[0.68,0.99,2],'pine'));
    for (const z of [-0.62,0.62]) d.links.push({kind:'spring',a:'主梁',b:'锚座',p:[-1.27,0.505,z],q:[at,0.505,z]});
    return d;
  },'软木吸收第一次碰撞，两根弹簧把冲击传到后座。弹回来的时候，前板也可能把车推回去。');

  add('ride','候车亭',['放手时刻','秒',2,6,0.05],3,[4.6,3.75,3.2],t=>{
    const d=hull('候车亭','pine',0.8,0.4,0.72,0,1.46);
    d.parts.push(part('屋顶',[0,1.8,0],[2.8,0.28,3],'beech'));
    for (const s of [-1,1]) for (const x of [-1.18,1.18]) {
      const name=(s<0?'远':'近')+(x<0?'左':'右')+'柱';
      const p=part(name,[x,0.835,1.3*s],[0.22,1.65,0.36],'beech');
      d.parts.push(p);
      d.links.push(bolt('屋顶',p.id,[x,1.66,1.3*s]));
    }
    d.links.push({...bolt('主梁','屋顶',[0,1.66,0]),kind:'release',control:time(t)});
    return d;
  },'先让车驶入亭子，松开屋顶下的挂扣。切到俯视可以看清楚车头过了哪根柱子。');
  add('ride','跳跳信封',['起跳时刻','秒',1.5,4.5,0.05],3.2,[3.8,3.05,2.6],t=>
    fan(hull('跳跳信封','pine',0.8,0.4,0.8),7,0,undefined,time(t,0.22)),
    '只靠一股短短的上升气流跳上邮车。信封底部刚够越过车板。改图时可以试着把风扇开久一点。');

  add('tow','倒车接引',['出发等待','秒',0,2,0.05],1,[0.1,0.2,0.15],wait=>{
    const d=wheels(hull('倒车接引','beech',2,0.42,1.1,1.68,0.6),[1,2.35],0.44,0.43,-7,time(wait));
    d.parts[0].coil={pole:22};
    return d;
  },'从一开始就吸住车身。等待时车轮会阻碍拖车滑动，启动后轮子反转，带着邮车往左走。');
  add('tow','回程滑橇',['风扇推力','档',0,18,0.5],14,[10,6,3],power=>{
    const d=fan(hull('回程滑橇','wax',2,0.42,1.1,1.68),power,-90,undefined,time(0.2));
    d.parts[0].coil={pole:-18};
    return d;
  },'一片蜡板向左滑，车板被蓝极吸着走。加大推力后，滑橇有可能把邮车甩出五格的作用范围。');
  if (typeof module!=='undefined') module.exports=I;
})();
