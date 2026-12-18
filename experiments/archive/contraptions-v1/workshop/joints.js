// Soft joints for the little construction set. Rapier handles collisions and
// bearings. These constraints own their impulses so the same load that moves
// a beam can also pull its fastening out. All quantities are in toy units.
(function () {
  'use strict';
  if (typeof module !== 'undefined') require('../../demolition/street3d/kit.min.js');
  const {Vector3: V, Quaternion: Q} = StreetKit;
  const axes = [new V(1,0,0),new V(0,1,0),new V(0,0,1)];
  const materials = {
    pine:  {label:'松木', density:0.70, grip:0.74, friction:0.63},
    beech: {label:'榉木', density:1.25, grip:1.15, friction:0.55},
    iron:  {label:'铸铁', density:3.70, grip:1.65, friction:0.38}
  };

  // Only centred cuboids carry fastenings. Work in the principal frame
  // to rotate each body's inverse inertia tensor without a matrix inverse.
  function node(body,part) {
    const [w,h,d]=part.size;
    const m=body.isDynamic()?body.invMass():0;
    const inv=new V(12*m/(h*h+d*d),12*m/(w*w+d*d),12*m/(w*w+h*h));
    return {
      body,part,m,inv,p:new V(),q:new Q(),qi:new Q(),v:new V(),w:new V(),
      read() {
        this.p.copy(body.translation());
        this.q.copy(body.rotation()).normalize();
        this.qi.copy(this.q).conjugate();
        this.v.copy(body.linvel());
        this.w.copy(body.angvel());
      },
      write() {
        if (!m) return;
        body.setLinvel(this.v,true);
        body.setAngvel(this.w,true);
      }
    };
  }

  const twist = (out,arm,b) => out.copy(arm).applyQuaternion(b.qi).multiply(b.inv).applyQuaternion(b.q);
  // One scalar damped constraint. Signs are for the impulse on the second
  // body. Accumulated impulses are reset between steps, not between sweeps.
  class Row {
    constructor(a,b,k,c,h,angular=false) {
      this.a=a;
      this.b=b;
      this.angular=angular;
      this.n=new V();
      this.u=new V();
      this.v=new V();
      this.du=new V();
      this.dv=new V();
      this.bias=k/(c+h*k);
      this.soft=1/(h*(c+h*k));
    }
    prepare(ra,rb,n,error) {
      if (this.angular) {
        this.u.copy(n);
        this.v.copy(n);
      } else {
        this.n.copy(n);
        this.u.crossVectors(ra,n);
        this.v.crossVectors(rb,n);
      }
      const {a,b,u,v,du,dv}=this;
      twist(du,u,a);
      twist(dv,v,b);
      this.mass=1/((this.angular?0:a.m+b.m)+u.dot(du)+v.dot(dv)+this.soft);
      this.target=-this.bias*error;
      this.impulse=0;
    }
    sweep() {
      const {n,a,b,u,v}=this;
      const speed=(this.angular?0:n.dot(b.v)-n.dot(a.v))+v.dot(b.w)-u.dot(a.w);
      const d=this.mass*(this.target-speed-this.soft*this.impulse);
      this.impulse+=d;
      if (!this.angular) {
        a.v.addScaledVector(n,-d*a.m);
        b.v.addScaledVector(n, d*b.m);
      }
      a.w.addScaledVector(this.du,-d);
      b.w.addScaledVector(this.dv, d);
    }
  }

  function fastening(link,a,b,h) {
    const {kind,p,q=p}=link;
    const pa=new V(...p).sub(new V(...a.part.at));
    const pb=new V(...q).sub(new V(...b.part.at));
    const span=new V(...p).distanceTo(new V(...q));
    const grip=Math.min(materials[a.part.material].grip,materials[b.part.material].grip);
    const rigid=kind==='bolt';
    const spring=kind==='spring';
    // The smaller face in a butt joint limits its purchase. A strut or
    // spring only carries an axial load, never a free bending moment.
    const area=a.part.at.map((x,i)=>Math.min(a.part.size[i],b.part.size[i],
      (a.part.size[i]+b.part.size[i])/2-Math.abs(x-b.part.at[i])))
      .sort((x,y)=>y-x);
    const seat=rigid ? Math.max(0.2,Math.min(1.6,Math.sqrt(area[0]*area[1]/0.26))) : 1;
    const strength=grip*seat;
    const forceLimit=strength*(rigid?80:spring?42:95);
    const torqueLimit=strength*16;
    const rows=rigid ? [
      ...axes.map(()=>new Row(a,b,14000*seat,85,h)),
      ...axes.map(()=>new Row(a,b,650*seat,9,h,true))
    ] : [new Row(a,b,spring?72:8000,spring?3.5:48,h)];
    const ra=new V(),rb=new V(),delta=new V(),rot=new Q();
    const alpha=1-Math.exp(-h/0.045);
    return {
      link,a,b,forceLimit,torqueLimit,rows,load:0,peak:0,broken:false,
      prepare() {
        ra.copy(pa).applyQuaternion(a.q);
        rb.copy(pb).applyQuaternion(b.q);
        delta.copy(b.p).add(rb).sub(a.p).sub(ra);
        if (rigid) {
          // Blocks start axis-aligned. Use the shortest rotation vector.
          rot.copy(b.q).multiply(a.qi);
          const s=Math.hypot(rot.x,rot.y,rot.z);
          const factor=(rot.w<0?-1:1)*(s>1e-8 ? 2*Math.atan2(s,Math.abs(rot.w))/s : 2);
          for (let i=0;i<3;i++) {
            rows[i].prepare(ra,rb,axes[i],delta.getComponent(i));
            rows[3+i].prepare(ra,rb,axes[i],factor*[rot.x,rot.y,rot.z][i]);
          }
        } else {
          const length=delta.length();
          if (length>1e-7) delta.multiplyScalar(1/length);
          else delta.copy(axes[0]);
          rows[0].prepare(ra,rb,delta,length-span);
        }
      },
      measure() {
        const f=rigid?Math.hypot(rows[0].impulse,rows[1].impulse,rows[2].impulse):Math.abs(rows[0].impulse);
        const t=rigid?Math.hypot(rows[3].impulse,rows[4].impulse,rows[5].impulse):0;
        this.force=f/h;
        this.torque=t/h;
        const ratio=Math.hypot(this.force/forceLimit,this.torque/torqueLimit);
        this.load+=alpha*(ratio-this.load);
        this.peak=Math.max(this.peak,this.load);
        return this.load;
      }
    };
  }

  function solve(nodes,links) {
    for (const n of nodes) n.read();
    for (const l of links) if (!l.broken) l.prepare();
    for (let i=0;i<10;i++) {
      for (const l of links) if (!l.broken) for (const row of l.rows) row.sweep();
    }
    for (const n of nodes) n.write();
    for (const l of links) if (!l.broken) l.measure();
  }
  const api={materials,node,fastening,solve};
  if (typeof module !== 'undefined') module.exports=api;
  else globalThis.Workshop=api;
})();
