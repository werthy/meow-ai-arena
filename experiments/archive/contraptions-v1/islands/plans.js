// Hand-built starting points. A field contains geometry and an objective,
// never a drawing, an ID check or a trajectory.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./kit.js'):Workshop;
  const {part,pair,bolt}=I;
  const time=(delay=0,duration=0)=>({type:'start',delay,duration});
  const when=(type,sensor,delay=0,duration=0)=>({type,sensor,delay,duration});
  const plan=(name,parts,links=[],axles=[],fans=[])=>({name,parts,links,axles,fans});
  const hull=(name,m,w,h,d,x=0,y=h/2+0.01,z=0)=>plan(name,[part('主梁',[x,y,z],[w,h,d],m)]);
  function fan(d,power,angle=90,p=d.parts[0].at,control,yaw=0,on=d.parts[0].id) {
    d.fans.push({on,p:[...p],power,angle,yaw,...control&&{control}});
    return d;
  }
  function wheels(d,xs,y,r,speed,control,on=d.parts[0].id) {
    for (const x of xs) d.axles.push({...pair(on,x,y,r,speed),...control&&{control}});
    return d;
  }
  const presets={};
  function add(id,title,knob,start,solutions,make,lesson) {
    const [label,unit,min,max,step,choices]=knob;
    (presets[id]??=[]).push({title,label,unit,min,max,step,choices,start,solutions,make,lesson});
  }
  function sample(id,index=0,value,level=0) {
    const preset=presets[id][index];
    const design=preset.make(value??preset.start,level);
    // A user can move every point independently, including initially coincident ones.
    return JSON.parse(JSON.stringify(design));
  }
  function example(id,level=0,index=0) {
    const preset=presets[id][index];
    return sample(id,index,preset.solutions[level+1],level);
  }
  Object.assign(I,{presets,sample,example,plans:{add,time,when,plan,hull,fan,wheels}});
  if (typeof module!=='undefined') module.exports=I;
})();
