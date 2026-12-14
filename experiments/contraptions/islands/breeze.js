(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {basic,budget,skin,centre,speed,upright,tilt,dist,meter,hold,entered}=I.field;
  const register=(id,options)=>I.register('breeze',id,options);
  const field=(allow,limits)=>budget([...basic,...allow],{motors:0,boards:10,...limits});
  const ropes=[3.1,4.1,5.05],distance=[12,15,17.5],limits=[3.6,3.05,2.55],islands=[7.8,10.9,13.5];
  register('moor',{
    title:'系住云灯',tag:'浮力与绳长',view:[0,2.6,11.5],height:8.3,
    variants:['三层','四层','塔顶'],
    goal:l=>'星标从 1.5 格以下升到 '+ropes[l+1]+' 格高的灯框，保持 1 秒。至少有一件相连的零件留在地面。',
    tip:'气囊每立方格能托起 0.60 质量。软木梁每立方格只占 0.24。剩下的浮力能提起绳子另一头吗？',
    kit:field(['gas','slider'],{lift:2.5,mass:12}),
    build(e) {
      const h=ropes[e.level+1],timer=hold(e,1,'灯笼定位'),once=entered(e);
      const start=centre(e.main).y<=1.5,deck=e.floor(-9,9);
      e.mark('volume',[0,h,0],[3.5,0.58,3.1]);
      let anchored=false;
      return {
        check(){
          if (!e.main) return;
          once('invalid',!start,'星标起点超过 1.5 格','miss');
          const {x,y,z}=centre(e.main);
          const reached=Math.abs(x)<=1.75&&Math.abs(y-h)<=0.29&&Math.abs(z)<=1.55;
          anchored=e.touched(deck,true);
          once('arrive',reached,'进入灯框');
          once('lost',reached&&!anchored,'没有系在地面','miss');
          timer.test(start&&reached&&anchored);
        },
        meter:()=>timer.meter('系住云灯','高度 '+skin(centre(e.main).y)+' 格 · '+(anchored?'已接地':'未接地')),
        result:()=>({start,...timer.result()})
      };
    }
  });
  register('sail',{
    title:'一帆过湾',tag:'迎风面积',view:[7.5,0.7,25],seconds:8,
    variants:['短航','中航','长航'],
    goal:l=>'借向右的风，把星标送过 '+distance[l+1]+' 格的浮标线。船体仍要吃水，过线时倾斜不超过 35°。',
    tip:'风只推装帆的梁。帆太小推不动船，太高时会把船头按进水里。换低帆、加长船体或用压舱物试试。',
    kit:field(['sail'],{cloth:6,mass:10}),
    build(e) {
      const x=distance[e.level+1],once=entered(e);
      e.wind=[4,0,0];I.basin(e,-9,38,0,0,0,-5,16);
      for(const s of [-1,1]) e.item('buoy',[x,-0.35,s*3.2],[0.32,2.1,0.32],{fixed:true});
      e.mark('buoys',[x,0,0],[0.25,1.4,6.4]);
      let previous=centre(e.main).x;
      return {
        check(){
          if (!e.main) return;
          const p=centre(e.main);
          once('tilt',upright(e.main)<tilt(35),'船体倾斜超过 35°');
          once('flip',upright(e.main)<0,'船翻了','miss');
          if (previous<x&&p.x>=x) {
            if (Math.abs(p.z)<=3.2&&p.y>=-0.5&&upright(e.main)>=tilt(35)&&e.fleet().some(o=>o.wet>0.02)) {
              e.win('顺风抵岸');
            } else once('off',true,'未在浮标之间稳稳通过','miss');
          }
          previous=p.x;
        },
        meter:()=>dist('船体位置',centre(e.main).x,x,'倾斜 '+skin(Math.acos(Math.min(1,Math.max(-1,upright(e.main))))*180/Math.PI)+'°')
      };
    }
  });
  register('canopy',{
    title:'轻放玻璃箱',tag:'无动力缓降',view:[0,2.65,11],height:8.6,
    variants:['厚箱','薄箱','水晶'],
    goal:l=>'玻璃箱从 4.5 格以上出发，箱心进绿区后在 1 格以内停稳 0.5 秒。单步冲击不超过 '+limits[l+1]+' 格每秒。',
    tip:'货箱放在 X 和 Z 为 0 的位置，落在初始图纸上方。让帆面朝上兜住空气，或借气囊减轻下落时的负担。',
    kit:field(['sail','gas'],{cloth:8,lift:1.6,mass:6}),
    build(e) {
      const limit=limits[e.level+1],box=e.load(0,1,'glass');
      const start=centre(box).y>=4.5,once=entered(e),timer=hold(e,0.5,'缓降成功');
      e.floor(-12,12);e.mark('volume',[0,0.5,0],[4,1,4]);
      let prev=box.b.linvel(),peak=0,cracked=false;
      return {
        check(){
          if (!e.main||e.won!==null) return;
          const p=centre(box),v=box.b.linvel();
          const shock=Math.hypot(v.x-prev.x,v.y-prev.y+9.81*e.dt,v.z-prev.z);
          prev=v;peak=Math.max(peak,shock);
          once('invalid',!start,'货箱起点低于 4.5 格','miss');
          once('zone',start&&p.y<=1,'货箱降到 1 格内');
          if (shock>limit) {
            cracked=true;
            once('fail',true,'玻璃破裂 · 冲击 '+skin(shock),'crack');
          }
          timer.test(start&&!cracked&&p.y>=0&&p.y<=1&&Math.abs(p.x)<=2&&Math.abs(p.z)<=2&&speed(box)<0.45);
        },
        meter:()=>({...meter('最大冲击',skin(peak)+' / '+limit,peak/limit,'箱心高度 '+skin(centre(box).y)+' 格'),cracked}),
        result:()=>({start,cracked,shock:I.round(peak),...timer.result()})
      };
    }
  });
  register('airpost',{
    title:'顺风落岛',tag:'借风飞行',view:[5.3,2.4,24],height:11.4,seconds:9,
    variants:['近岛','中岛','远岛'],
    goal:l=>'风向右吹。越过海沟，让星标落在 '+islands[l+1]+' 格处的绿岛上并停稳 0.6 秒。岛宽 3.5 格，禁用电机和风扇。',
    tip:'气囊既会上浮也会被风推走。脱开以后，载荷仍然有水平速度。也可以用斜面吃风，试着滑翔。',
    kit:field(['gas','sail','release','timer','switch'],{lift:2.9,cloth:9,mass:7}),
    build(e) {
      const x=islands[e.level+1],timer=hold(e,0.6,'在岛上落脚'),once=entered(e);
      e.wind=[6,0,0];e.floor(-7,3);
      const pad=e.floor(x-1.75,x+1.75,0,0,5,'pad');
      e.mark('zone',[x,0,0],[3.5,0.04,5]);
      return {
        check(){
          if (!e.main) return;
          const p=centre(e.main),touch=e.touched(pad,true);
          once('leave',p.x>3,'越过海沟边缘');
          once('wet',p.y< -0.8,'落入海沟','miss');
          once('pad',touch,'搭上小岛');
          once('past',p.x>x+1.75,'越过小岛');
          timer.test(touch&&Math.abs(p.x-x)<=1.75&&Math.abs(p.z)<=2.5&&p.y>=0&&speed(e.main)<0.6);
        },
        meter:()=>timer.meter('在岛上停稳','星标 '+skin(centre(e.main).x)+' 格 · 离岛心 '+skin(Math.abs(centre(e.main).x-x))+' 格'),
        result:timer.result
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
