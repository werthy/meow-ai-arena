'use strict';
// A post-competition control. It can only use short rams and conveyor belts.
// All candidates are fixed before the new layouts are evaluated.
const ram=(duration=2,y=1.55,angle=0,height=3)=>({kind:'ram',stroke:5.35,at:.5,duration,y,angle,height});
const belt=(from,to,speed,width)=>({kind:'belt',from,to,speed,width});
function type(s){
  return s.boats.length===2?4:s.lot?1:Math.abs(s.boats[0].x)>3?2:s.wave>3||s.boats[0].w<10?3:0;
}
function candidates(s){
  const {z}=s,x=s.boats[0].x,sign=Math.sign(x)||1;
  switch(type(s)){
    case 0:
      return [1.6,1.8,2,2.2,2.4,2.6,2.8,3].map(d=>[ram(d)]);
    case 1:
      return [1.4,1.7,2,2.3].flatMap(d=>[5.5,6.25,7,7.75].map(v=>[
        ram(d),belt([0,z+2.4],[0,0],v,6.5)]));
    case 2:
      // Lead a diagonal strip towards the near corner of a single off-axis hold.
      return [1.55,1.8,2,2.2].flatMap(d=>[13,19,25,31].map(angle=>[
        ram(d,1.55,sign*angle),
        belt([sign*2.4,z+4],[x-sign*1.4,-1.8],6.8,5.8)]));
    case 3:
      return [1,1.6,2,2.8].flatMap(d=>[1.55,4.6,7.8].map(y=>[ram(d,y)]));
    case 4:
      return [1.65,2,2.35].flatMap(d=>[6.5,8].flatMap(v=>[
        [ram(d),belt([0,z+2.4],[0,0],v,8)],
        [ram(d),...[-1,1].map(k=>belt([1.88*k,z+3],[4.68*k,-.4],v,3.6))]
      ]));
  }
}
function ground(s,choice){return candidates(s)[choice[type(s)]]}
module.exports={ground,candidates,type};
