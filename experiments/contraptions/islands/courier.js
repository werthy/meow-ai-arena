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
    return {deck,wheels,on,touched,straight};
  }
  I.courier=courier;
  if (typeof module!=='undefined') module.exports=I;
})();
