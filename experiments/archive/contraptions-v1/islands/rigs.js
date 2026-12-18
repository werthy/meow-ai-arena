(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,bolt,rod}=I;
  const {add,hull,time,when,wheels}=I.plans;
  add('plate','拖尾蜥蜴',['触地后脱扣','秒',0,2,0.05],1.5,[1.5,1.4,1.1],delay=>{
    const d=wheels(hull('拖尾蜥蜴','pine',2.6,0.36,1.2,0,0.62),[-0.9,0.9],0.51,0.50,9,time(0.45));
    d.parts.push(part('车尾',[-2.2,0.32,0],[1.8,0.6,1],'beech'));
    d.links.push({...bolt('主梁','车尾',[-1.3,0.54,0]),kind:'release',control:when('touch','车尾',delay)});
    return d;
  },'松扣时车尾已经在动，地砖越窄，留给它滑行的位置越少。把触发的感应梁换成主梁试试。');
  add('lift','双层升降机',['每段行程','格',0.5,2.8,0.05],1.85,[1.05,1.55,2.05],travel=>{
    const d=hull('双层升降机','beech',2.6,0.35,1.9,0.9);
    d.parts.push(part('轨台',[0.9,0.51,0],[0.7,0.3,0.7]),part('托盘',[0.9,0.78,0],[1.65,0.24,1.4]));
    for (const [a,b,y] of [['主梁','轨台',0.36],['轨台','托盘',0.66]]) {
      d.links.push({a,b,kind:'slider',p:[0.9,y,0],travel,speed:1.7,control:time(0.25)});
    }
    return d;
  },'两个滑轨都伸到极限时，托盘会先停下，箱子还会继续往上走。第二段可以等第一段伸完再开。');
  function frame() {
    const d=hull('吊篮','pine',1.8,0.32,1.2,0,0.24);
    for (const k of [-1,1]) d.parts.push(part(k<0?'左柱':'右柱',[1.55*k,2.36,0],[0.55,4.7,1.3],'beech'));
    d.parts.push(part('顶架',[0,4.91,0],[3.85,0.4,1.3],'pine'));
    for (const k of [-1,1]) d.links.push(bolt(k<0?'左柱':'右柱','顶架',[1.55*k,4.71,0]));
    return d;
  }
  add('well','一钩两绳',['收绳长度','格',1.8,3.85,0.05],2.75,[2.7,3.25,3.85],travel=>{
    const d=frame();d.name='一钩两绳';
    d.parts.push(part('吊钩',[0,0.88,0],[0.34,0.3,0.38],'beech'));
    for (const s of [-1,1]) {
      d.links.push({...rod('吊钩','主梁',[0,0.88,0],[s*0.7,0.4,0],'rope'),slack:0.02});
    }
    d.links.push({...rod('顶架','吊钩',[0,4.71,0],[0,0.88,0],'winch'),
      speed:1.15,travel,slack:0.12,control:when('touch','主梁',0.3)});
    return d;
  },'吊钩先空走一小段，两股绳子绷紧才一起抬篮子。把其中一股绳子的余量调大，看看哪边先离地。');
  add('well','双卷扬',['两边收绳','格',1.8,4,0.05],3.8,[2.55,3.15,3.75],travel=>{
    const d=frame();d.name='双卷扬';
    for (const k of [-1,1]) {
      d.links.push({...rod('顶架','主梁',[0.68*k,4.71,0],[0.68*k,0.4,0],'winch'),
        slack:0.15,speed:1.25,travel,control:when('touch','主梁',0.3)});
    }
    return d;
  },'两台卷扬各拉一端。只加快一侧，能让早到的一端先把篮子拉斜。');
  add('marble','木头半管',['出口高度','格',0.15,1.6,0.05],1,[0.25,0.4,0.55],h=>{
    const d=hull('木头半管','beech',6,0.28,1.1,-0.5);
    for (const [id,x,w,shape,y] of [['后坡',-1.75,3.5,'fall',3],['前坡',1.25,2.5,'rise',h]]) {
      d.parts.push({...part(id,[x,0.29+y/2,0],[w,y,1.1]),shape});
      d.links.push(bolt('主梁',id,[x,0.29,0]));
    }
    return d;
  },'前后坡都能被金球推开。即便栓接断了，木块还躺在原地，仍可能拼出一条路。');
  add('marble','橡胶跳板',['弹面高度','格',0.3,2.5,0.1],1.7,[0.7,0.9,1.1],h=>{
    const d=hull('橡胶跳板','pine',4.5,1.2,1.15,-1);
    d.parts.push({...part('弹板',[-1,1.21+h/2,0],[4.5,h,1.15],'rubber'),shape:'fall'});
    d.links.push(bolt('主梁','弹板',[-1,1.21,0]));
    return d;
  },'把相同的弹板换成木板再跑一次。第一下反弹就会决定后面的落点。');
  if (typeof module!=='undefined') module.exports=I;
})();
