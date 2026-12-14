(function () {
  'use strict';
  const W=typeof module !== 'undefined'?require('./courses.js'):Workshop;
  const part=(id,at,size,material='pine')=>({id,at,size,material});
  const pair=(on,x,y,radius,speed)=>({on,at:[x,y],radius,speed});
  const bolt=(a,b,p)=>({a,b,p,kind:'bolt'});
  const hinge=(a,b,p,speed,limits)=>({a,b,p,kind:'pin',speed,limits});
  const rod=(a,b,p,q,kind='strut')=>({a,b,p,q,kind});
  function arch({leg='beech',x=0.65,brace=false,speed=6,width=0.32}={}) {
    const parts=[part('车梁',[0,0.55,0],[2.5,0.34,1.04],'beech'),
      part('铃杆',[x,1.92,0],[width,2.4,0.65],leg)];
    const axles=[-0.94,0.94].map(t=>pair('车梁',t,0.43,0.42,speed));
    const links=[bolt('车梁','铃杆',[x,0.72,0])];
    if (brace) links.push(rod('车梁','铃杆',[-1.1,0.72,0],[x,2.56,0]));
    return {name:brace?'斜撑车':'独杆车',parts,axles,links};
  }
  function reed(height=1.1) {
    const d=arch({speed:8});
    d.name='点头草 · '+height.toFixed(1);
    d.links=[hinge('车梁','铃杆',[0.49,0.72,0],0,[0,1.44]),
      rod('车梁','铃杆',[1.22,0.72,0],[0.65,height,0],'spring')];
    return d;
  }
  Object.assign(W,{part,pair,bolt,hinge,rod,arch,reed});
  if (typeof module !== 'undefined') module.exports=W;
})();
