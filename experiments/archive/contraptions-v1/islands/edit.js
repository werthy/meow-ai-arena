(function () {
  'use strict';
  const I=Workshop,D=I.desk,{$,el,button,choice,decorate,format,pressed,download}=I.ui;
  const kinds={parts:'梁板',links:'接头',axles:'轮对',fans:'风扇'};
  const desc={
    bolt:'贴面固定。两块梁中较弱的一端决定承载上限，接触面积越小越容易断。',
    pin:'沿 Z 轴转动，正数逆时针。速度为 0 时可以随重力摆动，角度限制用弧度。',
    strut:'两端各有挂点。尽量保持原始距离，能承受拉力和压力。',
    spring:'受压后弹开，拉长后缩回。两个挂点之间的初始距离就是自然长度。',
    rope:'绳长等于挂点间距加上余量。松着时不传力，绷紧时只能拉。',
    winch:'动力开启时缩短绳长。余量不会变成推力，行程结束后保留当前绳长。',
    slider:'沿接触面法线从 A 向 B 伸出。行程从 0 开始，速度 0 表示自由滑轨。',
    shock:'开局压到底，松手后沿接触面法线撑开。再次受压就能再次回弹。断电仍有效。',
    release:'平时像栓接一样受力，也会超载断开。第一次满足条件时主动分离。'
  };
  const text={
    head:'<div class="dialogTop"><h2 id="deskTitle">装配台</h2>'+
      '<input id="drawingName" maxlength="18" aria-label="图纸名称">'+
      '<button id="undo" data-i="undo" title="撤销 Ctrl+Z">撤销</button><button id="redo" data-i="redo" title="重做 Ctrl+Y">重做</button>'+
      '<button id="json" data-i="note">图纸文件</button><button id="quit" class="circle" data-i="close" title="放弃未应用的改装" aria-label="关闭装配台"></button></div>',
    area:'<div id="deskArea"><div class="artboard">'+
      '<div class="row drawNav"><div class="variants row"><button id="sideView">侧视</button><button id="overView">俯视</button><button id="solidView">立体</button></div>'+
      '<button id="fit" aria-pressed="true" title="滚轮缩放，点击切换聚焦或完整装配区">聚焦机器</button>'+
      '<label class="flatOnly"><input id="stick" type="checkbox" checked>贴面移动</label>'+
      '<span class="filler"></span><label class="flatOnly">网格 <select id="snap"><option>0.05</option><option>0.1</option><option>0.25</option><option>0.01</option></select></label>'+
      '<label class="solidOnly"><input id="centre3d" type="checkbox">重心</label>'+
      '<label class="solidOnly"><input id="eyes3d" type="checkbox">挂点</label>'+
      '<button id="reset3d" class="solidOnly">复位镜头</button></div>'+
      '<div class="paper"><canvas id="sketch" aria-label="装配草图，可拖动梁板、轮轴、接头或风扇"></canvas></div>'+
      '<div class="drawHelp flatOnly">拖动零件或编号挂点。重复点选切换重叠件。X 向右，Y 向上，Z 向近侧。</div>'+
      '<div class="drawHelp solidOnly" id="reading3d"></div>'+
      '<small class="drawHelp" id="readingHint" hidden>按整机水平下落、未加载货物估算。水中余量按完全浸没，竖直余量按气囊和全部风扇同时正转。单位为质量。</small>'+
      '<div class="addTray" id="children"></div></div>'+
      '<div class="settings" id="settings"><div class="tabs"><div id="typeTabs" class="row"></div>'+
      '<select id="pick" aria-label="选择零件"></select></div><div id="props"></div></div></div>',
    files:'<div id="sourceArea" hidden><div class="row"><button id="backToDesk" data-i="edit">应用到草图</button>'+
      '<button id="discard">放弃文本改动</button><span class="filler"></span><button id="import" data-i="open">载入文件</button>'+
      '<button id="export" data-i="send">下载 JSON</button><input id="upload" type="file" accept=".json,application/json" hidden></div>'+
      '<textarea id="raw" aria-label="图纸 JSON" spellcheck="false"></textarea><small>使用完整的图纸 JSON。坐标按右、上、近排列。载入后先做结构和本关限件检查。</small></div>',
    footer:'<div id="deskBase"><div><div id="deskBudget"></div><div id="edStatus" role="status"></div></div>'+
      '<div class="row"><button id="settle">整机贴地</button><button id="restart">清空重建</button>'+
      '<button id="testDraft" data-i="lab" title="保留草图和撤销记录，在原场地试跑">试跑草图</button>'+
      '<button id="commit" class="teal" data-i="play">应用并试跑</button></div></div>'
  };
  function edit(app,fresh,done,borrow) {
    const root=$('editor'),stock=app.kit,can=k=>stock.allow.includes(k);
    const available=I.linkKinds.filter(can);
    let d=fresh?D.blank(stock):D.clone(app.d);
    const newState=()=>({d:D.clone(d),active:active.slice()});
    let active=['parts',0],top=false,drag=null,plan=null,inText=false,fit=true,zoom=1;
    let history=[],redo=[],lastHit=null,solid=false;
    const tray={face:2,style:'pole',join:available[0]||'',other:'',tie:available.find(k=>I.ties.includes(k))||available[0]};
    root.innerHTML=text.head+text.area+text.files+text.footer;
    root.setAttribute('aria-labelledby','deskTitle');
    decorate(root);
    const form=$('props'),canvas=$('sketch'),pick=$('pick');
    $('drawingName').value=d.name;
    const notes=s=>{$('edStatus').textContent=s;$('edStatus').className='error'};
    const labels=o=>Object.entries(o);
    const names=()=>d.parts.map(p=>[p.id,p.id]);
    const chosen=()=>d[active[0]][active[1]];
    const alter=(fn,redraw=true)=>{
      const before=newState();
      try {
        const result=fn();
        if (Array.isArray(result)&&Object.hasOwn(kinds,result[0])) active=result;
        if (JSON.stringify(before.d)!==JSON.stringify(d)) {history.push(before);redo=[]}
        if (history.length>80) history.shift();
        if (redraw) refresh();
        else {draw();validate()}
      } catch (err) {
        d=before.d;active=before.active;
        refresh();notes(err.message);
      }
    };
    const insert=fn=>alter(()=>{const next=fn();$('settings').scrollTop=0;return next});
    function travel(from,to) {
      if (!from.length||inText) return;
      to.push(newState());
      const state=from.pop();
      d=state.d;active=state.active;refresh();
    }
    function validate() {
      $('undo').disabled=!history.length||inText;$('redo').disabled=!redo.length||inText;
      $('restart').disabled=inText;
      const bottom=I.combine.bottom(d);
      $('settle').hidden=inText;
      $('settle').disabled=Math.abs(bottom-0.01)<1e-7;
      $('settle').title='把整机'+(bottom>0.01?'下移':'上移')+format(Math.abs(0.01-bottom))+' 格，最低处离地 0.01 格';
      $('settle').classList.toggle('lift',bottom<-1e-6);
      const status=$('edStatus'),budget=$('deskBudget');
      const fmt=n=>format(n);
      try {
        const data=inText?I.parse($('raw').value):d;
        const info=I.inspect(data),limits=stock.limits;
        const errors=I.violations(info,stock);
        budget.textContent=Object.entries(I.limitLabels)
          .filter(([k])=>info[k]||limits[k]!==undefined)
          .map(([k,s])=>s+' '+fmt(info[k])+(limits[k]===undefined?'':'/'+limits[k])).join('　');
        if (errors.length) throw Error(errors.join('，'));
        status.className='valid';
        status.textContent=(app.rule?'练习 · ':'')+app.site.title+'　图纸可用，重力约 '+(info.mass*9.81).toFixed(2);
        $('testDraft').disabled=$('commit').disabled=false;
      } catch (err) {
        $('testDraft').disabled=$('commit').disabled=true;
        budget.textContent=app.site.title+'　·　'+(app.rule?'自定规则':'本关规则');
        notes(err.message);
      }
    }
    function draw(reset=false) {
      if (inText||!root.open) return;
      $('readingHint').hidden=!solid||!$('centre3d').checked;
      if (solid) {
        I.worktop.update(d,active,tray.face,{mass:$('centre3d').checked,eyes:$('eyes3d').checked},reset===true);
        return;
      }
      const view=drag?plan.view:fit?{...I.planFrame(d,top),zoom}:null;
      plan=I.plan(canvas,d,active,top,view);
      if (!top) I.beltArt.sketch(canvas,d,active,plan);
    }
    function select(type,i) {
      active=[type,i];$('settings').scrollTop=0;refresh();
    }
    function note(text) {form.append(el('small','explain',text))}
    function section(text) {form.append(el('h3','',text))}
    function drop(parent,title,items,v,fn,aria=title) {
      const row=el('label','property'),input=el('select');
      if (title) row.append(el('span','',title));
      input.setAttribute('aria-label',aria);
      choice(input,items,v);
      for (const [i,entry] of items.entries()) input.options[i].disabled=!!entry[2];
      input.onchange=()=>fn(input.value);
      row.append(input);parent.append(row);return input;
    }
    function menu(title,items,v,fn) {return drop(form,title,items,v,value=>alter(()=>fn(value)))}
    function values(title,series,set,{step=0.05,min=-20,max=20,names=[]}={}) {
      const group=el('div','numberSet');
      group.append(el('span','',title));
      series.forEach((value,i)=>{
        const input=el('input');input.type='number';input.step=step;input.value=+value.toFixed(8);
        input.setAttribute('aria-label',title+(names[i]?' '+names[i]:''));
        input.min=min;input.max=max;
        input.onchange=()=>{
          const n=input.valueAsNumber;
          if (!Number.isFinite(n)||n<min||n>max) {
            input.value=value;notes(title+' 允许范围 '+min+' 至 '+max);return;
          }
          alter(()=>{set(i,n)});
        };
        group.append(input);
      });
      form.append(group);
    }
    function number(title,obj,key,min,max,step=0.1) {
      values(title,[obj[key]??0],(_,n)=>{obj[key]=n},{min,max,step});
    }
    const row=(...nodes)=>{const r=el('div','row flexActions');r.append(...nodes);form.append(r)};
    const sw=(title,on,fn)=>{
      const box=el('label','box'),input=el('input');
      input.type='checkbox';input.checked=on;
      input.onchange=()=>alter(()=>fn(input.checked));
      box.append(input,el('span','',title));form.append(box);return input;
    };
    function point(title,obj,key) {
      values(title,obj[key],(k,v)=>{
        const next=obj[key].slice();next[k]=v;
        D.move(d,...active,key,next,$('stick').checked);
      },{names:['X','Y','Z']});
    }
    function controller(o,release=false) {
      section(release?'脱扣条件':'动力控制');
      const c=o.control,items=[['off','立即启动，持续运行'],['start','从开局计时',!can('timer')],
        ['touch','首次接触场地或货物',!can('switch')],['water','首次入水',!can('switch')],
        ['loose','首次脱离星标',!can('switch')]];
      if (release) items.shift();
      const type=c?.type||'off';
      if (!c&&!can('switch')&&!can('timer')) {note('本关动力件从开局持续运行。');return}
      menu('启动条件',items,type,next=>{
        if (next==='off') delete o.control;
        else {
          o.control=D.trigger(next,c?.sensor||o.on||o.b||d.parts[0].id,c?.delay??0,c?.duration??0);
          if (c?.pattern) Object.assign(o.control,{pattern:c.pattern,beat:c.beat});
        }
      });
      if (!c) return;
      if (type!=='start') menu('感应梁',names(),c.sensor,v=>{c.sensor=v});
      if (can('timer')||c.delay||c.duration) {
        number('延迟秒数',c,'delay',0,12,0.05);
        if (!release) number('运行秒数',c,'duration',0,12,0.05);
      }
      if (type==='loose') note(c.sensor===d.parts[0].id?'星标无法脱离自身，请换一块感应梁。':
        '最后一条通往星标的连接断开或脱扣，下一步触发。绳子也算连接。');
      if (!release&&(can('rhythm')||c.pattern)) {
        menu('节拍器',[['none','不变向'],['turn','换向一次'],['cycle','正反往复'],['pulse','转一拍停一拍']],
          c.pattern||'none',pattern=>{
            if (pattern==='none') {delete c.pattern;delete c.beat}
            else {c.pattern=pattern;c.beat=c.beat??1}
          });
        if (c.pattern) {
          number(c.pattern==='turn'?'换向前秒数':'每拍秒数',c,'beat',0.2,12,0.05);
          note('第一拍按原方向运行。运行秒数包括正反转和停歇时间。反转会放绳、收回滑轨、让风扇反推或使磁片换色。');
        }
      }
      note(release?'触发后分离一次。如果接头先超载，也会提前断开。':
        '开关只触发一次。运行 0 秒表示持续到本次试跑结束。碰触检测会忽略本机所有零件。');
    }
    function partForm(p,i) {
      const title=el('label','property'),input=el('input');input.value=p.id;input.maxLength=18;
      title.append(el('span','','零件名'),input);
      input.onchange=()=>alter(()=>D.rename(d,i,input.value));
      form.append(title);
      menu('材质',I.materialKeys.map(k=>[k,I.materials[k].label+' · '+I.stock.descriptions[k][0]+
        (stock.materials.includes(k)?'':'（本关无）'),!stock.materials.includes(k)]),p.material,m=>{p.material=m});
      if (can('wedge')||I.shapeOf(p)!=='box') menu('梁形',labels(D.shapes).map(([id,name])=>
        [id,name,id!=='box'&&(!can('wedge')||p.rig==='gas')]),I.shapeOf(p),v=>{
        p.shape=v;
        for (const f of d.fans||[]) if (f.on===p.id) f.p=D.limit(p,f.p);
        for (const a of d.axles) if (a.on===p.id) a.at=D.limit(p,a.at);
      });
      if (can('sail')||can('gas')||p.rig) {
        menu('迎风附件',[['none','不安装'],['sail','风帆',!can('sail')],
          ['gas','气囊 · 只装方梁',!can('gas')||I.shapeOf(p)!=='box']],p.rig||'none',v=>{
          if (v==='none') delete p.rig;
          else p.rig=v;
        });
        if (p.rig==='gas') {
          const cap=I.liftOf(p),net=cap-I.boardMass(p);
          note('每立方格托起 0.60 质量。此气囊能托 '+format(cap)+'，扣掉骨架'+
            (net>0?'还可托 '+format(net):'还缺 '+format(-net))+'。留意铁锚和挂载件的重量。');
        }
        if (p.rig==='sail') {
          const f=I.face(p);
          note(f.name+' · 面积 '+format(f.area)+' 平方格。方梁取最大面，斜坡取斜面。风帆也会减慢下落。');
        }
      }
      const m=I.materials[p.material],small=el('div','material');
      const cap=el('div','row');
      cap.append(I.panels.swatch(p.material),el('b','',m.label+' · '+I.boardMass(p).toFixed(2)+' 质量'),
        el('span','filler'),el('span','','接头 '+m.grip+'　摩擦 '+m.friction));
      small.append(cap,el('small','',I.stock.descriptions[p.material][1]));
      const details=el('details'),sum=el('summary','','同尺寸换材对照');
      details.append(sum,I.stock.card(I.materials,p));small.append(details);form.append(small);
      point('中心 XYZ',p,'at');
      values('尺寸 XYZ',p.size,(k,n)=>D.resize(d,i,k,n),{min:0.14,max:6.8,names:['X','Y','Z']});
      const split=button('对开梁',()=>insert(()=>D.split(d,i,tray.join,stock)),'','pin');
      split.title='沿较长边对半分开，使用下方选中的接法';
      split.disabled=I.shapeOf(p)!=='box'||!tray.join;
      const mirror=button('镜像到对侧',()=>insert(()=>D.mirror(d,i)),'','copy');
      mirror.disabled=Math.abs(p.at[2])<p.size[2]/2-1e-6;
      const star=button(i?'设为星标':'星标梁',()=>insert(()=>D.star(d,i)),'','star');
      star.disabled=!i;
      row(split,mirror,star);
      note('对开梁会保留两边的附件，接法取自加装区。镜像会复制一侧的梁、子件和风扇。');
      if (can('coil')||p.coil) {
        section('磁片');
        menu('磁极',[['none','不安装'],['red','红极 ＋',!can('coil')],['blue','蓝极 −',!can('coil')]],
          p.coil?p.coil.pole>0?'red':'blue':'none',v=>{
            if (v==='none') delete p.coil;
            else p.coil={...p.coil,pole:(v==='red'?1:-1)*Math.abs(p.coil?.pole??10)};
          });
        note('同色推开，异色吸引。两种颜色都吸铸铁。只在中心距 5 格以内起作用，隔着玻璃也有效。');
        if (p.coil) {
          values('磁力档位',[Math.abs(p.coil.pole)],(_,n)=>{p.coil.pole=Math.sign(p.coil.pole)*n},
            {min:0.1,max:24,step:0.1});
          note('磁片装在梁心，占用一个动力件。反转会切换颜色，断电后铸铁本身仍能被吸引。');
          controller(p.coil);
        }
      }
    }
    function axleForm(o) {
      note('一对轮子装在同一块梁两侧。正转向右，速度单位为弧度每秒。轮速填 0 为随动轮。');
      point('轴心 XY',o,'at');
      number('轮子半径',o,'radius',0.22,1.25,0.01);
      number(o.far===undefined?'同步转速':'近轮转速',o,'speed',-24,24,0.25);
      if (can('steer')||o.far!==undefined) {
        sw('单独设置远轮',o.far!==undefined,on=>{if (on) o.far=o.speed;else delete o.far});
        if (o.far!==undefined) number('远轮转速',o,'far',-24,24,0.25);
      }
      controller(o);
    }
    function fanForm(o) {
      note('推力会随梁转动。0° 向上，90° 向右。俯视时，正偏航把向右的推力转向近侧。');
      menu('安装梁',names(),o.on,id=>{o.on=id;o.p=D.centre(I.assembly.block(d,id))});
      point('安装点',o,'p');
      number('推力',o,'power',0,32,0.1);
      number('推力角 °',o,'angle',-180,180,1);
      number('偏航角 °',o,'yaw',-180,180,1);
      const axis=I.nozzle(o).multiplyScalar(o.power).toArray();
      note('初始推力 XYZ　'+axis.map(n=>n.toFixed(2)).join('　')+'。单台风扇增加 0.12 质量。');
      controller(o);
    }
    function jointForm(o,i) {
      menu('接法',I.linkKinds.map(k=>[k,I.tools[k]+(can(k)?'':'（本关无）'),!can(k)]),
        o.kind,v=>D.convert(d,i,v,stock));
      note(desc[o.kind]);
      point(o.q?'挂点 A':'接点 XYZ',o,'p');
      if (o.q) point('挂点 B',o,'q');
      const k=o.kind;
      if (k==='pin') {
        if (can('belt')||o.belt) {
          const others=d.links.filter(l=>l!==o&&l.kind==='pin'&&l.a===o.a);
          if (others.length||o.belt) {
            const entries=[['','独立转轴'],...others.map(l=>[l.b,'由 '+l.b+' 带动',!can('belt')])];
            menu('传动带',entries,o.belt?.from||'',v=>{
              if (!v) {delete o.belt;return}
              o.belt={ratio:1,torque:4,...o.belt,from:v};
              o.speed=0;delete o.control;
            });
          } else note('在「'+o.a+'」上再接另一根转轴，就能用传动带把它们连起来。');
          if (o.belt) {
            const b=o.belt;
            menu('绕法',[['1','平行 · 同向'],['-1','交叉 · 反向']],Math.sign(b.ratio),v=>{b.ratio=+v*Math.abs(b.ratio)});
            values('转速倍数',[Math.abs(b.ratio)],(_,v)=>{b.ratio=v*Math.sign(b.ratio)},{min:0.25,max:4,step:0.05});
            number('扭矩上限',b,'torque',0.05,32,0.05);
            note('黄轮带蓝轮，倍数按蓝轮相对黄轮的转速算。卡住一头会牵住另一头。扭矩上限小，带子容易打滑。断电后仍能双向传力。');
          }
        }
        if (!o.belt) number('转速',o,'speed',-6,6,0.1);
        sw('限制摆动角度',!!o.limits,on=>{o.limits=on?[-1.57,1.57]:null});
        if (o.limits) values('范围 rad',o.limits,(j,v)=>{o.limits[j]=v},
          {min:-3.12,max:3.12,step:0.01,names:['最小','最大']});
      }
      if (k==='winch'||k==='rope') {
        number('松绳余量',o,'slack',0,4,0.05);
        note('初始绳长 '+format(I.length(o.p,o.q)+o.slack)+' 格'+(k==='winch'?'，收绳后至少留 0.08 格。':'。'));
      }
      if (k==='winch'||k==='slider') {
        number('行程',o,'travel',0.05,k==='slider'?4:15,0.05);
        number('速度',o,'speed',k==='slider'?0:0.05,6,0.05);
      }
      if (k==='shock') {
        number('行程',o,'travel',0.05,3,0.05);
        number('刚度',o,'stiffness',1,180,1);
        number('阻尼',o,'damping',0,40,0.1);
        note('初始推力 '+format(o.stiffness*o.travel)+'，储能 '+format(I.stored(o))+'。刚度越高越难压，阻尼越大越难快速伸缩。行程翻倍，储能会变成四倍。');
      }
      if (!o.belt&&['pin','winch','slider','release'].includes(k)) controller(o,k==='release');
    }
    function fillSettings() {
      const [type,i]=active,b=chosen();
      const title={
        parts:(p,j)=>(j?'':'★ ')+p.id+' · '+I.materials[p.material].label,
        links:(l,j)=>(j+1)+'　'+l.a+' → '+l.b+' · '+I.tools[l.kind],
        axles:(a,j)=>'轮对 '+(j+1)+' · '+a.on,
        fans:(a,j)=>'风扇 '+(j+1)+' · '+a.on
      };
      $('typeTabs').replaceChildren(...Object.entries(kinds).map(([id,name])=>{
        const count=d[id]?.length||0;
        const tab=button(name+' '+count,()=>select(id,0));
        tab.dataset.type=id;tab.disabled=!count;pressed(tab,id===type);
        return tab;
      }));
      choice(pick,d[type].map((thing,n)=>[n,title[type](thing,n)]),i);
      form.replaceChildren();
      ({parts:partForm,axles:axleForm,links:jointForm,fans:fanForm})[type](b,i);
      const remove=button('移除'+kinds[type],()=>insert(()=>D.remove(d,type,i)),'danger','trash');
      remove.disabled=type==='parts'&&d.parts.length===1;
      form.append(remove);
    }
    function fillTray() {
      const [type,i]=active,b=chosen(),parent=type==='parts'?b.id:b.on||b.b;
      const host=$('children'),p=d.parts.findIndex(o=>o.id===parent);
      const main=el('div','row'),extras=el('div','row'),add=el('div','row');
      const tag=el('b','','在 '+parent+' 上加装');
      tag.title=parent;
      main.append(tag,el('span','filler'));
      if (type!=='parts') main.append(button('选中此梁',()=>select('parts',p),'bare'));
      const axle=button('轮对',()=>insert(()=>D.newAxle(d,p)),'','plus');
      const fan=button('风扇',()=>insert(()=>D.newFan(d,p)),'','plus');
      axle.disabled=!can('axle');fan.disabled=!can('fan');
      if (axle.disabled) axle.title='本关没有轮对';
      if (fan.disabled) fan.title='本关没有风扇';
      const join=button('组合件',()=>{
        I.join(app,d,p,(design,index)=>insert(()=>{d=design;return ['parts',index]}),borrow);
        borrow=null;
      },'','cubes');
      join.id='join';
      join.disabled=!available.length;
      join.title=available.length?'从机构箱、其他样机、自己的图纸或当前草图取出一组零件':'本关没有接头';
      main.append(join,axle,fan);
      drop(add,'',[[2,'上面'],[-2,'下面'],[1,'右端'],[-1,'左端'],[3,'近侧'],[-3,'远侧']],
        tray.face,n=>{tray.face=+n;if (solid) draw()},'加装位置');
      drop(add,'',labels(D.kindNames).filter(([k])=>k!=='slope'||can('wedge')),
        tray.style,k=>{tray.style=k},'新梁形状');
      const items=available.map(k=>[k,I.tools[k]]);
      drop(add,'',[...items,['','暂不连接']],tray.join,k=>{tray.join=k;fillSettings()},'新梁接法');
      add.append(button('梁板',()=>insert(()=>D.addPart(d,p,tray.face,tray.style,tray.join,stock)),'','plus'));
      const other=names().filter(([id])=>id!==parent);
      if (other.length&&items.length) {
        if (!other.some(([id])=>id===tray.other)) tray.other=other[0][0];
        drop(extras,'连到',other,tray.other,n=>{tray.other=n},'另一块梁');
        drop(extras,'',items,tray.tie,k=>{tray.tie=k},'附加接法');
        extras.append(button('连接',()=>insert(()=>D.addLink(d,p,tray.other,tray.tie,stock)),'','plus'));
      } else extras.append(el('small','','添加第二块梁后，可以在两块梁之间另加撑杆、弹簧或绳索。'));
      host.replaceChildren(main,add,extras);
    }
    function refresh() {
      $('drawingName').value=d.name;
      fillTray();fillSettings();draw();validate();
    }
    function files(show) {
      inText=show;$('deskArea').hidden=show;$('sourceArea').hidden=!show;
      $('drawingName').disabled=show;$('json').hidden=show;
      if (show) {$('raw').value=JSON.stringify(d,null,2);validate()}
      else refresh();
    }
    function setText(data) {
      const before=newState();
      d=data;active=['parts',0];
      history.push(before);redo=[];files(false);
    }
    function local(e) {
      const {left,top}=canvas.getBoundingClientRect();
      return [e.clientX-left,e.clientY-top];
    }
    canvas.onpointerdown=e=>{
      if (e.button!==0||drag||!plan) return;
      const [x,y]=local(e),all=plan.stack(x,y);
      if (!all.length) return;
      let item=all[0];
      const current=all.findIndex(h=>h.i===active[1]&&h.type===active[0]);
      if (current>=0&&(active[0]!=='parts'||all[0].type==='parts')) item=all[current];
      const repeat=lastHit&&Math.hypot(lastHit[0]-x,lastHit[1]-y)<5;
      const click=repeat&&current>=0?all[(current+1)%all.length]:all[0];
      const {type,i,point}=item;
      const key=point||((type==='parts'||type==='axles')?'at':null);
      const pos=key?d[type][i][key].slice():null;
      drag={x,y,click,key,type,i,pos,state:newState(),id:e.pointerId,moved:false};
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove=e=>{
      if (!drag||drag.id!==e.pointerId||!drag.pos) return;
      const [x,y]=local(e);
      if (Math.hypot(x-drag.x,y-drag.y)<3&&!drag.moved) return;
      drag.moved=true;
      const grid=Number($('snap').value);
      const quant=n=>Math.round(n/grid)*grid;
      const target=drag.pos.slice();
      target[0]+=quant((x-drag.x)/plan.scale);
      if (plan.k<target.length) target[plan.k]+=quant((y-drag.y)*plan.sign/plan.scale);
      d=D.clone(drag.state.d);active=[drag.type,drag.i];
      try {
        D.move(d,...active,drag.key,target,$('stick').checked);
        draw();validate();
      } catch (err) {d=D.clone(drag.state.d);notes(err.message)}
    };
    function endDrag(e) {
      if (!drag||drag.id!==e.pointerId) return;
      const op=drag;drag=null;
      if (e.type==='pointercancel') {d=op.state.d;active=op.state.active;refresh();return}
      if (!op.moved) {
        lastHit=[op.x,op.y];select(op.click.type,op.click.i);return;
      }
      lastHit=null;
      history.push(op.state);redo=[];refresh();
    }
    canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=endDrag;
    function setFit(on,magnification=1) {
      fit=on;zoom=magnification;pressed($('fit'),fit);draw();
    }
    canvas.onwheel=e=>{
      if (drag) return;
      e.preventDefault();
      setFit(true,Math.max(0.42,Math.min(3,zoom*Math.exp(-e.deltaY*0.0011))));
    };
    $('fit').onclick=()=>setFit(!fit);
    pick.onchange=()=>select(active[0],+pick.value);
    $('drawingName').onchange=()=>alter(()=>{d.name=$('drawingName').value.trim()});
    const chooseView=v=>{
      const init=!solid&&v==='solid';
      solid=v==='solid';lastHit=null;
      if (!solid) top=v;
      $('deskArea').classList.toggle('solid',solid);
      if (solid) {
        I.worktop.open(canvas.parentElement,hit=>{
          if (hit.face) tray.face=hit.face;
          select(hit.type,hit.i);
        });
      } else I.worktop.close();
      pressed($('sideView'),!solid&&!top);pressed($('overView'),!solid&&top);
      pressed($('solidView'),solid);draw(init);
    };
    $('sideView').onclick=()=>chooseView(false);$('overView').onclick=()=>chooseView(true);
    $('solidView').onclick=()=>chooseView('solid');
    $('centre3d').onchange=$('eyes3d').onchange=()=>draw();
    $('reset3d').onclick=()=>draw(true);
    $('settle').onclick=()=>alter(()=>I.combine.settle(d));
    $('restart').onclick=()=>alter(()=>{d=D.blank(stock);return ['parts',0]});
    $('undo').onclick=()=>travel(history,redo);
    $('redo').onclick=()=>travel(redo,history);
    $('json').onclick=()=>files(true);
    $('raw').oninput=validate;
    $('discard').onclick=()=>files(false);
    $('backToDesk').onclick=()=>{
      try {setText(I.parse($('raw').value))} catch (err) {notes(err.message)}
    };
    $('import').onclick=()=>$('upload').click();
    $('upload').onchange=async()=>{
      const input=$('upload'),file=input.files[0];
      if (!file) return;
      try {
        if (file.size>128000) throw Error('文件太大，最多 32000 个字符');
        const raw=await file.text();
        if (root.open&&input.isConnected&&inText) {$('raw').value=raw;validate()}
      } catch (err) {notes(err.message)}
      input.value='';
    };
    $('export').onclick=()=>{
      try {const data=I.parse($('raw').value);download(data.name,data)} catch (err) {notes(err.message)}
    };
    function checked() {
      const data=inText?I.parse($('raw').value,stock):d;
      I.validate(data,stock);
      return D.clone(data);
    }
    $('testDraft').onclick=()=>{
      try {
        I.testDraft(app,checked(),inText?null:i=>{
          select('links',i);
          pick.focus();
        });
      } catch (err) {notes(err.message)}
    };
    $('commit').onclick=()=>{
      try {
        const chosen=checked();
        root.close();done(chosen);
      } catch (err) {notes(err.message)}
    };
    $('quit').onclick=()=>root.close();
    root.onkeydown=e=>{
      if (inText||e.target.matches('input,textarea,select')) return;
      if (e.ctrlKey||e.metaKey) {
        if (e.key.toLowerCase()==='z') {e.preventDefault();travel(history,redo)}
        if (e.key.toLowerCase()==='y') {e.preventDefault();travel(redo,history)}
      }
    };
    const observer=new ResizeObserver(draw);
    root.onclose=()=>{observer.disconnect();root.onkeydown=null;I.worktop.close()};
    root.showModal();
    chooseView(false);refresh();observer.observe(canvas);
    if (borrow) $('join').click();
  }
  I.edit=edit;
})();
