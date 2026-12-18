// Workbench validation and replay. No designs, planned routes or sample programs.
(function(){
  'use strict';
  const node=typeof module!=='undefined',B=node?require('./control.js'):Bay,I=node?B.I:Workshop;
  function validateEntry(data){
    if(!data||typeof data!=='object')throw Error('缺少参赛作品');
    const design=I.parse(JSON.stringify(data.design));
    const {script}=data;
    B.compile(script,design);
    return {...B.validate(data),design,script};
  }
  async function attempt(data,{record=true,save,playback,progress,mission}={}){
    const {design,script,...trial}=validateEntry(data);
    const next=B.compile(script,design);
    if(playback&&playback.length!==B.seconds*B.hz)throw Error('录制的指令长度不符');
    let frame=0;
    trial.pilot=s=>{
      const out=playback?playback[frame]:next(s);
      if(save)save.push({...out});
      frame++;
      return out;
    };
    return B.run(design,trial,{record,progress},mission);
  }
  Object.assign(B,{validateEntry,attempt});
  if(node)module.exports=B;
})();
