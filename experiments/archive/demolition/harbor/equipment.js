// Visual counterparts of Port.shapes. Hydraulic rods and cables are decorative.
(function(){
  'use strict';
  const charcoal=0x254057,metal=0xbaced2,silver=0xf1f4e8,teal=0x047882,
    yellow=0xffb219,orange=0xf37324,red=0xe55430,purple=0x8062b1;
  const colors={ram:yellow,belt:teal,grab:orange,guide:purple,flip:red};
  function machines(a,site,actors){
    const {node,box,cube,sign}=a,updates=[];
    function plate(p,id,x,y,z){
      sign(p,String(id+1).padStart(2,'0'),x,y,z,.94,.61,'#142f45','#fffadd');
    }
    for(const [i,r] of site.actors.entries()){
      const p=actors[i],[w,h,d]=r.size;
      if(r.kind==='ram'){
        const [x,y,z,...q]=r.pose(0),base=node();
        base.position.set(x,y,z);base.quaternion.fromArray(q);
        const height=y+h/2;
        for(const sign of [-1,1]){
          const bx=sign*w*.32;
          box(base,bx,height/2,-1.72,.31,height,.41,charcoal);
          box(base,bx,.13,-1.72,.9,.26,1.56,charcoal);
          box(base,bx,y,-1.15,.54,.63,1.22,orange);
          box(base,bx,y,-.57,.57,.65,.15,charcoal);
          box(p,bx,0,-.34,.58,.6,.47,charcoal);
          const rod=node(base);
          box(rod,bx,0,0,.28,.32,1,metal);
          updates.push(t=>{
            const ext=r.amount(t)+.37;
            rod.position.set(0,y,-.54+ext/2);rod.scale.z=ext;
          });
        }
        box(base,0,height-.21,-1.72,w*.73,.34,.36,orange);
        box(p,0,0,0,w,h,d,yellow,cube,0,'glass');
        for(const dir of [-1,1]){
          box(p,0,dir*(h/2-.12),0,w,.24,d+.055,yellow);
          box(p,dir*(w/2-.14),0,0,.28,h,d+.08,orange);
          box(p,dir*w*.315,0,0,.11,h-.04,d+.025,yellow);
          box(p,0,dir*(h/2-.17),d/2+.066,w,.075,.08,charcoal);
        }
        if(h>1.5)box(p,0,0,0,w,.108,d+.09,orange);
        for(let k=-w/2+.24;k<w/2-.12;k+=.6)
          box(p,k,-h/2+.12,d/2+.04,.27,.215,.04,charcoal,cube,-.3);
        if(h>.7)plate(p,r.index,0,h/2-.31,d/2+.14);
      }else if(r.kind==='guide'){
        box(p,0,0,0,w,h,d,purple,cube,0,'glass');
        for(let k=-w/2;k<w/2;k+=2)box(p,k+.06,0,0,.12,h,.28,charcoal);
        for(const side of [-1,1]){
          box(p,0,side*(h/2-.08),0,w,.16,.26,purple);
          box(p,side*(w/2-.06),0,0,.12,h,.32,purple);
        }
        if(h>.7)plate(p,r.index,0,h/2-.32,d/2+.04);
      }else if(r.kind==='belt'){
        box(p,0,0,0,w,h,d,0x274856);
        for(const side of [-1,1]){
          box(p,side*(w/2-.095),.06,0,.19,.16,d,teal);
          box(p,side*(w/2-.1),.146,0,.072,.03,d,0x7bf4d8);
          box(p,0,.094,side*(d/2-.06),w,.03,.1,0x718491);
        }
        for(let k=-d/2+.2;k<=d/2;k+=.38)box(p,0,.088,k,w-.38,.023,.021,0x557885);
        const n=Math.max(1,Math.floor(d/1.2));
        const arrows=[];
        for(let k=0;k<n;k++){
          const row=node(p);
          for(const side of [-1,1]){
            const bar=node(row);bar.rotation.y=side*.39;
            box(bar,side*w*.155,.124,0,w*.325,.036,.12,0x92f6ca);
          }
          arrows.push(row);
        }
        updates.push(t=>{
          const run=Port.clamp(t-r.start,0,r.stop-r.start)*r.speed;
          for(const [k,row] of arrows.entries()){
            const z=(run+(k+.5)*d/n)%d-d/2;
            row.position.z=z;row.scale.setScalar(Port.clamp((d/2-Math.abs(z))/.49));
          }
        });
      }else if(r.kind==='grab'){
        // Bright bucket edges, red tips, open ribs and a spreader moving with the two jaws.
        const side=r.sign;
        for(const [k,b] of Port.shapes(r).entries())
          box(p,...b.offset,...b.size,k<2?orange:yellow,cube,0,k>1?'glass':undefined);
        for(const k of [-1,1]){
          box(p,-side*.91,-.18,k*(d/2-.08),1.81,.13,.19,yellow);
          box(p,-side*1.69,-.85,k*(d/2-.08),.16,1.47,.18,charcoal);
        }
        for(let k=-d/2+.16;k<=d/2;k+=.83)box(p,.12*side,0,k,.14,3.09,.125,charcoal);
        box(p,-1.69*side,-1.47,0,.2,.15,d+.02,red);
        box(p,0,1.47,0,.45,.32,d+.18,yellow);
        plate(p,r.index,0,1.15,d/2+.04);
      }
    }
    const g=site.tools.find(r=>r.kind==='grab');
    if(g){
      const [left,right]=g.ids.map(i=>actors[i]);
      const head=node(),rail=node(),beam=node();
      const mastX=site.s.boats[0].x<0?16:-16;
      const mast=node();
      mast.position.set(mastX,0,site.s.z-4);
      for(const dx of [-.45,.45])for(const dz of [-.45,.45])box(mast,dx,9.5,dz,.19,19,.19,yellow);
      for(let i=0;i<12;i++){
        box(mast,0,1.5*i+.8,.46,.15,1.79,.15,orange,cube,i%2?.54:-.54);
        box(mast,0,i*1.5,0,1.25,.14,1.25,charcoal);
      }
      box(mast,0,18,0,1.72,1.62,1.87,charcoal);
      box(beam,0,0,0,.89,.62,1,yellow);
      box(beam,0,.38,0,.24,.14,1,charcoal);
      box(head,0,.12,0,1.45,.62,1.45,orange);
      box(head,0,.35,0,1,.48,1,charcoal);
      box(rail,0,0,0,1,.28,.32,yellow);
      const cables=[];
      for(const jaw of [left,right])for(const z of [-1,1]){
        const wire=node();
        box(wire,0,0,0,.055,1,.055,charcoal);
        cables.push({wire,jaw,z});
      }
      updates.push(()=>{
        const x=(left.position.x+right.position.x)/2,z=(left.position.z+right.position.z)/2;
        const y=left.position.y+1.81;
        head.position.set(x,19,z);rail.position.set(x,y,z);
        rail.quaternion.copy(left.quaternion);
        rail.scale.x=left.position.distanceTo(right.position)+.51;
        beam.position.set((x+mastX)*.5,19,(z+mast.position.z)*.5);
        beam.rotation.y=Math.atan2(x-mastX,z-mast.position.z);
        beam.scale.z=Math.hypot(x-mastX,z-mast.position.z)+1;
        for(const c of cables){
          const edge=c.jaw.position.clone();
          edge.y=y;
          const offset=c.z*(g.depth??5.6)*.36;
          edge.x+=Math.sin((g.angle??0)*Math.PI/180)*offset;
          edge.z+=Math.cos((g.angle??0)*Math.PI/180)*offset;
          const midpoint=edge.clone().lerp(head.position,.5);
          c.wire.position.copy(midpoint);
          c.wire.scale.y=edge.distanceTo(head.position);
          c.wire.quaternion.setFromUnitVectors(new a.T.Vector3(0,1,0),edge.sub(head.position).normalize());
        }
      });
    }
    return t=>updates.forEach(fn=>fn(t));
  }
  Object.assign(Port,{machines,colors});
})();
