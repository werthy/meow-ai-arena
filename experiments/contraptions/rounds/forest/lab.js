// One practice API for the browser, the local SDK and the competition operator.
(function(){
  'use strict';
  const node=typeof module!=='undefined',F=node?require('../../challenges/forest/run.js'):Bay.forestry;
  const money=n=>(n/100).toFixed(2),round=n=>+n.toFixed(3);
  function samples(){
    return [{name:'标准场',changes:{}},{name:'重木',changes:{mass:.50}},
      {name:'向北偏转',changes:{heading:-6}},{name:'换泊位',changes:{berth:.8}},
      ...[7,16,29].map(seed=>({name:'练习 '+seed,changes:F.sample(seed)}))];
  }
  function aggregate(scores){
    if(!scores.length)throw Error('需要至少一个成绩');
    const cents=scores[0].cents;
    let worst=5,wins=0,total=0,steps=0;
    for(const s of scores){
      if(s.cents!==cents)throw Error('同一轮须保持整机报价不变');
      worst=Math.min(worst,s.points);wins+=Number(s.points===5);
      total+=s.points;steps+=s.step??0;
    }
    return {runs:scores.length,worst,wins,total,cents,steps};
  }
  function compare(a,b){
    if(a.runs!==b.runs)throw Error('比较须使用同一组场地');
    return b.worst-a.worst||b.wins-a.wins||b.total-a.total||
      (a.total?a.cents-b.cents||a.steps-b.steps:0);
  }
  function diagnosis(r){
    const v=r.result;
    switch(v.phase){
      case 0:return v.maxHit?'接近速度最高 '+v.maxHit+' 米/秒，未达到撞断或连续锯切条件':'树仍直立，检查接触面与接近方向';
      case 1:return v.firstLand?'原木已落地，还未在林场持续托离地面':'树已断，原木尚未落地';
      case 2:return v.carry<50?'有效承载 '+v.carry+' / 50 米，检查途中掉货或落地':'有效距离足够，抵港时要仍带着木头';
      case 3:return '已抵港，检查货物是否完整进舱、与车分离并连续停稳 1.5 秒';
      case 4:return !v.aboard?'原木离开验收状态，返程要继续留在船上':v.breaks.some(Boolean)?
        '交货后仍有车件断开，检查接头':'货已留船，完整退回出发区并停稳一秒';
      default:return '整根木头留在船上，整车已回到林场';
    }
  }
  function report(r){
    const v=r.result;
    return {scenario:r.scenario,limit:r.ticks/r.fps,partial:r.practice,
      score:r.score,price:money(r.score.cents),phase:F.phases[v.phase],seconds:r.score.step?round(r.score.step/r.rate):null,
      marks:v.marks.map(n=>round(n/r.rate)),method:v.method,firstLand:v.firstLand?round(v.firstLand/r.rate):null,
      carry:v.carry,held:v.held,aboard:v.aboard,broken:v.breaks.filter(Boolean).length,note:diagnosis(r)};
  }
  function trace(r,dt=1){
    if(!r.frames)throw Error('采样须开启 record');
    if(!Number.isFinite(dt)||dt<1/60||dt>120)throw Error('采样间隔为 1/60 至 120 秒');
    const end=r.result.step?Math.ceil(r.result.step/3):r.ticks,frames=[];
    for(let i=0;;i++){
      const tick=Math.min(end,Math.round(i*dt*r.fps)),m=r.meters[tick],pos=tick*r.stride;
      frames.push([tick/r.fps,m.phase,...r.frames.subarray(pos,pos+3),m.speed,m.heading,m.up,
        m.logX,m.logY,m.logZ,m.held,m.carry,m.aboard,m.point].map(round));
      if(tick===end)break;
    }
    return {columns:'t phase x y z speed heading up logX logY logZ held carry aboard point'.split(' '),frames};
  }
  async function sweep(input,cases=samples(),options={}){
    const {entry,bill}=F.parse(input);
    const list=cases.map(({name,changes})=>({name,changes:F.conditions(changes)})),rows=[];
    for(const {name,changes} of list){
      let row;
      try{
        const r=await F.run(entry,changes,{limit:options.limit});
        row={name,...report(r)};
      }catch(e){
        // Only a contestant's runtime error is a zero. Surface infrastructure
        // failures and invalid settings to the caller instead of hiding them.
        if(!/^(脚本第\s*\d+\s*行|路点编号超出范围|电机指令不是有效数字|出现无效的模拟状态)/.test(e.message))throw e;
        const limit=options.limit??F.seconds;
        row={name,scenario:changes,limit,partial:limit!==F.seconds,
          score:{points:0,cents:bill.cents,step:null},price:money(bill.cents),marks:[],
          seconds:null,phase:'运行错误',error:e.message,note:'本场记零分。'+e.message};
      }
      rows.push(row);
      if(options.onResult)await options.onResult(row,rows.length,list.length);
    }
    return {rows,summary:aggregate(rows.map(r=>r.score))};
  }
  const api={...F,samples,aggregate,compare,diagnosis,report,trace,sweep};
  if(node)module.exports=api;else Bay.forestLab=api;
})();
