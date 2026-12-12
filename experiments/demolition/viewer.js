'use strict';
const $=id=>document.getElementById(id);
const views=[...document.querySelectorAll('canvas')].map(c=>c.getContext('2d'));
const demo=Lab.scene(), example=solve(demo);
const choices=[
  ['方案一',example.slice(2,8)],['方案二',example.slice(0,6)],
  ['少搬一块',example.slice(0,-1)],['示例程序',example],['原地松扣',[]]
];
let replay,frame,playing=false,last=0,remainder=0;
function draw() {
  const {scene,frames,plan,fps,ticks,result}=replay;
  const u=Math.min(1,Math.max(0,(frame+90)/90)), t=u*u*(3-2*u);
  const poses=frame>=0 ? frames[frame] : scene.blocks.map((b,i)=>
    [b.x+(frames[0][i][0]-b.x)*t,b.y,0]);
  const hit=result.hit && frame>=result.hit.tick?result.hit:null;
  const rack=Math.max(0,Math.min(1,(-frame-90)/20));
  views.forEach((ctx,i)=>drawStreet(ctx,scene,poses,i===1,$('ids').checked,hit,rack));
  $('seek').value=frame;
  $('time').textContent=frame<0?'准备中':(frame/fps).toFixed(2)+' / '+(ticks/fps).toFixed(2)+' s';
  $('play').textContent=playing?'Ⅱ 暂停':frame===ticks?'↻ 重播':'▶ 播放';
  const status=$('status');
  status.className=hit || (frame===ticks && !result.ok)?'bad':frame===ticks?'pass':'';
  if(frame===ticks)status.textContent=(result.ok?'通过':'未通过')+' · '+result.reason+' · 高度 '+result.height+' / 152';
  else if(hit)status.textContent=(hit.tick/fps).toFixed(2)+' s · #'+hit.id+' 碰到'+hit.shop;
  else if(frame<0)status.textContent='准备搬移 '+plan.length+' 块 · 猜猜招牌会落在哪儿？';
  else if(result.outside && frame>=result.outside.tick)status.textContent='#'+result.outside.id+' 曾越过绿框 · 只看最终落点';
  else status.textContent='已松扣 · 等待落稳';
}
function jump(target) {
  playing=false; frame=Math.max(-replay.fps,Math.min(target,replay.ticks));draw();
}
function toggle() {
  if(frame===replay.ticks) frame=-replay.fps;
  playing=!playing;last=performance.now();remainder=0;draw();
}
function animate(now) {
  if(playing) {
    remainder+=Math.max(0,now-last)*replay.fps*Number($('speed').value)/1000;
    last=now;
    const n=Math.floor(remainder);
    if(n>0){
      remainder-=n;frame=Math.min(replay.ticks,frame+n);
      if(frame===replay.ticks)playing=false;
      draw();
    }
  }
  requestAnimationFrame(animate);
}
function loadReplay(r,preset=-1) {
  replay=r;
  $('err').textContent='';
  [...$('presets').children].forEach((btn,i)=>{
    btn.classList.toggle('active',i===preset);
    btn.setAttribute('aria-pressed',i===preset);
  });
  $('moves').value=JSON.stringify(r.plan);
  $('cost').textContent=r.result.cost+' / '+r.scene.budget;
  $('seek').min=-r.fps;$('seek').max=r.ticks;
  jump(-r.fps);
}
choices.forEach(([title,plan],i)=>{
  const btn=document.createElement('button');
  btn.textContent=title;btn.onclick=()=>loadReplay(Lab.run(demo,plan),i);
  $('presets').append(btn);
});
$('play').onclick=toggle;
$('prev').onclick=()=>jump(frame-1);
$('next').onclick=()=>jump(frame+1);
$('reset').onclick=()=>jump(-replay.fps);
$('seek').oninput=e=>jump(Number(e.target.value));
$('ids').onchange=draw;
$('swap').onclick=()=>$('views').classList.toggle('swap');
$('event').onclick=()=>{
  const event=replay.result.hit ?? replay.result.outside;
  jump(event?event.tick:replay.ticks);
};
document.addEventListener('keydown',e=>{
  if(e.target.matches('textarea,select,input:not([type=range])') || e.altKey || e.ctrlKey || e.metaKey)return;
  if(['Space','ArrowLeft','ArrowRight'].includes(e.code)){
    e.preventDefault();
    if(e.code==='Space')toggle();else jump(frame+(e.code==='ArrowLeft'?-1:1));
  }
});
$('fill').onclick=()=>$('moves').value=JSON.stringify(example);
$('apply').onclick=()=>{
  try {loadReplay(Lab.run(demo,JSON.parse($('moves').value)));toggle()}
  catch(e){$('err').textContent=e.message}
};
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify(replay)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='meow-street.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('import').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  try {
    if(file.size>4000000)throw Error();
    const r=JSON.parse(await file.text());
    if(r.version!==1 || JSON.stringify(r.scene)!==JSON.stringify(demo))throw Error();
    const expected=Lab.run(demo,r.plan);
    if(JSON.stringify(expected)!==JSON.stringify(r))throw Error();
    loadReplay(expected);
  }catch{
    $('status').textContent='无法复核，请使用本版本六层楼的完整回放。';
    playing=false; $('play').textContent='▶ 播放';
  }
};
$('presets').firstChild.click();
requestAnimationFrame(animate);
