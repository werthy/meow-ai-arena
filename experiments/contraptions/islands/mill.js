(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {machine,basic,control,budget,skin,centre,speed,range,meter,dist,hold,entered}=I.field;
  const register=(id,opts)=>I.register('mill',id,opts);
  register('plate',{
    title:'留一件再走',tag:'压板门',view:[3,1.45,16.8],seconds:9,
    variants:['宽压板','半块砖','小开关'],
    goal:'压住起点后方的橙色地砖让闸门升起。星标过 8 格线的那一刻，地砖上还要有你的零件。残骸也有效。',
    tip:'开关认的是接触。试试把一块梁留在原地，或者让车和它之间的连接变得很长。',
    kit:budget([...machine,'axle'],{boards:12,wheels:4,height:2.5}),
    build(e) {
      const x=-2.55,w=1.6-e.level*0.65,gateX=4.5,finish=8;
      e.floor(-8,x-w/2);e.floor(x+w/2,25);
      const plate=e.floor(x-w/2,x+w/2,0,0,12,'plate');
      const gate=e.item('gate',[gateX,2,0],[0.45,4,12],{kinematic:true});
      e.mark('finish',[finish,0,0],[0.3,2.2,9]);
      const once=entered(e);
      let open=0,down=false,passed=false,prev=centre(e.main).x;
      return {
        before() {
          open=Math.min(2.9,Math.max(0,open+(down?2.8:-4.2)*e.dt));
          gate.b.setNextKinematicTranslation({x:gateX,y:2+open,z:0});
        },
        check() {
          const p=centre(e.main);
          const on=e.touched(plate);
          once('pressed',on,'压板点亮');
          once('off',down&&!on,'压板松开');
          down=on;
          if (prev<gateX&&p.x>=gateX&&p.y>0&&p.y<open&&Math.abs(p.z)<6) {
            once('gate',true,'星标穿门');
            passed=true;
          }
          if (passed&&prev<finish&&p.x>=finish&&Math.abs(p.z)<=4.5&&p.y>0) {
            if (down) e.win('出门，地砖仍亮着');
            else once('miss',true,'过线时压板已松开','miss');
          }
          prev=p.x;
        },
        meter:()=>({...dist('星标位置',centre(e.main).x,finish,(down?'已压住':'已松开')+' · 门高 '+skin(open)),down}),
        result:()=>({passed,down})
      };
    }
  });
  const liftHeight=n=>[3.3,4.3,5.3][n+1];
  register('lift',{
    title:'高架入库',tag:'伸缩轨',view:[0.55,3.15,11.8],seconds:8,
    variants:['二层','三层','四层'],
    goal:n=>'开局机械限高 1.5 格。把货箱中心托进 '+liftHeight(n)+' 格高的库位，在里面慢速停留 0.9 秒。货箱不能离开托架。',
    tip:'多段伸缩轨可以串接。末端停得太急，箱子会离开平台。',
    kit:budget(machine,{height:1.5,boards:10,motors:3,mass:15}),
    build(e) {
      const x=0.9,h=liftHeight(e.level);
      e.floor(-7,8);
      const box=e.load(x,1.6);
      e.mark('volume',[x,h,0],[2.4,0.8,2.4]);
      const clock=hold(e,0.9,'高架存货完成'),once=entered(e);
      return {
        check(){
          const p=centre(box);
          const inside=Math.abs(p.x-x)<=1.2&&Math.abs(p.z)<=1.2&&Math.abs(p.y-h)<=0.4;
          once('in',inside,'货箱进入库位');
          once('out',p.y>h+0.4,'超过库位上沿');
          clock.test(inside&&speed(box)<0.45&&e.touched(box));
        },
        meter:()=>clock.meter('在库位停稳','箱心高度 '+skin(centre(box).y)+' / '+h+' 格'),
        result:clock.result
      };
    }
  });
  register('well',{
    title:'井口吊篮',tag:'卷扬',view:[0,2.35,10],seconds:9,
    variants:['低窗','中窗','高窗'],
    goal:n=>'先让带星标的梁碰地，再把星标升到 '+(3.3+n*0.6).toFixed(1)+' 格高的窗里，保持 0.6 秒。这里没有伸缩轨和风扇。',
    tip:'绳子只能拉。卷扬的挂点离重心太远，吊篮会像钟摆一样荡出去。',
    kit:budget([...basic,...control,'winch'],{boards:12,motors:4,mass:24}),
    build(e) {
      const h=3.3+e.level*0.6;
      const floor=e.floor(-7,7);
      e.mark('volume',[0,h,0],[2,0.84,2]);
      const clock=hold(e,0.6,'吊篮就位'),once=entered(e);
      let armed=false;
      return {
        check(){
          if (!e.main) return;
          if (e.contact(e.main,floor)) {once('start',true,'星标梁已碰地');armed=true}
          const p=centre(e.main);
          const inBox=Math.max(Math.abs(p.x),Math.abs(p.z))<=1&&Math.abs(p.y-h)<=0.42;
          once('up',inBox&&armed,'到达窗口');
          clock.test(armed&&inBox&&speed(e.main)<0.65);
        },
        meter:()=>clock.meter('吊篮停稳',(armed?'已触地':'待触地')+' · 高度 '+skin(centre(e.main).y)),
        result:()=>({...clock.result(),armed})
      };
    }
  });
  register('marble',{
    title:'弹珠收纳',tag:'无动力',view:[0.95,2.55,15],seconds:7,
    variants:['近盒','中盒','远盒'],
    goal:'不用任何动力。引导金球进右边的收纳盒，接触盒底并缓下来，保持 0.5 秒。允许弹簧、转轴和绳子。',
    tip:'斜面决定离开时的方向，材料决定碰上去弹多少。也可以搭一组会倒下的机关。',
    kit:budget(basic,{boards:14,motors:0,mass:30}),
    build(e) {
      const x=5.15+e.level*0.85,w=2.6;
      e.floor(-8,2.9);
      const ball=e.item('orb',[-2.35,6.45,0],[0.78,0.78,0.78],{density:2.2,rebound:0.22,friction:0.65});
      const bin=e.floor(x-w/2,x+w/2,-0.85,0,3.8,'pad');
      for (const s of [-1,1]) {
        e.item('bin',[x+s*(w/2+0.08),-0.2,0],[0.16,1.3,4.12],{fixed:true});
        e.item('bin',[x,-0.2,s*1.98],[w,1.3,0.16],{fixed:true});
      }
      const clock=hold(e,0.5,'金球收好了'),once=entered(e);
      return {
        check(){
          const p=centre(ball);
          once('hit',e.touched(ball),'金球碰到机器');
          once('bin',e.contact(ball,bin),'落到盒底');
          once('lost',p.y<-1.5,'掉到盒外','miss');
          clock.test(Math.abs(p.x-x)<w/2&&Math.abs(p.z)<1.9&&e.contact(ball,bin)&&speed(ball)<0.7);
        },
        meter:()=>clock.meter('金球停稳','距盒心 '+skin(Math.abs(centre(ball).x-x))+' 格'),
        result:clock.result
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
