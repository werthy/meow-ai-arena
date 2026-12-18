(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {basic,flight,allWood,budget,unit,skin,centre,speed,range,dist,meter,hold,entered}=I.field;
  const register=(id,opts)=>I.register('sea',id,opts);
  const course=(e,drift=0,current=0)=>I.basin(e,-9,32,0,current,drift,-5,16);
  const afloat=e=>e.fleet().some(o=>o.wet>0.02);
  const lane=(e,x,z,w)=>{
    e.mark('buoys',[x,0,z],[0.25,1.4,w]);
    for (const sign of [-1,1]) {
      e.item('buoy',[x,-0.35,z+sign*w/2],[0.32,2.1,0.32],{fixed:true});
    }
  };
  register('raft',{
    title:'第一艘船',tag:'浮力',view:[4,0,16],
    variants:['近岸 6 格','外港 9 格','远航 13 格'],
    goal:n=>'让星标随船从两座浮标间驶过 '+(9+n*3)+' 格线。过线时船体要吃水，星标中心不能低于水面半格。',
    tip:'横向推力装在水线以上，船头会被压低。换一块材料试试吃水。',
    kit:budget([...basic,'fan'],{fans:2,thrust:5,mass:8},allWood),
    build(e) {
      course(e);
      const x=9+e.level*3,once=entered(e);
      lane(e,x,0,5);
      let previous=centre(e.main).x;
      return {
        check(){
          const p=centre(e.main);
          once('splash',e.main?.wet>0,'船体入水','water');
          once('sink',p.y<-1,'星标沉入水下');
          if (previous<x&&p.x>=x&&Math.abs(p.z)<=2.5&&p.y>=-0.5&&afloat(e)) e.win('驶过浮标');
          previous=p.x;
        },
        meter:()=>dist('星标航程',centre(e.main).x,x,'星标高度 '+skin(centre(e.main).y)+' 格')
      };
    }
  });
  register('tide',{
    title:'随潮起货',tag:'载重',view:[0.4,1.8,10],seconds:9,
    variants:['轻箱','满箱','重箱'],
    goal:'货箱从右侧落下。涨潮结束后，托住箱子，让箱心在水面上至少 0.5 格，留在码头黄框里 0.8 秒。',
    tip:'货箱不与船固定。平衡浮力和偏心载荷，留意船头的下沉。',
    kit:budget([...basic,'release','switch'],{boards:8,mass:12,motors:0}),
    build(e) {
      const x=1.45,top=3.5;
      I.basin(e,-7,7,-0.05,0,0,-3,12);
      const box=e.load(x,1.75+0.55*e.level,'package',[1.15,1,1.18]);
      e.mark('zone',[x,top+0.50,0],[3.1,0.06,3.4]);
      const clock=hold(e,0.8,'涨潮后稳稳托住'),once=entered(e);
      let ready=false;
      return {
        before(){
          const u=unit((e.time-1)/5);
          e.water.y=-0.05+(top+0.05)*u*u*(3-2*u);
        },
        check() {
          const p=centre(box);
          once('water',box.wet>0.12,'货箱进水','water');
          once('full',e.time>=6,'潮水到顶');
          ready=p.y>=top+0.5&&Math.abs(p.x-x)<=1.55&&Math.abs(p.z)<=1.7&&
            e.touched(box)&&speed(box)<0.65;
          clock.test(e.time>=6&&ready);
        },
        meter(){
          const text='箱心离水面 '+skin(centre(box).y-e.water.y)+' 格';
          return e.time<6?dist('涨潮',e.water.y,top,text):clock.meter('托住货箱',text+' · '+(ready?'在框内':'尚未托稳'));
        },
        result:clock.result
      };
    }
  });
  register('strait',{
    title:'横流邮差',tag:'航向',view:[4,0,16],angle:0.58,seconds:10,
    variants:['静湾','侧流','急流'],
    goal:'让货箱中心穿过 9 格线上的窄门。门心在远侧 2 格，半宽 1.55 格。过线时箱底要离水，箱子得由机器托着。',
    tip:'先俯视水道。正偏航朝近侧，负偏航朝远侧。水也会推着船转向。',
    kit:budget(flight,{thrust:16,fans:3,mass:12}),
    build(e) {
      course(e,0.65+0.65*e.level,-0.45);
      const box=e.load(0,1.3);
      const x=9,z=-2,w=3.1,once=entered(e);
      lane(e,x,z,w);
      let prev=centre(box).x,miss=null;
      return {
        check(){
          const p=centre(box);
          once('wet',box.wet>0.09,'货箱进水','water');
          if (prev<x&&p.x>=x) {
            miss=I.round(p.z-z);
            if (Math.abs(miss)<=w/2&&p.y>=box.size[1]/2&&e.touched(box)) e.win('货箱穿门');
            else e.event('miss',Math.abs(miss)>w/2?'错过门心 '+skin(Math.abs(miss))+' 格':'货箱落水或离开甲板');
          }
          prev=p.x;
        },
        meter:()=>dist('货箱航程',centre(box).x,x,'离门心 '+skin(Math.abs(centre(box).z-z))+' 格'),
        result:()=>({offset:miss})
      };
    }
  });
  register('dive',{
    title:'潜过海闸',tag:'弃载',view:[4,-0.75,18],seconds:11,
    variants:['浅闸','标准闸','深闸'],
    goal:n=>'让星标潜到 '+(1.5+0.5*n)+' 格深，从闸板下穿过。再到右侧绿区浮出水面，保持 0.35 秒。可以把任何零件留在海底。',
    tip:'推进、下潜和上浮可以分开控制。松一只扣子也能改变整艘船的浮沉。',
    kit:budget([...flight,'winch','slider'],{fans:4,thrust:19,mass:17}),
    build(e) {
      course(e);
      const x=4.45,depth=1.5+0.5*e.level,once=entered(e);
      e.item('gate',[x,(4-depth)/2,0],[0.6,4+depth,14],{fixed:true,style:'sea'});
      e.mark('zone',[10,0,0],[8,0.06,10]);
      const clock=hold(e,0.35,'穿闸后重新浮起');
      let passed=false,prev=centre(e.main).x;
      return {
        check(){
          const {x:px,y,z}=centre(e.main);
          once('deep',y<-depth,'达到闸底深度','water');
          if (prev<x&&px>=x&&y<-depth&&Math.abs(z)<7) {
            passed=true;once('cross',true,'从闸底穿过');
          }
          prev=px;
          clock.test(passed&&range(px,6,14)&&Math.abs(z)<=5&&range(y,-0.16,0.9)&&afloat(e));
        },
        meter(){
          const info='星标深度 '+skin(Math.max(0,-centre(e.main).y))+' 格';
          return !passed?dist('潜至闸板',centre(e.main).x,x,info):clock.meter('浮出水面',info);
        },
        result:()=>({...clock.result(),passed})
      };
    }
  });
  if (typeof module!=='undefined') module.exports=I;
})();
