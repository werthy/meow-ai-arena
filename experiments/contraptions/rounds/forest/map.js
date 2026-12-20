(function(){
  'use strict';
  function overview(canvas,land,seek){
    const ctx=canvas.getContext('2d'),M=Bay.map;
    const W=660,H=500,left=5,top=-68,scale=6.16;
    const X=x=>(x-left)*scale,Y=z=>(z-top)*scale;
    canvas.width=W;canvas.height=H;
    const paper='#fff8df',ink='#153e35';
    let run,shown;
    function dot(x,y,r,color,border=ink){
      ctx.fillStyle=color;ctx.strokeStyle=border;ctx.lineWidth=2.8;
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.stroke();
    }
    function label(text,x,y){
      ctx.font='bold 25px "Microsoft YaHei", sans-serif';
      ctx.strokeStyle=paper;ctx.fillStyle=ink;
      ctx.lineWidth=6;ctx.strokeText(text,x,y);ctx.fillText(text,x,y);
    }
    function position(t){
      const i=t*run.stride;
      return [X(run.frames[i]),Y(run.frames[i+2])];
    }
    function trail(a,b,color){
      if(a>=b)return;
      ctx.beginPath();ctx.moveTo(...position(a));
      for(let i=a+5;i<b;i+=5)ctx.lineTo(...position(i));
      ctx.lineTo(...position(b));
      ctx.strokeStyle=paper;ctx.lineWidth=11;ctx.stroke();
      ctx.strokeStyle=color;ctx.lineWidth=6;ctx.stroke();
    }
    function draw(r,t){
      run=r;shown=t;
      const c=r.scenario,m=r.meters[t],u=X(c.startX),v=Y(c.startZ),z=Y(c.berth);
      ctx.lineCap='round';ctx.lineJoin='round';
      const sx=land.width/(M.east-M.west),sy=land.height/(M.south-M.north);
      ctx.drawImage(land,(left-M.west)*sx,(top-M.north)*sy,W/scale*sx,H/scale*sy,0,0,W,H);
      for(const tree of Bay.forest.trees)dot(X(tree.x),Y(tree.z),7,'#2f7151','#27553a');
      ctx.beginPath();ctx.arc(u,v,scale*5,0,Math.PI*2);
      ctx.strokeStyle=paper;ctx.lineWidth=4;ctx.setLineDash([8,6]);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle=ink;ctx.fillRect(X(95.1),z-22,72,44);
      ctx.fillStyle='#efc27c';ctx.fillRect(X(95.1),z-17,59,34);
      ctx.fillStyle=paper;ctx.fillRect(X(105.1),z-10,9,20);
      label('林场',u-21,v-43);label('东港',X(92),z-35);
      if(r.design){
        const pivot=Math.ceil((r.result.marks[3]??Infinity)/3);
        trail(0,Math.min(t,pivot),'#007b73');trail(pivot,t,'#d45125');
      }
      const [px,py]=r.design?position(t):[u,v];
      const lx=X(m.logX??c.treeX),ly=Y(m.logZ??c.treeZ);
      ctx.save();ctx.translate(px,py);ctx.rotate(m.heading??c.heading*Math.PI/180);
      ctx.fillStyle=ink;ctx.strokeStyle=paper;ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-11,-12);ctx.lineTo(-6,0);ctx.lineTo(-11,12);
      ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
      dot(lx,ly,8,'#ffc032','#774116');
    }
    canvas.addEventListener('click',e=>{
      if(!run?.design)return;
      const box=canvas.getBoundingClientRect(),x=(e.clientX-box.left)*W/box.width,y=(e.clientY-box.top)*H/box.height;
      let time=-1,near=36;
      const end=Math.ceil((run.result.step??Infinity)/3);
      for(let i=0;i<=Math.min(shown,end,run.ticks);i+=3){
        const [u,v]=position(i),distance=Math.hypot(u-x,v-y);
        if(distance<near){near=distance;time=i}
      }
      if(time>=0)seek(time);
    });
    return draw;
  }
  Bay.forestOverview=overview;
})();
