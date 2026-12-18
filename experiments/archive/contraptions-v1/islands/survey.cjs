'use strict';
// Replay the notebook in a clean world for every observation. One inquiry
// per drawing. No model invocation, game saves, random draws or ranking.
const fs=require('node:fs');
const path=require('node:path');
const I=require('./lab.cjs');
const {pages,entry}=I.notebook;
const out=path.join(__dirname,'MEASUREMENTS.md');
const fixed=x=>x.toFixed(2);
const pct=x=>Math.round(x*100)+'%';
const options={record:false};
const probeIds=['dive','rings','plate','marble','ferry','feet','glass','split','relay','sail','canopy','airpost',
  'balance','sort','tram','haul','viaduct','brake','ride','tow','skip','bow','pillow','brace',
  'duet','weight','slip','gait'];

function display(page,n) {
  const p=I.presets[page.id][page.index];
  return p.choices?p.choices[n]:(n+' '+p.unit).trim();
}
function info(page) {
  const {id,index,level}=page,s=I.sites[id],p=I.presets[id][index];
  return [s.title+' · '+s.variants[level+1],p.title+' · '+p.label];
}
async function measure(page,n,opts={}) {
  const {id,level,d}=entry(page,n);
  const {rate,result:r,events}=await I.run(d,id,{...options,level,...opts});
  const step=type=>events.filter(e=>e.type===type).map(e=>e.step);
  const broken=step('break'),released=step('release');
  const label=display(page,n);
  return {n,label,rate,broken,released,result:r};
}
async function material(key) {
  const trial=async bench=>(await I.bench(bench,key,options)).result;
  const floating=await trial('float'),arm=await trial('strain');
  const slide=await trial('slide'),bounce=await trial('bounce');
  const m=I.materials[key];
  return [m.label,fixed(m.density),fixed(floating.height),pct(floating.immersed),pct(arm.peaks[0]),
    arm.breaks[0]?'断开':'保持',fixed(slide.far)+(slide.stopped?'':'（仍在滑）'),fixed(bounce.bounce)];
}
async function scan(page) {
  const p=I.presets[page.id][page.index],rows=[];
  for (let i=0;i<=Math.round((p.max-p.min)/p.step);i++) {
    rows.push(await measure(page,+(p.min+p.step*i).toFixed(5)));
  }
  return rows;
}
function runs(rows,choices=false) {
  if (choices) return rows.filter(row=>row.result.ok).map(row=>row.label).join('、')||'没有';
  const chunks=[];
  let last=null;
  for (const {label,result} of rows) {
    if (!result.ok) {last=null;continue}
    if (!last) chunks.push(last=[label]);
    else last[1]=label;
  }
  return chunks.map(c=>c.join(' 至 ')).join('、')||'没有';
}
function table(lines,head,rows) {
  const write=r=>lines.push('| '+r.join(' | ')+' |');
  write(head);write(head.map(()=>'---'));rows.forEach(write);lines.push('');
}

