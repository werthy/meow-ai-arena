// Starting points, not tasks. Every dial and either drawing can be changed.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./range.js'):Workshop;
  if (typeof module!=='undefined') require('./catalogue.js');
  const R=I.range;
  function bracket() {
    const p=I.pieces.bracket;
    const d=I.combine.combine(I.desk.blank(),p.d,{face:p.face}).d;
    d.name='双撑托架';
    return d;
  }
  const examples={
    own:{
      name:'我的机器',note:'两边从相同的图纸出发，试试给其中一边加上货箱。',key:'mass',values:[0,0.5],
      make:d=>d||I.desk.blank(),metric:'星标 · Y 高度'
    },
    timber:{
      name:'多高的枕木最绊脚？',note:'同一套木脚只改枕木高度。看清最先碰到枕木的是哪只脚。',
      field:{terrain:'step'},key:'step',values:[0.45,0.5],make:()=>I.sample('gait',0,4),
      metric:'星标 · 倾斜角',view:'follow'
    },
    tray:{
      name:'底柱断了，箱子还在吗？',note:'只把箱子往上挪一档。看接头断了之后，托架的底面还压在什么地方。',
      field:{mass:0.25,x:1.3,z:0.65},key:'drop',values:[0.02,0.04],make:bracket,metric:'货箱 · Y 高度'
    },
    raft:{
      name:'松木板会自己卸货吗？',note:'两只箱子体积一样。试着让箱子先压下木板，再看木板能不能自己浮回来。',
      field:{terrain:'water'},key:'mass',values:[0.3,0.9],make:()=>({...I.desk.blank(),name:'独板小船'}),
      metric:'星标 · 倾斜角'
    },
    roof:{
      name:'车过了，箱子呢？',note:'低门横梁下沿只差一档。注意区分货箱和车身的碰撞。跟拍会跟着货箱。',
      field:{terrain:'bar',mass:0.3},key:'bar',values:[1.25,1.3],make:()=>I.pieces.wagon.d,
      metric:'货箱 · X 位置',view:'follow'
    },
    brace:{
      name:'绳子能替掉斜撑吗？',note:'三角托架与两根等长的绳子。试试抬高整机，或在 X 1.3、Z 0.65 加箱子。',
      key:'rise',values:[0,0],make:(_,i)=>{
        const d=bracket();
        if (i) {
          d.name='双绳托架';
          for (const l of d.links.slice(-2)) {l.kind='rope';l.slack=0}
        }
        return d;
      },metric:'悬臂板 · Y 高度'
    },
    wind:{
      name:'风越大，飞得越远吗？',note:'一块无动力软木斜帆，观察它在空中和落地后的方向。风只对帆和气囊起作用。',
      key:'wind',values:[4.5,5.5],make:()=>I.sample('airpost',1,1.36),metric:'星标 · X 位置',view:'follow'
    },
    gap:{
      name:'能骑过多宽的缝？',note:'同样的初速和马达，改变桥面缺口。试试加长车身，或把轮轴挪到两端。',
      field:{terrain:'gap',speed:6},key:'gap',values:[1,1.5],make:()=>I.pieces.wagon.d,
      metric:'星标 · Y 高度',view:'follow'
    }
  };
  function sample(id,d=null,water=false) {
    if (!Object.hasOwn(examples,id)) throw Error('未知自由场样例');
    const o=examples[id];
    return R.pair(o.values.map((n,i)=>({
      d:o.make(d,i),spec:{terrain:id==='own'&&water?'water':'floor',...o.field,[o.key]:n}
    })));
  }
  Object.assign(R,{examples,sample});
  if (typeof module!=='undefined') module.exports=I;
})();
