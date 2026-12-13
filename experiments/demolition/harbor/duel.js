(function(){
  'use strict';
  const $=id=>document.getElementById(id),P=Port,{hz,depart,end}=P;
  const episodes=PortBroadcast,tabs=episodes.filter(q=>q.tab),chapters=episodes.filter(q=>q.series==='height');
  const stacked=matchMedia('(max-width:700px)');
  const sides=()=>stacked.matches?['上面','下面','难说']:['左边','右边','难说'];
  const history=new Map(),views=[];
  let story,index,phase,auto=false,clock=0,playing=false,last,handle,busy=false,revision=0;
  let dryClock,poll,angle='auto',inspect=false,controlsKey='';
  let adjusting=false,delta=0,tracking=null;
  const attempts=new Map(),mirror=episodes.findIndex(q=>q.id==='mirror');
  const offsetLabel=n=>n===0?'原落点':(n>0?'向船头 ':'向船尾 ')+Math.abs(n)+' 格';
  function tuningInfo(){
    $('offsetText').textContent=offsetLabel(delta);
    $('offset').value=delta;
    $('forward').disabled=delta>=2;$('backward').disabled=delta<=-2;
    const best=[...attempts].sort((a,b)=>b[1]-a[1])[0];
    $('trialInfo').textContent=best?
      '已试 '+attempts.size+' 个落点。两路中较低的过线运量，个人最好为 '+best[1]+'%（'+offsetLabel(best[0])+'）。':
      '甲板上的红圈代表抓斗计划松开的位置。调完点「直接开工」，看看两边能否都带走 60%。';
  }
  function tune(n){
    delta=P.clamp(n,-2,2);load(mirror);
  }
  const max=()=>hz*(phase==='run'?end:depart);
  const atEnd=()=>clock>=max();
  const tick=()=>Math.min(max(),Math.round(clock));
  const paused=()=>!playing&&!busy;
  const atPier=()=>phase==='run'&&clock===depart*hz&&paused();
  const prediction=()=>atPier()?'pier':phase;
  const instant=()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
  function choose(parent,i){
    [...$(parent).children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  }
  function panel(i){
    const el=$('card').content.firstElementChild.cloneNode(true);
    $('contest').append(el);
    const pick=sel=>el.querySelector(sel),canvas=pick('canvas');
    canvas.setAttribute('aria-label',(i?'第二':'第一')+'路三维回放，可拖动旋转');
    const build=P.createView(canvas,pick('.pointer'),true);
    canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
    canvas.onpointermove=e=>{
      if(!canvas.hasPointerCapture(e.pointerId))return;
      for(const a of views)a.view.rotate(e.movementX,e.movementY);
      choose('angles',-1);angle=null;draw();
    };
    canvas.onwheel=e=>{
      e.preventDefault();
      for(const a of views)a.view.zoom(e.deltaY);
      draw();
    };
    const fields=['strong','.who','.cost','.reading','.detail','.gauge i','.label','.notice','.alarm'];
    const [title,by,fee,reading,detail,gauge,label,notice,alarm]=fields.map(pick);
    return {el,canvas,build,title,by,fee,reading,detail,gauge,label,notice,alarm};
  }
  function renderSide(a,k){
    const {site,run,view}=a,t=k/hz,live=phase==='run',dry=phase==='dry',done=live&&k===max();
    const j=live?run.result:null,departed=t>=depart;
    const tracked=live&&tracking?.side===a?tracking.item:null;
    const mark=tracked?{ids:[tracked.id],label:tracked.name+' · '+tracked.pct+'%',loss:tracked}:
      inspect&&done&&j.blocked.length?{ids:j.blocked,label:'挡住了地基'}:null;
    view.render(live?run.frames[k]:site.frame(t),t,phase,mark,run?.losses);
    const age=site.flip?t-site.flip.at:-100;
    a.alarm.hidden=phase==='static'||age< -1.1||age>.5;
    if(!a.alarm.hidden)a.alarm.textContent='翻转爆破 '+'▰'.repeat(site.flip.level)+'▱'.repeat(3-site.flip.level)+
      (age<0?'  '+(-age).toFixed(1)+' s':dry?' 预演':' 启动！');
    a.el.classList.toggle('ready',!live);
    a.notice.hidden=true;a.notice.className='notice';a.reading.className='reading';
    if(!live){
      a.label.textContent=dry?'空演 · 只动机械':a.gear;
      const active=site.tools.filter(d=>d.bars.some(([start,stop])=>start<=t&&t<=stop));
      a.reading.textContent=dry&&active.length&&k<max()?[...new Set(active.map(d=>P.names[d.kind]))].join(' + '):site.s.name;
      a.detail.textContent=dry?k===max()?'空演完成':'楼体暂时固定':
        (site.s.wave>3?'大浪':'起伏浪')+' · 过线至少 60%';
      return;
    }
    const stats=run.stats[k],arrived=j.boats.every(b=>b.event&&k>=b.event);
    const load=done||arrived?j.after:P.round(stats.reduce((sum,v)=>sum+v.load,0));
    a.gauge.style.width=P.clamp(load,0,100)+'%';
    const hit=j.damage.filter(d=>d.tick<=k);
    a.label.textContent=departed?'离港时 '+j.before+'%':hit.length?'邻店已有 '+hit.length+' 件移位':'距开船 '+(depart-t).toFixed(1)+' 秒';
    a.reading.textContent=(done||arrived?'运到 ':departed?'在船上 ':'已装 ')+load+'%';
    a.detail.textContent=stats.length===1?'倾角 '+stats[0].tilt+'° · 目标 60%':
      '01 船 '+stats[0].load+'% · 02 船 '+stats[1].load+'%';
    if(done){
      a.reading.classList.toggle('bad',!j.pass);
      const issue=!j.safe?'邻店受损':!j.clear?'地基受阻':!j.intact?'未安全抵达':!j.split?'分船不足':'运量不足';
      a.notice.textContent=j.pass?'交付成功':issue;
      a.notice.classList.add(j.pass?'good':'bad');a.notice.hidden=false;
      a.detail.textContent=(site.s.lot&&j.clear?'地基已空 · ':'')+j.score.toFixed(2)+' 分';
    }else{
      const loss=run.losses.find(q=>q!==tracked&&q.out&&q.pct>=4&&k>=q.out&&k-q.out<hz*1.15);
      const notice=hit.length&&k-hit.at(-1).tick<hz*1.2?hit.at(-1).label+'移位':
        loss?loss.name+'离舱':arrived?'已过线':'';
      a.notice.textContent=notice;a.notice.hidden=!notice;
      if(notice&&!arrived)a.notice.classList.add('bad');
    }
  }
  function camera(v){
    angle=v;
    for(const a of views)a.view.camera(v);
    for(const b of $('angles').children)b.setAttribute('aria-pressed',String(b.dataset.view===v));
    draw();
  }
  function review(t,v,slow,focus=null){
    stop();auto=false;inspect=false;phase='run';tracking=focus;
    clock=t*hz;$('speed').value=slow?'.5':'1';camera(v);
    if(slow)play();
  }
  function reviewButton(title,onclick){
    const b=document.createElement('button');b.textContent=title;b.onclick=onclick;$('reviews').append(b);
    return b;
  }
  function summary(){
    const labels=sides();
    const [l,r]=views.map(a=>a.run.result),d=P.round(l.score-r.score);
    const winner=d===0?'同分':labels[d>0?0:1]+'高出 '+Math.abs(d).toFixed(2)+' 分';
    const before=poll.static==null?'':(' · 看布置选了'+labels[poll.static]);
    const after=poll.dry==null?'':(' · 看空演选了'+labels[poll.dry]);
    const pier=poll.pier==null?'':(' · 离港选了'+labels[poll.pier]);
    $('winner').textContent=winner+before+after+pier;
    const loss=x=>P.round(x.before-x.after);
    const reason={
      swell:'左边离港时多装了 '+P.round(l.before-r.before)+' 个百分点。过浪后，右边比交付线多了 '+P.round(r.after-P.target)+' 个百分点。',
      mirror:'两边都装了 '+l.before+'%。换来浪方向后，过线运量相差 '+P.round(Math.abs(l.after-r.after))+' 个百分点。',
      split:'A 席从离港到过线少了 '+loss(l)+' 个百分点，B 席少了 '+loss(r)+' 个百分点。屋顶小屋从哪艘船滑下去了？',
      shop:'第一稿撞动便利店 '+l.damage.length+' 件物品。交卷时，抓斗只拿小屋，剩下的交给推臂和传送带。',
      lot:'两边交付量都超过九成。左边有 '+l.blocked.length+' 件挡住新馆的位置，右边的地基已经腾空。',
      fare:'左边多运到 '+P.round(l.after-r.after)+' 个百分点，多花了 '+(l.cost-r.cost)+' 币。费用折扣让两边的排名反过来了。',
      height:'短臂离港时装了 '+r.before+'%，滑走一块楼板后，离六成只差 '+P.round(P.target-r.after)+' 个百分点。抓斗这船一件也没丢。',
      height5:'升高一层后，抓斗这船丢了屋顶小屋等货物，少了 '+loss(l)+' 个百分点。短臂这船刚好多出 '+P.round(r.after-P.target)+' 个百分点。',
      higher:'和上一局比，抓斗这船离港时少装了 '+P.round(chapters[1].scenes[0].check[2]-l.before)+' 个百分点，过线时却多了 '+P.round(l.after-chapters[1].scenes[0].check[3])+' 个百分点。短臂这边完全没动。'
    };
    $('analysis').textContent=reason[story.id].replace('左边',labels[0]).replace('右边',labels[1]);
    $('reviews').replaceChildren();
    if(adjusting){
      const floor=Math.min(l.after,r.after);
      attempts.set(delta,floor);tuningInfo();
      $('winner').textContent=(l.pass&&r.pass?'两种浪向都交付了':'还没同时过关')+' · 较低运量 '+floor+'%';
      $('analysis').textContent=offsetLabel(delta)+'，两艘船都从 '+l.before+'% 出发，过线时分别剩 '+l.after+'% 和 '+r.after+'%。';
    }else if(['swell','mirror'].includes(story.id)){
      reviewButton('试调卸货点',()=>{delta=0;location.hash='trim'});
    }
    if(story.series){
      const next=(chapters.indexOf(story)+1)%chapters.length;
      const title=['回到四层','加盖一层 →','抬高抓斗 →'][next];
      reviewButton(title,()=>navigate(episodes.indexOf(chapters[next]))).className='nextPart';
      const side=views[story.id==='height'?1:0],item=side.run.losses[0];
      if(item&&item.pct>=4)reviewButton('追踪'+item.name,()=>review(item.tick/hz-1.25,'stern',true,{side,item}));
    }
    reviewButton('定格离港',()=>review(depart,'ship',false));
    if(story.id==='shop')reviewButton('看便利店',()=>review(4.08,'shop',true));
    else if(story.id==='lot'){
      reviewButton('看爆破',()=>review(0,'site',true));
      reviewButton('验地基',()=>{inspect=true;camera('site')});
    }else if(!story.series||story.id==='higher')reviewButton('过浪慢放',()=>review(11.7,'stern',true));
    $('recap').hidden=false;
    // Only reveal the result while the controls are in view. Don't pull a
    // viewer who is looking at the top of the page down to the lower panel.
    const panel=$('recap'),box=$('watch').getBoundingClientRect();
    if(box.bottom>0&&box.top<innerHeight&&panel.getBoundingClientRect().bottom>innerHeight)
      panel.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  function controls(){
    const pre=phase==='static',dry=phase==='dry',over=atEnd();
    const k=prediction(),columns=sides();
    const key=[index,adjusting,k,phase,busy,playing,over,poll.seen,poll.sailed,poll.preview,poll[k],columns[0]].join('|');
    if(controlsKey===key)return;
    controlsKey=key;
    $('watch').textContent=busy?'计算碰撞…':playing?'Ⅱ 暂停':atPier()?'▶ 出航':pre?'▶ 一键对决':over?dry?'▶ 正式开工':'↻ 重看全程':'▶ 继续观看';
    $('rehearse').textContent=pre?'只看空演':'重看空演';
    $('launch').textContent=phase==='run'?'重看施工':'直接开工';
    $('finish').textContent=pre?'跳到空演末尾':'到末尾';
    for(const id of ['tick','watch','rehearse','launch','finish'])$(id).disabled=busy;
    const allow=!adjusting&&!busy&&(!poll.seen&&(pre&&!poll.preview||dry&&paused()&&over)||atPier()&&!poll.sailed);
    $('votes').hidden=!allow;
    if(allow){
      $('ask').textContent=atPier()?'看完装船呢？':dry?'看完空演呢？':'哪边分高？';
      [...$('votes').querySelectorAll('button')].forEach((b,i)=>{
        b.textContent=columns[i];b.setAttribute('aria-pressed',String(i===poll[k]));
      });
    }
  }
  function draw(){
    if(!story)return;
    const k=tick(),live=phase==='run',done=live&&atEnd();
    if(live&&k>depart*hz)poll.sailed=true;
    $('phase').textContent=phase==='static'?'对决准备':!live?(atEnd()?'空演结束':'设备空演'):
      done?'验收结束':atPier()?'离港定格':k<depart*hz?'拆楼装船':'出航验收';
    $('timer').textContent=(k/hz).toFixed(2)+' / '+max()/hz+' s';
    $('tick').max=max();$('tick').value=k;
    $('castoff').hidden=!live;
    for(const a of views)renderSide(a,k);
    if(!done)$('recap').hidden=true;
    else if($('recap').hidden)summary();
    controls();
  }
  function stop(){
    playing=false;cancelAnimationFrame(handle);controls();
  }
  function play(){
    if(busy)return;
    stop();playing=true;last=null;controls();
    handle=requestAnimationFrame(animate);
  }
  function animate(now){
    if(!playing)return;
    const dt=last===null?0:P.clamp(now-last,0,230)/1000*Number($('speed').value);
    last=now;
    const previous=clock;
    clock=phase==='dry'?dryClock.advance(clock,dt):Math.min(max(),clock+dt*hz);
    if(phase==='run'&&$('hold').checked&&previous<depart*hz&&clock>=depart*hz){
      clock=depart*hz;stop();
      if(angle==='auto')camera('ship');
      else draw();
      return;
    }
    if(atEnd())stop();
    draw();
    if(atEnd()){
      if(phase==='dry'&&auto)launch();
    }else handle=requestAnimationFrame(animate);
  }
  function rehearse(chain){
    if(busy)return;
    auto=chain;inspect=false;tracking=null;poll.preview=true;phase='dry';clock=0;
    camera('auto');play();
  }
  async function launch(){
    if(busy)return;
    const token=++revision;
    auto=false;stop();inspect=false;tracking=null;busy=true;controls();
    try{
      for(const a of views){
        if(a.run)continue;
        await instant();if(revision!==token)return;
        const run=await P.play(a.site.s,a.site.plan,true);
        if(revision!==token)return;
        const j=run.result,record=[j.score,j.pass,j.before,j.after];
        if((!adjusting||!delta)&&JSON.stringify(record)!==JSON.stringify(a.spec.check))
          throw Error('本地重算与归档不符。请用单场观赛页复核。');
        run.losses=P.freightEvents(a.site,run);a.run=run;
      }
    }catch(e){
      if(token===revision)$('problem').textContent=e.message;
      return;
    }finally{if(token===revision){busy=false;controls()}}
    poll.seen=true;phase='run';clock=0;camera('auto');play();
  }
  function seek(t){
    if(busy)return;
    stop();auto=false;inspect=false;tracking=null;
    if(phase==='static'&&t>0){phase='dry';poll.preview=true}
    clock=P.clamp(t,0,max());draw();
  }
  function toggle(){
    if(busy)return;
    if(playing)return stop();
    if(phase==='static'||(phase==='run'&&atEnd()))return rehearse(true);
    if(atEnd())return launch();
    play();
  }
  function load(i){
    revision++;busy=false;cancelAnimationFrame(handle);playing=false;
    index=i;story=episodes[i];
    adjusting=location.hash==='#trim';
    $('tuning').hidden=!adjusting;
    document.body.classList.toggle('adjusting',adjusting);
    if(adjusting)tuningInfo();
    if(!history.has(i))history.set(i,{});
    poll=adjusting?{}:history.get(i);
    phase='static';auto=false;clock=0;inspect=false;tracking=null;
    $('problem').textContent='';$('speed').value='1';
    choose('episodes',tabs.findIndex(q=>q.id===(story.series||story.id)));
    $('chapters').hidden=!story.series;
    choose('chapters',chapters.indexOf(story));
    $('next').textContent=story.series&&story!==chapters.at(-1)?'下一局 →':'下一场 →';
    $('round').textContent=adjusting?'赛后改装':story.tag;
    $('headline').textContent=adjusting?'你会把小屋放在哪儿？':story.title;
    $('hint').textContent=adjusting?'借用 B 席的抓斗。只挪卸货点，时刻不变。两种浪各跑一遍，取较低的过线运量。':story.copy;
    const s=story.scenes[0].s;
    $('target').textContent='10 秒开船 · 过线至少 60%'+(s.lot?' · 腾空地基':'')+
      (s.boats.length===2?' · 每船至少 15%':'')+' · 保护两店';
    story.scenes.forEach((q,j)=>{
      const a=views[j];
      a.run=null;a.spec=q;a.site=P.preview(q.s,adjusting?P.shift(q.plan,delta):q.plan);
      if(adjusting)a.site.delivery=a.site.plan.find(t=>t.kind==='grab').path.at(-1)[3];
      a.view=a.build(a.site);
      a.title.textContent=q.title;a.by.textContent=adjusting?'B 席改装':q.by;a.fee.textContent=a.site.cost+' 币';
      const kinds=q.plan.map(t=>t.kind);
      a.gear=[...new Set(kinds)].map(k=>{
        const n=kinds.filter(v=>v===k).length;
        return P.names[k]+(n>1?' ×'+n:k==='flip'?' '+a.site.flip.level+'档':'');
      }).join(' + ');
    });
    dryClock=P.rehearsalClock(views.map(a=>a.site));
    camera(adjusting?'ship':'auto');
  }
  try{for(let i=0;i<2;i++)views.push(panel(i))}
  catch(e){$('problem').textContent='请使用支持 WebGL 2 的浏览器。'+e.message;return}
  const atHash=()=>location.hash==='#trim'?mirror:Math.max(0,episodes.findIndex(q=>location.hash==='#'+q.id));
  function navigate(i){
    if(location.hash==='#'+episodes[i].id)load(i);
    else location.hash=episodes[i].id;
  }
  for(const [i,q] of tabs.entries()){
    const b=document.createElement('button'),num=document.createElement('b');
    num.textContent=String(i+1).padStart(2,'0');b.append(num,q.tab);
    b.onclick=()=>navigate(episodes.indexOf(q));$('episodes').append(b);
  }
  for(const [i,q] of chapters.entries()){
    const b=document.createElement('button');
    b.textContent=(i+1)+' · '+q.step;b.onclick=()=>navigate(episodes.indexOf(q));$('chapters').append(b);
  }
  for(const b of $('angles').children)b.onclick=()=>camera(b.dataset.view);
  [...$('votes').querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>{
    if(!$('votes').hidden){poll[prediction()]=i;controls()}
  });
  $('rules').onclick=()=>{stop();$('info').showModal()};
  $('forward').onclick=()=>tune(delta+.25);$('backward').onclick=()=>tune(delta-.25);
  $('original').onclick=()=>tune(0);$('leave').onclick=()=>navigate(mirror);
  $('offset').oninput=e=>$('offsetText').textContent=offsetLabel(+e.target.value);
  $('offset').onchange=e=>tune(+e.target.value);
  $('close').onclick=()=>$('info').close();
  $('next').onclick=()=>navigate((index+1)%episodes.length);
  $('watch').onclick=toggle;$('rehearse').onclick=()=>rehearse(false);
  $('launch').onclick=launch;$('finish').onclick=()=>seek(max());
  $('tick').oninput=e=>seek(Number(e.target.value));
  window.addEventListener('hashchange',()=>load(atHash()));
  window.addEventListener('keydown',e=>{
    if($('info').open||['SELECT','INPUT'].includes(e.target.tagName))return;
    if(e.code==='Space')toggle();
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')seek(tick()+(e.key==='ArrowLeft'?-1:1));
    else return;
    e.preventDefault();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)stop()});
  stacked.addEventListener('change',()=>{
    if(!$('recap').hidden)summary();
    controls();
  });
  new ResizeObserver(draw).observe(views[0].canvas);
  load(atHash());
})();
