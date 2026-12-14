(function () {
  'use strict';
  const {block}=Workshop.assembly;
  const colours={beech:['#d79053','#814124'],pine:['#f2c47b','#90592f'],iron:['#8493a6','#344459']};
  const ink='#16354a',focus='#017495';
  const tau=2*Math.PI;
  function plan(canvas,d,active,top) {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=width*ratio;canvas.height=height*ratio;
    const ctx=canvas.getContext('2d');
    ctx.setTransform(ratio,0,0,ratio,0,0);
    const scale=Math.min((width-36)/6.8,(height-40)/(top?3.8:5.5));
    const x0=width/2+0.6*scale,y0=height/2+(top?0:2.75*scale);
    const k=top?2:1,sign=top?1:-1;
    const xy=pos=>[x0+pos[0]*scale,y0+pos[k]*scale*sign];
    const line=(x,y,X,Y,stroke,w=1)=>{
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();
    };
    const disk=(x,y,r,fill,stroke=ink,w=1.5)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,tau);
      ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();
    };
    const caption=(s,x,y,col='#39576c',font='11px Consolas, monospace')=>{
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=font;ctx.fillStyle=col;ctx.fillText(s,x,y);
    };
    const rect=(x,y,w,h,fill,stroke,thickness)=>{
      ctx.fillStyle=fill;ctx.fillRect(x-w/2,y-h/2,w,h);ctx.strokeStyle=stroke;ctx.lineWidth=thickness;
      ctx.strokeRect(x-w/2,y-h/2,w,h);
    };
    const hits=[];
    const selected=(type,i)=>active[0]===type&&active[1]===i;
    const add=(type,i,contains,point)=>hits.push({type,i,contains,point});
    const zone=top?3.8:5.5;
    const y1=top?y0-1.9*scale:y0-zone*scale;
    const x1=x0-4*scale;
    rect(x1+3.4*scale,y1+zone*scale/2,6.8*scale,zone*scale,'#f6fbfd','#92acbb',1);
    for (let i=-8;i<=5;i++) {
      const x=x0+i*scale/2;
      line(x,y1,x,y1+zone*scale,i===0?'#8aa3af':'#d6e6ea');
      if (i%2===0) caption(i/2,x,y1+zone*scale+11);
    }
    for (let i=top?-3:0;i<=(top?3:11);i++) {
      const y=y0+sign*i*scale/2;
      line(x1,y,x1+6.8*scale,y,i===0?'#688491':'#d6e6ea',i===0?2:1);
      if (i%2===0) caption(i/2,x1-11,y);
    }
    caption('X',x0+2.68*scale,y1+zone*scale+11);
    caption(top?'Z':'Y',x1,y1-9);
    const parts=d.parts.map((b,i)=>({b,i})).sort((a,b)=>a.b.at[top?1:2]-b.b.at[top?1:2]);
    for (const {b,i} of parts) {
      const [x,y]=xy(b.at),w=b.size[0]*scale,h=b.size[k]*scale;
      const [color,border]=colours[b.material];
      const chosen=selected('parts',i);
      if (chosen) rect(x,y,w+9,h+9,'#c3f0f6',focus,2);
      rect(x,y,w,h,color,chosen?focus:border,chosen?2.7:1.4);
      if (w>38&&h>14) {
        const label=(i===0?'★ ':'')+b.id;
        ctx.save();ctx.beginPath();ctx.rect(x-w/2,y-h/2,w,h);ctx.clip();
        caption(label,x,y,ink,'bold 12px sans-serif');ctx.restore();
      }
      add('parts',i,(px,py)=>Math.abs(px-x)<=w/2+2&&Math.abs(py-y)<=h/2+2);
    }
    d.axles.forEach((ax,i)=>{
      const chosen=selected('axles',i),r=ax.radius*scale;
      const c=chosen?focus:'#415062';
      const hubs=Workshop.hubs(block(d,ax.on),ax);
      for (const at of top?hubs:hubs.slice(0,1)) {
        const [x,y]=xy(at);
        if (top) {
          rect(x,y,r*2,Workshop.wheelWidth*scale,c,ink,chosen?3:1);
          line(x,y,...xy([...ax.at,block(d,ax.on).at[2]]),ink,3);
          add('axles',i,(px,py)=>Math.abs(px-x)<r&&Math.abs(py-y)<10);
        } else {
          disk(x,y,r,chosen?'#1187a951':'#26374b22',c,chosen?4:2);
          for (let j=0;j<10;j++) {
            const a=j*tau/10;
            line(x+r*0.84*Math.cos(a),y+r*0.84*Math.sin(a),x+r*Math.cos(a),y+r*Math.sin(a),c,2);
          }
          disk(x,y,6,chosen?'#ffe469':'white',c);
          add('axles',i,(px,py)=>Math.hypot(px-x,py-y)<10||Math.abs(r-Math.hypot(px-x,py-y))<6);
        }
      }
    });
    d.links.forEach((l,i)=>{
      const [x,y]=xy(l.p);
      const chosen=selected('links',i);
      const tone=chosen?focus:l.kind==='pin'?'#4a6089':l.kind==='spring'?'#c26109':'#27486b';
      if (l.q) {
        const [ex,ey]=xy(l.q),dx=ex-x,dy=ey-y;
        line(x,y,ex,ey,'#fff',6);
        if (l.kind==='spring') ctx.setLineDash([3,2]);
        line(x,y,ex,ey,tone,chosen?5:3);
        ctx.setLineDash([]);
        add('links',i,(px,py)=>{
          const t=Math.max(0,Math.min(1,((px-x)*dx+(py-y)*dy)/(dx*dx+dy*dy||1)));
          return Math.hypot(x+dx*t-px,y+dy*t-py)<7;
        });
      }
      for (const key of l.q?['p','q']:['p']) {
        const [px,py]=xy(l[key]);
        disk(px,py,chosen?9:7,chosen?'#ffdb66':'#fff',tone,chosen?2.5:1.5);
        caption(i+1,px,py,ink,'bold 10px Arial');
        add('links',i,(mx,my)=>Math.hypot(mx-px,my-py)<12,key);
      }
    });
    return {scale,sign,k,hit:(x,y)=>hits.findLast(a=>a.contains(x,y))};
  }
  Workshop.plan=plan;
})();
