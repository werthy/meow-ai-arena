// Short, opt-in synthesized cues. Never autoplay or fetch audio.
(function(){
  'use strict';
  let ctx,master,noise,enabled=false;
  function switchSound(){
    if(!ctx){
      ctx=new AudioContext();
      master=ctx.createGain();master.gain.value=.18;master.connect(ctx.destination);
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const d=noise.getChannelData(0);
      for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    }
    enabled=!enabled;
    if(enabled)ctx.resume();
    master.gain.setTargetAtTime(enabled?.18:0,ctx.currentTime,.015);
    if(enabled)tone(620,.11,.6);
    return enabled;
  }
  function tone(hz,length,volume,delay=0,to=hz,type='sine'){
    const now=ctx.currentTime+delay,amp=ctx.createGain(),osc=ctx.createOscillator();
    osc.type=type;osc.frequency.setValueAtTime(hz,now);osc.frequency.exponentialRampToValueAtTime(to,now+length);
    amp.gain.setValueAtTime(.0001,now);amp.gain.exponentialRampToValueAtTime(volume,now+.01);
    amp.gain.exponentialRampToValueAtTime(.0001,now+length);
    osc.connect(amp);amp.connect(master);osc.start(now);osc.stop(now+length+.02);
  }
  function rumble(freq,length,volume){
    const now=ctx.currentTime,s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),amp=ctx.createGain();
    s.buffer=noise;f.type='lowpass';f.frequency.setValueAtTime(freq,now);
    f.frequency.exponentialRampToValueAtTime(90,now+length);
    amp.gain.setValueAtTime(volume,now);amp.gain.exponentialRampToValueAtTime(.001,now+length);
    s.connect(f);f.connect(amp);amp.connect(master);s.start();s.stop(now+length+.02);
  }
  function cue(site,result,phase,from,to){
    if(!enabled||to<=from)return;
    const crossed=t=>from<t&&t<=to;
    if(site.flip){
      const at=site.flip.at;
      for(let i=1;i<=3;i++)if(crossed(at-.32*i))tone(900-i*90,.14,.4);
      if(crossed(at)){
        if(phase==='run'){tone(180,.6,.91,0,38);rumble(1240,.84,1.3)}
        else tone(560,.23,.5,0,240);
      }
    }
    if(phase!=='run')return;
    if(crossed(Port.depart)){tone(192,1.14,.48,0,186,'triangle');tone(254,1.04,.37,.05,254,'triangle')}
    if(result.damage.length&&crossed(result.damage[0].tick/Port.hz))rumble(2080,.32,.84);
    if(crossed(Port.end)){
      const notes=result.pass?[440,554,659,880]:[330,247,165];
      notes.forEach((n,i)=>tone(n,.44,.48,.1*i,n,'triangle'));
    }
  }
  Port.audio={switchSound,cue};
})();
