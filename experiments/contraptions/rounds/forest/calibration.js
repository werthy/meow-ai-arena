// Organizer-only feasibility rigs. Neither this module nor its outputs go to contestants.
(function(){
  'use strict';
  function truck(high=false){
    const h=high ? .74 : .54,mid=high?1.015:.915;
    const design={name:high?'高栏铲车':'短栏铲车',parts:[
      {id:'base',at:[-.15,.43,0],size:[2.3,.43,2.82],material:'pine'},
      {id:'fork',at:[1.9,.126,0],size:[1.8,.24,2.75],material:'wax',shape:'fall'},
      {id:'rear',at:[-1.22,mid,0],size:[.16,h,2.52],material:'pine'},
      {id:'L',at:[-.15,mid,-1.34],size:[2.3,h,.14],material:'pine'},
      {id:'R',at:[-.15,mid,1.34],size:[2.3,h,.14],material:'pine'}
    ],links:[
      {kind:'pin',a:'base',b:'fork',p:[1,.246,0],speed:2.8,limits:[0,1.05]},
      {kind:'bolt',a:'base',b:'rear',p:[-1.22,.645,0]},
      {kind:'bolt',a:'base',b:'L',p:[-.15,.645,-1.34]},
      {kind:'bolt',a:'base',b:'R',p:[-.15,.645,1.34]}
    ],axles:[-.8,.5].map(x=>({on:'base',at:[x,.45],radius:.45,speed:23})),
      fans:[{on:'base',p:[-.15,.43,0],angle:90,power:28}]};
    const route=[[35,-44],[45,-34],[54,-32],[61,-22],[61,-7],[63.5,0],[74,0],[81,0],[99,0],
      [61,-7],[61,-18],[54,-31],[44,-35],[36,-44],[30,-52]];
    const script=`// 路点控制，先按弯道减速
let err=wrap(atan2(dz,dx)-heading)
let turn=clamp(1.25*err-0.25*turnRate,-1,1)
let target=4.85*max(0,1-abs(err)*.86)
let g=clamp(target/10.35+(target-speed)*0.3,-.85,1)
let load=logX-x

// 撞树后先制动，等木头落定，再前冲收铲
if(phase>0){m0=m0+dt}
if(m0>1.55&&load<2.65){m1=1}
left=phase==0?0.4:m0<1.55?(vx>0.1?-0.8:0):m1==0?0.78:0
right=left
joint0=m1>0?1:0
if(phase>=2){
  left=g+turn
  right=g-turn
  if(dist<6.7&&point<last){point=point+1}
}

// 放下铲板，急刹让货物向前滚入船舱
if(phase==3){
  if(x>88){m2=1}
  if(m2>0){joint0=-1;left=.5;right=left}
  if(x>91){m2=2}
  if(m2==2){left=vx>0?-.96:0;right=left}
}

// 倒出栈桥，回头上山
if(phase==4&&m3==0){
  point=9
  turn=clamp(.25*z-heading-.19*turnRate,-.6,.6)
  left=-.53+turn
  right=-.53-turn
  if(x<69){m3=1}
}
if(phase>=4&&point==last&&dist<4.2){left=speed>.4?-.8:0;right=left}
fan0=phase==4&&z< -27&&point<last?clamp(pitch+.3*(4-speed),0,1):0`;
    return {design,script,route,plan:'主办方校准。用蜡板铲起落地原木，把铲板竖作前挡门。空车上山时开启助推。'};
  }
  truck.aim=function(){
    const a=truck(true);
    a.design.name='寻树铲车';
    a.script+=`
if(phase==0&&m4==0){
  err=wrap(atan2(treeZ+0.8-z,treeX-x)-heading)
  turn=clamp(7*err-0.27*turnRate,-.65,.65)
  left=turn
  right=-turn
  if(abs(err)<.018&&abs(turnRate)<.18){m4=1}
}`;
    return a;
  };
  // Split the left edge from the scoop. A short passive pivot lets its
  // projecting chain shoe follow the ground while the main wedge tips up.
  truck.saw=function(){
    const a=truck(true),d=a.design;
    d.name='侧锯铲车';
    Object.assign(d.parts[1],{at:[1.84,.126,.2875],size:[1.68,.24,2.175]});
    d.parts.push({id:'chain',at:[1.9,.078,-1.085],size:[1.8,.14,.57],material:'wax'});
    d.links.push({kind:'pin',a:'fork',b:'chain',speed:0,limits:[-.03,.03],p:[1.92,.08,-.8]});
    a.saw='chain';
    a.script=a.script.replace('撞树后','锯断后').replace('0.4:m0','0.119:m0');
    a.plan='主办方校准。左侧锯座比主铲多伸出 12 厘米，低速贴住树根。断根之后抬起整套铲斗。';
    return a;
  };
  if(typeof module!=='undefined')module.exports=truck;
  else Bay.calibration=truck;
})();
