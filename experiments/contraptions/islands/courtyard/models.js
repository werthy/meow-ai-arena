(function(){
  'use strict';
  const node=typeof module!=='undefined';
  const I=node?require('./yard.js'):Workshop;
  const {hull,fan,time,wheels}=I.plans;
  function cart(material,speed){
    const d=hull('矮脚车',material,3.2,0.6,1.2,0,0.63);
    return wheels(d,[-1.05,1.05],0.63,0.62,speed);
  }
  function kite(material,t,angle=24){
    const d=hull('双翼小蜂',material,2.5,0.56,1.2,0,0.29);
    // The heavier four-fan prototype and the lighter two-fan prototype
    // are different drawings. The spectator controls keep the drawing fixed.
    const double=material==='beech';
    for(const s of [-1,1]){
      const id=s>0?'近翼':'远翼';
      d.parts.push(I.part(id,[0,0.29,s*1.05],[0.9,0.22,0.9],'cork'));
      d.links.push(I.bolt('主梁',id,[0,0.29,0.6*s]));
      for(const x of double?[-0.85,0.85]:[0])fan(d,double?20:22,angle,[x,0.29,0.5*s],time(0,t));
    }
    return d;
  }
  I.courtyard.cart=cart;
  I.courtyard.kite=kite;
  if(node)module.exports=I;
})();
