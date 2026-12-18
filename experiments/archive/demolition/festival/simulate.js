(function(){
  const {Hz}=Town,seconds=Tour.seconds,v=(x,y,z)=>({x,y,z});
  function pose(b){
    const p=b.translation(),q=b.rotation();
    return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];
  }
  function validate(plan){
    if(!Array.isArray(plan)||plan.some(a=>typeof a?.type!=='string'))throw Error('设备格式错误');
    return Tour.schedule(plan);
  }
  async function play(scene,plan,record=false){
    const actions=validate(plan),pieces=Fairground.build(scene);
    const R=StreetKit.freshPhysics();
    await R.init();
    const world=new R.World(v(0,-14,0));
    try{
      world.timestep=1/Hz;world.numSolverIterations=8;
      const box=(w,h,d)=>R.ColliderDesc.cuboid(w/2,h/2,d/2);
      const ground=world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(0,-.2,0));
      world.createCollider(box(500,.4,500).setFriction(.66),ground);
      const bodies=pieces.map(p=>{
        const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
          .setAngularDamping(p.shape==='ball'?1.25:.45).setLinearDamping(.12).setCcdEnabled(true));
        const shape=p.shape==='ball'?R.ColliderDesc.ball(p.w/2):
          p.shape==='cylinder'?R.ColliderDesc.cylinder(p.h/2,p.w/2):box(p.w,p.h,p.d);
        world.createCollider(shape.setDensity(p.density??1).setFriction(.65)
          .setRestitution(p.shape==='ball'?.38:.035),b);
        if(p.kind==='loft')world.createCollider(box(4.2,.26,3).setTranslation(0,.98,0).setFriction(.62),b);
        return b;
      });
      pieces.forEach((p,i)=>{
        if(p.hinge!=null)world.createImpulseJoint(R.JointData.spherical(v(0,-.22,0),v(0,2,0)),
          bodies[p.hinge],bodies[i],true);
      });
      const tools=[];
      for(const action of actions)if(action.path){
        for(const sign of action.type==='jaw'?[-1,1]:[1]){
          const kind=action.type;
          const pos=t=>{
            const [x,y,z,g=0]=Tour.point(action.path,t*10);
            return [x+g*sign,y,z];
          };
          const b=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...pos(0)));
          const dims={jaw:[.26,2.06,2],blade:[5.2,3.62,.5],sweep:[14.3,2.3,.32]}[kind];
          world.createCollider(box(...dims).setFriction(.35),b);
          if(kind==='jaw')world.createCollider(box(.65,.2,2).setTranslation(-sign*.36,-.93,0).setFriction(.96),b);
          tools.push({kind,b,pos,action,sign});
        }
      }
      const actors=[...bodies,...tools.map(t=>t.b)],frames=[],damage=[],broken=new Set();
      const history=()=>frames.push(actors.map(pose));
      if(record)history();
      const pulse=actions.find(a=>a.type==='pulse'),unstable=[];
      for(let tick=1;tick<=seconds*Hz;tick++){
        for(const {b,pos} of tools)b.setNextKinematicTranslation(v(...pos(tick/Hz)));
        if(pulse&&tick===Math.round(pulse.start*Hz)){
          pieces.forEach((p,i)=>{
            if(p.group)return;
            const u=bodies[i].linvel();
            bodies[i].setLinvel(v(u.x,u.y+.35*p.y,u.z),true);
            if(p.kind!=='bay'&&p.kind!=='side')return;
            const spin=pulse.power/10*(i%3===1?-1:1)*p.face*(.92+.14*Math.sin(i*57));
            bodies[i].setAngvel(p.kind==='bay'?v(spin,.3,0):v(0,-.4,spin),true);
          });
        }
        world.step();
        bodies.forEach((b,i)=>{
          const p=pieces[i];
          if(b.isSleeping())return;
          if(p.group&&!broken.has(i)){
            const u=b.translation(),q=b.rotation();
            if(Math.hypot(u.x-p.x,u.y-p.y,u.z-p.z)>.4 || Math.abs(q.w)<Math.cos(Math.PI/12)){
              broken.add(i);damage.push({tick,id:i,label:p.label});
            }
          }
          if(!p.group&&tick>Hz*(seconds-.5)){
            const u=b.linvel(),o=b.angvel();
            if(Math.hypot(u.x,u.y,u.z)>.4||Math.hypot(o.x,o.y,o.z)>.55)unstable[i]=true;
          }
        });
        if(record)history();
      }
      if(!record)history();
      if(!frames.at(-1).every(f=>f.every(Number.isFinite)))throw Error('invalid physics state');
      const result=FairJudge.score(pieces,frames.at(-1),actions.reduce((n,a)=>n+a.price,0),damage,unstable);
      return {pieces,actions,frames,seconds,result,contacts:[],mode:'contract',tour:true,festival:true,
        tools:tools.map(({kind,action,sign})=>({kind,action,sign}))};
    }finally{world.free()}
  }
  globalThis.Festival={play,validate};
})();
