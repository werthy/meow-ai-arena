// A static reading of the editable drawing, including invalid drafts. No
// physics world, hidden correction force or scoring action is needed here.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./forces.js'):Workshop;
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const scale=(a,n)=>a.map(x=>x*n);
  const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const epsilon=1e-7;
  const axis=(i,sign=1)=>[0,1,2].map(k=>i===k?sign:0);
  const flat=(a,b,p)=>(b[0]-a[0])*(p[2]-a[2])-(b[2]-a[2])*(p[0]-a[0]);
  function support(points) {
    // Convex hull on the XZ plane. A wheel rests on a contact line parallel
    // to Z. Two collinear points are a line of support, not a stable area.
    const corners=points.slice().sort((a,b)=>a[0]-b[0]||a[2]-b[2]);
    const half=order=>{
      const out=[];
      for (const p of order) {
        while (out.length>1&&flat(out.at(-2),out.at(-1),p)<=epsilon) out.pop();
        out.push(p);
      }
      out.pop();return out;
    };
    return [...half(corners),...half(corners.reverse())];
  }
  function balance(d) {
    const byName=new Map(d.parts.map(p=>[p.id,p]));
    let mass=0,water=0,gas=0,up=0,load=[0,0,0],floor=Infinity;
    const shapes=[],ends=[],low=[Infinity,Infinity,Infinity],high=low.map(x=>-x);
    function entity(kind,at,size,weight,volume,index,part) {
      const id=shapes.length;
      shapes.push({id,at,size,kind,part,own:true,index});
      const s=part?.shape==='rise'?1:part?.shape==='fall'?-1:0;
      const middle=add(at,[s*size[0]/6,-Math.abs(s)*size[1]/6,0]);
      load=add(load,scale(middle,weight));
      mass+=weight;water+=volume;
      const bottom=at[1]-size[1]/2;
      floor=Math.min(floor,bottom);
      for (let j=0;j<3;j++) {
        low[j]=Math.min(low[j],at[j]-size[j]/2);
        high[j]=Math.max(high[j],at[j]+size[j]/2);
      }
      for (const z of [-1,1]) for (const x of part?[-1,1]:[0]) {
        ends.push([at[0]+x*size[0]/2,bottom,at[2]+z*size[2]/2]);
      }
    }
    const fans=d.fans||[];
    for (const [i,p] of d.parts.entries()) {
      // The simulator distributes a fan's extra mass over its host collider.
      const m=I.boardMass(p)+I.fanMass*fans.filter(f=>f.on===p.id).length;
      entity('beam',p.at,p.size,m,I.volume(p),i,p);
      if (p.rig==='gas') gas+=I.liftOf(p);
    }
    for (const [i,a] of d.axles.entries()) {
      const r=a.radius;
      for (const at of I.hubs(byName.get(a.on),a)) {
        entity('wheel',at,[2*r,2*r,I.wheelWidth],I.wheelMass(r),Math.PI*r*r*I.wheelWidth,i);
      }
    }
    for (const f of fans) up+=I.nozzle(f).y*f.power/9.81;
    const centre=scale(load,1/mass),bottom=support(ends.filter(p=>p[1]<floor+epsilon));
    const inside=bottom.length>=3&&bottom.every((a,i)=>flat(a,bottom[(i+1)%bottom.length],centre)>=-epsilon);
    const span=I.sub(high,low),origin=scale(add(high,low),0.5);
    return {mass,centre,low,high,origin,span,shapes,bottom,floor,inside,
      water:water-mass,air:gas+up-mass};
  }
  function preview(d,active,face,indicators) {
    const readings=balance(d);
    const {origin:[x,y,z],span:[w,h,depth],shapes}=readings;
    const side=Math.max(3.8,Math.hypot(w,depth)*1.24+0.55);
    const poses=shapes.flatMap(o=>[...o.at,0,0,0,1]);
    return {course:'assembly',design:d,shapes,ticks:0,frames:new Float32Array(poses),
      poles:[],markers:[],events:[],drives:[],signals:[],loads:new Float32Array(d.links.length),
      lengths:d.links.map(l=>l.slack===undefined?0:I.length(l.p,l.q)+l.slack),
      preview:{readings,active,face,indicators},
      scene:{view:[x,y,side],focusZ:z,height:Math.max(2.7,h*1.34+depth*0.53+0.8)},
      stride:poses.length};
  }

  // Intersect the exact initial collision solids. Near-centre projections
  // alone would select the far side of a deep assembly.
  function rayHit(o,eye,ray) {
    const p=I.sub(eye,o.at),r=scale(o.size,0.5);
    let near=0,far=Infinity,face=0;
    function clip(n,k,id) {
      const v=dot(ray,n),t=k-dot(p,n);
      if (Math.abs(v)<epsilon) return t>=-epsilon;
      const distance=t/v;
      if (v>0) far=Math.min(far,distance);
      else if (distance>near) {near=distance;face=id}
      return near<=far;
    }
    const wheel=o.kind==='wheel';
    if (wheel) {
      const a=ray[0]**2+ray[1]**2,b=p[0]*ray[0]+p[1]*ray[1],c=p[0]**2+p[1]**2-r[0]**2;
      if (a<1e-14) {if (c>0) return null}
      else {
        const delta=b*b-a*c;
        if (delta<0) return null;
        near=Math.max(0,(-b-Math.sqrt(delta))/a);far=(-b+Math.sqrt(delta))/a;
        if (far<near) return null;
      }
    }
    for (let i=wheel?2:0;i<3;i++) for (const s of [-1,1]) {
      if (!clip(axis(i,s),r[i],s*(i+1))) return null;
    }
    const slope=o.part?.shape;
    if ((slope==='rise'||slope==='fall')&&!clip([slope==='rise'?-r[1]:r[1],r[0],0],0,0)) return null;
    return {distance:near,face:wheel?0:face,type:wheel?'axles':'parts',i:o.index};
  }
  function pick(shapes,eye,ray) {
    let hit=null;
    for (const o of shapes) {
      const next=rayHit(o,eye,ray);
      if (next&&(!hit||next.distance<hit.distance)) hit=next;
    }
    return hit;
  }
  // Faces are numbered ±(axis+1), matching the six placement options.
  // A wedge has no mountable top or thin vertical end.
  function corners(p,face) {
    const axis=Math.abs(face)-1,side=Math.sign(face);
    const s=p.shape==='rise'?1:p.shape==='fall'?-1:0;
    if (s&&(face===2||face===-s)) return [];
    const a=(axis+1)%3,b=(axis+2)%3;
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>{
      const t=[];t[axis]=side;t[a]=u;t[b]=v;
      return p.at.map((x,k)=>x+t[k]*p.size[k]/2);
    }).filter(q=>I.solid(q,p));
  }
  I.fixture={balance,preview,pick,corners};
  if (typeof module!=='undefined') module.exports=I;
})();
