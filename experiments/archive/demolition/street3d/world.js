// Model-town physics. All building pieces are dynamic from frame zero.
(function() {
  'use strict';
  const Hz=90, duration=9, H=2.2, roof=5*H;
  const v=(x,y,z)=>({x,y,z});
  const ease=(t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)};
  const shops=[[-11,1.8,0],[11,1.8,0]];
  function layout() {
    const pieces=[];
    function part(kind,f,x,y,z,w,h,d,face=0) {
      pieces.push({kind,f,x,y,z,w,h,d,face});
    }
    for(let f=0;f<5;f++) {
      const y=f*H+1;
      for(const dir of [-1,1]) {
        for(let i=-1;i<=1;i++)part('bay',f,2*i,y,dir*2,1.99,2,.19,dir);
        for(const i of [-1,1])part('side',f,dir*2.76,y,i*.88,.19,2,1.74,dir);
        part('deck',f,1.51*dir,y+1.1,0,3.018,.20,4.52,dir);
      }
    }
    part('loft',5,0,roof+.85,0,3,1.7,2.6);
    return pieces;
  }
  async function simulate(mode,variant=0,record=true) {
    const plan=mode==='contract'?Contract.schedule(variant):null;
    if(!plan&&!['pulse','press','claw','still'].includes(mode))throw Error('unknown mode');
    // A new World alone can leave the first step dependent on previous runs.
    const R=StreetKit.freshPhysics();
    await R.init();
    const world=new R.World(v(0,-14,0));
    world.timestep=1/Hz;world.numSolverIterations=8;
    const pieces=layout(), frames=[], tools=[], contacts=[];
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
      const parts=plan?Contract.fixtures(shop):[[x,y,z,5.6,3.6,5.2]];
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
    const actions=plan?.actions??[];
    const claw=actions.find(a=>a.type==='claw');
    if(mode==='claw'||claw)for(const dir of [-1,1]) {
      tool('jaw',t=>{
        const closed=ease(t,1.25,1.95)-ease(t,7.55,8.05);
        const travel=ease(t,3.45,5.53);
        const x=(claw?.value??(variant===1?-1:1))*2.5*travel;
        const spread=3.06-(variant===2?.14:.79)*closed;
        const y=roof+4.6-2.64*ease(t,.18,1.22)+1.8*ease(t,2,3.4)
          -12.18*ease(t,5.53,7.55)+3*ease(t,8.05,9)+(claw?14*ease(t,9,10):0);
        return [x+dir*spread,y,5.55*travel];
      },.26,2.06,2,dir,claw);
    }
    if(mode==='press') {
      tool('blade',t=>[variant===1?-1.6:variant===2?1.6:0,1.86,
        -6.8+9.95*ease(t,.3,2.15)-9.95*ease(t,2.25,4.1)],5.2,3.62,.5);
    }
    for(const a of actions){
      if(a.type==='glide')tool('blade',t=>[a.value/10,1.86,
        -6.8+9.2*ease(t,.3,4.7)-14.4*ease(t,4.9,10.9)],5.2,3.62,.5,1,a);
      if(a.type==='press')tool('blade',t=>[a.value/10,1.86,
        -6.8+9.95*ease(t,.3,2.15)-9.95*ease(t,2.25,4.1)-14*ease(t,4.1,5.8)],
        5.2,3.62,.5,1,a);
      if(a.type==='sweep')tool('sweep',t=>[0,1.18,a.value*(21-14.8*ease(t,0,3.6)
        +14.8*ease(t,3.8,6))],14.3,2.3,.32,a.value,a);
    }
    // Park inactive equipment outside the simulation. A later tool must not
    // catch debris before its turn or hold the pile up during inspection.
    for(const {b,action} of tools)if(action?.start>0)b.setEnabled(false);
    const queue=new R.EventQueue(true);
    const actors=[...bodies,...tools.map(t=>t.b)];
    const owners=new Map();
    actors.forEach((b,i)=>{
      for(let j=0;j<b.numColliders();j++){
        const c=b.collider(j);
        owners.set(c.handle,i);c.setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);
      }
    });
    const pose=b=>{
      const p=b.translation(),q=b.rotation();
      return [p.x,p.y,p.z,q.x,q.y,q.z,q.w];
    };
    const seconds=plan?.seconds??duration;
    const history=()=>frames.push(actors.map(pose));
    const touching=new Set();
    if(record)history();
    const pulse=actions.find(a=>a.type==='pulse');
    let quiet=0;
    for(let tick=1;tick<=Hz*seconds;tick++){
      const t=tick/Hz;
      tools.forEach(({b,pos,action})=>{
        if(action) {
          const start=action.start*Hz,end=action.end*Hz;
          if(tick===start+1)b.setEnabled(true);
          if(tick===end+1)b.setEnabled(false);
          if(tick<=start||tick>end)return;
        }
        b.setNextKinematicTranslation(v(...pos(t-(action?.start??0))));
      });
      // Fictional arcade ability. The toy panels spin about their own centres.
      // No bodies are removed or repositioned when it triggers.
      if((mode==='pulse'||pulse) && tick===Hz*(1+(pulse?.start??0))) {
        pieces.forEach((p,i)=>{
          if(claw&&p.kind==='loft')return;
          bodies[i].setLinvel(v(0,p.y*.35,0),true);
          if(p.kind!=='bay' && p.kind!=='side')return;
          const flip=(i%3===1?-1:1)*p.face;
          const rate=pulse?pulse.value/10:[3,1.5,7][variant];
          const spin=rate*flip*(.92+.14*Math.sin(i*57));
          bodies[i].setAngvel(p.kind==='bay'?v(spin,.3,0):v(0,-.4,spin),true);
        });
      }
      world.step(queue);
      queue.drainCollisionEvents((a,b,start)=>{
        if(!start)return;
        const {shop=-1,part=0}=fixtures.get(a)??fixtures.get(b)??{};
        const i=owners.get(a),j=owners.get(b);
        const tool=Math.max(i,j)>=pieces.length;
        if(shop<0&&!tool)return;
        const id=shop>=0?(i??j):Math.min(i,j);
        if(id==null || id>=pieces.length)return;
        const key=shop>=0?'shop'+shop+'-'+part:'tool'+Math.max(i,j);
        if(touching.has(key))return;
        touching.add(key);
        contacts.push({tick,id,shop,part,kind:shop>=0?'shop':'tool',source:key});
      });
      if(plan && tick>Hz*(seconds-.5)){
        const slow=bodies.every(b=>{
          const u=b.linvel(),o=b.angvel();
          return Math.hypot(u.x,u.y,u.z)<.15 && Math.hypot(o.x,o.y,o.z)<.12;
        });
        quiet=slow?quiet+1:0;
      }
      if(record||tick===Hz*seconds)history();
    }
    queue.free();world.free();
    return {frames,contacts,pieces,actions,seconds,settled:quiet>=Hz/2,
      tools:tools.map(({kind,w,h,d,sign,action})=>({kind,w,h,d,sign,action})),mode,variant};
  }
  globalThis.Town={Hz,duration,roof,simulate,layout,shops};
})();
