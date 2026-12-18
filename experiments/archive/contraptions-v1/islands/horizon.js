(function () {
  'use strict';
  const T=StreetKit,I=Workshop,pi=Math.PI;
  const ink=0x35495b,fog=0xfff4d7,red=0xef5537,navy=0x1f5171,honey=0xffbf48;
  function horizon(k,run) {
    const {put,box,poly,ball,cyl,cone,bell,disc}=k;
    const site=run.scene||I.sites[run.course],region=site.region||(run.water?'sea':'mill');
    const sea=region==='sea'||!!run.water,sky=region==='sky'||region==='breeze',mill=region==='mill';
    const ticks=[];
    const level=sea?-0.2:sky?-5.6:-1.3;
    const round=(color,x,y,z,w,h,d)=>put(null,poly,color,x,y,z,w,h,d);
    const cube=(color,...args)=>box(null,color,...args);
    const cloud=(x,y,z,w)=>{
      for (const [dx,dy,r] of [[-0.39,0,0.41],[-0.17,0.08,0.6],[0.12,0.04,0.44],[0.34,0,0.33]]) {
        put(null,ball,0xfffcf1,x+dx*w,y+dy*w,z,r*w,r*w*0.49,r*w,0,0,0,'mist');
      }
    };
    const tree=(x,y,z,s,j)=>{
      put(null,cyl,0x95603d,x,y+0.4*s,z,s*0.2,s*0.8,s*0.2);
      for (let i=0;i<2;i++) {
        const r=s*(1.04-i*0.27),color=j%3===0?[0x23776f,0x44ac7d]:j%3===1?[0x569465,0x86b859]:[0x227776,0x32998c];
        put(null,cone,color[i],x,y+(0.95+i*0.49)*s,z,r,1.23*s,r);
      }
    };
    const islet=(x,z,y,r,h)=>{
      round(sea?0x8ab9ad:0xa4bec2,x,y-h*0.52,z,r*1.96,h*1.28,r*1.25);
      round(sea?0xa9d460:0x8cc86c,x,y-0.22*r,z,r*2,0.64*r,r*1.32);
      for (let j=-3;j<=3;j+=2) tree(x+j*r*0.2,y,z+(j%3)*0.26,0.68+0.24*Math.cos(x*j),j+3);
    };
    const house=(x,y,z,s)=>{
      cube(fog,x,y+s*0.49,z,s*1.48,s,s);
      for (const sign of [-1,1]) {
        cube(red,x+0.436*s*sign,y+1.18*s,z,1.087*s,s*0.15,s*1.22,-sign*0.59);
        cube(navy,x+sign*0.5*s,y+0.61*s,z+s*0.505,0.24*s,0.26*s,0.067*s);
      }
      cube(ink,x,y+0.31*s,z+s*0.51,s*0.35,s*0.62,s*0.06);
      cube(0xcb764e,x+s*0.52,y+1.3*s,z-0.18*s,s*0.23,0.68*s,0.26*s);
    };
    const tower=(x,y,z)=>{
      for (let i=0;i<5;i++) {
        const w=1.56-i*0.098;
        put(null,cyl,i%2?red:fog,x,y+0.395+0.79*i,z,w,0.8,w);
        if (!(i%2)) cube(navy,x,y+0.38+0.79*i,z+w*0.49,0.23,0.43,0.1);
      }
      put(null,cyl,ink,x,y+4,z,1.9,0.19,1.9);
      put(null,cyl,honey,x,y+4.48,z,1.02,0.8,1.02);
      for (const s of [-1,1]) cube(ink,x+s*0.41,y+4.5,z+0.24,0.09,0.9,0.11);
      put(null,cone,red,x,y+5.14,z,1.61,0.82,1.61);
      put(null,cyl,ink,x,y+5.63,z,0.065,0.44,0.065);
      cube(red,x+0.31,y+5.75,z,0.64,0.32,0.045,-0.07);
    };
    const windmill=(x,y,z)=>{
      put(null,bell,0xffe8bc,x,y+1.42,z,2.14,3.28,2.14);
      put(null,cone,red,x,y+3.52,z,2.35,1.25,2.35);
      cube(navy,x,y+0.53,z+0.9,0.5,1.14,0.23);
      const blades=new T.Object3D();
      blades.position.set(x,y+2.68,z+1.15);
      for (let i=0;i<4;i++) {
        const a=i*pi/2;
        box(blades,0xa0543c,1*Math.cos(a),1*Math.sin(a),0,2,0.08,0.08,a);
        box(blades,fog,1.45*Math.cos(a),1.45*Math.sin(a),0.05,1.38,0.39,0.13,a);
      }
      disc(blades,red,0,0,0.12,0.44,0.18);
      ticks.push(t=>{blades.rotation.z=0.53-t*0.005});
    };
    const balloon=(x,y,z,size)=>{
      const a=new T.Object3D();
      put(a,poly,red,0,0,0,size*1.1,size*1.31,size*1.12);
      put(a,cyl,fog,0,0.02,0,size*1.09,size*0.26,size*1.09);
      box(a,0x81593f,0,-0.91*size,0,size*0.41,size*0.31,size*0.37);
      for (const s of [-1,1]) box(a,ink,s*size*0.18,-size*0.67,0,0.044,size*0.42,0.044,-s*0.24);
      ticks.push(t=>a.position.set(x+t/1200,y+0.19*Math.sin(t/85),z));
    };
    for (let i=-6;i<=7;i++) {
      const x=i*7.2+2,z=-31+5*Math.cos(i*4);
      const h=16+6*Math.sin(i*4.16);
      round(0x70afbe,x,level-4,z,21,h,14);
      round(i%2?0x76be9a:0x85c4aa,x-5,level-4.4,z+8,18,h*0.72,9.2);
      cloud(x+2,6.8+2.4*Math.cos(10*i),z+6,4.8+2*Math.sin(i));
    }
    if (sea) {
      islet(-6,-10,0.6,4.3,5);
      islet(13,-12,0.5,4.9,6);
      islet(25,-15,1.5,6,6);
      tower(12,0.85,-11.7);
      house(-5.5,0.83,-9,1.24);
      for (let i=0;i<7;i++) {
        cube(0x805339,-5+i*0.88,-0.56,-6.92,0.15,2.1,0.16);
        cube(0xd5a265,-5+i*0.88,0.27,-6.92,0.89,0.16,1.15);
      }
      for (let i=0;i<4;i++) {
        const x=1.5+i*0.72,y=3.88+0.35*Math.cos(i*2);
        for (const s of [-1,1]) cube(0x467891,x+0.104*s,y,-10-i,0.26,0.052,0.055,s*0.37);
      }
    } else {
      if (!sky) {
        cube(0x8ac265,3,-1.82,-14,55,1.65,11.4);
        for (let j=-10;j<=18;j++) tree(j*1.45,-1,-10-2*Math.cos(j*7),0.76+0.5*(1+Math.cos(4*j)),j+10);
        for (const x of [-12,-4,5,11,21]) islet(x,-15,-0.72+Math.cos(x),4,4.5);
        if (region==='loom') {
          for (const [i,x] of [-9,-0.5,8.5,17].entries()) {
            const z=-14-i%2*2;
            cube(0xf3ce85,x,0.18,z,5.2,2.6,2.5);
            for (const s of [-1,1]) {
              cube(navy,x+s*1.25,2,z,3.06,0.26,3.06,-s*0.48);
              cube(0xa97645,x+s*1.82,0.12,z+1.28,0.28,2.56,0.23);
              cube(ink,x+s*1.27,0.14,z+1.26,0.61,1.08,0.06);
              for (const j of [-1,1]) cube(honey,x+s*1.27,0.14+j*0.23,z+1.31,0.51,0.38,0.08);
            }
            disc(null,navy,x,1.46,z+1.29,1.35,0.17);
            disc(null,fog,x,1.46,z+1.42,1.12,0.14);
            for (let j=0;j<12;j++) {
              const a=j*pi/6;
              cube(ink,x+0.46*Math.cos(a),1.46+0.46*Math.sin(a),z+1.51,0.12,0.044,0.05,a);
            }
            cube(red,x+0.1,1.6,z+1.54,0.41,0.075,0.047,0.95);
            cube(navy,x-0.12,1.4,z+1.56,0.31,0.09,0.047,0.46);
            cube(ink,x,-0.31,z+1.27,1.13,1.96,0.08);
          }
          balloon(4.6,4.8,-17,1.2);
        } else if (region==='garden') {
          for (const x of [-8,0,9,18]) {
            const z=-14-Math.abs(x)%3;
            put(null,cyl,0xffdbac,x,0.1,z,3.22,2.3,3.22);
            for (const s of [-1,1]) cube(navy,x+s*0.64,0.35,z+1.48,0.49,0.74,0.12);
            put(null,cyl,0xb43656,x,1.27,z,3.66,0.25,3.66);
            put(null,cone,0xf76579,x,2.27,z,3.7,1.93,3.7);
            put(null,cone,0xffda9f,x,2.64,z,2.41,1.22,2.41);
            put(null,cyl,ink,x,3.52,z,0.078,1.08,0.078);
            cube(0xd13e66,x+0.36,3.85,z,0.74,0.39,0.08);
          }
          balloon(4.5,5.1,-17,1.35);
        } else if (region==='station') {
          for (const x of [-5.5,7,19]) {
            cube(0xe5924f,x,0,-11,5.4,2.4,2.8);
            cube(fog,x,1.2,-11,5.7,0.24,3);
            cube(0xc34828,x,1.55,-11,5.8,0.54,3.1);
            for (const i of [-1,0,1]) {
              cube(ink,x+1.68*i,-0.06,-9.59,1.17,1.88,0.05);
              cube(honey,x+1.68*i,0.46,-9.53,0.89,0.61,0.06);
              cube(ink,x+1.68*i,0.46,-9.47,0.08,0.66,0.06);
            }
            cube(fog,x,2.38,-10.3,2.4,1.47,0.28);
            for (const s of [-1,1]) cube(red,x+s*0.57,2.62,-10.12,1.38,0.1,0.08,s*0.61);
          }
          house(0,-0.3,-15,1.4);
          balloon(-12,5.5,-14,1.45);
        } else if (region==='magnet') {
          for (const x of [-6,6.5,19]) {
            cube(0xf6d4a0,x,0,-11,4.7,2.5,2.7);
            cube(0x3a7480,x,1.35,-11,5.1,0.38,3.12);
            for (const i of [-1,0,1]) cube(ink,x+1.46*i,0.37,-9.62,0.88,0.96,0.08);
            const magnet=new T.Object3D();
            box(magnet,ink,0,-0.82,0,2.25,0.47,0.46);
            for (const s of [-1,1]) {
              box(magnet,s===1?red:0x2a66cd,s*0.885,0,0,0.48,1.66,0.46);
              box(magnet,0xf7ecd5,s*0.885,0.91,0,0.48,0.26,0.46);
            }
            ticks.push(t=>{magnet.position.set(x,2.52,-11);magnet.rotation.y=Math.cos(t/73+x)*0.57});
          }
        } else if (region==='signal') {
          for (const x of [-7,7]) {
            cube(0xfbe4bb,x,0.35,-10,2.9,2.7,2.35);
            cube(0x5f4e8a,x,1.84,-10,3.33,0.36,2.79);
            cube(0x875eb1,x,2.16,-10,2.37,0.36,2.21);
            cube(ink,x,2.93,-10,0.14,2.1,0.14);
            for (const s of [-1,0,1]) cube(navy,x+s*0.87,0.57,-8.81,0.53,1.02,0.055);
            put(null,ball,honey,x,3.93,-10,0.35,0.35,0.35);
            const hand=new T.Object3D();
            box(hand,ink,0,0,0,2.19,0.09,0.12);
            for (const s of [-1,1]) box(hand,s===1?honey:red,s*0.83,0,0,0.8,0.33,0.14);
            ticks.push(t=>{hand.position.set(x,3.27,-9.88);hand.rotation.z=Math.sin(t/43+x)*0.63});
          }
          house(0,-0.66,-14,1.14);
          balloon(13.8,5.6,-13,1.48);
        } else if (mill) {
          windmill(6.1,-0.59,-9.4);
          house(-5,-0.5,-10,1.34);
          house(9.6,-0.72,-10,1.43);
        } else {
          windmill(10.3,-0.25,-10);
          house(3,-0.5,-11.5,1.7);
          balloon(-3.4,4.7,-13,1.78);
        }
      } else {
        for (const [x,z,y] of [[-6,-12,-1],[9,-17,-3],[17,-11,-2]]) islet(x,z,y,3.9,8);
        if (run.course==='hover') {
          balloon(5.1,5.7,-8.5,1.65);balloon(-8.4,4.25,-13,2.16);
        } else {
          balloon(11.5,6.6,-8.5,1.62);balloon(-4,4.2,-13,2.45);
        }
        for (let i=-6;i<=8;i++) cloud(i*5,-2.6+Math.cos(i*4),-8-2*(i%2),4.22);
      }
    }
    return tick=>{for (const fn of ticks) fn(tick)};
  }
  I.horizon=horizon;
})();
