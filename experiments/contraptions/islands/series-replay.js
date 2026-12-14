// One WebGL context for the entire set, including custom tracks never installed
// on the main desk. Only the selected task owns meshes.
(function () {
  'use strict';
  const I=Workshop,{$,choice,label,eventName,fractures,pressed}=I.ui;
  function replay() {
    let view,run,tick=0,frame=0,origin=0,inspect=false,lastScene='';
    const seek=$('seriesSeek'),lens=$('seriesLens'),rate=$('seriesRate'),jump=$('seriesJump');
    const seconds=step=>(step/run.rate).toFixed(2)+' s';
    function playText() {
      const button=$('seriesPlay'),text=frame?'暂停':tick===run?.ticks?'重放':tick?'继续':'回放';
      if (button.textContent!==text) label(button,frame?'pause':'play',text);
    }
    function pause() {
      cancelAnimationFrame(frame);frame=0;playText();
    }
    function draw(t) {
      if (!run) return;
      tick=Math.max(0,Math.min(run.ticks,t));
      view.draw(tick,inspect);
      seek.value=tick;
      $('seriesTime').textContent=(tick/run.fps).toFixed(2)+' / '+run.ticks/run.fps+' s';
      const m=run.meters[tick],n=fractures(run,tick);
      $('seriesValue').textContent=m.label+'　'+m.value+(n?' · 断 '+n+' 处':'');
      const e=run.events.findLast(o=>o.tick<=tick&&tick-o.tick<1.35*run.fps);
      $('seriesEvent').hidden=!e;
      if (e) $('seriesEvent').textContent=eventName(run,e);
      playText();
    }
    function animate(now) {
      if (!frame||!run) return;
      const stride=(now-origin)/1000*run.fps*Number(rate.value);
      const advance=Math.floor(stride);
      if (advance>=1) {
        origin+=(now-origin)*advance/stride;
        draw(tick+advance);
        if (tick===run.ticks) return pause();
      }
      frame=requestAnimationFrame(animate);
    }
    function empty(text) {
      pause();
      view?.clear();run=null;
      $('seriesControls').hidden=false;$('seriesControls').style.visibility='hidden';
      $('seriesHUD').hidden=true;
      if (!text) lastScene='';
      $('seriesEmpty').hidden=false;$('seriesEmpty').textContent=text;
    }
    function show(r,site) {
      pause();
      $('seriesControls').hidden=$('seriesHUD').hidden=false;
      $('seriesControls').style.visibility='';
      $('seriesEmpty').hidden=true;
      view??=I.view($('seriesWorld'),$('seriesLabels'),0,mode=>{lens.value=mode});
      const scene=JSON.stringify([r.course,r.level,r.track]);
      run=r;
      view.load({...run,scene:site},lastScene!==scene);
      lastScene=scene;
      lens.value=view.mode();
      const mark=$('seriesMark');
      mark.dataset.ok=String(r.result.ok);
      mark.textContent=r.result.ok?'达标 · '+seconds(r.result.step):'未达标';
      seek.max=r.ticks;
      choice(jump,[['',r.events.length?'回放节点 · 跳到事件前半秒':'本次没有触发事件'],
        ...r.events.map((o,i)=>[i,seconds(o.step)+'　'+eventName(r,o)])],'');
      jump.disabled=!r.events.length;
      draw(0);
    }
    $('seriesPlay').onclick=()=>{
      if (!run||frame) return pause();
      if (tick===run.ticks) draw(0);
      origin=performance.now();
      frame=requestAnimationFrame(animate);
      playText();
    };
    $('seriesStart').onclick=()=>{pause();draw(0)};
    $('seriesInspect').onclick=()=>{
      inspect=!inspect;pressed($('seriesInspect'),inspect);draw(tick);
    };
    rate.onchange=()=>{origin=performance.now()};
    seek.oninput=()=>{pause();draw(+seek.value)};
    lens.onchange=()=>{if (run) {view.orient(lens.value);view.draw()}};
    jump.onchange=()=>{
      if (!run||jump.value==='') return;
      pause();draw(run.events[+jump.value].tick-Math.round(run.fps/2));jump.value='';
    };
    document.addEventListener('visibilitychange',()=>{if (document.hidden) pause()});
    return {empty,show,pause};
  }
  I.circuit.replay=replay;
})();
