// Spectator-only variants, never sent back to contestants.
(function () {
  'use strict';
  const E=typeof module!=='undefined'?require('./entries.js'):Workshop.entries;
  const players={a1:'Codex · 01',b1:'Codex · 02',c1:'Codex · 03',k1:'Kimi Code · 第 1 稿',k2:'Kimi Code · 第 2 稿'};
  const names={k1:'初稿 · 鸣铃冲关车',k2:'二稿 · 鸣铃冲关车',tail80:'0.80 · 长尾',tail79:'0.79 · 长尾'};
  function moved(offset) {
    const d=structuredClone(E.b1.machine);
    d.name='长尾 · 前移 '+offset.toFixed(2);
    const x=d.parts[1].at[0]+offset;
    d.parts[1].at[0]=x;
    d.links[0].p[0]=x;
    return d;
  }
  const extras={tail79:moved(0.79),tail80:moved(0.8)};
  const stages=[
    ['折与扫','a1','k2','两根前杆，一根往后折，一根往前扫。谁先碰铃，谁先越线？'],
    ['改一稿','k1','k2','同一位选手，两次交卷。留意转轴到底装在了底盘的哪一面。'],
    ['长尾遇长尾','b1','c1','两位选手都把立柱装在车尾。注意星标的位置，过线之后还会发生什么？'],
    ['散架有用吗','tail80','tail80','赛后改装。两车尾柱都向前挪了 0.80 格，右车禁止断裂。只看星标能否过线。',0,'normal','locked'],
    ['再挪 0.01','tail80','tail79','赛后改装。两边都禁止断裂，尾柱相差 0.01 格。过门时点「终点定格」放大读数。',0,'locked','locked']
  ];
  function note(key,reveal) {
    const entry=E[key];
    if (entry) return [reveal?players[key]:'选手原话',entry.plan];
    const offset=key==='tail79'?'0.79':'0.80';
    return [reveal?'主办方改装 · 原稿 '+players.b1:'赛后改装','沿用「长尾鸣铃车」的尺寸和动力。只把尾柱与它的栓接点一起向前挪 '+offset+' 格。'];
  }
  function closest(run) {
    let tick=0;
    for (let i=1;i<=run.ticks;i++) {
      if (run.frames[i*run.stride]>run.frames[tick*run.stride]) tick=i;
    }
    return {tick,x:run.frames[tick*run.stride]};
  }
  const api={stages,extras,moved,closest,note,title:(key,d)=>names[key]||d.name};
  if (typeof module!=='undefined') module.exports=api;
  else Workshop.blind=api;
})();
