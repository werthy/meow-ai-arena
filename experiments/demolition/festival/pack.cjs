'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const files=['../tour/engine.js','scenes.js','simulate.js','referee.js','practice.json','practice.cjs','RULES.md',
  ...['world.js','contract.js','kit.min.js','APACHE-2.0','THREE-LICENSE'].map(n=>'../street3d/'+n)];
function hash(data){
  return crypto.createHash('sha256').update(data.replaceAll('\r\n','\n')).digest('hex');
}
function manifest(hidden,seat){
  const entries=files.map(f=>{
    const name=path.basename(f);
    return [name,hash(fs.readFileSync(seat?path.join(seat,name):path.join(__dirname,f),'utf8'))];
  });
  return {pack:Object.fromEntries(entries),hidden:hash(JSON.stringify(hidden))};
}
if(require.main===module){
  const freeze=require('./freeze.json');
  for(const name of ['A','B','C']){
    const seat=path.join(__dirname,'../.local/round3',name);
    fs.mkdirSync(seat,{recursive:true});
    for(const file of files)fs.copyFileSync(path.join(__dirname,file),path.join(seat,path.basename(file)),fs.constants.COPYFILE_EXCL);
    require('node:assert/strict').deepEqual(manifest([],seat).pack,freeze.pack);
  }
}
module.exports={manifest,hash};
