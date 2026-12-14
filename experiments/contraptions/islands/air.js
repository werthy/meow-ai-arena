(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {flight,budget,skin,centre,speed,upright,tilt,range,dist,meter,hold,entered}=I.field;
  const register=(id,opts)=>I.register('sky',id,opts);
  const kit=budget(flight,{fans:4,thrust:32,boards:9,mass:8});
  const target=n=>[2.7,4.4,6.5][n+1];
  register('hover',{
    title:'定在半空',tag:'悬停',view:[0,3.2,11],seconds:7,
    variants:['低空','中空','高空'],
    goal:n=>'星标飞到 '+target(n)+' 格高的绿框里，离地悬停 1.5 秒。速度不超过 0.9 格每秒，机身倾斜不超过 25°。',
    tip:'看总质量乘 9.81 得到重力。先加速，再让重力减速，最后用另一台风扇抵消重力。',
    kit,
    build(e) {
      const h=target(e.level),clock=hold(e,1.5,'悬停成功'),once=entered(e);
      const floor=e.floor(-9,9);
      e.mark('volume',[0,h,0],[3.6,1.1,3.6]);
      return {
        check(){
          if (!e.main) return;
          const {x,y,z}=centre(e.main);
          const inZone=Math.max(Math.abs(x),Math.abs(z))<=1.8&&Math.abs(y-h)<=0.55;
          once('zone',inZone,'进入悬停区');
          once('high',y>h+0.55,'越过绿框上沿');
          clock.test(inZone&&speed(e.main)<=0.9&&upright(e.main)>=tilt(25)&&!e.touched(floor,true));
        },
        meter:()=>clock.meter('稳定悬停','高度 '+skin(centre(e.main).y)+' 格 · 速度 '+skin(speed(e.main))),
        result:clock.result
      };
    }
  });
  register('land',{
    title:'峡湾着陆',tag:'起降',view:[6,2.4,22],
    variants:['宽坪','小岛','窄桩'],
    goal:'飞越断崖，星标停在绿台上方。与星标相连的部分须落在台上，速度低于每秒 1 格，倾斜不超过 25°，持续 0.55 秒。',
    tip:'进场太快就会从另一头滑下去。可以给自己造一只刹车脚，也可以在空中反推。',
    kit:budget([...flight,'axle','slider'],{thrust:24,fans:3,boards:10,mass:10}),
    build(e) {
      const x=12,w=5-e.level*2,d=5-e.level,clock=hold(e,0.55,'安全着陆'),once=entered(e);
      e.floor(-7,3.2);
      const pad=e.floor(x-w/2,x+w/2,0,0,d,'pad');
      e.mark('zone',[x,0.02,0],[w,0.05,d]);
      return {
        check(){
          if (!e.main) return;
          const p=centre(e.main),touch=e.touched(pad,true);
          once('pad',touch,'接触停机坪');
          once('miss',p.y<-0.7,'跌入峡谷','miss');
          clock.test(touch&&Math.abs(p.x-x)<=w/2&&Math.abs(p.z)<=d/2&&p.y>0&&
            speed(e.main)<1&&upright(e.main)>=tilt(25));
        },
        meter:()=>clock.meter('着陆停稳','距台心 '+skin(Math.abs(centre(e.main).x-x))+' 格 · 速度 '+skin(speed(e.main))),
        result:clock.result
      };
    }
  });
  function rim(e,x,y,r) {
    const count=16,thick=0.18;
    for (let i=0;i<count;i++) {
      const a=i*2*Math.PI/count,t=r+thick/2;
      e.item('rim',[x,y+t*Math.cos(a),t*Math.sin(a)],[0.21,thick,2*(r+thick)*Math.tan(Math.PI/count)],
        {fixed:true,angle:a,axis:[1,0,0],style:(i>>1)%2?'red':'white'});
    }
    e.mark('ring',[x,y,0],[0.21,2*r,2*r]);
  }
  register('rings',{
    title:'穿云双环',tag:'飞行轨迹',view:[6.2,3.5,21],angle:0.22,seconds:5,
    variants:['大环','双环','小环'],
    goal:'让星标从左往右依次穿过两个实体圆环。圈心分别在 (5, 5.6) 和 (11, 3.5)，擦到边也可以。',
    tip:'推力角从正上方起算，正 90° 朝右。注意机尾有时会先碰到圈。',
    kit,
    build(e) {
      const rings=[[5,5.6],[11,3.5]],radius=1.5-e.level*0.38;
      e.floor(-7,3.1);
      e.floor(13,21,-0.4);
      for (const [x,y] of rings) rim(e,x,y,radius);
      let count=0,prev=centre(e.main);
      const once=entered(e);
      return {
        check(){
          const p=centre(e.main);
          if (count<2) {
            const [x,h]=rings[count];
            if (prev.x<x&&p.x>=x) {
              const k=(x-prev.x)/(p.x-prev.x);
              const y=prev.y+(p.y-prev.y)*k,z=prev.z+(p.z-prev.z)*k;
              if (Math.hypot(y-h,z)<radius) {
                count++;
                if (count===2) e.win('双环穿越');
                else e.event('point','穿过第一环');
              } else once('miss'+count,true,'错过第'+(count+1)+'环','miss');
            }
          }
          prev=p;
        },
        meter:()=>meter('依次穿环',count+' / 2 环',count/2,'星标高度 '+skin(centre(e.main).y)+' 格'),
        result:()=>({rings:count})
      };
    }
  });
  register('drop',{
    title:'山谷空邮',tag:'卸货',view:[5.4,0.6,19],seconds:7,
    variants:['近筐','中筐','远筐'],
    goal:'把箱子送进峡谷另一边的邮筐。箱子要直接落在筐底，与机器分离并静止 0.45 秒。机器自己去哪都可以。',
    tip:'箱子会保留离开机器时的速度。看看崖边的矮墙能帮什么忙。',
    kit:budget([...flight,'axle','slider','winch'],{thrust:24,fans:3,boards:14,mass:18}),
    build(e) {
      const x=9+e.level*1.7,w=3.4;
      const clock=hold(e,0.45,'快件已签收'),once=entered(e);
      e.floor(-8,4);
      e.item('bar',[3.94,0.37,0],[0.18,0.74,8],{fixed:true});
      const box=e.load(0,1.25);
      const bin=e.floor(x-w/2,x+w/2,-1.6,0,4,'pad');
      for (const s of [-1,1]) {
        e.item('bin',[x+s*(w/2+0.09),-1.025,0],[0.18,1.15,4.36],{fixed:true});
        e.item('bin',[x,-1.025,2.09*s],[w,1.15,0.18],{fixed:true});
      }
      return {
        check(){
          const p=centre(box);
          once('go',p.x>4,'货箱越过崖边');
          once('land',e.contact(bin,box),'落到筐底');
          once('miss',p.y<-2.3,'货箱掉进峡谷','miss');
          clock.test(Math.abs(p.x-x)<w/2&&Math.abs(p.z)<2&&e.contact(bin,box)&&
            !e.touched(box)&&speed(box)<0.4);
        },
        meter:()=>clock.meter('箱子停稳','距筐心 '+skin(Math.abs(centre(box).x-x))+' 格'),
        result:clock.result
      };
    }
  });
  I.rim=rim;
  if (typeof module!=='undefined') module.exports=I;
})();
