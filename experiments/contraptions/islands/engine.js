// Expedition engine. The seven-second workshop and the B01 referee stay frozen.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./belts.js'):Workshop;
  const rate=180,fps=60,dt=1/rate;
  const v=(x,y,z)=>({x,y,z});
  function bearing(a,o,joint) {
    // Free cylinders on a flat deck can accumulate a tiny tangential solver
    // bias. Model dry friction at the bearing. Damping drops with spin speed
    // so a rolling cart can coast and an external force can still push it.
    const {Quaternion,Vector3}=StreetKit,q=new Quaternion(),axis=new Vector3(),dv=new Vector3();
    const resistance=2.5/o.size[0];
    return {joint,driven:false,coast(){
      if (this.driven) return;
      axis.set(0,0,1).applyQuaternion(q.copy(a.b.rotation()));
      const speed=Math.abs(dv.copy(o.b.angvel()).sub(a.b.angvel()).dot(axis));
      joint.configureMotorVelocity(0,Math.min(330,resistance/Math.max(speed,1e-6)));
    }};
  }
  const origin=(at,item)=>v(...I.sub(at,item.at));
  const round=n=>Math.round(n*10000)/10000;
  function touching(world,left,right) {
    let yes=false;
    world.contactPair(left,right,pair=>{
      for (let i=0;i<pair.numContacts();i++) if (pair.contactDist(i)<=0.001) yes=true;
    });
    return yes;
  }
  function hull(R,p,size,kind) {
    const [w,h,d]=size.map(n=>n/2);
    if (kind==='wheel') return R.ColliderDesc.cylinder(d,w)
      .setRotation({x:Math.SQRT1_2,y:0,z:0,w:Math.SQRT1_2});
    if (kind==='orb') return R.ColliderDesc.ball(w);
    if (p&&I.shapeOf(p)!=='box') {
      const points=[];
      for (const z of [d,-d]) points.push(-w,-h,z,w,-h,z,p.shape==='rise'?w:-w,h,z);
      const shape=R.ColliderDesc.convexHull(new Float32Array(points));
      if (!shape) throw Error('斜面碰撞体无效');
      return shape;
    }
    return R.ColliderDesc.cuboid(w,h,d);
  }

  function makeStage(w,R,d,site,options) {
    const all=[],mounts=new Map(),parts=new Map(),byCollider=new Map();
    const connected=new Set(),markers=[],events=[];
    const E={all,markers,events,parts,design:d,site,rate,dt,connected,index:0,
      seconds:site.seconds||8,level:options.level??0,won:null,water:null,wind:null,
      get time(){return this.index*dt},
      event(type,title,data={}) {
        events.push({type,title,step:this.index,tick:Math.ceil(this.index*fps/rate),...data});
      },
      win(title='完成挑战') {
        if (this.won!==null||!d) return;
        this.won=this.index;
        this.event('win',title);
      },
      mark(kind,at,size,extra={}) {markers.push({kind,at,size,...extra})},
      item(kind,at,size,{fixed=false,kinematic=false,own=false,part=null,angle=0,
                         density=1,mass,friction=0.62,rebound=0,style,axis=[0,0,1],pole=0,metal=false}={}) {
        const desc=(fixed?R.RigidBodyDesc.fixed():kinematic?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic())
          .setTranslation(...at).setCanSleep(false);
        if (angle) {
          const [x,y,z]=axis.map(n=>n*Math.sin(angle/2));
          desc.setRotation({x,y,z,w:Math.cos(angle/2)});
        }
        const b=w.createRigidBody(desc);
        const collider=kind==='ramp'?{shape:style}:part;
        const shape=hull(R,collider,size,kind).setFriction(friction).setRestitution(rebound);
        if (mass!==undefined) shape.setMass(mass);
        else shape.setDensity(density);
        if (part) shape.setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS);
        if (rebound) shape.setRestitutionCombineRule(R.CoefficientCombineRule.Max);
        if (part&&part.material==='wax') shape.setFrictionCombineRule(R.CoefficientCombineRule.Min);
        const c=w.createCollider(shape,b);
        const item={id:all.length,kind,at,size,own,part,b,c,fixed,kinematic,angle,wet:0,style};
        item.pole=pole;item.metal=metal||part?.material==='iron';
        all.push(item);
        byCollider.set(c.handle,item);
        if (part) {
          parts.set(part.id,item);
          mounts.set(c.handle,part.id);
        }
        return item;
      },
      floor(x1,x2,top=0,z=0,depth=12,kind='land',style) {
        return E.item(kind,[(x1+x2)/2,top-0.3,z],[x2-x1,0.6,depth],{fixed:true,style});
      },
      // Static scenery need not occupy a replay slot for every tree in every frame.
      terrain({points,faces,blocks}) {
        const b=w.createRigidBody(R.RigidBodyDesc.fixed());
        const add=(shape,kind,style)=>{
          const c=w.createCollider(shape.setFriction(0.62),b);
          byCollider.set(c.handle,{b,c,kind,style,own:false,fixed:true});
        };
        add(R.ColliderDesc.trimesh(points,faces,R.TriMeshFlags.FIX_INTERNAL_EDGES),'ground');
        for(const {x,y,z,w:width,h,d,kind,style} of blocks){
          const shape=kind==='tree'?R.ColliderDesc.cylinder(h/2,width/2):
            R.ColliderDesc.cuboid(width/2,h/2,d/2);
          add(shape.setTranslation(x,y+h/2,z),kind,style);
        }
      },
      pin(a,b,at,limits=null,axis=v(0,0,1)) {
        const j=w.createImpulseJoint(R.JointData.revolute(origin(at,a),origin(at,b),axis),a.b,b.b,true);
        if (limits) j.setLimits(...limits);
        return j;
      },
      clamp(a,b,at) {
        const q={x:0,y:0,z:0,w:1};
        const fixed=R.JointData.fixed(origin(at,a),q,origin(at,b),q);
        return w.createImpulseJoint(fixed,a.b,b.b,true);
      },
      rail(base,cart,lo,hi) {
        const slide=R.JointData.prismatic(origin(cart.at,base),v(0,0,0),v(1,0,0));
        const joint=w.createImpulseJoint(slide,base.b,cart.b,true);
        joint.setContactsEnabled(false);joint.setLimits(lo,hi);
        return joint;
      },
      mount(wheel,partId){mounts.set(wheel.c.handle,partId)},
      connectedTo(item){return connected.has(mounts.get(item.c.handle))},
      contact(a,b){return !!a&&!!b&&touching(w,a.c,b.c)},
      contacts(item,filter) {
        let hit=false;
        if (!item) return false;
        w.contactPairsWith(item.c,c=>{
          const other=byCollider.get(c.handle);
          if (!hit&&other&&filter(other)&&touching(w,item.c,c)) hit=true;
        });
        return hit;
      },
      touched(item,attached=false) {
        return E.contacts(item,o=>o.own&&(!attached||E.connectedTo(o)));
      },
      load(x,density=1,kind='package',size=[0.84,0.7,0.76],z=0) {
        let y=0;
        for (const o of all) if (o.own&&Math.abs(x-o.at[0])<(o.size[0]+size[0])/2&&
            Math.abs(z-o.at[2])<(o.size[2]+size[2])/2) y=Math.max(y,o.at[1]+o.size[1]/2);
        return E.item(kind,[x,y+size[1]/2+0.02,z],size,{density,friction:0.55});
      },
      fleet() {
        return all.filter(o=>o.own&&E.connectedTo(o));
      }
    };
    return E;
  }
  function machine(w,R,E,powered,unbreakable) {
    const d=E.design,nodes=[],springs=[],cords=[],mounts=[],drives=[],wheels=[],suspensions=[],barriers=new Map();
    const parts=E.parts,broken=Array(d?.links.length||0).fill(null),belts=[];
    const names=d?.parts.map(p=>p.id)||[];
    function connect() {
      E.connected.clear();
      if (!d) return;
      E.connected.add(names[0]);
      for (const id of E.connected) d.links.forEach((l,i)=>{
        if (broken[i]!==null) return;
        if (id===l.a) E.connected.add(l.b);
        if (id===l.b) E.connected.add(l.a);
      });
    }
    function detach(j,release=false) {
      if (j.broken) return;
      j.broken=true;
      broken[j.index]=E.index;
      connect();
      E.event(release?'release':'break',j.link.a+' · '+j.link.b+(release?' 脱扣':' 断开'),
        {link:j.index,load:round(j.load*(j.factor??1))});
    }
    // A release earlier in the same row of the drawing must not start another
    // motor one solver step sooner. Sample connectivity before dispatch.
    const sense=new Map();
    function motor(type,index,name,control,start,each,available=()=>true) {
      const clock=I.command(control,rate);
      if (control?.type==='loose') sense.set(control.sensor,false);
      drives.push({type,index,name,active:0,update(){
        if (!powered||!available()) {this.active=0;return}
        let signal=clock(E.index-1,(event,id)=>{
          if (event==='loose') return sense.get(id);
          const sensor=parts.get(id);
          return event==='water'?sensor.wet>0.02:E.contacts(sensor,o=>!o.own);
        });
        if (E.command&&['links','fans','coil'].includes(type)) signal*=E.command(type,index);
        if (signal!==this.active) {
          this.active=signal;
          if (control&&type!=='release'&&!E.command) {
            const note=type==='coil'?(signal?signal*E.design.parts[index].coil.pole>0?' 红极':' 蓝极':' 断电'):
              signal<0?' 反转':signal?control.pattern?' 正转':' 开启':' 停止';
            E.event('power',name+note,{typeId:type,index,signal});
          }
          start?.(signal);
        }
        if (signal) each?.(signal);
      }});
    }
    function motorize(j,speed,active,torque=10) {
      j.configureMotorVelocity(active?speed*active:0,active?torque:0);
    }
    function robotLink(l,i) {
      const a=parts.get(l.a),b=parts.get(l.b);
      if (l.kind==='pin'||l.kind==='slider'||l.kind==='shock') {
        let joint;
        if (l.kind==='pin') {
          joint=E.pin(a,b,l.p,l.limits);
          if (l.belt) belts.push(I.belt(E,l,i));
        }
        else {
          const axis=[0,0,0],k=a.at.findIndex((x,j)=>Math.abs(
            Math.abs(x-b.at[j])-(a.size[j]+b.size[j])/2)<1e-6);
          axis[k]=Math.sign(b.at[k]-a.at[k]);
          const desc=R.JointData.prismatic(origin(l.p,a),origin(l.p,b),v(...axis));
          joint=w.createImpulseJoint(desc,a.b,b.b,true);
          joint.setLimits(0,l.travel);
          joint.setContactsEnabled(false);
          if (l.kind==='shock') {
            // A finite, passive spring along the guiding axis. The force-based
            // joint integrates k*(rest - x) - c*v with the contact constraints.
            // Its target never moves and it has no actuator or power signal.
            joint.configureMotorModel(R.MotorModel.ForceBased);
            joint.configureMotorPosition(l.travel,l.stiffness,l.damping);
            const {Vector3:V,Quaternion:Q}=StreetKit;
            const q=new Q(),pa=new V(),pb=new V();
            const left=new V(...I.sub(l.p,a.at)),right=new V(...I.sub(l.p,b.at));
            suspensions.push({index:i,read(){
              pa.copy(left).applyQuaternion(q.copy(a.b.rotation())).add(a.b.translation());
              pb.copy(right).applyQuaternion(q.copy(b.b.rotation())).add(b.b.translation());
              return pa.distanceTo(pb);
            }});
          }
        }
        if (l.speed) {
          joint.configureMotorModel(R.MotorModel.ForceBased);
          motor('links',i,l.b+' '+I.tools[l.kind]+' '+(i+1),l.control,
            on=>motorize(joint,l.speed,on,l.kind==='pin'?8:90));
        }
        return;
      }
      if (l.kind==='rope'||l.kind==='winch') {
        const j=I.cord(a,b,l,dt);
        j.index=i;
        if (l.kind==='winch') motor('links',i,l.b+' 卷扬 '+(i+1),l.control,on=>{j.reel=on},null,()=>!j.broken);
        mounts.push(j);cords.push(j);
        return;
      }
      const link=l.kind==='release'?{...l,kind:'bolt'}:l;
      // The frozen solver sees pine at both ends. The force law is independent
      // of grip. Convert the smoothed ratio to the weaker actual material.
      // The old solver calculates arms from the centre of a rectangular
      // board. Move the anchor origins to the triangular prisms' centroids.
      const na=nodes[a.id],nb=nodes[b.id];
      const anchors=na.offset||nb.offset?{...link,
        p:na.offset?I.sub(link.p,na.offset):link.p,
        q:nb.offset?I.sub(link.q||link.p,nb.offset):link.q||link.p}:link;
      const joint=I.fastening(anchors,na,nb,dt);
      joint.factor=I.classic.materials.pine.grip/Math.min(
        I.materials[a.part.material].grip,I.materials[b.part.material].grip);
      joint.index=i;
      springs.push(joint);mounts.push(joint);
      if (link.kind==='bolt') {
        for (const [x,y] of [[a,b],[b,a]]) {
          if (!barriers.has(x.c.handle)) barriers.set(x.c.handle,new Map());
          barriers.get(x.c.handle).set(y.c.handle,joint);
        }
      }
      if (l.kind==='release') motor('release',i,l.a+' 脱扣',l.control,on=>{
        if (on) detach(joint,true);
      },null,()=>!joint.broken);
    }
    if (d) {
      const fans=d.fans||[];
      for (const p of d.parts) {
        const m=I.materials[p.material];
        const mass=I.boardMass(p)+fans.filter(f=>f.on===p.id).length*I.fanMass;
        const o=E.item('beam',p.at,p.size,{part:p,own:true,mass,friction:m.friction,rebound:m.rebound});
        const n=I.node(o.b,{...p,material:'pine'});
        if (I.shapeOf(p)!=='box') {
          const centre=o.b.localCom(),read=n.read.bind(n);
          n.offset=[centre.x,centre.y,centre.z];
          n.read=()=>{read();n.p.copy(o.b.worldCom())};
          // Diagonal inertia approximation for the soft links only. Contact
          // and bearing impulses use the full convex collider inertia.
          const [x,y,z]=p.size.map(s=>s*s);
          n.inv.set(n.m/(y/18+z/12),n.m/(x/18+z/12),18*n.m/(x+y));
        }
        nodes.push(n);
      }
      E.main=parts.get(names[0]);
      d.links.forEach(robotLink);
      d.axles.forEach((ax,i)=>{
        const a=parts.get(ax.on);
        const pairs=I.hubs(a.part,ax).map((at,k)=>{
          const r=ax.radius;
          const o=E.item('wheel',at,[2*r,2*r,I.wheelWidth],{density:0.94,friction:1.18,own:true});
          const joint=E.pin(a,o,at);
          joint.setContactsEnabled(false);
          E.mount(o,ax.on);
          const pair=bearing(a,o,joint);
          pair.speed=k?ax.speed:ax.far??ax.speed;
          wheels.push(pair);
          return pair;
        });
        if (ax.speed||ax.far) motor('axles',i,'轮对 '+(i+1),ax.control,on=>{
          for (const pair of pairs) if (pair.speed) {
            pair.driven=!!on;
            if (on) motorize(pair.joint,-pair.speed,on);
          }
        },on=>{
          if (!E.command) return;
          // A live command sets the motor's target, never the wheel velocity.
          // Zero means brake. A disconnected timer still lets the axle coast.
          for (const k of [0,1]) if (pairs[k].speed)
            motorize(pairs[k].joint,-pairs[k].speed*E.command(k?'right':'left',i),on);
        });
      });
      fans.forEach((f,i)=>{
        if (f.power) motor('fans',i,'风扇 '+(i+1),f.control,null,I.fanDrive(parts.get(f.on),f,dt));
      });
      d.parts.forEach((p,i)=>{
        if (p.coil) motor('coil',i,p.id+' 磁片',p.coil.control,on=>{parts.get(p.id).pole=on*p.coil.pole});
      });
      connect();
    }
    const shafts=new Map();
    for (const belt of belts) for (const body of belt.bodies) shafts.set(body,(shafts.get(body)||0)+1);
    const hooks={
      filterContactPair(x,y) {
        const joint=barriers.get(x)?.get(y);
        return joint&&!joint.broken?null:R.SolverFlags.COMPUTE_IMPULSE;
      },
      filterIntersectionPair(){return true}
    };
    return {
      mounts,drives,broken,suspensions,belts,hooks:barriers.size?hooks:null,
      update() {
        for (const id of sense.keys()) sense.set(id,!E.connected.has(id));
        for (const drive of drives) drive.update();
        for (const pair of wheels) pair.coast();
        // Belts are the only persistent torques. Other devices use impulses.
        // Clear once per body so two belts can share a shaft.
        for (const b of shafts.keys()) b.resetTorques(true);
        for (const belt of belts) belt.apply(shafts);
        for (const j of cords) if (!j.broken) j.solve(j.reel);
        if (springs.length) I.solve(nodes,springs);
        if (!unbreakable) for (const j of mounts) if (!j.broken&&j.load*(j.factor??1)>=1) detach(j);
      }
    };
  }

  async function run(d,id,{record=true,powered=true,unbreakable=false,level=0,free=false,rule,track,range,trial,progress}={}) {
    const custom=id==='studio'&&track!==undefined;
    const bench=id==='range'&&I.range?.compile(range);
    if ((!custom&&!bench&&!Object.hasOwn(I.sites,id))||![-1,0,1].includes(level)) throw Error('未知场地或档位');
    const base=bench||(custom?I.yard.compile(track):I.sites[id]);
    const site=base.prepare?base.prepare(trial,d):base,kit=I.kit(rule||site.kit);
    if (bench) {
      powered=powered&&!bench.range.off;
      unbreakable=unbreakable||bench.range.safe;
    }
    if (site.sample&&!d) throw Error('材料实验需要试块');
    const mass=d?I.validate(d,free?undefined:kit):0;
    const R=StreetKit.freshPhysics();
    await R.init();
    const w=new R.World(v(0,-9.81,0)),q=new R.EventQueue(true);
    try {
      w.timestep=dt;
      const E=makeStage(w,R,d,site,{level});
      const mech=machine(w,R,E,powered,unbreakable);
      const judge=site.build(E);
      const moving=E.all.filter(o=>!o.fixed&&!o.kinematic);
      const water=E.water?moving.map(o=>I.buoyancy(o,E.water,dt)):[];
      const rigs=moving.filter(o=>o.part?.rig);
      const air=rigs.map(o=>I.airLoad(o,E,dt));
      const magnets=I.fields.field(E.all,dt);
      const ticks=E.seconds*fps,stride=E.all.length*7,n=d?.links.length||0,k=mech.drives.length;
      const samples=(stride,C=Float32Array)=>record?new C((ticks+1)*stride):null;
      const frames=samples(stride),loads=samples(n),lengths=samples(n),signals=samples(k,E.command?Float32Array:Int8Array);
      const pressure=rigs.length?samples(rigs.length*3):null;
      const fields=magnets?samples(magnets.ids.length*4):null;
      const transfers=mech.belts.length?samples(mech.belts.length*4):null;
      const meters=[],main=E.main?.b;
      let far=-Infinity,high=-Infinity,wet=0,lean=0;
      function snap(tick) {
        let h=tick*stride;
        for (const o of E.all) {
          const p=o.b.translation(),a=o.b.rotation();
          if (!Number.isFinite(p.x+p.y+p.z+a.w+a.x+a.y+a.z)) throw Error('出现无效的模拟状态，请检查图纸');
          if (record) frames.set([p.x,p.y,p.z,a.x,a.y,a.z,a.w],h);
          h+=7;
        }
        if (!record) return;
        for (const j of mech.mounts) {
          loads[tick*n+j.index]=j.broken?-1:j.load*(j.factor??1);
          if (j.rest!==undefined) lengths[tick*n+j.index]=j.rest;
        }
        for (const j of mech.suspensions) lengths[tick*n+j.index]=j.read();
        mech.drives.forEach((o,i)=>{signals[tick*k+i]=+o.active});
        rigs.forEach((o,i)=>o.aero.toArray(pressure,(tick*rigs.length+i)*3));
        magnets?.record(fields,tick);
        mech.belts.forEach((b,i)=>b.record(transfers,(tick*mech.belts.length+i)*4));
        const reading=judge.meter?.()||{};
        if (E.water) reading.sea=E.water.y;
        meters.push(reading);
      }
      snap(0);
      for (let step=1;step<=E.seconds*rate;step++) {
        E.index=step;
        judge.before?.();
        for (const apply of water) apply();
        for (const apply of air) apply();
        mech.update();
        magnets?.apply();
        if (mech.hooks) w.step(q,mech.hooks);
        else w.step();
        if (main) {
          const p=main.translation(),a=main.rotation();
          far=Math.max(far,p.x);high=Math.max(high,p.y);wet=Math.max(wet,E.main.wet);
          lean=Math.max(lean,Math.acos(Math.min(1,Math.max(-1,1-2*(a.x*a.x+a.z*a.z)))));
        }
        judge.check();
        if (step%(rate/fps)===0) snap(step*fps/rate);
        if (progress&&step%(3*rate)===0) await progress(step/(E.seconds*rate));
      }
      const peaks=mech.broken.map(()=>0);
      for (const j of mech.mounts) peaks[j.index]=round(j.peak*(j.factor??1));
      const result={ok:E.won!==null,step:E.won,far:main?round(far):null,high:main?round(high):null,
        lean:round(lean*180/Math.PI),wet:round(wet),breaks:mech.broken,peaks,...judge.result?.()};
      const shapes=E.all.map(({b,c,aero,...o})=>o);
      if (mech.belts.length) result.belts=mech.belts.map(b=>b.summary());
      return {design:d,course:id,rate,fps,ticks,stride,frames,loads,lengths,signals,meters,shapes,
        rigs:rigs.map(o=>o.id),pressure,
        poles:magnets?.ids||[],fields,
        belts:mech.belts.map(b=>b.index),transfers,
        markers:E.markers,water:E.water,wind:E.wind,level,events:E.events,mass:round(mass),result,track:site.spec,
        drives:mech.drives.map(({type,index,name})=>({type,index,name})),
        ...bench&&{scene:bench,range:bench.range},
        practice:!!site.practice||free||!!rule||!powered||unbreakable};
    } finally {
      w.free();q.free();
    }
  }
  Object.assign(I,{run,sites:{},rate,hz:rate,fps,round});
  if (typeof module!=='undefined') module.exports=I;
})();
