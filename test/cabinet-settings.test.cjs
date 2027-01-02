'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=name=>fs.existsSync('release/public/'+name)?fs.readFileSync('release/public/'+name,'utf8'):'';
const compact=text=>text.replace(/\s+/g,'');
test('干瞪眼牌桌与入口设置共用 cabinetSettings 类',()=>{
  assert.ok(read('gdy/app.js').includes('cabinetSettings'),'gdy/app.js');
  assert.ok(read('gdy/entry.js').includes('cabinetSettings'),'gdy/entry.js');
});
test('::picker(select) 只出现在干瞪眼 settings.css',()=>{
  const sheets=['gdy.css','entry.css','entry-panel.css','settings.css'];
  const hit=sheets.filter(name=>/::\s*picker\s*\(\s*select\s*\)/.test(read('gdy/'+name)));
  assert.deepEqual(hit,['settings.css']);
});
test('设置下拉在 768×600 以上启用 base-select，并保留原生回退',()=>{
  const css=read('gdy/settings.css'),flat=compact(css);
  assert.match(flat,/@media[^{]*min-width:768px/);
  assert.match(flat,/@media[^{]*min-height:600px/);
  assert.match(css,/appearance\s*:\s*base-select/);
  assert.match(css,/@supports\s*\([^)]*appearance\s*:\s*base-select/);
  assert.match(css,/appearance\s*:\s*(?:none|auto|menulist)/);
});
