(function(){
  'use strict';
  // One continuous shot per lane. Framing depends only on recorded poses,
  // including on a backwards seek. The POV follows the main beam, then the
  // objective through the impact, with no edits to the simulated positions.
  const bound=(v,a,b)=>Math.min(b,Math.max(a,v));
  const mix=(a,b,t)=>a+((b-a)*t);
  function smooth(t){t=bound(t,0,1);return t*t*(3-2*t)}
  function cameraPath(run){
    const wood=run.task==='timber',bell=run.task==='bell';
    const {parts,axles,links}=run.design;
    const crane=bell&&axles.length&&links.some(j=>j.kind==='pin');
    const goal=wood?[84,1.4,0]:[16,bell?(crane?5.1:8.65):3.45,0];
    const hit=run.result.touch==null?Infinity:run.result.touch/3;
    const [enteredX]=Bay.point(run,(run.result.entered??0)/3);
    const viaGate=!wood&&!bell&&enteredX>40;
    const yaw=wood?-1.06:bell?(crane?-.52:-.73):viaGate?-.35:.35;
    const house=run.shapes.find(o=>o.kind==='millhouse');
    const origin=parts[0].at;
    const top=Math.max(...parts.map(p=>p.at[1]+p.size[1]/2));
    const lift=bound((top-origin[1])*.39,0,1.9);
    const size=Math.max(...parts.flatMap(p=>p.size.map((n,i)=>Math.abs(p.at[i]-origin[i])+n/2)));
    const range=bound(9+size*2.8,wood?14:bell?13:11,24);
    const towers=Bay.map.blocks.filter(b=>b.kind!=='pier'&&b.h>2);
    // Lift the view in advance of a building, then ease out. Use an
    // envelope with continuous slopes rather than switching at a boundary.
    const rises=[];
    for(let t=0;t<=run.ticks;t+=4){
      const [x,y,z]=Bay.point(run,t);
      if(y>17||bell&&x>25&&Math.abs(z)<5.5)continue;
      let obstruction=0;
      for(const b of towers){
        const dx=b.x-x,dz=b.z-z;
        if(Math.abs(dx)>24||Math.abs(dz)>24)continue;
        const forward=dx*Math.sin(yaw)+dz*Math.cos(yaw);
        const across=Math.abs(dx*Math.cos(yaw)-dz*Math.sin(yaw));
        if(forward<0||forward>20||across>0.53*Math.max(b.w,b.d)+1.7)continue;
        const slope=(b.y+b.h+1.4-y)/Math.max(1,forward-Math.max(b.w,b.d)/3);
        obstruction=Math.max(obstruction,Math.atan(slope));
      }
      rises[t/4]=bound(obstruction,0,1.23);
    }
    return function(t,aspect,mode,pan,zoom){
      const fit=Math.max(1,1.35/aspect);
      if(mode==='target')return {x:goal[0],y:goal[1],z:goal[2],yaw:yaw+pan[0],
        tilt:bound((wood?.74:bell?.16:.33)+pan[1],.06,1.53),distance:(wood?33:crane?26:22)*fit*zoom};
      const point=Bay.point(run,t);
      const l=Bay.point(run,t-2),r=Bay.point(run,t+2);
      const [x,y,z]=point.map((v,i)=>v*.7+.15*(l[i]+r[i]));
      const near=Math.hypot(x-goal[0],z-goal[2]);
      let tilt=wood?.53:bell?.32:.44,angle=yaw,d=range*fit;
      for(let i=Math.max(0,Math.floor(t/4)-9);i<=Math.ceil(t/4)+9;i++){
        if(rises[i])tilt=Math.max(tilt,rises[i]*(1-smooth(Math.abs(t-4*i)/38)));
      }
      const clear=tilt;
      let lookX=x,lookY=y+lift,lookZ=z;
      if(wood){
        tilt=mix(tilt,.78,smooth((14-near)/10));
      }else{
        const atHit=smooth((t-hit+14)/14);
        const nearby=smooth((18-near)/14)*smooth((20-y)/10);
        const approach=Math.max(nearby,atHit);
        // Keep even a near miss and its target in the same composition.
        const hold=Math.max(.45*nearby,atHit*(t<hit?smooth((14-near)/10):1));
        lookX=mix(x,goal[0],hold);lookZ=mix(z,goal[2],hold);
        lookY=mix(lookY,goal[1],Math.max(hold,.78*approach));
        d=mix(d,(crane?25:bell?21:22)*fit,approach);
        tilt=mix(tilt,bell?.16:.4,approach);
        if(bell||viaGate){
          // Watch low approaches from *inside* the arch. The camera itself
          // has to fit below the six-metre lintel while passing the gate.
          const arch=smooth((x-26)/16)*smooth((11-y)/4)*smooth((9-Math.abs(z))/6);
          d=mix(d,Math.min(19,Math.max(14,d)),arch);
          angle=mix(angle,-Math.acos(bound((3.35-z)/d,-.1,.44)),arch);
          tilt=mix(tilt,bound((4.1-lookY)/d,-.11,.15),arch);
          if(crane){
            const up=smooth((41-x)/9);
            lookY=mix(lookY,4.8,up*(1-approach));
            d=mix(d,24*fit,up);
            tilt=mix(tilt,.32,up);
            if(t<hit)tilt=mix(tilt,Math.max(tilt,clear),smooth((12-x)/7));
          }
        }
        if(house&&t>=hit){
          // The scored object is the red-roofed house. It can be pushed
          // clear across the plaza, out of sight of the original pedestal.
          const [a,b,c]=Bay.point(run,t,house.id);
          const skid=smooth(Math.hypot(a-goal[0],c-goal[2])/16);
          lookX=mix(goal[0],a,.45+.55*skid);
          lookY=mix(goal[1],Math.max(2,b),.7*smooth((t-hit)/18));
          lookZ=mix(goal[2],c,.45+.55*skid);
          tilt=mix(tilt,.83+.47*smooth((a-32)/9),skid);
          angle=mix(angle,-.69,smooth((a-25)/15));
          if(a<12)tilt=mix(tilt,.71,smooth((12-a)/6));
        }
      }
      if(mode==='high'){tilt=1.37;angle=0;d=Math.max(31*fit,d)}
      return {x:bound(lookX,Bay.map.west,Bay.map.east),z:bound(lookZ,Bay.map.north,Bay.map.south),
        y:bound(lookY,.1,110),yaw:angle+pan[0],
        tilt:bound(tilt+pan[1],-.12,1.55),distance:d*zoom};
    };
  }
  Bay.cameraPath=cameraPath;
})();
