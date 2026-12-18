(function(){
  'use strict';
  // A contestant-side planner. It gets elevations, obstacle boxes and endpoints.
  // Neither named features nor hand-authored road polylines enter the planner.
  const node=typeof module!=='undefined',B=node?require('./rover.js'):Examples;
  const map=node?require('../worlds/bay/land.js'):Bay.map;
  const strategies={
    short:{slope:0,space:0},
    open:{slope:0,space:8},
    gentle:{slope:6,space:8}
  };
  function survey({ground,blocks,west,north,east,south}){
    const w=east-west+1,h=south-north+1,size=w*h;
    const key=(x,z)=>Math.round(z-north)*w+Math.round(x-west);
    const locate=i=>[i%w+west,Math.floor(i/w)+north];
    const level=new Float32Array(size),gap=new Float32Array(size).fill(12);
    for(let i=0;i<size;i++){
      const [x,z]=locate(i);
      const y=level[i]=ground(x,z);
      for(const b of blocks){
        if(b.y>y+1.6||b.y+b.h<=y+0.05)continue;
        const u=Math.max(0,Math.abs(b.x-x)-b.w/2),v=Math.max(0,Math.abs(b.z-z)-b.d/2);
        if(u<gap[i]&&v<gap[i])gap[i]=Math.min(gap[i],Math.sqrt(u*u+v*v));
      }
    }
    return {w,h,size,key,locate,level,gap};
  }
  function shortest(field,start,goal,preference){
    const {w,size,key,locate,level,gap}=field,{slope,space}=preference;
    const source=key(start.x,start.z),finish=key(goal.x,goal.z);
    const distance=new Float64Array(size).fill(Infinity),previous=new Int32Array(size).fill(-1);
    const queue=[];
    function push(i,g){
      const [x,z]=locate(i);
      const item={i,g,cost:g+Math.hypot(goal.x-x,goal.z-z)};
      let k=queue.length;
      while(k){
        const parent=(k-1)>>1;
        if(queue[parent].cost<=item.cost)break;
        queue[k]=queue[parent];k=parent;
      }
      queue[k]=item;
    }
    function pop(){
      const first=queue[0],last=queue.pop();
      if(queue.length){
        let k=0;
        while(2*k+1<queue.length){
          let next=2*k+1;
          if(next+1<queue.length&&queue[next+1].cost<queue[next].cost)next++;
          if(queue[next].cost>=last.cost)break;
          queue[k]=queue[next];k=next;
        }
        queue[k]=last;
      }
      return first;
    }
    const edges=[-1,1,-w,w,-w-1,-w+1,w-1,w+1];
    distance[source]=0;push(source,0);
    while(queue.length){
      const {i,g}=pop();
      if(i===finish){
        const path=[];
        for(let j=i;j!==-1;j=previous[j])path.push(locate(j));
        return path.reverse();
      }
      if(g>distance[i])continue;
      for(const e of edges){
        const j=i+e;
        if(j<0||j>=size||Math.abs(i%w-j%w)>1||gap[j]<2)continue;
        const length=Math.abs(e)===1||Math.abs(e)===w?1:Math.SQRT2;
        const grade=Math.abs(level[i]-level[j])/length;
        const cost=g+length*(1+grade*grade*slope+space/(gap[j]*gap[j]));
        if(cost>=distance[j])continue;
        distance[j]=cost;previous[j]=i;push(j,cost);
      }
    }
    throw Error('没有连通的地表路径');
  }
  function simplify(path){
    // Retain a point every 12 grid units, nudged towards the mean of its
    // neighbours. The driver receives the same format as a hand-drawn route.
    const samples=[];
    let step=0,last=0;
    for(let i=1;i<path.length;i++){
      step+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
      if(step-last<12)continue;
      const slice=path.slice(i-2,i+3);
      samples.push({at:step,point:[0,1].map(j=>Math.round(slice.reduce((a,p)=>a+p[j],0)/slice.length))});
      last=step;
    }
    return samples.filter(o=>o.at+6<step).map(o=>o.point);
  }
  function entry(field,origin='pasture',strategy='gentle',align=true){
    const p=map.places[origin],goal=map.places.mill;
    const route=simplify(shortest(field,p,goal,strategies[strategy]));
    const [x,z]=route[0]||[goal.x,goal.z];
    const heading=!align?0:Math.round(Math.atan2(z-p.z,x-p.x)*180/Math.PI);
    return {from:origin,heading,route,design:B.rover(),script:B.driver(true)};
  }
  const scout={survey,shortest,simplify,strategies,entry};
  if(node)module.exports=scout;
  else Examples.scout=scout;
})();
