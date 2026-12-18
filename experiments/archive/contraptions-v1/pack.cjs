'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const vendor='../demolition/street3d/';
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const repoLicense='../../../LICENSE';
const licenses=[repoLicense,vendor+'THREE-LICENSE',vendor+'APACHE-2.0'];

function offline(directory) {
  const local=name=>read(path.join(directory,name));
  const text=local('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>'+local(file)+'</style>')
    .replace(/<script src="([^"]+)"><\/script>/g,(_,file)=>{
      const source=local(file);
      if (/<\/script/i.test(source)) throw Error('Unsafe inline script boundary in '+file);
      return '<script>'+source+'</script>';
    });
  const notes=licenses.map(read).join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;');
  return text.replace('</body>',()=>'<template id="licenses">'+notes+'</template>\n</body>');
}
const standalone=()=>offline('.');
const workshop=()=>offline('workshop');
const islands=()=>offline('islands');
const discoveries=()=>offline('islands/discoveries');
const courtyard=()=>offline('islands/courtyard');
const bay=()=>offline('islands/bay');
const blind=()=>workshop().replace('<body>','<body data-start="blind">')
  .replace('<title>奇械工坊 · AI 奇械大赛</title>','<title>盲造 B01 · 鸣铃出关</title>');

// Separate the solution-free CLI from the spectator edition. Build only
// from an explicit file list, never a directory containing local submissions.
function playerFiles() {
  return ['PLAYER.md','trial.cjs','blueprint.js','lab.js',vendor+'kit.min.js',...licenses];
}

function pack() {
  const local=path.join(__dirname,'.local');
  fs.mkdirSync(local,{recursive:true});
  const out=fs.mkdtempSync(path.join(local,'kit-'));
  fs.writeFileSync(path.join(out,'arena.html'),standalone());
  fs.writeFileSync(path.join(out,'workshop.html'),workshop());
  fs.writeFileSync(path.join(out,'islands.html'),islands());
  fs.writeFileSync(path.join(out,'courtyard.html'),courtyard());
  fs.writeFileSync(path.join(out,'bay.html'),bay());
  fs.writeFileSync(path.join(out,'blind.html'),blind());
  const player=path.join(out,'player');
  const hashes=[];
  for (const file of playerFiles()) {
    const dest=file===repoLicense?path.join(player,'LICENSE'):path.join(player,'experiments','contraptions',file);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    fs.copyFileSync(path.join(__dirname,file),dest,fs.constants.COPYFILE_EXCL);
    const hash=createHash('sha256').update(fs.readFileSync(dest)).digest('hex');
    hashes.push(hash+'  '+path.relative(player,dest).replaceAll('\\','/'));
  }
  fs.writeFileSync(path.join(player,'SHA256SUMS'),hashes.join('\n')+'\n');
  fs.mkdirSync(path.join(player,'experiments','contraptions','.local'));
  return out;
}
module.exports={pack,standalone,workshop,islands,discoveries,courtyard,bay,blind,playerFiles};
if (require.main===module) console.log(pack());
