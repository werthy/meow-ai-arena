(function () {
  'use strict';
  const I=Workshop,T=StreetKit;
  const ink=0x203e52,wood=0xb8763f,wheat=0xffc974,cream=0xfff0cd,red=0xed5130,
    gold=0xffb925,sea=0x029484,mint=0x83e9be,stone=0x647b87;
  function scenery(k,run,poses) {
    const {put,box,cyl,ball,poly,disc,cone}=k;
    const {shapes,markers}=run;
    const ticks=[I.horizon(k,run)];
    const paint=(p,c,x,y,z,w,h,d)=>box(p,c,x,y,z,w,h,d,0,0,0,'flat');
    function wharf(p,o) {
      const [w,h,d]=o.size,kind=o.kind;
      const pad=kind==='pad',pressure=kind==='plate',lift=kind==='bridge';
      const fixed=kind==='land'||pad||pressure;
      const rail=pad?sea:pressure?red:lift?ink:wood;
      box(p,rail,0,0,0,w,h,d);
      const count=Math.max(1,Math.round(w/(pad||lift?1.28:0.94)));
      for (let j=0;j<count;j++) {
        const b=w/count,x=-w/2+(j+0.5)*b;
        const c=lift?0x879da7:pressure?gold:pad?(j%2?0x7ad4a7:0x60c4a0):(j%2?0xf1c287:0xffd299);
        box(p,c,x,h/2-0.047,0,Math.max(0.05,b-0.018),0.096,d);
        if (b>0.4) for (const s of [-1,1]) {
          put(p,cyl,0x72492b,x,h/2,s*(d/2-0.3),0.064,0.018,0.064);
        }
        if (lift) for (const s of [-1,1]) box(p,gold,x,0,s*(d/2+0.008),0.34,h*1.15,0.023,0.52);
      }
      if (fixed) {
        const end=d/2;
        box(p,0x738b93,0,-2.89,0,w*0.996,5.3,d-0.11);
        box(p,0x46716c,0,-0.43,0,w,0.24,d-0.015);
        const n=Math.max(1,Math.ceil(w/1.8));
        for (let i=0;i<n;i++) {
          const x=w*((i+0.5)/n-0.5);
          box(p,i%2?0x83a09e:0x91aaa4,x,-2.99,0,w/n*0.976,4.8,d+0.031);
          for (const s of [-1,1]) {
            box(p,0xc3d0b1,x,-0.7-0.24*(i%3),s*(end+0.023),w/n*0.51,0.13,0.03);
          }
        }
      }
      if (pad||pressure||lift) for (const s of [-1,1]) {
        box(p,ink,s*(w/2-0.044),h/2+0.008,0,0.088,0.022,d);
      }
      if (pressure) {
        const light=new T.Object3D();
        for (const z of [-3.8,-2.55,-1.28,0,1.28,2.55,3.8]) {
          box(p,0xb9611e,0,h*0.5+0.015,z,w*0.69,0.015,0.56);
          paint(light,0x70ffd7,0,0,z,w*0.76,0.013,0.64);
        }
        ticks.push(t=>{
          light.position.set(o.at[0],0.033,0);
          light.scale.setScalar((o.style?run.meters[t].lamps?.[o.style]:run.meters[t].down)?1:0);
        });
      }
      if (lift&&o.style!=='seesaw') {
        for (const sign of [-1,1]) {
          const x=o.at[0]+sign*w*0.43,z=o.at[2]-d/2-0.2;
          box(null,stone,x,0,z,0.29,8,0.3);
          for (let i=-4;i<=4;i++) box(null,gold,x,i*0.75,z+0.16,0.34,0.1,0.09);
        }
      }
    }
    function gate(p,o) {
      const [w,h,d]=o.size;
      const water=o.style==='sea';
      const edge=water?0x205069:ink;
      const inset=water?0.48:0.37;
      box(p,water?0x408d9c:0x3b647b,0,0,-d*0.29,w*0.77,h,d*0.42);
      // Cutaway to see what touches the gate. The striped edge spans it all.
      box(p,water?0x4a9cb3:0x517890,0,0,d*0.21,w*0.7,h,d*0.58,0,0,0,'ghost');
      const depth=d/2+0.36,mid=0.36-depth/2;
      for (const s of [-1,1]) {
        const front=s>0?0.36:-d/2;
        box(p,edge,0,(h/2-0.19)*s,mid,w,0.38,depth);
        box(p,edge,0,0,front,w,h,0.17);
        box(p,edge,0,0,mid+s*d*0.12,w+0.03,h,0.08);
        for (let i=0;i<Math.floor(depth/0.56);i++) {
          const z=-d/2+0.2+i*0.56;
          box(p,gold,s*(w/2+0.011),-h/2+0.19,z,0.047,0.404,0.28,0,-0.48);
        }
        for (let i=0;i<Math.floor(h/inset);i++) {
          box(p,i%2?gold:ink,0,-h/2+inset*(i+0.5),front+s*0.105,w+0.016,inset,0.072);
        }
      }
      if (water) for (const s of [-1,1]) {
        box(p,cream,s*w*0.51,h/2-0.3,mid,0.048,0.1,depth);
        box(p,red,0,h/2+0.1,mid+s*(depth/2-0.08),w*1.49,0.23,0.68);
        put(p,ball,gold,0,h/2+0.37,mid+s*(depth/2-0.08),0.41,0.41,0.41);
      }
    }
    function cargo(p,o) {
      const [w,h,d]=o.size,glass=o.kind==='glass';
      const stack=o.style==='stack';
      const trim=glass?0x257796:stack?0x536471:0x904123;
      box(p,glass?0xb8f2fc:stack?0xb6cbcd:0xf49d37,0,0,0,w,h,d);
      for (const sign of [-1,1]) {
        box(p,trim,0,h*0.42*sign,0,w*1.016,h*0.14,d*1.019);
        for (const s of [-1,1]) {
          box(p,trim,s*w*0.42,0,sign*d*0.5,w*0.14,h*0.85,0.023);
          if (glass) box(p,cream,s*w*0.13,0,sign*d*0.506,w*0.067,h*0.56,0.027,-0.42);
          else disc(p,cream,w*0.413,h*0.425*s,sign*d*0.522,w*0.077,0.012);
        }
        if (!glass) {
          box(p,0xb65e23,0,0,sign*d*0.517,w*0.91,h*0.106,0.023,0.49);
          box(p,cream,-0.13*w,0.03*h,sign*d*0.539,w*0.29,h*0.29,0.025,-0.1);
          box(p,red,-0.14*w,0.04*h,sign*d*0.558,w*0.15,h*0.068,0.012,-0.1);
        }
      }
      if (glass) {
        const mark=new T.Object3D();
        for (const s of [-1,1]) for (const z of [-1,1]) box(mark,red,0,0,d*0.55*z,w*0.76,0.079,0.025,s*0.64);
        ticks.push(t=>{
          mark.position.copy(p.position);mark.quaternion.copy(p.quaternion);
          mark.scale.setScalar(run.meters[t].cracked?1:0);
        });
      }
    }
    for (const o of shapes) {
      if (o.own) continue;
      const p=poses[o.id],[w,h,d]=o.size;
      switch(o.kind) {
        case 'courier':{
          box(p,ink,0,-0.055,0,w,h-0.11,d);
          box(p,gold,0,0.025,0,w+0.01,h-0.065,d+0.025);
          for (const s of [-1,1]) {
            box(p,red,0,0,s*(d/2+0.02),w,0.07,0.02);
            box(p,cream,0,0.025,s*(d/2+0.034),0.46,0.25,0.018);
            for (const m of [-1,1]) {
              box(p,red,m*0.108,0.07,s*(d/2+0.048),0.25,0.025,0.018,m*0.55);
              box(p,ink,s*(w/2-0.02),-0.01,m*0.44,0.08,0.17,0.19);
              paint(p,s>0?cream:red,s*(w/2+0.027),-0.01,m*0.44,0.016,0.11,0.13);
            }
            box(p,ink,0,h/2,s*0.494,w*0.89,0.008,0.062);
          }
          for (let j=-4;j<=4;j++) box(p,0xf5981f,j*0.25,h/2,0,0.1,0.008,0.82);
          break;
        }
        case 'wheel':
          disc(p,ink,0,0,0,w,d);
          for (const s of [-1,1]) {
            disc(p,gold,0,0,s*d/2,w*0.69,0.025);
            disc(p,red,0,0,s*(d/2+0.017),w*0.51,0.03);
            for (let i=0;i<3;i++) box(p,cream,0,0,s*(d/2+0.036),w*0.54,w*0.064,0.026,i*Math.PI/3);
            disc(p,ink,0,0,s*(d/2+0.057),w*0.24,0.036);
          }
          break;
        case 'sheet':{
          box(p,0x55d9e9,0,0,0,w,h,d,0,0,0,'pane');
          const flat=w>h;
          for (const s of [-1,1]) {
            box(p,ink,0,0,s*d/2,flat?w:w*1.12,flat?0.085:h,0.085);
            box(p,0x66d5df,0,h/2+0.01,s*(d/2-0.045),w,0.039,0.067);
          }
          if (flat) {
            for (let j=0;j<=w;j++) {
              box(p,cream,j-w/2,0,d/2+0.01,0.086,0.09,0.085);
              box(p,0x55bbc6,j-w/2,0,0,0.025,h,d);
            }
          } else box(p,0x38687c,0,h/2,0,w,0.095,d);
          break;
        }
        case 'magnet':case 'cart':{
          const c=!o.pole?stone:o.pole>0?0xe8442d:0x2464c2;
          const pad=o.style==='base',lift=pad?0.08:0;
          box(p,ink,0,lift-0.035,0,w,h-0.07,d);
          box(p,c,0,lift+h*0.18,0,w+0.02,h*0.64,d+0.02);
          if (!o.pole) break;
          for (const side of [-1,1]) {
            box(p,cream,0,lift+h*0.17,side*(d/2+0.02),w*0.58,0.072,0.025);
            if (o.pole>0) box(p,cream,0,lift+h*0.17,side*(d/2+0.022),0.073,h*0.49,0.025);
          }
          paint(p,cream,0,lift+h/2+0.012,0,w*0.63,0.02,0.1);
          if (o.pole>0) paint(p,cream,0,lift+h/2+0.014,0,0.1,0.02,d*0.64);
          if (o.kind==='cart') {
            for (const s of [-1,1]) for(const t of [-1,1]) {
              disc(p,ink,s*0.22,-0.3,t*d/2,0.25,0.125);
              disc(p,stone,s*0.22,-0.3,t*(d/2+0.07),0.12,0.03);
            }
          }
          break;
        }
        case 'land':case 'pad':case 'plate':case 'bridge':wharf(p,o); break;
        case 'gate':gate(p,o); break;
        case 'sweep':{
          // The mesh shows the complete moving contact slab, including the
          // thin lower region under the striped top rail.
          box(p,0xc54452,0,0,0,w,h,d,0,0,0,'pane');
          box(p,ink,0,-h/2+0.05,0,w,0.1,d);
          for (let n=0;n<18;n++) box(p,n%2?cream:0xf34649,0,h/2-0.09,d*((n+0.5)/18-0.5),w,0.18,d/18);
          for (const s of [-1,1]) {
            box(p,0xc64258,0,0,s*(d/2-0.07),w,h,0.14);
            disc(p,ink,0,h/2-0.1,s*d/2,w*1.28,0.048);
            disc(p,gold,0,h/2-0.1,s*(d/2+0.027),w*0.73,0.059);
          }
          break;
        }
        case 'cliff':{
          const left=o.at[0]<0,name=left?'west':'east';
          const lamp=new T.Object3D();
          box(p,ink,0,0,0,w-0.015,h,d);
          for (let i=0;i<17;i++) {
            const y=h*((i+0.5)/17-0.5);
            box(p,i%2?0xb2606d:0xda7c82,0,y,0,w,h/17-0.045,d+0.018);
            for (const s of [-1,1]) disc(p,cream,s*w*0.29,y,d/2+0.033,0.064,0.07);
          }
          box(p,stone,0,0,d/2,w*0.29,h,0.07);
          box(lamp,mint,0,0,0,0.084,h,0.063);
          ticks.push(t=>{
            lamp.position.set(o.at[0]+(left?1:-1)*w*0.39,0,d/2+0.12);
            lamp.scale.setScalar(run.meters[t].lamps[name]?1:0);
          });
          break;
        }
        case 'pivot':
          box(p,ink,0,0,0,w,h,d);
          for (const s of [-1,1]) disc(p,gold,0,h*0.45,s*d/2,0.32,0.23);
          break;
        case 'raft':
          box(p,wood,0,0,0,w,h,d);
          for (const s of [-1,1]) box(p,sea,s*w*0.33,0,0,w*0.07,h+0.015,d+0.02);
          break;
        case 'swing':
          box(p,0x237f8e,0,0,0,w,h,d,0,0,0,'pane');
          for (const s of [-1,1]) {
            box(p,ink,0,s*(h/2-0.08),0,w,0.16,d);
            box(p,red,0,0,s*(d/2-0.07),w,h,0.14);
          }
          break;
        case 'chime':{
          const color=o.style==='finish'?red:gold;
          put(p,cyl,ink,0,0,0,w*0.43,d,w*0.43,0,Math.PI/2);
          if (o.style==='single') {
            put(p,cyl,ink,0,h*0.62,0,0.05,h*0.34,0.05);
            box(p,red,0,h*0.87,0,w*0.72,0.11,0.12);
          }
          for (const s of o.style==='single'?[0]:[-1,0,1]) {
            put(p,k.bell,color,0,0,s*(d/2-0.22),w,h,w);
            put(p,ball,ink,0,-h*0.415,s*(d/2-0.22),0.17,0.17,0.17);
          }
          break;
        }
        case 'brakePad':{
          box(p,red,0,0,0,w,h,d);
          for (const s of [-1,1]) {
            box(p,ink,0,h*0.37*s,0,w*1.02,h*0.12,d*1.03);
            box(p,cream,w*0.18*s,0,d/2+0.012,0.045,0.19,0.025,-0.48);
          }
          break;
        }
        case 'sleeper':
          box(p,0xab632e,0,0,0,w,h,d);
          box(p,0x86441d,0,h/2,0,w,0.012,d);
          for (const s of [-1,1]) {
            box(p,gold,s*(w*0.5-0.041),h/2+0.009,0,0.045,0.016,d);
            for (const a of [-1,1]) put(p,cyl,ink,a*0.086,h/2+0.012,s*(d/2-0.21),0.077,0.03,0.077);
          }
          break;
        case 'bed':{
          box(p,0xe9c98c,0,0,0,w,h,d);
          for (let i=0;i<65;i++) {
            const x=w*(Math.sin(190*i)*0.492),z=d*(-0.32+0.17*Math.sin(i*24));
            const r=0.21+0.73*(i%9)/9;
            put(p,poly,i%3?0xc6a479:0x69a99f,x,h/2,z,r*1.7,r*1.06,r);
            if (i%2) for (const s of [-1,1]) {
              put(p,cone,i%3?0x1b9384:0xe98564,x+0.17*s,h/2+0.38,z,0.26,r+0.39,0.18,0.34*s);
            }
          }
          break;
        }
        case 'buoy':case 'post':{
          const color=o.style==='white'?0x4a6673:red;
          put(p,cyl,color,0,0,0,w,h,d);
          for (const a of [0.08,0.32]) put(p,cyl,cream,0,h*a,0,w*1.025,h*0.11,d*1.025);
          put(p,ball,gold,0,h/2,0,w*1.16,w*1.16,w*1.16);
          if (o.kind==='buoy') {
            put(p,cyl,ink,0,0.29,0,0.63,0.13,0.63);
            put(p,cyl,red,0,0.37,0,0.57,0.15,0.57);
          }
          break;
        }
        case 'package':case 'glass':
          if (o.style!=='steel') {cargo(p,o);break}
          box(p,stone,0,0,0,w,h,d);
          for (const s of [-1,1]) {
            box(p,ink,s*w*0.34,0,0,w*0.1,h+0.015,d+0.015);
            box(p,gold,s*w*0.34,0,0,w*0.047,h+0.025,d+0.024);
            disc(p,ink,0,0,s*d/2,h*0.35,0.045);
          }
          break;
        case 'orb':
          put(p,ball,0xffab0c,0,0,0,w,h,d);
          disc(p,0xffda3d,0,0,0,w*1.018,w*0.16);
          put(p,cyl,cream,0,0,0,w*1.018,w*0.14,w*1.018);
          break;
        case 'ramp':{
          const s=o.style==='rise'?1:-1;
          put(p,k.tri[s],0x547c8c,0,0,0,w,h,d);
          const a=s*Math.atan2(h,w);
          for (const z of [-1,1]) box(p,gold,0,0.012,z*(d/2-0.073),Math.hypot(w,h),0.026,0.146,a);
          for (let j=0;j<8;j++) {
            const t=(j+0.5)/8-0.5;
            box(p,0x80b8bc,t*w,t*h*s+0.009,0,Math.hypot(w,h)*0.078,0.017,d-0.32,a);
          }
          break;
        }
        case 'bar':case 'step':{
          if (o.kind==='bar'&&(run.course==='range'||run.course==='studio')) {
            // Leave the near half translucent so a box held at the lintel
            // and its departing vehicle remain visible at the same time.
            box(p,stone,0,0,-d/4,w,h,d/2);
            box(p,gold,0,h/2-0.036,-d/4,w+0.02,0.085,d/2+0.02);
            box(p,0xffc032,0,0,d/4,w,h,d/2,0,0,0,'ghost');
            for (let i=0;i<d;i++) {
              box(p,ink,0,0,i+0.31-d/2,w+0.026,h*0.62,0.33,0,-0.39,0,i<d/2?'solid':'ghost');
            }
            for (const s of [-1,1]) box(p,gold,w*0.48*s,-h/2+0.018,d/4,0.04,0.04,d/2,0,0,0,'pane');
            box(p,gold,0,0,d/2,w,h,0.05,0,0,0,'pane');
            break;
          }
          box(p,stone,0,0,0,w,h,d);
          box(p,gold,0,h/2-0.036,0,w+0.02,0.085,d+0.033);
          for (let i=0;i<d;i++) box(p,ink,0,0,i+0.31-d/2,w+0.026,h*0.62,0.33,0,-0.39);
          break;
        }
        case 'bin':
          box(p,sea,0,0,0,w,h,d,0,0,0,'pane');
          for (const s of [-1,1]) box(p,s===1?mint:sea,0,s*h*0.45,0,w+0.02,h*0.1,d+0.02);
          break;
        case 'rim':box(p,o.style==='red'?red:cream,0,0,0,w,h,d);break;
        default:box(p,stone,0,0,0,w,h,d);
      }
    }
    for (const mark of markers) {
      const {kind,at:[x,y,z],size:[w,h,d]}=mark;
      if (kind==='rail') {
        const start=z>0?mark.to:x-w/2,end=z>0?x+w/2:mark.to;
        paint(null,z>0?0xff9271:0x6dbbf3,(start+end)/2,0.017,z,end-start,0.032,d+0.35);
        paint(null,cream,mark.to,0.048,z,0.08,0.022,d+0.36);
        for (let i=0;i<16;i++) box(null,wood,x-w/2+w*(i+0.5)/16,0.021,z,0.107,0.035,0.81);
        for (const sign of [-1,1]) box(null,ink,x,0.049,z+sign*0.29,w,0.055,0.061);
      }
      if (kind==='limit') {
        for (let n=0;n<18;n++) {
          box(null,n%2?red:cream,x,y,z+((n+0.5)/18-0.5)*d,w,h,d/18);
        }
        for (const s of [-1,1]) {
          put(null,cyl,ink,x,y+0.65,s*d/2,0.087,1.3,0.087);
          disc(null,red,x,y+1.36,s*d/2,0.53,0.08);
          box(null,cream,x,y+1.36,s*d/2,0.34,0.086,0.1);
        }
      }
      if (kind==='beamLight') {
        const light=new T.Object3D();
        for (const sign of [-1,1]) {
          const edge=x+w/2*sign;
          put(null,cyl,ink,edge,y/2,-d/2,0.083,y,0.083);
          box(null,ink,edge,y,-d/2,0.36,0.36,0.21);
          disc(null,gold,edge,y,-d/2+0.13,0.26,0.08);
          disc(light,mint,edge,y,-d/2+0.21,0.32,0.09);
        }
        for (let n=0;n<17;n++) {
          const u=x+w*((n+0.5)/17-0.5);
          box(null,gold,u,y,-d/2,0.195,0.038,0.038);
          paint(light,0x6ffff2,u,y,-d/2+0.05,0.22,0.06,0.036);
        }
        box(null,0x86eadb,x,y,z,w,0.026,d,0,0,0,'ghost');
        ticks.push(t=>light.scale.setScalar(run.meters[t].lamps[mark.name]?1:0));
      }
      if (kind==='finish'||kind==='line') {
        const wide=w>d,count=Math.round(Math.max(w,d)/0.26);
        for (let i=0;i<count;i++) {
          const along=((i+0.5)/count-0.5);
          box(null,i%2?ink:cream,x+(wide?w*along:0),y+0.012,z+(wide?0:d*along),wide?w/count:w,0.025,wide?d:d/count);
        }
        if (kind==='finish') {
          const back=z-d*0.4;
          put(null,cyl,ink,x,y+h/2,back,0.072,h,0.072);
          for (let i=0;i<6;i++) for (let j=0;j<4;j++) {
            box(null,(i+j)%2?ink:cream,x+0.09+i*0.18,y+h-0.12-j*0.18,back,0.182,0.182,0.052);
          }
        }
      }
      if (kind==='zone'||kind==='volume') {
        const green=run.course==='tide'?gold:mint;
        if (kind==='volume') box(null,0x56e3b6,x,y,z,w,h,d,0,0,0,'ghost');
        for (const s of [-1,1]) for (const dir of [-1,1]) {
          const a=x+dir*w/2,c=z+s*d/2;
          if (kind==='volume') paint(null,sea,a,y,c,0.034,h,0.034);
          for (const b of kind==='volume'?[y+h/2,y-h/2]:[y+0.025]) {
            for (const n of [0,1]) {
              const offset=n?0.014:-0.017;
              paint(null,n?green:ink,a-dir*Math.min(0.42,w/5),b+offset,c,Math.min(0.84,w*0.4),0.037,0.057);
              paint(null,n?green:ink,a,b+offset,c-s*d/6,0.05,0.037,d/3);
            }
          }
        }
      }
      if (kind==='vice') for (const s of [-1,1]) {
        box(null,stone,s*(w/2+0.12),h/2,0,0.23,h,d);
        box(null,ink,s*(w/2+0.12),h*0.87,0,0.23,h*0.24,d);
      }
    }
    if (run.water) {
      const water=new T.Object3D(),surface=new T.Object3D();
      box(water,0x118db1,0,-5,-3.8,73,10,0.16,0,0,0,'back');
      box(water,0x22bfc2,0,-4.54,-2.8,65,8.95,0.01,0,0,0,'ghost');
      box(water,0x2ec7e3,0,-4.52,2.7,72,9,0.018,0,0,0,'wet');
      box(water,0x40d5e5,0,-0.03,-6,72,0.04,19,0,0,0,'water');
      for (let i=0;i<120;i++) {
        const x=4+(i%25-13)*1.58,z=1.9-1.61*Math.floor(i/25)+0.41*Math.sin(i*18);
        box(surface,i%3?0xadf9f1:0x74deef,x,0.01,z,0.3+0.31*(i%4),0.017,0.051,0,0,0,'foam');
        if (i%2) paint(water,0x5fcacf,x,-1-0.68*(i%6),-3.65,0.34,0.044,0.039);
      }
      for (let i=0;i<21;i++) {
        const x=i*1.35-9.5+0.41*Math.cos(i);
        box(water,0xa2dad9,x,-2.86+0.28*Math.cos(i),-3.55,0.61+0.48*Math.sin(i),6.1,0.1,-0.39,0,0,'ray');
      }
      ticks.push(t=>{
        water.position.y=run.meters[t].sea;
        surface.position.set(Math.sin(t/64)*0.32+(run.water.current||0)*t/60,water.position.y,Math.sin(t/39)*0.137);
      });
    }
    return tick=>{for (const fn of ticks) fn(tick)};
  }
  I.scenery=scenery;
})();
