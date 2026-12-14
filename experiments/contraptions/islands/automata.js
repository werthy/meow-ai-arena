(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./plans.js'):Workshop;
  const {part,bolt,materialKeys}=I;
  const {hull,plan,time,when,fan,wheels,add}=I.plans;
  const rhythm=(pattern,beat)=>({...time(),pattern,beat});
  add('home','折返邮车',['多久反转','秒',0.5,3.5,0.05],2.3,[1.6,2,2.5],n=>
    wheels(hull('折返邮车','pine',2.6,0.36,1,0,0.58),[-0.9,0.9],0.51,0.5,9,rhythm('turn',n)),
    '换向以后还有一段刹车距离。「看受力」里轮对变成反转时，记一下星标的位置。');
  add('home','反风蜡橇',['多久反推','秒',0.5,2.5,0.05],1.2,[1.25,1.5,1.65],n=>
    fan(hull('反风蜡橇','wax',2.6,0.36,1,0,0.21),4,90,undefined,rhythm('turn',n)),
    '不装轮子，靠蜡板滑过去。风扇反向推时，板子还会继续滑很远。把底板换成别的材料试试。');

  add('split','分家兄弟',['轮速','弧度/秒',1,16,0.5],10,[9,8,7],v=>{
    const d=plan('分家兄弟',[]);
    for (const s of [-1,1]) {
      const id=s>0?'东车':'西车';
      d.parts.push(part(id,[1.25*s,0.55,0],[2.5,0.36,1],'pine'));
      wheels(d,[-0.7,0.7].map(x=>x+1.25*s),0.46,0.45,v*s,when('loose','东车',0.1),id);
    }
    d.links.push({...bolt('西车','东车',[0,0.55,0]),kind:'release',control:time(0.23)});
    return d;
  },'两边轮子都在等东车从星标脱离。跑得慢一点，后轮来得及把前轮的活接上。');
  add('split','横行蟹',['每段行程','格',0.5,4,0.05],1.6,[1.6,2.45,3.35],travel=>{
    const d=hull('横行蟹','iron',1.8,0.45,0.9);
    for (const s of [-1,1]) {
      const mid=s<0?'西臂':'东臂',toe=s<0?'西脚':'东脚';
      d.parts.push(part(mid,[s*1.2,0.25,0],[0.6,0.32,0.55],'pine'),part(toe,[s*1.96,0.235,0],[0.92,0.44,0.82],'wax'));
      for (const [a,b,x] of [['主梁',mid,0.9],[mid,toe,1.5]]) {
        d.links.push({kind:'slider',a,b,p:[s*x,0.25,0],travel,speed:1.6,control:time(0.1)});
      }
    }
    return d;
  },'用铸铁压住中心，四段臂分两边向外展开。最外面的脚换成蜡板，贴地滑行也能压住砖。');

  add('pulse','伸缩报时鸟',['每拍时长','秒',0.2,4,0.05],0.55,[0.55,0.75,0.9],beat=>{
    const d=I.sample('lift',0,1.75);
    d.name='伸缩报时鸟';d.parts.reverse();
    for (const l of d.links) l.control=rhythm('cycle',beat);
    return d;
  },'把「双层升降机」翻成由托盘带星，来回伸缩。换向太早够不着高灯，太晚又赶不及做完。');
  add('pulse','落钟吊笼',['每拍时长','秒',0.5,5,0.05],1.9,[1.9,2.45,2.8],beat=>{
    const d=I.sample('well',1,3.8);
    d.name='落钟吊笼';
    for (const l of d.links) if (l.kind==='winch') l.control=rhythm('cycle',beat);
    return d;
  },'借用井架，两根绳交替收紧、放长。卷扬不会把吊笼推下去。两根绳的节拍只要差一点，吊笼就会摇起来。');

  add('relay','看门搭档',['离车后等待','秒',0,5,0.05],0,[1.4,2.25,3.1],delay=>{
    const d=I.sample('plate',0,0.25);
    d.name='看门搭档';d.parts.reverse();
    for (const a of d.axles) a.control=when('loose','主梁',delay);
    return d;
  },'看门的车尾带星。前车和车尾失去连接才开始计时。太早顶在门上，起步时会来不及把后轮带过去。');
  add('relay','细颈蜡橇',['接缝材料','',0,materialKeys.length-1,1,materialKeys.map(m=>I.materials[m].label)],2,[3,3,3],n=>{
    const d=hull('细颈蜡橇','iron',2,0.53,1.2,-2.55);
    d.parts.push(part('细颈',[-1.4,0.18,0],[0.3,0.14,0.14],materialKeys[n]),
      part('滑板',[0,0.18,0],[2.5,0.34,1.1],'wax'));
    d.links.push(bolt('主梁','细颈',[-1.55,0.18,0]),bolt('细颈','滑板',[-1.25,0.18,0]));
    return fan(d,10,90,[0,0.18,0],time(3),0,'滑板');
  },'没有脱扣器。风扇能把细颈拉开，蜡板就能出门。把防断打开再跑一遍，看看留下的是哪一截。');
  if (typeof module!=='undefined') module.exports=I;
})();
