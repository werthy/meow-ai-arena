(function(){
  'use strict';
  const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
  const {players,scenes,controls,bench,publicCount}=Match02;
  const labels=['偏顶公寓','连廊双楼','错层街角','偏顶高楼','矮连廊','反向阶梯','前后双塔'];
  const equipment={blade:'窄板',jaw:'夹爪',sweep:'扫板',pulse:'翻转'};
  const rank=[...players].sort((a,b)=>b.passed-a.passed||a.sum-b.sum);
  let level=location.hash==='#incident'?5:3,seat=rank[0],base=-1,run,view,loaded=-1,angle='orbit',tick=0,playing=false,last=0,version=0;
  function button(parent,text,click){
    const b=document.createElement('button');b.textContent=text;b.onclick=click;$(parent).append(b);return b;
  }
  const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on));
  labels.forEach((label,i)=>button('levels',(i<publicCount?'练 '+(i+1):'隐 '+(i-publicCount+1))+' · '+label,()=>{
    if(base>=controls.length)base=-1;
    level=i;load();
  }));
  for(const p of rank){
    const b=button('players',p.model,()=>{seat=p;base=-1;load()});
    const score=document.createElement('b');
    score.textContent=p.passed+'/4 · '+(p.passed?p.sum:'—');b.append(score);
  }
  function comparisons(){
    const all=controls.map(([name,plan],i)=>({name,plan,result:bench[level][i]}));
    for(const c of Variants[level]){
      let label=c.label;
      for(const [key,name] of Object.entries(equipment))label=label.replace(key,name);
      all.push({name:'B · '+label,...c});
    }
    if(level>=publicCount)for(const p of players)all.push({
      name:p.id+' · 照搬练习方案',plan:p.rounds[p.fixed].plan,result:p.transfer[level-publicCount]
    });
    $('base').replaceChildren(new Option('对照 · 固定方案与单项改动','-1'));
    all.forEach(({name,result},i)=>$('base').add(new Option(name+' · '+(result.cost??'未通过'),i)));
    return all;
  }
  $('base').onchange=()=>{base=+$('base').value;load()};
  function paint(){
    if(!run)return;
    const k=Math.round(tick),t=k/Town.Hz;
    view.render(run,k);
    $('clock').textContent=t.toFixed(2)+' / 15 s';$('time').value=k;
    const active=run.actions.filter(a=>a.start<=t&&a.end>t).map(a=>equipment[a.type]);
    const hit=run.result.damage.find(d=>d.tick<=k&&d.tick+85>k);
    $('status').textContent=run.pieces.length+' 件 · '+(hit?hit.name+' 接触':k===1350?'终场验收':active.join(' + ')||'静置观察');
  }
  function animate(now){
    if(!playing)return;
    tick=Math.min(1350,tick+(now-last)*.09*Number($('speed').value));last=now;
    paint();
    if(tick>=1350)pause();else frame=requestAnimationFrame(animate);
  }
  let frame;
  function pause(){playing=false;cancelAnimationFrame(frame);$('play').textContent='播放'}
  function seek(k){pause();tick=Math.min(1350,Math.max(0,k));paint()}
  $('play').onclick=()=>{
    if(!run)return;
    if(playing)return pause();
    if(tick>=1350)tick=0;
    playing=true;last=performance.now();$('play').textContent='暂停';frame=requestAnimationFrame(animate);
  };
  $('reset').onclick=()=>seek(0);$('end').onclick=()=>seek(1350);
  $('time').oninput=e=>seek(Number(e.target.value));
  $('try').onclick=()=>{
    try{const plan=JSON.parse($('plan').value);Tour.schedule(plan);load(plan)}
    catch(e){$('error').textContent=e.message}
  };
  function receipt(name){
    const j=run.result;
    $('who').textContent=labels[level]+' · '+name;
    $('verdict').className=j.cost===null?'bad':'';
    $('verdict').textContent=j.cost===null?j.reasons.join(' / '):'通过 · '+j.cost+' 币';
    $('ledger').replaceChildren();
    for(const s of ['最高 '+j.height.toFixed(2)+' 格','越界 '+j.outside+' 件','设备 '+j.tools+' 币','清理 '+j.cleanup+' 币',
      '赔偿 '+j.repair+' 币',j.settled?'已停稳':'未停稳']){
      const cell=document.createElement('span');cell.textContent=s;$('ledger').append(cell);
    }
    $('events').replaceChildren();
    for(const hit of j.damage)button('events',(hit.tick/90).toFixed(2)+'s · '+hit.name,()=>{
      seek(hit.tick-90);$('play').click();
    });
    $('explain').textContent=(j.damage.length?'':'邻店完好。')+'终高 ≤ 4 格、停稳且未碰店铺主体才通过。总榜先比隐藏关通过数，再比通过关花费。';
  }
  async function load(custom){
    const id=++version;
    pause();run=null;$('error').textContent='';
    $('wait').hidden=false;$('wait').textContent='正在计算回放…';
    const choice=comparisons()[base];
    $('base').value=custom?-1:base;
    [...$('levels').children].forEach((b,i)=>pressed(b,i===level));
    [...$('players').children].forEach((b,i)=>pressed(b,!custom&&base<0&&rank[i]===seat));
    const plan=custom??(choice?.plan??seat.rounds[level].plan);
    $('plan').value='[\n  '+plan.map(p=>JSON.stringify(p)).join(',\n  ')+'\n]';
    const name=custom?'自定义':choice?.name??seat.model;
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(id!==version)return;
      const trace=await Tour.simulate(scenes[level],plan,true);
      if(id!==version)return;
      if(!custom){
        const expected=choice?.result??seat.rounds[level].result;
        if(trace.result.cost!==expected.cost||Math.abs(trace.result.height-expected.height)>1e-5)
          $('error').textContent='本机复算与裁判记录不符，当前显示本机结果。';
      }
      if(loaded!==level){
        view?.dispose();view=createView(canvas,trace.pieces);view.camera(angle,'tour');loaded=level;
      }
      run=trace;receipt(name);seek(0);$('wait').hidden=true;
    }catch(e){$('wait').textContent='无法生成回放 · '+e.message}
  }
  for(const b of $('views').children)b.onclick=()=>{
    angle=b.dataset.angle;view?.camera(angle,'tour');paint();
    for(const other of $('views').children)pressed(other,other===b);
  };
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){view?.rotate(e.movementX,e.movementY);paint()}};
  canvas.onwheel=e=>{e.preventDefault();view?.zoom(e.deltaY);paint()};
  window.addEventListener('keydown',e=>{
    if(['TEXTAREA','SELECT','INPUT'].includes(e.target.tagName))return;
    if(e.code==='Space')$('play').click();
    else if(e.key==='ArrowLeft'||e.key==='ArrowRight')seek(Math.round(tick)+(e.key==='ArrowLeft'?-1:1));
    else return;
    e.preventDefault();
  });
  new ResizeObserver(paint).observe(canvas);
  load();
})();
