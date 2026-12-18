// Small, portable mechanisms. They may be fitted to another design more
// than once. All fastenings, sensors, costs and geometry stay editable.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./combine.js'):Workshop;
  if (typeof module!=='undefined') require('./plans.js');
  const {part,bolt,rod}=I,{plan,wheels,time,fan,when}=I.plans;
  const pieces={};
  function offer(id,face,note,parts,links=[],rig=d=>d,kind='bolt') {
    const d=rig(plan(parts[0].id,parts,links));
    pieces[id]={id,d,face,kind,note};
  }
  const single=(name,w,h,z,m='pine',y=h/2+0.01)=>part(name,[0,y,0],[w,h,z],m);
  const track=(a,b,y,travel,delay)=>({kind:'slider',a,b,p:[0,y,0],travel,speed:1.6,control:time(delay)});
  offer('wagon',-2,'两对轮一起推。装在主梁下方，注意给两侧轮胎留空。',[
    single('四轮底盘',2.4,0.24,1.4,'pine',0.47)
  ],[],d=>wheels(d,[-0.87,0.87],0.47,0.46,9));
  offer('drive',-1,'朝右推，左右翻转后朝左。推力线偏离重心时会转头。',[
    single('尾风扇',0.42,0.28,0.65,'cork')
  ],[],d=>fan(d,3));
  offer('pontoon',-2,'两块软木分开排水，中间留出空间。位置越宽，倾侧时两边浮力差得越多。',[
    single('浮架',1,0.2,2.35,'pine',0.53),
    part('近浮筒',[0,0.22,0.85],[3.4,0.42,0.65],'cork'),part('远浮筒',[0,0.22,-0.85],[3.4,0.42,0.65],'cork')
  ],[bolt('浮架','近浮筒',[0,0.43,0.85]),bolt('浮架','远浮筒',[0,0.43,-0.85])]);
  offer('spring',2,'四根弹簧托住托盘。载货时会沉下去，急停会再弹起来。',[
    single('弹簧座',2.2,0.2,1.15),single('托盘',2,0.2,1.2,'pine',1.02)
  ],[-1,1].flatMap(x=>[-1,1].map(z=>rod('弹簧座','托盘',[x,0.21,0.45*z],[0.69*x,0.92,0.42*z],'spring'))));
  offer('tower',2,'两段接力升高，第二段晚 0.7 秒出发。可在接头里分别调整。',[
    single('双段升降座',1.1,0.2,0.95,'beech'),single('轨芯',0.65,0.18,0.6,'pine',0.3),
    single('升降板',1.65,0.2,1.2,'pine',0.49)
  ],[track('双段升降座','轨芯',0.21,1.5,0.25),track('轨芯','升降板',0.39,1.5,0.95)]);
  offer('rotor',3,'贴在车身侧面，沿横轴转动。装好后可以镜像到另一侧。',[
    single('偏心曲柄',0.62,0.4,0.22,'pine',0.95),part('长脚',[0,0.74,0.21],[0.29,1.46,0.2],'pine'),
    part('脚掌',[0,0.15,0.42],[0.55,0.28,0.22],'rubber')
  ],[{a:'偏心曲柄',b:'长脚',kind:'pin',p:[0,0.95,0.11],speed:-3.1,limits:null},bolt('长脚','脚掌',[0,0.15,0.31])]);
  offer('arm',1,'向上转动四分之一圈。横杆到达限位时，底盘也会受力。',[
    single('抬臂座',0.5,0.36,0.9,'beech'),part('转臂',[0.47,0.19,0.56],[1.4,0.24,0.22],'pine')
  ],[{a:'抬臂座',b:'转臂',kind:'pin',p:[0,0.19,0.45],speed:2,limits:[0,1.57],control:time(0.3)}]);
  offer('slide',1,'斜面可以改变货物运动方向。调节高度和摩擦，或者把斜面翻过来。',[
    {...single('卸货坡',1.45,0.55,1.2,'wax'),shape:'fall'}
  ]);
  offer('anchor',-2,'这块铁可以先压低重心，再脱离。选中连接它的接头修改时机。',[
    single('压舱铁',1.25,0.26,0.85,'iron')
  ],[],d=>d,'release');
  offer('sail',2,'竖起两面矮帆。需要场地有风，或者机器自己在动。',[
    single('双桅座',2,0.2,1.1,'cork'),
    {...part('前桅',[0.88,0.61,0],[0.16,0.8,1.25]),rig:'sail'},
    {...part('后桅',[-0.88,0.61,0],[0.16,0.8,1.25]),rig:'sail'}
  ],[bolt('双桅座','前桅',[0.88,0.21,0]),bolt('双桅座','后桅',[-0.88,0.21,0])]);
  offer('balloon',2,'松绳绷直后向上拉。软木气囊的净浮力约能提起 1.45 质量。',[
    single('系留座',0.65,0.24,0.6),{...single('浮囊',2.4,1.2,1.4,'cork',1.27),rig:'gas'}
  ],[{...rod('系留座','浮囊',[0,0.25,0],[0,0.67,0],'rope'),slack:0.4}]);
  offer('para',2,'将平帆展开在上方。下落时由空气托住，绳子松弛时不能推。',[
    single('伞座',1.3,0.22,0.92),{...single('平帆',3.6,0.14,2,'cork',1.36),rig:'sail'}
  ],[-1,1].flatMap(x=>[-1,1].map(z=>({...rod('伞座','平帆',[0.58*x,0.23,0.4*z],[1.55*x,1.29,0.9*z],'rope'),slack:0}))));
  offer('lift',2,'两只风扇短暂向上推。错开启动时间可以控制倾斜。',[
    single('双旋翼',1,0.18,2.6,'pine')
  ],[],d=>fan(fan(d,12,0,[0,0.1,-1],time(0,0.6)),12,0,[0,0.1,1],time(0,0.6)));
  offer('sled',1,'与主梁失去最后一条连接后，延迟半秒向右滑。能否出去还取决于落地姿势。',[
    single('接力滑块',1.2,0.34,0.8,'wax')
  ],[],d=>fan(d,5,90,undefined,when('loose','接力滑块',0.5)),'release');
  offer('stilt',-2,'压好的弹簧腿。行程决定能伸多远。装在下方，改变阻尼，看它会跳起来还是慢慢站高。',[
    single('弹簧腿',1.6,0.21,1.1,'pine',0.355),single('脚底板',1.7,0.24,1.15,'cork')
  ],[{a:'脚底板',b:'弹簧腿',kind:'shock',p:[0,0.25,0],travel:1,stiffness:56,damping:1}]);

  offer('belt',2,'黄轮带蓝轮反向转。选中第二根转轴，把交叉传动带改成平行，或调转速倍数。',[
    single('双轴皮带架',3,0.54,0.6,'beech'),part('黄轮臂',[-0.87,0.28,0.42],[1.42,0.23,0.24],'pine'),
    part('蓝轮臂',[0.87,0.28,0.42],[1.18,0.23,0.24],'pine')
  ],[
    {a:'双轴皮带架',b:'黄轮臂',kind:'pin',p:[-0.87,0.28,0.3],speed:2,limits:null},
    {a:'双轴皮带架',b:'蓝轮臂',kind:'pin',p:[0.87,0.28,0.3],speed:0,limits:null,belt:{from:'黄轮臂',ratio:-1.5,torque:4}}
  ]);
  offer('bracket',2,'长板只靠转轴会垂下来。两根斜撑和转轴围成三角形，能托住悬空的一端。试试删去斜撑，或把它换成只会拉的绳子。',[
    single('托架立柱',1.15,1.46,0.88,'pine'),part('悬臂板',[1.15,1.34,0.65],[2.4,0.24,0.42],'pine')
  ],[
    {kind:'pin',a:'托架立柱',b:'悬臂板',p:[0.14,1.34,0.44],speed:0,limits:null},
    rod('托架立柱','悬臂板',[-0.51,0.18,0.44],[1.7,1.22,0.65],'strut'),
    rod('托架立柱','悬臂板',[0.51,0.18,0.44],[2.2,1.22,0.65],'strut')
  ]);
  I.pieces=pieces;
  if (typeof module!=='undefined') module.exports=I;
})();
