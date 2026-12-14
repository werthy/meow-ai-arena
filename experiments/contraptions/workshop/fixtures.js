(function () {
  'use strict';
  const W=typeof module !== 'undefined'?require('./courses.js'):Workshop;
  const part=(id,at,size,material='pine')=>({id,at,size,material});
  const pair=(on,x,y,radius,speed)=>({on,at:[x,y],radius,speed});
  const bolt=(a,b,p)=>({a,b,p,kind:'bolt'});
  const hinge=(a,b,p,speed,limits)=>({a,b,p,kind:'pin',speed,limits});
  const rod=(a,b,p,q,kind='strut')=>({a,b,p,q,kind});
  function arch({leg='beech',x=0.65,brace=false,speed=6,width=0.32}={}) {
    const parts=[part('车梁',[0,0.55,0],[2.5,0.34,1.04],'beech'),
      part('铃杆',[x,1.92,0],[width,2.4,0.65],leg)];
    const axles=[-0.94,0.94].map(t=>pair('车梁',t,0.43,0.42,speed));
    const links=[bolt('车梁','铃杆',[x,0.72,0])];
    if (brace) links.push(rod('车梁','铃杆',[-1.1,0.72,0],[x,2.56,0]));
    return {name:brace?'斜撑车':'独杆车',parts,axles,links};
  }
  function reed(height=1.1) {
    const d=arch({speed:8});
    d.name='点头草 · '+height.toFixed(1);
    d.links=[hinge('车梁','铃杆',[0.49,0.72,0],0,[0,1.44]),
      rod('车梁','铃杆',[1.22,0.72,0],[0.65,height,0],'spring')];
    return d;
  }
  function post({material='beech',speed=12,split=true}={}) {
    const parts=split?[part('后梁',[-0.675,0.79,0],[1.35,0.32,1.05],material),
      part('前梁',[0.675,0.79,0],[1.35,0.32,1.05],material)]:
      [part('长板',[0,0.79,0],[2.7,0.32,1.05],material)];
    const links=split?[bolt('后梁','前梁',[0,0.79,0])]:[];
    const axles=[pair(parts[0].id,-1.05,0.71,0.7,speed),pair(parts.at(-1).id,1.05,0.71,0.7,speed)];
    return {name:split?'两截快递':'整板快递',parts,links,axles};
  }
  function lift(drive=2.4) {
    const parts=[part('长座',[-0.435,0.17,0],[3.03,0.32,1.52],'beech'),
      part('灯台',[1.75,0.67,0],[1.66,0.24,1.42])];
    const links=[];
    for (const [id,x,z] of [['近臂',1.32,0.47],['远臂',2.18,-0.47]]) {
      parts.push(part(id,[x-1.225,0.44,z],[2.45,0.22,0.3],'beech'));
      links.push(hinge('长座',id,[x-2.45,0.33,z],drive,[0,0.92]),
        hinge(id,'灯台',[x,0.55,z],0,[-1.7,0]));
    }
    return {name:'双臂灯台',parts,links,axles:[]};
  }
  function scale(height=0.6,tied=false) {
    const parts=[part('灯台',[1.75,3.19,0],[1.66,0.24,1.42])];
    const links=[];
    for (const [tag,x,z] of [['近',1.32,0.47],['远',2.18,-0.47]]) {
      const a=x-2.45,post=tag+'柱',arm=tag+'臂',weight=tag+'砣';
      parts.push(part(post,[a+0.39,1.43,z],[0.78,2.84,0.7],'beech'),
        part(arm,[x-2.275,2.96,z],[4.55,0.22,0.4],'beech'),
        part(weight,[a-1.7,2.85-height/2,z],[0.8,height,0.55],'iron'));
      links.push(hinge(post,arm,[a,2.85,z],0,[0,1.1]),
        hinge(arm,'灯台',[x,3.07,z],0,[-1.8,0]),
        bolt(arm,weight,[a-1.7,2.85,z]));
    }
    if (tied) links.push(rod('近柱','远柱',[-0.74,2.73,0.12],[0.12,2.73,-0.12]));
    return {name:tied?'连柱灯架':'不插电 · '+height.toFixed(1),parts,links,axles:[]};
  }
  function walker({cross=false,r=0.93,t=cross?0.24:0.28,speed=cross?4.2:3.2,
                   material='beech'}={}) {
    const y=r+0.012;
    const parts=[part('脊梁',[0,y,0],[2.8,0.36,1.12],'beech')],links=[];
    for (const x of [-1.14,1.14]) for (const s of [-1,1]) {
      const tag=(x<0?'后':'前')+(s<0?'远':'近');
      const arm=tag+'脚',bar=tag+'横木';
      parts.push(part(arm,[x,y,s*0.68],[t,2*r,0.24],material));
      links.push(hinge('脊梁',arm,[x,y,s*0.56],-speed,null));
      if (cross) {
        parts.push(part(bar,[x,y,s*0.92],[2*r,t,0.24],material));
        links.push(bolt(arm,bar,[x,y,s*0.8]));
      }
    }
    return {name:cross?'十字脚 · '+W.materials[material].label:'高跷虫',parts,links,axles:[]};
  }
  function bigWheel(speed=7) {
    const parts=[part('长梁',[0,1.02,0],[3,0.32,1.05],'beech')];
    const axles=[-1.2,1.2].map(x=>pair('长梁',x,0.94,0.93,speed));
    return {name:'大脚轮',parts,links:[],axles};
  }
  function rail(n=4,r=0.58,speed=15,drive='all') {
    const y=r+0.01,parts=[part('邮板',[0,y+0.08,0],[4.5,0.32,1.05],'beech')];
    const axles=[];
    for (let i=0;i<n;i++) {
      const powered=drive==='all'||(drive==='front'?i>=n/2:i<n/2);
      axles.push(pair('邮板',-1.95+3.9*i/(n-1),y,r,powered?speed:0));
    }
    return {name:n===4?'八轮邮板':2*n+' 轮邮板',parts,links:[],axles};
  }
  // Designs are kept separate from construction rules and course judges.
  const designs={
    plain:arch(), braced:arch({brace:true}), low:reed(1), high:reed(1.1), taut:reed(2.9),
    parcel:post(), long:post({split:false}), heavy:{...post({material:'iron'}),name:'铸铁快递'},
    feet:walker(), tires:bigWheel(), pine:walker({cross:true,material:'pine'}),
    beech:walker({cross:true}), lift:lift(), haste:{...lift(3),name:'快抬灯台'},
    light:scale(), weight:scale(0.7), tied:scale(0.6,true),rail:rail()
  };
  Object.assign(W,{part,pair,bolt,hinge,rod,arch,reed,post,lift,scale,walker,bigWheel,rail,designs});
  if (typeof module !== 'undefined') module.exports=W;
})();
