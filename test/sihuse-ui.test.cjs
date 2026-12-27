const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = name => fs.readFileSync(require.resolve('../release/public/sihuse/' + name), 'utf8');

test('统一设置面板包含入桌提示，旧封面不再占据页面高度', () => {
  const menu = read('game.js').split('<section class="welcome">')[1].split('</section>')[0];
  assert.match(menu, /class="intro"[\s\S]*class="lesson"[\s\S]*入桌三步/);
  assert.match(read('style.css'), /\.welcome\[data-launch-scene\]\s*\{\s*display:\s*contents/);
});
