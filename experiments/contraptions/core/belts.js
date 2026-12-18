// Passive transmission between two parallel pins on a shared carrier.
// The rotors turn relative to the carrier, which receives the reaction torque.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./fields.js'):Workshop;
  const {Vector3:V,Quaternion:Q}=StreetKit;
  function inverse(body,{x,y,z}) {
    // Rapier exposes sqrt(I^-1). The squared length of its product with
    // the unit shaft axis is the inverse angular mass along that axis.
    const m=body.effectiveWorldInvInertiaSqrt();
    return (m.m11*x+m.m12*y+m.m13*z)**2+(m.m21*x+m.m22*y+m.m23*z)**2+(m.m31*x+m.m32*y+m.m33*z)**2;
  }
  function belt(e,link,index) {
    const {from,ratio,torque}=link.belt;
    const carrier=e.parts.get(link.a).b,input=e.parts.get(from).b,output=e.parts.get(link.b).b;
    const axis=new V(),q=new Q(),local=new Q(),force=new V();
    let peak=0,slipping=0,longest=0,total=0,slipStep=null,last=0,twist=0;
    let oldInput=0,oldOutput=0,shownInput=0,shownOutput=0,left=0,right=0;
    const arc=x=>Math.atan2(Math.sin(x),Math.cos(x));
    function angle(rotor) {
      local.copy(rotor.rotation()).premultiply(q);
      return 2*Math.atan2(local.z,local.w);
    }
    function read(advance=false) {
      axis.set(0,0,1).applyQuaternion(q.copy(carrier.rotation())).normalize();
      // A motor can correct its instantaneous velocity during a solver
      // substep. Actual travel between poses includes all those corrections.
      q.invert();
      const a=angle(input),b=angle(output);
      if (advance) {
        left=arc(a-oldInput)/e.dt;right=arc(b-oldOutput)/e.dt;
        oldInput=a;oldOutput=b;
      } else {
        // Report the speed the viewer actually sees from frame to frame.
        left=arc(a-shownInput)*I.fps;right=arc(b-shownOutput)*I.fps;
        shownInput=a;shownOutput=b;
      }
    }
    function apply(shafts) {
      read(true);
      const error=right-ratio*left;
      // When several belts drive the same tiny rotor their torque corrections
      // are simultaneous. Bound the combined response by sharing its inertia
      // across constraints (squared sum <= count times sum of squares).
      const inv=shafts.get(output)*inverse(output,axis)+ratio**2*shafts.get(input)*inverse(input,axis)+
        (ratio-1)**2*shafts.get(carrier)*inverse(carrier,axis);
      // Tension depends on stretch as well as relative velocity. Keep the
      // actual change between steps (including contacts and motor reactions).
      // An implicit spring avoids overshoot on light rotors. Plastic slip
      // sheds excess extension rather than winding it up indefinitely.
      const k=78,c=1.5*Math.sqrt(k/Math.max(inv,1e-9)),h=e.dt;
      const scale=1+(c+k*h)*h*inv;
      const maxTwist=torque*scale/k;
      const free=twist+error*h;
      twist=Math.min(maxTwist,Math.max(-maxTwist,free));
      const raw=-(k*twist+(c+k*h)*error)/scale;
      last=Math.min(torque,Math.max(-torque,raw));
      peak=Math.max(peak,Math.abs(last));
      if (last) {
        output.addTorque(force.copy(axis).multiplyScalar(last),true);
        input.addTorque(force.copy(axis).multiplyScalar(-ratio*last),true);
        if (ratio!==1) carrier.addTorque(force.copy(axis).multiplyScalar((ratio-1)*last),true);
      }
      if (Math.abs(free)>maxTwist+0.05*h) {
        total++;slipping++;longest=Math.max(slipping,longest);
        if (slipStep===null&&slipping>=Math.round(e.rate*0.08)) {
          slipStep=e.index;
          e.event('slip',from+' → '+link.b+' 传动带打滑',{belt:index});
        }
      } else slipping=0;
    }
    function record(out,offset) {
      read();
      out[offset]=left;out[offset+1]=right;out[offset+2]=last;
      out[offset+3]=slipping>0?1:0;
    }
    function summary() {
      return {index,peak:I.round(peak),slipStep,total,longest};
    }
    return {index,apply,record,summary,bodies:[carrier,input,output]};
  }
  I.belt=belt;
  if (typeof module!=='undefined') module.exports=I;
})();
