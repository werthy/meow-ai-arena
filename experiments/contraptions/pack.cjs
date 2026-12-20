'use strict';
// Build the editable spectator page from its explicit file:// dependencies.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const dist = path.join(__dirname, '.local', 'dist');

function bay(folder = '.') {
  const asset = file => read(path.join(folder, file));
  const licenses = ['../../LICENSE', '../shared/physics/THREE-LICENSE', '../shared/physics/APACHE-2.0']
    .map(read).join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return asset('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>' + asset(file) + '</style>')
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
      const code = asset(file);
      if (/<\/script/i.test(code)) throw Error('无法内联脚本 ' + file);
      return '<script>' + code + '</script>';
    })
    .replace('</body>', () => '<template id="licenses">' + licenses + '</template>\n</body>');
}

// Keep the same relative imports in the standalone practice kit. Never include a
// directory recursively: examples, experiments and local submissions stay out.
function player(parent = dist) {
  const files = new Map([
    ['LICENSE', '../../LICENSE'],
    ['PLAYER.md', 'challenges/mill/PLAYER.md']
  ]);
  for (const file of ['kit.min.js', 'APACHE-2.0', 'THREE-LICENSE']) {
    files.set('shared/physics/' + file, '../shared/physics/' + file);
  }
  for (const file of [
    'core/joints.js', 'core/blueprint.js', 'core/kit.js', 'core/forces.js',
    'core/fields.js', 'core/belts.js', 'core/engine.js', 'worlds/bay/land.js',
    'challenges/mill/stage.js', 'challenges/mill/control.js',
    'challenges/mill/submission.js', 'challenges/mill/judge.cjs'
  ]) files.set('contraptions/' + file, file);

  const sha = bytes => createHash('sha256').update(bytes).digest('hex');
  const sources = [...files].map(([name, file]) => [name, fs.readFileSync(path.join(__dirname, file))]);
  const manifest = sources.map(([name, bytes]) => sha(bytes) + '  ' + name + '\n').join('');
  sources.push(['SHA256SUMS', Buffer.from(manifest)]);
  const out = path.join(parent, 'mill-player-' + sha(manifest).slice(0, 12));
  if (fs.existsSync(out)) {
    // Reuse only a pristine kit. Never overwrite or redistribute extra files.
    const expected = new Map(sources);
    for (const [name] of sources) {
      for (let dir = path.posix.dirname(name); dir !== '.'; dir = path.posix.dirname(dir)) {
        expected.set(dir, null);
      }
    }
    const valid = fs.lstatSync(out).isDirectory() && fs.readdirSync(out, {recursive:true, withFileTypes:true}).every(e => {
      const file = path.join(e.parentPath, e.name);
      const key = path.relative(out, file).split(path.sep).join('/');
      const bytes = expected.get(key);
      if (!expected.delete(key)) return false;
      return bytes === null ? e.isDirectory() : e.isFile() && fs.readFileSync(file).equals(bytes);
    });
    if (!valid || expected.size) {
      throw Error('试跑包已变化，请先另存该目录再打包：' + out);
    }
    return out;
  }
  for (const [name, bytes] of sources) {
    const dest = path.join(out, name);
    fs.mkdirSync(path.dirname(dest), {recursive:true});
    fs.writeFileSync(dest, bytes, {flag:'wx'});
  }
  return out;
}

function spectator(round) {
  const html = bay(round ? 'rounds/' + round : '.');
  const file = path.join(dist, (round || 'bay') + '.html');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, html);
  return file;
}

module.exports = {bay, player};

if (require.main === module) {
  if (process.argv.length === 2) console.log(spectator());
  else if (process.argv.length === 3 && process.argv[2] === '--player') console.log(player());
  else if (process.argv.length === 3 && process.argv[2] === '--round') console.log(spectator('songwan'));
  else if (process.argv.length === 3 && process.argv[2] === '--workshop') console.log(spectator('workshop'));
  else if (process.argv.length === 3 && process.argv[2] === '--contracts') console.log(spectator('contracts'));
  else if (process.argv.length === 3 && process.argv[2] === '--forest') console.log(require('./rounds/forest/kit.cjs').publish());
  else throw Error('用法：node pack.cjs [--player | --round | --workshop | --contracts | --forest]');
}
