// Independent goals based on contact, occlusion and position. Even detached
// beams may operate the lights and brake. No judge inspects the transmission.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {basic,budget,centre,upright,meter,skin,entered,dist}=I.field;
  const register=(id,options)=>I.register('loom',id,options);
  const kit=(limits,extra=[])=>budget([...basic,'belt',...extra],{motors:1,belts:2,boards:8,mass:19,...limits});
  function eye(e,name,x,y) {
    const point={x,y,z:0.78};
    const beams=e.all.filter(o=>o.own&&o.part);
    e.mark('eye',[x,y,point.z],[0.18,0.18,0.18],{name});
    return ()=>beams.some(o=>o.c.containsPoint(point));
  }
  const heights=[2.01,2.18,2.31];
  register('duet',{
    title:'双针报时',tag:'两点同亮',view:[-0.5,1.55,7.7],height:4.55,angle:0.08,
    variants:['低光点','中光点','高光点'],kit:kit({height:2.5}),
    goal:l=>'让梁板同时遮住两个光点 0.05 秒，累计三次。每次前要一起离开 0.1 秒。光点高 '+heights[l+1]+' 格，只有一台电机。',
    tip:'感应的是两个小圆心，X 为 −1.92 和 0.92，Z 同为 0.78。可以一边一根针，也可以用同一根针扫过两个点。',
    build(e) {
      e.floor(-12,12);
      const y=heights[e.level+1],a=eye(e,'left',-1.92,y),b=eye(e,'right',0.92,y);
      let left=a(),right=b(),lit=0,clear=0,ready=false,count=0,best=0;
      return {
        check() {
          left=a();right=b();
          clear=!left&&!right?clear+1:0;
          if (clear>=18) ready=true;
          lit=left&&right?lit+1:0;best=Math.max(best,lit);
          if (ready&&lit>=9) {
            ready=false;count++;
            e.event('point','两点同亮 · 第 '+count+' 次');
            if (count===3) e.win('合拍三次');
          }
        },
        meter:()=>({...meter('双针合拍',count+' / 3 次',count/3,
          !ready?'等两点都松开':lit?'一起遮住 '+skin(lit/e.rate)+' 秒':'等待合拍'),lamps:{left,right}}),
        result:()=>({count,best})
      };
    }
  });
  const bells=[2.34,2.58,2.78];
  register('weight',{
    title:'秤砣敲钟',tag:'无电抬臂',view:[-0.45,1.65,7.6],height:4.6,angle:0.11,seconds:5,
    variants:['矮钟','铜钟','高钟'],kit:kit({height:1.7,motors:0}),
    goal:l=>'不用任何电机，碰到钟底高 '+bells[l+1]+' 格的金钟。装配时整机最高 1.7 格，铃在 X = 1.01，Z = 0.76。',
    tip:'向下转动的一边，可以带动另一边向上。配重太长时，哪一端先碰到东西？',
    build(e) {
      const floor=e.floor(-12,12),y=bells[e.level+1],once=entered(e);
      const bell=e.item('chime',[1.01,y+0.28,0.76],[0.54,0.56,0.68],{fixed:true,style:'single'});
      const arms=e.all.filter(o=>o.own&&o!==e.main);
      let touch=false,ground=null,high=0;
      return {
        check() {
          for (const o of arms) high=Math.max(high,centre(o).y);
          if (!ground&&arms.some(o=>e.contact(floor,o))) {
            ground=e.index;once('floor',true,'星标以外的部件触地');
          }
          if (e.touched(bell)) {touch=true;e.win('敲响金钟')}
        },
        meter:()=>meter('金钟',touch?'已敲响':'等待敲响',touch?1:Math.min(0.96,high/y),
          '其他部件中心最高 '+skin(high)+' 格'),
        result:()=>({touch,ground,armHeight:I.round(high)})
      };
    }
  });
  register('slip',{
    title:'一停一转',tag:'压住挡块',view:[-0.53,1.38,7.2],height:4.22,angle:0.06,seconds:9,
    variants:['两次','三次','四次'],kit:kit({height:1.7}),
    goal:l=>'碰着右边红挡块的同时，让梁板扫过左光点 '+(3+l)+' 次。每次前要离开光点至少 0.1 秒。只有一台电机。',
    tip:'光点在 (−1.92, 1.91, 0.78)。红块要在遮住光点的瞬间有接触。皮带绷得太紧，一头被卡住，另一头也可能停下。',
    build(e) {
      e.floor(-12,12);
      const target=3+e.level,a=eye(e,'left',-1.92,1.91),once=entered(e);
      const stop=e.item('brakePad',[0.4,1.93,0.77],[0.31,0.35,0.82],{fixed:true});
      e.mark('signal',[0.4,2.43,0.77],[0,0,0],{name:'pad',text:'挡块'});
      let held=false,left=false,clear=0,count=0,cycles=0,contact=0;
      return {
        check() {
          held=e.touched(stop);
          once('pad',held,'碰到红挡块');
          if (held) contact++;
          left=a();
          if (!left) {clear++;return}
          if (clear>=18) {
            cycles++;
            if (held) {
              count++;
              e.event('point','接触时扫过光点 · '+count+' 次');
              if (count===target) e.win('压着挡块完成报时');
            } else once('empty',true,'扫过时没有压住挡块');
          }
          clear=0;
        },
        meter:()=>({...meter('有效报时',count+' / '+target+' 次',count/target,
          (held?'压着挡块':'未碰挡块')+' · 共扫过 '+cycles+' 次'),lamps:{left,pad:held}}),
        result:()=>({count,cycles,contact})
      };
    }
  });
  const ridges=[0.04,0.12,0.23];
  register('gait',{
    title:'木脚过枕木',tag:'一机四足',view:[3.9,1.18,18.1],height:5.8,angle:0.19,seconds:9,
    variants:['薄条','枕木','高坎'],kit:kit({belts:4,boards:10,height:1.7},['timer','switch','rhythm','release']),
    goal:l=>'不用轮子和风扇，只给一台电机。越过三根高 '+ridges[l+1]+' 格的枕木，让星标朝上越过 9.5 格。',
    tip:'星标进入终点区时要在地面以上、左右不偏出 2.5 格，倾斜小于约 56.6°。试着让脚错开落地，或一起拍地。',
    build(e) {
      e.floor(-8,35);
      const h=ridges[e.level+1];
      const planks=[3.75,6,8.25].map(x=>e.item('sleeper',[x,h*0.5,0],[0.46,h,6],{fixed:true}));
      e.mark('finish',[9.5,0,0],[0.36,2.7,5]);
      const once=entered(e);
      let best=-5;
      return {
        check() {
          const p=centre(e.main);
          planks.forEach((o,i)=>once(i,e.touched(o),'踩到第 '+(i+1)+' 根枕木'));
          const clear=Math.abs(p.z)<=2.5&&upright(e.main)>0.55&&p.y>0.05;
          if (clear) best=Math.max(best,p.x);
          once('tip',upright(e.main)<0,'星标翻面');
          if (clear&&p.x>=9.5) e.win('越过三根枕木');
        },
        meter:()=>dist('星标位置',centre(e.main).x,9.5,'横向偏移 '+skin(centre(e.main).z)+' 格'),
        result:()=>({best:best>-5?I.round(best):null})
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
