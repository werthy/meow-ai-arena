// A test floor with no judge. Transform dynamic bodies together only after
// the builder has validated the original local drawing and its joint frames.
(function () {
  'use strict';
  const I=typeof module!=='undefined'?require('./atlas.js'):Workshop;
  const {centre,speed}=I.field;
  const skin=x=>(Math.abs(x)<0.005?0:x).toFixed(2);
  const terrains={floor:'平地',water:'水池',step:'枕木',bar:'低门',gap:'断桥'};
  // label, lower bound, upper bound, dial step, initial value, unit
  const params={
    rise:['整机抬高',0,6,0.05,0,'格'],
    speed:['起步横速',-8,8,0.1,0,'格/秒'],
    wind:['左右风',-10,10,0.1,0,'格/秒'],
    current:['左右水流',-3,3,0.1,0,'格/秒'],
    step:['枕木高度',0.1,2.5,0.05,0.3,'格'],
    bar:['门底净高',0.2,5,0.05,1.5,'格'],
    gap:['桥面缺口',0.25,8,0.05,3,'格'],
    mass:['货箱质量',0,6,0.05,0,''],
    x:['放箱 X',-4,2.8,0.05,0,'格'],
    z:['放箱 Z',-2,2,0.05,0,'格'],
    drop:['箱底离机顶',0.02,5,0.02,0.02,'格']
  };
  const fmt='islands-lab-1';
  function usable(s) {
    return ['rise','speed','wind',...(s.terrain==='water'?['current']:s.terrain==='floor'?[]:[s.terrain]),
      'mass',...(s.mass?['x','z','drop']:[])];
  }
  function normalize(input={}) {
    if (!input||typeof input!=='object'||Array.isArray(input)) throw Error('请给出一组场地设置');
    const keys=['terrain','off','safe',...Object.keys(params)];
    if (Object.keys(input).some(k=>!keys.includes(k))) throw Error('未知的场地设置');
    const spec={terrain:'floor',off:false,safe:false,...input};
    if (typeof spec.terrain!=='string'||!Object.hasOwn(terrains,spec.terrain)) throw Error('未知地形');
    if (typeof spec.off!=='boolean'||typeof spec.safe!=='boolean') throw Error('断电和防断必须是开关');
    for (const [k,[name,min,max,step,initial]] of Object.entries(params)) {
      if (!Object.hasOwn(input,k)) spec[k]=initial;
      const n=spec[k],tick=(n-min)/step;
      if (!Number.isFinite(n)||n<min||n>max||Math.abs(Math.round(tick)-tick)>1e-6) {
        throw Error(name+'取值 '+min+' 到 '+max+'，每档 '+step);
      }
      spec[k]=+n.toFixed(3);
    }
    return spec;
  }
  function build(e,s) {
    const water=s.terrain==='water';
    const fleet=e.all.filter(o=>o.own);
    if (!fleet.length) throw Error('自由场需要一张图纸');
    if (s.wind) e.wind=[s.wind,0,0];
    if (water) I.basin(e,-32,32,0,s.current,0,-5,16);
    else if (s.terrain==='gap') {
      for (const [a,b] of [[-65,4],[4+s.gap,65]]) {
        e.item('land',[(a+b)/2,-2,0],[b-a,4,12],{fixed:true});
      }
      e.floor(4,4+s.gap,-4,0,12,'bed');
    } else e.floor(-65,65);
    let barrier;
    if (s.terrain==='step') barrier=e.item('step',[4.3,s.step/2,0],[0.6,s.step,12],{fixed:true});
    if (s.terrain==='bar') barrier=e.item('bar',[4.3,s.bar+0.27,0],[0.6,0.54,12],{fixed:true});
    const launch=(o,dy=0)=>{
      const [x,y,z]=o.at;
      if (dy) o.b.setTranslation({x,y:y+dy,z},true);
      if (s.speed) o.b.setLinvel({x:s.speed,y:0,z:0},true);
    };
    for (const o of fleet) launch(o,s.rise);
    const top=Math.max(...fleet.map(o=>o.at[1]+o.size[1]/2))+s.rise;
    const cargo=s.mass?e.item('package',[s.x,top+s.drop+0.35,s.z],[0.84,0.7,0.76],{mass:s.mass,friction:0.55}):null;
    if (cargo) launch(cargo);
    const low=water||s.terrain==='gap'?-5.15:-1.5;
    const high=Math.max(5.8,top+1+(cargo?s.drop+0.7:0));
    e.site.height=high-low;
    e.site.view[1]=(low+high)/2;
    let first=null,hit=null,boxHit=null,wet=null,impact=null,departed=null,pit=null;
    return {
      check() {
        if (first===null&&cargo&&e.touched(cargo)) {
          first=e.index;e.event('touch','货箱碰到机器');
        }
        if (barrier&&hit===null&&e.touched(barrier)) {
          hit=e.index;e.event('touch','碰到'+terrains[s.terrain]);
        }
        if (barrier&&cargo&&boxHit===null&&e.contact(cargo,barrier)) {
          boxHit=e.index;e.event('touch','货箱碰到'+terrains[s.terrain]);
        }
        if (s.terrain==='gap'&&pit===null&&fleet.some(o=>e.contacts(o,b=>b.kind==='bed'))) {
          pit=e.index;e.event('touch','碰到桥底');
        }
        if (water&&wet===null&&fleet.some(o=>o.wet>0)) {
          wet=e.index;e.event('touch','第一次入水');
        }
        if (impact===null&&fleet.some(o=>e.contacts(o,b=>b.kind==='land'||b.kind==='bed'))) {
          impact=e.index;e.event('touch',water?'触底':'第一次触地');
        }
        if (first!==null&&departed===null&&!e.touched(cargo)) {
          departed=e.index;e.event('touch','货箱第一次离开接触面');
        }
      },
      meter() {
        const p=centre(e.main);
        const angle=Math.acos(Math.min(1,Math.max(-1,I.field.upright(e.main))))*180/Math.PI;
        return {label:'星标',value:'X '+skin(p.x)+'　Y '+skin(p.y),detail:cargo?'箱高 '+skin(centre(cargo).y):
          '速度 '+skin(speed(e.main))+' · 倾斜 '+Math.round(angle)+'°',angle,speed:speed(e.main),wet:e.main.wet};
      },
      result() {
        return {range:{touch:first,departed,barrier:hit,boxHit,pit,water:wet,floor:impact,
          star:{...centre(e.main)},cargo:cargo?{...centre(cargo)}:null}};
      }
    };
  }
  function compile(input) {
    const spec=normalize(input),sea=spec.terrain==='water';
    return {id:'range',title:'自由场',kit:I.kit(),practice:true,seconds:8,range:spec,
      region:sea?'sea':'road',view:[1.7,sea?0.3:2.2,14],height:sea?10.8:8,angle:sea?0.17:0.22,
      build:e=>build(e,spec)};
  }
  const experiment=(d,range={},record=true)=>I.run(d,'range',{range,record});
  function lane(input) {
    if (!input?.d||!input.spec) throw Error('每一侧都需要图纸和场地');
    const d=I.parse(JSON.stringify(input.d));
    return {d,spec:normalize(input.spec)};
  }
  function pair(rows) {
    if (!Array.isArray(rows)||rows.length!==2) throw Error('自由场需要两组设置');
    return {format:fmt,lanes:rows.map(lane)};
  }
  function parse(raw) {
    if (typeof raw!=='string'||raw.length>70000) throw Error('自由场文件上限 70000 字');
    const data=JSON.parse(raw);
    if (data?.format!==fmt) throw Error('请使用自由场导出的文件');
    return pair(data.lanes);
  }
  I.range={terrains,params,normalize,compile,experiment,pair,parse,usable,lane};
  if (typeof module!=='undefined') module.exports=I;
})();
