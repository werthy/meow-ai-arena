// Small drawing helpers for the development examples.
(function(){
  'use strict';
  const part=(id,at,size,material)=>({id,at,size,material});
  const pair=(on,x,y,radius,speed)=>({on,at:[x,y],radius,speed});
  const plan=(name,parts,links=[],axles=[],fans=[])=>({name,parts,links,axles,fans});
  const hull=(name,m,w,h,d,x=0,y=h/2+0.01,z=0)=>plan(name,[part('主梁',[x,y,z],[w,h,d],m)]);
  function wheels(d,xs,y,r,speed,control,on=d.parts[0].id) {
    for (const x of xs) d.axles.push({...pair(on,x,y,r,speed),...control&&{control}});
    return d;
  }
  const parts={hull,wheels};
  if(typeof module!=='undefined')module.exports=parts;
  else globalThis.Examples={parts};
})();
