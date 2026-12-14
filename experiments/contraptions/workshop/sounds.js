// Short, opt-in synthesized cues. Scrubbing the film never plays them.
(function () {
  'use strict';
  function cue(ctx,out,lane,event) {
    const panner=ctx.createStereoPanner();
    panner.pan.value=lane?0.46:-0.46;
    panner.connect(out);
    const time=ctx.currentTime;
    function note(f,a,d,delay=0,shape='sine',fall=1) {
      const oscillator=ctx.createOscillator(),gain=ctx.createGain(),start=time+delay;
      oscillator.type=shape;
      oscillator.frequency.setValueAtTime(f,start);
      oscillator.frequency.exponentialRampToValueAtTime(f*fall,start+d);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(a,start+0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001,start+d);
      oscillator.connect(gain).connect(panner);
      oscillator.onended=()=>{oscillator.disconnect();gain.disconnect()};
      oscillator.start(start);oscillator.stop(start+d+0.01);
    }
    if (event==='ring') {
      const base=lane?880:659.25;
      note(base,0.36,1.32);note(base*2.006,0.16,0.56);note(base*2.73,0.07,0.24);
    } else if (event==='break') {
      note(430,0.35,0.109,0,'triangle',0.25);
      note(970,0.21,0.054,0.009,'sawtooth',0.18);
      note(235,0.28,0.16,0.03,'triangle',0.55);
    } else if (event==='win') {
      note(659,0.19,0.22);note(988,0.17,0.42,0.09);
    } else if (event==='land'||event==='gate'||event==='board') {
      note(158,0.38,0.16,0,'triangle',0.38);
    }
  }
  function audio(button) {
    let ctx,volume,enabled=false;
    if (!window.AudioContext) button.hidden=true;
    button.onclick=async()=>{
      try {
        if (!ctx) {
          ctx=new AudioContext();
          volume=ctx.createGain();
          volume.gain.value=0;
          volume.connect(ctx.destination);
        }
        await ctx.resume();
        enabled=!enabled;
        volume.gain.setTargetAtTime(enabled?0.19:0,ctx.currentTime,0.012);
        button.setAttribute('aria-pressed',String(enabled));
        button.textContent=enabled?'音效开':'音效关';
      } catch {enabled=false;button.textContent='音效不可用';button.disabled=true}
    };
    return (lanes,from,to)=>{
      if (!enabled) return;
      lanes.forEach(({run},i)=>{
        const events=new Set(run.events.filter(e=>e.tick>from&&e.tick<=to).map(e=>e.type));
        for (const e of events) cue(ctx,volume,i,e);
      });
    };
  }
  Workshop.audio=audio;
})();
