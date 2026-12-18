'use strict';
// Re-run the successive batches separately. No fitted data goes into the field.
const I=require('./models.js');
const {cart,kite}=I.courtyard;
const old=require('../discoveries/fleet.cjs');
function designs(batch){
  const all=[];
  function add(family,material,setting,d){
    I.validate(d);
    all.push({family,material,setting,d});
  }
  if(batch==='old'){
    for(const {id,d} of old.values())add(id,null,null,d);
  }else if(batch==='coarse'){
    for(const m of ['pine','beech','iron'])for(let v=6;v<=24;v+=2)add('cart',m,v,cart(m,v));
    for(const m of ['pine','beech'])for(const a of [20,24,28]){
      for(let j=38;j<=56;j+=2)add('kite'+a,m,j,kite(m,j/100,a));
    }
  }else if(batch==='fine'){
    for(let v=11;v<=23;v+=2)add('cart','beech',v,cart('beech',v));
    for(let j=39;j<=55;j+=2)add('kite24','beech',j,kite('beech',j/100));
  }else if(batch==='layouts'){
    return designs('coarse').filter(x=>x.material==='beech'&&['cart','kite24'].includes(x.family));
  }else throw Error('Choose old / coarse / fine / layouts');
  return all;
}
// Move a whole, already-assembled group before the first simulation step.
// Joint anchors are body-local. The reference seats of the bricks move too.
// This harness never participates in the shown course.
function translated(group,amount){
  const src=I.sites.courtyard;
  return {...src,build(e){
    const judge=src.build(e);
    for(const o of e.all){
      if(o.own||o.fixed)continue;
      const side=['gate','wall'].includes(o.kind)?o.kind:'mill';
      if(side!==group)continue;
      o.at=[o.at[0]+amount,o.at[1],o.at[2]];
      o.b.setTranslation({x:o.at[0],y:o.at[1],z:o.at[2]},true);
    }
    return judge;
  }};
}
function classify(result){
  const clean=Object.keys(result.touches).every(k=>k==='mill-own');
  return {down:result.down,damage:result.lost,passed:result.ok,cleanWin:result.ok&&clean};
}
async function scan(batch,emit=()=>{}){
  const rows=designs(batch);
  const variants=batch==='layouts'?['gate','mill','wall'].flatMap(id=>[-1,1].map(s=>[id,s])):[['original',0]];
  const counts=[];
  for(const [group,delta] of variants){
    const field=delta?'courtyardCompare':'courtyard';
    if(delta)I.sites[field]=translated(group,delta);
    const total={group,delta,n:0,hit:0,down:0,damage:0,passed:0,clean:0,cart:[],kite:[]};
    try{
      if(delta){
        const {result:r}=await I.run(null,field,{record:false});
        if(r.lost||r.lowest<4.18||r.shift>0.02)throw Error('Unstable empty scene');
      }
      for(const {d,...drawing} of rows){
        const {result:r}=await I.run(structuredClone(d),field,{record:false});
        const x=classify(r);
        total.n++;
        total.hit+=Number(!!r.touches['mill-own']);
        total.down+=Number(x.down);
        total.damage+=Number(!!x.damage);
        total.passed+=Number(x.passed);
        total.clean+=Number(x.cleanWin);
        if(x.passed&&batch==='layouts')total[drawing.family==='cart'?'cart':'kite'].push(drawing.setting);
        emit({group,delta,...drawing,name:d.name,...x,firstDamage:r.firstDamage,firstFall:r.firstFall,
          touches:r.touches,breaks:r.breaks,finalHeight:r.height,shift:r.shift});
      }
    }finally{if(delta)delete I.sites[field]}
    counts.push(total);
  }
  return counts;
}
module.exports={designs,translated,scan,classify};
if(require.main===module){
  const [batch='old',option]=process.argv.slice(2);
  scan(batch,x=>{if(option==='--rows')console.log(JSON.stringify(x))})
    .then(t=>console.log(JSON.stringify(t))).catch(e=>{console.error(e);process.exitCode=1});
}