async function freeField(lines) {
  const {range:R,matrix:M}=I;
  lines.push('## 自由场','',
    '每张图从静置的装配姿态开始，加上场地所给的高度偏移和横速。以下是第 8 秒的中心坐标，最大倾角与断开数统计全程。时间以秒计，空格用横线标出。没有通关条件。','');
  const rows=[];
  const point=p=>p?'('+[p.x,p.y,p.z].map(v=>fixed(Math.abs(v)<0.005?0:v)).join(', ')+')':'—';
  for (const [id,o] of Object.entries(R.examples)) {
    if (id==='own') continue;
    const pair=R.sample(id);
    for (const [i,{d,spec}] of pair.lanes.entries()) {
      const r=await R.experiment(d,spec,false),m=M.read(r),s=r.result.range;
      rows.push(['['+o.name+'](index.html#play/'+id+')',('甲乙'[i])+' · '+d.name,
        R.params[o.key][0]+' '+spec[o.key],point(s.star),fixed(m.lean)+'°',point(s.cargo),m.depart===null?'—':fixed(m.depart),m.count]);
    }
  }
  table(lines,['场景','图纸','拨杆','星标 XYZ','最大倾角','箱心 XYZ','箱子首次脱离','断开数'],rows);
  lines.push('## 同时改变两个量','',
    '每组以甲侧为原图，横纵各取七个真实刻度，每次移动一档。每格独立重建并试跑 8 秒。带粗体的格子是起始设置。读数只描述状态，没有好坏之分。','');
  for (const [id,{x,y,key}] of Object.entries(M.examples)) {
    const p=await M.sweep(R.sample(id).lanes[0],{x,y,nx:7,ny:7});
    const [label,unit]=M.metrics[key],axis=k=>R.params[k][0]+(R.params[k][5]?'（'+R.params[k][5]+'）':'');
    lines.push('### ['+R.examples[id].name+'](index.html#play/'+id+')','',
      '横轴为'+axis(x)+'，纵轴为'+axis(y)+'。格内为'+label+'（'+unit+'）。','');
    table(lines,[R.params[y][0]+' ↓',...p.horiz.values],p.vert.values.map((v,j)=>[v,
      ...p.cells.filter(c=>c.j===j).map(c=>{
        const value=c.reading[key]===null?'—':fixed(c.reading[key]);
        return c.current?'**'+value+'**':value;
      })]));
  }
}

