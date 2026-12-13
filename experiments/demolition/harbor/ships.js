(function(){
  'use strict';
  const {hull:h,finish,berth,depart,clamp,axes,local,tilt,round,hz}=Port;
  const v=(x,y,z)=>({x,y,z});
  function boatBlocks(width){
    const d=h.d;
    const blocks=[{size:[width,h.deck*2,d],offset:[0,0,0],density:1.07}];
    for(const k of [-1,1]){
      blocks.push({size:[.26,h.lip,d],offset:[k*(width/2-.13),h.deck+h.lip/2,0],density:.32});
      const lip=k<0?h.low:h.lip;
      blocks.push({size:[width-.52,lip,.26],offset:[0,h.deck+lip/2,k*(d/2-.13)],density:.32});
    }
    return blocks;
  }
  function vessel(R,world,spec){
    const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(spec.x,h.y,berth)
      .setAngularDamping(1.2).setLinearDamping(.07).setCanSleep(false));
    for(const {size,offset,density} of boatBlocks(spec.w)){
      const c=R.ColliderDesc.cuboid(...size.map(k=>k/2)).setTranslation(...offset);
      world.createCollider(c.setDensity(density).setFriction(.75).setRestitution(.035),b);
    }
    b.setEnabledTranslations(false,true,true,true);
    b.setEnabledRotations(true,false,true,true);
    return b;
  }
  // Each support point samples a moving section of water. The controller only
  // pushes the hull along the channel. The cargo remains free in all six axes.
  function sail(s,b,spec,pose,t){
    const [cx,cy,cz]=pose,r=axes(pose),m=b.mass();
    b.resetForces(true);b.resetTorques(true);
    for(const x of [-.39*spec.w,.39*spec.w])for(const z of [-3.72,3.72]){
      const p=v(cx+x*r[0][0]+z*r[0][2],cy+x*r[1][0]+z*r[1][2],cz+x*r[2][0]+z*r[2][2]);
      const level=h.y+Port.swell(s,t,p.x,p.z);
      const force=m*3.5+3.45*m*(level-p.y)-.84*m*b.velocityAtPoint(p).y;
      b.addForceAtPoint(v(0,clamp(force,0,19*m),0),p,true);
    }
    const u=clamp((t-depart)/6.65);
    const goal=berth+16*u*u*(3-2*u);
    const accel=5.8*(goal-cz)+5.1*(16*6*u*(1-u)/6.65-b.linvel().z);
    b.addForce(v(0,0,m*clamp(accel,-6,6)),true);
  }
  const hold=36;
  function aboard(spec,p,boat,rot){
    const [x,y,z]=local(p,boat,rot);
    return Math.abs(x)<=spec.w/2-.12&&Math.abs(z)<=h.d/2-.12&&y>=.14&&y<=5.4;
  }
  // A piece may only be counted once, including on a two-boat run.
  function monitor(site){
    const {s,masses,total,count,firstBoat}=site;
    const claimed=new Set();
    const states=s.boats.map(()=>({retained:Array(count).fill(0),
      maxTilt:0,peak:0,departed:[],arrived:[],cap:0,event:0}));
    function sample(poses,tick){
      const live=[];
      for(const [i,b] of states.entries()){
        const boat=poses[firstBoat+i],r=axes(boat),roll=tilt(boat),spec=s.boats[i];
        if(!b.event){
          if(roll>b.maxTilt){b.maxTilt=roll;b.peak=tick}
          if(roll>=85&&!b.cap)b.cap=tick;
          const crossing=boat[2]>=finish&&tick>=depart*hz;
          for(let j=0;j<count;j++){
            b.retained[j]=aboard(spec,poses[j],boat,r)?b.retained[j]+1:0;
            if(b.retained[j]<hold||b.cap)continue;
            if(tick===depart*hz)b.departed.push(j);
            if(crossing&&!claimed.has(j)){
              b.arrived.push(j);claimed.add(j);
            }
          }
          if(crossing)b.event=tick;
        }
        const mass=b.event?b.arrived.reduce((sum,j)=>sum+masses[j],0):b.cap?0:
          b.retained.reduce((sum,n,j)=>sum+(n>=hold?masses[j]:0),0);
        live.push({load:round(100*mass/total),tilt:round(roll)});
      }
      return live;
    }
    function result(){
      const pct=a=>100*a.reduce((v,k)=>v+masses[k],0)/total;
      const boats=states.map(({retained,...b})=>({...b,maxTilt:round(b.maxTilt),
        before:round(pct(b.departed)),after:round(pct(b.arrived))}));
      const shipped=boats.flatMap(b=>b.arrived),atDock=boats.flatMap(b=>b.departed);
      const unload=atDock.filter(i=>!claimed.has(i));
      const exact=pct(shipped),before=round(pct(atDock)),after=round(exact);
      const intact=boats.every(b=>b.event&&!b.cap);
      const split=boats.length===1||boats.every(b=>pct(b.arrived)>=Port.splitMin);
      return {boats,intact,split,shipped,unload,before,after,
        freight:intact&&split&&exact>=Port.target};
    }
    return {sample,result};
  }
  Object.assign(Port,{boatBlocks,vessel,sail,aboard,monitor,hold});
})();
