// Field combinations and hand-built examples live outside the JSON task file.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./circuit.js'):Workshop;
  const C=I.circuit,{make,all,template}=C;
  const {time,when,hull}=I.plans,{part,bolt}=I;
  function ticket(sensor=true) {
    const y=1.08+0.16;
    const d=hull(sensor?'碰触车票':'定时车票','rubber',1.1,0.16,0.63,0,1.08+0.16/2);
    d.parts.push(part('亭顶',[0.5,y+0.15,0],[3.4,0.3,2.95],'beech'));
    for (const z of [-1.25,1.25]) for (const x of [-0.96,1.96]) {
      const id=(z>0?'近':'远')+(x>0?'右柱':'左柱');
      d.parts.push(part(id,[x,(y+0.01)/2,z],[0.25,y-0.01,0.35],'beech'));
      d.links.push(bolt('亭顶',id,[x,y,z]));
    }
    // The flap is a short passive pendulum offset from the ticket. Deflecting
    // it clears the way for the trolley and starts the contact clock.
    d.parts.push(part('门帘',[0.65,(y+0.68)/2,0.45],[0.16,y-0.68,0.14],'cork'));
    d.links.push({kind:'pin',p:[0.65,y,0.45],a:'亭顶',b:'门帘',speed:0,limits:null});
    d.links.push({...bolt('主梁','亭顶',[0,y,0]),kind:'release',control:sensor?when('touch','门帘'):time(3.91)});
    return d;
  }
  function dial(id,index,initial,solution) {
    const {min,max,step,label,unit,choices}=I.presets[id][index];
    return {min,max,step,label,unit,choices,initial,solution,drawing:n=>I.sample(id,index,n)};
  }
  const sets={
    post:{
      build:()=>make('六班邮车',[...all('ride'),...['ridge','express','order'].map(template)],
        {allow:['bolt','pin','release','timer','switch'],limits:{motors:0,boards:8}}),
      dial:{min:0,max:1,step:1,initial:0,solution:1,label:'放票方式',choices:['定时 3.91 秒','碰到门帘'],drawing:n=>ticket(!!n)},
      clue:'机器没有电机。亭子下挂着一张票和一小片门帘。只改脱扣的启动条件，能让它赶上不同车速吗？'
    },
    net:{
      build:()=>make('不许预存弹力',all('pillow'),{limits:{energy:0}}),
      dial:dial('pillow',1,1.28,1.27),
      clue:'同一张弹簧床，接住三种高度落下的玻璃箱。限制初始储能，仍可让普通弹簧在接触后变形。'
    },
    crab:{
      build:()=>make('压砖兼推车',[{id:'split',level:0},template('boost')],{limits:{boards:5,motors:4}}),
      dial:dial('split',1,1.6,2.45),
      clue:'同一副伸缩臂，既要压住两块砖，还得把停着的邮车推上坡。星标要不要动？'
    },
    sea:{
      build:()=>make('三闸与漂木',[...all('dive'),template('dive')],{limits:{boards:2}}),
      dial:dial('dive',0,1.9,2),
      clue:'只带两块梁，穿过三档海闸和漂木港。看压铁什么时候离开船底。'
    },
    walls:{
      build:()=>make('三口井',all('brace'),{limits:{boards:3}}),
      dial:dial('brace',0,2,5),
      clue:'井变宽，脚垫够得着墙，还能一直挂住吗？'
    },
    arch:{
      build:()=>make('三次低头',all('bow'),{limits:{boards:2,motors:2}}),
      dial:dial('bow',0,20,17),
      clue:'同一辆敲钟车，依次遇到三道更低的门。观察它钻门后抬头的速度。'
    },
    duet:{
      build:()=>make('钟楼三层',all('duet'),{limits:{boards:3,motors:1,belts:1}}),
      dial:{min:0,max:1,step:1,initial:0,solution:1,label:'报时方法',choices:['一根长针','两根短针'],
        drawing:n=>n?I.sample('duet',0,1):I.sample('duet',1,2.18)},
      clue:'两种装置都只有一台电机。一根大横针能一圈报两次，遇到不同高度的光点，还能保持这个优势吗？'
    }
  };
  for (const s of Object.values(sets)) {
    s.start=()=>s.dial.drawing(s.dial.initial);
    s.example=()=>s.dial.drawing(s.dial.solution);
  }
  Object.assign(C,{sets,ticket});
  if (typeof module!=='undefined') module.exports=I;
})();
