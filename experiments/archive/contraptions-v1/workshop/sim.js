(function () {
  'use strict';
  const W=typeof module !== 'undefined'?require('./blueprint.js'):Workshop;
  const v=(x,y,z)=>({x,y,z});
  const axis=v(0,0,1);
  const hz=180, duration=7, fps=60;
  const delta=(a,b)=>v(...a.map((x,i)=>x-b[i]));
  const round=x=>Math.round(x*1000)/1000;
  const contact=(w,c,other)=>{
    let yes=false;
    w.contactPair(c,other,m=>{
      for (let i=0;i<m.numContacts();i++) if (m.contactDist(i)<=0.001) yes=true;
    });
    return yes;
  };

  // A fresh world, independent of the other lane and of the replay clock.
  async function run(design,course,{rate=hz,seconds=duration,record=true,powered=true,
                                    unbreakable=false,shift=0}={}) {
    const mass=design?W.validate(design):0;
    if (!Object.hasOwn(W.courses,course)||![120,180,240,360].includes(rate)||
        !Number.isInteger(seconds)||seconds<1||seconds>12||
        !Number.isFinite(shift)||Math.abs(shift)>0.6) throw Error('试跑选项超界');
    const R=StreetKit.freshPhysics();
    await R.init();
    const w=new R.World(v(0,-9.81,0)), queue=new R.EventQueue(true);
    try {
      w.timestep=1/rate;
      const pieces=[], nodes=[], links=[],indices=new Map(), owners=new Set(), bolts=new Map();
      const events=[];
      let step=0;
      const secondsNow=()=>step/rate;
      function event(type,title,data={}) {
        events.push({type,title,tick:Math.ceil(step*fps/rate),step,...data});
      }
      function piece(kind,at,size,{fixed=false,density=1,friction=0.6,wheel=false,ball=false,
                                  own=false,part=null,angle=0}={}) {
        const desc=(fixed?R.RigidBodyDesc.fixed():R.RigidBodyDesc.dynamic())
          .setTranslation(...at).setCanSleep(false);
        if (angle) desc.setRotation({x:0,y:0,z:Math.sin(angle/2),w:Math.cos(angle/2)});
        const b=w.createRigidBody(desc);
        const shape=wheel?R.ColliderDesc.cylinder(size[2]/2,size[0]/2)
          .setRotation({x:Math.SQRT1_2,y:0,z:0,w:Math.SQRT1_2}):
          ball?R.ColliderDesc.ball(size[0]/2):R.ColliderDesc.cuboid(...size.map(n=>n/2));
        if (part) shape.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS);
        const c=w.createCollider(shape.setDensity(density).setFriction(friction),b);
        const item={id:pieces.length,kind,at,size,angle,b,c,own,part};
        pieces.push(item);
        if (own) owners.add(c.handle);
        return item;
      }
      function pin(a,b,p,limits,speed=0) {
        const pair=R.JointData.revolute(delta(p,a.at),delta(p,b.at),axis);
        const j=w.createImpulseJoint(pair,a.b,b.b,true);
        // Arm corners still hit the parent beam. Only the paired wheel
        // hubs (mounted wholly outside the beam) bypass this contact.
        if (b.kind==='wheel') j.setContactsEnabled(false);
        if (limits) j.setLimits(...limits);
        if (speed&&powered) {
          if (b.kind==='wheel') j.configureMotorVelocity(speed,10);
          else {
            j.configureMotorModel(R.MotorModel.ForceBased);
            j.configureMotorVelocity(speed,8);
          }
        }
        return j;
      }
      // A detached piece can still collide and ring a bell. Tasks about
      // supporting a load or landing require a path back to the star beam.
      const mounts=new Map(), connected=new Set();
      function rebuild() {
        connected.clear();
        connected.add(design.parts[0].id);
        for (const id of connected) {
          design.links.forEach((l,i)=>{
            if (breaks[i]!==null) return;
            if (l.a===id) connected.add(l.b);
            else if (l.b===id) connected.add(l.a);
          });
        }
      }
      function touched(item,attached=false) {
        let hit=false;
        w.contactPairsWith(item.c,c=>{
          if (owners.has(c.handle)&&(!attached||connected.has(mounts.get(c.handle)))&&contact(w,item.c,c)) hit=true;
        });
        return hit;
      }
      function machine(d) {
        for (const part of d.parts) {
          const {density,friction}=W.materials[part.material];
          const obj=piece('beam',part.at,part.size,{density,friction,part,own:true});
          indices.set(part.id,obj.id);
          mounts.set(obj.c.handle,part.id);
          nodes.push(W.node(obj.b,part));
        }
        for (const [i,l] of d.links.entries()) {
          const a=indices.get(l.a), b=indices.get(l.b);
          if (l.kind==='pin') {
            pin(pieces[a],pieces[b],l.p,l.limits,l.speed);
          } else {
            const f=W.fastening(l,nodes[a],nodes[b],1/rate);
            f.i=i;
            links.push(f);
            if (l.kind==='bolt') {
              const x=pieces[a].c.handle,y=pieces[b].c.handle;
              if (!bolts.has(x)) bolts.set(x,new Map());
              if (!bolts.has(y)) bolts.set(y,new Map());
              bolts.get(x).set(y,f);
              bolts.get(y).set(x,f);
            }
          }
        }
        for (const ax of d.axles) {
          const base=pieces[indices.get(ax.on)],r=ax.radius;
          for (const at of W.hubs(base.part,ax)) {
            const wheel=piece('wheel',at,[2*r,2*r,W.wheelWidth],{
              own:true,density:0.94,friction:1.18,wheel:true
            });
            pin(base,wheel,at,null,-ax.speed);
            mounts.set(wheel.c.handle,ax.on);
          }
        }
      }
      if (design) machine(design);
      const main=design?pieces[0].b:null;
      const site=W.courses[course];
      const judge=site.build({piece,pin,main,shift,event,touched,contact:(a,b)=>contact(w,a.c,b.c),
        time:secondsNow,rate,design,seconds});
      const hooks={
        filterContactPair(x,y) {
          const f=bolts.get(x)?.get(y);
          return f&&!f.broken?null:R.SolverFlags.COMPUTE_IMPULSE;
        },
        filterIntersectionPair(){return true}
      };
      const ticks=seconds*fps, stride=pieces.length*7, count=design?.links.length||0;
      const frames=record?new Float32Array((ticks+1)*stride):null;
      const loads=record?new Float32Array((ticks+1)*count):null;
      const breaks=Array(count).fill(null), maxima=Array(count).fill(0);
      const progress=record?new Uint16Array(ticks+1):null;
      if (design) rebuild();
      function snap(t) {
        let k=t*stride;
        for (const o of pieces) {
          const p=o.b.translation(),q=o.b.rotation();
          if (!Number.isFinite(p.x+p.y+p.z+q.w)) throw Error('检测到无效物理状态');
          if (frames) frames.set([p.x,p.y,p.z,q.x,q.y,q.z,q.w],k);
          k+=7;
        }
        if (loads) for (const f of links) loads[t*count+f.i]=f.broken?-1:f.load;
        if (progress&&judge.progress) progress[t]=judge.progress();
      }
      let maxX=main?.translation().x??0, lift=0, tilt=0;
      snap(0);
      for (step=1;step<=seconds*rate;step++) {
        if (links.length) W.solve(nodes,links);
        for (const f of links) {
          if (f.broken||unbreakable||f.load<1) continue;
          f.broken=true;
          const {a,b}=f.link;
          breaks[f.i]=step;
          rebuild();
          event('break',a+'与'+b+'断开',{i:f.i,force:round(f.force),torque:round(f.torque)});
        }
        if (bolts.size) w.step(queue,hooks);
        else w.step();
        if (main) {
          const p=main.translation(), q=main.rotation();
          maxX=Math.max(maxX,p.x);
          lift=Math.max(lift,p.y-design.parts[0].at[1]);
          tilt=Math.max(tilt,Math.acos(Math.max(-1,1-2*(q.x*q.x+q.z*q.z))));
        }
        judge.check();
        if (!(step%(rate/fps))) snap(step*fps/rate);
      }
      for (const f of links) maxima[f.i]=round(f.peak);
      const result={...judge.result(),breaks,maxima,maxX:round(maxX),lift:round(lift),tilt:round(tilt)};
      const shapes=pieces.map(({b,c,...o})=>o);
      return {design,course,shapes,events,rate,ticks,fps,stride,frames,loads,progress,
        mass:round(mass),result,shift};
    } finally {
      w.free();
      queue.free();
    }
  }
  Object.assign(W,{run,round,hz,fps,duration,courses:{}});
  if (typeof module !== 'undefined') module.exports=W;
})();
