'use strict';
// Curated two-camera broadcasts. All scene definitions and strategies come
// from archived fixtures or the frozen post-race control, never keyframes.
const fs=require('node:fs'),assert=require('node:assert/strict');
const P=require('./node.cjs');
require('./gallery.js');require('./cup.js');
const {players,hidden}=PortCup,practice=require('./entries/trials.json');
const {layouts,arrange,teams}=require('./rematch.cjs'),{batch}=require('./bench.cjs');
const {choice,rows}=require('./rematch.json');
const maps=layouts();
const titleOf=t=>t==='G'?'赛后手工策略':players.find(p=>p.id===t).model;
function rematch(id,team,title){
  const s=maps.find(q=>q.id===id);
  const plan=arrange(team,s,choice);
  const expected=rows.find(q=>q.key[1]===id&&q.key[2]===team);
  return {s,plan,title,by:titleOf(team),expected};
}
function race(i,team,title){
  const p=players.find(p=>p.id===team),q=p.rounds[i];
  return {s:P.maps.concat(hidden)[i],plan:q.plan,title,by:p.model,expected:q.result};
}
// A post-hoc three-part comparison at one quay. Each side has its own
// archived result. The last run changes only the loaded arm of the crane.
function storeys(){
  const {samples}=require('./validation.cjs'),{plans}=require('./height.cjs');
  const {raise}=require('./lift.cjs'),site=samples().find(s=>s.id==='u5p');
  const rounds=require('./series.cjs').rounds(site.id);
  function pair(i){
    const [grab,arm]=rounds[i],floors=grab.key[1],high=i===2;
    const s={...site,floors},[,b,g]=plans(s);
    return [
      {s,plan:high?raise(b):b,title:high?'抓斗 · 高一层抓':'抓斗 · 分层转运',by:'B 席赛后改装',expected:grab},
      {s,plan:g,title:'短臂 · 直送',by:'地面组手工策略',expected:arm}
    ];
  }
  const [a,b,c]=[0,1,2].map(pair);
  assert.deepEqual(a[0].plan,b[0].plan);
  assert.deepEqual(b[1],c[1]);
  const common={tag:'赛后对照',series:'height'};
  return [
    {...common,id:'height',tab:'加盖一层',step:'四层楼',title:'四层楼，选哪种装法？',
      copy:'同一座码头，连看三局。抓斗把货放在偏船头的位置，短臂从高处把楼推向船。',scenes:a},
    {...common,id:'height5',step:'五层楼',title:'给楼再加一层呢？',
      copy:'泊位和浪都没变。抓斗沿用四层楼的全部动作，短臂跟着楼顶升高一层。',scenes:b},
    {...common,id:'higher',step:'五层 · 抬高抓斗',title:'少抓一层，划算吗？',
      copy:'还是五层楼。只把抓斗合拢和横移的高度抬高一层。落点、时刻、传送带和两边的推臂都不动。',scenes:c}
  ];
}
function stories(){
  const {i,plan}=practice.A[0];
  const yard=k=>({s:P.maps[1],plan:P.gallery[1][k][1],title:P.gallery[1][k][0],by:'手工对照'});
  return [
    {id:'swell',tab:'重装与轻装',tag:'赛后加赛',title:'这一船，谁能留到最后？',
      copy:'同一阵斜浪，两种装船办法。盯住红色屋顶小屋，它占整栋楼质量的四分之一左右。',
      scenes:[rematch('r4-1p','B','B 席 · 上下分运'),rematch('r4-1p','G','地面组 · 高处直送')]},
    {id:'mirror',tab:'浪从哪边来',tag:'加赛对照',title:'装法相同，浪从另一侧来呢？',
      copy:'两边都是 B 席的同一份编排。开船前完全同步，只有来浪方向不同。',
      scenes:[rematch('r4-1n','B','从左侧来浪'),rematch('r4-1p','B','从右侧来浪')]},
    {id:'split',tab:'两船分货',tag:'隐藏赛 05',title:'同一栋楼，两家怎么分船？',
      copy:'同一道隐藏题的两份交卷。一边往左吊，一边往右吊。总运量要够，每条船也要带走至少 15%。',
      scenes:[race(9,'A','A 席 · 吊向左船'),race(9,'B','B 席 · 吊向右船')]},
    {id:'shop',tab:'第一稿',tag:'公开练习 02',title:'从第一次试跑到最后交卷',
      copy:'A 席从整楼夹取改成分开运。留心左边便利店的牛奶盒，还有地上的新馆黄框。',
      scenes:[{s:P.maps[i],plan,title:'A 席 · 第一次试跑',by:players[0].model},race(1,'A','A 席 · 交卷程序')]},
    {id:'lot',tab:'最后一扇窗',tag:'设计试验 02',title:'相差一格，地基能腾空吗？',
      copy:'同一条传送带、同一支推臂，只换翻转爆破的档位。地基里压着一块旧料也无法交付。',
      scenes:[yard(1),yard(2)]},
    {id:'fare',tab:'省下吊车费',tag:'赛后加赛',title:'多带一点，值不值得多花钱？',
      copy:'临水码头距离短。左边请了吊车，右边只花一支推臂的钱。交付达标后，费用仍然影响得分。',
      scenes:[rematch('r1-3n','B','B 席 · 吊车帮忙'),rematch('r1-3n','G','地面组 · 短臂直送')]},
    ...storeys()
  ];
}
async function compile(){
  const events=stories();
  for(const item of events){
    for(const q of item.scenes){
      const {result:j}=await P.play(q.s,q.plan);
      if(q.expected)for(const field of ['score','pass','before','after','cost'])assert.equal(q.expected[field],j[field]);
      delete q.expected;
      q.check=[j.score,j.pass,j.before,j.after];
    }
  }
  return events;
}
// A reads slant in the rough-sea branch. To isolate the physics of changing
// slant we also test each original plan verbatim on the other sea.
async function counterfactual(){
  const extra=[];
  for(const team of teams)for(let i=0;i<maps.length;i+=2){
    const a=maps[i],b=maps[i+1];
    const left=arrange(team,a,choice),right=arrange(team,b,choice);
    if(JSON.stringify(left)===JSON.stringify(right))continue;
    for(const [s,plan,source] of [[a,right,b],[b,left,a]])
      extra.push({group:'reverse',key:[team,source.id,s.id],s,plan});
  }
  return batch(extra,3);
}
async function main(){
  const events=await compile(),extra=await counterfactual();
  for(const item of events)console.log(item.id,item.scenes.map(q=>q.check));
  console.log('extra runs',extra.length,'changed decisions',extra.filter(m=>{
    const [team,source]=m.key;
    const r=rows.find(j=>j.key[1]===source&&j.key[2]===team);
    assert.equal(r.before,m.before);
    return r.pass!==m.pass;
  }).length);
  const script='globalThis.PortBroadcast='+JSON.stringify(events)+';\n';
  const path=f=>__dirname+'/'+f;
  if(process.argv.includes('--write')){
    fs.writeFileSync(path('matches.js'),script);
    fs.writeFileSync(path('reverse.json'),JSON.stringify(extra)+'\n');
  }else{
    assert.equal(fs.readFileSync(path('matches.js'),'utf8').replaceAll('\r\n','\n'),script);
    assert.deepEqual(extra,require('./reverse.json'));
  }
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
module.exports={stories,compile,counterfactual};
