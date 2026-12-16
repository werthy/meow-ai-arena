// One pose per physical block, including the roof halves and both spinning bars.
(function(){
  'use strict';
  const I=Workshop,T=StreetKit;
  const navy=0x21394a,cream=0xfff0ce,red=0xd8462b,coral=0xff6231,oak=0x93542e,
    brown=0x633721,gold=0xffc443,slate=0x234c78;
  function yard({box,put,cone,cyl,ball,poly}){
    const bush=(x,y,z,w,h,d,c)=>put(null,poly,c,x,y,z,w,h,d);
    const path=(c,x,y,z,w,h,d)=>box(null,c,x,y,z,w,h,d);
    const tree=(x,z,s,i)=>{
      put(null,cyl,0x8e5c3e,x,s*0.45,z,s*0.22,s,0.22*s);
      if(i%3===0){
        bush(x,s*1.22,z,s*1.06,s*1.45,s*0.99,0x408366);
        bush(x-s*0.19,s*1.46,z+s*0.08,s*0.84,s*1.22,s*0.87,0x7caa55);
      }else{
        for(let j=0;j<3;j++){
          const w=(1.38-0.26*j)*s;
          put(null,cone,[[0x25614f,0x277760,0x478d68],[0x428359,0x60a055,0x86b852]][i%2][j],
            x,s*(0.98+j*0.38),z,w,s*1.22,w);
        }
      }
    };
    // Quiet background to keep the only moving mill easy to spot.
    for(let i=-5;i<=6;i++){
      const x=i*8,z=-26+Math.cos(i*2.1)*4;
      bush(x,-4,z,22,13+6*Math.cos(3.8*i),20,0x7eb3bc);
      bush(x+1,-3,z+7,14,11+2*Math.cos(i),12,i%2?0x83b890:0x70a790);
      for(const [u,v,w] of [[-1.64,0,2.8],[-0.2,0.32,3.25],[1.36,0,2.65],[2.6,-0.22,1.58]]){
        put(null,ball,0xfffcf1,x*1.42+u,6.3+2.2*Math.sin(i*5)+v,z+3,w,w*0.42,w*0.7,0,0,0,'mist');
      }
    }
    path(0x9abc64,6,-0.36,0,88,0.6,60);
    for(let i=-9;i<19;i++)tree(i*2.6,-12+Math.cos(i)*1.6,0.7+0.8*Math.cos(3*i)**2,i+12);
    for(const [x,z,s,i] of [[-4,-5,1.7,4],[2,-8,1.3,5],[8,-7,0.84,3],[13,-9,1.2,1],
      [17,-6,1.5,2],[18.7,-5,1.88,3],[22,3,1.45,0],[-7,2,1.7,1]])tree(x,z,s,i);
    for(const z of [-5.2,5.2]){
      for(let i=-5;i<=14;i++){
        const x=i*2.1;
        if(z<0){
          path(0xc39963,x,0.31,z,0.13,0.8,0.13);
          path(0xffdc95,x,0.72,z,0.16,0.06,0.16);
          path(0xe9be7c,x+1.05,0.45,z,2.11,0.17,0.11);
        }
        for(let j=0;j<3;j++){
          const y=0.28+0.21*Math.cos(i*2.1+j*3.7);
          bush(x+j*0.5,y*0.32-0.14,z+Math.cos(i*j)*0.22,0.9,y+0.31,0.81,[0x729938,0x92af42,0x5d9137][j]);
        }
        if(i%3===0)continue;
        for(let j=0;j<3;j++){
          const w=0.09+0.05*Math.cos(j*3.1+i*2.9);
          bush(x+j*0.25,0.03,z+(z<0?0.87:-0.7)+0.21*Math.sin(i+j),w,0.15,w,j?gold:cream);
        }
      }
    }
    // Pale stone paving marks the road through the blue gate.
    path(0xbb894f,7,-0.10,0,36,0.15,3.95);
    for(let i=-8;i<18;i++)for(let j=-1;j<=1;j++){
      path([0xffdda5,0xf8d296,0xfbd79e][(i*11+j+120)%3],
        i*1.4+0.48*Math.abs(j),-0.046,j*1.17,1.373,0.09,1.145);
    }
    for(const s of [-1,1])for(let i=-11;i<=24;i++){
      path(i%2===0?0xe6b773:0xeabb84,i,-0.052,s*1.864,0.977,0.10,0.205);
      path(0xa9c460,i,-0.089,s*2.61,1.01,0.16,1.23);
    }
  }
  function masonry(k,o,p){
    const {box,disc}=k,[w,h,d]=o.size;
    const top=o.style==='crown',arch=o.style==='arch';
    const c=top?0x3175c8:arch?0x2763af:[0x4287cf,0x3574c2,0x478adb][Math.floor(o.at[1])%3];
    box(p,c,0,0,0,w-0.014,h-0.028,d-0.019);
    box(p,top?0x80c5f7:0x68a8e1,0,h/2-0.044,0,w,0.075,d-0.01);
    box(p,0x224c85,0,0.037-h/2,0,w,0.056,d-0.01);
    if(top)return;
    for(const s of [-1,1]){
      const x=s*w/2,z=s*d/2;
      box(p,slate,0,-h*0.04,z,w*0.44,0.08,0.02);
      if(arch){
        box(p,navy,x,0,0,0.036,h*0.87,0.58);
        box(p,0xffc84d,x+s*0.024,0,0,0.039,h*0.53,h*0.53,0,0,Math.PI/4);
        for(const j of [-1,1])box(p,0xb7e8f2,x+s*0.014,0,j*1.58,0.035,0.09,1.94);
      }else{
        const a=o.style==='post'||o.at[1]>1.1;
        if(a)box(p,slate,x,-0.04,0,0.03,h*0.40,0.15);
        box(p,0x70a7d7,x,h*0.19,s*0.29*d,0.019,0.09,d*0.2);
      }
    }
    if(arch){
      disc(p,navy,0,0,d/2+0.02,0.42,0.047);
      disc(p,cream,0,0,d/2+0.046,0.26,0.054);
    }
  }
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
  function trim(k,o,p,airborne){
    if(!o.own||o.kind!=='beam')return;
    const {box,disc}=k,[w,h,d]=o.size;
    if(!airborne){
      for(const s of [-1,1]){
        box(p,navy,w/2,0,s*0.36,0.035,0.26,0.28);
        box(p,0xffe885,w/2+0.022,0,s*0.36,0.04,0.145,0.21);
        box(p,0x007b78,0,0,s*(d/2+0.015),0.85,0.48,0.028);
        for(let j=-1;j<=1;j++)box(p,cream,0.19*j,0,s*(d/2+0.037),0.073,0.27,0.022,-0.32);
      }
    }else if(o.id===0){
      box(p,0xf5a430,0,h/2,0,0.45,0.02,d*0.95);
      for(const s of [-1,1]){
        box(p,navy,w/2,0,s*0.24,0.05,0.23,0.25);
        box(p,cream,w/2+0.018,0.034,s*0.24,0.041,0.098,0.13);
      }
    }else{
      for(const s of [-1,1]){
        box(p,gold,0,0,s*(d/2+0.016),w*0.64,h,0.043);
        box(p,0xc95923,0,0.11,s*0.38,w*0.91,0.022,0.102);
      }
      disc(p,navy,0,0,(o.at[2]>0?1:-1)*0.49,0.16,0.024);
    }
  }
  function mark(k,o){
    // Follow the actual displaced block, including a loose cap flying away.
    const p=new T.Object3D();
    for(let axis=0;axis<3;axis++)for(const a of [-1,1])for(const b of [-1,1]){
      const i=(axis+1)%3,j=(axis+2)%3,at=[0,0,0],wh=[0.056,0.056,0.056];
      at[i]=a*o.size[i]/2;at[j]=b*o.size[j]/2;wh[axis]=o.size[axis]+0.051;
      k.box(p,0xff9b24,...at,...wh,0,0,0,'flat');
    }
    return p;
  }
  function paintMill(kit,o,p){
    if(o.kind==='storey'||o.kind==='millhouse')tower(kit,o,p);
    else if(o.kind==='sails')sails(kit,o,p);
    else if(o.kind==='ramp')roof(kit,o,p);
  }
  function decorate(kit,run,poses){
    yard(kit);
    for(const o of run.shapes){
      const p=poses[o.id];
      if(o.own)trim(kit,o,p,run.design.fans.length>0);
      else if(o.kind==='wall'||o.kind==='gate')masonry(kit,o,p);
      else paintMill(kit,o,p);
    }
    const markers=run.events.filter(e=>e.type==='damage').map(({part,tick})=>
      ({id:part,tick,p:mark(kit,run.shapes[part])}));
    return t=>{
      for(const {p,id,tick} of markers){
        p.scale.setScalar(t<tick?0:1);
        const offset=t*run.stride+id*7;
        p.position.fromArray(run.frames,offset);p.quaternion.fromArray(run.frames,offset+3);
      }
    };
  }
  Object.assign(I.courtyard,{decorate,paintMill});
})();
