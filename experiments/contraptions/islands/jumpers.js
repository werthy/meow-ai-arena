(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {plan,hull,add,wheels,time}=I.plans,{part}=I;
  const shock=(a,b,p,travel,stiffness,damping)=>({kind:'shock',a,b,p,travel,stiffness,damping});
  add('skip','跳跳凳',['阻尼','',0,8,0.1],0,[3,1.5,0.2],d=>plan('跳跳凳',[
    part('主梁',[0,0.42,0],[1.6,0.26,1.2],'pine'),
    part('脚',[0,0.15,0],[1.55,0.28,1.35],'pine')
  ],[shock('脚','主梁',[0,0.29,0],1,84,d)]),
  '起跳和落地都要靠同一只脚。看它的脚底和横杆之间还差多少。');

  add('bow','点头蜡帽',['阻尼','',0,40,0.5],10,[22,20,17],d=>{
    const a=hull('点头蜡帽','pine',2.3,0.3,1.1,0,0.43);
    a.parts.push({...part('顶帽',[0,0.71,0],[1.28,0.26,1.18],'wax'),shape:'fall'});
    a.links.push(shock('主梁','顶帽',[0,0.58,0],2.35,7,d));
    return wheels(a,[-0.82,0.82],0.43,0.42,10);
  },'蜡帽能被门檐压下去。如果伸起来太慢，过门时很顺，敲钟时却够不到。');
  add('bow','折叠铃车',['抬臂延迟','秒',0,6,0.05],1.1,[3.3,2.8,2.6],t=>{
    const a=hull('折叠铃车','beech',2.55,0.62,1.35,0,0.49);
    a.parts.push(part('抬臂',[0.38,0.79,0.785],[2.1,0.21,0.22],'pine'));
    a.links.push({kind:'pin',a:'主梁',b:'抬臂',p:[-0.54,0.79,0.675],limits:[0,1.54],speed:2.55,control:time(t)});
    wheels(a,[-0.94,0.94],0.34,0.33,15);
    a.axles[1].speed=0;
    return a;
  },'用后轮驱动，前轮随动，把第二份动力留给抬臂。推到极限时车身也会晃。');

  add('pillow','风琴床',['阻尼','',0,40,0.5],0,[4,10,16],d=>{
    const a=hull('风琴床','beech',2,0.2,1.3);
    a.parts.push(part('托板',[0,0.29,0],[1.46,0.16,1.15],'cork'));
    a.links.push(shock('主梁','托板',[0,0.21,0],1.25,47,d));
    return a;
  },'接住以前先展开，接住以后再收拢。盯着第二次接触，看弹簧还有多少行程。');
  add('pillow','交叉弹簧床',['底端间距比','倍',0.6,1.5,0.01],1.45,[1.2,0.98,1.27],ratio=>{
    const a=hull('交叉弹簧床','beech',2.45,0.15,1.68);
    a.parts.push(part('软板',[0,0.98,0],[1.36,0.14,1.12],'cork'));
    // Six ordinary springs per corner. No preloaded guides and no rigid rails.
    for (let i=0;i<6;i++) for (const sx of [-1,1]) for (const sz of [-1,1]) {
      const x=sx*(0.33+0.07*(i%3))*1.36,z=sz*1.12*(0.32+0.03*i);
      a.links.push(I.rod('主梁','软板',[x*ratio*(i%2?-1:1),0.16,z*ratio*(i%3?-1:1)],[x,0.98-0.14/2,z],'spring'));
    }
    return a;
  },'全部用普通弹簧，斜拉抵抗侧滑。锚点太开时，有些弹簧会被先扯掉。试试把余下的留给玻璃箱。');

  const shoes=['wax','pine','beech','iron','cork','rubber'];
  add('brace','撑墙壁虎',['两脚材质','',0,5,1,shoes.map(k=>I.materials[k].label)],0,[2,1,5],n=>{
    const a=hull('撑墙壁虎','pine',5.7,0.25,0.9,-0.6,2.9);
    for (const s of [-1,1]) {
      const x=-0.6+s*5.7/2,name=s>0?'右脚':'左脚';
      a.parts.push(part(name,[x+s*0.23,2.9,0],[0.46,0.66,1.1],shoes[n]));
      a.links.push(shock('主梁',name,[x,2.9,0],1.55,22,5));
    }
    return a;
  },'贴住两面墙只是第一步。换脚垫还会改变整机重量和碰撞后的反弹。');
  add('brace','独脚板',['右脚刚度','',5,34,1],14,[12,22,34],k=>{
    const a=hull('独脚板','pine',5.7,0.25,0.84,-0.6,2.9);
    a.parts.push(part('右脚',[2.48,2.9,0],[0.46,0.61,1.04],'rubber'));
    a.links.push(shock('主梁','右脚',[2.25,2.9,0],2.8,k,8));
    return a;
  },'只往右伸一只脚。等它碰到右壁，左边的梁才会被推到另一侧。');
  if (typeof module!=='undefined') module.exports=I;
})();
