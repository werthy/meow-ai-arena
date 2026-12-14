// Pulley diameters display the speed ratio. The two tangent spans cross for
// a negative ratio. Motion comes from the recorded input, even during slip.
(function () {
  'use strict';
  const I=Workshop,T=StreetKit;
  const ink=0x193344,brass=0xffb519,azure=0x259ee4;
  function each(d,draw) {
    for (const [id,l] of d.links.entries()) if (l.belt) {
      const a=d.links.find(o=>o.kind==='pin'&&o.a===l.a&&o.b===l.belt.from);
      if (!a) continue;
      const dx=l.p[0]-a.p[0],dy=l.p[1]-a.p[1],length=Math.hypot(dx,dy);
      if (length<0.01) continue;
      const mult=Math.abs(l.belt.ratio),sign=Math.sign(l.belt.ratio);
      const radius=Math.min(0.235,length*0.32),r=radius*Math.min(1,mult),s=radius/Math.max(1,mult);
      const spans=[-1,1].map(side=>{
        const ex=dx/length,ey=dy/length;
        const p=(r-sign*s)/length,q=Math.sqrt(1-p*p)*side;
        const nx=p*ex-q*ey,ny=p*ey+q*ex;
        return {start:[a.p[0]+nx*r,a.p[1]+ny*r],end:[l.p[0]+nx*sign*s,l.p[1]+ny*sign*s],side};
      });
      draw({id,a,l,r,s,spans});
    }
  }
  function sketch(canvas,d,active,plan) {
    const ctx=canvas.getContext('2d'),{scale}=plan;
    const view=plan.view||{x:-0.6,y:2.75};
    const point=p=>[canvas.clientWidth/2+(p[0]-view.x)*scale,canvas.clientHeight/2-(p[1]-view.y)*scale];
    ctx.save();
    each(d,({id,a,l,r,s,spans})=>{
      const selected=active[0]==='links'&&active[1]===id;
      for (const span of spans) {
        ctx.beginPath();ctx.moveTo(...point(span.start));ctx.lineTo(...point(span.end));
        ctx.strokeStyle=selected?'#006357':'#193344';ctx.lineWidth=selected?6:4;ctx.stroke();
        ctx.strokeStyle=selected?'#86ffaf':'#ffce47';ctx.lineWidth=1.5;ctx.stroke();
      }
      for (const [pin,rad,c] of [[a,r,'#e9990e'],[l,s,'#2c87d6']]) {
        ctx.beginPath();ctx.arc(...point(pin.p),Math.max(10,rad*scale),0,Math.PI*2);
        ctx.lineWidth=3;ctx.strokeStyle=c;ctx.stroke();
      }
    });
    ctx.restore();
  }
  function mount({disc,box},run,poses,update) {
    const d=run.design,idx=name=>d.parts.findIndex(p=>p.id===name);
    const steps=new Map();
    each(d,({id,a,l,r,s,spans})=>{
      const ids=[idx(a.a),idx(a.b),idx(l.b)],base=d.parts[ids[0]],carrier=poses[ids[0]];
      const layer=Math.max(...ids.map(i=>steps.get(i)??0));
      for (const i of ids) steps.set(i,layer+1);
      const z=Math.max(...ids.map(i=>d.parts[i].at[2]+d.parts[i].size[2]/2))+0.175+layer*0.102;
      for (const [pin,rad,color] of [[a,r,brass],[l,s,azure]]) {
        const i=idx(pin.b),part=d.parts[i],root=poses[i];
        const [x,y]=I.sub(pin.p,part.at),face=z-part.at[2];
        const shaft=face-part.size[2]/2;
        disc(root,ink,x,y,face-shaft/2,Math.min(0.119,rad*1.33),shaft);
        disc(root,ink,x,y,face,rad*2+0.022,0.069);
        disc(root,color,x,y,face+0.04,rad*1.8,0.028);
        disc(root,ink,x,y,face+0.057,rad*0.91,0.023);
        box(root,0xfff9d4,x+rad*0.39,y,face+0.072,rad*0.9,rad*0.23,0.016);
      }
      const slot=run.belts?.indexOf(id)??-1;
      const turn=new Float32Array(run.ticks+1);
      if (slot>=0) for (let t=1;t<=run.ticks;t++) {
        const v=k=>run.transfers[(k*run.belts.length+slot)*4];
        turn[t]=turn[t-1]+(v(t)+v(t-1))*0.5*r/run.fps;
      }
      for (const {start,end,side} of spans) {
        const local=p=>new T.Vector3(p[0]-base.at[0],p[1]-base.at[1],z-base.at[2]+side*0.012);
        const a=local(start),b=local(end),mid=a.clone().lerp(b,0.5);
        const length=a.distanceTo(b),angle=Math.atan2(b.y-a.y,b.x-a.x);
        box(carrier,ink,mid.x,mid.y,mid.z,length,0.054,0.054,angle);
        const n=Math.max(1,Math.round(length/0.36));
        const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),angle);
        const marks=Array.from({length:n},()=>{
          const mark=new T.Object3D();box(mark,brass,0,0,0,0.092,0.026,0.014);
          return mark;
        });
        update.push(t=>{
          for (const [i,p] of marks.entries()) {
            const at=(i+0.5)/n-side*turn[t]/length;
            p.position.lerpVectors(a,b,at-Math.floor(at));p.position.z+=0.032;
            p.position.applyQuaternion(carrier.quaternion).add(carrier.position);
            p.quaternion.copy(carrier.quaternion).multiply(q);
          }
        });
      }
    });
  }
  I.beltArt={mount,sketch};
})();
