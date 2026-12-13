(function(){
  'use strict';
  const {hz,depart,end,round,clamp}=Port,step=1/hz;
  const v=(x,y,z)=>({x,y,z});
  const pose=b=>{
    const p=b.translation(),q=b.rotation();
    return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];
  };
  function pieces(R,world,parts,box){
    return parts.map(p=>{
      const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
        .setAngularDamping(p.shape==='ball'?1.25:.45).setLinearDamping(.12).setCcdEnabled(true));
      const shape=p.shape==='ball'?R.ColliderDesc.ball(p.w/2):
        p.shape==='cylinder'?R.ColliderDesc.cylinder(p.h/2,p.w/2):box(p.w,p.h,p.d);
      world.createCollider(shape.setDensity(p.density??1).setFriction(.65)
        .setRestitution(p.shape==='ball'?.38:.035),b);
      if(p.kind==='loft')world.createCollider(box(4.2,.26,3).setTranslation(0,.98,0).setFriction(.62),b);
      return b;
    });
  }
  function rig(R,world,actors,bodies,box){
    return actors.map(a=>{
      const start=a.pose(0),[x,y,z,w]=start.slice(3);
      const type=['belt','guide'].includes(a.kind)?R.RigidBodyDesc.fixed():R.RigidBodyDesc.kinematicPositionBased();
      const b=world.createRigidBody(type.setTranslation(...start.slice(0,3)).setRotation({x,y,z,w}));
      for(const {size,offset} of Port.shapes(a)){
        const shape=box(...size).setTranslation(...offset);
        if(a.kind==='belt')shape.setFriction(.04).setFrictionCombineRule(R.CoefficientCombineRule.Min);
        else shape.setFriction(a.kind==='guide'?.17:a.kind==='grab'?.95:.47);
        const c=world.createCollider(shape,b);
        for(const actor of bodies)for(let j=0;j<actor.numColliders();j++){
          const hit=c.contactCollider(actor.collider(j),0);
          if(hit&&hit.distance<-.004)throw Error('第 '+(a.index+1)+' 件设备起点占用了建筑');
        }
      }
      return b;
    });
  }
  // Tangential motor impulse at the mean top contact. Force is bounded by the
  // previous contact load. No attraction, repositioning or attaching cargo.
  function drive(world,belt,a,t,owners,touched){
    const active=t>=a.start&&t<=a.stop,speed=active?a.speed:0;
    world.contactPairsWith(belt,c=>{
      const id=owners.get(c.handle);
      if(id===undefined)return;
      const b=c.parent();
      world.contactPair(belt,c,(m,flipped)=>{
        if(m.normal().y*(flipped?-1:1)<.7||!m.numSolverContacts())return;
        let normal=0;
        for(let j=0;j<m.numContacts();j++)normal+=m.contactImpulse(j);
        if(normal<=0)return;
        const n=m.numSolverContacts(),p=v(0,0,0);
        for(let j=0;j<n;j++){
          const pt=m.solverContactPoint(j);
          p.x+=pt.x/n;p.y+=pt.y/n;p.z+=pt.z/n;
        }
        const vel=b.velocityAtPoint(p);
        const dx=speed*a.dx-vel.x,dz=speed*a.dz-vel.z;
        const gain=Math.min(.38*b.mass(),Math.min(1.36*normal,.48*b.mass())/Math.max(.01,Math.hypot(dx,dz)));
        b.applyImpulseAtPoint(v(gain*dx,0,gain*dz),p,true);
        if(active)touched.add(id);
      });
    });
  }
  function flip(parts,bodies,count,level){
    for(let i=0;i<count;i++){
      const b=bodies[i],p=parts[i],u=b.linvel();
      const spin=[0,2,4.5,7][level]*(i%3===1?-1:1)*p.face*(.92+.14*Math.sin(i*57));
      b.setLinvel(v(u.x,u.y+.35*p.y,u.z),true);
      if(p.kind==='bay'||p.kind==='side')b.setAngvel(p.kind==='bay'?v(spin,.3,0):v(0,-.4,spin),true);
    }
  }
  function blockers(R,s,list){
    if(!s.lot)return [];
    const {width,depth,height}=Port.foundation;
    const volume=new R.Cuboid(width/2,height/2,depth/2);
    const center=v(0,height/2,s.z),orientation={x:0,y:0,z:0,w:1};
    const blocked=[];
    list.forEach((b,i)=>{
      for(let j=0;j<b.numColliders();j++){
        if(b.collider(j).intersectsShape(volume,center,orientation)){blocked.push(i);break}
      }
    });
    return blocked;
  }
  function grade(site,j,damage,blocked){
    const clear=blocked.length===0;
    const safe=damage.length===0,pass=safe&&j.freight&&clear;
    const loss=damage.reduce((sum,e)=>sum+site.parts[e.id].loss,0);
    const cargo=.2*j.before+.8*j.after;
    const economy=.82+.18*120/(120+site.cost);
    const score=round(cargo*economy*(1-Math.min(.55,loss))*(j.intact?1:.6)*(j.split?1:.75)*(clear?1:.8));
    return {...j,safe,clear,blocked,pass,damage,score,cost:site.cost};
  }
  async function play(s,plan,record=false){
    const site=Port.preview(s,plan);
    const {actors,parts,count}=site;
    const R=StreetKit.freshPhysics();
    await R.init();
    const world=new R.World(v(0,-14,0));
    world.timestep=step;world.numSolverIterations=8;
    const box=(w,h,d)=>R.ColliderDesc.cuboid(w/2,h/2,d/2);
    try{
      const land=world.createRigidBody(R.RigidBodyDesc.fixed());
      world.createCollider(box(200,12,100).setTranslation(0,-6,-50),land);
      world.createCollider(box(200,1,200).setTranslation(0,-12.5,0),land);
      const bodies=pieces(R,world,parts,box);
      const owners=new Map();
      bodies.forEach((b,i)=>{for(let k=0;k<b.numColliders();k++)owners.set(b.collider(k).handle,i)});
      const machines=rig(R,world,actors,bodies,box);
      const boats=s.boats.map(spec=>Port.vessel(R,world,spec));
      const all=bodies.concat(machines,boats);
      const inspect=Port.monitor(site),moved=new Set(),damage=[],frames=[],stats=[],touched=new Set();
      let frame=all.map(pose);
      const trace=info=>{if(record){frames.push(frame);stats.push(info)}};
      trace(inspect.sample(frame,0));
      for(let tick=1;tick<=end*hz;tick++){
        const t=tick/hz;
        if(t<=depart){
          actors.forEach((a,i)=>{
            const b=machines[i];
            if(a.kind==='belt')drive(world,b.collider(0),a,t,owners,touched);
            if(a.kind==='ram'||a.kind==='grab')b.setNextKinematicTranslation(v(...a.pose(t)));
          });
          if(site.flip&&tick===Math.round(site.flip.at*hz))flip(parts,bodies,count,site.flip.level);
        }
        boats.forEach((b,i)=>Port.sail(s,b,s.boats[i],frame[site.firstBoat+i],t));
        world.step();
        frame=all.map(pose);
        for(let i=count;i<parts.length;i++){
          if(moved.has(i)||bodies[i].isSleeping())continue;
          const f=frame[i],p=parts[i];
          if(Math.hypot(f[0]-p.x,f[1]-p.y,f[2]-p.z)>.4||Math.abs(f[6])<Math.cos(Math.PI/12)){
            moved.add(i);damage.push({id:i,tick,label:p.label});
          }
        }
        trace(inspect.sample(frame,tick));
      }
      if(!frame.every(f=>f.every(Number.isFinite)))throw Error('物理异常');
      const result=grade(site,inspect.result(),damage,blockers(R,s,bodies.concat(machines)));
      result.conveyed=[...touched].filter(i=>i<count).sort((a,b)=>a-b);
      return {result,frames,stats};
    }finally{world.free()}
  }
  Object.assign(Port,{play,grade});
})();
