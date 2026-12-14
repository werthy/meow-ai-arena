(function () {
  'use strict';
  const I=Workshop,T=StreetKit,V=T.Vector3,Q=T.Quaternion,tau=Math.PI*2;
  const origin=new V(0,1,0),horizontal=new V(1,0,0);
  const ink=0x1b3546,aqua=0x008883,orange=0xff812a,sun=0xffc638,cream=0xfff2cb;
  function vessel(k,run,poses,lane) {
    const {put,box,disc,cyl,cone,tri}=k;
    const {design:d,drives,signals}=run;
    const temp=new V(),v=new V(),q=new Q();
    const stripe=lane?0xce4b30:aqua;
    const update=[];
    const local=(index,point)=>new V(...I.sub(point,d.parts[index].at));
    if (!d) return {links:[],fans:[],pose(){}};
    function plank(p,o) {
      const [w,h,z]=o.size,a=o.part,key=a.material;
      const [, ,paint,edge]=I.stock.descriptions[key];
      const sloped=I.shapeOf(a)!=='box';
      const beam=o.id===0;
      const min=Math.min(w,h);
      if (a.rig==='gas') {
        // A quilted cover follows the dimensions of the underlying box.
        put(p,k.pillow,0xe36644,0,0,0,w,h,z);
        put(p,k.pillow,cream,0,0,0,w*0.63,h*1.008,z*1.015);
        put(p,k.pillow,0xffb537,0,0,0,w*0.3,h*1.016,z*1.031);
        for (const s of [-1,1]) {
          const x=s*w*0.24;
          box(p,ink,x,0,0,Math.min(0.047,w*0.064),h*0.975,z*0.98);
          for (const j of [-1,1]) {
            box(p,paint,x,-h*0.29,j*z*0.498,Math.min(w*0.13,0.21),Math.min(h*0.28,0.12),0.055);
            disc(p,ink,x,-h*0.29,j*z*0.537,Math.min(h*0.12,0.045),0.044);
          }
        }
        box(p,edge,0,-h*0.49,0,w*0.6,0.034,z*0.62);
        return;
      }
      if (a.rig==='sail') {
        const {n}=I.face(a);
        if (sloped) {
          const dir=a.shape==='rise'?1:-1,angle=Math.atan2(h,w)*dir,length=Math.hypot(w,h);
          const patch=0.024;
          for (const j of [-2,-1,0,1,2]) {
            box(p,j%2?orange:cream,j*w/5+n[0]*patch,j*dir*h/5+n[1]*patch,0,
              length/5,0.031,z+0.047,angle);
          }
        } else {
          for (const j of [-2,-1,0,1,2]) {
            const cloth=j%2?orange:cream;
            for (const sign of [-1,1]) {
              if (n[0]) box(p,cloth,sign*(w/2+0.01),j*h/5,0,0.032,h/5,z+0.016);
              if (n[1]) box(p,cloth,j*w/5,sign*(h/2+0.01),0,w/5,0.032,z+0.016);
              if (n[2]) box(p,cloth,j*w/5,0,sign*(z/2+0.05),w/5,h,0.027);
            }
            if (n[0]||n[1]) for (const sign of [-1,1]) {
              box(p,cloth,n[0]?0:j*w/5,n[0]?j*h/5:0,sign*(z/2+0.044),
                n[0]?w*0.69:w/5,n[0]?h/5:h*0.69,0.018);
            }
          }
        }
      }
      if (sloped) {
        const direction=a.shape==='rise'?1:-1;
        const full=Math.hypot(w,h);
        put(p,tri[direction],paint,0,0,0,w,h,z);
        box(p,edge,0,0,0,full,0.023,z+0.012,Math.atan2(h,w)*direction);
        for (const s of [-1,1]) {
          box(p,edge,0,-h/2+0.021,s*(z/2+0.002),w,0.045,0.016);
          box(p,beam?stripe:edge,direction*(w/2-0.037),0,s*(z/2+0.006),0.074,h,0.023);
          disc(p,ink,direction*w*0.33,-h*0.29,s*(z/2+0.023),Math.min(0.15,min*0.26),0.028);
          for (let n=0;n<3;n++) {
            box(p,beam?stripe:edge,direction*w*(0.15-n*0.115),-h*(0.03+n*0.115),s*(z/2+0.015),
              full*0.064,Math.min(0.043,min*0.08),0.019,Math.atan2(h,w)*direction);
          }
        }
        return;
      }
      const upright=h>w,len=Math.max(w,h);
      const inset=Math.min(0.036,min*0.10);
      box(p,edge,0,0,0,w,h,z-0.012);
      box(p,paint,0,0,0,w-2*inset,h-2*inset,z);
      box(p,paint,0,h/2-0.011,0,w-inset*2,0.025,z-2*inset);
      const band=Math.min(0.154,len*0.15);
      for (const s of [-1,1]) {
        const face=z/2*s;
        const trim=(c,x,y,l,b,t=0.015,off=0.006)=>box(p,c,
          upright?y:x,upright?x:y,face+s*off,upright?b:l,upright?l:b,t);
        if (key==='rubber') {
          const count=Math.min(16,Math.ceil(len/0.18));
          for (let j=1;j<count-1;j++) trim(0x2d414e,len*((j+0.5)/count-0.5),0,0.045,min*0.57);
        } else if (key==='iron') {
          trim(0x93a9ba,0,min*0.26,len*0.7,min*0.07);
          trim(0x395775,0,-min*0.27,len*0.7,min*0.08);
          if (min>0.22) for (let j=-1;j<=1;j++) trim(edge,len*j*0.115,0,len*0.068,min*0.21);
        } else if (key==='wax') {
          trim(0xd4f8ff,0,min*0.24,len*0.77,min*0.13);
          trim(0xd4f8ff,-len*0.20,-min*0.12,len*0.29,min*0.10);
        } else if (key==='cork') {
          for (let j=0;j<12;j++) {
            const along=len*((j+0.5)/16-0.375),across=min*0.28*Math.sin(j*4.1+o.id);
            trim(j%3?0xbd8548:0xffdaa0,along,across,Math.min(0.067,len/20),Math.min(min*0.13,0.048));
          }
        } else {
          trim(edge,-len*0.128,-min*0.22,len*0.38,Math.min(0.025,min*0.09));
          trim(edge,len*0.21,-min*0.17,len*0.15,Math.min(0.023,min*0.08));
          trim(key==='pine'?0xffdc9c:0xf29958,len*0.023,min*0.19,len*0.71,Math.min(0.032,min*0.09));
        }
        if (beam) trim(stripe,0,-min*0.34,len*0.91,min*0.12,0.026,0.015);
        for (const dir of [-1,1]) {
          const end=dir*(len/2-band*0.75);
          trim(beam?stripe:edge,end,0,band,min*0.99,0.035,0.016);
          trim(ink,end-band*dir*0.32,0,band*0.17,min*0.98,0.02,0.03);
          const r=Math.min(0.092,band*0.55,min*0.35);
          disc(p,cream,upright?0:end,upright?end:0,face+s*0.04,r,0.023);
          disc(p,ink,upright?0:end,upright?end:0,face+s*0.058,r*0.46,0.017);
        }
      }
      if (beam) for (const s of [-1,1]) {
        box(p,stripe,upright?0:s*(len/2-band*0.75),upright?s*(len/2-band*0.75):0,0,
          upright?w:band,upright?band:h+0.014,z+0.013);
      }
    }
    const links=I.models({...k,plank},run,poses,lane);
    I.beltArt.mount(k,run,poses,update);
    function line(p,a,b) {
      temp.subVectors(b,a);
      p.position.lerpVectors(a,b,0.5);
      const span=temp.length();
      p.scale.set(span,1,1);
      if (span>1e-6) p.quaternion.setFromUnitVectors(horizontal,temp.normalize());
    }
    for (const link of links) {
      const {a,b,start,end,id,kind}=link;
      const t0=new V(),t1=new V();
      link.left=t0;link.right=t1;
      if (kind==='release'||kind==='winch') {
        for (const s of [-1,1]) {
          const z=s*(d.parts[a].size[2]/2+0.105);
          disc(poses[a],ink,start.x,start.y,z,0.29,0.071);
          disc(poses[a],kind==='release'?orange:sun,start.x,start.y,z+s*0.051,0.215,0.061);
          box(poses[a],ink,start.x,start.y,z+s*0.09,0.136,0.044,0.024,kind==='release'?0.73:0);
        }
      }
      const nodes=[];
      if (kind==='shock') {
        const piston=new T.Object3D();
        box(piston,ink,0,0,0,1,0.093,0.093);
        box(piston,0xdce7eb,0,0.016,0,0.94,0.03,0.097);
        nodes.push(piston);
        const part=d.parts[a],other=d.parts[b];
        const axis=part.at.findIndex((x,k)=>Math.abs(Math.abs(x-other.at[k])-(part.size[k]+other.size[k])/2)<1e-6);
        const normal=new V().setComponent(axis,Math.sign(other.at[axis]-part.at[axis]));
        const rest=new Q().setFromUnitVectors(horizontal,normal);
        const count=40,angle=tau*5/count,radius=0.14;
        for (let j=0;j<count;j++) {
          const p=new T.Object3D();
          box(p,j%8<4?0xffbb18:0xdb7613,0,0,0,1.13,0.049,0.049);
          nodes.push(p);
        }
        const radiusAt=j=>new V(0,radius*Math.cos(j*angle),radius*Math.sin(j*angle));
        const points=Array.from({length:count+1},(_,j)=>radiusAt(j));
        const from=new V(),to=new V();
        function wrap() {
          // Tilt the helix onto the measured guide axis. Change the pitch
          // instead of squashing the wire when the two ends move together.
          line(piston,t0,t1);
          if (piston.scale.x<1e-6) piston.quaternion.copy(poses[a].quaternion).multiply(rest);
          from.copy(points[0]).applyQuaternion(piston.quaternion).add(t0);
          for (let j=1;j<=count;j++) {
            to.copy(points[j]).applyQuaternion(piston.quaternion).addScaledVector(t0,1-j/count).addScaledVector(t1,j/count);
            line(nodes[j],from,to);from.copy(to);
          }
        }
        link.wrap=wrap;
        for (const s of [-1,1]) {
          const z=s*(d.parts[a].size[2]/2+0.11);
          disc(poses[a],ink,start.x,start.y,z,0.27,0.051);
          disc(poses[a],orange,start.x,start.y,z+s*0.035,0.211,0.041);
          for (let j=-1;j<=1;j++) box(poses[a],ink,start.x,start.y+j*0.046,z+s*0.06,0.122,0.023,0.012);
        }
      } else if (kind==='slider') {
        const a=new T.Object3D(),b=new T.Object3D();
        box(a,ink,0,0,0,1,0.21,0.2);
        box(a,sun,0,0.005,0,0.9,0.045,0.212);
        box(b,0x8ba0ab,0,0,0,1,0.124,0.14);
        box(b,cream,0,-0.025,0,1,0.035,0.141);
        nodes.push(a,b);
      } else if (kind==='winch'||kind==='rope') {
        for (let i=0;i<12;i++) {
          const p=new T.Object3D();
          box(p,kind==='winch'?ink:0x733a1e,0,0,0,1.04,0.053,0.055);
          box(p,i%2?0xe99f32:cream,0,0.017,0,1.02,0.023,0.056);
          nodes.push(p);
        }
      }
      const tail=new V(),head=new V();
      update.push(tick=>{
        t0.copy(start).applyQuaternion(poses[a].quaternion).add(poses[a].position);
        t1.copy(end).applyQuaternion(poses[b].quaternion).add(poses[b].position);
        const m=tick*links.length+id;
        link.load=run.loads[m];
        if (link.load<0) {
          if (link.transform) link.transform.scale.setScalar(0);
          for (const p of nodes) p.scale.setScalar(0);
          return;
        }
        if (link.transform) line(link.transform,t0,t1);
        if (!nodes.length) return;
        if (kind==='shock') link.wrap();
        else if (kind==='slider') {
          line(nodes[0],t0,head.lerpVectors(t0,t1,0.57));
          line(nodes[1],tail.lerpVectors(t0,t1,0.53),t1);
        } else {
          const sag=Math.min(1.8,0.44*Math.sqrt(Math.max(0,run.lengths[m]**2-t0.distanceToSquared(t1))));
          tail.copy(t0);
          nodes.forEach((o,i)=>{
            const t=(i+1)/nodes.length;
            head.lerpVectors(t0,t1,t).y-=4*t*(1-t)*sag;
            line(o,tail,head);tail.copy(head);
          });
        }
      });
    }
    const fans=(d.fans||[]).map((f,i)=>{
      const id=d.parts.findIndex(o=>o.id===f.on),p=poses[id],r=local(id,f.p),axis=I.nozzle(f);
      const motor=new T.Object3D(),rotor=new T.Object3D(),mist=new T.Object3D();
      const state={id,at:new V(),dir:new V(),active:false,power:f.power};
      const drive=drives.findIndex(o=>o.type==='fans'&&o.index===i);
      const on=tick=>drive>=0?signals[tick*drives.length+drive]:0;
      const turns=[0];
      for (let t=1;t<=run.ticks;t++) turns.push(turns[t-1]+0.32*on(t));
      const size=0.28+0.16*Math.sqrt(f.power/20);
      const spin=new Q(),rot=new Q().setFromUnitVectors(origin,axis);
      const out=new V(...r.toArray());
      // Model and signal flag sit on the nearest face. The force arrow starts
      // at the true attachment point even when that point is inside a board.
      const depth=d.parts[id].size[2]/2;
      if (Math.abs(axis.z)<0.5) out.z=(r.z<0?-1:1)*(depth+0.1);
      else out.z=Math.sign(axis.z)*(depth+0.14);
      const hub=lane?0xff8150:0x08bca2;
      put(motor,cyl,ink,0,-0.045,0,size*1.15,0.29,size*1.15);
      put(motor,cyl,hub,0,-0.055,0,size*1.21,0.16,size*1.21);
      put(motor,cyl,sun,0,0.159,0,size*0.52,0.19,size*0.52);
      for (let j=0;j<3;j++) {
        const angle=tau*j/3;
        box(rotor,cream,Math.cos(angle)*size*0.56,0.16,Math.sin(angle)*size*0.56,
          size*0.93,0.051,0.113,0,0,-angle);
        box(rotor,orange,Math.cos(angle)*size*0.93,0.16,Math.sin(angle)*size*0.93,
          size*0.18,0.055,0.116,0,0,-angle);
      }
      for (let j=-1;j<=1;j++) box(mist,j?0x74efef:0xffed9d,j*size*0.44,j?-0.48:-0.6,0,
        0.043,j?0.38:0.64,0.04,0,0,0,'glow');
      update.push(tick=>{
        const direction=on(tick);
        state.active=!!direction;
        state.at.copy(r).applyQuaternion(p.quaternion).add(p.position);
        state.dir.copy(axis).applyQuaternion(p.quaternion).multiplyScalar(direction||1);
        v.copy(out).applyQuaternion(p.quaternion).add(p.position);
        q.multiplyQuaternions(p.quaternion,rot);
        for (const obj of [rotor,motor,mist]) {obj.position.copy(v);obj.quaternion.copy(q)}
        rotor.quaternion.multiply(spin.setFromAxisAngle(origin,turns[tick]));
        mist.scale.setScalar(state.active?0.93+0.16*Math.cos(tick*0.8):0);
        if (direction<0) mist.scale.y*=-1;
      });
      return state;
    });
    return {links,fans,pose:tick=>{for (const fn of update) fn(tick)}};
  }
  I.vessel=vessel;
})();
