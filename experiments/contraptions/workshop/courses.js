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
      let hit=false,ring=null,gate=null,win=null,travel=0;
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
          if (ring!==null&&win===null&&main&&main.translation().x>=10) {
            event('win','星标越过终点');
            win=W.round(time());
          }
        },
        result:()=>({ok:win!==null,win,ring,gate,travel:W.round(travel)})
      };
    }
  };
  if (typeof module !== 'undefined') module.exports=W;
})();
