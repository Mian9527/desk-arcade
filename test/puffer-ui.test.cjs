const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');

test('河豚吹牛局桌面单人开局按钮符合入口尺寸', () => {
  const read = name => readFileSync(join(__dirname, '../release/public/puffer', name), 'utf8');
  assert.match(read('index.html'), /<button[^>]+data-do="solo"/);
  const css = read('table.css').replace(/\s+/g, '');
  const rule = css.match(/@media\(min-width:961px\)\{#home\[data-do="solo"\]\{([^}]+)\}/);
  assert.ok(rule, '桌面入口应单独设置单人开局按钮');
  assert.match(rule[1], /min-height:58px/);
  assert.match(rule[1], /font-size:22px/);
});
