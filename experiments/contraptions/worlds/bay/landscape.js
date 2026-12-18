// The plan and the diorama share a painted ground and a triangulation.
(function(){
  'use strict';
  const M=Bay.map,T=StreetKit,W=M.east-M.west,H=M.south-M.north;
  function tile(scale){
    const c=document.createElement('canvas');
    c.width=W*scale;c.height=H*scale;
    const g=c.getContext('2d');
    g.setTransform(scale,0,0,scale,-M.west*scale,-M.north*scale);
    return g;
  }
  function rng(n){
    return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  }
  function dot(g,x,z,r,color,b=r,angle=0){
    g.beginPath();g.ellipse(x,z,r,b,angle,0,Math.PI*2);
    g.fillStyle=color;g.fill();
  }
  function paint(){
    const g=tile(14),r=rng(9204);
    g.fillStyle='#acd966';g.fillRect(M.west,M.north,W,H);
    // Green meadows, warm bare ridges and pale beaches. Sand follows elevation.
    for(let z=M.north;z<M.south;z+=1)for(let x=M.west;x<M.east;x+=1){
      const y=M.ground(x+0.5,z+0.5);
      const slope=Math.hypot(M.ground(x+1,z)-M.ground(x,z),M.ground(x,z+1)-M.ground(x,z));
      const light=3*Math.sin(x/9+z/6)+4*Math.cos(z/11-x/15);
      const c=y<-1.72?'#ffe2a0':y<-0.46?'#e6da8a':slope>1.5?'#b9b790':slope>1.05?'#acbb79':
        'hsl('+(81+9*Math.sin(z/16+x/14))+',53%,'+(60+light-0.3*y)+'%)';
      dot(g,x,z,1.35+r()*0.7,c);
    }
    for(let i=0;i<9000;i++){
      const x=M.west+r()*W,z=M.north+r()*H;
      dot(g,x,z,0.18+r()*0.95,i%2?'#f7fc9030':'#508e4a1a',0.08+r()*0.4,r()*2);
    }
    for(const [i,[x,z,w,d]] of M.fields.entries()){
      g.save();g.translate(x,z);if(i%3===1)g.scale(-1,1);
      g.fillStyle=i%3===1?'#93bc49':'#e3ad4b';g.fillRect(-w/2,-d/2,w,d);
      for(let a=-w/2;a<w/2-0.9;a+=1.16){
        g.fillStyle=i%3===1?'#bfdd5b':'#ffda67';g.fillRect(a+0.24,-d/2+0.4,0.87,d-0.8);
        g.fillStyle=i%3===1?'#d4eb7e':'#fff099';g.fillRect(a+0.24,-d/2+0.4,0.23,d-0.8);
      }
      g.restore();
    }
    g.fillStyle='#cfca94';g.fillRect(-6,-23,50,46);
    for(const {x,z,w,d,kind} of M.blocks)if(['keep','house','stall'].includes(kind)){
      g.fillStyle=kind==='house'?'#e4c284':'#dbb77c';g.fillRect(x-w/2-0.9,z-d/2-0.85,w+1.8,d+1.7);
    }
    dot(g,M.places.mill.x,0,10.6,'#eac898');
    g.lineJoin='round';g.lineCap='round';
    for(const [extra,color] of [[0.62,'#c39358'],[0,'#ebc681'],[-1,'#ffdf9f']])for(const {line,width} of M.roads){
      g.beginPath();
      for(const [a,b] of line)g.lineTo(a,b);
      g.lineWidth=width+extra;g.strokeStyle=color;g.stroke();
    }
    // Two worn tracks, cobbles and a circular town square.
    for(const {line,width} of M.roads)for(let i=1;i<line.length;i++){
      const [a,b]=line[i-1],[x,z]=line[i],distance=Math.hypot(x-a,z-b);
      g.save();g.translate(a,b);g.rotate(Math.atan2(z-b,x-a));
      for(const side of [-1,1]){
        g.fillStyle='#d3a86963';g.fillRect(0,side*1.1-0.19,distance,0.38);
        for(let t=0;t<distance;t+=0.88){
          const sz=r()*0.37+0.21;
          g.fillStyle=t%2<1?'#e3b574bb':'#fff1b9';
          g.fillRect(t,side*(0.3+r()*(width/2-0.41)),sz*1.5,sz*0.49);
        }
      }
      g.restore();
    }
    for(const [radius,color] of [[9.4,'#ad7859'],[9.1,'#fff1be'],[8.65,'#e3b888'],[8.38,'#f5d59e'],[4,'#dbb780'],[3.7,'#efd3a2']])
      dot(g,16,0,radius,color);
    for(let i=0;i<32;i++){
      g.save();g.translate(16,0);g.rotate(i*Math.PI/16);g.fillStyle='#e5bd84';
      g.fillRect(6.6,-0.1,1.7,0.16);g.restore();
    }
    for(const b of M.blocks)if(b.kind==='tree'){
      dot(g,b.x,b.z,2.05,'#56803726');dot(g,b.x,b.z,1.18,'#4d803944');
    }
    return g.canvas;
  }
  function bird(land){
    const g=tile(4);
    g.fillStyle='#82d6dd';g.fillRect(M.west,M.north,W,H);
    g.drawImage(land,M.west,M.north,W,H);
    for(let z=M.north;z<M.south;z++)for(let x=M.west;x<M.east;x++){
      const a=M.ground(x,z),b=M.ground(x+1,z+1);
      if(a<M.sea)g.fillStyle=a<M.sea-2?'#66c4da':'#92e0df';
      else g.fillStyle=b<a?'rgba(47,83,60,'+Math.min(0.36,(a-b)*0.21)+')':
        'rgba(255,239,194,'+Math.min(0.31,(b-a)*0.21)+')';
      g.fillRect(x,z,1,1);
    }
    for(const b of M.blocks){
      const {x,z,d,w}=b;
      if(b.kind==='tree'){dot(g,x,z,1.68,b.style===1?'#437d60':'#37705a');continue}
      if(b.kind==='gate')continue;
      g.fillStyle='#6c5b4d88';g.fillRect(x-w/2+0.6,z-d/2+0.9,w,d);
      g.fillStyle=b.kind==='house'?'#be5339':b.kind==='pier'?'#bd8253':'#305374';
      g.fillRect(x-w/2,z-d/2,w,d);
    }
    return g.canvas;
  }
  function landscape(scene){
    const land=paint(),tex=new T.CanvasTexture(land);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    const geo=new T.PlaneGeometry(W,H,M.cols-1,M.rows-1);
    geo.attributes.position.array.set(M.points);
    geo.computeVertexNormals();
    const turf=new T.Mesh(geo,new T.MeshStandardMaterial({map:tex,roughness:1,flatShading:true}));
    turf.receiveShadow=true;scene.add(turf);
    function sea(y,color,size=720){
      const patch=new T.Mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({color}));
      patch.rotation.x=-Math.PI/2;patch.position.y=y;
      scene.add(patch);return patch;
    }
    sea(M.sea,0x62c2d1);
    // Low-poly ripples on open water, kept away from the roadway.
    const g=tile(5),r=rng(339);
    for(let i=0;i<2400;i++){
      const x=r()*W+M.west,z=r()*H+M.north;
      if(M.ground(x,z)<M.sea){
        g.fillStyle=i%3?'#d2ffff6e':'#2398bc55';g.fillRect(x,z,0.55+2*r(),0.2+r()*0.24);
      }
    }
    for(let z=M.north;z<M.south;z+=0.5)for(let x=M.west;x<M.east;x+=0.5){
      const h=M.ground(x,z);
      if(h<M.sea-2.6||h>M.sea)continue;
      g.fillStyle=h>M.sea-0.37?'#ecffebdc':h>M.sea-1.5?'#aef9df9c':'#65e4dc75';
      g.fillRect(x,z,0.65,0.65);
    }
    const surf=new T.CanvasTexture(g.canvas);surf.colorSpace=T.SRGBColorSpace;
    const waves=new T.Mesh(new T.PlaneGeometry(W,H),new T.MeshBasicMaterial({map:surf,transparent:true,depthWrite:false}));
    waves.rotation.x=-Math.PI/2;waves.position.y=M.sea+0.035;scene.add(waves);
    return bird(land);
  }
  Object.assign(Bay,{landscape,rng});
})();
