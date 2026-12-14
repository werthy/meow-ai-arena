// The platform, the steel parcel and the two carriages are ordinary bodies.
// Magnetic pulls cross a partition. Only bodies with poles or iron respond.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {basic,control,budget,skin,centre,speed,upright,tilt,hold,entered,meter,dist}=I.field;
  const register=(id,options)=>I.register('magnet',id,options);
  const kit=(allow=[],limits={})=>budget([...basic,...control,'coil','rhythm',...allow],{flux:32,...limits});
  const altitudes=[1.35,1.95,2.38];
  register('balance',{
    title:'悬浮货台',tag:'排斥与平衡',view:[0,1.6,11.6],variants:['低窗','中窗','高窗'],seconds:7,
    goal:l=>'把箱心从低处抬到 '+altitudes[l+1]+' 格高的绿框，离地托稳 0.7 秒。相连的零件都要离地，货箱要接触机器。箱心起点不超过 1.2 格。',
    tip:'地板下是红极。装红极会推开，装蓝极会吸住。向上推得越高，排斥也越弱。先观察箱子有没有从中间滑开。',
    kit:kit([],{height:1.5,flux:24,mass:7}),
    build(e) {
      const floor=e.floor(-9,10),y=altitudes[e.level+1];
      e.item('magnet',[0,-0.3,0],[1,0.5,1],{fixed:true,pole:20,style:'base'});
      const cargo=e.load(0,0.5),start=centre(cargo).y<=1.2;
      e.mark('volume',[0,y,0],[3,0.5,2.4]);
      const timer=hold(e,0.7,'稳稳托起货箱'),once=entered(e);
      let loose=false,onDeck=false;
      return {
        check(){
          if (!e.main) return;
          const p=centre(cargo);
          loose=!e.touched(floor,true)&&centre(e.main).y>0.15;
          onDeck=e.touched(cargo,true);
          once('high',!start,'箱心起点超过 1.2 格','miss');
          once('lift',loose&&p.y>1.2,'货台离地');
          once('tip',upright(e.main)<tilt(35),'货台倾斜超过 35°');
          const inside=Math.abs(p.y-y)<=0.25&&Math.abs(p.x)<=1.5&&Math.abs(p.z)<=1.2;
          once('enter',inside,'货箱进入绿框');
          timer.test(start&&loose&&onDeck&&inside&&speed(cargo)<0.4);
        },
        meter:()=>timer.meter('离地托稳','箱心 '+skin(centre(cargo).y)+' 格 · '+(onDeck?'接触中':'未接触')),
        result:()=>({start,...timer.result()})
      };
    }
  });

  const marks=[5.65,6.05,6.5];
  register('sort',{
    title:'双色分轨',tag:'一推一拉',view:[4.25,0.62,12],angle:0.95,
    variants:['短距','中距','长距'],seconds:6,
    goal:l=>'隔着透明挡板，让蓝车向左滑到 4 格以内，红车向右越过 '+marks[l+1]+' 格。两车同时留在标记区内 0.25 秒。',
    tip:'小车自己也有磁性。蓝车会被红车吸着走，推红车的时候也要照顾另一边。俯视更容易看清。',
    kit:kit(['slider'],{flux:24,height:2.4}),
    build(e) {
      const floor=e.floor(-6,11),goal=marks[e.level+1];
      e.item('sheet',[3,2,0],[0.2,4,7],{fixed:true});
      const [red,blue]=[1,-1].map(s=>{
        const cart=e.item('cart',[5,0.46,s*1.28],[0.72,0.78,0.76],{mass:0.25,pole:s*5});
        e.rail(floor,cart,-1.45,3.45);
        e.mark('rail',[6,0,s*1.28],[5.8,0,1.05],{to:s>0?goal:4});
        return cart;
      });
      const timer=hold(e,0.25,'两车分轨到位'),once=entered(e);
      let maxRed=5,minBlue=5;
      return {
        check(){
          const r=centre(red).x,b=centre(blue).x;
          maxRed=Math.max(maxRed,r);minBlue=Math.min(minBlue,b);
          once('blue',b<=4,'蓝车进入左区');
          once('red',r>=goal,'红车进入右区');
          timer.test(r>=goal&&b<=4);
        },
        meter:()=>timer.meter('同时到位','蓝车 '+skin(centre(blue).x)+' 格 · 红车 '+skin(centre(red).x)+' 格'),
        result:()=>({maxRed:I.round(maxRed),minBlue:I.round(minBlue),...timer.result()})
      };
    }
  });
  const lengths=[11.5,16.5,21.5];
  register('tram',{
    title:'换极列车',tag:'磁力接力',view:[9,0.8,30],angle:0.48,variants:['北站','西站','终点站'],seconds:6,
    goal:l=>'沿红蓝磁柱之间的通道前进。6 秒内让星标穿过 '+lengths[l+1]+' 格线，过线时相连的部分要接触地板。禁用轮对和风扇。',
    tip:'刚离开身后的红极，前方蓝极会拉着你走。快到蓝柱时换成蓝极，试试切换早一点或晚一点。蜡板可以靠惯性滑行。',
    kit:kit([],{flux:24,motors:2,height:1.65}),
    build(e) {
      const floor=e.floor(-8,42),x=lengths[e.level+1],once=entered(e);
      for (let i=0;i<5;i++) for (const z of [-2.12,2.12]) {
        e.item('magnet',[4*i-0.9,0.125,z],[1,0.5,1],{fixed:true,pole:i%2?-20:20});
      }
      e.mark('finish',[x,0,0],[0.46,2,3.25]);
      let last=centre(e.main).x;
      return {
        check(){
          if (!e.main) return;
          const p=centre(e.main);
          for (let n=1;n<=4;n++) once('pair'+n,p.x>4*n-0.9,'经过第 '+(n+1)+' 对磁柱');
          if (last<x&&p.x>=x) {
            if (Math.abs(p.z)<=1.62&&e.touched(floor,true)) e.win('列车进站');
            else once('off',true,'未沿地面从道内过线','miss');
          }
          last=p.x;
        },
        meter:()=>dist('列车位置',centre(e.main).x,x,'限时 6 秒')
      };
    }
  });
  const bays=[4,7.5,11];
  register('haul',{
    title:'隔层搬运',tag:'吸附与卸货',view:[5,-0.4,20],variants:['一号仓','二号仓','三号仓'],seconds:8,angle:0.125,
    goal:l=>'铁箱在玻璃板下面。先让箱心升到 −1 格以上，再放到 '+bays[l+1]+' 格处的绿区，着地停稳 0.5 秒。机器留在哪儿都可以。',
    tip:'两种颜色都能吸铁。上层拖着走，关掉磁片后箱子会带着速度落下。留意它撞到玻璃时的姿势。',
    kit:kit(['axle','steer','fan','slider'],{thrust:12,flux:20}),
    build(e) {
      const floor=e.floor(-9,42,-2.2,0,5),x=bays[e.level+1];
      e.item('sheet',[8,-0.15,0],[34,0.3,4],{fixed:true,friction:0.26});
      const box=e.item('package',[0,-1.84,0],[0.7,0.7,0.7],{mass:0.23,metal:true,friction:0.2,style:'steel'});
      e.mark('zone',[x,-2.2,0],[2.3,0.02,4]);
      const once=entered(e),timer=hold(e,0.5,'铁箱入仓');
      let lifted=false,high=-1.84;
      return {
        check(){
          const p=centre(box),landed=e.contact(floor,box);
          high=Math.max(high,p.y);
          if (once('lift',p.y>=-1,'隔着玻璃提起铁箱')) lifted=true;
          once('land',lifted&&landed,'铁箱落地');
          once('past',p.x>x+1.15,'越过仓位');
          timer.test(lifted&&landed&&Math.abs(p.x-x)<=1.15&&Math.abs(p.z)<=2&&speed(box)<0.5);
        },
        meter:()=>lifted?timer.meter('铁箱停稳','位置 '+skin(centre(box).x)+' 格 · 仓心 '+x+' 格'):
          meter('先吸起铁箱',skin(centre(box).y)+' / −1 格',(centre(box).y+1.85)/0.85),
        result:()=>({lifted,highCargo:I.round(high),x:I.round(centre(box).x),...timer.result()})
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
