'use strict';
// Only pre-existing yard tiles and goals. Each line is a complete course.
// No drawing, part requirement, per-machine condition or scripted motion.
const I=require('../yard.js');
const {newTrack,tile,normalize}=I.yard;
const tasks={
  A1:['天桥早市','reach',[['swing',2.6,2],['lift',4,4.5],['beam',2.8,1.7]]],
  A2:['坡后小巷','ship',[['ramp',4,0.6],['swing',3,1.8]]],
  A3:['卸货区','unload',[['step',3,0.24],['seesaw',4,0.55]]],
  A4:['末班渡车','hitch',[['swing',3,1.8],['seesaw',3.6,0.6]],{seconds:12,cruise:4}],
  A5:['上坡送车','push',[['ramp',4.4,0.56],['beam',3,1.45]]],
  A6:['旧仓库','chime',[['stack',3,0.28],['gap',2.5]],{bell:1.2}],
  A7:['浮桥码头','ship',[['pier',3,0.42],['beam',3,1.8]],{current:0.7,breeze:5}],
  A8:['断桥停车场','park',[['swing',2.8,2],['gap',2.2]]],
  A9:['山路报到','reach',[['bell',3,1.5],['ramp',3.6,0.8],['seesaw',3.4]]],
  A10:['林间快件','ship',[['lift',3.8,4],['step',3,0.25]]],
  A11:['上岸交货','unload',[['beam',2.4,1.6],['pier',2.6,0.55]],{current:1,breeze:5}],
  A12:['高架终铃','chime',[['beam',3,1.4],['lift',3.4,4.8]],{bell:2.2}],
  B1:['临时货道','ship',[['stack',3,0.19],['seesaw',3.8,0.7]]],
  B2:['两岸换乘','hitch',[['lift',3,4.5],['beam',2.8,2]],{seconds:12,cruise:4.5}],
  B3:['旧港晚钟','chime',[['pier',3.6,0.42],['swing',2.6,1.6]],{bell:0.92,current:0.8,breeze:6}],
  B4:['两道门','push',[['swing',2.6,1.4],['beam',3,1.35]]],
  B5:['高低站台','unload',[['seesaw',4.2,0.45],['step',2.6,0.5]]],
  B6:['弯腰进站','park',[['ramp',4,0.75],['beam',2.6,1.5]]],
  B7:['穿城送信','reach',[['seesaw',3.6,0.6],['bell',2.4,1.32],['swing',2.8,2.5]]],
  B8:['仓库尽头','chime',[['step',2.4,0.35],['stack',3.2,0.2],['ramp',3,0.5]],{bell:1.8}]
};
function course(id){
  const [name,goal,sections,opts={}]=tasks[id];
  const surface=sections.some(s=>s[0]==='pier')?'water':'road';
  return normalize(newTrack(name,surface,goal,sections.map(a=>tile(...a)),opts));
}
module.exports={course,ids:Object.keys(tasks)};
