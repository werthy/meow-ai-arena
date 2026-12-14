// Elasticity can do useful work without a clock. No puzzle requires
// a specific part, a prescribed number of breaks or an intact machine.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {basic,budget,skin,centre,speed,meter,hold,entered}=I.field;
  const kit=(limits,tools=[])=>budget([...basic,'shock',...tools],{motors:0,boards:9,mass:12,energy:48,...limits});
  const register=(id,options)=>I.register('garden',id,options);
  const sign=(e,name,x,y,text)=>e.mark('signal',[x,y,0],[0,0,0],{name,text});
  const heights=[0.65,1.2,1.85];
  register('skip',{
    title:'跳过横杆',tag:'无电起跳',view:[0,1.95,12.5],height:7.2,angle:0.14,seconds:5,
    variants:['矮栏','中栏','高栏'],kit:kit({height:0.96,energy:48}),
    goal:l=>'一根高 '+heights[l+1]+' 格的横杆从右侧扫过。让星标在绿框上空越过杆顶，随后在框里落稳 0.5 秒。全程禁用电机。',
    tip:'杆在 0.68 秒经过正中央。小心脚底被带走。落稳时星标离地不超过 1.8 格，速度低于 0.5 格/秒。',
    build(e) {
      const h=heights[e.level+1],x=5.44,once=entered(e),timer=hold(e,0.5,'起跳后落稳');
      const road=e.floor(-11,11);
      const rail=e.item('sweep',[x,h/2,0],[0.23,h,7.2],{kinematic:true,friction:0.33});
      e.mark('zone',[0,0,0],[4,0.025,4]);
      let previous=centre(e.main).x-x,passed=false,miss=false,at=null;
      return {
        before(){
          rail.b.setNextKinematicTranslation({x:Math.max(-8,x-8*e.time),y:h/2,z:0});
        },
        check(){
          if (!e.main) return;
          const p=centre(e.main),bar=centre(rail),diff=p.x-bar.x;
          const inside=Math.abs(p.x)<=2&&Math.abs(p.z)<=2;
          once('hit',e.touched(rail),'横杆擦到机器');
          if (previous<0&&diff>=0&&!miss&&!passed) {
            at=I.round(p.y);
            passed=inside&&p.y>h&&!e.contact(rail,e.main);
            miss=!passed;
            e.event(passed?'point':'miss',passed?'星标越过横杆':'错过横杆');
          }
          previous=diff;
          timer.test(passed&&bar.x<-2.15&&inside&&p.y<=1.8&&e.touched(road,true)&&speed(e.main)<0.5);
        },
        meter(){
          const p=centre(e.main);
          return passed?timer.meter('落地站稳','星标高度 '+skin(p.y)+' 格'):
            meter(miss?'错过横杆':'横杆位置',skin(centre(rail).x)+' 格',(x-centre(rail).x)/x,
              '星标高度 '+skin(p.y)+' 格 · 栏高 '+h+' 格');
        },
        result:()=>({passed,at,...timer.result()})
      };
    }
  });
  const gates=[1.78,1.6,1.42];
  register('bow',{
    title:'低头再敲钟',tag:'收拢与展开',view:[5.45,1.55,17.9],angle:0.13,seconds:8,
    variants:['宽门','矮门','窄缝'],kit:kit({motors:2,energy:24,height:1.12},['axle','steer','timer','switch','release']),
    goal:l=>'让星标中心先穿过 '+gates[l+1]+' 格高的门洞，再用任意自造零件碰到右边的金钟。钟底离地 2.05 格。',
    tip:'门前太早抬头会顶住入口。开口上方有檐，先想想怎么把伸出的部分压回去，再考虑什么时候弹起。',
    build(e) {
      const h=gates[e.level+1],once=entered(e);
      e.floor(-10,32);
      const roof=e.item('gate',[4.15,h+1.1,0],[2.1,2.2,6],{fixed:true});
      const bell=e.item('chime',[11,2.43,0],[0.64,0.76,4.4],{fixed:true});
      sign(e,'passed',4.15,h+2.28,'门高 '+h+' 格');
      sign(e,'bell',11,3.45,'金钟');
      let prev=centre(e.main).x,passed=false,contact=false,touch=false;
      return {
        check(){
          const p=centre(e.main);
          if (e.touched(roof)) {contact=true;once('roof',true,'碰到门檐')}
          if (prev<4.15&&p.x>=4.15&&p.y>=0&&p.y<h&&Math.abs(p.z)<3) {
            passed=true;once('cross',true,'星标穿过门洞');
          }
          prev=p.x;
          if (passed&&e.touched(bell)) {touch=true;e.win('敲响金钟')}
        },
        meter:()=>({...meter(passed?'碰响金钟':'穿过门洞',skin(centre(e.main).x)+' 格',
          touch?1:centre(e.main).x/11,'星标高度 '+skin(centre(e.main).y)+' 格'),lamps:{passed,bell:touch}}),
        result:()=>({passed,contact,touch})
      };
    }
  });
  const drops=[4.7,6,7.3];
  register('pillow',{
    title:'接住玻璃箱',tag:'落下缓冲',view:[0,2.85,13],height:9.5,angle:0.15,seconds:6,
    variants:['低架','高架','塔顶'],kit:kit({height:1.05,energy:48}),
    goal:l=>'玻璃箱从 '+drops[l+1]+' 格高处落下，冲击不能超过 2.4。把箱心托在 1 至 2.5 格高的绿框内，低速保持 0.6 秒。',
    tip:'箱速要低于 0.5 格/秒，冲击看每一步扣除重力后的速度突变。托盘太重容易撞碎玻璃，太软又可能一压到底。',
    build(e) {
      const y=drops[e.level+1],once=entered(e),timer=hold(e,0.6,'玻璃箱安全落座');
      e.floor(-10,10);
      const box=e.item('glass',[0,y,0],[1,0.9,1],{density:1});
      e.mark('volume',[0,1.75,0],[3.8,1.5,3.8]);
      let prev=box.b.linvel(),peak=0,cracked=false;
      return {
        check(){
          if (e.won!==null) return;
          const p=centre(box),v=box.b.linvel(),touch=e.touched(box);
          peak=Math.max(peak,Math.hypot(v.x-prev.x,v.y-prev.y+9.81*e.dt,v.z-prev.z));
          prev=v;
          once('seat',touch,'托盘接到箱子');
          if (peak>2.4) {
            cracked=true;once('crack',true,'玻璃破裂 · 冲击 '+skin(peak),'crack');
          }
          timer.test(!cracked&&touch&&p.y>=1&&p.y<=2.5&&Math.abs(p.x)<=1.9&&Math.abs(p.z)<=1.9&&speed(box)<0.5);
        },
        meter:()=>({...timer.meter(cracked?'玻璃已碎':'平稳托住','冲击 '+skin(peak)+' / 2.4 · 高 '+skin(centre(box).y)+' 格'),
          cracked,shock:peak}),
        result:()=>({cracked,shock:I.round(peak),...timer.result()})
      };
    }
  });
  const pits=[7.2,7.9,8.6];
  register('brace',{
    title:'悬在井壁间',tag:'摩擦支撑',view:[-0.6,1.25,14],angle:0.1,height:8.8,seconds:5,
    variants:['小井','中井','宽井'],kit:kit({energy:135,height:3.8,mass:16}),
    goal:l=>'两面井壁相隔 '+pits[l+1]+' 格，脚下悬空。用与星标相连的部分同时顶住两壁。星标留在白线以上，低速保持 1.5 秒。',
    tip:'白线在 0.5 格高，星标速度要低于 0.35 格/秒。看脚垫先滑落还是先撑住。注意软木、蜡板和橡胶的摩擦。',
    build(e) {
      const w=pits[e.level+1],once=entered(e),timer=hold(e,1.5,'稳稳挂在井里');
      const [left,right]=[-1,1].map(s=>{
        const x=-0.6+s*(w/2+0.36);
        sign(e,s<0?'west':'east',x,4.4,s<0?'左壁':'右壁');
        return e.item('cliff',[x,0,0],[0.72,11,6.5],{fixed:true,friction:0.65});
      });
      e.floor(-10,10,-5.5,0,8);
      e.mark('ropeLine',[-0.6,0.5,0],[w,0,5]);
      let west=false,east=false;
      return {
        check(){
          if (!e.main) return;
          const p=centre(e.main);
          west=e.touched(left,true);east=e.touched(right,true);
          once('left',west,'抵住左壁');once('right',east,'抵住右壁');
          once('both',west&&east,'同时抵住两壁');
          once('low',p.y<0.5,'滑到白线下方');
          timer.test(p.y>=0.5&&speed(e.main)<0.35&&west&&east);
        },
        meter:()=>({...timer.meter('顶住井壁','星标高 '+skin(centre(e.main).y)+' 格 · 速度 '+skin(speed(e.main))),
          lamps:{west,east}}),
        result:timer.result
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
