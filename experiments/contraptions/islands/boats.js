(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,bolt}=I;
  const {add,hull,time,fan}=I.plans;
  add('raft','摇摆舢板',['船体','',0,2,1,['榉木','松木','软木']],0,[1,1,2],
    n=>fan(hull('摇摆舢板',['beech','pine','cork'][n],3,0.5,1.4),3),
    '同一条小船，榉木下沉，松木能浮但吃水深，软木还有更多浮力用来托货。');
  add('raft','双筒水橇',['浮筒','',0,2,1,['榉木','松木','软木']],1,[2,2,2],n=>{
    const d=hull('双筒水橇','pine',2.8,0.16,2.4,0,0.49);
    for (const z of [-0.9,0.9]) {
      const id=z<0?'远侧浮筒':'近侧浮筒';
      d.parts.push(part(id,[0,0.21,z],[3.4,0.4,0.6],['beech','pine','cork'][n]));
      d.links.push(bolt('主梁',id,[0,0.41,z]));
      fan(d,2,90,[0,0.15,z],undefined,0,id);
    }
    return d;
  },'主梁是甲板，两侧的浮筒负责提供浮力。可以把一只浮筒改成另一种材质，看它往哪边歪。');
  add('tide','偏心浮台',['浮台厚度','格',0.3,1.8,0.05],0.55,[0.6,0.8,1.2],
    h=>hull('偏心浮台','cork',4,h,2.8,0.8),
    '浮台向右倾时，右端排开的水会变多。板太薄，整端没入水里也扶不回来。');
  add('strait','侧风信使',['风扇偏航','°',-65,5,1],-29,[-16,-30,-50],
    yaw=>fan(hull('侧风信使','cork',3.4,0.5,2),6,90,[0,0.3,0],time(0.4),yaw),
    '在俯视镜头下看船头。船身擦到浮标会偏转，哪怕货箱离门心只差一点。');
  function sub(size,release) {
    const d=hull(release?'定时潜艇':'触底蝉','cork',3,0.5,1.2,0,0.71);
    d.parts.push(part('压铁',[0,0.26,0],[size,0.4,1],'iron'));
    const joint=bolt('主梁','压铁',[0,0.46,0]);
    if (release) Object.assign(joint,{kind:'release',control:time(release)});
    d.links.push(joint);
    return fan(d,5,90,[0,0.48,0],time(0.65));
  }
  add('dive','触底蝉',['压铁长度','格',1.2,2.5,0.05],1.9,[2,2,2],size=>sub(size),
    '压铁既帮它下潜，也决定触底时接头要扛多大的力。把「防断」打开，再看同一台机器。');
  add('dive','定时潜艇',['脱扣时刻','秒',0.5,7,0.1],2.4,[4.5,4.5,4.5],delay=>sub(1.8,delay),
    '脱得早会顶着闸底，脱得晚可能来不及上浮。这个版本靠定时脱扣。');
  if (typeof module!=='undefined') module.exports=I;
})();
