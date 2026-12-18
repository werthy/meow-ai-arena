// Original miniature workshop. The scenery and fastener caps are decorative.
// Each solid object below follows a pose in the physics recording.
(function () {
  'use strict';
  const ink=0x22364b,cream=0xfff3d4,yellow=0xffbd29,red=0xe95b39;
  function country({box,put,disc,ball,cone,poly},run) {
    const river=run.course==='mail';
    box(null,0x72b79c,12,-3.68,0,155,0.2,78);
    if (river) {
      box(null,0x5bc8d4,6,-1.21,0,50,0.15,39);
      for (let j=-18;j<18;j++) {
        const x=3.7+(j+19)*2.1%4.9;
        box(null,0xbdf2df,x,-1.127,j*0.59,0.2+(j+22)%3*0.14,0.02,0.041);
      }
    }
    box(null,0x98cc82,8,-0.25,-17,136,0.44,20);
    for (let i=-6;i<11;i++) {
      const x=i*5.4;
      put(null,poly,i%2?0x64bbb5:0x88cab9,x,-0.66,-23+i%4,17,6+(i+9)%3*1.85,14);
      put(null,poly,i%2?0x9ace86:0x87cf9c,x+2.2,-0.9,-17.5,11,4.62+(i+7)%4*0.85,8.4);
      if (i%3===0) {
        for (let c=0;c<3;c++) {
          put(null,ball,0xf9ffff,x+1.4*c,4.33+Math.sin(i+c)*0.36,-18,3.39,1.05+c%2*0.77,2);
        }
      }
      const z=-9.7+(i%2)*0.48;
      for (const delta of [0,1,2.25]) {
        const bx=x+delta,h=0.88+0.58*(1+Math.cos(i*23+delta*8));
        box(null,0x945736,bx,0.33,z,0.19,1.2,0.19);
        put(null,cone,0x337961,bx,h*0.56,z,h*0.59,h*0.85,h*0.59);
        put(null,cone,0x4f9969,bx,h*0.82,z,h*0.45,h*0.72,h*0.45);
      }
    }
    // Grass verge and a line of track markers along the far side.
    for (const z of [-5.8,6.2]) {
      if (river) {
        box(null,0x9ec963,-16.75,-0.62,z,40,1.12,5.8);
        box(null,0x9ec963,33.35,-0.62,z,50,1.12,5.8);
      } else box(null,0x9ec963,10,-0.62,z,96,1.12,5.8);
    }
    for (let n=-18;n<32;n++) {
      const x=n*1.45;
      if (!river||x<2.8||x>8.6) {
        box(null,0xffeaba,x,0.25,-4.6,0.13,0.61,0.13);
        box(null,0xffda8b,x+0.73,0.31,-4.66,1.5,0.13,0.08);
        for (const z of [-3.16,3.55]) {
          put(null,poly,n%3?0x73ae55:0xb0cc54,x,0.02,z,0.51,0.42,0.49);
          put(null,poly,0x84b660,x+0.3,0.02,z,0.31,0.29,0.32);
          put(null,poly,n%4===0?red:yellow,x+0.1,0.2,z,0.12,0.12,0.12);
        }
      }
    }
    for (const x of [-13.4,-5.8,6.7,17.9,31.2]) {
      const z=-11.4;
      box(null,cream,x,1.08,z,3.26,2.16,1.62);
      for (let j=0;j<8;j++) box(null,cream,x,2.21+0.113*j,z,2.94-j*0.38,0.114,1.62);
      for (const s of [-1,1]) {
        box(null,0xe07145,x+0.91*s,2.51,z,2.23,0.2,2.32,-s*0.52);
        box(null,0x784334,x+0.9*s,2.44,z+1.19,2.25,0.12,0.12,-s*0.52);
        box(null,0xf8cf88,x+1.48*s,1.14,z+0.82,0.18,2.1,0.15);
        box(null,0x5b93a2,x+0.86*s,1.2,z+0.83,0.6,0.78,0.09);
        box(null,cream,x+0.86*s,1.2,z+0.92,0.04,0.78,0.03);
      }
      box(null,0xbb6d39,x,0.58,z+0.84,0.68,1.16,0.1);
      box(null,0xa64e38,x-1.2,2.59,z,0.5,1.32,0.46);
      disc(null,ink,x,2.04,z+0.91,0.48,0.08);
      disc(null,cream,x,2.04,z+0.97,0.32,0.06);
    }
    // A painted chequer line marks the target, never a collider.
    const finish=run.course==='stairs'?8.6:run.course==='bell'?10:null;
    if (finish!==null) {
      const h=run.course==='stairs'?3*(0.58+0.4*run.shift):0;
      for (let n=0;n<14;n++) for (let l=0;l<2;l++) {
        box(null,(n+l)%2?ink:cream,finish+l*0.18,h+0.012,(n-6.5)*0.38,0.18,0.012,0.38);
      }
      box(null,ink,finish,h+1.07,-2.38,0.074,2.14,0.074);
      for (let n=0;n<4;n++) for (let l=0;l<3;l++) {
        box(null,(n+l)%2?ink:cream,finish+0.11+n*0.21,h+2.02-l*0.193,-2.38,0.21,0.193,0.052);
      }
    }
  }

  function fixtures(kit,run,poses) {
    const {box,disc,put,ball,bell,shade}=kit;
    for (const o of run.shapes) {
      const p=poses[o.id],[w,h,d]=o.size;
      switch(o.kind) {
        case 'ground':
        case 'pad':
        case 'step': {
          const pad=o.kind==='pad',stairs=o.kind==='step';
          const cap=pad?0x65c790:stairs?0xa8bec2:0xf0dcad;
          box(p,stairs?0x5b7582:0xb77f54,0,-0.82,0,w,h+1.6,5.68);
          box(p,cap,0,h/2-0.058,0,w,0.112,pad?d:5.7);
          for (const s of [-1,1]) {
            box(p,pad?0xe7ffce:cream,0,h/2+0.001,s*(pad?2.21:2.6),w,0.01,0.115);
            box(p,pad?0x237954:stairs?0x466875:0xc29865,0,h/2-0.177,s*2.84,w,0.128,0.04);
          }
          if (stairs) {
            box(p,yellow,-w/2+0.054,h/2+0.006,0,0.105,0.014,5.61);
            for (const s of [-1,1]) disc(p,ink,-w/2+0.11,h/2-0.24,s*2.87,0.12,0.025);
          }
          if (pad) for (const s of [-1,1]) {
            box(p,0xeaffc6,w*0.42*s,h/2+0.006,0,0.105,0.014,4.45);
          }
          for (let n=0.35;n<w-0.01;n+=0.92) {
            if (!pad) box(p,stairs?0x90a9ae:0xddc18e,n-w/2,h/2-0.003,0,0.017,0.009,4.85);
            box(p,stairs?0x718993:0xd39862,n-w/2,h/2-0.62,2.846,0.85,0.66,0.027);
          }
          break;
        }
        case 'gate':
        case 'bumper': {
          box(p,ink,0,0,0,w,h,d);
          for (let n=-5;n<=5;n++) {
            box(p,yellow,-w/2,0,n*0.39,0.012,h*0.86,0.19,0,-0.39);
            box(p,yellow,0,h/2,n*0.39,w*0.91,0.013,0.19,-0.03,0);
          }
          for (const s of [-1,1]) {
            box(p,yellow,0,0,s*d/2,w*0.83,h*0.78,0.026);
            disc(p,ink,0,0,s*(d/2+0.015),0.16,0.037);
            disc(p,cream,0,0,s*(d/2+0.038),0.075,0.019);
          }
          if (o.kind==='gate') {
            box(p,ink,0,-0.89,-1.93,0.39,1.65,0.36);
            box(p,ink,0,-0.51,-1.48,0.23,1.06,0.24,0,-0.88);
            for (const y of [-0.36,-0.93,-1.5]) box(p,yellow,0,y,-1.93,0.41,0.25,0.38);
          }
          break;
        }
        case 'bellStand':
          box(p,0x97582d,0,0,0,w,h,d);
          box(p,0xc17d39,0,-2.22,-1.6,0.25,4.28,0.25);
          box(p,0x92512d,0,-0.62,-1.01,0.18,1.62,0.18,0,0.78);
          box(p,ink,0,-0.13,-0.11,0.18,0.38,0.18);
          disc(p,ink,0,-0.13,0,0.31,0.35);
          disc(p,cream,0,-0.13,0.19,0.14,0.04);
          break;
        case 'bell':
          box(p,ink,0,0.65,0,0.066,0.99,0.071);
          disc(p,red,0,0.29,0,0.22,0.18);
          put(p,bell,0xffb21a,0,0.01,0,0.57,0.42,0.8);
          put(p,ball,yellow,0,0.174,0,0.38,0.217,0.51);
          put(p,ball,0xac5620,0,-0.192,0,0.17,0.22,0.24);
          put(p,shade,0xffda4c,0,-0.15,0,0.605,0.102,0.86);
          break;
        case 'plank':
          box(p,0x703f2b,0,0,0,w,h,d);
          for (let i=0;i<13;i++) {
            box(p,i%2?0xdc8846:0xf0a54b,(i-6)*w/13,h*0.24,0,w/13-0.021,h*0.58,d+0.03);
          }
          for (const s of [-1,1]) {
            box(p,ink,0,-0.06,s*d/2,w-0.15,0.115,0.047);
            for (let j=-2;j<=2;j++) disc(p,cream,j*1.08,-0.062,s*(d/2+0.04),0.055,0.04);
          }
          break;
        case 'fulcrum':
          for (const s of [-1,1]) {
            box(p,ink,0,0.41,s*1.99,0.225,1.69,0.13);
            disc(p,ink,0,1.27,s*1.95,0.44,0.34);
            disc(p,yellow,0,1.27,s*2.14,0.31,0.069);
            disc(p,ink,0,1.27,s*2.2,0.14,0.061);
            for (const end of [-1,1]) box(p,0x53748a,0.22*end,0.45,s*1.98,0.152,1.59,0.165,0.34*end);
          }
          break;
        case 'mail':
          box(p,0xd38a44,0,0,0,w,h,d);
          box(p,0xffce71,0,0,0,w+0.01,h*0.824,d+0.01);
          box(p,red,-w*0.21,0,0,w*0.136,h+0.012,d+0.022);
          box(p,red,0,0,0,w+0.018,h+0.019,d*0.135);
          for (const s of [-1,1]) {
            box(p,cream,0.134,0,s*d*0.52,0.349,0.244,0.014);
            for (const end of [-1,1]) box(p,red,0.134+end*0.077,0.044,s*d*0.54,0.202,0.024,0.012,0.61*end);
          }
          break;
        case 'lantern':
          box(p,0xff9e23,0,0,0,w-0.08,h-0.04,d-0.04);
          for (const s of [-1,1]) {
            box(p,red,0,s*0.293,0,w,0.13,d);
            box(p,0xffdc74,0,0,s*d*0.48,0.63,0.444,0.029);
            box(p,0xd66526,0,s*0.194,0,w-0.01,0.024,d);
            disc(p,0xdc4828,0,0,s*0.401,0.255,0.035);
            disc(p,0xffdc74,0,0,s*0.425,0.134,0.034);
          }
          break;
      }
    }
  }
  Object.assign(Workshop,{country,fixtures});
})();
