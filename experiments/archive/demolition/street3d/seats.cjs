'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const files=['RULES.md','try.cjs','kit.min.js','world.js','contract.js','APACHE-2.0','THREE-LICENSE'];
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const manifest=dir=>Object.fromEntries(files.map(f=>[f,hash(path.join(dir,f))]));
const root=path.resolve(__dirname,'../.local');
function prepare(round){
  if(!/^round[0-9]+$/.test(round))throw Error('expected round number');
  fs.mkdirSync(root,{recursive:true});
  const dest=path.join(root,round);
  fs.mkdirSync(dest);
  for(const seat of ['A','B','C']){
    const dir=path.join(dest,seat);fs.mkdirSync(dir);
    for(const f of files)fs.copyFileSync(path.join(__dirname,f),path.join(dir,f));
    fs.writeFileSync(path.join(dir,'SEAT'),seat);
  }
  fs.writeFileSync(path.join(dest,'manifest.json'),JSON.stringify(manifest(__dirname),null,2));
}
if(require.main===module)prepare(process.argv[2]);
module.exports={manifest,root};
