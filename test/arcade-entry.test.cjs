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
test('单人二级页只回到游戏主菜单，不再显示浮动联机入口',()=>{
  const solo=read('solo.js');
  assert.ok(!solo.includes('arcade-online'));
  assert.ok(!read('guide.css').includes('a.arcade-online'));
  assert.ok(!solo.includes('multiplayer.hidden=false'));
  assert.match(solo,/返回上一级/);
  assert.match(read('dungeon/index.html'),/href="\.\/"[^>]*>‹ 返回上一级/);
  assert.ok(!read('dungeon/index.html').includes('?online=1'));
});
test('大厅返回保留分类、玩法、地区、搜索和页码，且不覆盖显式入口',()=>{
  const vm=require('node:vm'),src=read('hall.js');
  const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
  const code=part('function hallState()', 'function apply(')+part('function syncRoute()', 'function fromHash(')+part('function restoreHall()', "window.addEventListener('hashchange'");
  const saved={view:'regional',kind:'tiles',region:'华北',search:'河北',page:2};
  const entries=new Map([['arcade.hall.return',JSON.stringify(saved)]]);
  const context={
    sections:[{dataset:{view:'regional'}}],filters:[{dataset:{filter:'tiles'}}],
    search:{value:''},regions:{'华北':[]},location:{pathname:'/',search:'',hash:''},
    sessionStorage:{getItem:k=>entries.get(k),removeItem:k=>entries.delete(k)},
    history:{state:null,replaceState(state,_,path){this.state=state;this.path=path}},
    inTiles:()=>context.view==='regional'&&context.kind==='tiles',
    apply:n=>{context.page=n},fromHash:()=>{context.fallback=true}
  };
  vm.runInNewContext(code+'restoreHall();',context);
  assert.deepEqual({...context.history.state},saved);
  assert.equal(context.history.path,'/#regional/tiles');
  assert.equal(entries.size,0);
  entries.set('arcade.hall.return',JSON.stringify(saved));
  context.history.state=null;
  context.location.hash='#classics';
  vm.runInNewContext('restoreHall()',context);
  assert.equal(context.fallback,true);
});
test('碰碰擂台和开仓大吉主菜单只保留开局面板里的昵称按钮',()=>{
  for(const id of ['arena','auction']){
    const home=read(id+'/app.js').split('function home(){')[1].split('\n}')[0];
    assert.equal(home.match(/button\('profile',/g)?.length,1,id);
    assert.match(home,/gdProfile/);
  }
});
