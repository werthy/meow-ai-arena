// One lazily created inspection viewport is retained between editing sessions.
// It draws the same beams, wheels and attachments used in the replay.
(function () {
  'use strict';
  const I=Workshop,{$,el}=I.ui;
  const ink='#153b4a',paper='#fff9e6',gold='#ffca42',teal='#007f75';
  function floor(k) {
    const {box,cyl,put}=k;
    box(null,0x608589,-0.6,-0.17,0,7.08,0.28,4.08);
    box(null,0xffb92d,-0.6,-0.096,0,7.12,0.028,4.12);
    box(null,0xc5e2d6,-0.6,-0.035,0,6.85,0.061,3.86);
    for (let i=-8;i<=5;i++) {
      box(null,i?0xa0c5bd:0x508783,i/2,-0.003,0,i%2?0.009:0.016,0.004,3.8);
    }
    for (let i=-3;i<=3;i++) {
      box(null,i?0xa0c5bd:0x508783,-0.6,-0.003,i/2,6.8,0.004,i%2?0.009:0.016);
    }
    for (const z of [-1,1]) {
      for (let i=-8;i<=5;i++) box(null,i%2?0xd9eff1:0x254859,i/2,0.001,1.79*z,0.04,0.02,i%2?0.12:0.2);
      for (const x of [-4.05,2.85]) put(null,cyl,0xffce5f,x,-0.036,z*1.954,0.079,0.032,0.079);
    }
    return ()=>{};
  }
  const faces={1:'右端','-1':'左端',2:'上面','-2':'下面',3:'近侧','-3':'远侧'};
  function paint(run,ship,k) {
    const {target,project,tag,line,circle,arrow,ctx,width,height}=k;
    const {active,readings,face,indicators}=run.preview;
    const {mass,centre,floor,bottom,inside}=readings;
    const {parts}=run.design,[type,i]=active,hits=[];
    function polygon(points,fill,stroke,size=1.8,dash=[]) {
      if (!points.length) return;
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();ctx.fillStyle=fill;ctx.fill();
      ctx.lineWidth=size;ctx.strokeStyle=stroke;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([]);
    }
    const zone=points=>points.map(p=>target(...p));
    function marker(p,label,type,i,color) {
      const [x,y]=I.ui.spread(hits,width,height,...p);
      if (x!==p[0]||y!==p[1]) line(p,[x,y],color,1.35);
      hits.push({x,y,type,i,label,color});
    }
    if (type==='parts') {
      const p=parts[i];
      for (const k of [-3,-2,-1,1,2,3]) {
        polygon(zone(I.fixture.corners(p,k)),'#33eee705','#0a596f9e',1.5,[4,3]);
      }
      const plane=I.fixture.corners(p,face);
      if (plane.length) {
        const points=zone(plane);
        polygon(points,'#ffde5263',ink,3);
        polygon(points,'transparent','#ffd143',1.65);
        const mid=points.reduce(([a,b],[x,y])=>[a+x/points.length,b+y/points.length],[0,0]);
        const [cx,cy]=target(...p.at);
        const theta=Math.atan2(mid[1]-cy,mid[0]-cx);
        const arm=indicators.eyes&&ship.links.length>10?133:65;
        const x=Math.max(44,Math.min(width-44,mid[0]+arm*Math.cos(theta)));
        const y=Math.max(17,Math.min(height-18,mid[1]+48*Math.sin(theta)));
        line(mid,[x,y],ink,1.8);circle(...mid,4,gold,ink);
        tag(x,y,'加在'+faces[face],ink);
      }
    }
    if (type==='axles') {
      const wheels=run.shapes.filter(s=>s.kind==='wheel'&&s.index===i);
      line(target(...wheels[0].at),target(...wheels[1].at),gold,3,[4,3]);
      for (const w of wheels) {
        for (const s of [-1,1]) {
          const points=Array.from({length:36},(_,j)=>{
            const a=j*Math.PI/18;
            return target(w.at[0]+w.size[0]/2*Math.cos(a),w.at[1]+w.size[1]/2*Math.sin(a),w.at[2]+s*w.size[2]/2);
          });
          polygon(points,'#ffdd391c',gold,1.9);
        }
      }
    }
    if (type==='links') {
      const m=ship.links[i];
      line(project(m.left),project(m.right),ink,5);
      line(project(m.left),project(m.right),gold,3);
      for (const p of [m.left,m.right]) circle(...project(p),6,gold);
    }
    for (const [j,f] of ship.fans.entries()) {
      const a=project(f.at),b=project(f.at.clone().addScaledVector(f.dir,0.54+0.021*f.power));
      if (f.power&&Math.hypot(a[0]-b[0],a[1]-b[1])>5) {
        arrow(a,b,ink,5);arrow(a,b,type==='fans'&&i===j?gold:'#71ffce',2.7);
      }
    }
    for (const p of parts) if (p.coil) {
      const [x,y]=target(...p.at);
      circle(x,y,8.8,p.coil.pole>0?'#c84623':'#2553b8',paper);
      ctx.font='bold 15px Arial';ctx.fillStyle=paper;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(p.coil.pole>0?'+':'−',x,y);
    }
    if (indicators.mass&&mass>0) {
      const on=target(centre[0],floor,centre[2]),point=target(...centre);
      const safe=inside?'#007766':'#c74823';
      polygon(zone(bottom),inside?'#14edaf25':'#ef663919',safe,2.1,[5,3]);
      for (const p of bottom) circle(...target(...p),3.6,safe,paper,1.1);
      line(on,point,ink,1.8,[3,3]);circle(...on,5,paper,safe,2);
      circle(...point,9,paper,ink,2);
      for (const a of [0,Math.PI]) {
        ctx.beginPath();ctx.moveTo(...point);ctx.arc(...point,8,a,a+Math.PI/2);ctx.fillStyle=ink;ctx.fill();
      }
      const x=Math.max(32,Math.min(width-32,point[0]-44)),y=Math.max(15,point[1]-43);
      line([x,y],[point[0]-6,point[1]-6],ink,1.3);tag(x,y,'重心',safe);
    }
    if (indicators.eyes||type==='links') {
      for (const m of ship.links) {
        if (!indicators.eyes&&m.id!==i) continue;
        const p=m.left.clone().lerp(m.right,0.5);
        marker(project(p),m.id+1,'links',m.id,teal);
      }
    }
    if (indicators.eyes||type==='fans') {
      for (const [j,f] of ship.fans.entries()) marker(project(f.at),'F'+(j+1),'fans',j,'#964021');
    }
    for (const {x,y,type,i,label,color} of hits) {
      const selected=active[0]===type&&active[1]===i;
      circle(x,y,selected?11:9,selected?gold:color,selected?ink:paper,1.8);
      ctx.fillStyle=selected?ink:paper;
      ctx.font='bold 11px Arial';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(label,x,y+0.4);
    }
    return hits;
  }

  let box,view,select;
  function open(parent,fn) {
    select=fn;
    if (!box) {
      box=el('div','worktop');
      const model=el('canvas'),labels=el('canvas');
      model.id='prototype';labels.id='labels3d';
      model.setAttribute('aria-label','立体装配图。拖动旋转，滚轮缩放，点选梁的加装面或车轮');
      box.append(model,labels);
      view=I.view(model,labels,0,(event,target)=>{if (event==='pick') select?.(target)});
    }
    parent.append(box);box.hidden=false;
  }
  function update(d,active,face,indicators,reset=false) {
    const run=I.fixture.preview(d,active,face,indicators);
    view.load(run,reset);view.draw();
    const r=run.preview.readings;
    const show=n=>(Math.abs(n)<0.005?0:n).toFixed(2);
    const net=n=>(n>=0.005?'+':'')+show(n);
    if (indicators.mass) {
      const note=r.inside?'投影在支撑面内':r.bottom.length<3?'最低点共线':'投影在支撑面外';
      $('reading3d').textContent='重心 XYZ　'+r.centre.map(show).join('　')+'　·　'+note+
        '　·　水中余量 '+net(r.water)+'　·　竖直余量 '+net(r.air);
      $('reading3d').classList.toggle('offBalance',!r.inside);
    } else {
      const thin=active[0]==='parts'&&!I.fixture.corners(d.parts[active[1]],face).length;
      $('reading3d').textContent=thin?'斜面这一侧没有完整的贴合面，点选梁的厚端、底部或侧面。':
        '向上拖可看底面，点梁面选加装方向。勾选挂点可点接头与风扇。移动零件用侧视或俯视。';
      $('reading3d').classList.toggle('offBalance',thin);
    }
  }
  function close() {
    select=null;
    if (box) {box.hidden=true;box.remove();view.clear()}
  }
  I.worktop={floor,paint,open,update,close};
})();
