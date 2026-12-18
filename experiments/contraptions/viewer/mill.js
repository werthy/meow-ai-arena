// One pose per physical block, including the roof halves and both spinning bars.
(function(){
  'use strict';
  const I=Workshop;
  const navy=0x21394a,cream=0xfff0ce,red=0xd8462b,coral=0xff6231,oak=0x93542e,
    brown=0x633721,gold=0xffc443;
  function tower(k,o,p){
    const {box,disc}=k,[w,h,d]=o.size;
    const upper=o.kind==='millhouse',base=o.style==='door';
    box(p,upper?red:cream,0,0,0,w-0.015,h-0.01,d-0.014);
    for(const s of [-1,1]){
      box(p,upper?brown:oak,0,s*(h/2-0.064),0,w+0.022,0.106,d+0.022);
      for(const q of [-1,1]){
        box(p,upper?brown:0xa9592c,q*(w/2-0.052),0,s*(d/2-0.052),0.115,h-0.15,0.115);
      }
      if(upper){
        box(p,0xff8533,0,0,s*d/2,w-0.22,0.13,0.026);
        box(p,0xe17131,s*w/2,0,0,0.027,0.13,d-0.22);
      }else{
        const z=s*d/2;
        if(base){
          box(p,oak,0,-0.11,z,0.69,0.93,0.032);
          box(p,0x582c26,0,-0.13,z+s*0.021,0.55,0.84,0.034);
          for(let j=-1;j<=1;j++)box(p,0xc34226,j*0.17,-0.14,z+s*0.049,0.143,0.78,0.035);
          disc(p,gold,0.15,-0.14,z+s*0.075,0.088,0.024);
          for(const b of [-1,1])box(p,0xe8b469,b*0.61,0.12*b,z,0.33,0.089,0.03);
        }else{
          box(p,oak,0,0,z,0.48,0.66,0.035);
          box(p,navy,0,0,z+s*0.03,0.36,0.56,0.035);
          box(p,gold,0,0,z+s*0.05,0.29,0.47,0.028);
          box(p,navy,0,0,z+s*0.074,0.04,0.5,0.04);
          box(p,navy,0,0,z+s*0.075,0.31,0.045,0.04);
          for(const b of [-1,1])box(p,oak,b*0.45,0,z,0.095,1.12,0.03,b*-0.5);
        }
        const edge=s*w/2;
        box(p,oak,edge,0,0,0.025,0.65,0.48);
        box(p,navy,edge+s*0.018,0,0,0.027,0.55,0.36);
        box(p,gold,edge+s*0.037,0,0,0.025,0.38,0.18);
        box(p,oak,edge+s*0.043,-0.32,0,0.08,0.09,0.65);
      }
    }
    if(upper){
      disc(p,oak,0,0,0.84,0.64,0.10);
      disc(p,gold,0,0,0.97,0.31,0.28);
    }
  }
  function roof({box,put,tri},o,p){
    const s=o.style==='rise'?1:-1,a=s*Math.atan(0.8),r=Math.hypot(1,0.8);
    put(p,tri[s],0xc7371d,0,0,0,1,0.8,2);
    for(let i=0;i<4;i++){
      const x=(i-1.5)*0.25;
      box(p,i%2?red:coral,x,s*0.8*x+0.016,0,r*0.25+0.016,0.052,2.03,a);
      box(p,0xa4291b,x-0.115*s,s*0.8*x-0.062,0,r*0.034,0.075,2.052,a);
    }
    for(const j of [-1,1]){
      box(p,0x8e3022,0,0,1.017*j,r+0.048,0.088,0.055,a);
      box(p,brown,0,-0.388,j*1.007,1.03,0.10,0.05);
    }
    box(p,red,s*0.448,0.385,0,0.107,0.089,2.07);
  }
  function sails({box,disc},o,p){
    const tall=o.style==='vertical';
    const panel=(color,x,y,z,w,h,d)=>tall?box(p,color,-y,x,z,h,w,d):box(p,color,x,y,z,w,h,d);
    panel(brown,0,0,tall?-0.02:0,4.8,0.125,0.16);
    for(const s of [-1,1]){
      panel(0xffe6a4,s*1.59,0,0,1.53,0.34,0.13);
      for(const j of [-1,1])panel(oak,s*1.59,j*0.17,0,1.58,0.047,0.18);
      for(let j=0;j<5;j++)panel(0xb56230,s*(0.87+j*0.33),0,0,0.033,0.329,0.151);
      panel(red,s*2.226,0,0,0.247,0.36,0.18);
      panel(cream,s*2.07,0,0,0.06,0.36,0.183);
      panel(brown,s*2.38,0,0,0.04,0.373,0.18);
    }
    if(!tall){
      disc(p,brown,0,0,0.08,0.57,0.13);
      disc(p,gold,0,0,0.16,0.421,0.12);
      disc(p,red,0,0,0.23,0.22,0.09);
    }
  }
  function paintMill(kit,o,p){
    if(o.kind==='storey'||o.kind==='millhouse')tower(kit,o,p);
    else if(o.kind==='sails')sails(kit,o,p);
    else if(o.kind==='ramp')roof(kit,o,p);
  }
  I.paintMill=paintMill;
})();
