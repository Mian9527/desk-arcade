const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('公共主画生效时仅移除飞行棋前景海报，独立入口仍保留封面', () => {
  const css = fs.readFileSync(path.join(__dirname, '../release/public/feiqi/sky.css'), 'utf8');
  assert.match(css, /#menu\[data-launch-scene\]:has\(>\[data-launch-title\]:not\(\[hidden\]\)\)\s*>\s*\.poster\s*\{\s*display:\s*none\s*;?\s*\}/);
  assert.match(css, /\.poster\s*\{[^}]*feiqi-cover\.webp/);
});