async function report() {
  const lines=['# 奇械群岛 · 实测读数','',
    '在本目录运行 `node survey.cjs --check` 可复核。读数来自游戏的物理步，四舍五入只影响展示。这里包含试验册结果，想先猜的话请先[打开游戏](index.html)。','',
    '## 同尺寸换材','',
    '浮沉试块尺寸 1.6 × 0.6 × 1.2 格，记录第 6 秒的中心高度和浸水比例。承重台夹紧支柱，挂 1.5 格长的铁臂。滑行初速为每秒 4 格，观察 5 秒。反弹从中心高 3.5 格处松手，记录触地后底面最高离地距离。',''];
  const materials=[];
  for (const key of I.materialKeys) materials.push(await material(key));
  table(lines,['材料','每立方格质量','中心相对水面','浸水','接头峰值','接头','滑行距离','反弹高度'],materials);
  lines.push('## 试验册','',
    '同页只拨动同一项设置。用时是首次达标的秒数，横线表示在时限内未达标。末列统计整段回放里的超载断裂，不含主动脱扣，也含达标后才断开的接头。','');
  const pairs=[];
  for (const page of Object.values(pages)) {
    const [a,b]=page.values;
    const x=await measure(page,a),y=await measure(page,b);
    const t=v=>v.result.ok?fixed(v.result.step/v.rate):'—';
    const [name,variable]=info(page);
    pairs.push(['['+name+'](index.html#try/'+page.id+')',variable,x.label,t(x),y.label,t(y),x.broken.length+' / '+y.broken.length]);
  }
  table(lines,['场地','样机与变量','甲','甲用时','乙','乙用时','断开数 甲 / 乙'],pairs);
  lines.push('## 联试题单','',
    '在每个场地重建同一张图，不按场地改装。数字按题单顺序排列，表示首次达标的秒数。题单只统计通过数。','');
  const sets=[];
  for (const [key,s] of Object.entries(I.circuit.sets)) {
    const spec=s.build();
    for (const [tag,n] of [['初稿',s.dial.initial],['参考',s.dial.solution]]) {
      const d=s.dial.drawing(n);
      const r=await I.circuit.run(d,spec);
      const times=r.rows.map(o=>o.result.ok?fixed(o.result.step/o.rate):'—');
      const label=s.dial.choices?s.dial.choices[n]:n+s.dial.unit;
      sets.push(['['+spec.name+'](index.html#set/'+key+')',tag+' · '+d.name,s.dial.label+' '+label,
        r.passed+' / '+r.rows.length,times.join('、')]);
    }
  }
  table(lines,['题单','图纸','设置','通过','逐题用时（秒）'],sets);
  lines.push('## 保持图纸不变，单独打开防断','',
    '防断忽略接头超载。主动脱扣和电机仍按原图运行。防断只用于诊断。','');
  const controls=[];
  for (const [id,n] of [['dive',2],['land',0.47],['marble',0.55],['feet',0],['relay',3],['plate',1.4],['brake',4],
    ['pillow',1.27],['pillow',1.28]]) {
    const page=pages[id],normal=await measure(page,n),safe=await measure(page,n,{unbreakable:true});
    const status=r=>r.result.ok?fixed(r.result.step/r.rate)+' 秒':'未达标';
    const count=r=>r.broken.length+' / '+r.released.length;
    controls.push([info(page)[1]+' '+normal.label,status(normal),count(normal),status(safe),count(safe)]);
  }
  table(lines,['设置','常规','断开 / 脱扣','防断','断开 / 脱扣'],controls);
  lines.push('## 逐档扫描','',
    '只变表中一项，使用试验册那一档场地。区间包含两端，只代表滑杆上实际试过的刻度，间隔之间没有插值。可用 `node survey.cjs --scan airpost` 导出任一页的逐档 JSON。','');
  const windows=[];
  let net;
  for (const id of probeIds) {
    const page=pages[id],p=I.presets[id][page.index],rows=await scan(page);
    if (id==='pillow') net=rows;
    windows.push([id,info(page)[1],p.choices?'逐种':p.step+' '+p.unit,
      rows.filter(r=>r.result.ok).length+' / '+rows.length,runs(rows,p.choices)]);
  }
  table(lines,['代号','样机与变量','步长','达标 / 已试','达标刻度'],windows);
  lines.push('## 塔顶落箱的两种限制','',
    '同一档、同一落高，额外扫描风琴床的每个阻尼刻度。交叉弹簧床扫描底端间距比，两种图纸均不使用电机。限制初始弹性势能为零时，风琴床超出零件表。只比较实际测过的刻度，列出各组最早达标的一项。','');
  const accordion=await scan({...pages.pillow,index:0});
  const best=(label,rows)=>{
    const won=rows.filter(row=>row.result.ok).sort((a,b)=>a.result.step-b.result.step);
    const first=won[0],result=first?.result;
    return [label,won.length+' / '+rows.length,first?.label??'—',result?fixed(result.step/first.rate):'—',
      result?fixed(result.shock):'—',first?.broken.length??'—'];
  };
  table(lines,['样机','达标 / 已试','最快刻度之一','用时（秒）','冲击','断裂'],[
    best('风琴床',accordion),best('交叉弹簧床',net),best('交叉弹簧床中全程未断的刻度',net.filter(row=>!row.broken.length))
  ]);
  await freeField(lines);
  return lines.join('\n');
}
async function cli(args) {
  if (args.length===2&&args[0]==='--scan'&&Object.hasOwn(pages,args[1])) {
    const p=pages[args[1]];
    return process.stdout.write(JSON.stringify({page:p,rows:await scan(p)},null,2)+'\n');
  }
  if (args.length>1||args.length&&!['--write','--check'].includes(args[0])) {
    throw Error('用法 node survey.cjs [--write | --check | --scan 关卡代号]');
  }
  const text=await report();
  if (args[0]==='--check') {
    const before=fs.readFileSync(out,'utf8').replace(/\r\n/g,'\n');
    if (before!==text) {
      const old=before.split('\n'),i=text.split('\n').findIndex((line,i)=>line!==old[i]);
      throw Error('读数发生变化，先核查原因。首个差异在第 '+(i<0?old.length:i+1)+' 行');
    }
    console.log('实测读数与存档一致。');
  } else if (args[0]==='--write') fs.writeFileSync(out,text);
  else process.stdout.write(text);
}
module.exports={measure,scan,runs,report};
if (require.main===module) cli(process.argv.slice(2)).catch(err=>{console.error(err.message);process.exitCode=1});
