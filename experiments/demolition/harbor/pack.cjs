'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path'),assert=require('node:assert/strict');
const files=['maps.js','tools.js','ships.js','simulate.js','node.cjs','practice.cjs','RULES.md',
  '../tour/engine.js','../festival/scenes.js','../festival/referee.js',
  ...['world.js','contract.js','kit.min.js','APACHE-2.0','THREE-LICENSE'].map(f=>'../street3d/'+f)];
const hash=data=>crypto.createHash('sha256').update(data.replaceAll('\r\n','\n')).digest('hex');
const seats=['A','B','C'];
const source=f=>path.join(__dirname,f);
function manifest(hidden,dir){
  const pack={};
  for(const f of files){
    const name=path.basename(f);
    pack[name]=hash(fs.readFileSync(dir?path.join(dir,name):source(f),'utf8'));
  }
  return {pack,hidden:hash(JSON.stringify(hidden))};
}
if(require.main===module){
  const hidden=JSON.parse(fs.readFileSync(source(fs.existsSync(source('hidden.json'))?'hidden.json':'../.local/harbor/private.json'),'utf8'));
  const stamp=manifest(hidden);
  if(process.argv.includes('--freeze')){
    fs.writeFileSync(source('freeze.json'),JSON.stringify(stamp,null,2)+'\n',{flag:'wx'});
  }else{
    assert.deepEqual(stamp,require('./freeze.json'));
    if(process.argv.includes('--prepare')){
      for(const id of seats){
        const dir=source('../.local/round5/'+id);
        fs.mkdirSync(dir,{recursive:true});
        for(const f of files)fs.copyFileSync(source(f),path.join(dir,path.basename(f)),fs.constants.COPYFILE_EXCL);
        assert.deepEqual(manifest(hidden,dir),stamp);
      }
    }
  }
  console.log('Verified',files.length,'files, hidden digest',stamp.hidden);
}
module.exports={manifest,hash,seats};
