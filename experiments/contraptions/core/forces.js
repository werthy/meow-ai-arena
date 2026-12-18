// External forces and one-way cables for toy mechanisms. Distances are in
// grid units. All impulses are evaluated at the simulation step, not replay FPS.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./kit.js'):Workshop;
  const {Vector3:V,Quaternion:Q}=StreetKit;
  const rad=Math.PI/180,unit=v=>Math.max(0,Math.min(1,v));
  const eye=(o,p)=>new V(...I.sub(p,o.at));
  function nozzle(f) {
    const a=f.angle*rad,b=(f.yaw||0)*rad;
    return new V(Math.sin(a)*Math.cos(b),Math.cos(a),Math.sin(a)*Math.sin(b));
  }
  function fanDrive(o,f,dt) {
    const r=eye(o,f.p),axis=nozzle(f),q=new Q(),at=new V(),push=new V();
    return (direction=1)=>{
      q.copy(o.b.rotation());
      at.copy(r).applyQuaternion(q).add(o.b.translation());
      push.copy(axis).applyQuaternion(q).multiplyScalar(f.power*dt*direction);
      o.b.applyImpulseAtPoint(push,at,true);
    };
  }

  // Effective inverse mass along the line at an off-centre attachment.
  function compliance(body,p,n) {
    const v=new V().copy(p).sub(body.worldCom()).cross(n);
    const [xx,xy,xz,yy,yz,zz]=body.effectiveWorldInvInertiaSqrt().elements;
    return body.invMass()+(v.x*xx+v.y*xy+v.z*xz)**2+
      (v.x*xy+v.y*yy+v.z*yz)**2+(v.x*xz+v.y*yz+v.z*zz)**2;
  }
  function cord(a,b,l,dt) {
    const ra=eye(a,l.p),rb=eye(b,l.q);
    const pa=new V(),pb=new V(),n=new V(),q=new Q(),dv=new V();
    const start=I.length(l.p,l.q)+l.slack;
    const grip=Math.min(I.materials[a.part.material].grip,I.materials[b.part.material].grip);
    const limit=grip*110,k=2600,c=22,alpha=1-Math.exp(-dt/0.045);
    return {
      link:l,start,rest:start,force:0,torque:0,load:0,peak:0,broken:false,
      solve(reel) {
        if (reel) this.rest=Math.min(start,Math.max(start-l.travel,this.rest-l.speed*dt*reel));
        pa.copy(ra).applyQuaternion(q.copy(a.b.rotation())).add(a.b.translation());
        pb.copy(rb).applyQuaternion(q.copy(b.b.rotation())).add(b.b.translation());
        n.copy(pb).sub(pa);
        const dist=n.length(),excess=dist-this.rest;
        this.force=0;
        // Both ends can fall freely inside the slack radius. It never pushes.
        if (excess>0) {
          n.multiplyScalar(1/dist);
          const speed=dv.copy(b.b.velocityAtPoint(pb)).sub(a.b.velocityAtPoint(pa)).dot(n);
          const inverse=compliance(a.b,pa,n)+compliance(b.b,pb,n);
          this.force=Math.max(0,(k*excess+(c+dt*k)*speed)/(1+(c+dt*k)*dt*inverse));
          n.multiplyScalar(this.force*dt);
          a.b.applyImpulseAtPoint(n,pa,true);
          b.b.applyImpulseAtPoint(n.negate(),pb,true);
        }
        this.load+=alpha*(this.force/limit-this.load);
        this.peak=Math.max(this.peak,this.load);
      }
    };
  }

  // Integrate buoyancy at distributed sample cells, so submerged ends lift
  // the boat and create roll/pitch torque. No centre-of-mass height servo.
  function buoyancy(o,water,dt) {
    const {b,part}=o,[w,h,d]=o.size;
    const points=[];
    const nx=w>1?5:3,ny=h>0.6?4:2,nz=d>0.7?4:2;
    let total=0;
    for (let i=0;i<nx;i++) for (let j=0;j<ny;j++) for (let z=0;z<nz;z++) {
      const u=(i+0.5)/nx,v=(j+0.5)/ny;
      const height=part?.shape==='rise'?h*u:part?.shape==='fall'?h*(1-u):h;
      const dx=(u-0.5)*w,dy=v*height-h/2,dz=((z+0.5)/nz-0.5)*d;
      if (o.kind==='wheel'&&u*u-u+v*v-v+0.25>0) continue;
      const vol=w/nx*height/ny*d/nz;
      total+=vol;
      points.push({at:new V(dx,dy,dz),vol,dy:height/ny});
    }
    const volume=o.kind==='wheel'?Math.PI*w*w*d/4:total;
    const rot=new Q(),centre=new V(),up=new V(),force=new V(),moment=new V();
    const p=new V(),v=new V(),r=new V(),local=new V(),com=new V();
    const scale=volume/total;
    return ()=>{
      const pos=b.translation();
      o.wet=0;
      if (pos.y>water.y+Math.hypot(w,h,d)/2) return;
      centre.copy(pos);
      com.copy(b.worldCom());
      rot.copy(b.rotation());
      up.set(0,1,0).applyQuaternion(rot.clone().conjugate());
      const side=Math.abs(up.x)*w/nx+Math.abs(up.z)*d/nz;
      force.set(0,0,0);moment.set(0,0,0);
      let wet=0;
      for (const cell of points) {
        p.copy(cell.at).applyQuaternion(rot).add(centre);
        if (p.x<water.left||p.x>water.right||Math.abs(p.z)>water.halfDepth) continue;
        const ratio=unit(0.5+(water.y-p.y)/(side+Math.abs(up.y)*cell.dy));
        if (!ratio) continue;
        const vol=ratio*cell.vol*scale;
        wet+=vol;
        v.copy(b.velocityAtPoint(p));
        v.x-=water.current||0;
        v.z-=water.drift||0;
        const drag=(0.9+Math.min(6,v.length())*0.19)*(water.drag||1);
        local.set(-drag*v.x,9.81-2.7*drag*v.y,-1.35*drag*v.z).multiplyScalar(vol*dt);
        force.add(local);
        moment.add(r.copy(p).sub(com).cross(local));
      }
      o.wet=wet/volume;
      if (wet) {
        b.applyImpulse(force,true);
        b.applyTorqueImpulse(moment,true);
      }
    };
  }
  // Four sample patches per cloth. The normal component of relative airflow
  // pushes the panel. A tilted panel can trade height for horizontal motion,
  // while the pressure in still air always opposes normal velocity.
  function airLoad(o,e,dt) {
    const {part,b}=o,gas=part.rig==='gas';
    const q=new Q(),normal=new V(),pos=new V(),rel=new V(),at=new V(),imp=new V();
    const force=new V(),moment=new V(),lever=new V();
    const {n,u,v,area}=I.face(part);
    const patches=[];
    for (const a of [-0.25,0.25]) for (const z of [-0.25,0.25]) {
      patches.push(new V(...u).multiplyScalar(a).addScaledVector(new V(...v),z));
    }
    const lift=gas?I.liftOf(part)*9.81*dt:0;
    const size=(gas?0.085:0.42)*area*dt/patches.length;
    const still=[0,0,0];
    o.aero=new V();
    return ()=>{
      const dry=1-o.wet;
      o.aero.set(0,0,0);
      if (dry<=0) return;
      pos.copy(b.translation());q.copy(b.rotation());
      normal.set(...n).applyQuaternion(q);
      const centre=b.worldCom(),wind=e.wind||still;
      force.set(0,lift*dry,0);moment.set(0,0,0);
      for (const local of patches) {
        at.copy(local).applyQuaternion(q).add(pos);
        rel.set(...wind).sub(b.velocityAtPoint(at));
        // The effective-mass denominator keeps a light, fast moving corner
        // from being accelerated past the local flow in one solver step.
        const speed=rel.length();
        if (speed<1e-6) continue;
        if (gas) imp.copy(rel).multiplyScalar(1/speed);
        else imp.copy(normal);
        const a=size*speed*dry;
        const pressure=rel.dot(imp)*a/(1+patches.length*a*compliance(b,at,imp));
        imp.multiplyScalar(pressure);
        force.add(imp);
        moment.add(lever.copy(at).sub(centre).cross(imp));
      }
      b.applyImpulse(force,true);
      b.applyTorqueImpulse(moment,true);
      o.aero.copy(force).multiplyScalar(1/dt);
    };
  }

  // Each controller has a single rising edge. A contact observed on this
  // physics step starts its clock on the next one. No per-course conditionals.
  function clock(control,rate) {
    const {type='start',delay=0,duration=0}=control||{};
    let trigger=type==='start'?0:null;
    const wait=Math.round(delay*rate),span=duration?Math.max(1,Math.round(duration*rate)):Infinity;
    return (index,test)=>{
      if (trigger===null&&test(type,control.sensor)) trigger=index;
      return trigger!==null&&index>=trigger+wait&&index<trigger+wait+span;
    };
  }
  // The gate starts once. All phase boundaries use integer simulation steps.
  // Negative drive reverses the command, never the recorded velocity or pose.
  function command(control,rate) {
    const gate=clock(control,rate),pattern=control?.pattern;
    const beat=pattern?Math.round(control.beat*rate):0;
    let origin;
    return (step,test)=>{
      if (!gate(step,test)) return 0;
      if (!pattern) return 1;
      if (origin===undefined) origin=step;
      const phase=Math.floor((step-origin)/beat);
      if (pattern==='turn') return phase===0?1:-1;
      return phase%2===0?1:pattern==='cycle'?-1:0;
    };
  }
  Object.assign(I,{fanDrive,nozzle,cord,buoyancy,airLoad,clock,command});
  if (typeof module!=='undefined') module.exports=I;
})();
