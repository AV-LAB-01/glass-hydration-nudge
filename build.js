'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = __dirname;
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
for (const file of ['index.html', 'app.js', 'styles.css', 'manifest.json', 'sw.js', 'icon-192.png', 'icon-512.png']) {
  fs.copyFileSync(path.join(root, file), path.join(dist, file));
}
fs.writeFileSync(path.join(dist, 'demo.html'), fs.readFileSync(path.join(root, 'index.html'), 'utf8').replace('<body>', '<body data-demo>'));
console.log('Built dist/index.html and dist/demo.html');
