(function(){
  'use strict';
  function trial(level,plan){
    const {lot,parts,count}=Yard.describe(level),cost=Yard.validate(plan);
    const masses=parts.slice(0,count).map(FairJudge.mass);
    const total=masses.reduce((a,b)=>a+b,0);
    const initial=parts.map(p=>[p.x,p.y,p.z,0,0,0,1]);
    // Deliberately independent of the physical trace. Only equipment moves.
    function preview(t){
      const poses=initial.concat(plan.devices.map(d=>Yard.rigPose(d,t)));
      if(level===1)poses.push([0,Yard.lift+Yard.building[1]/2,0,0,0,0,1]);
      if(level===2)poses.push([0,Yard.hull.y,Yard.hull.z,0,0,0,1]);
      return poses;
    }
    function live(frame){
      if(level===1)return Yard.clamp(1-(frame.at(-1)[1]-Yard.building[1]/2)/Yard.lift);
      let sum=0;
      for(let i=0;i<count;i++){
        if(level===0?Yard.inZone(parts[i],frame[i]):Yard.onboard(frame[i],frame.at(-1)))sum+=masses[i];
      }
      return sum/total;
    }
    return {level,lot,parts,count,cost,plan,preview,live};
  }
  Object.assign(Yard,{trial});
})();
