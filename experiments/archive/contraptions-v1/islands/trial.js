// A scratch run never goes through app.prepare, the attempt log, or circuit
// scoring. The original dialog and its history stay mounted under the replay.
(function () {
  'use strict';
  const I=Workshop,{$,choice,format}=I.ui;
  const panel=$('testBench'),task=$('draftTask'),joint=$('draftJoint');
  let epoch=0;
  const replay=I.circuit.replay('draft',link=>{joint.value=link;joint.onchange?.()});
  const flags=s=>(s.off?' · 断电':'')+(s.safe?' · 防断':'');
  function settings(app) {
    if (app.range) {
      const s=I.range.normalize(app.range);
      const goal=I.range.usable(s).filter(k=>s[k]||k==='drop').map(k=>{
        const [name,,,,,unit]=I.range.params[k];
        return name+' '+format(s[k])+(unit?' '+unit:'');
      }).join('　');
      return [{caption:'自由场 · '+I.range.terrains[s.terrain]+flags(s),goal:goal||'按原设置运行 8 秒',
        run:d=>I.range.experiment(d,s)}];
    }
    const off=!app.tasks&&$('off').checked,safe=!app.tasks&&$('safe').checked;
    const choices=app.tasks||[{id:app.id,track:app.site.spec,level:app.level}];
    return choices.map(t=>{
      const site=I.circuit.siteOf(t);
      return {caption:I.circuit.caption(t,site)+flags({off,safe}),site,
        goal:site.custom?site.goal:I.note(t.id,t.level),
        run:d=>I.run(d,t.id,{level:t.level,track:t.track,rule:app.kit,powered:!off,unbreakable:safe})};
    });
  }
  function joints(r,select) {
    const links=r.design.links;
    if (!links.length) return;
    const entries=links.map((l,i)=>{
      const e=r.events.find(o=>o.link===i);
      const title=(i+1)+' 号'+I.tools[l.kind]+'　'+l.a+' · '+l.b;
      let tick=0,load=0;
      for (let t=1;t<=r.ticks;t++) {
        const f=r.loads[t*links.length+i];
        if (f>load) {tick=t;load=f}
      }
      const peak=r.result.peaks[i];
      const summary=e?(e.step/r.rate).toFixed(2)+' s '+(e.type==='release'?'脱扣':'断开'):'保持';
      const text=summary+'　峰值 '+Math.round(peak*100)+'%';
      return {i,name:title+'　'+text,text,peak,step:e?.step??Infinity,tick:e?.tick??tick,
        tip:e?'定位到'+(e.type==='release'?'主动脱扣':'超载断开')+'的第一帧':
          '定位到回放中受力最大的一帧 · '+(tick/r.fps).toFixed(2)+' s'};
    });
    const first=entries.slice().sort((a,b)=>a.step-b.step||b.peak-a.peak)[0];
    choice(joint,entries.map(o=>[o.i,o.name]),first.i);
    $('draftLinks').hidden=false;
    $('draftFix').hidden=!select;
    $('draftFix').onclick=()=>{
      const i=+joint.value;
      panel.close();select(i);
    };
    joint.onchange=explain;
    function explain() {
      const selected=entries[+joint.value];
      $('draftTip').textContent=selected.tip+'。打开「看受力」后也可以点画面里的编号。';
      $('draftCompact').textContent=selected.text;
    }
    explain();
    $('draftLook').onclick=()=>{
      if ($('draftInspect').getAttribute('aria-pressed')!=='true') $('draftInspect').click();
      replay.seek(entries[+joint.value].tick);
    };
  }
  I.testDraft=(app,d,select)=>{
    const options=settings(app);
    $('draftDrawing').textContent=d.name;
    choice(task,options.map((s,i)=>[i,s.caption]),app.selected??0);
    task.disabled=options.length===1;
    async function simulate() {
      const s=options[+task.value],token=++epoch;
      $('draftGoal').textContent=s.goal;
      $('draftLinks').hidden=true;
      replay.empty('正在试跑草图…');
      await new Promise(requestAnimationFrame);
      if (token!==epoch||!panel.open) return;
      try {
        const r=await s.run(structuredClone(d));
        if (token!==epoch||!panel.open) return;
        replay.show(r,r.scene||s.site);
        joints(r,select);
        if (!document.hidden) replay.play();
      } catch (err) {
        if (token===epoch&&panel.open) replay.empty(err.message);
      }
    }
    task.onchange=simulate;
    panel.showModal();
    simulate();
  };
  panel.onclose=()=>{
    if (panel.open) return;
    epoch++;
    replay.empty('');
    task.onchange=joint.onchange=$('draftFix').onclick=$('draftLook').onclick=null;
  };
})();
