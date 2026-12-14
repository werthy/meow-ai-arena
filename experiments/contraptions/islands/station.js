// The van is always simulated, including in power-off diagnostics. Only
// its state, contacts and the declared goal determine delivery.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./courier.js'):Workshop;
  const {basic,control,budget,centre,speed,skin,hold,entered,meter}=I.field;
  const register=(id,options)=>I.register('station',id,options);
  function vehicle(e,x,settings) {
    const g=I.courier(e,x,settings),once=entered(e);
    let touched=false;
    function read() {
      const p=centre(g.deck);
      if (!touched&&g.touched()) {
        touched=true;
        once('start',true,'第一次碰到邮车');
      }
      once('lean',!g.straight(),'邮车歪斜或偏出车道');
      return p;
    }
    const result=()=>({vanX:I.round(centre(g.deck).x),touched});
    return {...g,read,once,result};
  }
  const spans=[2.6,3.6,4.6];
  register('viaduct',{
    title:'山谷架桥',tag:'替它铺路',view:[-1,0.7,18],variants:['小沟','河谷','天堑'],seconds:9,
    goal:l=>'邮车会自己开。帮它过 '+spans[l+1]+' 格宽的缺口，车心到达 5 格线时要在对岸直立着地。星标可以留在桥上。',
    tip:'桥面太厚，邮车连第一步也上不去。桥面太短，车轮刚爬上来就可能把桥往前推。试试两端加坡。',
    kit:budget([...basic,'slider'],{boards:9,motors:2}),
    build(e) {
      const gap=spans[e.level+1];
      e.floor(-13,-gap/2);
      const road=e.floor(gap/2,21),g=vehicle(e,-7.4,{drive:3.5});
      e.mark('finish',[5,0,0],[0.42,2.2,4.2]);
      return {
        check(){
          const p=g.read();
          g.once('fall',p.y<-0.7,'邮车滑进了山谷','miss');
          g.once('across',g.on(road),'车轮碰到对岸');
          if (p.x>=5&&g.on(road)&&g.straight()) e.win('邮车平安过桥');
        },
        meter(){
          const p=centre(g.deck);
          return p.y<-0.7?meter('邮车落下','掉进山谷',0):meter('邮车位置',skin(p.x)+' / 5 格',(p.x+7.4)/12.4,'缺口 '+gap+' 格');
        },
        result:g.result
      };
    }
  });
  const rolls=[6,7,7.5];
  register('brake',{
    title:'软垫停车场',tag:'缓冲停车',view:[-2.25,0.65,15],variants:['轻推','滑行','快滑'],seconds:7,
    goal:l=>'邮车以 '+rolls[l+1]+' 格/秒滑来。让车心在绿框内直立着地，速度低于 0.45 格/秒，持续 0.7 秒。达标前冲击不得超过 2.4。',
    tip:'看邮车单步速度的突变，已扣除重力。第一次接触决定了多少冲击？散架的软木还能不能把车留在框里？',
    kit:budget([...basic,...control,'slider','winch'],{mass:9,boards:10}),
    build(e) {
      const road=e.floor(-18,40),g=vehicle(e,-7.4,{roll:rolls[e.level+1]});
      const timer=hold(e,0.7,'邮车轻轻停稳');
      e.mark('zone',[0,0,0],[1.7,0.03,4.2]);
      let peak=0,prev=g.deck.b.linvel();
      return {
        check(){
          const p=g.read(),v=g.deck.b.linvel();
          // A bump after the objective was met cannot spoil an earlier delivery.
          if (e.won!==null) return;
          peak=Math.max(peak,Math.hypot(v.x-prev.x,v.y-prev.y+9.81*e.dt,v.z-prev.z));
          prev=v;
          const inside=Math.abs(p.x)<=0.85&&Math.abs(p.z)<=2.1;
          g.once('bump',peak>2.4,'邮车冲击超限','miss');
          g.once('here',inside,'邮车进入停车框');
          timer.test(inside&&peak<=2.4&&speed(g.deck)<0.45&&g.on(road)&&g.straight());
        },
        meter(){
          const detail='位置 '+skin(centre(g.deck).x)+' 格 · 速度 '+skin(speed(g.deck))+' 格/秒';
          const shock='冲击 '+skin(peak)+' / 2.4';
          return {...(peak>2.4?meter('冲击超限',shock,0,detail):timer.meter('框内停稳',shock+' · '+detail)),
            shock:peak};
        },
        result:()=>({...g.result(),...timer.result(),shock:I.round(peak)})
      };
    }
  });
  const targets=[2.6,3.5,4.4];
  register('ride',{
    title:'搭上末班车',tag:'空中交接',view:[-1,1.1,18],angle:0.1,variants:['慢车','区间车','快车'],seconds:10,
    goal:'让星标搭上邮车。车心到达 4.5 格以右时，邮车要直立着地，星标在车板上方且相连部分接触车板。',
    tip:'看准路过的时刻再放手。也可以让信封从路面上自己起跳。车面高 0.79 格，碰到轮子还没算上车。',
    kit:budget([...basic,...control,'slider','winch','fan'],{thrust:12,mass:14}),
    build(e) {
      const road=e.floor(-14,32),g=vehicle(e,-7.4,{drive:targets[e.level+1]});
      e.mark('finish',[4.5,0,0],[0.42,2.2,4.2]);
      let aboard=false,boarded=null;
      return {
        check(){
          const p=g.read(),q=centre(e.main);
          const on=e.touched(g.deck,true)&&q.y>=p.y+0.18&&Math.abs(q.x-p.x)<=1.225&&Math.abs(q.z-p.z)<=0.58;
          if (on&&boarded===null) {boarded=e.index;g.once('ride',true,'星标搭上了邮车')}
          g.once('slip',!on&&aboard,'星标与车板分开');
          aboard=on;
          if (p.x>=4.5&&g.straight()&&g.on(road)&&on) e.win('星标乘车到站');
        },
        meter:()=>meter('邮车位置',skin(centre(g.deck).x)+' / 4.5 格',(centre(g.deck).x+7.4)/11.9,
          aboard?'星标在车上':boarded===null?'等待上车':'星标已离开车板'),
        result:()=>({...g.result(),boarded})
      };
    }
  });
  const starts=[4.25,4.6,5.1];
  register('tow',{
    title:'拖车回库',tag:'反向牵引',view:[0.4,0.9,15.5],variants:['近站','中站','远站'],seconds:9,
    goal:l=>'邮车没动力了，停在 '+starts[l+1]+' 格处。把它往左带，车心越过 −3 格线时要直立着地。车板是铁的。',
    tip:'两种颜色的磁片都能吸铁。距离拉开后，吸力会迅速减弱。有时一脚油门，反而把邮车留在原地。',
    kit:budget([...basic,...control,'coil','fan','axle','steer','winch','slider','rhythm'],{flux:24,thrust:18}),
    build(e) {
      const road=e.floor(-28,14),start=starts[e.level+1],g=vehicle(e,start,{drag:0.04});
      e.mark('finish',[-3,0,0],[0.42,2.2,4.2]);
      let lowest=start;
      return {
        check(){
          const p=g.read();
          g.once('pulled',p.x<start-0.2,'邮车向左移动');
          if (!g.on(road)||!g.straight()) return;
          lowest=Math.min(lowest,p.x);
          if (p.x<=-3) e.win('邮车回库');
        },
        meter:()=>meter('邮车位置',skin(centre(g.deck).x)+' / −3 格',(start-centre(g.deck).x)/(start+3),'向左回库 ←'),
        result:()=>({...g.result(),lowest:I.round(lowest)})
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
