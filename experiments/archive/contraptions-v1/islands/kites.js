(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,bolt}=I;
  const {hull,time,add}=I.plans;
  function rig(name,m,x,y,z,height,rig,shape) {
    const d=hull(name,m,x,y,z,0,height);
    d.parts[0].rig=rig;
    if (shape) d.parts[0].shape=shape;
    return d;
  }
  function lamp(name,rope) {
    const d=rig(name,'cork',2,0.64,1,rope?1.15:0.83,'gas');
    d.parts.push(part('锚',[0,0.26,0],[2,0.5,1],'iron'));
    return d;
  }
  add('moor','一线风筝',['绳子余量','格',0,4,0.05],2.2,[1.95,2.95,3.9],slack=>{
    const d=lamp('一线风筝',true);
    d.links.push({kind:'rope',a:'锚',b:'主梁',p:[0,0.51,0],q:[0,0.83,0],slack});
    return d;
  },'气囊往上扯，绳子绷直的时候会稍微伸长。把铁锚换成更轻的材料，看它是否跟着离地。');
  add('moor','空心升降杆',['自由行程','格',0.2,4,0.05],3.95,[2.3,3.3,3.95],travel=>{
    const d=lamp('空心升降杆',false);
    d.links.push({kind:'slider',a:'锚',b:'主梁',p:[0,0.51,0],speed:0,travel});
    return d;
  },'伸缩轨速度为零时可以自由滑动。气囊把轨道拉到头，不需要电机。');

  add('sail','独桅软木筏',['帆高','格',0.2,4,0.05],3,[0.5,1.1,1.65],h=>{
    const d=hull('独桅软木筏','cork',3,0.4,1.5,0,0.24);
    d.parts.push({...part('立帆',[0.24,0.44+h/2,0],[0.16,h,1.25],'pine'),rig:'sail'});
    d.links.push(bolt('主梁','立帆',[0.24,0.44,0]));
    return d;
  },'帆高 3 格时，风把船头按进了水里。降低帆面，或加长船体，看看哪里能稳住。');
  add('sail','双桅松木舟',['每面帆高','格',0.2,2.1,0.05],0.35,[0.5,0.8,1.2],h=>{
    const d=hull('双桅松木舟','pine',4.2,0.24,1.2,0,0.2);
    for (const s of [-1,1]) {
      const id=s===-1?'后帆':'前帆';
      d.parts.push({...part(id,[s*1.1,0.32+h/2,0],[0.14,h,1.4],'cork'),rig:'sail'});
      d.links.push(bolt('主梁',id,[s*1.1,0.32,0]));
    }
    return d;
  },'把一面高帆拆成前后两面矮帆。这个风场不算遮挡，后帆和前帆都能吃到风。');

  add('canopy','松木降落伞',['平帆宽度','格',0.4,5,0.1],1.2,[1.2,2,3.5],
    w=>rig('松木降落伞','pine',w,0.15,1.5,4.75,'sail'),
    '箱子压在帆上。横向加宽平帆，空气能托住更大的面积，落地时箱子受的冲击就小了。');
  add('canopy','软木气垫',['气囊宽度','格',0.4,2.8,0.05],2.2,[1.4,1.6,1.7],
    w=>rig('软木气垫','cork',w,0.43,1.3,4.7,'gas'),
    '气囊的浮力要连玻璃箱一起算。接近悬浮时可以轻轻落地，再宽一点，箱子可能从侧面滑下去。');

  add('airpost','顺风吊篮',['何时脱扣','秒',0,3,0.05],0.8,[1.2,1.5,1.75],n=>{
    const d=hull('顺风吊篮','pine',1.4,0.35,1,0,0.195);
    d.parts.push({...part('气囊',[0,0.97,0],[1.8,1.2,1],'cork'),rig:'gas'});
    d.links.push({...bolt('主梁','气囊',[0,0.37,0]),kind:'release',control:time(n)});
    return d;
  },'气囊托着吊篮上升。吊篮脱开以后靠惯性继续飞，气囊自己飘走。试试把脱扣提前 0.1 秒。');
  add('airpost','一块飞毯',['斜面高度','格',0.5,1.8,0.01],1.15,[1.2,1.3,1.36],
    h=>rig('一块飞毯','cork',2,h,1.4,4.6,'sail','fall'),
    '不装气囊，只用带帆的斜面。风垂直于帆面推它，薄端朝右时能先向上飘一点。落地后风还在吹。');
  if (typeof module!=='undefined') module.exports=I;
})();
