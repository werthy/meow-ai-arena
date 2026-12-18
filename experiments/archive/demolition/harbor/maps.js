// Distances in toy grid units. The quay edge is z = 0, positive z points out to sea.
(function(){
  'use strict';
  const hz=90, depart=10, end=17, finish=19, berth=5.65;
  const maps=[
    {id:'pier',name:'临水码头',z:-3.6,floors:4,boats:[{x:0,w:12}],wave:1.5},
    {id:'yard',name:'旧仓库',z:-10.6,floors:4,boats:[{x:0,w:12}],wave:1.5,lot:true},
    {id:'bend',name:'斜角泊位',z:-8.6,floors:4,boats:[{x:6.8,w:11}],wave:1.6},
    {id:'skiff',name:'小船大浪',z:-5.2,floors:4,boats:[{x:0,w:8.6}],wave:4.5},
    {id:'twins',name:'双船渡口',z:-7.6,floors:4,boats:[{x:-4.65,w:8.2},{x:4.65,w:8.2}],wave:1.8}
  ];
  const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
  const round=x=>Math.round(100*x)/100;
  const target=60,splitMin=15,foundation={width:5.2,depth:3.6,height:22};
  function describe(s){
    const target=Tour.layout({wings:[{x:0,z:s.z,floors:s.floors,cap:0}]});
    const shops=Fairground.build({mode:'gallery',floors:3,x:0,z:0,cap:0})
      .filter(p=>p.shop!=null).map(p=>({...p,z:p.z+Math.min(-5,s.z)}));
    const masses=target.map(FairJudge.mass);
    return {s,parts:target.concat(shops),count:target.length,masses,total:masses.reduce((a,b)=>a+b)};
  }
  // The same travelling wave profile drives both the visible sea and the four floats.
  function swell(s,t,x,z){
    const time=t-depart;
    if(time<=0||!s.wave)return 0;
    const u=z-24+3.7*time+(s.slant??.52)*x;
    return s.wave*clamp(time/1.5)*(Math.exp(-u*u/8)-.55*Math.exp(-((u-4.7)**2)/8)+.52*Math.exp(-((u-10)**2)/9));
  }
  // Axis-locked canal navigation permits roll, pitch and heave.
  const hull={y:-1.4,d:9.6,lip:1.52,low:.62,deck:.2};
  const axes=([,,,x,y,z,w])=>[
    [1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],
    [2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],
    [2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]
  ];
  function local(p,b,r=axes(b)){
    const x=p[0]-b[0],y=p[1]-b[1],z=p[2]-b[2];
    return r[0].map((c,i)=>c*x+r[1][i]*y+r[2][i]*z);
  }
  const tilt=p=>Math.acos(clamp(axes(p)[1][1],-1,1))*180/Math.PI;
  globalThis.Port={maps,hz,depart,end,finish,berth,clamp,round,target,splitMin,foundation,describe,swell,hull,axes,local,tilt};
})();
