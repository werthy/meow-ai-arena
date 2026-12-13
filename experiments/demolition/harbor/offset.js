// The interactive workbench and the batch study move exactly the same points.
// Original B always places its release points over open water (positive z).
(function(){
  'use strict';
  function shift(plan,delta){
    if(!Number.isInteger(delta*4)||Math.abs(delta)>2)throw Error('卸货点偏移须在 ±2 格内，每步 0.25 格');
    const copy=structuredClone(plan);
    const grab=copy.find(t=>t.kind==='grab');
    for(const point of grab.path)if(point[3]>0)point[3]=Port.round(point[3]+delta);
    return copy;
  }
  Port.shift=shift;
})();
