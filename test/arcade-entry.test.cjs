'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const games=require('../release/online-games.cjs'),catalog=require('../release/cabinets.cjs');
const read=name=>fs.readFileSync('release/public/'+name,'utf8');
test('联机主菜单保留单人、建房、加房和返回入口',()=>{
  const html=read('online.html');
  for(const link of ['id="nick"','?solo=1','单人开局','id="create"','id="join"','‹ 返回街机厅'])assert.ok(html.includes(link),link);
  for(const id of Object.keys(games))assert.ok(fs.existsSync('release/public/'+id+'/index.html'),id);
});
test('单机入口沿用虹彩返回样式，不注入联机面板',()=>{
  for(const id of [...catalog.filter(g=>!games[g.id]).map(g=>g.id),'relay','fog']){
    const html=read(id+'/index.html');
    assert.ok(html.includes('hall-return.css')&&html.includes('‹ 返回街机厅'),id);
    assert.ok(!html.includes('launch-panel.js'),id);
  }
});
test('自有房间协议统一操作入口',()=>{
  for(const id of ['echo','office','cart','parcel']){
    assert.match(read(id+'/index.html'),/launch-panel.js/);
    assert.match(read(id+'/app.js'),/ArcadeLaunchPanel/);
  }
});
