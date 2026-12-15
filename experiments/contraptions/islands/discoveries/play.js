(function(){
  'use strict';
  const I=Workshop,$=id=>document.getElementById(id);
  const play=$('play'),seek=$('seek'),speed=$('speed'),next=$('next'),detail=$('detail');
  const pages=$('pages'),branches=$('branches'),note=$('note'),reading=$('reading');
  const keys=Object.keys(I.reels),seen=new Set(),cache=new Map();
  const audio=I.audio($('audio'));
  const marathon=$('marathon');
  const program=keys.flatMap((k,i)=>k==='choice'?[]:k==='dock'?[[i,0],[i,1]]:[[i,0]]);
  let slot=-1,timer=0;
  let camera,film,index,version,key,cut,variant,scene,lens,tick=0,end=0;
  let position=0,frame=0,stamp=0,sequence=0,ready=false,zoom=false,manual=false;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced)speed.value='1';

  // A visual hubcap on the front axle. The installation is local to this page,
  // after simulation. It never enters the drawing or creates a collider.
  function decorate(kit,run,poses){
    if(run.orange)for(const o of run.shapes){
      if(o.kind!=='wheel'||!o.own||o.at[0]<=0)continue;
      const w=o.size[0],s=Math.sign(o.at[2]),z=s*(o.size[2]/2+0.088);
      kit.disc(poses[o.id],0xc4461e,0,0,z,0.60*w,0.02);
      kit.disc(poses[o.id],0xff9426,0,0,z+0.012*s,0.46*w,0.023);
      kit.disc(poses[o.id],0x1b3344,0,0,z+0.026*s,0.17*w,0.024);
      kit.disc(poses[o.id],0xfff2c0,0.173*w,0,z+0.026*s,0.09*w,0.024);
    }
  }
  const num=n=>String(n+1).padStart(2,'0');
  const ref=(i=version)=>key+'-'+i;
  function label(el,text){if(el.textContent!==text)el.textContent=text}
  function stopProgram(){
    if(slot<0)return;
    slot=-1;clearTimeout(timer);
    marathon.setAttribute('aria-pressed','false');
    label(marathon,'从头连播');
    if(ready)refresh();
  }
  function advance(i){
    if(i>=program.length){stopProgram();return}
    slot=i;
    const [n,v]=program[i];
    history.replaceState(null,'','#'+(n+1));
    select(n,v,false,true);
  }
  function pause(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
    if(ready)refresh();
  }
  function problem(e){
    cancelAnimationFrame(frame);frame=0;ready=false;
    stopProgram();
    play.disabled=seek.disabled=true;next.disabled=false;
    detail.hidden=true;reading.hidden=true;
    label($('status'),'无法播放');
    label(note,'请使用支持 WebGL 2 和 WebAssembly 的浏览器。'+(e.message||e));
    console.error(e);
  }
  function range(points,s){
    if(s<=points[0][0])return points[0].slice(1);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(s>b[0])continue;
      const t=(s-a[0])/(b[0]-a[0]),f=t*t*(3-2*t);
      return b.slice(1).map((v,j)=>a[j+1]+(v-a[j+1])*f);
    }
    return points.at(-1).slice(1);
  }
  function aim(){
    const [x,y,width,height]=range(lens,tick/film.fps);
    const scale=zoom?0.83:1;
    scene.view=[x,y,width*scale];scene.height=height*scale;
  }
  function home(){
    manual=false;$('reset').hidden=true;
    camera.sync({mode:'wide',yaw:cut.yaw??0.115,pitch:cut.angle,scale:1});
  }
  function rate(){
    const s=tick/film.fps;
    if(zoom)return s>=(variant.rush??Infinity)?5:0.36;
    if(speed.value!=='auto')return +speed.value;
    if(s>=(variant.rush??Infinity))return 5;
    return cut.pace.find(([a,b])=>s>=a&&s<b)?.[2]||1;
  }
  function refresh(){
    const won=film.result.ok&&tick*film.rate>=film.result.step*film.fps;
    const done=tick===end,on=!!frame,pace=rate();
    const replay=done?'重放':tick?'继续':key==='choice'&&version===0?'原样跑':'试跑';
    label(play,on?'暂停':replay);play.dataset.running=String(on);
    const status=won?'达成 · '+(film.result.step/film.rate).toFixed(2)+' 秒':done?'时间到 · 未达成':
      !on?(tick?'已暂停':slot>=0?'读题中':'待试跑'):pace===1?'试跑中':(pace<1?'慢放 ':'快进 ')+pace+'×';
    label($('status'),status);
    $('state').dataset.outcome=won?'pass':done?'miss':'';
    let text='';
    const m=film.meters[tick];
    if(key==='ride')text=m.detail;
    if(film.track.goal==='unload'&&m.label==='在区内停稳')text='停稳 '+m.value;
    if(key==='choice')text='星标 '+m.value;
    if(key==='roll'&&tick>0){
      const i=tick*film.stride+3;
      text=film.frames[i]**2+film.frames[i+2]**2>0.5?'车底朝上':'车底朝下';
    }
    reading.hidden=!text;
    if(text)label(reading,text);
    detail.hidden=!done;
  }
  function options(){
    const special=key==='choice';
    const opened=special||seen.has(ref(0));
    const buttons=[];
    if(opened)cut.versions.forEach((v,i)=>{
      if(i===version||key==='dock'&&i===2&&!seen.has(ref(1)))return;
      const b=document.createElement('button');
      b.textContent=v.action;
      b.dataset.version=String(i);
      if(key==='dock'&&version===0&&i===1)b.classList.add('highlight');
      if(seen.has(ref(i))&&slot<0){
        const pass=I.reels[key][i].step!==null;
        b.dataset.result=pass?'pass':'miss';
        b.setAttribute('aria-label',v.action+(pass?'（已达成）':'（未达成）'));
      }
      b.onclick=()=>select(index,i,true);
      buttons.push(b);
    });
    branches.replaceChildren(...buttons);branches.hidden=!buttons.length;
    next.hidden=special&&!seen.has(ref());
    next.classList.toggle('secondary',key==='dock'&&version===0&&seen.has(ref(0))&&!seen.has(ref(1)));
    label(next,special?'回到开头':index===keys.length-2?'猜一道题':'下一段');
    for(const [i,b] of [...pages.children].entries()){
      b.classList.toggle('done',seen.has(keys[i]+'-0'));
      b.setAttribute('aria-current',String(index===i));
    }
  }
  function explain(){
    const done=tick===end;
    const text=done?variant.outcome:variant.intro||cut.intro;
    if(note.dataset.copy===text)return;
    note.dataset.copy=text;
    const lead=document.createElement('b');
    lead.textContent=done?'回看':version?'改动':'出发前';
    note.replaceChildren(lead,document.createTextNode(text));
  }
  function show(t,sound=false){
    const previous=tick;
    tick=Math.min(end,Math.max(0,Math.floor(t)));
    aim();camera.draw(tick);
    seek.value=String(tick);
    const time=(tick/film.fps).toFixed(2)+' s';
    label($('clock'),time);seek.setAttribute('aria-valuetext',time);
    if(sound&&tick>previous)audio([{run:film}],previous,tick);
    if(tick===end&&!seen.has(ref())){
      seen.add(ref());options();
    }
    explain();refresh();
  }
  function animate(now){
    if(!ready||!frame)return;
    const elapsed=Math.min(120,Math.max(0,now-stamp));
    position+=elapsed*rate()*film.fps/1000;
    stamp=now;
    if(Math.floor(position)!==tick)show(position,true);
    if(tick===end){
      pause();
      if(slot===program.length-1)stopProgram();
      else if(slot>=0)timer=setTimeout(()=>advance(slot+1),4700);
      return;
    }
    frame=requestAnimationFrame(animate);
  }
  function toggle(){
    if(!ready)return;
    if(frame){pause();return}
    if(tick===end){zoom=false;show(0)}
    position=tick;stamp=performance.now();
    frame=requestAnimationFrame(animate);refresh();
  }
  async function select(n,v=0,autoplay=false,inProgram=false){
    if(!inProgram)stopProgram();
    const token=++sequence;
    pause();ready=false;zoom=false;
    index=n;key=keys[index];cut=I.cuts[key];version=v;variant=cut.versions[v];
    play.disabled=seek.disabled=next.disabled=true;
    play.dataset.running='false';label(play,'准备中');
    seek.value='0';seek.setAttribute('aria-valuetext','0.00 s');label($('clock'),'0.00 s');
    $('reset').hidden=reading.hidden=detail.hidden=true;
    $('state').dataset.outcome='';label($('variant'),variant.tag);
    label($('status'),'装配中');
    label($('number'),key==='choice'?'+':num(n));
    label($('title'),cut.title);label($('goal'),cut.goal);
    document.title=cut.title+' · 奇械放映室';
    const runs=I.reels[key],{d,track,options:opts,step}={...runs[0],...runs[version]};
    label($('machine'),track.name+'　·　'+d.name+'　·　限时 '+track.seconds+' 秒');
    branches.replaceChildren();branches.hidden=true;
    tick=0;end=1;explain();
    try{
      const id=ref();
      if(!cache.has(id)){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        if(token!==sequence)return;
        cache.set(id,await I.run(structuredClone(d),'studio',{track,...opts}));
      }
      if(token!==sequence)return;
      film=cache.get(id);
      if(film.result.step!==step||film.rate!==180||film.fps!==60)
        throw Error('本地计算与试跑记录不同，已停止展示原片解说。');
      lens=variant.lens||cut.lens;
      end=step===null?film.ticks:Math.min(film.ticks,Math.ceil(step*film.fps/film.rate)+(cut.tail??10));
      seek.max=String(end);
      tick=0;scene=I.yard.compile(track);aim();
      camera.load({...film,scene,orange:cut.marker},true);
      home();
      ready=true;next.disabled=play.disabled=seek.disabled=false;
      options();show(0);
      if(document.activeElement===next||pages.contains(document.activeElement))play.focus({preventScroll:true});
      if(slot>=0)timer=setTimeout(toggle,2100);
      else if(autoplay)toggle();
    }catch(e){if(token===sequence)problem(e)}
  }
  function jump(t){
    if(!ready)return;
    stopProgram();pause();zoom=false;show(t);
  }
  function go(n){
    stopProgram();
    if(n===index||location.hash==='#'+(n+1))select(n);
    else location.hash=String(n+1);
  }
  function readHash(){
    const n=Number(location.hash.slice(1))-1;
    select(Number.isInteger(n)&&n>=0&&n<keys.length?n:0);
  }
  try{
    camera=I.view($('world'),$('hud'),0,()=>{manual=true;$('reset').hidden=false},{decorate,windLabel:false});
    for(const [n,k] of keys.entries()){
      const b=document.createElement('button');
      b.textContent=k==='choice'?'加映':String(n+1);
      b.setAttribute('aria-label',k==='choice'?'加映选择题':'第 '+(n+1)+' 段');
      b.onclick=()=>go(n);pages.append(b);
    }
    $('reset').onclick=home;
    marathon.onclick=()=>{
      if(slot>=0){stopProgram();pause();return}
      marathon.setAttribute('aria-pressed','true');
      label(marathon,'停止连播');
      advance(0);
    };
    play.onclick=()=>{stopProgram();toggle()};
    next.onclick=()=>go((index+1)%keys.length);
    seek.oninput=()=>jump(+seek.value);
    speed.onchange=()=>{if(!ready)return;zoom=false;show(tick)};
    detail.onclick=()=>{
      if(!ready)return;
      stopProgram();pause();zoom=true;
      show(Math.round((variant.look??cut.look)*film.fps));
      if(manual)home();
      toggle();
    };
    window.addEventListener('hashchange',readHash);
    window.addEventListener('keydown',e=>{
      if(e.altKey||e.metaKey||e.ctrlKey||e.target===speed)return;
      if(e.code==='Space'){
        if(e.target.tagName==='BUTTON'&&e.target!==play&&e.target.matches(':focus-visible'))return;
        e.preventDefault();if(!e.repeat){stopProgram();toggle()}
      }else if(['ArrowLeft','ArrowRight'].includes(e.key)&&ready){
        e.preventDefault();
        jump(tick+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?30:1));
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stopProgram();pause()}});
    readHash();
  }catch(e){problem(e)}
})();
