// The drafting view is a side elevation. Real contacts and all timing are
// evaluated by the same engine as normal courses when the user opens the field.
(function () {
  'use strict';
  const I=Workshop,Y=I.yard;
  const ink='#183f53',lake='#0a887a',gold='#ffbf39',orange='#df5835',white='#fffdf0',blue='#297ea3';
  function sketch(canvas,spec,design,selected,drop=-1) {
    const c=canvas.getContext('2d'),l=Y.describe(spec);
    const {segments,line,water}=l;
    const margin=l.hitch?4.8:0,wide=line+7.7+margin;
    const client=canvas.parentElement.clientWidth;
    const ratio=Math.min(2,devicePixelRatio||1);
    // Preserve scale along the course without losing small touch targets.
    const minimum=segments.length?Math.min(...segments.map(s=>s.length)):4;
    const w=Math.max(client,Math.ceil(wide*42/minimum)),h=canvas.offsetHeight;
    if (!w||!h) return [];
    canvas.style.width=w+'px';canvas.width=Math.ceil(w*ratio);canvas.height=Math.ceil(h*ratio);
    c.scale(ratio,ratio);
    const scale=w/wide,X=x=>(x+4.45+margin)*scale;
    const top=Math.max(4.6,spec.goal==='chime'?spec.bell+0.6:0,
      ...segments.map(s=>s.type==='ring'?s.value+1.6:s.type==='bell'?s.value+0.6:0));
    const floor=water?5:1.6,unit=(h-54)/(top+floor),base=34+top*unit,H=y=>base-y*unit;
    const lineAt=(x1,y1,x2,y2,color=ink,b=1.5)=>{
      c.beginPath();c.strokeStyle=color;c.lineWidth=b;c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    };
    function rect(x,y,a,b,color,edge,r=0) {
      c.beginPath();c.roundRect(x,y,a,b,r);c.fillStyle=color;c.fill();
      if (edge) {c.lineWidth=1.5;c.strokeStyle=edge;c.stroke()}
    }
    function disc(x,y,r,color,edge,t=1.5) {
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill();
      if (edge) {c.lineWidth=t;c.strokeStyle=edge;c.stroke()}
    }
    function shape(path,color,edge) {
      c.beginPath();path.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
      c.fillStyle=color;c.fill();c.strokeStyle=edge;c.lineWidth=1.6;c.stroke();
    }
    function text(x,y,t,color=ink,size=12,max=140) {
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=color;c.font='bold '+size+'px "Microsoft YaHei UI",sans-serif';
      c.fillText(t,x,y,max);
    }
    function bell(x,y,color) {
      disc(x,y+6,2.7,gold,ink);
      c.fillStyle=color;c.strokeStyle=ink;c.lineWidth=1.6;
      c.beginPath();c.moveTo(x-8,y+4);c.bezierCurveTo(x-4,y-13,x+4,y-13,x+8,y+4);
      c.closePath();c.fill();c.stroke();
    }
    function land(x1,x2) {
      rect(x1,base,x2-x1,h-base,'#bacead');
      rect(x1,base,x2-x1,6,'#4d9974');
      lineAt(x1,base,x2,base,ink,1.5);
    }
    rect(0,0,w,h,'#e4f4f2');
    if (water) {
      rect(0,base,w,h-base,'#93d7ed');
      lineAt(0,base,w,base,blue);
    }
    for (let v=l.hitch?-9:-4;v<line+3.2;v++) lineAt(X(v),0,X(v),h,'#1b628917',1);
    for (let k=1;k<top;k++) lineAt(0,H(k),w,H(k),'#1b628919',1);
    if (!water) land(0,X(l.start));
    if (!water||spec.goal==='unload') land(X(l.end),w);
    if (l.gated) rect(X(-3.5),base-4,1.85*scale,7,gold,ink,2);
    if (l.guest) {
      const x=X(l.vanAt);
      rect(X(l.vanAt-1.225),H(0.79),2.45*scale,0.36*unit,gold,ink,2);
      for (const s of [-1,1]) {
        const r=Math.min(0.42*unit,scale*0.47),cx=x+s*0.85*scale;
        disc(cx,base-r,r,ink);disc(cx,base-r,r*0.6,orange);
      }
      text(x,H(1.5),l.hitch?'邮车 →':'邮车',ink,12,scale*3);
    }
    for (const a of design.parts) {
      const [x,y]=a.at,[width,height]=a.size;
      const u=X(x-width/2),v=H(y+height/2),dw=width*scale,dh=height*unit;
      const color=I.stock.descriptions[a.material][2];
      if (I.shapeOf(a)==='box') rect(u,v,dw,dh,color,ink,2);
      else shape([[u,v+dh],[u+dw,v+dh],[a.shape==='rise'?u+dw:u,v]],color,ink);
    }
    for (const a of design.axles) {
      const x=X(a.at[0]),y=H(a.at[1]);
      disc(x,y,a.radius*unit,ink);disc(x,y,a.radius*unit*0.52,orange);
    }
    const leader=design.parts[0].at;
    text(X(leader[0]),H(leader[1])-1,'★',ink,20);text(X(leader[0]),H(leader[1])-1,'★',gold,15);
    for (const {type,value:v,start,end,at} of segments) {
      const x=X(at),left=X(start),right=X(end),width=right-left;
      if (!water&&!['seesaw','lift','gap'].includes(type)) land(left,right);
      switch(type) {
        case 'ramp':shape([[left,base],[x,H(v)],[right,base]],'#73a9b0',ink);break;
        case 'magnet':
          rect(left,base-15,scale,15,v===0?ink:v>0?'#db4b35':'#2867b3',ink,1);
          text(left+scale/2,base-8,v>0?'+':v<0?'−':'○',white,14);
          break;
        case 'step':rect(x-8,H(v),16,v*unit,'#d89d60',ink);break;
        case 'gap':text(x,base+10,'↔',blue,20);break;
        case 'seesaw':
          shape([[x-9,base+15],[x,base-1],[x+9,base+15]],orange,ink);
          c.save();c.translate(x,base);c.rotate(-0.1);
          rect(-width/2+3,0,width-6,5,gold,ink,1);c.restore();
          disc(x,base+3,3,white,ink);break;
        case 'lift':
          lineAt(x,H(1.25),x,H(-1.25),ink);
          rect(left+3,base+7,width-6,9,gold,ink,2);text(x,base-24,'↕',blue,23);break;
        case 'stack':
          for (let j=0;j<3;j++) {
            const y=base-(j+1)*unit*0.87;
            rect(x-10,y,20,unit*0.87,'#e8ba7c',ink,1);
            lineAt(x-7,y+3,x+7,y+unit*0.87-3,'#ab6f46',2);
          }
          break;
        case 'beam':rect(x-9,H(v+0.5),18,unit*0.5,gold,ink,1);break;
        case 'gate':case 'sluice':{
          const a=H(type==='gate'?4.5:4),b=type==='gate'?base:H(-v);
          rect(x-7,a,14,b-a,'#536e79',ink,1);
          for (let y=b-6;y>a;y-=13) rect(x-6,y,12,5,gold);
          if (type==='gate') lineAt(left+2,H(v),right-2,H(v),orange,2);
          break;
        }
        case 'swing':
          c.save();c.translate(x,H(3.9));c.rotate(-0.2);
          rect(-5,0,10,3.6*unit,'#7abcca',ink,2);disc(0,0,5,gold,ink);c.restore();break;
        case 'buoy':
          for (const off of [-1,1]) {
            const y=H(water?0.7:2);
            rect(x+off*9-3,y,6,2*unit,white,ink,2);rect(x+off*9-3,y+5,6,6,orange);
          }
          break;
        case 'wind':text(x,H(1.4),v===0?'·':v>0?'⊙':'⊗',blue,32);break;
        case 'bell':bell(x,H(v),gold);break;
        case 'ring':
          c.beginPath();c.ellipse(x,H(v),Math.min(width*0.35,unit*0.69),unit*1.35,0,0,Math.PI*2);
          c.lineWidth=6;c.strokeStyle=ink;c.stroke();c.lineWidth=3;c.strokeStyle=gold;c.stroke();break;
        case 'pier':rect(left+3,H(0.65),width-6,9,'#e9a455',ink,2);break;
      }
    }
    if (spec.goal==='chime') bell(X(line),H(spec.bell),orange);
    else {
      const x=X(line),y=H(2.8);
      lineAt(x,base,x,y,ink,2.2);
      shape([[x,y],[x+Math.min(22,scale*1.5),y+7],[x,y+14]],orange,ink);
      if (spec.goal==='park'||spec.goal==='unload') rect(X(l.end),base-4,4.2*scale,5,gold,ink);
    }
    const targets=[];
    for (const s of segments) {
      const left=X(s.start),right=X(s.end),x=X(s.at),width=right-left;
      const focus=s.id===selected,hover=s.id===drop;
      targets.push({left,right});
      if (focus||hover) {
        rect(left+1,1,width-2,h-2,hover?'#ef992d33':'#008f8620',hover?orange:lake,6);
      } else {
        c.setLineDash([3,4]);lineAt(left,0,left,h,'#52738779');c.setLineDash([]);
      }
      const header=Y.modules[s.type].title;
      const size=Math.min(width-6,32+header.length*12);
      rect(x-size/2,6,size,21,focus?lake:'#ffffffd1',null,6);
      const name=width<54&&header.length>2?header.slice(-2):header;
      text(x,17,(width>name.length*12+25?s.id+1+' ':'')+name,focus?white:ink,12,size-5);
      text(x,h-10,s.length+' 格',ink,11,width-3);
    }
    lineAt(X(l.end),0,X(l.end),h,'#52738779');
    text(X(-0.65),17,'起点',lake,13,scale*6.2);
    text(X(line+0.3),17,Y.goals[spec.goal][0],ink,12,scale*4.7);
    if (!segments.length) text(w/2,H(3.5),'从下方选择第一段路',blue,15);
    return targets;
  }
  Y.sketch=sketch;
})();
