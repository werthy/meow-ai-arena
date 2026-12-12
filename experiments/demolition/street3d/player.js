'use strict';
const $=id=>document.getElementById(id);
const presets={
  pulse:[['标准','轻微','强烈'],'虚构的玩具解体技能，观察屋顶能否落在原地。'],
  press:[['居中','偏左','偏右'],'推板从楼后方进入。切到俯视，看看哪些零件飞出了绿框。'],
  claw:[['放到右前方','放到左前方','空夹对照'],'只试拆下屋顶一件。两侧夹爪要扣住顶盖才能提起。'],
  still:[['不干预'],'同一栋楼只受重力作用，检查它是否能独立站稳。']
};
async function start() {
  const canvas=document.querySelector('canvas'), view=createView(canvas);
  const cache=new Map();
  const {Hz,duration}=Town;
  const end=duration*Hz;
  let run,frame=0,playing=false,last=0,offset=0,drag=null,angle='orbit';
  function refresh(){
    view.render(run,frame,$('fx').checked);
    $('timeline').value=frame;
    $('clock').value=(frame/Hz).toFixed(2)+' / '+duration+' s';
    $('go').textContent=playing?'Ⅱ 暂停':frame===end?'↻ 重播':'▶ 播放';
    const loft=run.frames[frame][60], t=frame/Hz;
    $('info').textContent='屋顶中心高度 '+loft[1].toFixed(1);
    const hit=run.contacts.find(c=>c.shop>=0&&c.tick<=frame);
    const caught=run.contacts.some(c=>c.kind==='tool' && c.tick<=frame);
    let msg;
    if(hit)msg=(hit.tick/Hz).toFixed(2)+' 秒 · '+(hit.shop?'蛋糕店':'便利店')+' 被碰到';
    else if(run.mode==='pulse')msg=t<1?'准备解体 · 61 件模块':t<2.7?'解体中 · 重力与碰撞': '屋顶水平偏移 '+Math.hypot(loft[0],loft[2]).toFixed(2)+' 格';
    else if(run.mode==='press')msg=caught?'推板已接触 · 注意两侧店铺':'推板就位';
    else if(run.mode==='claw')msg=t<1.3?'夹爪下降':!caught?(t>2.7?'空夹 · 屋顶留在楼上':'夹爪闭合'):
      t<3.45?'扣住顶盖 · 提起':t<5.53?'转运中':t<7.55?'缓慢下放':'松开夹爪';
    else msg='静置对照 · 61 件模块';
    $('event').className=hit?'warn':'';
    $('event').textContent=msg;
  }
  function jump(n){
    playing=false;frame=Math.max(0,Math.min(end,n));refresh();
  }
  function toggle(){
    if(frame===end)frame=0;
    playing=!playing;offset=0;last=performance.now();refresh();
  }
  function tick(now) {
    if(playing){
      offset+=Math.max(0,now-last)*Hz*Number($('speed').value)/1000;last=now;
      const delta=Math.floor(offset);
      if(delta>0){
        offset-=delta;frame=Math.min(end,frame+delta);
        if(frame===end)playing=false;
        refresh();
      }
    }
    requestAnimationFrame(tick);
  }
  function camera(name) {
    angle=name;
    for(const btn of $('angles').children)btn.setAttribute('aria-pressed',btn.dataset.view===angle);
    if(angle)view.camera(angle,run.mode);
  }
  let request=0;
  async function select(mode,variant=0){
    const ticket=++request;
    playing=false;
    const key=mode+variant;
    const changed=run?.mode!==mode;
    if(!cache.has(key))cache.set(key,Town.simulate(mode,variant));
    const result=await cache.get(key);
    if(ticket!==request)return;
    run=result;
    for(const btn of $('modes').children)btn.setAttribute('aria-pressed',btn.dataset.mode===mode);
    $('options').replaceChildren();
    presets[mode][0].forEach((label,i)=>{
      const b=document.createElement('button');b.textContent=label;
      b.setAttribute('aria-pressed',i===variant);b.onclick=()=>select(mode,i);
      $('options').append(b);
    });
    $('hint').textContent=presets[mode][1];
    $('fx').disabled=mode==='claw'||mode==='still';
    if(changed)camera(angle||'orbit');
    jump(0);
  }
  for(const btn of $('modes').children)btn.onclick=()=>select(btn.dataset.mode);
  for(const btn of $('angles').children)btn.onclick=()=>{camera(btn.dataset.view);refresh()};
  $('go').onclick=toggle;$('reset').onclick=()=>jump(0);
  $('back').onclick=()=>jump(frame-1);$('next').onclick=()=>jump(frame+1);
  $('timeline').oninput=e=>jump(Number(e.target.value));
  $('fx').onchange=refresh;
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]};
  canvas.onpointermove=e=>{
    if(!drag)return;
    view.rotate(e.clientX-drag[0],e.clientY-drag[1]);drag=[e.clientX,e.clientY];
    camera(null);refresh();
  };
  canvas.onlostpointercapture=()=>{drag=null};
  canvas.onwheel=e=>{e.preventDefault();view.zoom(e.deltaY);refresh()};
  document.addEventListener('keydown',e=>{
    if(e.target.matches('select,input')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(['Space','ArrowLeft','ArrowRight'].includes(e.code)){
      e.preventDefault();
      if(e.code==='Space')toggle();else jump(frame+(e.code==='ArrowLeft'?-1:1));
    }
  });
  await select('pulse');
  $('loading').hidden=true;
  window.addEventListener('resize',refresh);
  requestAnimationFrame(tick);
}
start().catch(e=>{
  console.error(e);
  $('loading').textContent='三维场景加载失败，请使用支持 WebGL 2 的浏览器。'+e.message;
});
