'use strict';
// The designs never read a course, its dimensions, its timing, or an outcome.
// Use the stock builder so that the JSON can also be opened on the bench.
const I=require('../lab.cjs');
const {part,bolt,rod}=I,{hull,fan,time,wheels}=I.plans;
const set=new Map();
function add(id,d,aim,name=d.name){
  if(set.has(id)) throw Error(id);
  d.name=name;
  try{I.validate(d)}catch(err){throw Error(id+' '+name+' '+err.message)}
  set.set(id,{id,aim,d});
}
const archive=[
  ['ferry',0,'等路接通后再开'],['glass',0,'靠软悬挂减震'],['glass',1,'让多个轮子一起跨过落差'],
  ['drop',0,'用后挡架带货，借惯性卸货'],['plate',0,'丢下尾巴后独自行驶'],
  ['ride',0,'把星标放到经过的车顶'],['ride',1,'跳到另一辆车上'],['haul',0,'带着铁件往前走'],
  ['land',0,'短暂起飞后落地'],['rings',1,'飞过中间的障碍'],['bow',1,'保持低姿态再抬臂'],
  ['feet',1,'迈步翻越路面障碍'],['gait',0,'四只脚交替落地'],['home',0,'前进后折返'],
  ['raft',1,'靠两侧浮筒保持平稳'],['sail',1,'顺风航行'],['airpost',1,'靠斜帆升空'],
  ['dive',0,'先潜后浮'],['split',0,'分开后向两边前进'],['relay',1,'底座留在原地，滑橇出去']
];
for(const [id,i,aim] of archive) add(id+i,I.example(id,0,i),aim);
function cart(speed=12,r=0.55,span=3,mat='pine',up=0){
  const y=r+0.01;
  return wheels(hull('车',mat,span,0.36,1.24,0,y+up),[0.31*span,-0.31*span],y,r,speed);
}
function block(d,id,x,w,h,m,join='bolt',base=d.parts[0],z=0,depth=1){
  const y=base.at[1]+base.size[1]/2;
  d.parts.push(part(id,[x,y+h/2,z],[w,h,depth],m));
  const l=bolt(base.id,id,[x,y,z]);
  if(join==='hinge') Object.assign(l,{kind:'pin',speed:0,limits:null});
  d.links.push(l);return d;
}
function tray(d,m,h){
  for(const s of [-1,1]) block(d,s===1?'前挡':'后挡',s*1.1,0.24,h,m);
  return d;
}
function train(speed,join){
  const d=cart(speed,0.43,2,'beech');
  const trailer=part('后斗',[-2.55,0.44,0],[2.1,0.36,1.18],'pine');
  d.parts.push(trailer);
  d.axles.push(I.pair('后斗',-3.15,0.44,0.43,speed),I.pair('后斗',-1.96,0.44,0.43,speed));
  for(const z of [-0.44,0.44]){
    const r=rod('主梁','后斗',[-1,0.44,z],[-1.5,0.44,z],join);
    d.links.push(join==='rope'?{...r,slack:0.3}:r);
  }
  return d;
}
add('wide',I.bigWheel(8),'让大轮骑过台阶');
add('brisk',cart(20),'轻车直接冲过去','燕子');
add('crawler',I.rail(3,0.75,8),'长轴距铺过缺口','长凳');
add('arch',I.arch(),'用固定高杆触碰上方物体');
add('reed',I.reed(1.6),'让高杆能弯下后回弹');
add('train',train(13,'rope'),'两节车厢靠绳子牵引','拖斗车');
add('buffers',train(18,'spring'),'让两节车厢互相缓冲','弹簧列车');
add('carton',tray(cart(13),'pine',0.55),'两端护住货箱','敞篷货车');
add('crate',tray(cart(19,0.62,3.5,'beech'),'cork',1.1),'用高挡拦住货物','软木高栏车');
add('tub',tray(cart(11,0.75,3.5),'rubber',0.42),'让货箱撞软边','橡胶小斗');
add('plow',block(cart(15,0.64,3.2,'beech'),'推板',1.4,0.3,1.1,'beech'),'用车头推走前面的东西','铲车');
add('back',block(cart(16,0.5,3,'wax'),'后挡',-0.85,0.35,0.8,'beech'),'后挡传力，滑面卸货','蜡面托车');
add('fold',block(cart(11),'旗杆',1,0.27,2.1,'pine','hinge'),'让车头的杆能自由俯仰','摆杆车');
function vane(d,speed){
  if(d.axles.length)block(d,'桨座',0,0.66,0.66,'pine','bolt',d.parts[0],0,1.24);
  const base=d.parts.at(-1),h=base.at[1]+(d.axles.length?0.14:0);
  for(const z of [-0.75,0.75]){
    const id=z>0?'近桨':'远桨';
    d.parts.push(part(id,[0,h,z],[3.4,0.22,0.26],'pine'));
    d.links.push({a:base.id,b:id,p:[0,h,Math.sign(z)*0.62],kind:'pin',limits:null,speed});
  }
  return d;
}
add('flap',vane(hull('双桨','beech',2.5,0.35,1.24,0,0.52),-4),'用旋转长桨扒地前行');
add('oars',vane(cart(12,0.47,3,'pine'),-5),'桨和轮子一起推','滚桨车');
function kit(d,id,side=2){
  return I.combine.combine(d,I.pieces[id].d,{face:side,root:id==='stilt'?1:0}).d;
}
for(const [id,aim,name] of [
  ['spring','让上层随冲击上下浮动','颠簸巴士'],['tower','前进同时把托盘升起来','移动货梯'],
  ['balloon','向上卸掉部分重量','轻气车'],['stilt','靠预压开局弹起上层','弹盖车'],
  ['sail','张帆借风或减速','风车'],['belt','用旋臂触碰沿路物体','指针车']
]) add('kit-'+id,kit(cart(13),id),aim,name);
function skid(force,m='wax'){
  return fan(hull('风橇',m,3.2,0.32,1.4),force);
}
add('sled',skid(12),'靠低摩擦滑行，尽量贴地');
add('cabin',tray(skid(19),'beech',0.64),'双挡板托货，底板滑行','有轨雪橇');
add('buoy',kit(skid(9,'cork'),'pontoon',-2),'浮筒分担重量，风扇推进','浮筒船');
add('skiff',tray(skid(8,'cork'),'cork',0.48),'防止货物在水面滑出','浅底船');
add('scoop',kit(fan(hull('橇','wax',2.5,0.4,1.4),11),'arm',1),'转臂托举前方物体','托举橇');
add('drift',kit(kit(cart(10),'spring'),'drive',-1),'软悬挂并用风扇加速','快递车');
add('ballast',block(cart(13,0.58,3.2),'配重',-1,0.55,0.55,'iron'),'压住车尾，减少向前翻倒','铁尾车');
add('light',kit(cart(17,0.43,2.7),'para'),'利用风阻缓冲落地','伞车');
const air=fan(hull('小飞艇','cork',2,0.8,1.2),6);
air.parts[0].rig='gas';
add('sledwing',air,'原地浮起后用风扇水平推','短艇');
const cargo=I.example('ride',0,1);
cargo.fans[0].control=time(2.55,0.24);
add('wait',cargo,'等车到来时跳上去','等车客');
module.exports=set;
