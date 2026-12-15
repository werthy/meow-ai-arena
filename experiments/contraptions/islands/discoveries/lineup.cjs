'use strict';
// Independent samples. Null is the original judge's timeout, never a penalty.
const {entry,controls}=require('./observe.cjs');
const {entries,timing}=require('./retries.cjs');
const {course}=require('./courses.cjs');
const standard=[
  ['boxes','A6','tub','clear1',425,null],
  ['sail','B3','airpost1','clear1',1283,null],
  ['parcel','A3','back','clear2',881,null],
  ['ride','A4','flap','clear1',null,null],
  ['tower','B8','kit-tower','safe',871,null],
  ['roll','A1','tub','clear3',1750,1298]
];
function variant(input,key,step){
  const c=controls(input.d,input.track).find(c=>c.id===key);
  if(!c)throw Error('No control '+key);
  return {d:c.d,track:c.track,options:c.options,step};
}
const lineup=standard.map(([key,task,id,change,step,other])=>{
  const input={...entry(task,id),options:{},step};
  return {key,task,id,runs:[input,variant(input,change,other)]};
});
const old={d:entries.get('dock-pine-2-16').d,track:course('A11'),options:{},step:null};
const fast={...old,d:timing.get('stop-2.60').d,step:770};
lineup.push({key:'dock',task:'A11',id:'dock-pine-2-16',runs:[old,fast,variant(fast,'safe',null)]});
// One playable prediction from the limited C shortlist.
const long={...entry('C1','crawler'),options:{},step:1213};
lineup.push({key:'choice',task:'C1',id:'crawler',runs:[long,variant(long,'clear1',null),variant(long,'clear3',null)]});
module.exports=lineup;
