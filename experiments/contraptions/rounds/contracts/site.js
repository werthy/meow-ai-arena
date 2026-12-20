// Site markings are decorative. All rails and crates follow real collider poses.
(function(){
  'use strict';
  const ink=0x233f45,wood=0x98542e,paint=0xeeb144,paper=0xffefd0,teal=0x127c78;
  function decorate(k,run,poses){
    const {box,disc}=k;
    Workshop.paintObjectives(k,run,poses);
    if(run.task==='unload'){
      for(const x of [76,77])for(let j=-2.7;j<3;j+=.6)
        box(null,x===76?paper:teal,x,.043,j,.12,.018,.36);
      for(const o of run.shapes.filter(o=>o.kind==='rail')){
        const [w,h,d]=o.size,p=poses[o.id],long=w>d;
        box(p,wood,0,0,0,w,h,d);
        for(const y of [-.24,.24])box(p,ink,0,y*h,0,w+.02,h*.085,d+.02);
        const n=Math.floor(Math.max(w,d)/.46);
        for(let i=0;i<n;i++){
          const v=(i-(n-1)/2)*.46;
          box(p,i%2?ink:paint,long?v:0,h/2-.026,long?0:v,long?.46:.24,.12,long?.24:.46);
        }
      }
      return;
    }
    // Gold circle bounds the red roof's allowable centre.
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36;
      box(null,i%3?paper:paint,16+Math.sin(a)*6,.018,Math.cos(a)*6,.43,.021,.12,0,0,a);
    }
    for(const o of run.shapes.filter(o=>o.kind==='cargo')){
      const p=poses[o.id];
      box(p,teal,0,0,0,1.39,2.59,1.39);
      for(const s of [-1,1]){
        for(const t of [-1,1]){
          box(p,ink,s*.64,0,t*.64,.14,2.6,.14);
          box(p,paint,s*.38,0,t*.7,.07,2.38,.04);
          box(p,paint,t*.7,0,s*.38,.04,2.38,.07);
        }
        for(const y of [.83,1.19])box(p,s<0?0xe49037:paint,0,s*y,0,1.43,.12,1.43);
        box(p,paper,0,0,s*.705,.62,.62,.03,Math.PI/4);
        box(p,paper,s*.705,0,0,.03,.62,.62,0,Math.PI/4);
        disc(p,teal,0,0,s*.73,.3,.05);
        box(p,paint,s*.36,1.3,0,.11,.04,1.33);
      }
      box(p,paper,0,1.33,0,.48,.025,.48,0,0,Math.PI/4);
    }
  }
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function path(r){
    if(r.task==='precision')return Bay.cameraPath(r);
    const logs=r.shapes.filter(o=>o.kind==='log');
    const boards=r.shapes.filter(o=>o.part);
    // Fit the truck and its cargo even when they head in opposite directions.
    // Blend the field of view over one second for reversible, smooth seeks.
    const frames=[];
    for(let t=0;t<=r.ticks;t++){
      const [x,y,z]=Bay.point(r,t);
      const xx=[clamp(x,58,95)],zz=[clamp(z,-6,6)];
      for(const log of logs){
        const [u,,v]=Bay.point(r,t,log.id);
        xx.push(clamp(u,58,95));zz.push(clamp(v,-6,6));
      }
      const left=Math.min(...xx),right=Math.max(...xx);
      const spread=Math.max(...zz)-Math.min(...zz);
      let top=1.5;
      for(const part of boards){
        const [u,h,v]=Bay.point(r,t,part.id);
        if(Math.hypot(u-x,v-z)<6)top=Math.max(top,Math.min(7,h+part.size[1]/2));
      }
      frames.push([(left+right)/2+.35,clamp((top+y)*.41,.8,5),(Math.min(...zz)+Math.max(...zz))/2,
        Math.max(7.7+(right-left)+spread*.55,top*1.66+2.7)]);
    }
    return (t,aspect,mode,pan,zoom)=>{
      const fit=Math.max(1,1.65/aspect);
      const frame=[0,0,0,0];
      for(let i=-30;i<=30;i+=3){
        const sample=frames[clamp(t+i,0,r.ticks)];
        for(let j=0;j<4;j++)frame[j]+=sample[j]/21;
      }
      const wide=clamp((frame[3]-11)/10,0,1);
      let [x,y,z,d]=frame,yaw=-.38+.25*wide,tilt=.46+.34*wide;
      if(mode==='target'){x=83.4;y=.75;z=0;d=24;tilt=.72;yaw=-.22}
      if(mode==='high'){tilt=1.42;yaw=0;d=Math.max(22,d)}
      const width=Math.max(12,d*1.28);
      return {x,y,z,distance:width*fit*zoom,yaw:yaw+pan[0],tilt:clamp(tilt+pan[1],.07,1.54)};
    };
  }
  function labels(layer,view,run,t,show){
    const ctx=layer.getContext('2d'),w=layer.clientWidth,h=layer.clientHeight;
    const scale=Math.min(2,devicePixelRatio||1);
    if(layer.width!==Math.round(w*scale)||layer.height!==Math.round(h*scale)){
      layer.width=w*scale;layer.height=h*scale;
    }
    ctx.setTransform(scale,0,0,scale,0,0);ctx.clearRect(0,0,w,h);
    if(!show)return;
    const dock=run.task==='unload',m=run.meters[t];
    const bodies=run.shapes.filter(o=>o.kind===(dock?'log':'cargo'));
    const tags=bodies.map((o,i)=>{
      const [x,y,z]=Bay.point(run,t,o.id);
      const [a,b,c]=view.project(x,y+(dock?.28:1.33),z);
      const text=dock?String(i+1):o.style;
      const color=dock?['#c14b27','#006961','#a56b07'][i]:m.lost[i]?'#bd3525':'#006961';
      return {a,b,c,color,text};
    }).filter(({a,b,c})=>a>0&&a<w&&b>0&&b<h&&Math.abs(c)<1).sort((u,v)=>u.a-v.a);
    const used=[];
    for(const {a,b,color,text} of tags){
      const x=clamp(a,11,w-11);
      let y=b-23;
      while(used.some(p=>Math.hypot(x-p[0],y-p[1])<22))y-=22;
      if(y<11)continue;
      used.push([x,y]);
      ctx.lineWidth=1.8;ctx.strokeStyle='white';ctx.fillStyle=color;
      ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(x,y);ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,9,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.fillStyle='white';ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(text,x,y+.5);
    }
  }
  Bay.siteArt={paint:decorate,path,labels};
})();
