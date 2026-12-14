(function () {
  'use strict';
  const W=typeof module !== 'undefined'?require('./sim.js'):Workshop;
  const fixed={fixed:true};
  function ground(piece,start=-16,end=40) {
    return piece('ground',[(start+end)/2,-0.22,0],[end-start,0.44,14],fixed);
  }

  W.courses.bell={
    title:'鸣铃出关', goal:'碰响铜铃，再让带星标的主梁越过终点。',
    build({piece,pin,main,shift,event,touched,time}) {
      ground(piece);
      const top=piece('bellStand',[4.15,4.28,0],[0.36,0.18,3.5],fixed);
      const bell=piece('bell',[4.15,3.02,0],[0.57,0.5,0.86],{density:0.37});
      pin(top,bell,[4.15,4.15,0],[-1.4,1.4]);
      const roof=piece('gate',[7.4+shift,1.69,0],[0.72,0.4,4.3],fixed);
      let hit=false,ring=null,gate=null,win=null,travel=0,previous=-Infinity;
      return {
        check() {
          const x=bell.b.translation().x-4.15;
          travel=Math.max(travel,Math.abs(x));
          if (!hit&&touched(bell)) hit=true;
          if (hit&&ring===null&&Math.abs(x)>=0.23) {
            event('ring','铜铃响了');
            ring=W.round(time());
          }
          if (gate===null&&touched(roof)) {
            event('gate','碰上门梁');
            gate=W.round(time());
          }
          const car=main?.translation().x??-Infinity;
          if (ring!==null&&win===null&&previous<10&&car>=10) {
            event('win','星标越过终点');
            win=W.round(time());
          }
          previous=car;
        },
        result:()=>({ok:win!==null,win,ring,gate,travel:W.round(travel)})
      };
    }
  };
  // Drop the parcel onto whatever occupies the marked loading bay. Keep
  // it independent of the machine even at the first frame.
  function parcel(piece,design,x,weight,kind='mail') {
    let floor=0;
    function test(at,size) {
      if (Math.abs(x-at[0])<(0.86+size[0])/2&&Math.abs(at[2])<(0.78+size[2])/2) {
        floor=Math.max(floor,at[1]+size[1]/2);
      }
    }
    for (const p of design?.parts||[]) test(p.at,p.size);
    for (const ax of design?.axles||[]) {
      const b=design.parts.find(p=>p.id===ax.on);
      for (const at of W.hubs(b,ax)) test(at,[ax.radius*2,ax.radius*2,W.wheelWidth]);
    }
    return piece(kind,[x,floor+0.38,0],[0.86,0.72,0.78],{density:weight,friction:0.48});
  }

  W.courses.mail={
    title:'跷板快递',goal:'让包裹离开车，落在对岸的绿台上，停稳半秒。',
    build({piece,pin,design,shift,event,touched,contact,time,rate}) {
      ground(piece,-16,3.25);
      ground(piece,8.35,10.1);
      const pad=piece('pad',[12.6,-0.22,0],[5,0.44,4.8],fixed);
      ground(piece,15.1,40);
      const axle=piece('fulcrum',[5.8+shift,-1.4,0],[0.6,0.52,3.25],fixed);
      const tilt=piece('plank',[5.8,-0.13,0],[4.92,0.26,3.8],{density:0.45});
      pin(axle,tilt,[5.8+shift,-0.13,0],[-0.155,0.155]);
      piece('bumper',[9.95,0.32,0],[0.3,0.64,4.8],fixed);
      const box=parcel(piece,design,0,1.12);
      let board=null,land=null,win=null,held=0,low=0,high=0,far=0;
      return {
        check() {
          const p=box.b.translation(),u=box.b.linvel(),spin=box.b.angvel();
          far=Math.max(far,p.x);
          const q=tilt.b.rotation(),angle=2*Math.atan2(q.z,q.w);
          high=Math.max(high,angle);
          low=Math.min(low,angle);
          if (board===null&&touched(tilt)) {
            event('board','搭上跷板');
            board=W.round(time());
          }
          const onPad=p.x>=10.1&&p.x<=15.1&&Math.abs(p.z)<=2.4&&contact(box,pad);
          if (onPad&&land===null) {
            event('land','包裹落上绿台');
            land=W.round(time());
          }
          held=onPad&&!touched(box)&&Math.hypot(u.x,u.y,u.z)<0.25&&Math.hypot(spin.x,spin.y,spin.z)<0.45?held+1:0;
          if (win===null&&held>=rate/2) {
            event('win','包裹停稳');
            win=W.round(time());
          }
        },
        progress:()=>held,
        result:()=>({ok:win!==null,win,board,land,far:W.round(far),low:W.round(low),high:W.round(high)})
      };
    }
  };
  W.courses.lantern={
    title:'高架点灯',goal:'把灯心托高 1.6 格，最后一秒全程托在线上方。',
    build({piece,design,shift,event,touched,time,rate,seconds}) {
      ground(piece);
      const light=parcel(piece,design,1.75+shift,1.65,'lantern');
      const line=light.at[1]+1.6;
      let top=0,reach=null,win=null,held=0,longest=0,lit=false,lost=false;
      return {
        check() {
          const p=light.b.translation();
          top=Math.max(top,p.y);
          if (p.y>=line&&reach===null) {
            reach=W.round(time());
            event('reach','灯心越线');
          }
          held=p.y>=line&&touched(light,true)?held+1:0;
          longest=Math.max(longest,held);
          if (held>=rate&&!lit) {
            lit=true;
            event('lit','曾经亮满一秒');
          }
          if (lit&&!held&&!lost) {
            lost=true;
            event('lost','没能托住');
          }
          if (time()===seconds&&held>=rate) {
            win=seconds;
            event('win','守住最后一秒');
          }
        },
        progress:()=>held,
        result:()=>({ok:win!==null,win,reach,top:W.round(top),line:W.round(line),
          longest:W.round(longest/rate),endHold:W.round(held/rate)})
      };
    }
  };
  W.courses.stairs={
    title:'石阶巡游',goal:'星标过顶层白线后，正立半秒，并在顶层落脚。',
    build({piece,main,shift,event,time,rate,touched}) {
      ground(piece,-16,3.5);
      const stairs=[];
      for (let i=0;i<3;i++) {
        const left=3.5+i*1.95,length=i===2?34:1.95;
        const h=(i+1)*(0.58+shift*0.4);
        stairs.push(piece('step',[left+length/2,(h-0.44)/2,0],[length,h+0.44,6],fixed));
      }
      let win=null,held=0,reached=0;
      return {
        check() {
          if (!main) return;
          const p=main.translation(),q=main.rotation();
          if (reached<3&&p.x>=3.5+reached*1.95) {
            reached++;
            event('stair','星标过第 '+reached+' 级');
          }
          held=p.x>=8.6&&p.y>=3*(0.58+shift*0.4)&&Math.abs(p.z)<3&&
            1-2*(q.x*q.x+q.z*q.z)>0.8?held+1:0;
          if (win===null&&held>=rate/2&&touched(stairs[2],true)) {
            win=W.round(time());
            event('win','登上顶层');
          }
        },
        progress:()=>held,
        result:()=>({ok:win!==null,win,reached})
      };
    }
  };
  if (typeof module !== 'undefined') module.exports=W;
})();
