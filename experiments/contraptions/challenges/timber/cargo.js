(function(){
  'use strict';
  const radius=0.3,half=1,epsilon=1e-6;
  function validate(logs,design,I){
    if(!Array.isArray(logs)||logs.length!==3)throw Error('logs 需要三根原木的中心坐标');
    const axles=design.axles.flatMap(ax=>I.hubs(design.parts.find(p=>p.id===ax.on),ax)
      .map(at=>({at,r:ax.radius,h:I.wheelWidth/2})));
    const loaded=[];
    for(const point of logs){
      if(!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))throw Error('原木中心应为 [x,y,z]');
      const [x,y,z]=point;
      if(x< -3.7-epsilon||x>2.5+epsilon||y<0.3-epsilon||y>5.2+epsilon||Math.abs(z)>0.75+epsilon)
        throw Error('原木超出装配区');
      for(const p of design.parts){
        const [u,v,w]=p.at;
        const [a,b,d]=p.size;
        if(Math.abs(z-w)<half+d/2-epsilon&&Math.hypot(Math.max(0,Math.abs(x-u)-a/2),
            Math.max(0,Math.abs(y-v)-b/2))<radius-epsilon)throw Error('原木与梁板外包盒重叠 '+p.id);
      }
      for(const {at:[u,v,w],r,h} of [...axles,...loaded]){
        if(Math.abs(z-w)<half+h-epsilon&&Math.hypot(x-u,y-v)<radius+r-epsilon)
          throw Error('原木与轮子或其他原木重叠');
      }
      loaded.push({at:point,r:radius,h:half});
    }
  }

  // Project the entire oriented cylinder on both horizontal axes.
  function settled(p,q,v,w){
    const span=n=>half*Math.abs(n)+radius*Math.sqrt(Math.max(0,1-n*n));
    const x=2*(q.x*q.z+q.w*q.y),z=1-2*(q.x*q.x+q.y*q.y);
    return Math.abs(p.x-84)+span(x)<=10&&Math.abs(p.z)+span(z)<=3&&
      p.y>=0.25&&p.y<=6&&Math.hypot(v.x,v.y,v.z)<=0.75&&Math.hypot(w.x,w.y,w.z)<=1.5;
  }
  function delivery(rate){
    const counts=[0,0,0];
    let best=0,when=null,current=0;
    function update(step,inside){
      current=0;
      for(let i=0;i<3;i++){
        counts[i]=inside[i]?counts[i]+1:0;
        if(counts[i]>=rate)current++;
      }
      if(current<=best)return false;
      best=current;when=step;
      return true;
    }
    return {update,read:()=>({delivered:best,deliveryStep:when,stable:current})};
  }

  function mission(logs){
    return {id:'timber',goal:{x:84,z:0},build(e,{spawn,startY,c,s}){
      const cargo=logs.map(([x,y,z])=>{
        const o=e.item('log',[spawn.x+c*x-s*z,startY+y,spawn.z+s*x+c*z],[0.6,0.6,2],
          {mass:0.38,friction:0.65});
        const a=Math.atan2(s,c)/2;
        o.b.setRotation({x:0,y:-Math.sin(a),z:0,w:Math.cos(a)},true);
        return o.b;
      });
      const counter=delivery(e.rate);
      const closest=[Infinity,Infinity,Infinity];
      const positions=()=>cargo.map(b=>{
        const p=b.translation();
        return [p.x,p.y,p.z].map(n=>+n.toFixed(2));
      });
      return {
        check(){
          const inside=cargo.map((b,i)=>{
            const p=b.translation();
            closest[i]=Math.min(closest[i],Math.hypot(p.x-84,p.z));
            return settled(p,b.rotation(),b.linvel(),b.angvel());
          });
          if(counter.update(e.index,inside)){
            const count=counter.read().delivered;
            e.event('deliver',count+' 根原木同时停稳',{count});
            if(count===3)e.win('三根原木全部送达');
          }
        },
        meter:counter.read,
        result:()=>({...counter.read(),closest:closest.map(n=>+n.toFixed(2)),logs:positions()})
      };
    }};
  }
  const api={mission,validate,settled,delivery};
  if(typeof module!=='undefined')module.exports=api;
  else Bay.timber=api;
})();
