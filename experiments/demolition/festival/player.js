(function(){
  'use strict';
  const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
  const {all:scenes,demos:controls,rows:bench}=FairBench,publicCount=4;
  const labels=['弹珠公寓','连廊钟楼','金猫展馆','双拼楼','弹珠公寓','连廊钟楼','金猫展馆','双拼楼'];
  const brief=['别让六枚弹珠滚出绿框。','两座塔连着一口会摆动的钟，钟和桥也算待拆件。',
    '展馆底层有金猫。把楼收好，还得让它留在原位。','只拆暖色一翼。薄荷绿色的一半要原样保留。'];
  const equipment={blade:'窄板',jaw:'夹爪',sweep:'扫板',pulse:'翻转'};
  const rank=[...FairPlayers].sort((a,b)=>b.total-a.total);
  let level=0,seat=rank[0],base=16,run,view,loaded=-1,angle='orbit',tick=0,playing=false,last=0,version=0;
  function change(){
    angle='orbit';view?.camera(angle,'tour');
    load();
  }
  function button(parent,text,click){
    const b=document.createElement('button');b.textContent=text;b.onclick=click;$(parent).append(b);return b;
  }
  const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on));
  labels.forEach((label,i)=>button('levels',(i<publicCount?'练 '+(i+1):'隐 '+(i-publicCount+1))+' · '+label,()=>{
    if(base===16||base>=controls.length)base=-1;
    level=i;change();
  }));
  for(const p of rank){
    const b=button('players',p.id+' · '+p.model,()=>{seat=p;base=-1;change()});
    const score=document.createElement('b');
    score.textContent=p.total.toFixed(2);b.append(score);
  }
  function comparisons(){
    const all=controls.map(([name,plan],i)=>({name,plan,result:bench[level][i]}));
    all[16].name='演示 · 草莓大逃亡';
    $('base').replaceChildren(new Option('对照方案与试跑事故','-1'));
    const group=label=>{
      const g=document.createElement('optgroup');g.label=label;$('base').append(g);return g;
    };
    const fixed=group('主办方固定方案');
    all.forEach(({name,result},i)=>fixed.append(new Option(name+' · '+result.score.toFixed(2),i)));
    const attempts=Outtakes.filter(t=>t.i===level);
    if(attempts.length){
      const g=group('选手练习事故 · 不计入总榜');
      for(const {seat,trial,plan,result} of attempts){
        const name=seat+' 席 · 第 '+trial+' 次';
        g.append(new Option(name+' · '+result.damage[0].label,all.length));
        all.push({name,plan,result});
      }
    }
    return all;
  }
  for(const p of rank){
    const row=$('scores').insertRow();
    row.insertCell().textContent=p.model;
    for(let i=4;i<8;i++){
      const b=document.createElement('button');
      b.textContent=p.rounds[i].result.score.toFixed(2);
      b.onclick=()=>{seat=p;base=-1;level=i;change();$('levels').scrollIntoView()};
      row.insertCell().append(b);
    }
    row.insertCell().textContent=p.total.toFixed(2);
  }
  $('incident').onclick=async()=>{
    base=16;level=0;angle='orbit';
    await load();
    if(run&&level===0&&base===16)jump(run.result.damage.find(d=>d.label.includes('草莓')));
  };
  async function outtake(trial){
    const attempt=Outtakes.find(t=>t.seat==='B'&&t.trial===trial);
    level=attempt.i;angle='orbit';
    const index=controls.length+Outtakes.filter(t=>t.i===level).indexOf(attempt);
    base=index;
    await load();
    if(!run||base!==index||level!==attempt.i)return;
    if(trial===8)jump(run.result.damage.find(d=>d.label.includes('牛奶盒')));
    else{
      $('speed').value='.5';seek(run.result.damage[0].tick-130);$('play').click();
    }
  }
  $('both').onclick=()=>outtake(6);
  $('milk').onclick=()=>outtake(8);
  function jump(hit){
    if(!run||!hit)return;
    const shop=run.pieces[hit.id].shop;
    const target=shop===1?'cake':shop===0?'mart':'orbit';
    if(run.pieces[hit.id].kind==='cat')showCat(true);
    for(const b of $('views').children)if(b.dataset.angle===target)b.click();
    $('speed').value='.5';seek(hit.tick-100);$('play').click();
  }
  $('base').onchange=()=>{base=+$('base').value;load()};
  function paint(){
    if(!run)return;
    const k=Math.round(tick),t=k/Town.Hz;
    view.render(run,k);
    $('clock').textContent=t.toFixed(2)+' / 15 s';$('time').value=k;
    const active=run.actions.filter(a=>a.start<=t&&a.end>t).map(a=>equipment[a.type]);
    const hit=run.result.damage.find(d=>d.tick<=k&&d.tick+85>k);
    $('status').textContent=run.pieces.length+' 件 · '+(hit?hit.label+' 移位':k===1350?'终场验收':active.join(' + ')||'静置观察');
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
    try{const plan=JSON.parse($('plan').value);Festival.validate(plan);load(plan)}
    catch(e){$('error').textContent=e.message}
  };
  function receipt(name){
    const j=run.result,s=scenes[level];
    $('brief').textContent=s.floors+' 层 · '+brief[level%4]+' 目标是把废墟留在绿框内、降到黄色虚线以下。';
    $('who').textContent=name;
    $('remove').hidden=!run.actions.some(a=>a.type==='sweep');
    $('verdict').textContent=j.score.toFixed(2);
    $('ledger').replaceChildren();
    j.points.forEach((v,i)=>{
      const title=document.createElement('span'),bar=document.createElement('meter'),score=document.createElement('b');
      bar.max=[40,25,25,10][i];bar.value=v;
      title.textContent=['拆除','收拢','保护','经济'][i];score.textContent=v.toFixed(2)+' / '+bar.max;
      $('ledger').append(title,bar,score);
    });
    $('summary').textContent='拆除 '+j.done+'% · 收拢 '+j.inside+'% · 保护 '+j.safe+'% ｜ 设备 '+j.price+' 币 · 清场 '+(j.fee-j.price)+' 币';
    $('events').replaceChildren();
    const first=new Map();
    for(const hit of j.damage)if(!first.has(hit.label))first.set(hit.label,hit);
    $('damage').textContent=j.damage.length?'受损 '+j.damage.length+' 件 · 选择事故慢放':'邻店与保护物完好';
    for(const hit of first.values()){
      const n=j.damage.filter(e=>e.label===hit.label).length;
      button('events',(hit.tick/90).toFixed(2)+'s '+hit.label+(n>1?' ×'+n:''),()=>jump(hit));
    }
    $('explain').textContent=j.damage.length?'同类物件合并显示，点击回到首次移位前。':'物件移动超过 0.4 格或转动超过 30° 才计损失。';
  }
  $('remove').onclick=()=>{
    if(run)load(run.actions.filter(a=>a.type!=='sweep').map(({type,path,start,power})=>
      path?{type,path}:{type,power,at:Math.round(start*10)}),'去掉扫板');
  };
  async function load(custom,customName='自定义'){
    const id=++version;
    pause();run=null;$('error').textContent='';
    $('wait').hidden=false;$('wait').textContent='正在计算回放…';
    const choice=comparisons()[base];
    $('base').value=custom?-1:base;
    [...$('levels').children].forEach((b,i)=>pressed(b,i===level));
    [...$('players').children].forEach((b,i)=>pressed(b,!custom&&base<0&&rank[i]===seat));
    const plan=custom??(choice?.plan??seat.rounds[level].plan);
    $('plan').value='[\n  '+plan.map(p=>JSON.stringify(p)).join(',\n  ')+'\n]';
    const name=custom?customName:choice?.name??seat.model;
    try{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      if(id!==version)return;
      const trace=await Festival.play(scenes[level],plan,true);
      if(id!==version)return;
      if(!custom){
        const expected=choice?.result??seat.rounds[level].result;
        if(JSON.stringify(trace.result)!==JSON.stringify(expected))
          $('error').textContent='本机复算与裁判记录不符，当前显示本机结果。';
      }
      if(loaded!==level){
        view?.dispose();view=createView(canvas,trace.pieces);loaded=level;
      }
      view.camera(angle,'tour');
      for(const b of document.querySelectorAll('[data-angle]'))pressed(b,b.dataset.angle===angle);
      $('xray').hidden=scenes[level].mode!=='gallery';
      showCat(!$('xray').hidden);
      run=trace;receipt(name);seek(0);$('wait').hidden=true;
    }catch(e){$('wait').textContent='无法生成回放 · '+e.message}
  }
  function showCat(on){view.showExhibit(on);pressed($('xray'),on)}
  $('xray').onclick=()=>{if(run){showCat($('xray').getAttribute('aria-pressed')!=='true');paint()}};
  for(const b of document.querySelectorAll('[data-angle]'))b.onclick=()=>{
    angle=b.dataset.angle;view?.camera(angle,'tour');paint();
    for(const other of document.querySelectorAll('[data-angle]'))pressed(other,other===b);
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
  const highlight={'#cake':'incident','#both':'both','#milk':'milk'}[location.hash];
  if(highlight)$(highlight).click();else load();
})();
