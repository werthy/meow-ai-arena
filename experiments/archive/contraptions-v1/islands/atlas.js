(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./bench.js'):Workshop;
  const regions={
    sea:{title:'潮汐港',theme:'水上运输',color:'#098979',map:'水线、装载和潜航'},
    sky:{title:'云雀岭',theme:'天空试飞',color:'#4674bd',map:'悬停、滑翔和着陆'},
    mill:{title:'钟表镇',theme:'机关作坊',color:'#bd610e',map:'压板、绞盘和伸缩'},
    road:{title:'风车谷',theme:'奇形赛道',color:'#aa4873',map:'转向、摆渡和行走'},
    signal:{title:'双子站',theme:'联动机关',color:'#6550a5',map:'换向、分离和接力'},
    breeze:{title:'风筝岬',theme:'无桨飞行',color:'#9a501c',map:'系留、张帆与滑翔'},
    magnet:{title:'磁石坞',theme:'隔空操作',color:'#a43532',map:'悬浮、吸附与换极'},
    station:{title:'邮车谷',theme:'搭车旅行',color:'#946111',map:'架桥、停车与接驳'},
    garden:{title:'弹簧园',theme:'弹性储能',color:'#ad3d67',map:'起跳、缓冲与支撑'},
    loom:{title:'织带坊',theme:'共用动力',color:'#315890',map:'传动、报时与打滑'}
  };
  const levels=[];
  const basic=['bolt','pin','spring','strut','wedge','rope'];
  const control=['timer','switch','release'];
  const flight=[...basic,...control,'fan'];
  const machine=[...basic,...control,'slider','winch'];
  const allWood=['pine','beech','cork'];
  const standard={mass:22,boards:12,motors:5};
  const budget=(allow,limits={},materials)=>I.kit({allow,materials,limits:{...standard,...limits}});
  const skin=(n=0)=>n.toFixed(2);
  const unit=n=>Math.max(0,Math.min(1,n));
  const centre=o=>o?.b.translation()||{x:0,y:0,z:0};
  const speed=o=>{const s=o?.b.linvel();return s?Math.hypot(s.x,s.y,s.z):0};
  const upright=o=>{const a=o?.b.rotation();return a?1-2*(a.x*a.x+a.z*a.z):0};
  const range=(value,min,max)=>value>=min&&value<=max;
  const meter=(label,value,progress,detail='')=>({label,value,progress:unit(progress),detail});
  const dist=(label,now,target,detail)=>meter(label,skin(now)+' / '+target+' 格',now/target,detail);
  const tilt=d=>Math.cos(d*Math.PI/180);

  function hold(e,seconds,title) {
    let ticks=0,best=0;
    const goal=Math.round(seconds*e.rate);
    return {
      test(ready) {
        ticks=ready?ticks+1:0;
        best=Math.max(best,ticks);
        if (ticks>=goal) e.win(title);
      },
      meter(label,detail) {
        return meter(label,skin(Math.min(ticks,goal)/e.rate)+' / '+seconds+' 秒',ticks/goal,detail);
      },
      result(){return {held:I.round(best/e.rate)}}
    };
  }
  function entered(e) {
    const seen=new Set();
    return (id,yes,title,type='point')=>{
      if (!yes||seen.has(id)||!e.design) return false;
      seen.add(id);
      e.event(type,title);
      return true;
    };
  }
  function register(region,id,options) {
    if (Object.hasOwn(I.sites,id)) throw Error('场地代号重复');
    const site={id,region,number:levels.length+1,seconds:8,...options};
    levels.push(site);I.sites[id]=site;
  }
  function note(id,level=0) {
    const site=I.sites[id];
    return typeof site.goal==='function'?site.goal(level):site.goal;
  }
  Object.assign(I,{regions,levels,register,note,
    field:{basic,control,flight,machine,allWood,budget,skin,unit,centre,speed,upright,range,
      tilt,meter,dist,hold,entered}});
  if (typeof module!=='undefined') module.exports=I;
})();
