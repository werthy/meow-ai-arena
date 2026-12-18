(function(){
  'use strict';
  const navy=0x183951,teal=0x027873,gold=0xffb71a,red=0xe34d32,
    cream=0xffedc8,ivory=0xfff9eb,rust=0x994c36;
  function neighborhood(a,site){
    const {box,sign,node,cube,tube,leaf}=a,{s}=site;
    const town=node(),back=[];
    const rect=(...args)=>box(town,...args);
    rect(0,-2.42,-42,148,4.7,84,0x82ac83);
    rect(0,-.14,-10.6,38,.25,21.2,0xc7b49e);
    for(let i=-9;i<=9;i++)for(let j=0;j<10;j++)
      rect(2*i,-.069,-1-j*2,1.97,.136,1.97,Math.abs(2*i+j)%7===1?0xd5c2a6:0xe0ceb1);
    for(let i=-30;i<=30;i++){
      rect(i*2,-2.2,-.62,1.97,4.34,1.24,0x758795);
      rect(i*2,-1.25,-.15,1.94,2.45,.3,0xb4b4aa);
      rect(i*2,.022,-.21,1.93,.06,.4,i%2?gold:navy);
      if(Math.abs(i)>=5){
        rect(i*2,.29,-.69,.45,.58,.45,navy,tube);
        rect(i*2,.57,-.69,.64,.16,.64,0xff9b18,tube);
      }
    }
    for(const side of [-1,1]){
      const x=side*16.3;
      for(let k=0;k<3;k++){
        const container=node(town);container.position.set(x,1.14+(k===2?2.31:0),-3.7-(k===1?5:0));
        const c=[teal,0xf0a12f,red][side>0?k:2-k];
        box(container,0,0,0,2.4,2.27,4.83,c);
        for(let j=-3;j<=3;j++)box(container,j*.286,0,2.44,.063,1.98,.1,rust);
        for(let j=-6;j<=6;j++)box(container,-side*1.2,0,j*.34,.12,2.1,.08,c);
        for(const d of [-1,1])box(container,1.09*d,0,2.45,.09,2.25,.13,cream);
      }
      for(let j=-2;j<=2;j++){
        rect(side*10.9+j,0,-1.4,.11,.05,1,cream);
        rect(side*13,-.03,-12.2+j*1.4,3.4,.1,.12,cream);
      }
    }
    rect(0,-.06,-23.5,130,.1,5.6,0x536779);
    for(let j=-16;j<16;j++)rect(3*j,-.006,-23.5,1.4,.017,.16,cream);
    for(let j=-4;j<5;j++)rect(7.5,.013,-23.5+j*.58,2.6,.05,.32,ivory);
    function tree(x,z,sz){
      rect(x,1.2,z,.33,2.37,.32,rust,tube);
      rect(x,2.1,z,sz*.88,sz,sz*.85,0x227357,leaf);
      rect(x+.11,2.8,z,sz*.77,sz*.71,sz*.8,0x66ac52,leaf);
      rect(x-.17,3.3,z+.2,sz*.45,sz*.43,sz*.4,0x9abf49,leaf);
    }
    for(let i=-11;i<=11;i++)if(i%5!==0)tree(i*3.7,-19.5+.4*Math.sin(i),2.75+.5*Math.cos(i));
    for(let i=1;i<7;i++)for(const side of [-1,1])tree(side*(19.6+i%2),-i*2.93,2.32+i%3*.28);
    for(let i=-9;i<=9;i++){
      rect(i*2-.4,.47,-18,2.2,1.1,1.15,i%3?0x5e9952:0x437d58,leaf);
    }
    // Quay markings are painted on the ground, including the optional building permit.
    if(s.lot){
      const {width:w,depth:d}=Port.foundation;
      rect(0,.005,s.z,w,.017,d,0x268f86);
      for(const dir of [-1,1]){
        rect(dir*w/2,.021,s.z,.12,.019,d+.18,ivory);
        rect(0,.021,s.z+dir*d/2,w+.18,.019,.12,ivory);
        for(const k of [-1,1]){
          const x=dir*w/2,z=s.z+k*d/2;
          rect(x,.036,z,1.86,.017,.38,gold);
          rect(x,.037,z,.38,.019,1.52,gold);
        }
      }
    }
    // Two low warehouses, a line of shop houses and a distant skyline.
    for(const side of [-1,1]){
      const p=node();p.position.set(side*21.8,0,-5.8);
      back.push(p);
      box(p,0,3.18,0,5.6,6.36,9.12,0xb3b9b4);
      box(p,0,6.42,0,6,.32,9.44,0x315775);
      for(let k=-2;k<=2;k++){
        box(p,-side*2.83,4.8,k*1.62,.14,1.06,1.38,0x6490ab);
        box(p,-side*2.83,2,k*1.62,.16,3.74,1.38,teal);
      }
    }
    const colors=[0xd98669,0x81a5a3,0xe5b461,0xabc1bd,0x6a909e,0xdea180];
    for(let i=-8;i<=8;i++)for(let j=0;j<3;j++){
      const p=node(),k=Math.abs(i*7+j*9),h=6+k%8+3*j;
      p.position.set(i*7.88+(j%2)*2,0,-30-9.2*j);
      back.push(p);
      box(p,0,h/2,0,7.12,h,7.3,colors[k%6]);
      box(p,0,h,0,7.42,.37,7.6,cream);
      box(p,0,h+.24,0,6.9,.18,7.09,0x819197);
      box(p,1.25,h+.86,-.5,2.2,1.35,1.82,0xc6ccbf);
      for(let b=1;b<h-1;b+=2.44){
        box(p,0,b,3.68,6.12,1.26,.15,0x5e8597);
        if(j===0)for(let d=-1;d<=1;d++)box(p,1.47*d,b,3.81,.145,1.37,.22,cream);
        box(p,0,b-.66,3.78,6.4,.12,.47,0xe6dcc2);
      }
    }
    return yaw=>{
      for(const p of back)p.scale.setScalar(p.position.x*Math.sin(yaw)+p.position.z*Math.cos(yaw)>11?0:1);
    };
  }
  function barge(a,p,boat,num,dual){
    const {box,tube,sign}=a,w=boat.w,d=Port.hull.d,trim=num?0xb34425:0x046c79;
    box(p,0,-.93,0,w-.13,1.97,d-.13,navy);
    box(p,0,-1.31,0,w-.03,.4,d-.04,red);
    box(p,0,.096,0,w,.207,d,0xecbb78);
    for(let j=-4;j<=4;j++)box(p,0,.2,j,w-.45,.012,.043,0xb38553);
    for(const {size,offset} of Port.boatBlocks(w).slice(1)){
      box(p,...offset,...size,trim);
      box(p,offset[0],offset[1]+size[1]/2,offset[2],size[0]+.04,.095,size[2]+.045,ivory);
    }
    for(const dir of [-1,1]){
      for(const k of [-1,1]){
        const x=dir*(w/2-.18),z=k*(d/2-.19);
        box(p,x,1.05,z,.31,1.73,.32,navy);
        box(p,x,1.96,z,.27,.27,.27,dir>0?0xf9593b:0x57eab3,tube);
      }
      box(p,dir*w/2,.013,0,.096,.062,d-.15,cream);
      for(let j=-3;j<=3;j++)box(p,dir*w/2,.74,j*1.32,.21,1.68,.14,navy);
      box(p,dir*(w/2+.07),.38,0,.11,2.81,.28,gold);
    }
    for(let j=-Math.floor(w/2)+1;j<w/2;j++)box(p,j,.55,d/2,.137,2.12,.16,0x163b51);
    box(p,0,.57,d/2+.093,4.82,1.37,.084,navy);
    sign(p,dual?'M E O W    /   '+(num?'02':'01'):'M E O W   E X P R E S S',0,.57,d/2+.146,4.7,1.18,'#173649','#fff7dc');
    for(const dir of [-1,1])for(let j=2.95;j<w/2-.2;j+=.95)box(p,dir*j,1.02,d/2+.11,.53,.24,.14,gold);
    // Waterline rubbers and bow cleats.
    for(const k of [-1,1]){
      const x=k*(w/2-.69);
      box(p,x,1.86,d/2-.14,.26,.38,.26,gold,tube);
      box(p,x,.29,d/2+.145,.62,.75,.18,navy);
    }
  }
  function part(a,parent,p){
    const box=(...args)=>a.box(parent,...args),sign=(...args)=>a.sign(parent,...args);
    YardArt.drawPart({...a,box,sign},p);
  }
  Object.assign(Port,{neighborhood,barge,part});
})();
