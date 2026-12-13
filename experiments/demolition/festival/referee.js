(function(){
  const clamp=x=>Math.min(1,Math.max(0,x)),round=x=>Math.round(100*x)/100;
  // Exact support distances for boxes, balls, cylinders and the loft's overhang.
  function bounds(p,[x,y,z,a,b,c,q]){
    const rows=[[1-2*(b*b+c*c),2*(a*b-c*q),2*(a*c+b*q)],
      [2*(a*b+c*q),1-2*(a*a+c*c),2*(b*c-a*q)],
      [2*(a*c-b*q),2*(b*c+a*q),1-2*(a*a+b*b)]];
    function span(i,w=p.w,h=p.h,d=p.d){
      const [u,v,t]=rows[i];
      if(p.shape==='ball')return w/2;
      if(p.shape==='cylinder')return (Math.hypot(u,t)*w+Math.abs(v)*h)/2;
      return (Math.abs(u)*w+Math.abs(v)*h+Math.abs(t)*d)/2;
    }
    let top=y+span(1),reach=Math.max(Math.abs(x)+span(0),Math.abs(z)+span(2));
    if(p.kind==='loft'){
      top=Math.max(top,y+.98*rows[1][1]+span(1,4.2,.26,3));
      reach=Math.max(reach,Math.abs(x+.98*rows[0][1])+span(0,4.2,.26,3),
        Math.abs(z+.98*rows[2][1])+span(2,4.2,.26,3));
    }
    return {top,reach};
  }
  function mass(p){
    const volume=p.shape==='ball'?Math.PI*p.w**3/6:p.shape==='cylinder'?Math.PI*p.w**2*p.h/4:p.w*p.h*p.d;
    return (volume+(p.kind==='loft'?4.2*.26*3:0))*(p.density??1);
  }
  function score(pieces,poses,price,damage,unstable=[]){
    let total=0,initial=0,standing=0,lost=0,highest=0;
    const outside=[],above=[];
    pieces.forEach((p,i)=>{
      if(p.group)return;
      const m=mass(p),{top,reach}=bounds(p,poses[i]);
      highest=Math.max(highest,top);
      total+=m;
      initial+=m*clamp(bounds(p,[p.x,p.y,p.z,0,0,0,1]).top-3);
      standing+=m*(unstable[i]?1:clamp(top-3));
      lost+=m*clamp(reach-8);
      if(top>3||unstable[i])above.push(i);
      if(reach>8)outside.push(i);
    });
    const progress=clamp(1-standing/initial);
    const done=progress<.005?0:progress;
    const inside=clamp(1-lost/total);
    const safe=clamp(1-damage.reduce((sum,e)=>sum+pieces[e.id].loss,0));
    const fee=price+Math.round(1500*(1-inside));
    const points=[40*done,25*done*inside,25*done*safe,10*done*400/(400+fee)].map(round);
    return {score:round(points.reduce((a,b)=>a+b,0)),points,price,fee,height:round(highest),
      done:round(done*100),inside:round(inside*100),safe:round(safe*100),above,outside,damage};
  }
  globalThis.FairJudge={bounds,mass,score};
})();
