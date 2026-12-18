// A guest trolley is part of the scenery. Its four cylinders turn on
// real axles. It has no target position, steering assist or reset trigger.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {centre,upright,tilt}=I.field;
  function courier(e,x,{drive=0,roll=0,drag=0.012}={}) {
    const deck=e.item('courier',[x,0.61,0],[2.45,0.36,1.16],{mass:1.1,friction:0.97,metal:true});
    const wheels=[],radius=0.42;
    const move=o=>o.b.setLinvel({x:roll,y:0,z:0},true);
    if (roll) move(deck);
    for (const side of [-1,1]) for (const end of [-1,1]) {
      const at=[x+end*0.85,0.43,side*0.74];
      const wheel=e.item('wheel',at,[0.84,0.84,0.22],{mass:0.12,friction:1.15,style:'guest'});
      const motor=e.pin(deck,wheel,at);
      motor.setContactsEnabled(false);
      motor.configureMotorVelocity(-drive/radius,drive?3:drag);
      if (roll) {move(wheel);wheel.b.setAngvel({x:0,y:0,z:-roll/radius},true)}
      wheels.push(wheel);
    }
    const on=road=>wheels.some(w=>e.contact(w,road));
    const touched=()=>e.touched(deck)||wheels.some(w=>e.touched(w));
    const straight=()=>upright(deck)>=tilt(27)&&Math.abs(centre(deck).z)<=2.1;
    const local=new StreetKit.Vector3(),q=new StreetKit.Quaternion();
    const carrying=()=>{
      if (!e.main||!e.touched(deck,true)) return false;
      local.copy(centre(e.main)).sub(centre(deck)).applyQuaternion(q.copy(deck.b.rotation()).conjugate());
      return local.y>=deck.size[1]/2&&Math.abs(local.x)<=deck.size[0]/2&&Math.abs(local.z)<=deck.size[2]/2;
    };
    // Judge contact every step. Debounce only the replay labels so a bounce
    // of one or two simulation steps does not mask a later real separation.
    let boarded=null,away=0,returns=0;
    function passenger() {
      const on=carrying(),interval=Math.round(0.1*e.rate);
      if (on) {
        if (boarded===null) {
          boarded=e.index;
          e.event('point','星标搭上了邮车');
        } else if (away>=interval&&returns<3) {
          e.event('point','星标重新落回车上');returns++;
        }
        away=0;
      } else if (boarded!==null&&++away===interval&&returns<3) {
        e.event('point','星标离开车板 0.1 秒');
      }
      return on;
    }
    return {deck,wheels,on,touched,straight,passenger,get boarded(){return boarded}};
  }
  I.courier=courier;
  if (typeof module!=='undefined') module.exports=I;
})();
