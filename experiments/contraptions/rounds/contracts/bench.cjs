'use strict';
const J=require('./judge.js');
const K=require('./kit.cjs');
const {unpack}=require('../workshop/tool.cjs');
const json=JSON.stringify;
const short=n=>+n.toFixed(2);
const attempts=turns=>turns.flatMap(t=>t.rows);
const digest=r=>K.sha(json([r.score,r.result,r.events.filter(e=>!r.result.step||e.step<=r.result.step)]));
function state(turns){
  const rows=attempts(turns);
  const valid=rows.filter(a=>a.score);
  const errors=rows.length-valid.length;
  const reads=turns.filter(t=>t.read).length;
  const fixes=Math.min(2,turns.filter(t=>!t.read&&!t.finish&&!t.rows.some(a=>a.score)).length);
  const used=turns.length-fixes-reads;
  const closed=turns.at(-1)?.finish?'locked':valid.length>=24?'trials':errors>=16?'errors':used>=8?'turns':null;
  const best=valid.slice().sort((a,b)=>J.compare(a.score,b.score))[0];
  return {valid:valid.length,errors,used,fixes,reads,closed,best:best?.id};
}
function decode(raw,prior){
  if(typeof raw!=='string'||Buffer.byteLength(raw)>480000)throw Error('请求超过 480000 字节');
  let v;
  try{v=JSON.parse(raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1'))}
  catch{throw Error('请核对 JSON 的引号、换行、括号、小数格式')}
  if(!v||typeof v!=='object'||Array.isArray(v))throw Error('请交一个 JSON 对象');
  const {note,read,finish,line,...rest}=v;
  const memo=typeof note==='string'?[...note].slice(0,400).join(''):'';
  if(read!==undefined||finish!==undefined){
    if(Object.keys(rest).length||read!==undefined&&finish!==undefined)throw Error('查阅或结束必须是独立请求');
    if(finish===true&&prior.valid)return {finish:true,memo};
    if(typeof read==='string'&&prior.reads<2){
      K.excerpt(read,line??1);
      return {read:{file:read,line:line??1},memo};
    }
    throw Error('当前无法锁图或查阅');
  }
  if(line!==undefined)throw Error('line 仅查阅时可用');
  return {base:rest,memo};
}
function expand(raw,turns){
  const s=state(turns);
  if(s.closed)throw Error('已锁图');
  const {base,...meta}=decode(raw,s);
  if(!base)return meta;
  if(base.scan?.values?.length>5||base.variants?.length>5)throw Error('含本稿每批最多 6 份');
  const {list,probe}=unpack(json(base),attempts(turns));
  return {...meta,list,probe};
}
function feedback(r,probe){
  const limit=r.result.step??8100;
  const end=Math.ceil(limit/3);
  const find=kind=>r.shapes.find(o=>o.kind===kind);
  const logs=r.shapes.filter(o=>o.kind==='log'),crates=r.shapes.filter(o=>o.kind==='cargo');
  const extras=logs.length?logs:[find('millhouse')];
  const pos=(i,id)=>Array.from(r.frames.subarray(i*r.stride+7*id,i*r.stride+7*id+3),short);
  const trace=[];
  for(let i=0;i<end+60;i+=60){
    const f=Math.min(i,end),m=r.meters[f];
    trace.push([short(f/60),...pos(f,0),short(m.speed),short(m.up),...extras.flatMap(o=>pos(f,o.id))]);
    if(f===end)break;
  }
  const info={events:r.events.filter(e=>e.step<=limit).slice(0,16).map(e=>[e.step,e.title]),trace};
  if(probe&&typeof probe==='object'){
    const obj=r.shapes.find(o=>o.part&&o.part.id===probe.body)??
      new Map([['roof',find('millhouse')],...logs.map((o,i)=>['log'+i,o]),
        ...['west','north','south'].map((key,i)=>[key,crates[i]])]).get(probe.body)??r.shapes[0];
    const tick=(v,d)=>Math.min(end,Math.max(0,Math.round((Number.isFinite(v)?v:d)*60)));
    info.probe=[];
    for(let i=tick(probe.from,0);i<=tick(probe.to,45)&&info.probe.length<35;i+=Math.max(1,tick(probe.dt,0.5)))
      info.probe.push([short(i/60),...pos(i,obj.id)]);
    info.body=obj.part?.id??probe.body;
  }
  return info;
}
function summary(r){
  const b=r.result;
  return r.task==='unload'?{cross:b.crossed,home:b.home,max:b.bestReturn,logs:b.logs}:
    {touch:b.touch,low:b.down,hold:b.longestHold,damage:b.damage};
}
async function execute(task,raw,turns){
  const s=state(turns);
  if(s.closed||!Object.hasOwn(J.tasks,task))throw Error('未开放');
  const rows=[],turn={rows};
  let call;
  try{call=expand(raw,turns)}
  catch(e){return {rows,error:e.message.slice(0,160)}}
  const {list,probe,...meta}=call;
  Object.assign(turn,meta);
  if(!list)return turn;
  let focus;
  for(const proposal of list){
    const st=state([...turns,turn]);
    if(st.valid>=24||st.errors>=16)break;
    const row={id:st.valid+st.errors+1,proposal};
    rows.push(row);
    let r;
    try{r=await J.run(task,proposal)}
    catch(e){row.error=e.message.slice(0,180);continue}
    Object.assign(row,{number:st.valid+1,score:r.score,digest:digest(r),summary:summary(r)});
    if(!focus||J.compare(r.score,focus.score)<0||
       (!r.score.points&&!focus.score.points&&((row.summary.low||row.summary.touch||0)>(focus.summary.low||focus.summary.touch||0)))){
      focus=row;
      turn.focus=row.id;
      turn.feedback=feedback(r,probe);
    }
  }
  return turn;
}
function prompt(task,turns,previous='',archived=false){
  const s=state(turns),rows=attempts(turns),last=turns.at(-1);
  if(s.closed)throw Error('已锁图');
  let out=K.brief(task,archived)+'\n还可操作 '+(8-s.used)+' 次、另有 '+(2-s.fixes)+' 次整批纠错和 '+(2-s.reads)+
    ' 次源码查阅。剩有效 '+(24-s.valid)+' 趟、无效 '+(16-s.errors)+' 稿。';
  const tail='\n请独立设计，继续操作。仅回一个 JSON。';
  function put(line,clip=false){
    const room=11980-out.length-tail.length-1;
    if(line.length<=room)out+='\n'+line;
    else if(clip&&room>80)out+='\n'+line.slice(0,room-8)+'…截断';
  }
  if(last){
    const memo=turns.findLast(t=>t.memo)?.memo;
    if(memo)put('你的备忘：'+memo);
    if(s.best)put('历次自动保留 ref='+s.best+' '+json(rows[s.best-1].score)+'（points 分，cents 分币，step 物理步）');
    if(last.read)put('所查 '+last.read.file+'：\n'+K.excerpt(last.read.file,last.read.line));
    if(last.error)put('上次请求未执行：'+last.error+'。上次回复：'+previous,true);
    const recent=turns.findLast(t=>t.rows.length);
    if(recent){
      const row=rows.find(a=>a.id===recent.focus)??recent.rows.at(-1);
      const desc=task==='unload'?'cross 过线步，home 归位，max 完整交付连续步，logs 结算坐标':
        'touch 触塔步，low 落地步，hold 最长连续达标步，damage 西北南受损步';
      put('上批 [ref,得分,造价,达成步,详情] 或 [ref,退稿原因]，'+desc+'：'+json(recent.rows.map(a=>
        a.error?[a.id,a.error]:[a.id,a.score.points,a.score.cents/100,a.score.step,a.summary])),true);
      put('重点图纸 ref='+row.id+' '+json(row.proposal),true);
      const f=recent.feedback;
      if(f){
        put('事件 [步,事件] '+json(f.events));
        if(f.probe)put('自选测量 '+f.body+' [秒,x,y,z] '+json(f.probe));
        const head='轨迹 [秒,主梁x,y,z,水平速,up,'+(task==='unload'?'三根各x,y,z':'机房x,y,z')+'] ';
        for(const n of [1,2,3,5,10,45]){
          const line=head+json(f.trace.filter((_,i,a)=>i%n===0||i===a.length-1));
          if(out.length+line.length<11920){put(line);break}
        }
      }
    }
    put('更早批次 [ref,分,造价] '+json(rows.slice(0,-(recent?.rows.length||0)).filter(a=>a.score)
      .map(a=>[a.id,a.score.points,a.score.cents/100])));
  }
  return out+tail;
}
module.exports={attempts,state,expand,execute,feedback,summary,prompt,digest};
