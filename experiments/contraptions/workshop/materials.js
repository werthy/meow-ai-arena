// Material labels and numbers are derived from the actual toy parts.
(function () {
  'use strict';
  const descriptions={
    pine:['轻梁','做长臂省重量。落地比榉木稍抓地，接头容易松。','#edba68','#be7834'],
    beech:['承重木','适合支座。相同体积比松木重约 79%，接头系数高约 55%。','#bb6a32','#894422'],
    iron:['压舱','小块就够重。装在高处容易翻，装在低处能压住底座。','#70849c','#394e67'],
    cork:['浮材','放进水里能托起重物。太轻，接头很容易被拉开。','#e7bd8a','#906237'],
    rubber:['弹垫','脚底不容易打滑，落地还会弹起来。注意二次着地。','#415763','#213544'],
    wax:['滑板','阻力小，适合卸货或滑行。拿来刹车会滑得很远。','#84d7eb','#2582af']
  };
  function rows(materials,part) {
    const volume=part.size.reduce((a,b)=>a*b,1)*(['rise','fall'].includes(part.shape)?0.5:1);
    return Object.entries(materials).map(([key,m])=>{
      const [role,tip,paint,border]=descriptions[key];
      return {key,role,tip,paint,border,...m,mass:volume*m.density};
    });
  }

  function card(materials,part) {
    const el=document.createElement('div');
    el.className='matCard';
    const all=rows(materials,part);
    const txt=(type,parent,text)=>{
      const node=document.createElement(type);
      node.textContent=text;
      parent.append(node);return node;
    };
    const line=(values,key)=>{
      const row=txt('div',el,'');
      if (key===part.material) row.className='chosen';
      for (const value of values) txt('span',row,value);
      if (key) row.style.setProperty('--chip',descriptions[key][2]);
    };
    line(['同一块梁','质量','接头系数','摩擦']);
    for (const m of all) line([m.label,m.mass.toFixed(2),m.grip.toFixed(2),m.friction.toFixed(2)],m.key);
    const tip=all.find(m=>m.key===part.material);
    txt('small',el,tip.tip+' 栓接看较弱的一端和接触面积。');
    return el;
  }
  const api={descriptions,rows,card};
  if (typeof module!=='undefined') module.exports=api;
  else Workshop.stock=api;
})();
