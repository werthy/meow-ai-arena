(function () {
  'use strict';
  const tau=2*Math.PI,cream=0xfff4d3,ink=0x213047,bolt=0xd6e5ee;
  const palettes=[
    {paint:0x008fab,edge:0x135475,trim:0x4aebd8},
    {paint:0xf36327,edge:0x9d3327,trim:0xffb343}
  ];
  const wood={pine:[0xffcb7e,0xc17842],beech:[0xcd753c,0x8b4627],iron:[0x79889a,0x424e63]};
  function models(kit,run,poses,lane) {
    const {box,disc}=kit;
    const {paint,edge,trim}=palettes[lane];
    const {parts,links}=run.design,indices=new Map(parts.map((p,i)=>[p.id,i]));
    for (const o of run.shapes) {
      if (!o.own) continue;
      const p=poses[o.id],[w,h,d]=o.size;
      if (o.kind==='wheel') {
        disc(p,0x36414c,0,0,0,w,d);
        for (let i=0;i<18;i++) {
          const a=tau*i/18;
          box(p,ink,w*0.478*Math.cos(a),w*0.478*Math.sin(a),0,0.053*w,0.102*w,d+0.008,a);
        }
        for (const s of [-1,1]) {
          const z=d/2*s;
          disc(p,cream,0,0,z,w*0.731,0.02);
          disc(p,edge,0,0,z+s*0.018,w*0.613,0.021);
          disc(p,paint,0,0,z+s*0.03,w*0.487,0.027);
          for (let n=0;n<4;n++) {
            const a=n*Math.PI/2;
            disc(p,n===0?cream:edge,w*0.184*Math.cos(a),w*0.184*Math.sin(a),z+s*0.049,w*0.068,0.018);
          }
          disc(p,trim,0,0,z+s*0.051,w*0.254,0.028);
          disc(p,ink,0,0,z+s*0.071,w*0.127,0.024);
        }
        continue;
      }
      if (kit.plank) {kit.plank(p,o);continue}
      const [light,dark]=wood[o.part.material],metal=o.part.material==='iron';
      const upright=h>w;
      const len=Math.max(w,h),span=Math.min(w,h);
      const inset=Math.min(0.046,span*0.115);
      const frame=o.id===0||upright;
      box(p,dark,0,0,0,w-0.003,h-0.003,d-0.005);
      box(p,light,0,0,0,w-2*inset,h-2*inset,d);
      for (const s of [-1,1]) {
        const z=s*d/2;
        const mark=(color,along,across,w,h,d,ext)=>box(p,color,
          upright?across:along,upright?along:across,z+ext*s,upright?h:w,upright?w:h,d);
        mark(frame?paint:light,0,0,len-2*inset,span-2*inset,0.012,0.006);
        mark(frame?edge:paint,0,span*0.23,len*0.92,span*0.106,0.016,0.013);
        if (!metal&&len>0.7) {
          mark(frame?trim:dark,-len*0.175,-span*0.197,len*0.27,Math.min(0.027,span*0.056),0.008,0.019);
          mark(frame?trim:dark,len*0.124,-span*0.197,len*0.154,Math.min(0.027,span*0.056),0.008,0.019);
        }
        for (const sign of [-1,1]) {
          const band=Math.min(0.15,len*0.16);
          const end=sign*(len/2-band*0.81);
          mark(metal?ink:edge,end,0,band,span*0.979,0.031,0.014);
          const d1=Math.min(0.086,span*0.3,len*0.095);
          disc(p,bolt,upright?0:end,upright?end:0,z+s*0.032,d1,0.022);
        }
        if (metal&&span>0.46) mark(0x9aabb9,0,0,len*0.54,span*0.31,0.017,0.021);
      }
      if (o.id===0) box(p,paint,0,h*0.5,0,w*0.86,0.006,d*0.74);
    }
    const anchors=[];
    for (const [id,l] of links.entries()) {
      const a=indices.get(l.a),b=indices.get(l.b);
      const mount=(i,x)=>new StreetKit.Vector3(...x).sub(new StreetKit.Vector3(...parts[i].at));
      const start=mount(a,l.p),end=mount(b,l.q||l.p);
      const link={a,b,id,start,end,kind:l.kind};
      if (l.kind==='strut'||l.kind==='spring') {
        const p=link.transform=new StreetKit.Object3D();
        const spring=l.kind==='spring';
        const diameter=spring?0.043:0.092;
        box(p,spring?ink:cream,0,0,0,1,diameter,diameter);
        if (spring) {
          // Each diagonal changes pitch with the actual end-to-end span.
          const n=17;
          for (let i=0;i<n;i++) {
            const x=(i+0.5)/n-0.5;
            box(p,0xe68811,x,0,0,0.034,0.206,0.081,i%2?0.33:-0.33);
          }
        } else {
          for (const s of [-1,1]) box(p,ink,0,s*0.037,0,1,0.018,0.095);
        }
      }
      for (const [i,v] of [[a,start],[b,end]]) {
        const p=poses[i],z=parts[i].size[2]/2;
        const pin=l.kind==='pin';
        const w=pin?0.28:0.174;
        for (const s of [-1,1]) {
          // The head sits on the surface. The physical eye is inside.
          const f=s*(z+0.04);
          disc(p,ink,v.x,v.y,f,w,0.062);
          disc(p,pin&&l.speed?0xffc733:bolt,v.x,v.y,f+s*0.039,w*0.72,0.027);
          disc(p,pin?edge:0x596473,v.x,v.y,f+s*0.06,w*0.334,0.022);
        }
      }
      anchors.push(link);
    }
    return anchors;
  }
  Workshop.models=models;
})();
