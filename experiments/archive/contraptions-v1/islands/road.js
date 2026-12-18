(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {machine,budget,skin,centre,range,dist,meter,entered}=I.field;
  const register=(id,opts)=>I.register('road',id,opts);
  const drive=budget([...machine,'axle','steer'],{mass:26,motors:6});
  const mark=(e,x,height=0)=>e.mark('finish',[x,height,0],[0.25,2.25,8]);

  register('turn',{
    title:'转过街角',tag:'差速转向',view:[4.7,0.9,18],angle:0.88,focusZ:1.55,
    variants:['外弯','中弯','内弯'],
    goal:'让星标先穿过白门，再朝近侧转弯，从两根红柱中间过线。切换俯视，检查前进方向。',
    tip:'轮对可以单独设置远侧轮速。前后轴都很抓地时，轮子反而会抵抗转弯。',
    kit:drive,
    build(e) {
      const x=[9.25,6.7,4.65][e.level+1],z=4.2,w=3.65,entry=3.5;
      const floor=e.floor(-6,17,0,2,17);
      for (const sign of [-1,1]) {
        e.item('post',[entry,0.9,sign*2.1],[0.28,1.8,0.28],{fixed:true,style:'white'});
        e.item('post',[x+sign*w/2,0.9,z],[0.28,1.8,0.28],{fixed:true,style:'red'});
      }
      e.mark('line',[entry,0.021,0],[0.25,0.02,4.2]);
      e.mark('line',[x,0.021,z],[w,0.02,0.25]);
      e.mark('curve',[x,0.04,z],[entry,0,0]);
      const once=entered(e);
      let prev=centre(e.main),entryOK=false;
      return {
        check(){
          const p=centre(e.main);
          if (prev.x<entry&&p.x>=entry&&Math.abs(p.z)<2.1) {
            entryOK=true;once('in',true,'穿过白门');
          }
          if (entryOK&&prev.z<z&&p.z>=z) {
            if (Math.abs(p.x-x)<w/2&&e.touched(floor,true)) e.win('转弯完成');
            else once('wide',true,'错过红门','miss');
          }
          prev=p;
        },
        meter:()=>meter('通过门柱',entryOK?'白门已过':'先过白门',entryOK?0.5+centre(e.main).z/z*0.5:centre(e.main).x/entry/2,
          '星标 X '+skin(centre(e.main).x)+' · Z '+skin(centre(e.main).z)),
        result:()=>({entryOK})
      };
    }
  });
  register('ferry',{
    title:'赶上升降桥',tag:'时机',view:[5.2,0.6,19],seconds:10,
    variants:['慢桥','标准桥','快桥'],
    goal:'让星标相连的部分搭上往复升降桥，再把星标送到右岸 12 格线外并落地。只在空中飞过不算。',
    tip:'升降桥的边也会撞人。可以等桥升到合适的位置再发动，也可以把车造长一点。',
    kit:drive,
    build(e) {
      const high=1.25,finish=12,period=5-e.level*0.9;
      e.floor(-8,3.3);
      const platform=t=>-0.52+2.08*Math.sin((t-2.2)*Math.PI*2/period);
      const bridge=e.item('bridge',[6,platform(0)-0.25,0],[5.3,0.5,8],{kinematic:true});
      const shore=e.floor(8.7,34,high);
      mark(e,finish,high);
      let rode=false;
      const once=entered(e);
      return {
        before(){bridge.b.setNextKinematicTranslation({x:6,y:platform(e.time)-0.25,z:0})},
        check(){
          if (e.touched(bridge,true)) {rode=true;once('ride',true,'碰到升降桥')}
          const p=centre(e.main);
          if (rode&&p.x>8.7&&e.touched(shore,true)) {
            once('land',true,'接触右岸');
            if (p.x>=finish&&p.y>high&&Math.abs(p.z)<=4) e.win('抵达右岸');
          }
          once('pit',p.y<-3,'跌落桥下','miss');
        },
        meter:()=>dist('星标位置',centre(e.main).x,finish,'桥面高度 '+skin(platform(e.time))+' 格'),
        result:()=>({rode})
      };
    }
  });
  register('feet',{
    title:'不准装轮子',tag:'步态',view:[5.5,1.55,19],seconds:10,
    variants:['浅坎','枕木','高坎'],
    goal:'星标过 11 格线，随后能在终点地板上借到力。这里没有轮子和风扇。断掉的腿可以垫路。',
    tip:'看脚落地时有没有向前蹬，再看横木掉了以后还剩什么在转。速度大不一定走得快。',
    kit:budget(machine,{boards:18,motors:6,mass:26}),
    build(e) {
      const h=0.27+0.12*e.level,x=11,once=entered(e);
      e.floor(-8,10.2);
      const last=e.floor(10.2,34);
      const steps=[3.7,6.2,8.5].map((t,i)=>{
        const top=h*[0.75,1,1.2][i];
        return e.item('step',[t,top/2,0],[0.66,top,12],{fixed:true});
      });
      mark(e,x);
      return {
        check(){
          const p=centre(e.main);
          steps.forEach((o,i)=>once('at'+i,p.x>=o.at[0]+0.33,'越过第 '+(i+1)+' 道枕木'));
          if (p.x>=x&&Math.abs(p.z)<=4&&p.y>0&&e.touched(last,true)) e.win('无轮抵达');
        },
        meter:()=>dist('星标位置',centre(e.main).x,x,'最高枕木 '+skin(h*1.2)+' 格')
      };
    }
  });
  const tolerance=n=>[3.6,2.7,1.8][n+1];
  register('glass',{
    title:'玻璃快递',tag:'缓冲',view:[5,0.2,19],seconds:9,
    variants:['厚玻璃','薄玻璃','水晶'],
    goal:n=>'驮着玻璃箱越过落差，箱心到 11 格并接触机器。箱子任一步的碰撞速度变化不能超过 '+tolerance(n)+' 格每秒。机器损坏不影响签收。',
    tip:'用长轴距、软连接或更多支点分摊落差。冲击读数只追踪箱子，重力已扣除。',
    kit:drive,
    build(e) {
      const box=e.load(0,1.6,'glass',[0.98,0.82,0.92]),limit=tolerance(e.level);
      const floor=e.floor(-6,4.6);
      e.floor(4.6,7.4,-0.53);
      e.floor(7.4,32,-1.15);
      mark(e,11,-1.15);
      let peak=0,cracked=false,prev=box.b.linvel(),at=0;
      const once=entered(e);
      return {
        check(){
          const p=centre(box),v=box.b.linvel();
          const shock=Math.hypot(v.x-prev.x,v.y-prev.y+9.81*e.dt,v.z-prev.z);
          prev=v;
          // Delivery ends the inspection. A later collision cannot undo it.
          if (e.won!==null) return;
          if (shock>peak) {peak=shock;at=e.index}
          if (shock>limit&&!cracked) {
            cracked=true;e.event('crack','玻璃受损 · 冲击 '+skin(shock));
          }
          once('lost',e.contact(box,floor),'货箱落地','miss');
          once('first',p.x>=4.6,'货箱离开上层');
          if (!cracked&&p.x>=11&&p.y>-1.15&&Math.abs(p.z)<4&&e.touched(box)) e.win('玻璃箱完好抵达');
        },
        meter:()=>({...dist('货箱位置',centre(box).x,11,'最大冲击 '+skin(peak)+' / '+limit),cracked}),
        result:()=>({shock:I.round(peak),at,cracked})
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
