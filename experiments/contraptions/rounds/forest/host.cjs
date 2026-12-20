'use strict';
// Tournament operator only. Nothing in this file is loaded by the player kit.
// Before locking: publish only the commitment. Before grading: share the lock
// receipt. Only a completed grade produces a reveal and a replayable record.
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,randomInt}=require('node:crypto');
const S=require('./lab.js'),kit=require('./kit.cjs');
const encode=o=>JSON.stringify(o)+'\n';
const hash=o=>kit.sha(encode(o));
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const write=(f,o)=>fs.writeFileSync(f,encode(o),{flag:'wx',mode:0o600});
const version='forest-1',defaults=S.conditions();
const groups=[
  ['起步',['startX','startZ','heading']],
  ['取货',['treeX','treeZ','mass']],
  ['综合',Object.keys(S.fields)]
];
const key=c=>JSON.stringify(S.conditions(c));
function draw(){
  const used=new Set(S.samples().map(o=>key(o.changes)));
  for(const start of [100,200])for(let i=start;i<start+24;i++)used.add(key(S.sample(i)));
  const scenarios=groups.map(([,axes])=>{
    for(;;){
      const candidate=S.sample(randomInt(0x100000000));
      if(axes.some(k=>candidate[k]===defaults[k]))continue;
      const c=S.conditions(Object.fromEntries(axes.map(k=>[k,candidate[k]])));
      if(used.has(key(c)))continue;
      used.add(key(c));return c;
    }
  });
  return {version,salt:randomBytes(32).toString('hex'),scenarios};
}
function cases(secret){
  if(secret.version!==version||!/^[0-9a-f]{64}$/.test(secret.salt)||secret.scenarios.length!==groups.length)
    throw Error('封存格式错误');
  const rest=groups.map(([name,axes],i)=>{
    const changes=S.conditions(secret.scenarios[i]);
    for(const k of Object.keys(defaults))if(axes.includes(k)!==(changes[k]!==defaults[k]))
      throw Error('封存工况不符合已公布的变化范围');
    return {name,changes};
  });
  return [{name:'标准场',changes:defaults},...rest];
}
function receipt(secret){
  cases(secret);
  return {version,kit:kit.sha(kit.bundle().get('SHA256SUMS')),judge:kit.judgeHash(),commitment:hash(secret)};
}
function check(publicSeal,secret){
  if(publicSeal.version!==version||publicSeal.commitment!==hash(secret))
    throw Error('开局与赛前摘要不一致');
  if(publicSeal.judge!==kit.judgeHash())throw Error('裁判或题面版本已变更');
  return cases(secret);
}
function normalize(entries){
  if(!Array.isArray(entries)||!entries.length)throw Error('至少需要一席投稿');
  const seats=new Set();
  return entries.map(({name,entry})=>{
    if(typeof name!=='string'||!/^[-\p{L}0-9_]{1,30}$/u.test(name)||seats.has(name))
      throw Error('席名须唯一，只能含字母、汉字、数字、下划线和短横线');
    seats.add(name);
    const normalized=S.parse(entry).entry;
    S.parse(encode(normalized));
    return {name,entry:normalized};
  });
}
function verifyLock(locked,publicSeal,digest){
  if(locked.commitment!==publicSeal.commitment||hash(locked)!==digest||
     hash(normalize(locked.entries))!==hash(locked.entries))throw Error('投稿与锁图摘要不一致');
}
async function score(publicSeal,secret,locked,digest){
  verifyLock(locked,publicSeal,digest);
  const scenes=check(publicSeal,secret),results=[];
  for(const {name,entry} of locked.entries){
    const {rows,summary}=await S.sweep(entry,scenes);
    results.push({name,entryHash:hash(entry),rows,summary});
  }
  results.sort((a,b)=>S.compare(a.summary,b.summary));
  for(const [i,row] of results.entries()){
    row.rank=i&&S.compare(results[i-1].summary,row.summary)===0?results[i-1].rank:i+1;
  }
  return {version,commitment:publicSeal.commitment,lock:digest,reveal:secret,locked,results};
}
function operator(dir=path.join(kit.root,'.local/forest/match'),publicFile=path.join(__dirname,'SEAL.json')){
  const privateFile=path.join(dir,'private.json'),lockFile=path.join(dir,'locked.json'),out=path.join(dir,'result.json');
  function seal(){
    if(fs.existsSync(publicFile)||fs.existsSync(privateFile))throw Error('本场已封存，拒绝重抽或覆盖');
    fs.mkdirSync(dir,{recursive:true});
    const secret=draw(),commitment=receipt(secret);
    write(privateFile,secret);
    write(publicFile,commitment);
    return commitment;
  }
  function status(){
    const published=read(publicFile);
    check(published,read(privateFile));
    return {commitment:published.commitment,kitMatches:published.kit===kit.sha(kit.bundle().get('SHA256SUMS')),
      locked:fs.existsSync(lockFile),graded:fs.existsSync(out)};
  }
  function lock(entries){
    const {commitment,kitMatches}=status();
    if(!kitMatches)throw Error('选手包不同，请先还原本场发放的版本');
    const locked={commitment,entries:normalize(entries)};
    write(lockFile,locked);
    return {lock:hash(locked),seats:locked.entries.map(({name,entry})=>({name,sha256:hash(entry)}))};
  }
  async function grade(digest){
    if(fs.existsSync(out))throw Error('已有正式成绩，请使用 verify 复算');
    const report=await score(read(publicFile),read(privateFile),read(lockFile),digest);
    write(out,report);
    return {file:out,sha256:hash(report),table:report.results.map(({name,rank,summary})=>({name,rank,...summary}))};
  }
  async function verify(file=out,digest){
    const report=read(file);
    if(!digest||report.lock!==digest)throw Error('需要原始锁图摘要');
    const computed=await score(read(publicFile),report.reveal,report.locked,digest);
    if(hash(computed)!==hash(report))throw Error('公开成绩与复算不一致');
    return {verified:true,sha256:hash(report),entries:report.results.length};
  }
  return {seal,status,lock,grade,verify};
}
module.exports={operator,draw,cases,receipt,check,hash};
async function main([mode,...args]){
  const op=operator();
  if(mode==='seal'&&!args.length)return op.seal();
  if(mode==='status'&&!args.length)return op.status();
  if(mode==='lock'&&args.length)return op.lock(args.map(s=>{
    const i=s.indexOf('=');
    if(i<1)throw Error('每份投稿请提供 席名=投稿文件');
    const file=s.slice(i+1);
    if(fs.statSync(file).size>120000)throw Error('投稿超过 120000 字节');
    return {name:s.slice(0,i),entry:fs.readFileSync(file,'utf8')};
  }));
  if(mode==='grade'&&args.length===1)return op.grade(args[0]);
  if(mode==='verify'&&args.length>=1&&args.length<=2)return op.verify(args[1],args[0]);
  throw Error('host.cjs seal | status | lock A=entry.json ... | grade 锁图摘要 | verify 锁图摘要 [成绩文件]');
}
if(require.main===module)main(process.argv.slice(2)).then(r=>console.log(JSON.stringify(r,null,2)))
  .catch(e=>{console.error(e.message);process.exitCode=1});
