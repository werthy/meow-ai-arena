(function(){
  'use strict';
  const I=Workshop,C=I.courtyard,$=s=>document.getElementById(s);
  const play=$('play'),seek=$('seek'),hint=$('hint'),speed=$('speed'),change=$('change');
  const intro=hint.textContent,dialog=$('judge');
  const start=[18,44],more=[24,48],settings=[...start],limits=[[6,24],[38,56]];
  const hz=I.fps,end=I.sites.courtyard.seconds*hz;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(reduced)speed.value='1';
  const models=[n=>C.cart('beech',n),n=>C.kite('beech',n/100)];
  const lanes=[...document.querySelectorAll('.lane')].map((el,i)=>({
    value:el.querySelector('.value'),counter:el.querySelectorAll('[data-step]'),
    canvas:el.querySelector('.world'),overlay:el.querySelector('.overlay'),
    bar:el.querySelector('.verdict'),headline:el.querySelector('strong'),
    caption:el.querySelector('.verdict span'),description:el.querySelector('.verdict span').textContent,
    design:models[i],index:i,id:null
  }));
  const sound=I.audio($('audio')),cached=new Map();
  let mode='cinema',ready=false,sequence=0,timeout=0;
  let raf=0,tick=0,cursor=0,then=0,ceiling=0;
  const eq=other=>settings.every((n,i)=>other[i]===n);
  function text(el,value){if(el.textContent!==value)el.textContent=value}
  function adjustLabels(){
    for(const l of lanes){
      const i=l.index,n=settings[i],[min,max]=limits[i];
      text(l.value,i?(n/100).toFixed(2)+' s':String(n));
      l.counter[0].disabled=n<=min;l.counter[1].disabled=n>=max;
    }
    const initial=eq(start),extra=eq(more);
    $('restore').hidden=initial||extra;
    text(change,extra?'再跑初始方案':initial?'两边都加把劲':'试跑加力方案');
    change.title=extra?'轮速 18，风扇开 0.44 秒':'轮速 24，风扇开 0.48 秒';
  }
  function buttons(){
    text(play,!ready?'装配中':raf?'暂停':tick===end?'重放':tick>0?'继续':'一起启动');
    play.dataset.running=String(!!raf);
    change.dataset.ready=String(tick===end);
  }
  function status(l,badge,detail,state=''){
    text(l.headline,badge);text(l.caption,detail);
    if(l.bar.dataset.state!==state)l.bar.dataset.state=state;
  }
  function report(l){
    if(!tick){status(l,'就绪',l.description);return}
    const r=l.run,m=r.meters[tick],at=tick*r.rate/hz;
    const touched=side=>['own','mill'].some(from=>r.result.touches[side+'-'+from]?.step<=at);
    const gate=touched('gate'),wall=touched('wall');
    const p=tick*r.stride+l.top*7;
    const tilted=1-2*(r.frames[p+3]**2+r.frames[p+5]**2)<0.95||m.height<C.height-0.35;
    const fallen=m.down?'风车已倒':tick===end?'风车未倒':tilted?'风车在倾倒':'风车还立着';
    const which=(a,b)=>a&&b?'两侧':a?'院门':'后墙';
    const fence=m.lost?which(m.gate,m.wall)+'移位 '+m.lost+' 块':gate||wall?
      '碰过'+which(gate,wall)+'，仍完好':tick===end?'蓝墙全程零接触':'没碰蓝墙';
    if(tick===end){
      status(l,r.result.ok?'达成':'未达成',fallen+' · '+fence,r.result.ok?'pass':'miss');
      return;
    }
    const hit=r.result.touches['mill-own']?.step<=at;
    const near=r.frames[tick*r.stride];
    const broken=r.result.breaks.filter(s=>s!==null&&s<=at).length;
    const log=hit?fallen:near<4?'靠近院门':near>6?'已进院':r.frames[tick*r.stride+1]>3.2?'飞越门楼':'经过院门';
    const activity=broken&&l.index===1?(broken===1?'单翼脱落':'双翼脱落'):hit?'观察中':l.index?'飞行中':'行驶中';
    status(l,m.lost?'墙受损':activity,log+' · '+fence,m.lost?'miss':'on');
  }
  function cameraMode(id){
    mode=id;
    for(const b of document.querySelectorAll('.camera button'))b.setAttribute('aria-pressed',String(id===b.id));
  }
  function ease(from,to){
    const x=reduced?0:Math.min(1,Math.max(0,(tick/hz-from)/(to-from)));
    return x*x*(3-2*x);
  }
  // One camera path for both attempts. Start on the approach side so the
  // opening reads, then show the far side of the wall where bricks can land.
  function paint(l){
    l.mark(tick);
    if(mode==='custom'){l.camera.draw(tick);return}
    const s=l.scene,enter=ease(0.36,1.98),turn=ease(0.88,3.68),settle=ease(2.7,5.05);
    let yaw=-0.56+0.64*turn+0.12*settle,pitch=0.27+0.17*settle;
    s.view=[6.6+3.33*enter+0.39*settle,2.32+0.38*enter-0.95*settle+ceiling*(1-settle)/2,20.9-4.2*enter+0.5*settle];
    s.height=9.4-0.8*enter-0.62*settle+ceiling*(1-settle);
    if(mode==='closeup'){
      s.view=[0,0.58,5.9];s.height=3.05;yaw=-0.43;pitch=0.53;
    }else if(mode==='above'){
      s.view=[6.7+3.4*enter,1.7,22.4-4.4*enter];s.height=12.5-2*enter;yaw=-0.075;pitch=1.12;
    }
    l.camera.sync({mode:'wide',yaw,pitch,scale:1},tick);
  }
  function link(l){
    if(!ready)return;
    cameraMode('custom');lanes[1-l.index].camera.sync(l.camera.camera());
  }
  function draw(index,audible=false){
    const previous=tick;
    tick=Math.min(end,Math.max(0,Math.floor(index)));
    for(const l of lanes){
      paint(l);report(l);
    }
    if(audible&&tick>previous)sound(lanes.map(l=>({run:l.audio})),previous,tick);
    seek.value=String(tick);const clock=(tick/hz).toFixed(2);
    text($('clock'),clock+' / 8 s');seek.setAttribute('aria-valuetext',clock+' 秒');
    const marked=lanes.some(l=>l.run.meters[tick].lost);
    const prompt=marked?'橙色描边跟着移位的蓝砖。拖动时间条可以回看。':
      tick===end?'换一个参数再试。用左右键逐帧看，拖动画面可以转动两边的镜头。':
      tick?'同一计时，独立场地。左右键逐帧，拖动画面旋转。':intro;
    text(hint,prompt);buttons();
  }
  function pause(){
    if(raf)cancelAnimationFrame(raf);
    raf=0;buttons();
  }
  function step(time){
    if(!raf||!ready)return;
    const t=cursor/hz;
    const pace=speed.value==='auto'?(t<1.1?0.86:t<3.65?0.48:t<4.65?0.85:2):+speed.value;
    cursor+=Math.max(0,Math.min(time-then,120))/1000*hz*pace;then=time;
    if(Math.floor(cursor)!==tick)draw(cursor,true);
    if(tick===end){pause();return}
    raf=requestAnimationFrame(step);
  }
  function jump(n){
    if(!ready)return;
    pause();
    if(mode==='closeup'&&n!==0)cameraMode('cinema');
    draw(n);
  }
  function toggle(){
    if(!ready)return;
    if(raf){pause();return}
    if(tick===end)draw(0);
    if(mode==='closeup'){cameraMode('cinema');draw(tick)}
    cursor=tick;then=performance.now();raf=requestAnimationFrame(step);buttons();
  }
  function lock(busy){
    ready=!busy;
    for(const b of [change,play,seek,$('restart'),...document.querySelectorAll('.camera button')])b.disabled=busy;
    $('match').setAttribute('aria-busy',String(busy));buttons();
  }
  function failed(error){
    pause();lock(true);
    text(play,'无法启动');text(hint,'请用支持 WebGL 2 和 WebAssembly 的浏览器打开。'+error.message);
    for(const l of lanes)status(l,'未能装配','请刷新页面重试','miss');
    console.error(error);
  }
  async function assemble(token,autoplay){
    try{
      let high=0;
      for(const l of lanes){
        const n=settings[l.index],id=l.index+'-'+n;
        if(id!==l.id){
          let run=cached.get(id);
          if(!run){
            run=await I.run(l.design(n),'courtyard');
            if(token!==sequence)return;
            if(cached.size>=8)cached.delete(cached.keys().next().value);
            cached.set(id,run);
          }
          l.scene={...I.sites.courtyard};l.run=run;
          l.top=run.shapes.find(o=>o.kind==='millhouse').id;
          l.audio={events:run.events.map(e=>({...e,type:({touch:'gate',fall:'land',damage:'break'})[e.type]||e.type}))};
          l.camera.load({...run,thumbnail:true,scene:l.scene});l.id=id;
        }
        high=Math.max(high,l.run.result.high);
      }
      ceiling=Math.max(0,high-6.1);
      lock(false);draw(0);
      if(autoplay)toggle();
    }catch(err){if(token===sequence)failed(err)}
  }
  function reset(next,autoplay=false,delay=0){
    const token=++sequence;
    clearTimeout(timeout);pause();lock(true);cameraMode('cinema');
    settings.splice(0,2,...next);adjustLabels();tick=0;seek.value='0';
    $('clock').textContent='0.00 / 8 s';
    for(const l of lanes)status(l,'装配中',l.description);
    text(hint,'在本机试算两座独立的小院…');
    timeout=setTimeout(()=>{if(sequence===token)assemble(token,autoplay)},delay);
  }
  try{
    for(const l of lanes){
      l.camera=I.view(l.canvas,l.overlay,l.index,()=>link(l),{decorate(...args){l.mark=C.decorate(...args)}});
      for(const b of l.counter)b.onclick=()=>{
        const next=[...settings];next[l.index]+=Number(b.dataset.step);
        reset(next,false,150);
      };
    }
    play.onclick=toggle;
    $('restart').onclick=()=>{cameraMode('cinema');jump(0)};
    $('restore').onclick=()=>reset(start);
    change.onclick=()=>reset(eq(more)?start:more,true);
    seek.oninput=()=>jump(Number(seek.value));
    $('rules').onclick=()=>{pause();dialog.showModal()};
    dialog.addEventListener('click',e=>{
      if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}
    });
    for(const b of document.querySelectorAll('.camera button'))b.onclick=()=>{
      if(b.id==='closeup')jump(0);
      cameraMode(b.id);draw(tick);
    };
    window.addEventListener('keydown',e=>{
      if(dialog.open||!ready||e.altKey||e.ctrlKey||e.metaKey||e.target===speed)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();jump(tick+(e.key==='ArrowRight'?1:-1)*(e.shiftKey?30:1));
      }else if(e.code==='Space'){
        if(e.target.tagName==='BUTTON'&&e.target!==play&&e.target.matches(':focus-visible'))return;
        e.preventDefault();if(!e.repeat)toggle();
      }
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
    reset(start);
  }catch(err){failed(err)}
})();
