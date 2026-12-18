'use strict';
// Build the editable spectator page from its explicit file:// dependencies.
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');

function bay() {
  const licenses = ['../../LICENSE', '../shared/physics/THREE-LICENSE', '../shared/physics/APACHE-2.0']
    .map(read).join('\n\n').replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return read('index.html')
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>' + read(file) + '</style>')
    .replace(/<script src="([^"]+)"><\/script>/g, (_, file) => {
      const code = read(file);
      if (/<\/script/i.test(code)) throw Error('无法内联脚本 ' + file);
      return '<script>' + code + '</script>';
    })
    .replace('</body>', () => '<template id="licenses">' + licenses + '</template>\n</body>');
}

if (require.main === module) {
  const html = bay();
  const file = path.join(__dirname, '.local', 'dist', 'bay.html');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, html);
  console.log(file);
}
module.exports = {bay};
