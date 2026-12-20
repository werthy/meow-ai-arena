// Price the installed hardware before launch. No inputs from the driver or replay.
(function(){
  'use strict';
  const node=typeof module!=='undefined',I=node?require('./kit.js'):Workshop;
  // Rates in cents. Round the aggregate quantity of each SKU once, never each board.
  const rates=Object.freeze({
    pine:200,beech:400,cork:600,iron:1000,rubber:500,wax:300,
    bolt:50,strut:100,rope:100,spring:200,release:200,pin:800,
    slider:1200,shock:600,winch:1000,belt:200,axle:600,
    gas:500,sail:100,coil:600,fan:500,thrust:50
  });
  const units={gas:'m³',sail:'m²',thrust:'推力',axle:'对'};
  const money=cents=>(cents/100).toFixed(2);
  function quote(design){
    I.validate(design);
    const quantities=new Map();
    function add(key,amount=1){
      if(!Object.hasOwn(rates,key))throw Error('零件没有定价 '+key);
      quantities.set(key,(quantities.get(key)||0)+amount);
    }
    for(const part of design.parts){
      add(part.material,I.volume(part));
      if(part.rig==='gas')add('gas',I.volume(part));
      if(part.rig==='sail')add('sail',I.face(part).area);
      if(part.coil)add('coil');
    }
    for(const link of design.links){
      add(link.kind);
      if(link.belt)add('belt');
    }
    if(design.axles.length)add('axle',design.axles.length);
    for(const fan of design.fans||[]){
      add('fan');
      add('thrust',fan.power);
    }
    const lines=[];
    for(const [key,rate] of Object.entries(rates)){
      if(!quantities.has(key))continue;
      const quantity=quantities.get(key);
      const label=I.materials[key]?.label??I.tools[key]??'额定推力';
      const unit=I.materials[key]?'m³':units[key]||'件';
      lines.push({key,label,unit,quantity,rate,cents:Math.round(quantity*rate+1e-9)});
    }
    return {lines,cents:lines.reduce((n,l)=>n+l.cents,0)};
  }
  function check(design,limit){
    if(!Number.isSafeInteger(limit)||limit<0)throw Error('预算须为非负整数分');
    const bill=quote(design);
    if(bill.cents>limit)throw Error('造价 '+money(bill.cents)+' 超预算 '+money(limit)+'，需省 '+money(bill.cents-limit));
    return bill;
  }
  const api={rates,quote,check,money};
  if(node)module.exports=api;
  else I.prices=api;
})();
