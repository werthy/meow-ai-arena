// Studio prototypes 014–016. Positions in toy units, times in seconds.
(function(){
  'use strict';
  const hz=90,end=15,handoff=8;
  const lots=[
    {id:14,title:'最后的空地',target:70,goal:'把七成楼料送进绿色折角，堆高不超过黄线。',z:-3.5,floors:4,shopZ:-3.6},
    {id:15,title:'新楼来了',target:100,goal:'8 秒后新楼下放，底座要贴合四角。',z:0,floors:4,shopZ:0},
    {id:16,title:'河岸百货',target:60,goal:'8 秒后开船，过线时船上要有六成楼料。',z:-3,floors:4,shopZ:-5}
  ];
  const zones=[[-6,6,0,10],[6,11,5,10]];
  const yellow=3.5,building=[6.6,5.6,5.1],lift=15;
  const hull={z:5.6,y:-1.48,w:13,d:9.6,finish:10};
  const clamp=x=>Math.max(0,Math.min(1,x)),round=x=>Math.round(100*x)/100;
  const axes=q=>{
    const {x,y,z,w}=q;
    return [[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
      [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
      [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]];
  };
  function rotation(d){
    const a=(d.yaw||0)*Math.PI/360,b=(d.pitch||0)*Math.PI/360;
    return {x:Math.cos(a)*Math.sin(b),y:Math.sin(a)*Math.cos(b),
      z:-Math.sin(a)*Math.sin(b),w:Math.cos(a)*Math.cos(b)};
  }
  function rigPose(d,t){
    const [x,y,z]=Tour.point(d.path,t),q=rotation(d);
    return [x,y,z,q.x,q.y,q.z,q.w];
  }
  function describe(level){
    const lot=lots[level];
    if(!lot)throw Error('未知地块');
    const target=Tour.layout({wings:[{x:0,z:lot.z,floors:lot.floors,cap:0}]});
    const shops=Fairground.build({mode:'gallery',floors:3,x:0,z:0,cap:0})
      .filter(p=>p.shop!=null).map(p=>({...p,z:p.z+lot.shopZ}));
    return {lot,parts:target.concat(shops),count:target.length};
  }
  function validate(plan){
    const {devices,pulse}=plan;
    if(!Array.isArray(devices)||devices.length>8)throw Error('最多 8 台设备');
    let cost=0;
    if(pulse){
      if(![1,2,3].includes(pulse.level)||!Number.isFinite(pulse.at)||pulse.at<1||pulse.at>handoff)
        throw Error('翻转档位 1–3，时刻 1–8 秒');
      cost+=100+50*pulse.level;
    }
    for(const d of devices){
      if(!['plate','rail','pad'].includes(d.kind))throw Error('类型限 plate / rail / pad');
      if(!Array.isArray(d.size)||d.size.length!==3||!d.size.every(n=>Number.isFinite(n)&&n>=.2&&n<=15))
        throw Error('长、高、深均为 0.2–15 格');
      if(!Array.isArray(d.path)||!d.path.length||d.path.length>24)throw Error('每台设备需要 1–24 个路径点');
      for(const a of [d.pitch??0,d.yaw??0])if(!Number.isFinite(a)||Math.abs(a)>180)throw Error('角度限 ±180°');
      let distance=0;
      const halfH=axes(rotation(d))[1].reduce((s,n,i)=>s+Math.abs(n)*d.size[i]/2,0);
      d.path.forEach((p,i)=>{
        if(!Array.isArray(p)||p.length!==4||!p.every(Number.isFinite))throw Error('路径格式为 [秒,x,y,z]');
        const [t,x,y,z]=p;
        if(t<0||t>handoff||Math.max(Math.abs(x),Math.abs(z))>22||y<halfH-.00001||y>22)
          throw Error('路径超界，检查高度或时间');
        if(i){
          const [u,a,b,c]=d.path[i-1],ds=Math.hypot(x-a,y-b,z-c);
          if(t<=u||ds>(t-u)*14+1e-6)throw Error('路径时间必须递增，限速 14 格/秒');
          distance+=ds;
        }
      });
      const [w,h,l]=d.size;
      cost+=Math.ceil((d.kind==='pad'?36:22)+distance*2+(w*h+h*l+l*w)*.8);
    }
    return cost;
  }
  const tilt=([,,,x,,z])=>Math.acos(Math.max(-1,1-2*(x*x+z*z)))*180/Math.PI;
  // Hull-local coordinates by inverse rigid transform, including heel and trim.
  function local(p,boat){
    const [x,y,z,a,b,c,w]=boat;
    const r=axes({x:a,y:b,z:c,w});
    return r[0].map((n,i)=>n*(p[0]-x)+r[1][i]*(p[1]-y)+r[2][i]*(p[2]-z));
  }
  function onboard(p,boat){
    const [x,y,z]=local(p,boat);
    return Math.abs(x)<hull.w/2-.12&&Math.abs(z)<hull.d/2-.12&&y>=.16&&y<=4.8;
  }
  function inZone(p,pose){
    const [x,,z]=pose;
    return zones.some(([a,b,c,d])=>x>=a&&x<=b&&z>=c&&z<=d)
      &&FairJudge.bounds(p,pose).top<=yellow;
  }
  globalThis.Yard={hz,end,handoff,lots,zones,yellow,hull,building,lift,clamp,round,axes,
    rotation,rigPose,describe,validate,inZone,onboard,tilt};
})();
