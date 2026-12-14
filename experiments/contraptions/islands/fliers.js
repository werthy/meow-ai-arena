(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,bolt}=I;
  const {add,hull,time,fan,wheels}=I.plans;
  const jet=(t,a=24)=>fan(hull('纸飞机','pine',2,0.4,1),20,a,[0,0.21,0],time(0,t));
  function wings(t,name,power,angle,span=0.95) {
    const d=hull(name,'pine',1.9,0.42,0.55,0,0.23);
    for (const sign of [-1,1]) {
      const id=sign<0?'远翼':'近翼',z=sign*(0.275+span/2);
      d.parts.push(part(id,[0,0.23,z],[0.8,0.2,span],'cork'));
      d.links.push(bolt('主梁',id,[0,0.23,sign*0.275]));
      fan(d,power,angle,[0,0.23,z],time(0,t),0,id);
    }
    return d;
  }
  const boost=['起飞时长','秒',0.2,0.95,0.01];
  add('hover','两段蜂鸟',boost,0.6,[0.5,0.65,0.8],t=>{
    const d=wings(t,'两段蜂鸟',8.435,0);
    for (let i=1;i<=2;i++) {
      const wing=d.parts[i],z=wing.at[2];
      d.fans[i-1].p=[0,0.15,z];
      fan(d,4.217,0,[0,0.32,z],time(t*2,2.4),0,wing.id);
    }
    return d;
  },'先用大风扇起飞，停转同样久，再开小风扇。悬停阶段的推力刚好接近整机重力。');
  add('land','落羽号',boost,0.42,[0.44,0.47,0.48],t=>wings(t,'落羽号',9.12,24),
    '落地那一下，最先超负荷的是两边的翼根。看看主梁留在台上多久。');
  add('land','纸飞机',boost,0.55,[0.44,0.47,0.48],t=>jet(t),
    '同样的起飞时间，质量和推力的比例越接近，轨迹越相似。单板没有翼根可断。');
  add('rings','穿林燕',boost,0.5,[0.5,0.48,0.49],t=>wings(t,'穿林燕',8.84,24,0.65),
    '留意过第二环时的翼尖。星标穿过去就算完成，机翼可以挂在圈边。');
  add('rings','纸飞机',['推力角','°',10,45,1],30,[24,24,24],(angle,l)=>jet(l===1?0.49:0.5,angle),
    '离开起点后，风扇何时停、机头朝哪里，会一起改变过圈高度。');
  add('drop','滑板邮车',['轮速','弧度/秒',6,24,1],14,[12,16,20],v=>{
    const d=wheels(hull('滑板邮车','wax',2.6,0.4,1.45,0,0.77),[-0.95,0.95],0.66,0.65,v);
    d.parts.push(part('背架',[-0.62,1.32,0],[0.3,0.7,1.2]));
    d.links.push(bolt('主梁','背架',[-0.62,0.97,0]));
    return fan(d,8,90,[0,0.71,0]);
  },'背架帮助货箱跟着加速。遇到矮墙，打滑的蜡板反倒帮它离开了车。');
  if (typeof module!=='undefined') module.exports=I;
})();
