// Suggested pairs are ordinary drawings. The same inputs drive the notebook
// in the browser and the reproducible parameter sweep in survey.cjs.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const pages={};
  function add(id,question,left,right,index=0,level=0,view='wide') {
    pages[id]={id,question,values:[left,right],index,level,view};
  }
  add('raft','把船身从榉木换成松木，先变的是吃水，还是速度？',0,1);
  add('tide','只把底板加厚，偏在一边的箱子还会滑走吗？',0.8,0.55);
  add('strait','风扇的朝向只差一度，货箱都能穿过门吗？',-29,-30,0,0,'top');
  add('dive','压铁长 0.05 格，潜得更深的那艘还能上来吗？',1.9,1.95,0,0,'side');
  add('hover','风扇中间会停转。早停一点，会一直往下掉吗？',0.65,0.6);
  add('land','落地的两架飞机，哪架能把翅膀留在身上？',0.46,0.49);
  add('rings','推力多持续 0.01 秒，碰到的会是哪一环？',0.49,0.5,0,1);
  add('drop','邮车卡在近岸时，箱子还有机会过峡谷吗？',15,16);
  add('plate','只晚松开 0.05 秒，车尾还压得住开关吗？',1.45,1.5);
  add('lift','把伸缩轨拉得更长，货箱会在库位里待得更久吗？',1.85,1.55);
  add('well','多收半格绳，吊篮能多升半格吗？',2.75,3.25);
  add('marble','木架倒下之后，金球还会照着原来的方向滚吗？',0.5,0.55,0,1);
  add('turn','只改远侧车轮，哪一侧的轮子会走外圈？',14,10,0,0,'top');
  add('ferry','谁先到桥头，谁就能先上桥吗？',0,0.8);
  add('feet','同样的十字脚，榉木和松木哪一种能多走几步？',1,0);
  add('glass','慢一点，玻璃箱就更安全吗？',11,5);
  add('home','让车轮反转，车身还会往前冲多远？',2.3,2);
  add('split','两边都压到了，能一起亮够 0.85 秒吗？',8.5,9);
  add('pulse','报时鸟的每一拍短一点，会更早碰到高音线吗？',0.65,0.7);
  add('relay','星星得留在家里，谁能出门敲铃？',3,2,1);
  add('moor','多放一点绳，云灯能留在灯框里吗？',2.2,2.95);
  add('sail','同一股风，帆越高就能跑得越远吗？',1.1,3);
  add('canopy','气垫再宽一丁点，箱子会更稳吗？',1.8,1.7,1);
  add('airpost','飞毯已经搭上小岛了，它会留下来吗？',1.36,1.38,1,1);
  add('balance','刚才还稳稳的货台，五秒以后会怎样？',12,16);
  add('sort','磁片往前挪 0.05 格，两辆车能分得多开？',1.95,2,0,0,'top');
  add('tram','磁片晚 0.05 秒换色，列车能走得更远吗？',0.85,0.9);
  add('haul','通电久一点，铁箱就一定落得更远吗？',1.7,1.85,1,-1);
  add('viaduct','刚好搭上两端，邮车一上桥会发生什么？',3.7,3.8);
  add('brake','同一块软木，切成四段再接起来能让邮车停得更轻吗？',1,4,0,1);
  add('ride','风扇只开 0.22 秒。早跳 0.05 秒，还搭得上车吗？',3.05,3,1,0,'side');
  add('tow','滑橇推力加大，能把远处的邮车拖得更快吗？',3,14,1,1);
  add('skip','跳得越高，落地后站得越稳吗？',0,0.2,0,1,'side');
  add('bow','一样的蜡帽，收起来快的会先敲到钟吗？',10,20,0,0,'side');
  add('pillow','把床脚向外挪一点，玻璃箱还接得住吗？',1.27,1.28,1,1);
  add('brace','两只脚都碰到了墙，哪一种会滑下去？',0,5);
  add('duet','开头两针都亮，慢 2% 的蓝针到第三圈还能合上吗？',1,0.98,0,0,'side');
  add('weight','秤砣加长，另一头就能抬得更高吗？',1.65,2,0,1,'side');
  add('slip','右臂卡住，传动带松一点能让左臂接着转吗？',8,0.5,0,1,'side');
  add('gait','四块木脚只用一台电机，跑得更急就能过坎吗？',4,5);

  function entry(page,n) {
    const {id,index,level}=page;
    const p=I.presets[id][index];
    const step=Math.round((n-p.min)/p.step);
    if (!Number.isFinite(n)||n<p.min||n>p.max||Math.abs(n-(p.min+step*p.step))>1e-6) {
      throw Error('试验值不在可用刻度内');
    }
    const d=I.sample(id,index,n,level);
    I.validate(d,I.sites[id].kit);
    return {id,index,level,d,n,custom:false,reference:false,off:false,safe:false,rule:null};
  }
  I.notebook={pages,entry};
  if (typeof module!=='undefined') module.exports=I;
})();
