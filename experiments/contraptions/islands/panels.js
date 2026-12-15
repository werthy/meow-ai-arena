(function () {
  'use strict';
  const I=Workshop,{$,button,el,icon,pressed,pad,format,notify,download}=I.ui;
  const dialog=$('sheet');
  function sheet(name,type='') {
    const head=el('div','dialogTop'),body=el('div','dialogBody'),foot=el('div','dialogBottom');
    const close=()=>dialog.close();
    const cross=button('',close,'circle','close');cross.setAttribute('aria-label','关闭');
    const title=el('h2','',name);title.id='dialogCaption';head.append(title,cross);
    dialog.className='modal '+type;
    dialog.setAttribute('aria-labelledby',title.id);
    dialog.replaceChildren(head,body,foot);
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
    return {body,foot,close};
  }
  function toggle(text,on=false) {
    const label=el('label','toggle'),input=document.createElement('input');
    input.type='checkbox';input.checked=on;
    label.append(input,el('span','',text));return {label,input};
  }
  const swatch=m=>{
    const i=el('i','swatch');i.style.backgroundColor=I.stock.descriptions[m][2];return i;
  };
  const say=(body,text,cls='')=>body.append(el('p',cls,text));
  function badge(region) {
    // Small vector postcards for the chart. All paths and colours here
    // are fixed artwork and do not contain any user-supplied drawing names.
    const pictures={
      loom:'<g stroke="#203d55" stroke-width="3"><g fill="#c76730"><path d="M19 44h16v32H19ZM77 36h12v40H77Z"/></g><path fill="none" stroke-width="5" d="M84 21 31 59M25 19l57 24"/><circle fill="#ffb723" cx="25" cy="39" r="20"/><circle fill="#3895d4" cx="83" cy="32" r="12"/><circle fill="#20465f" cx="25" cy="39" r="9"/><circle fill="#20465f" cx="83" cy="32" r="6"/><path stroke="#fffae8" d="M25 39l11-9M83 32l4 7"/></g>',
      garden:'<g transform="rotate(-12 56 46)" stroke-linejoin="round"><path d="M54 68V27" stroke="#324962" stroke-width="8"/><path fill="none" stroke="#aa4c2d" stroke-width="6" d="M38 64l32-7-32-7 32-7-32-7 32-7"/><path fill="none" stroke="#ffc347" stroke-width="4" d="M70 57l-32-7m32-7-32-7"/><g stroke="#73334f" stroke-width="2"><rect x="24" y="64" width="58" height="10" rx="3" fill="#e65373"/><rect x="26" y="18" width="58" height="11" rx="3" fill="#f47191"/></g><path fill="#fff9ce" d="m55 8 4 8 8 1-6 6 2 9-8-4-8 4 2-9-6-6 8-1Z"/></g>',
      station:'<path fill="#946241" d="M0 65h110v6H0Z"/><g transform="rotate(-8 59 45)"><rect x="28" y="14" width="53" height="36" rx="4" fill="#fff9de" stroke="#cb7435" stroke-width="2.6"/><path stroke="#cb7435" stroke-width="3" fill="none" d="m29 17 26 20 25-20"/><path fill="#ffb420" stroke="#94522a" stroke-width="2" d="M15 43h82v13H15Z"/><path stroke="#da5826" stroke-width="4" d="M25 50h49"/><g stroke="#20334e" fill="#fff3c5" stroke-width="7"><circle cx="31" cy="56" r="7"/><circle cx="80" cy="56" r="7"/></g></g>',
      magnet:'<g transform="translate(57,43) rotate(24)"><path fill="none" stroke="#29425c" stroke-width="16" d="M-21 -16V8a21 21 0 0 0 42 0V-16"/><path d="M-29 -21h16V6h-16Z" fill="#d94829"/><path d="M13 -21h16V6H13Z" fill="#245cb6"/><path fill="#fffbea" d="M-29 -29h16v8h-16Zm42 0h16v8H13Z"/><path fill="none" stroke="white" stroke-width="2.8" d="M-26 -8h10m-5 -5v10M16 -8h10"/></g><path fill="#ffb834" d="m65 4-13 20h9l-4 13 17-21h-9l8-12z"/>',
      breeze:'<path fill="#fffbea" d="M47 21 75 9l14 18-35 14Z"/><path fill="#dd5a38" d="m47 21 22 2-15 18ZM75 9l14 18-20-4Z"/><path stroke="#464263" stroke-width="1.7" fill="none" d="M47 21l42 6m-35 14L75 9M54 41C48 67 14 49 11 82"/><path fill="#177e86" d="m45 50 9-1-5 9Zm-24 7 8 7-11 4Z"/>',
      signal:'<path fill="#faf0cd" d="M18 45h28v28H18Zm46 0h28v28H64Z"/><path fill="#614581" d="M14 46v-5h36v5Zm46 0v-5h36v5Z"/><path stroke="#253e56" stroke-width="3" d="M32 40V14m46 26V14"/><g fill="#de5433"><path d="m17 27 30-10 2 6-30 10zm44-4 2-6 30 10-2 6Z"/></g><path stroke="#308084" stroke-width="6" d="M26 52v11m12-11v11m34-11v11m12-11v11"/>',
      sea:'<path fill="#fffbdf" d="M56 20h14l4 47H51Z"/><path stroke="#df5136" stroke-width="7" d="M54 37h18m-19 16h20"/><path fill="#24485d" d="M51 22h24v4H51zM57 13h12v9H57z"/><path fill="#e4583f" d="m51 14 12-9 12 9Z"/><rect x="60" y="15" width="6" height="6" fill="#ffd454"/><path fill="#1ca3b2" d="M0 68q12-8 24 0t24 0 24 0 24 0 24 0v20H0Z"/><path fill="#f9f7d5" d="M28 43v16H16Zm3 4v12h8Z"/><path fill="#325a75" d="M13 61h29l-4 5H17Z"/>',
      sky:'<path fill="#518aa1" d="M0 73l23-33 17 20 11-9 12 16 20-34 32 34v22H0Z"/><path fill="#f4fcff" d="m13 54 10-14 9 11-9-3zm61-6 9-15 11 14-12-6Z"/><ellipse fill="#e75737" cx="52" cy="27" rx="18" ry="21"/><ellipse fill="#fff1cd" cx="52" cy="27" rx="8" ry="21"/><path fill="#724f37" d="M46 49h12l-2 8h-8Z"/><path fill="#fff" d="M5 82a10 10 0 0 1 12-10q9-15 20-3 11 0 11 13h-43Z"/>',
      mill:'<path fill="#ffedbe" d="m43 38 20-9 13 42H36Z"/><path fill="#d75035" d="M35 39 55 14l22 25Z"/><path fill="#2a5266" d="M52 58h9v14h-9z"/><g transform="rotate(-31 55 34)" fill="#fff9ef" stroke="#9e5638" stroke-width="2"><path d="M55 34v-30h7v22h-7M55 34v30h-7V42h7M55 34h30v7H63v-7M55 34H25v-7h22v7"/></g><circle cx="55" cy="34" r="4" fill="#ab4829"/>',
      road:'<path fill="#f8e3bf" d="M16 85q55-16 29-26Q19 48 65 43 33 52 57 58q27 14-11 27Z"/><path stroke="#254553" stroke-width="3" d="M66 63V14"/><path fill="#fff" d="M68 15h30v20H68Z"/><path fill="#224459" d="M68 15h10v10H68Zm20 0h10v10H88ZM78 25h10v10H78Z"/><path fill="#197963" d="m16 57 10-26 10 26Zm58 15 12-27 13 27Z"/>'
    };
    const colors={sea:'#9de2f4',sky:'#9bcef6',mill:'#ffdb97',road:'#bcddcd',signal:'#d6cbff',breeze:'#a8dadd',magnet:'#ffd8b7',station:'#aadbe8',garden:'#ffdeea',loom:'#a9d6fa'};
    const tag=el('div','postcard');
    tag.innerHTML='<svg viewBox="0 0 110 84" aria-hidden="true"><rect width="110" height="84" fill="'+colors[region]+'"/><circle cx="20" cy="18" r="11" fill="#fff0a3"/><path fill="#96c468" d="M0 57q28-10 55 0t55-5v32H0Z"/><path fill="#69a876" d="M0 75q31-16 58-4t55-6v20H0Z"/>'+pictures[region]+'</svg>';
    return tag;
  }
  function atlas(a) {
    const {body,foot,close}=sheet('关卡地图','atlas');
    const carry=toggle('带着当前图纸换关');
    const grid=el('div','chart');
    body.append(grid);
    for (const [id,region] of Object.entries(I.regions)) {
      const column=el('section','island'),intro=el('div','intro');
      column.style.setProperty('--color',region.color);
      const block=el('div');
      block.append(el('h3','',region.title),el('small','mapLong',region.map),el('small','mapShort',region.theme));
      intro.append(badge(id),block);column.append(intro);
      for (const site of I.levels.filter(s=>s.region===id)) {
        const b=button('',()=>{
          close();a.load(site.id,{carry:carry.input.checked});
          if (innerWidth<951) window.scrollTo(0,0);
        },'challenge');
        b.dataset.id=site.id;
        if (site.id===a.id) b.setAttribute('aria-current','true');
        const stamps=el('span','stamps');
        for (const l of [-1,0,1]) {
          const done=Object.hasOwn(a.solved,site.id+'.'+l);
          const n=el('i',done?'done':'');
          n.title=site.variants[l+1]+(done?'已完成':'未完成');
          stamps.append(n);
        }
        b.append(el('span','num',pad(site.number)),el('strong','',site.title),
          el('small','',site.tag),stamps);
        column.append(b);
      }
      grid.append(column);
    }
    foot.append(carry.label,el('span','filler'),el('strong','',Object.keys(a.solved).length+' / '+I.levels.length*3+' 档已达标'));
  }
  function example(a) {
    const {body,foot,close}=sheet('参考做法 · '+a.preset.title);
    const s=a.preset,n=s.solutions[a.level+1];
    const print=x=>s.choices?s.choices[x]:format(x)+' '+s.unit;
    say(body,a.site.variants[a.level+1]+' · '+s.label+'调到 '+print(n),'guide');
    say(body,s.lesson);
    say(body,'这是手工构造并用模拟器试过的样机。装入后会回到本关原有零件表，恢复动力和正常断裂。你的自绘图纸可以先存进图纸柜。');
    foot.append(button('先自己试',close),button('装入并回放',()=>{
      close();a.rule=null;$('off').checked=false;$('safe').checked=false;
      a.select(a.index,n,true,true);
    },'teal','play'));
  }
  function limits(a,onApply,target='关卡') {
    const {body,foot,close}=sheet('零件表 · '+a.site.title,'limits');
    say(body,'勾选本次能用的零件，数字留空表示只受装配区和引擎上限约束。'+
      (target==='题单'?'这些附加限制对整份题单生效。点「全部开放」后仍须遵守各题原有规则。':
        onApply?'这些限制会写进关卡文件。点「全部开放」可以清空配额。':'应用自定规则会进入练习，图纸导入和试跑都会检查这些限制。'));
    const material=el('div','choices'),tools=el('div','choices'),budgets=el('div','budgets');
    const error=el('p','alert'),rule={allow:{},materials:{},limits:{}};
    const info=I.inspect(a.d);
    const hints={
      axle:'两侧成对安装，速度 0 是随动轮',steer:'可设置远轮速度，需同时开放轮对',bolt:'超载会断开',
      spring:'可推可拉，长度回到初始值',strut:'抗拉压的斜撑',pin:'自由转动或带电机的转轴',
      rope:'松弛时不会推开两端',winch:'缩短绳长，靠张力拉动另一端',slider:'沿两个接触面之间的法线向外伸出',
      release:'按条件一次性脱开，至少配定时器或触发器',fan:'在安装点施加随梁旋转的推力',
      wedge:'半体积的三角斜面',timer:'允许延时和限时运行',switch:'检测梁首次碰到场地、入水或脱离星标',
      rhythm:'触发以后按节拍反转、往复或间歇运转',
      coil:'磁极之间同色相斥，异色相吸。铁块会被任一磁极吸引',
      shock:'无电弹簧轨，从完全压缩开始，可单独限制初始弹性势能',
      belt:'让安装在同一底座的两根转轴共用动力，交叉绕带可反转，超出扭矩会打滑',
      sail:'方梁最大面或斜坡的斜面受风。平放也能缓降',gas:'每立方格提供相当于 0.6 质量的浮力，可带绳系留'
    };
    body.append(el('h3','','材料'),material,el('h3','','零件与接法'),tools,
      el('h3','','配额上限'),budgets,error);
    const set=kit=>{
      for (const k of ['allow','materials']) for (const [id,node] of Object.entries(rule[k])) {
        node.checked=kit[k].includes(id);
      }
      for (const [id,node] of Object.entries(rule.limits)) node.value=kit.limits[id]??'';
      refresh();
    };
    const selected=k=>Object.keys(rule[k]).filter(id=>rule[k][id].checked);
    const readKit=()=>{
      const limits={};
      for (const [id,node] of Object.entries(rule.limits)) {
        if (node.validity.badInput) throw Error('请输入数值');
        if (node.value!=='') limits[id]=node.valueAsNumber;
      }
      return I.kit({allow:selected('allow'),materials:selected('materials'),limits});
    };
    const apply=button(onApply?'写入'+target:'应用到练习',()=>{
      const kit=readKit();
      close();
      if (onApply) onApply(kit);
      else {a.rule=kit;a.prepare()}
    },'teal','ok');
    function refresh() {
      try {
        const kit=readKit(),reasons=I.violations(info,kit);
        error.hidden=!reasons.length;
        error.textContent='当前图纸不适用，改装或从头造后再跑。'+reasons.join('，');
        apply.disabled=false;
      } catch (err) {error.hidden=false;error.textContent=err.message;apply.disabled=true}
    }
    for (const id of I.materialKeys) {
      const {label,input}=toggle(I.materials[id].label);label.append(swatch(id));
      input.name=id;label.title=I.stock.descriptions[id][1];
      rule.materials[id]=input;material.append(label);
    }
    for (const [id,title] of Object.entries(I.tools)) {
      const {label,input}=toggle(title);input.name=id;
      label.title=hints[id];rule.allow[id]=input;tools.append(label);
    }
    for (const [id,title] of Object.entries(I.limitLabels)) {
      const node=el('label'),input=el('input');input.type='number';input.name=id;
      input.min='0';input.max='2000';input.step='any';input.placeholder='不限';
      input.setAttribute('aria-label',title+'上限');
      node.append(el('span','',title+'　'+format(info[id])+' /'),input);
      rule.limits[id]=input;budgets.append(node);
    }
    body.oninput=refresh;
    foot.append(onApply?button('取消',close):button('恢复本关',()=>{a.rule=null;close();a.prepare()}),
      button('全部开放',()=>set(I.kit())),el('span','filler'),apply);
    set(a.kit);
  }
  function keep(a,initial=a.d,origin=a) {
    const {body,foot,close}=sheet('存入图纸柜');
    const name=el('input');name.maxLength=18;name.value=initial.name;
    name.className='saveName';name.setAttribute('aria-label','存档名');
    const msg=el('p','alert');msg.hidden=true;
    say(body,'保存在当前浏览器的本地空间。换设备或换离线文件前，请下载 JSON 备份。');
    body.append(name,msg);
    const save=()=>{
      try {
        const d={...initial,name:name.value.trim()};
        I.validate(d);
        a.shelf.unshift({id:origin.id,level:origin.level,site:origin.site.title,at:Date.now(),d:structuredClone(d)});
        if (!a.store('shelf')) {
          a.shelf.shift();
          throw Error('浏览器没有可用空间。可以用下方按钮下载图纸。');
        }
        close();notify('已存入图纸柜 · '+d.name);
      } catch (err) {msg.hidden=false;msg.textContent=err.message}
    };
    foot.append(button('下载图纸',()=>download(initial.name,initial),'','send'),button('保存副本',save,'teal','save'));
    name.onkeydown=e=>{if (e.key==='Enter'&&!e.isComposing) save()};name.select();
  }
  function archive(a) {
    const {body,foot,close}=sheet('图纸柜','shelf');
    say(body,'可把存好的机器带到当前场地。遇到本关限制时，可以改装图纸，或打开自定零件表练习。');
    const problem=el('p','alert');
    problem.hidden=true;body.append(problem);
    const list=el('div','savedPlans');body.append(list);
    function show() {
      list.replaceChildren();
      if (!a.shelf.length) list.append(el('p','guide','还没有本地存档。点图纸旁的小磁盘保存，或在下方导入 JSON 文件。'));
      for (const [i,item] of a.shelf.entries()) {
        try {
          const d=item.d;
          I.validate(d);
          const entry=el('section','saved'),desc=el('div'),actions=el('div','row');
          const when=new Date(item.at).toLocaleString('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
          desc.append(el('strong','',d.name),el('small','',(item.site||I.sites[item.id]?.title||'自绘')+' · '+d.parts.length+' 块梁 · '+when));
          const erase=button('移除',()=>{
            const accept=button('确认移除此副本',()=>{
              a.shelf.splice(i,1);
              if (!a.store('shelf')) {
                a.shelf.splice(i,0,item);problem.hidden=false;problem.textContent='保存失败，原图仍保留。';
              }
              show();
            },'danger');
            actions.replaceChildren(button('取消',show),accept);
          },'bare');
          actions.append(erase,button('下载',()=>download(d.name,d)),button('装入',()=>{close();a.use(d)},'teal'));
          entry.append(desc,actions);list.append(entry);
        } catch {}
      }
    }
    show();
    const input=el('input');input.type='file';input.accept='.json,application/json';input.hidden=true;
    input.onchange=async()=>{
      const file=input.files[0];
      if (!file) return;
      try {
        if (file.size>128000) throw Error('文件过大，最多 32000 个字符');
        const d=I.parse(await file.text());
        if (input.isConnected&&dialog.open) {close();a.use(d)}
      } catch (err) {
        problem.hidden=false;problem.textContent='未载入 · '+err.message;
      }
      input.value='';
    };
    foot.append(input,button('样机图鉴',()=>{close();I.gallery.open(a)},'','cubes'),
      button('导入 JSON',()=>input.click(),'','open'),button('保存当前图纸',()=>keep(a),'teal','save'));
  }
  function recall(a) {
    const {body,foot,close}=sheet('试车记录','shelf');
    say(body,'保留这一页最近 24 次试车。载入时一起恢复当时的关卡、图纸、限件和对照开关。');
    if (!a.records.length) say(body,'按试跑后，这里会留下图纸和已经看到的事件。','guide');
    for (const r of a.records) {
      const row=el('section','saved'),info=el('div');
      const site=r.track?I.yard.compile(r.track):I.sites[r.id],latest=r.events.at(-1);
      const cond=[site.title,site.variants[r.level+1],r.safe?'防断':'',r.off?'断电':'',r.rule?'自定':''].filter(Boolean);
      const s=I.presets[r.id][r.index],n=s.choices?s.choices[r.n]:format(r.n)+s.unit;
      info.append(el('strong','',r.d.name+(r.custom?'':' · '+s.label+' '+n)),el('small','',cond.join(' / ')),
        el('small','',(r.seen/60).toFixed(2)+' 秒　'+(r.ok?'已达标':latest?.title||'暂无事件')));
      const actions=el('div','row');
      if (a.run&&I.dual.scene({id:a.id,level:a.level,track:a.run.track},r)) {
        actions.append(button('对照',()=>{close();I.compare(a,r)}));
      }
      actions.append(button('载入',async()=>{
        close();await a.load(r.id,{record:r});a.seek(0);
      }));
      row.append(info,actions);
      body.append(row);
    }
    foot.append(button('返回试验场',close));
  }
  function help(a) {
    const {body,foot,close}=sheet('第一次出发');
    say(body,'每关的起步样机都有一处可以先调。试跑前先猜猜它会在哪里出问题。看过一遍，再试另一种做法。','guide');
    for (const [title,note] of [
      ['地图与图纸','地图里有 '+I.levels.length+' 关，每关 3 档。切换条件会保留当前机器。每个亮点代表这一档在原规则下达标过，参考做法也可以点亮它。'],
      ['试验册','每关有一道可动手的猜想。同时试跑甲乙两张图，拖动任意一边的滑杆再试，或存到图纸柜里继续改。试验册不会替换正在做的图纸，也不会点亮关卡。'],
      ['样机图鉴','点「当前图纸」旁的「图鉴」。按零件、材料或构造挑一台，转动预览，调一项参数。可用标记只说明整机符合本关零件表。可以带去自由场，也可以从受限的机器上拆几块能用的梁。'],
      ['自由场','两边都可以改装，没有终点，也不计成绩。「设置」里换机器、地形、风、水流、起始高度和松放的货箱。点「甲 → 乙」复制整套设置。可保存单张图纸，或下载实验留住两边的图和场地。'],
      ['逐档试跑','自由场里选一台机器，横纵轴各选一个变量，也可以只取一行。每个格子都试跑八秒，颜色只表示读数大小。先选乙，再选甲，带回自由场回放。下载读数只供分析，下载实验可重新导入。'],
      ['联试','把同一张图放到最多六个场地。可以混搭关卡、档位和自制关。只开放每题都能用的零件，各项上限取最紧的那项，还能另外收紧。只数达标几道，试后可以改图再看哪道变了。'],
      ['材料台','同样大小，松木比榉木轻，能浮在水上，榉木的接头更扛得住。在浮沉台先放两块，再勾选「换项目时保留材料」切到承重台，挂上同一根铁臂。点「实测全部材料」可看六种试块。'],
      ['拼装组合件','在装配台选中接收梁，点「组合件」。可以从机构箱、图纸柜、当前草图或其他关的样机挑一组零件。选择接到哪块梁、哪些零件要带过来，检查侧面和顶面后再装。每件都能拆改，撤销一次即可还原。'],
      ['试跑草图','不离开装配台就能看结果。选一个接头，点「看这一刻」定位断开、脱扣或受力最大的一帧。点「回去改这个接头」直接选中它。试跑不记成绩，回来仍可撤销。关闭装配台前记得应用或下载图纸。'],
      ['立体装配','点梁面选加装方向，点轮胎选中一对轮。打开挂点，数字代表接头，F 代表风扇。向上拖可以看底面。装完底盘后点「整机贴地」，把全部零件一起升降到离地 0.01 格。'],
      ['重心和余量','立体图中勾选重心。虚线圈出机器保持初始姿态落到平地时的支点。正余量表示在相应假设下还有多余浮力或向上推力。活动接头、风帆、磁力、货物和触发时机可能改变实际结果。'],
      ['自己造关','从陆地或水面出发，可以拼接六段，选择终点任务并限定零件。点开底图就能试用配套机器。自制关只练习，下载的关卡文件只含题目，图纸要单独保存。'],
      ['金星在哪里','第一块梁带有星标。按题面判断星标、货物或金球的位置。散架不扣分，主动脱扣和超载断裂都会恢复两块梁之间的碰撞。'],
      ['观察受力','打开「看受力」，虚线追踪星标或货物最近 3 秒的轨迹。点编号查看接头。100% 是平滑后的超载阈值。转轴、轮轴和导轨没有这个阈值，弹簧轨显示剩余压缩量。'],
      ['试试因果','防断只忽略超载，定时脱扣依然有效。断电让轮轴自由转动，关闭风扇、卷扬、伸缩驱动和脱扣。改变这些开关或自定零件表时只练习。'],
      ['同步对照','将当前机器和同场试车、图纸柜里的机器或本关参考做法并排回放，也能临时换一种材料。点「找差异」看同名梁、星标、邮车或货物首次相距 0.1 格的前半秒。对照不会保存成绩或改变原图。'],
      ['怎么控制','达标后再播一秒会暂停，点「续播」看余下时间。拖动画面转向，滚轮缩放。点事件回看前半秒。空格切换播放，方向键左右逐帧，按住 Shift 每次跳半秒。Esc 退出放大。'],
      ['装配和触发','坐标 X 向右、Y 向上、Z 靠近镜头。风扇 0° 向上，90° 向右，偏航角转向近侧。可检测指定梁第一次接触场地或货物、入水、失去与星标的全部连接。'],
      ['节拍器','触发一次后开始计时，可以换向一次，交替正反转，或转一拍停一拍。滑轨会回缩，卷扬可以放绳，风扇也能反推。已经脱离的动力件会继续工作。'],
      ['传动带','在同一底座上装两根转轴，侧面看轴心至少相距 0.25 格。选一根轴作从动轴，在它的属性里接入另一根。交叉带反向，平行带同向。扭矩上限低时会打滑，断电后仍能传递外力。'],
      ['弹簧轨','开局压好，释放时沿轨道伸长。行程和刚度影响储能，阻尼影响弹出和回落。没有马达也能跳，断电仍能伸展。试试「跳过横杆」和「接住玻璃箱」。'],
      ['风帆和气囊','在梁板上选迎风附件。风帆受相对气流垂直于帆面的推力。气囊每立方格能托 0.60 质量，先扣去骨架，再算载荷。两者不耗电，失去连接后仍起作用。风向箭头表示场地风，打开受力会显示每一件的合力。'],
      ['磁片','在梁板属性最下方选红极或蓝极。实心表示通电，空心表示断电，正负符号区分两种颜色。同色推开，异色吸引，都能吸铸铁。看受力时黄箭头表示合力方向，虚线连接五格内的磁性物体。'],
      ['邮车','黄色邮车属于场地，断电只影响你造的机器。跟随视角会跟邮车走。直立着地要求有车轮接触路面，车板倾角不超过 27°，车心离道路中线不超过 2.1 格。'],
      ['这是一套玩具物理','每次用新世界，每秒固定 180 步，回放每秒采样 60 帧。水按局部排水量施力。风扇随安装梁转向。布面按四点估算压力，帆之间互不挡风。气囊碰撞仍按方盒算。装饰、风扇叶片和绳子本身没有碰撞体。'],
      ['本地存档','图纸柜和达标小点保存在当前浏览器。部分浏览器会隔离不同离线文件的存档。重要图纸记得下载 JSON。试车记录和未保存的改装只在本页有效。']
    ]) {
      body.append(el('h3','',title));say(body,note);
    }
    foot.append(button('回到工坊',close,'teal'));
  }
  I.panels={atlas,help,limits,archive,recall,example,keep,sheet,swatch,
    lab:a=>I.openLab(a)};
})();
