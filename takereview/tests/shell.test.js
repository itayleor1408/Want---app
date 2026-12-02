'use strict';
const test = require('node:test'), assert = require('assert/strict'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
test('app and engine versions match', () => {
  const v = require('../package.json').version;
  const ev = fs.readFileSync(path.join(root, 'engine', 'engine.py'), 'utf8').match(/VERSION = "([^"]+)"/)[1];
  assert.equal(ev, v);
});
test('window page has no inline scripts (strict CSP)', () => {
  const html = fs.readFileSync(path.join(root, 'renderer', 'index.html'), 'utf8');
  assert.ok(!/<script>(?!\s*<\/script>)/.test(html.replace(/<script src=[^>]+><\/script>/g, '')));
  assert.ok(!/ on[a-z]+="/.test(html));
});
test('every renderer asset referenced exists', () => {
  const html = fs.readFileSync(path.join(root, 'renderer', 'index.html'), 'utf8');
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) assert.ok(fs.existsSync(path.join(root, 'renderer', m[1])), m[1]);
  const css = fs.readFileSync(path.join(root, 'renderer', 'app.css'), 'utf8');
  for (const m of css.matchAll(/url\((fonts\/[^)]+)\)/g)) assert.ok(fs.existsSync(path.join(root, 'renderer', m[1])), m[1]);
});
test('updater points at the TakeReview release feed', () => {
  const pub = require('../package.json').build.publish[0];
  assert.equal(pub.provider, 'generic'); assert.match(pub.url, /takereview-latest$/);
});
