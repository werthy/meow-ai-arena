(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {machine,budget,skin,centre,entered,meter,hold}=I.field;
  const register=(id,options)=>I.register('signal',id,options);
  const tools=[...machine,'rhythm','axle','steer','fan'];
  const field=(e,name,x,y,text)=>e.mark('signal',[x,y,0],[0,0,0],{name,text});
  const gaps=[5,7,9];
  register('home',{
    title:'原路折返',tag:'正反切换',seconds:9,variants:['近站','中站','远站'],
    kit:budget(tools,{motors:4,thrust:12}),view:[3.7,1,19],
    goal:l=>'星标先进入 '+gaps[l+1]+' 格外的绿色带，再退回 0 格左侧。折返前一旦超过红线就错过这班车。',
    tip:'绿带长 1.6 格。轮子开始反转时，车还在往前走。风扇反推也要留刹车距离。',
    build(e) {
      const line=gaps[e.level+1],end=line+1.6;
      e.floor(-16,24);
      e.mark('zone',[line+0.8,0,0],[1.6,0.03,7]);
      e.mark('line',[0,0,0],[0.2,0.025,7]);
      e.mark('limit',[end,0.025,0],[0.18,0.03,10]);
      field(e,'outbound',line+0.8,2,'折返带');
      field(e,'back',0,1.8,'回程线');
      const once=entered(e);
      let reached=false,miss=false,returning=false;
      return {
        check(){
          if (!e.main||miss||e.won!==null) return;
          const {x,y,z}=centre(e.main);
          if (x>end) {
            miss=true;e.event('miss','星标冲过红线');return;
          }
          const valid=Math.abs(z)<=3.5&&y>0;
          if (x>=line&&valid) {reached=true;once('out',true,'抵达折返带')}
          if (reached&&x<line) {returning=true;once('in',true,'向起点返回')}
          if (reached&&x<=0&&valid) e.win('回到起点');
        },
        meter(){
          const {x}=centre(e.main);
          return {...meter('星标位置',skin(x)+' 格',reached?1-0.5*Math.min(1,Math.max(0,x/line)):0.5*x/line,
            miss?'越过红线':reached?'回到起点':'绿色带 '+line+' 至 '+end+' 格'),lamps:{outbound:reached&&!miss,back:returning},miss};
        },
        result:()=>({reached,miss,returning})
      };
    }
  });
  const pads=[[5.2,2.25],[6.9,1.95],[8.6,1.65]];
  register('split',{
    title:'两端同时亮',tag:'分头行动',seconds:9,variants:['近砖','中砖','远砖'],
    kit:budget(tools,{mass:24,boards:10,motors:6,wheels:4,thrust:16}),view:[0,1,23.8],
    goal:l=>'同时压住左右两块黄砖 0.85 秒。每块砖离起点 '+pads[l+1][0]+' 格。任何零件都能压，断掉的也算。',
    tip:'两台车一起出发，或让一台机器向两端展开。砖越窄，高速碾过时两对轮子之间越容易短暂熄灯。',
    build(e) {
      const [x,w]=pads[e.level+1],a=x-w/2,b=x+w/2;
      e.floor(-28,-b);e.floor(-a,a);e.floor(b,28);
      const L=e.floor(-b,-a,0,0,10,'plate','west'),R=e.floor(a,b,0,0,10,'plate','east');
      field(e,'west',-x,1.8,'左砖');field(e,'east',x,1.8,'右砖');
      const once=entered(e),timer=hold(e,0.85,'同时压住');
      let west=false,east=false;
      return {
        check(){
          west=e.touched(L);east=e.touched(R);
          once('W',west,'左砖点亮');once('E',east,'右砖点亮');
          once('both',west&&east,'双灯亮起');
          timer.test(west&&east);
        },
        meter:()=>({...timer.meter('两砖同时亮','左 '+(west?'亮':'暗')+' · 右 '+(east?'亮':'暗')),lamps:{west,east}}),
        result:timer.result
      };
    }
  });
  const up=[[2.2,2],[2.9,2],[3.5,3]];
  register('pulse',{
    title:'升降报时',tag:'连续往复',seconds:18,variants:['低音','中音','高音'],
    kit:budget([...machine,'fan','rhythm'],{motors:3,thrust:24}),view:[0.35,2.3,12],height:7.8,
    goal:l=>'让星标在灯架内先升到 '+up[l+1][0]+' 格以上，再降到 1 格以下。完成 '+up[l+1][1]+' 次往返。灯带可以穿过。',
    tip:'伸缩轨能来回推拉。卷扬松绳时却要靠重力下降。改动每拍时长，看星标能否赶上点灯。',
    build(e) {
      e.floor(-11,11);
      const [high,total]=up[e.level+1];
      const low=1;
      for (const [name,h] of [['high',high],['low',low]]) {
        e.mark('beamLight',[0,h,0],[5.5,0.04,3.8],{name});
        e.mark('signal',[3.35,h+0.33,0],[0,0,0],{name,text:h+' 格'});
      }
      let descending=false,count=0;
      return {
        check(){
          if (!e.main||e.won!==null) return;
          const {x,y,z}=centre(e.main);
          if (Math.abs(x)>2.75||Math.abs(z)>1.9||y<0) return;
          if (!descending&&y>=high) {
            e.event('point','第 '+(count+1)+' 次点亮高灯');
            descending=true;
          } else if (descending&&y<=low) {
            descending=false;count++;
            e.event('point','第 '+count+' 次落回低灯');
            if (count===total) e.win('报时完成');
          }
        },
        meter:()=>({...meter('完整往返',count+' / '+total+' 次',(count+0.5*+descending)/total,
          '星标 '+skin(centre(e.main).y)+' 格 · '+(count===total?'已完成':descending?'向下':'向上')),
          lamps:{high:descending,low:!descending&&count>0}}),
        result:()=>({count})
      };
    }
  });
  const windows=[2.95,3.8,4.65];
  register('relay',{
    title:'看家的星星',tag:'分离接力',seconds:9,variants:['早班','午班','晚班'],
    kit:budget(tools,{height:2.2,boards:10,motors:4,thrust:14}),view:[4.4,1.25,20.1],
    goal:l=>'星标一直留在起点绿区。让任意自造零件碰响右端红铃。闸门第 '+windows[l+1]+' 秒才开始升起，能闯过去吗？',
    tip:'起点区从 −4 格到 −1 格，星标保持在地面以上、2 格以下。闸门只开一轮。能在脱扣后等一等再出发。',
    build(e) {
      const when=windows[e.level+1],x=6.5;
      e.floor(-12,30);
      e.mark('zone',[-2.5,0,0],[3,0.04,5]);
      const door=e.item('gate',[x,2.6,0],[0.48,5.2,11],{kinematic:true});
      const bell=e.item('chime',[12,0.59,0],[0.64,0.64,3.1],{fixed:true,style:'finish'});
      field(e,'guard',-2.5,1.85,'留守区');field(e,'tone',12,1.8,'终铃');
      const once=entered(e);
      let lost=false,lit=false,free=false,blocked=false;
      return {
        before() {
          const t=e.time-when;
          const slide=Math.max(0,Math.min(1,t/0.44,(1.42-t)/0.45));
          door.b.setNextKinematicTranslation({x,y:2.6+slide*1.8,z:0});
        },
        check() {
          if (!e.main||e.won!==null) return;
          const p=centre(e.main);
          if (p.x< -4||p.x> -1||Math.abs(p.z)>2.5||p.y<0||p.y>2) lost=true;
          once('gone',lost,'星标离开绿区','miss');
          once('up',e.time>=when,'闸门开启');
          once('down',e.time>=when+1.42,'闸门落下');
          if (e.touched(door)) {blocked=true;once('hit',true,'碰到闸门')}
          if (e.touched(bell)) {
            lit=true;free=!e.touched(bell,true);
            if (!lost) e.win(free?'分离的零件敲响终铃':'敲响终铃');
            else once('bell',true,'终铃响了，星标已离开','miss');
          }
        },
        meter(){
          const t=e.time-when;
          const progress=Math.max(0,...e.all.filter(o=>o.own).map(o=>centre(o).x));
          return {...meter('最前零件',skin(progress)+' 格',progress/12,lost?'星标离开绿区':
            t<0?skin(-t)+' 秒后开门':t<1.42?'正在通行':'闸门已落下'),lamps:{guard:!lost,tone:lit}};
        },
        result:()=>({lost,lit,free,blocked})
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
