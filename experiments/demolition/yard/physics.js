(function(){
  'use strict';
  const {hz,end,handoff,lift,hull,building,axes,round,clamp}=Yard;
  const v=(x,y,z)=>({x,y,z}),identity={x:0,y:0,z:0,w:1};
  const pose=b=>{
    const p=b.translation(),q=b.rotation();
    return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];
  };
  function barge(R,world,box){
    const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,hull.y,hull.z)
      .setAngularDamping(1.7).setLinearDamping(.08).setCanSleep(false));
    // Floor and four physical lips. The shore side is lower for loading.
    const slab=(x,y,z,w,h,d,density)=>world.createCollider(box(w,h,d)
      .setTranslation(x,y,z).setFriction(.94).setDensity(density),b);
    slab(0,0,0,hull.w,.46,hull.d,1.1);
    for(const dir of [-1,1])slab(dir*6.36,1.32,0,.28,2.18,hull.d,.32);
    slab(0,1.32,4.66,12.44,2.18,.28,.32);
    slab(0,.55,-4.66,12.44,.64,.28,.32);
    b.setEnabledTranslations(true,true,false,true);
    b.setEnabledRotations(true,false,true,true);
    return b;
  }
  // Four spring/damper pontoons and a speed controller. No prescribed tilt,
  // cargo parenting or scripted crossing. The rudder constrains lateral drift.
  function float(b,t){
    const c=b.translation(),r=axes(b.rotation()),m=b.mass();
    b.resetForces(true);b.resetTorques(true);
    for(const x of [-5.3,5.3])for(const z of [-3.8,3.8]){
      const p=v(c.x+x*r[0][0]+z*r[0][2],c.y+x*r[1][0]+z*r[1][2],c.z+x*r[2][0]+z*r[2][2]);
      const speed=b.velocityAtPoint(p).y;
      const push=m*3.5+205*(hull.y-p.y)-58*speed;
      b.addForceAtPoint(v(0,Math.max(0,Math.min(840,push)),0),p,true);
    }
    const u=clamp((t-handoff)/6.3),goal=13*u*u*(3-2*u);
    const force=5*(goal-c.x)+5*(13*6*u*(1-u)/6.3-b.linvel().x);
    b.addForce(v(m*Math.max(-6,Math.min(6,force)),0,0),true);
  }
  function grade(run,damage,cost,stable,delivery){
    const {level,parts,count}=run;
    let total=0,good=0;
    const accepted=[];
    for(let i=0;i<count;i++){
      const mass=FairJudge.mass(parts[i]);
      total+=mass;
      if(stable[i]){good+=mass;accepted.push(i)}
    }
    const fraction=level===1?clamp(1-delivery.gap/lift):good/total;
    const safe=damage.length===0,arrived=level!==2||delivery.crossed;
    const pass=safe&&arrived&&(level===1?delivery.landed:fraction>=(level===0?.7:.6));
    return {pass,percent:round(100*fraction),cost,damage,accepted,...delivery};
  }
  async function simulate(level,plan,record=false){
    const cost=Yard.validate(plan),{lot,parts,count}=Yard.describe(level);
    const R=StreetKit.freshPhysics();await R.init();
    const world=new R.World(v(0,-14,0));
    world.timestep=1/hz;world.numSolverIterations=8;
    const box=(w,h,d)=>R.ColliderDesc.cuboid(w/2,h/2,d/2);
    try{
      const land=world.createRigidBody(R.RigidBodyDesc.fixed());
      if(level===2){
        world.createCollider(box(200,12,100).setTranslation(0,-6,-50),land);
        world.createCollider(box(200,1,200).setTranslation(0,-12.5,0),land);
      }else world.createCollider(box(300,.4,300).setTranslation(0,-.2,0),land);
      const bodies=parts.map(p=>{
        const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
          .setAngularDamping(p.shape==='ball'?1.25:.45).setLinearDamping(.12).setCcdEnabled(true));
        const shape=p.shape==='ball'?R.ColliderDesc.ball(p.w/2):
          p.shape==='cylinder'?R.ColliderDesc.cylinder(p.h/2,p.w/2):box(p.w,p.h,p.d);
        world.createCollider(shape.setDensity(p.density??1).setFriction(.65)
          .setRestitution(p.shape==='ball'?.38:.035),b);
        if(p.kind==='loft')world.createCollider(box(4.2,.26,3).setTranslation(0,.98,0).setFriction(.62),b);
        return b;
      });
      const machines=plan.devices.map(d=>{
        const start=Yard.rigPose(d,0);
        const b=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
          .setTranslation(...start.slice(0,3)).setRotation(Yard.rotation(d)));
        const collider=world.createCollider(box(...d.size).setFriction(d.kind==='rail'?.14:.65)
          .setRestitution(d.kind==='pad'?.78:.03),b);
        for(const actor of bodies)for(let j=0;j<actor.numColliders();j++){
          const hit=collider.contactCollider(actor.collider(j),0);
          if(hit&&hit.distance<-.005)throw Error('设备起点与建筑重叠');
        }
        return b;
      });
      const actors=bodies.concat(machines),frames=[],damage=[],moved=new Set();
      let ferry,newHouse,checkShape;
      const delivery={};
      if(level===1){
        newHouse=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0,lift+building[1]/2,0));
        world.createCollider(box(...building),newHouse);actors.push(newHouse);
        checkShape=new R.Cuboid(...building.map(n=>n/2));
        Object.assign(delivery,{landed:false,gap:lift,obstruction:null});
      }
      if(level===2){
        ferry=barge(R,world,box);actors.push(ferry);
        Object.assign(delivery,{crossed:false,maxTilt:0});
      }
      const snapshot=()=>actors.map(pose);
      const stable=Array(count).fill(false),retained=Array(count).fill(0);
      const {pulse,devices}=plan;
      if(record)frames.push(snapshot());
      for(let tick=1;tick<=end*hz;tick++){
        const t=tick/hz;
        machines.forEach((b,i)=>b.setNextKinematicTranslation(v(...Tour.point(devices[i].path,t))));
        if(ferry)float(ferry,t);
        if(pulse&&tick===Math.round(pulse.at*hz)){
          parts.forEach((p,i)=>{
            if(i>=count)return;
            const u=bodies[i].linvel();
            bodies[i].setLinvel(v(u.x,u.y+.35*p.y,u.z),true);
            const spin=[0,2,4.5,7][pulse.level]*(i%3===1?-1:1)*p.face*(.92+.14*Math.sin(i*57));
            if(p.kind==='bay'||p.kind==='side')
              bodies[i].setAngvel(p.kind==='bay'?v(spin,.3,0):v(0,-.4,spin),true);
          });
        }
        if(newHouse&&t>handoff&&!delivery.event){
          // The crane tests the next 1/30-unit descent with the actual rotated
          // colliders. Stop at first contact instead of flattening the debris.
          const gap=Math.max(0,lift-3*(t-handoff)),p=v(0,gap+building[1]/2,0);
          outer:for(let i=0;i<actors.length-1;i++){
            const b=actors[i];
            for(let j=0;j<b.numColliders();j++)if(b.collider(j).intersectsShape(checkShape,p,identity)){
              delivery.obstruction=i;delivery.event=tick;break outer;
            }
          }
          if(!delivery.event){
            newHouse.setNextKinematicTranslation(p);
            delivery.gap=gap;
            if(gap===0){delivery.landed=true;delivery.event=tick}
          }
        }
        world.step();
        for(let i=count;i<bodies.length;i++){
          const b=bodies[i],p=parts[i];
          if(moved.has(i)||b.isSleeping())continue;
          const u=b.translation();
          if(Math.hypot(u.x-p.x,u.y-p.y,u.z-p.z)>.4||Math.abs(b.rotation().w)<Math.cos(Math.PI/12)){
            moved.add(i);damage.push({id:i,tick,label:p.label});
          }
        }
        if(level===0&&tick>end*hz-45)for(let i=0;i<count;i++){
          const u=bodies[i].linvel(),o=bodies[i].angvel();
          if(Yard.inZone(parts[i],pose(bodies[i]))&&Math.hypot(u.x,u.y,u.z)<.4&&Math.hypot(o.x,o.y,o.z)<.55)
            retained[i]++;
          stable[i]=retained[i]===45;
        }
        if(ferry&&!delivery.crossed){
          const bp=pose(ferry);
          delivery.maxTilt=Math.max(delivery.maxTilt,Math.acos(Math.max(-1,Math.min(1,axes(ferry.rotation())[1][1])))*180/Math.PI);
          for(let i=0;i<count;i++){
            retained[i]=Yard.onboard(pose(bodies[i]),bp)?retained[i]+1:0;
            stable[i]=retained[i]>=45;
          }
          if(bp[0]>=hull.finish){delivery.crossed=true;delivery.event=tick}
        }
        if(record)frames.push(snapshot());
      }
      const terminal=snapshot();
      if(!terminal.every(f=>f.every(Number.isFinite)))throw Error('模拟异常');
      if(!record)frames.push(terminal);
      if(ferry)delivery.maxTilt=Yard.round(delivery.maxTilt);
      if(newHouse)delivery.gap=Yard.round(delivery.gap);
      const run={level,lot,parts,count,plan,frames};
      run.result=grade(run,damage,cost,stable,delivery);
      return run;
    }finally{world.free()}
  }
  Yard.simulate=simulate;
})();
