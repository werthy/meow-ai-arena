// Physical material tests. Each comparison changes one material key.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./engine.js'):Workshop;
  const slab=(m,y)=>({name:I.materials[m].label+'试块',
    parts:[I.part('试块',[0,y,0],[1.6,0.6,1.2],m)],axles:[],links:[]});
  function basin(e,left,right,y=0,current=0,drift=0,bottom=-4.5,depth=12) {
    e.water={left,right,y,current,drift,halfDepth:depth/2};
    return e.floor(left,right,bottom,0,depth,'bed');
  }
  const benches={
    float:{
      title:'浮沉',desc:'同样大小的试块，一起落进静水。看哪块能把头露出来。',seconds:6,
      sample:m=>slab(m,1),view:[0,-1.4,9],
      build(e) {
        basin(e,-6,6);
        let first=true;
        const height=()=>e.main.b.translation().y;
        return {
          check(){
            if (first&&e.main.wet>0) {first=false;e.event('water','入水')}
          },
          meter:()=>({label:'中心离水面',value:height().toFixed(2)+' 格',progress:e.main.wet}),
          result:()=>({height:I.round(height()),immersed:I.round(e.main.wet)})
        };
      }
    },
    strain:{
      title:'承重',desc:'夹紧支柱，挂上同一根铁臂。比较栓接处能不能撑住。',seconds:4,
      view:[0.86,1,5.7],
      sample:(m,arm=1.5)=>({name:I.materials[m].label+'支座',
        parts:[I.part('立柱',[0,0.95,0],[0.5,1.9,0.9],m),
          I.part('铁臂',[0.25+arm/2,1.75,0],[arm,0.3,0.9],'iron')],
        axles:[],links:[I.bolt('立柱','铁臂',[0.25,1.75,0])]}),
      build(e) {
        const floor=e.floor(-6,7);
        e.clamp(floor,e.main,[0,0,0]);
        e.mark('vice',[0,0,0],[0.5,0.3,0.9]);
        const arm=e.parts.get('铁臂');
        return {check(){},meter:()=>({label:'铁臂高度',value:arm.b.translation().y.toFixed(2)+' 格'})};
      }
    },
    slide:{
      title:'滑行',desc:'同一块水平地板，起速都是每秒 4 格。看刹住之前能滑多远。',seconds:5,
      sample:m=>slab(m,0.301),view:[3,1.2,12],
      build(e) {
        e.main.b.setLinvel({x:4,y:0,z:0},true);
        e.floor(-4,30);
        let stopped=false;
        return {
          check(){
            if (!stopped&&Math.abs(e.main.b.linvel().x)<0.01) {stopped=true;e.event('stop','停下')}
          },
          meter:()=>({label:'滑行距离',value:e.main.b.translation().x.toFixed(2)+' 格'}),
          result:()=>({stopped})
        };
      }
    },
    bounce:{
      title:'反弹',desc:'从同样的高度松手。比较第一次触地后，最低点能再离地多远。',seconds:4,
      sample:m=>slab(m,3.5),view:[0,1.75,7],
      build(e) {
        const floor=e.floor(-7,7);
        let hit=false,bounce=0;
        return {
          check() {
            if (!hit&&e.contact(e.main,floor)) {hit=true;e.event('touch','触地')}
            if (hit) {
              const b=e.main.b,q=b.rotation();
              const extent=0.8*Math.abs(2*(q.x*q.y+q.w*q.z))+
                0.3*Math.abs(1-2*(q.x*q.x+q.z*q.z))+0.6*Math.abs(2*(q.y*q.z-q.w*q.x));
              bounce=Math.max(bounce,b.translation().y-extent);
            }
          },
          meter:()=>({label:'最高反弹',value:bounce.toFixed(2)+' 格'}),
          result:()=>({bounce:I.round(bounce)})
        };
      }
    }
  };
  for (const [id,entry] of Object.entries(benches)) I.sites[id]={...entry,practice:true};
  function bench(id,material,{arm=1.5,...options}={}) {
    if (!Object.hasOwn(benches,id)||!Object.hasOwn(I.materials,material)) throw Error('试验项目或材质无效');
    if (!Number.isFinite(arm)||arm<0.6||arm>2.1) throw Error('铁臂长度范围为 0.6 至 2.1 格');
    return I.run(benches[id].sample(material,arm),id,options);
  }
  function benchReading(id,r) {
    if (id==='float') return {text:Math.round(r.immersed*100)+'%'+(r.height< -0.3?' · 沉底':' · 浮起'),fill:r.immersed};
    if (id==='strain') {
      const broken=r.breaks[0]!=null;
      return {text:Math.round(r.peaks[0]*100)+'% · '+(broken?'断开':'保持'),fill:Math.min(1,r.peaks[0]),broken};
    }
    if (id==='slide') return {text:r.far.toFixed(2)+' 格'+(r.stopped?'':' · 仍在滑'),fill:Math.min(1,r.far/20)};
    return {text:r.bounce.toFixed(2)+' 格',fill:Math.min(1,r.bounce/3.2)};
  }
  Object.assign(I,{basin,benches,bench,benchReading});
  if (typeof module!=='undefined') module.exports=I;
})();
