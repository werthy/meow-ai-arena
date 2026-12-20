'use strict';
// Only these sources cross the organizer / player boundary. No directory glob.
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const root=path.join(__dirname,'../..'),dist=path.join(root,'.local/dist');
const sha=data=>createHash('sha256').update(data).digest('hex');
const read=name=>fs.readFileSync(path.join(root,name),'utf8').replace(/\r\n/g,'\n');
const sources=[
  'core/joints.js','core/blueprint.js','core/kit.js','core/forces.js','core/fields.js',
  'core/belts.js','core/engine.js','core/prices.js','worlds/bay/land.js',
  'challenges/mill/stage.js','challenges/mill/control.js',
  'challenges/forest/site.js','challenges/forest/run.js',
  'rounds/forest/lab.js','rounds/forest/cli.cjs'
];
const launcher=`'use strict';
const api=require('./contraptions/rounds/forest/cli.cjs');
module.exports=api;
if(require.main===module)api.main(process.argv.slice(2),__dirname).catch(e=>{
  console.error(e.message);
  process.exitCode=1;
});
`;
const marker='<!-- ORGANIZER -->';
function html(demo=false){
  const page=require('../../pack.cjs').bay('rounds/forest').replace(/\r\n/g,'\n');
  if(page.split(marker).length!==2)throw Error('试车台模板缺少预留位置');
  const code=demo?['calibration.js','demo.js'].map(f=>read('rounds/forest/'+f)).join('\n'):'';
  if(/<\/script/i.test(code))throw Error('样机不能内联');
  return page.replace(marker,()=>demo?'<script>'+code+'</script>':'');
}
function manifest(files){
  return [...files].map(([file,data])=>sha(data)+'  '+file+'\n').join('');
}
function runtime(){
  const files=new Map(sources.map(name=>['contraptions/'+name,read(name)]));
  for(const name of ['kit.min.js','APACHE-2.0','THREE-LICENSE'])
    files.set('shared/physics/'+name,read('../shared/physics/'+name));
  files.set('RULES.md',read('challenges/forest/RULES.md'));
  return files;
}
const judgeHash=()=>sha(manifest(runtime()));
function bundle(){
  const files=runtime();
  files.set('LICENSE',read('../../LICENSE'));
  files.set('WORKSHOP.md',read('rounds/forest/WORKSHOP.md'));
  files.set('START.md',read('rounds/forest/START.md')
    .replace('(../../challenges/forest/RULES.md)','(RULES.md)').replace('(index.html)','(try.html)'));
  files.set('sim.cjs',launcher);
  files.set('try.html',html());
  files.set('SHA256SUMS',manifest(files));
  return files;
}
// Only the organizer needs Python to build an archive. The player needs Node
// or a browser. Feed the zip writer the allowlist in memory, never a directory.
function compress(files){
  const proc=spawnSync('python',['-I','-B','-c',`
import io, json, sys, zipfile
out = io.BytesIO()
with zipfile.ZipFile(out, 'w') as z:
    for name, data in json.loads(sys.stdin.buffer.read()):
        info = zipfile.ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        z.writestr(info, data.encode("utf-8"), compress_type=zipfile.ZIP_DEFLATED)
sys.stdout.buffer.write(out.getvalue())
`],{input:Buffer.from(JSON.stringify([...files])),windowsHide:true,maxBuffer:32*1024*1024});
  if(proc.error)throw proc.error;
  if(proc.status!==0)throw Error(proc.stderr.toString());
  return proc.stdout;
}
function install(parent=dist){
  const files=bundle(),digest=sha(files.get('SHA256SUMS'));
  const dir=path.join(parent,'forest-kit-'+digest.slice(0,12)),zip=dir+'.zip';
  const assertPristine=()=>{throw Error('发放目录或压缩包已变化，请保留原件并换一个输出位置 '+dir)};
  if(fs.existsSync(dir)){
    if(!fs.lstatSync(dir).isDirectory())assertPristine();
    const expected=new Set(files.keys());
    function check(where){
      for(const e of fs.readdirSync(where,{withFileTypes:true})){
        const file=path.join(where,e.name),name=path.relative(dir,file).split(path.sep).join('/');
        if(e.isDirectory()&&[...files.keys()].some(key=>key.startsWith(name+'/')))check(file);
        else if(!e.isFile()||!expected.delete(name)||!fs.readFileSync(file).equals(Buffer.from(files.get(name))))assertPristine();
      }
    }
    check(dir);
    if(expected.size)assertPristine();
  }else{
    for(const [name,data] of files){
      const file=path.join(dir,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,data,{flag:'wx'});
    }
  }
  const archive=compress(files);
  if(fs.existsSync(zip)){
    if(!fs.lstatSync(zip).isFile()||!archive.equals(fs.readFileSync(zip)))assertPristine();
  }else fs.writeFileSync(zip,archive,{flag:'wx'});
  return {dir,zip,digest,zipHash:sha(archive)};
}
function publish(parent=dist){
  const release=install(parent),page=path.join(parent,'forest.html');
  fs.writeFileSync(page,html(true));
  return {...release,page};
}
module.exports={root,dist,sha,judgeHash,bundle,install,publish,html};
if(require.main===module)console.log(publish());
