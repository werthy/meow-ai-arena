// Independent toy-block scene. No blueprints, prescribed trajectories or impulses
// on contact. The only initial motion is the free rotor turning on its bearing.
(function(){
  'use strict';
  const node=typeof module!=='undefined',I=node?require('../lab.cjs'):Workshop;
  const seconds=8,gateX=5,millX=10,farX=15;
  const height=4.2,slip=0.5,hold=0.5;
  const up=b=>{const q=b.rotation();return 1-2*(q.x*q.x+q.z*q.z)};
  const distance=o=>{
    const {x,y,z}=o.b.translation();
    return Math.hypot(x-o.at[0],y-o.at[1],z-o.at[2]);
  };
  const sideNames={gate:'院门',wall:'后墙'};
  function raiseMill(e,millX,mill){
    function piece(kind,at,size,opts={}){
      const o=e.item(kind,at,size,{density:0.42,friction:0.58,...opts});
      mill.push(o);return o;
    }
    // Three loose courses. The roof and the freely turning sails belong to
    // the red upper storey. The two triangular roof halves have real hulls.
    for(let i=0;i<3;i++){
      const width=2-i*0.15;
      piece('storey',[millX,0.6+1.2*i,0],[width,1.2,width],{style:['door','window','loft'][i]});
    }
    const top=piece('millhouse',[millX,height,0],[1.6,1.2,1.6]);
    for(const s of [-1,1]){
      const roof=piece('ramp',[millX+s*0.5,5.2,0],[1,0.8,2],
        {style:s<0?'rise':'fall',density:0.23});
      e.clamp(top,roof,[millX+0.5*s,4.8,0]).setContactsEnabled(false);
    }
    const axis=[millX,height,1.18];
    const blades=[[4.8,0.38,0.18],[0.38,4.8,0.18]].map((size,i)=>
      piece('sails',axis,size,{style:i?'vertical':'horizontal',density:0.24}));
    e.clamp(...blades,axis).setContactsEnabled(false);
    e.pin(top,blades[0],axis);
    for(const blade of blades)blade.b.setAngvel({x:0,y:0,z:-0.75},true);
    return top;
  }
  function build(e){
    e.floor(-12,32,0,0,30,'meadow');
    const protectedBlocks=[],mill=[];
    // Surface and geometry, not a path check, determine what gets through.
    function stone(side,x,y,z,h,d,style){
      const a=e.item(side,[x,y,z],[1,h,d],{style,density:1.1,friction:0.7});
      protectedBlocks.push(a);
    }
    for(const z of [-2.25,2.25]){
      for(let j=0;j<2;j++)stone('gate',gateX,j+0.5,z,1,1.5,'post');
    }
    stone('gate',gateX,2.35,0,0.7,6,'arch');
    for(const z of [-2,0,2]){
      for(let j=0;j<3;j++)stone('wall',farX,0.45+0.9*j,z,0.9,2,'course');
    }
    for(const side of ['gate','wall'])for(const z of [-2.5,-1.25,0,1.25,2.5]){
      stone(side,side==='gate'?gateX:farX,2.95,z,0.5,0.75,'crown');
    }
    const top=raiseMill(e,millX,mill);

    const fallen=new Set(),notes=new Map();
    let firstLow=null,firstFall=null,firstDamage=null,shift=0,lowest=height;
    function touch(tag,part,other){
      if(notes.has(tag))return;
      const data={step:e.index,part:part.id,other:other.id};
      notes.set(tag,data);
      const object=sideNames[part.kind]||'风车';
      const who=other.own?'机械':mill.includes(other)?'风车':'蓝墙';
      e.event('touch',who+'碰到'+object,{part:part.id,other:other.id,tag});
    }
    function hit(part){
      const side=part.kind,own=side+'-own',debris=side+'-mill';
      if(notes.has(own)&&notes.has(debris))return;
      e.contacts(part,o=>{
        if(o.own)touch(own,part,o);
        if(mill.includes(o))touch(debris,part,o);
        return false;
      });
    }
    const read=()=>({height:I.round(top.b.translation().y),low:firstLow!==null,
      down:firstLow!==null&&e.index-firstLow+1>=hold*e.rate,
      gate:fallen.size?protectedBlocks.some(o=>o.kind==='gate'&&fallen.has(o.id)):false,
      wall:fallen.size?protectedBlocks.some(o=>o.kind==='wall'&&fallen.has(o.id)):false,
      lost:fallen.size});
    return {
      check(){
        for(const o of protectedBlocks){
          hit(o);
          const d=distance(o);
          shift=Math.max(shift,d);
          if(fallen.has(o.id)||d<slip&&up(o.b)>Math.SQRT1_2)continue;
          fallen.add(o.id);
          firstDamage??=e.index;
          e.event('damage',sideNames[o.kind]+'有砖移位',{part:o.id,side:o.kind});
        }
        if(!notes.has('mill-own'))for(const o of mill){
          if(e.contacts(o,b=>{if(!b.own)return false;touch('mill-own',o,b);return true}))break;
        }
        const y=top.b.translation().y;
        lowest=Math.min(lowest,y);
        if(y<=height/2)firstLow??=e.index;
        else firstLow=null;
        if(firstLow!==null&&e.index-firstLow+1===hold*e.rate){
          firstFall??=e.index;
          e.event('fall','红顶倒下',{part:top.id});
        }
        // Debris remains live even when the mill has fallen.
        if(e.index===seconds*e.rate&&!fallen.size&&read().down)e.win('风车倒下，蓝墙完好');
      },
      meter:read,
      result:()=>({...read(),firstDamage,firstFall,shift:I.round(shift),lowest:I.round(lowest),
        touches:Object.fromEntries(notes),moved:[...fallen]})
    };
  }
  I.sites.courtyard={title:'风车小院',seconds,view:[6.7,2.45,21.4],height:9.8,angle:0.26,build};
  I.courtyard={height,gateX,millX,farX,slip,hold,raiseMill};
  if(node)module.exports=I;
})();
