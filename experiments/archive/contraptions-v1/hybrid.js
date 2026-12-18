(function () {
  'use strict';
  const lab = typeof module !== 'undefined' ? require('./machines.js') : Mill;
  // Local -X becomes up, +Y becomes forward after the arm turns clockwise.
  lab.scoop=function scoop({length,rate,pivot,reach,inset,lip,ramp=0,rib=0.18}) {
    const d=lab.folding(length,rate,pivot);
    d.name='折叠勺';
    const x=0.14-length+inset;
    d.arm.parts=[{at:[x+0.09,0.14+reach/2,0],size:[0.18,reach,0.66]}];
    if (lip>0) d.arm.parts.push({
      at:[x-lip/2,0.14+reach-0.06,0],size:[lip,0.12,0.66]
    });
    if (ramp) {
      // Small steps on the back of the tray meet the gate before the rim.
      const n=Math.max(1,Math.floor(reach/0.08));
      const w=ramp/n;
      for (let i=0;i<n;i++) {
        const h=reach*(n-i)/n;
        d.arm.parts.push({at:[x+0.18+(i+0.5)*w,0.14+h/2,0],size:[w,h,rib]});
      }
    }
    return d;
  };
  const winner={length:3.4,rate:2.95,pivot:0.45,reach:0.44,inset:0,lip:0.3,ramp:2.9,rib:0.08};
  lab.designs.ramp = { ...lab.scoop(winner),name:'台阶勺' };
  lab.designs.hybrid = { ...lab.scoop({...winner,ramp:0}),name:'光背勺' };
  if (typeof module !== 'undefined') module.exports=lab;
})();
