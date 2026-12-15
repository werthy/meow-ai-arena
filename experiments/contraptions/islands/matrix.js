// UI for finite parameter sweeps. The selection contains cell indices into
// the finished scan. Editing an axis always invalidates prior measurements.
(function () {
  'use strict';
  const I=Workshop,R=I.range,M=I.matrix,{$,el,button,choice,pressed,format,download}=I.ui;
  const side=i=>i?'乙':'甲';
  const track={x:'星标 · X 位置',y:'星标 · Y 高度',z:'星标 · Z 侧移',lean:'星标 · 倾斜角',
    high:'星标 · Y 高度',far:'星标 · X 位置',wet:'星标 · 浸水',
    boxY:'货箱 · Y 高度',boxX:'货箱 · X 位置',boxZ:'货箱 · Z 侧移'};
  const result=(key,n)=>{
    if (n===null) return '—';
    const digits=key==='count'?0:key==='lean'?1:2;
    return Number(n.toFixed(digits)).toFixed(digits);
  };
  const dropdown=(id,label)=>{const n=el('select');n.id=id;n.setAttribute('aria-label',label);return n};
  function open(rows,keys,id,apply,cache) {
    const {body,foot,close}=I.panels.sheet('逐档试跑','matrixDialog');
    const panel=$('sheet'),source=dropdown('sweepSource','使用哪张图纸'),metric=dropdown('sweepMetric','每格显示的读数');
    const controls=el('div','sweepTools'),axes=el('div','sweepAxes'),banner=el('div','row sweepHeader');
    const table=el('table','sweepGrid'),scroll=el('div','sweepScroll'),stage=el('div','sweepStage');
    const status=el('p','sweepNote'),scale=el('div','sweepScale'),focus=el('div','sweepChoice'),state=el('span');
    const run=button('开始试跑',launch,'teal','play');run.id='sweepRun';
    const restore=button('上张表',reopen,'bare','clock');restore.id='sweepRestore';restore.hidden=!cache.plan;
    const cancel=button('停止',()=>{token++;busy(false);reset('已停止，这次读数已清空。')});
    cancel.id='sweepStop';cancel.hidden=true;
    const compare=button('带回自由场',()=>{
      const chosen=selection.map(i=>M.chosen(plan,i));
      const key=plan.horiz.key;
      if (plan===cache.plan) {
        cache.selection=selection.slice();cache.metric=metric.value;
      }
      close();apply(chosen,key,track[metric.value]);
    },'primary','copy');compare.id='sweepCompare';
    const data=button('下载读数',()=>download('逐档读数 · '+plan.d.name,{format:'islands-readings-1',...plan}),'','send');
    data.id='sweepExport';
    const display=el('div','row sweepMeter'),info=el('small','',
      '每格独立试跑 8 秒。星号标出原设置。横向滚动可看全表，破折号表示无对应物体或事件。');
    const guide=el('small','','先点一格给乙，再点一格给甲。也可点下方按钮指定要修改的一侧。颜色只代表读数大小。');
    let plan=null,token=0,complete=false,selection=[],active=1,buttons=[];
    const axisControls={};
    function axis(k,title) {
      const line=el('div','row');
      const key=dropdown('sweep'+k,title),size=dropdown('sweepN'+k,title+'格数'),by=dropdown('sweepD'+k,title+'档距');
      const measure=el('span','sweepSpan');
      choice(size,[3,5,7,9].map(n=>[n,n+' 格']),7);
      const update=()=>{
        const field=R.params[key.value];
        size.disabled=by.disabled=!field;
        measure.textContent=field?'步长 '+format(field[3]*(+by.value||1))+field[5]:'单行';
      };
      const stride=()=>{
        const field=R.params[key.value];
        const valid=M.strides.filter(n=>!field||n*(+size.value-1)<=(field[2]-field[1])/field[3]+1e-6);
        choice(by,valid.map(n=>[n,n===1?'逐档':'每 '+n+' 档']),valid.includes(+by.value)?+by.value:1);
        update();
      };
      key.onchange=size.onchange=()=>{stride();reset()};
      by.onchange=()=>{update();reset()};
      line.append(el('strong','',title),key,size,by,measure);axes.append(line);
      axisControls[k]={key,size,by,stride};
    }
    axis('X','横轴');axis('Y','纵轴');
    const {X,Y}=axisControls;
    const spec=()=>({x:X.key.value,y:Y.key.value,nx:+X.size.value,ny:+Y.size.value,dx:+X.by.value,dy:+Y.by.value});
    const value=(c,k=metric.value)=>result(k,c.reading[k]);
    function describe(c) {
      const fields=[plan.horiz,plan.vert].filter(a=>a.key);
      return fields.map(a=>R.params[a.key][0]+' '+c.spec[a.key]).join(' · ');
    }
    function setup() {
      if (source.value==='last') return reopen();
      const i=+source.value,s=rows[i].spec,which=R.usable(s),hint=M.examples[id];
      const options=which.map(k=>[k,R.params[k][0]]),x=hint&&which.includes(hint.x)?hint.x:keys[i];
      const y=hint&&which.includes(hint.y)?hint.y:x==='rise'?'speed':'rise';
      choice(X.key,options,x);choice(Y.key,[['','只试一行'],...options],y===x?'':y);
      for (const v of [X,Y]) v.stride();
      choice(metric,Object.entries(M.metrics).map(([k,[label,unit]])=>[k,label+'（'+unit+'）']),
        hint&&(!hint.key.startsWith('box')||s.mass)?hint.key:s.mass?'boxY':'x');
      reset();
    }
    function busy(on) {
      controls.inert=on;run.hidden=on;cancel.hidden=!on;restore.hidden=on||!cache.plan;
      metric.disabled=on;compare.disabled=data.disabled=on||!complete;
    }
    function message(txt,error=false) {
      status.classList.toggle('error',error);status.textContent=txt;
    }
    function adjust() {
      state.textContent=plan?plan.cells.length+' 次 · '+R.terrains[plan.cells[0].spec.terrain]:'';
    }
    const draft=()=>source.value==='last'?M.chosen(cache.plan,cache.origin):rows[+source.value];
    function reset(txt) {
      complete=false;plan=null;stage.hidden=true;compare.disabled=data.disabled=true;
      table.replaceChildren();focus.replaceChildren();scale.replaceChildren();
      try {
        plan=M.plan(draft(),spec());run.disabled=false;
        message(txt||'留住原刻度，靠近边界时自动往另一边多取几格。可以随时停止。');
      } catch (err) {run.disabled=true;message(err.message,true)}
      adjust();
    }
    function build() {
      const header=el('tr');
      header.append(el('th','',plan.vert.key?'纵 / 横':'横轴'));
      for (const x of plan.horiz.values) header.append(el('th','',x));
      table.replaceChildren(header);buttons=[];
      for (const [j,y] of plan.vert.values.entries()) {
        const row=el('tr');
        row.append(el('th','',y??'—'));
        plan.cells.filter(c=>c.j===j).forEach(c=>{
          const entry=el('td'),b=button('…',()=>{
            if (!complete) return;
            selection[active]=c.index;active=1-active;mark();
          });
          b.disabled=true;b.dataset.index=c.index;
          if (c.current) b.className='origin';
          buttons.push(b);entry.append(b);row.append(entry);
        });
        table.append(row);
      }
      stage.hidden=false;
    }
    const choose=[0,1].map(i=>button('',()=>{active=i;mark()}));
    function mark() {
      for (const [i,b] of buttons.entries()) {
        const tag=selection.map((n,j)=>n===i?side(j):'').join('');
        b.dataset.side=tag;
        b.setAttribute('aria-pressed',String(!!tag));
      }
      for (const [i,b] of choose.entries()) {
        const c=plan.cells[selection[i]];
        b.textContent=side(i)+'　'+describe(c)+'　'+value(c)+(c.reading[metric.value]===null?'':M.metrics[metric.value][1]);
        pressed(b,active===i);
      }
    }
    function paint() {
      if (!complete) return;
      const k=metric.value,[title,unit]=M.metrics[k];
      const nums=plan.cells.map(c=>c.reading[k]).filter(Number.isFinite);
      const lo=Math.min(...nums),hi=Math.max(...nums);
      function color(x) {
        const t=hi>lo?(x-lo)/(hi-lo):0.5;
        const cool=[196,226,249],warm=[255,195,102],mid=[246,246,226];
        return 'rgb('+mid.map((v,i)=>Math.round(v+Math.abs(2*t-1)*((t>0.5?warm:cool)[i]-v))).join(',')+')';
      }
      for (const c of plan.cells) {
        const b=buttons[c.index],n=c.reading[k];
        b.disabled=false;b.textContent=value(c);
        b.style.background=n===null?'#edf0ec':color(n);
        b.title=describe(c)+' · '+title+' '+(n===null?'无读数':format(n)+unit)+(c.current?' · 原设置':'');
        b.setAttribute('aria-label',b.title);
      }
      if (nums.length&&hi===lo) scale.replaceChildren(el('span','','有读数的格子均为 '+result(k,lo)+unit));
      else if (nums.length) scale.replaceChildren(el('span','',result(k,lo)),el('i'),el('span','',result(k,hi)+unit));
      else scale.replaceChildren(el('small','','本组没有这项读数'));
      focus.replaceChildren(...choose);
      mark();
    }
    function sources(value=0) {
      const entries=rows.map(({d,spec:s},i)=>[i,side(i)+' · '+d.name+' · '+R.terrains[s.terrain]]);
      if (cache.plan) entries.push(['last','上张表 · '+cache.plan.d.name]);
      choice(source,entries,value);
    }
    function reopen() {
      if (!cache.plan) return;
      plan=cache.plan;sources('last');
      complete=true;run.disabled=false;active=1;
      selection=cache.selection.slice();
      const keys=R.usable(draft().spec).map(k=>[k,R.params[k][0]]);
      for (const [axis,def] of [[X,plan.horiz],[Y,plan.vert]]) {
        choice(axis.key,axis===Y?[['','只试一行'],...keys]:keys,def.key);
        axis.size.value=def.key?def.values.length:7;
        axis.stride();
        axis.by.value=def.by||1;axis.stride();
      }
      metric.value=cache.metric;
      adjust();build();busy(false);focus.hidden=guide.hidden=false;paint();
      message('已载入上张表的原图和读数。当前自由场图纸不变，直到你带回选中的两格。');
    }
    async function launch() {
      const stamp=++token;
      reset();
      if (!plan) return;
      build();busy(true);focus.hidden=guide.hidden=true;
      const stopped=()=>stamp!==token||!panel.open||!body.isConnected;
      try {
        message('正在算第 1 格…');
        const p=await M.sweep(draft(),spec(),{
          cancel:stopped,
          async progress(c,n) {
            if (stopped()) return;
            buttons[c.index].textContent=value(c);
            message('已试 '+(c.index+1)+' / '+n+' 格');
            await new Promise(resolve=>requestAnimationFrame(resolve));
          }
        });
        if (!p||stopped()) return;
        plan=p;complete=true;
        const before=plan.cells.find(c=>c.current);
        selection=[before.index,before.index+(before.i+1<plan.horiz.values.length?1:-1)];active=1;
        Object.assign(cache,{plan,origin:before.index,selection:selection.slice(),metric:metric.value});
        sources(source.value);
        busy(false);focus.hidden=guide.hidden=false;
        paint();
        message('已试完 '+plan.cells.length+' 格。切换读数不需要重跑。');
      } catch (err) {if (!stopped()) {busy(false);reset();message(err.message,true)}}
    }
    sources();
    source.onchange=setup;metric.onchange=paint;
    panel.addEventListener('close',()=>{token++},{once:true});
    banner.append(source,state);controls.append(banner,axes);
    display.append(metric,scale);scroll.append(table);stage.append(scroll,focus,guide);
    status.setAttribute('role','status');
    body.append(controls,display,info,status,stage);
    foot.append(run,cancel,restore,el('span','filler'),data,compare);
    setup();
  }
  I.openMatrix=open;
})();
