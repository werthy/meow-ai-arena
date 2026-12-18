// Replay props share each collider's pose. The rope and paint have no collision.
(function(){
  'use strict';
  const dark=0x422d28,oak=0xa45629,light=0xffc266,ivory=0xffefd2,
    ink=0x253945,red=0xc8432a,teal=0x006d6d,brass=0xe89025,gold=0xffca50;

  function log({disc,box},p,index){
    const band=[0xff6226,0x0b8889,0xffc429][index];
    disc(p,oak,0,0,0,0.60,1.98);
    for(let i=0;i<10;i++){
      const a=2*Math.PI*i/10;
      box(p,i%2?0xa16a39:0x773d28,0.293*Math.cos(a),0.293*Math.sin(a),0,0.022,0.07,1.88,a);
    }
    for(const s of [-1,1]){
      disc(p,band,0,0,s*0.71,0.622,0.117);
      disc(p,dark,0,0,s*0.80,0.618,0.034);
      for(const [w,z,c] of [[0.56,0.99,light],[0.43,1,oak],[0.38,1.009,light],
        [0.223,1.016,oak],[0.18,1.025,light],[0.064,1.033,dark]])disc(p,c,0,0,z*s,w,0.014);
    }
  }
  function dock({box}){
    for(const s of [-1,1]){
      box(null,teal,84,0.037,s*2.84,20,0.026,0.26);
      box(null,ivory,84+s*9.94,0.038,0,0.12,0.022,6);
      for(let i=0;i<10;i++)box(null,ivory,75+i*2,0.052,s*2.84,0.7,0.012,0.16);
      for(const z of [-1.45,1.45]){
        box(null,teal,84+s*1.12,0.039,z,0.21,0.018,1.3);
        box(null,ivory,84+s*0.8,0.04,z,0.21,0.018,1.3);
      }
    }
  }
  function frame({box,disc},o,p){
    const [w,h,d]=o.size;
    box(p,red,0,0,0,w,h,d);
    if(o.kind==='post'){
      for(const y of [-4.57,-3.9,3.9,4.65]){
        box(p,ink,0,y,0,0.65,0.28,0.65);
        box(p,gold,0,y+0.05,0,0.665,0.066,0.665);
      }
      for(const s of [-1,1])box(p,0xec6c37,s*0.27,0,0,0.072,7.45,0.55);
    }else{
      box(p,ink,0,0.23,0,w+0.12,0.17,d+0.23);
      for(const z of [-4.46,-2.65,-0.42,0.42,2.65,4.46]){
        box(p,oak,0,-0.05,z,w+0.028,0.51,0.25);
        box(p,light,0,0,z,w+0.045,0.36,0.12);
      }
      disc(p,ink,0,-0.3,0,0.33,1.24);
    }
  }
  function bell({box,disc},p){
    // A rectangular bronze temple bell. The raised trim follows the box's
    // actual outline and the decorative hanger runs up to its revolute pivot.
    box(p,brass,0,-0.05,0,1.54,1.67,1.74);
    box(p,0xffb638,0,0.75,0,1.38,0.3,1.56);
    box(p,ink,0,1.47,0,0.12,1.08,0.12);
    for(const s of [-1,1]){
      box(p,dark,s*0.25,1.42,0,0.09,1.12,0.1,s*0.42);
      disc(p,ink,0,2,s*0.35,0.38,0.07);
      disc(p,gold,0,2,s*0.396,0.23,0.06);
      for(const q of [-1,1])box(p,gold,s*0.735,-0.008,q*0.831,0.1,1.37,0.115);
      disc(p,0xa35221,0,0.035,s*0.884,0.85,0.04);
      disc(p,gold,0,0.035,s*0.914,0.68,0.04);
      box(p,red,0,0.035,s*0.944,0.318,0.318,0.04,Math.PI/4);
    }
    for(const [y,h,c] of [[-0.796,0.19,ink],[-0.644,0.13,gold],[0.59,0.12,gold],[0.73,0.07,oak]])
      box(p,c,0,y,0,1.61,h,1.81);
    box(p,0x40291f,0,-0.889,0,1.39,0.03,1.6);
  }
  function decorate(k,r,poses){
    let n=0;
    if(r.task==='timber')dock(k);
    for(const o of r.shapes)if(!o.own){
      const p=poses[o.id];
      if(o.kind==='log')log(k,p,n++);
      else if(o.kind==='post'||o.kind==='lintel')frame(k,o,p);
      else if(o.kind==='bell')bell(k,p);
      else Workshop.paintMill(k,o,p);
    }
  }
  Workshop.paintObjectives=decorate;
})();
