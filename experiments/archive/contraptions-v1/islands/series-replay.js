// Keep an independent scene and playback for each host, even when the
// editor covers a set. Only the selected task in each view owns meshes.
(function () {
  'use strict';
  const I=Workshop,{choice,label,eventName,fractures,pressed}=I.ui;
  function replay(prefix='series',pick=null) {
    const $=name=>I.ui.$(prefix+name);
    const fragment=I.ui.$('runTemplate').content.cloneNode(true);
    for (const node of fragment.querySelectorAll('[data-replay]')) node.id=prefix+node.dataset.replay;
    I.ui.decorate(fragment);
    $('Replay').replaceWith(fragment);
    let view,run,tick=0,frame=0,origin=0,inspect=false,lastScene='';
    const seek=$('Seek'),lens=$('Lens'),rate=$('Rate'),jump=$('Jump');
    const seconds=step=>(step/run.rate).toFixed(2)+' s';
    function playText() {
      const button=$('Play'),text=frame?'暂停':tick===run?.ticks?'重放':tick?'继续':'回放';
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
      $('Time').textContent=(tick/run.fps).toFixed(2)+' / '+run.ticks/run.fps+' s';
      const m=run.meters[tick],n=fractures(run,tick);
      $('Value').textContent=m.label+'　'+m.value+(n?' · 断 '+n+' 处':'');
      const e=run.events.findLast(o=>o.tick<=tick&&tick-o.tick<1.35*run.fps);
      $('Event').hidden=!e;
      if (e) $('Event').textContent=eventName(run,e);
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
      $('Controls').hidden=false;$('Controls').style.visibility='hidden';
      $('HUD').hidden=true;
      if (!text) lastScene='';
      $('Empty').hidden=false;$('Empty').textContent=text;
    }
    function show(r,site) {
      pause();
      $('Controls').hidden=$('HUD').hidden=false;
      $('Controls').style.visibility='';
      $('Empty').hidden=true;
      view??=I.view($('World'),$('Labels'),0,(mode,link)=>{
        lens.value=mode;
        if (link!==undefined) pick?.(link);
      });
      const scene=JSON.stringify([r.course,r.level,r.track]);
      run=r;
      view.load({...run,scene:site},lastScene!==scene);
      lastScene=scene;
      lens.value=view.mode();
      const mark=$('Mark');
      mark.dataset.ok=r.range?'idle':String(r.result.ok);
      mark.textContent=r.range?'自由场 · 无判定':r.result.ok?'达标 · '+seconds(r.result.step):'未达标';
      seek.max=r.ticks;
      choice(jump,[['',r.events.length?'回放节点 · 跳到事件前半秒':'本次没有触发事件'],
        ...r.events.map((o,i)=>[i,seconds(o.step)+'　'+eventName(r,o)])],'');
      jump.disabled=!r.events.length;
      draw(0);
    }
    function play() {
      if (!run||frame) return pause();
      if (tick===run.ticks) draw(0);
      origin=performance.now();
      frame=requestAnimationFrame(animate);
      playText();
    }
    $('Play').onclick=play;
    $('Start').onclick=()=>{pause();draw(0)};
    $('Inspect').onclick=()=>{
      inspect=!inspect;pressed($('Inspect'),inspect);draw(tick);
    };
    rate.onchange=()=>{origin=performance.now()};
    seek.oninput=()=>{pause();draw(+seek.value)};
    lens.onchange=()=>{if (run) {view.orient(lens.value);view.draw()}};
    jump.onchange=()=>{
      if (!run||jump.value==='') return;
      pause();draw(run.events[+jump.value].tick-Math.round(run.fps/2));jump.value='';
    };
    document.addEventListener('visibilitychange',()=>{if (document.hidden) pause()});
    return {empty,show,pause,play,seek(t){pause();draw(t)}};
  }
  I.circuit.replay=replay;
})();
