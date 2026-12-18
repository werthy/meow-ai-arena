// Round 2. Separate from the frozen Round 1 physics and action vocabulary.
(function(){
  'use strict';
  const {Hz,shops}=Town, seconds=15;
  const v=(x,y,z)=>({x,y,z});
  function layout(scene){
    const template=Town.layout();
    const parts=scene.wings.flatMap(({x,z,floors,cap},wing)=>
      template.filter(p=>p.kind!=='loft'?p.f<floors:cap!==null).map(p=>{
        const loft=p.kind==='loft';
        return {...p,wing,x:x+p.x+(loft?cap:0),z:z+p.z,
          y:loft?floors*2.2+.85:p.y,f:loft?floors:p.f};
      }));
    if(scene.bridge){
      const [a,b]=scene.wings;
      parts.push({kind:'deck',wing:-1,f:a.floors,x:(a.x+b.x)/2,z:(a.z+b.z)/2,
        y:a.floors*2.2+.22,w:b.x-a.x+1,d:2,h:.44});
    }
    return parts;
  }
  const dims={blade:[5.2,3.62,.5],sweep:[14.3,2.3,.32],jaw:[.26,2.06,2]};
  function point(path,t){
    let i=0;
    while(i+1<path.length && t>path[i+1][0])i++;
    const a=path[i],b=path[i+1]||a;
    const k=a===b?0:Math.max(0,(t-a[0])/(b[0]-a[0]));
    return a.slice(1).map((n,j)=>n+k*(b[j+1]-n));
  }
  function schedule(plan){
    if(!Array.isArray(plan)||plan.length>4)throw Error('expected up to four devices');
    const used=new Set();
    return plan.map(({type,path,at,power})=>{
      if(used.has(type))throw Error('duplicate device');
      used.add(type);
      const time=t=>Number.isInteger(t)&&t>=0&&t<=110;
      if(type==='pulse'){
        if(!time(at)||at<1||!Number.isInteger(power)||power<15||power>70)throw Error('pulse');
        return {type,start:at/10,end:at/10+.4,power,price:110+3*power};
      }
      if(!Object.hasOwn(dims,type)||!Array.isArray(path)||path.length<2||path.length>24)
        throw Error('invalid device or path');
      let distance=0;
      path.forEach((p,i)=>{
        if(!Array.isArray(p)||p.length!==(type==='jaw'?5:4)||!p.every(Number.isFinite))
          throw Error('bad waypoint');
        const [t,x,y,z,g=0]=p;
        if(!time(t)||Math.abs(x)>8||Math.abs(z)>16||y<dims[type][1]/2||y>20||
          (type==='jaw'&&(g<.75||g>4)))throw Error('out of range');
        if((!i||i===path.length-1)&&Math.abs(z)<12&&y<17)throw Error('park at both ends');
        if(!i)return;
        const [u,a,b,c,h=0]=path[i-1];
        const d=Math.hypot(Math.abs(x-a)+Math.abs(g-h),y-b,z-c);
        if(u>=t||d>(t-u)*1.2+1e-8)throw Error('invalid time or speed');
        distance+=d;
      });
      return {type,path,start:path[0][0]/10,end:path.at(-1)[0]/10,
        price:({blade:60,sweep:90,jaw:115})[type]+Math.ceil(distance)};
    });
  }
  async function simulate(scene,plan,record=false){
    const actions=schedule(plan);
    const R=StreetKit.freshPhysics();
    await R.init();
    const world=new R.World(v(0,-14,0));
    world.timestep=1/Hz;world.numSolverIterations=8;
    const pieces=layout(scene), frames=[], tools=[], contacts=[];
    function block(b,w,h,d,x=0,y=0,z=0,friction=.62) {
      return world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2)
        .setFriction(friction).setTranslation(x,y,z).setRestitution(.035),b);
    }
    function fixed(x,y,z,w,h,d) {
      return block(world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x,y,z)),w,h,d);
    }
    fixed(0,-.2,0,150,.4,150);
    const fixtures=new Map();
    shops.forEach(([x,y,z],shop)=>{
      const parts=Contract.fixtures(shop);
      parts.forEach((box,part)=>fixtures.set(fixed(...box).handle,{shop,part}));
    });
    const bodies=pieces.map(p=>{
      const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z)
        .setAngularDamping(.45).setLinearDamping(.12).setCcdEnabled(true));
      block(b,p.w,p.h,p.d);
      if(p.kind==='loft')block(b,4.2,.26,3,0,.98,0);
      return b;
    });
    function tool(kind,pos,w,h,d,sign=1,action=null) {
      const b=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()
        .setTranslation(...pos(0)));
      block(b,w,h,d,0,0,0,.35);
      if(kind==='jaw')block(b,.65,.20,2,-sign*.36,-.93,0,.96);
      tools.push({b,kind,pos,w,h,d,sign,action});
    }

    // Parked tools stay solid throughout, including before and after their path.
    for(const a of actions)if(a.path){
      for(const sign of a.type==='jaw'?[-1,1]:[1]){
        tool(a.type,t=>{
          const [x,y,z,g=0]=point(a.path,t*10);
          return [x+sign*g,y,z];
        },...dims[a.type],sign,a);
      }
    }
    const queue=new R.EventQueue(true);
    const actors=[...bodies,...tools.map(t=>t.b)];
    const owners=new Map();
    actors.forEach((b,i)=>{
      for(let j=0;j<b.numColliders();j++){
        const c=b.collider(j);
        if(i>=pieces.length)c.setActiveCollisionTypes(R.ActiveCollisionTypes.DEFAULT|R.ActiveCollisionTypes.KINEMATIC_FIXED);
        owners.set(c.handle,i);c.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
      }
    });
    const pose=b=>{
      const p=b.translation(),q=b.rotation();
      return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];
    };

    const history=()=>frames.push(actors.map(pose));
    const touching=new Set();
    if(record)history();
    const pulse=actions.find(a=>a.type==='pulse');
    let quiet=0;
    for(let tick=1;tick<=Hz*seconds;tick++){
      const t=tick/Hz;

      for(const {b,pos} of tools)b.setNextKinematicTranslation(v(...pos(t)));
      // Toy spin ability, with no targeting. No exemptions for moved pieces.
      if(pulse&&tick===Math.round(pulse.start*Hz)){
        pieces.forEach((p,i)=>{
          bodies[i].setLinvel(v(0,p.y*.35,0),true);
          if(p.kind!=='bay'&&p.kind!=='side')return;
          const flip=(i%3===1?-1:1)*p.face;
          const spin=pulse.power/10*flip*(.92+.14*Math.sin(i*57));
          bodies[i].setAngvel(p.kind==='bay'?v(spin,.3,0):v(0,-.4,spin),true);
        });
      }
      world.step(queue);
      queue.drainCollisionEvents((a,b,start)=>{
        if(!start)return;
        const {shop=-1,part=0}=fixtures.get(a)??fixtures.get(b)??{};
        const i=owners.get(a),j=owners.get(b);
        const tool=Math.max(i??-1,j??-1)>=pieces.length;
        if(shop<0&&!tool)return;
        const id=shop>=0?(i??j):Math.min(i,j);
        if(id==null || (shop<0 && id>=pieces.length))return;
        const key=shop>=0?'shop'+shop+'-'+part:'tool'+Math.max(i,j);
        if(touching.has(key))return;
        touching.add(key);
        contacts.push({tick,id,shop,part,kind:shop>=0?'shop':'tool',source:key});
      });
      if(tick>Hz*(seconds-.5)){
        const slow=bodies.every(b=>{
          const u=b.linvel(),o=b.angvel();
          return Math.hypot(u.x,u.y,u.z)<.15 && Math.hypot(o.x,o.y,o.z)<.12;
        });
        quiet=slow?quiet+1:0;
      }
      if(record||tick===Hz*seconds)history();
    }
    queue.free();world.free();

    const run={frames,contacts,pieces,actions,seconds,settled:quiet>=Hz/2,
      tools:tools.map(({kind,w,h,d,sign,action})=>({kind,w,h,d,sign,action})),mode:'contract',tour:true};
    const j=Contract.judge(run);
    const cleanup=75*j.outside.length+Math.ceil(20*j.excess);
    run.result={height:j.height,settled:j.settled,reasons:j.reasons,above:j.above.length,
      outside:j.outside.length,damage:j.damage,tools:j.tools,cleanup,repair:j.repair,
      cost:j.reasons.length?null:j.tools+cleanup+j.repair};
    return run;
  }
  globalThis.Tour={layout,schedule,simulate,point,seconds};
})();
