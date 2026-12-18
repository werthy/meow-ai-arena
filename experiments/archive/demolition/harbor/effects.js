(function(){
  'use strict';
  const {clamp,hz,depart}=Port,pi=Math.PI;
  // Scrub in simulation ticks, but give active moves most of the rehearsal.
  // A side-by-side replay uses the union of the two machine schedules.
  function rehearsalClock(sites){
    const tools=sites.flatMap(q=>q.tools);
    const moving=tools.filter(d=>d.kind==='ram'||d.kind==='grab');
    const flashes=tools.filter(d=>d.kind==='flip');
    const last=depart*hz,times=new Float64Array(last+1),weights=[];
    let fixed=0,total=0;
    for(let i=0;i<last;i++){
      const t=(i+.5)/hz;
      const pulse=flashes.some(d=>t>=d.at-1.05&&t<=d.at+.5);
      const active=moving.some(d=>d.bars.some(([a,b])=>t>=a-.15&&t<=b+.12));
      const weight=pulse?0:active?1:.18;
      weights.push(weight);total+=weight;
      if(pulse)fixed+=.81/hz;
    }
    const duration=(moving.length?3.15:tools.length?2.2:1.3)+(flashes.length?.8:0);
    for(let i=0;i<last;i++)times[i+1]=times[i]+
      (weights[i]?weights[i]*Math.max(1.3,duration-fixed)/total:.81/hz);
    function advance(tick,elapsed){
      let lo=Math.min(last,Math.floor(tick)),hi=last;
      if(lo===last)return last;
      const t=times[lo]+(tick-lo)*(times[lo+1]-times[lo])+elapsed;
      if(t>=times[last])return last;
      while(hi-lo>1){
        const m=(hi+lo)>>1;
        if(times[m]<=t)lo=m;
        else hi=m;
      }
      return lo+(t-times[lo])/(times[hi]-times[lo]);
    }
    return {advance,seconds:times[last]};
  }
  // Commentary follows actual poses. A cargo centre leaving the scoring volume
  // and a piece sinking below the visible sea are separate events.
  function freightEvents(site,replay){
    const {s,firstBoat,masses,total}=site,{frames,result}=replay;
    const items=[];
    for(const id of result.unload){
      const ship=result.boats.findIndex(b=>b.departed.includes(id));
      const last=result.boats[ship].event||frames.length-1;
      let out=0,wet=0;
      for(let k=depart*hz;k<frames.length;k++){
        const f=frames[k],[x,y,z]=f[id];
        if(k<=last){
          if(Port.aboard(s.boats[ship],f[id],f[firstBoat+ship]))out=0;
          else if(!out)out=k;
        }
        if(!wet&&out&&z>0&&y<Port.surface(s,k/hz,x,z)&&
           s.boats.every((b,i)=>{const [u,,v]=Port.local(f[id],f[firstBoat+i]);
             return Math.abs(u)>b.w/2||Math.abs(v)>Port.hull.d/2}))wet=k;
      }
      const name={loft:'屋顶小屋',deck:'楼板'}[site.parts[id].kind]||'墙片';
      if(out&&wet&&wet<out)wet=0;
      items.push({id,ship,out,wet,name,pct:Port.round(100*masses[id]/total),
        tick:out||result.boats[ship].cap||last,point:wet?frames[wet][id].slice(0,3):null});
    }
    return items.sort((a,b)=>b.pct-a.pct);
  }
  // Dotted guides use only the submitted tool paths. They have no access to debris.
  function rehearsal(a,site){
    const {T,scene,sphere}=a,dots=[],anchor=new T.Matrix4();
    for(const [i,r] of site.actors.entries()){
      if(!['ram','grab'].includes(r.kind))continue;
      let previous;
      for(let step=0;step<=200;step++){
        const pos=r.pose(step/20);
        if(previous&&Math.hypot(...[0,1,2].map(j=>pos[j]-previous[j]))<.33)continue;
        previous=pos;dots.push({i,at:step/20,pos});
      }
    }
    const path=new T.InstancedMesh(sphere,new T.MeshBasicMaterial({transparent:true,opacity:.86,
      depthTest:false,depthWrite:false}),Math.max(1,dots.length));
    path.count=dots.length;path.frustumCulled=false;path.renderOrder=7;scene.add(path);
    const hot=new T.Color(0xffae00),past=new T.Color(0x18708c);
    return (t,dry)=>{
      path.visible=dry;
      if(!dry||!dots.length)return;
      dots.forEach(({pos,at},k)=>{
        const d=Math.abs(at-t)<.18?.32:.148;
        anchor.makeScale(d,d,d);anchor.setPosition(...pos.slice(0,3));
        path.setMatrixAt(k,anchor);path.setColorAt(k,t>at?past:hot);
      });
      path.instanceColor.needsUpdate=true;path.instanceMatrix.needsUpdate=true;
    };
  }
  function effects(a,site){
    const {T,scene,cube,sphere,leaf}=a,{s,flip}=site;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mat=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false});
    function group(geometry,color,count){
      const p=new T.InstancedMesh(geometry,mat(color,1),count);
      p.frustumCulled=false;p.renderOrder=4;scene.add(p);return p;
    }
    const rings=group(cube,0xffdc50,120),lit=group(cube,0xff5434,60),
      smoke=group(leaf,0xffe4b7,26),burst=group(sphere,0xffd86a,10);
    const plumes=group(leaf,0xe0fcff,120),splash=group(leaf,0xeaffff,22*site.count);
    const marker=new T.Object3D();
    function set(g,i,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      marker.position.set(x,y,z);marker.scale.set(w,h,d);marker.rotation.set(rx,ry,rz);
      marker.updateMatrix();g.setMatrixAt(i,marker.matrix);
    }
    const guide=rehearsal(a,site);
    function draw(poses,t,phase,losses){
      guide(t,phase==='dry');
      let drops=0;
      if(phase==='run'&&!reduced)for(const loss of losses){
        if(!loss.wet)continue;
        const dt=t-loss.wet/hz;
        if(dt<0||dt>.8)continue;
        const [x,,z]=loss.point,scale=clamp(Math.sqrt(loss.pct/7),.48,1.5);
        for(let i=0;i<22;i++){
          const u=clamp(dt/(.53+.024*(i%11))),angle=i*2.4;
          const r=scale*(.62+u*(1.12+.21*(i%7)));
          const a=x+Math.cos(angle)*r,c=z+Math.sin(angle)*r;
          const h=Port.surface(s,t,a,c)+scale*(1+.37*(i%4))*4*u*(1-u);
          const d=scale*(1-u)*.38;
          set(splash,drops++,a,h,c,d,d*2.6,d,.41,angle);
        }
      }
      splash.visible=drops>0;
      if(drops){splash.count=drops;splash.instanceMatrix.needsUpdate=true}
      const sec=flip?.at??1e3,level=flip?.level??0,age=t-sec;
      const trigger=phase!=='static'&&age>=-1.2&&age<1;
      rings.visible=trigger&&age<.55;
      lit.visible=trigger&&age<.46;
      smoke.visible=trigger&&age>=0&&phase==='run'&&!reduced;
      burst.visible=trigger&&age>=0&&age<.38&&phase==='run'&&!reduced;
      if(trigger){
        const before=age<0,life=clamp(age/.54);
        const alpha=before?.87:1-life;
        rings.material.opacity=alpha;rings.count=level*40;
        for(let j=0;j<level;j++)for(let k=0;k<40;k++){
          const a=k*pi/20+t*.72,r=before?4.05+.42*j-1.13*age:4.05+.42*j+life*(2.7+1.85*level);
          const y=.26+j*.85+(before?1+age:1+life)*(.9+.66*j);
          set(rings,j*40+k,r*Math.sin(a),y,s.z+r*Math.cos(a),r*.12,.19,.15,0,a);
        }
        rings.instanceMatrix.needsUpdate=true;
        lit.material.opacity=before?.76+.2*Math.cos(age*21):1-life;
        lit.count=level*20;
        for(let j=0;j<level*20;j++){
          const a=j*2.399,r=before?4.25+.36*(j%4):4.01+life*(3+j%7),y=before?.17+(j%3)*.21:1+life*(2+j%11);
          set(lit,j,Math.sin(a)*r,y,s.z+Math.cos(a)*r,.16,before?.35:1.07,.13,.6,a,before?0:.34);
        }
        lit.instanceMatrix.needsUpdate=true;
        if(smoke.visible){
          smoke.material.opacity=.57*clamp(1-age);smoke.count=level*8;
          for(let j=0;j<smoke.count;j++){
            const u=j*2.4,r=2.7+age*(2+j%4),d=(.61+j%3*.36)*(1+.8*age);
            set(smoke,j,r*Math.cos(u),.77+(j%4)*.55+age*(2.45+j%3),s.z+r*Math.sin(u),d*1.46,d*1.35,d,age,j,age);
          }
          smoke.instanceMatrix.needsUpdate=true;
        }
        if(burst.visible){
          burst.material.opacity=.86*clamp(1-age/.38);burst.count=level*3;
          for(let j=0;j<burst.count;j++){
            const r=2+.7*(j%2)+age*7,d=(1+j%3*.4)*(1+age*4);
            set(burst,j,r*Math.cos(3.8*j),.64+(j%3)*1.7+age*3,s.z+r*Math.sin(3.8*j),d,d*1.28,d);
          }
          burst.instanceMatrix.needsUpdate=true;
        }
      }
      plumes.visible=phase==='run'&&t>depart+.23&&!reduced;
      if(plumes.visible){
        let n=0;
        plumes.material.opacity=.62;
        for(const [i,spec] of s.boats.entries()){
          const boat=poses[site.firstBoat+i];
          for(let j=0;j<54;j++){
            const k=j%2?1:-1,u=(t*1.32+j*.137)%1;
            const x=boat[0]+k*(spec.w/2+.06+u*(1+.27*Math.sin(j)));
            const z=boat[2]+3.3-u*11;
            const y=-2.99+Port.swell(s,t,x,z)+Math.sin(pi*u)*(.3+.18*Math.cos(j));
            const scale=(.26+.17*Math.sin(7*j))*Math.sin(pi*u);
            set(plumes,n++,x,y,z,scale*1.55,scale,scale*2.9,t,.21*k,j);
          }
        }
        plumes.count=n;plumes.instanceMatrix.needsUpdate=true;
      }
      return trigger&&phase==='run'&&age>=0&&!reduced?
        .055*level*Math.sin(42*age)*clamp(1-age/.38):0;
    }
    return draw;
  }
  Object.assign(Port,{effects,freightEvents,rehearsalClock});
})();
