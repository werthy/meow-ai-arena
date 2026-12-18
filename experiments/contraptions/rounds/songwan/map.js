(function(){
  'use strict';
  const land=Bay.map;
  const white='#fff9df',orange='#d04a26',sea='#a5d8df',teal='#007876',ink='#153945';
  const point=(g,x,y,r,c,border=white)=>{
    g.beginPath();g.arc(x,y,r,0,2*Math.PI);
    g.fillStyle=c;g.fill();g.strokeStyle=border;g.lineWidth=r*.38;g.stroke();
  };
  const line=(g,pts,c,w,dash=[])=>{
    if(pts.length<2)return;
    g.beginPath();
    for(const [x,y] of pts)g.lineTo(x,y);
    g.setLineDash(dash);g.lineCap='round';g.lineJoin='round';g.strokeStyle=c;g.lineWidth=w;g.stroke();g.setLineDash([]);
  };
  function routeMap(view,mini,overlay){
    let run,end,xy;
    const base=document.createElement('canvas');
    base.width=mini.width;base.height=mini.height;
    const W=mini.width,H=mini.height,back=base.getContext('2d');
    const small=mini.getContext('2d'),wide=overlay.getContext('2d');
    function load(r){
      run=r;
      end=r.task==='timber'?[84,0]:[16,0];
      const [cx,cz,scale]=r.task==='timber'?[51,-27,3.03]:r.task==='bell'?[40,0,4.48]:[-1,0,1.92];
      xy=(x,z)=>[W/2+(x-cx)*scale,H/2+(z-cz)*scale];
      back.fillStyle=sea;back.fillRect(0,0,W,H);
      for(let z=-88;z<88;z++)for(let x=-112;x<112;x++){
        const y=land.ground(x,z);
        if(y<land.sea)continue;
        back.fillStyle=y<0?'#e6cc9b':y>10?'#88b382':y>5?'#a4c787':'#ccda9b';
        back.fillRect(...xy(x,z),scale+0.6,scale+0.6);
      }
      for(const road of land.roads)line(back,road.line.map(v=>xy(...v)),'#ffebbf',scale*road.width*.75);
      for(const b of land.blocks){
        if(b.kind==='gate')continue;
        if(b.kind==='tree'){back.fillStyle='#679c61';back.fillRect(...xy(b.x,b.z),3,3);continue}
        back.fillStyle=b.kind==='wall'||b.kind==='watch'?'#778889':b.kind==='pier'?'#d9a662':'#c8855e';
        back.fillRect(...xy(b.x-b.w/2,b.z-b.d/2),b.w*scale,b.d*scale);
      }
      back.fillStyle='#183c42';back.font='bold 21px system-ui';back.fillText('N',14,29);
    }
    // Draw each physical log axis through closed compartments. The local z
    // direction is taken from the recorded quaternion, including roll and tilt.
    function cargo(tick){
      const colors=['#f24c25','#009f99','#ffb11d'];
      let i=0;
      for(const o of run.shapes)if(o.kind==='log'){
        const j=tick*run.stride+7*o.id;
        const [u,v,w,x,y,z,r]=run.frames.subarray(j,j+7);
        const a=2*(x*z+r*y),b=2*(y*z-r*x),c=1-2*(x*x+y*y);
        const pts=[-1,1].map(s=>view.project(u+s*a,v+s*b,w+s*c));
        const color=colors[i++];
        if(pts.some(p=>Math.abs(p[2])>1))continue;
        const size=Math.min(25,Math.max(5,0.30/view.unitsPerPixel));
        line(wide,pts,ink,size+3);line(wide,pts,white,size+1);
        line(wide,pts,color,size*0.77);
        point(wide,pts[0][0],pts[0][1],size*0.4,color);
      }
    }
    function draw(tick,highlight){
      const path=[...run.entry.route,end];
      const first=Bay.point(run,0);
      const here=Bay.point(run,tick);
      const track=[];
      for(let i=0;i<tick;i+=Math.max(1,Math.floor(tick/300)))track.push(Bay.point(run,i));
      track.push(here);
      small.drawImage(base,0,0);
      const trace=track.map(([x,,z])=>xy(x,z));
      const route=[[first[0],first[2]],...path];
      line(small,route.map(p=>xy(...p)),ink,2,[5,7]);
      line(small,trace,white,8);line(small,trace,teal,4);
      point(small,...xy(first[0],first[2]),6,teal);
      point(small,...xy(...end),9,orange);
      point(small,...xy(here[0],here[2]),7,ink);
      const w=overlay.clientWidth,h=overlay.clientHeight,dpr=Math.min(2,devicePixelRatio||1);
      if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){
        overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);
      }
      wide.setTransform(dpr,0,0,dpr,0,0);wide.clearRect(0,0,w,h);
      if(view.mode!=='overview'){
        if(highlight&&run.task==='timber')cargo(tick);
        return;
      }
      const proj=(x,z)=>view.project(x,Math.max(0,land.ground(x,z))+0.5,z);
      const loc=track.map(v=>view.project(...v));
      line(wide,route.map(p=>proj(...p)),ink,1.6,[5,6]);
      line(wide,loc,white,6);line(wide,loc,teal,3);
      for(const [x,z] of run.entry.route)point(wide,...proj(x,z).slice(0,2),3,ink);
      point(wide,...proj(...end).slice(0,2),7,orange);
      if(run.task==='timber')for(const o of run.shapes.filter(o=>o.kind==='log')){
        const v=Bay.point(run,tick,o.id);
        point(wide,...view.project(...v).slice(0,2),4,'#c46a19');
      }
      point(wide,...loc.at(-1).slice(0,2),6,ink);
    }
    return {load,draw};
  }
  Bay.routeMap=routeMap;
})();
