'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),{createHash}=require('node:crypto');
const {roomFace}=require('../release/online-utils.cjs');
test('头像库的 135 个位置与联机编号一一对应',()=>{
  const window={};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/portraits.js'),'utf8'),{window});
  const lib=window.ArcadePortraits,styles=new Set(),images=new Set();
  for(let i=0;i<135;i++){
    assert.ok(lib.valid(i));
    assert.equal(roomFace(i,3),i);
    styles.add(lib.style(i));
    const file=lib.style(i).match(/url\(([^)]+)\)/)[1];
    assert.equal(file,'/art/avatars-'+(1+Math.floor(i/9))+'.webp');
    if(i%9===0)images.add(createHash('sha256').update(fs.readFileSync(__dirname+'/../release/public'+file)).digest('hex'));
  }
  assert.equal(styles.size,135);
  assert.equal(images.size,15);
  for(const invalid of [-1,135,3.4,'1',null]){
    assert.equal(lib.valid(invalid),false);
    assert.equal(roomFace(invalid,3),3);
  }
});
for(const dir of ['','auction/'])test((dir?'开仓':'擂台')+'头像绑定、重连与独立角色编号',t=>{
  const {Tables}=require('../release/'+dir+'table.cjs');
  const tables=new Tables(':memory:');
  t.after(()=>tables.close());
  let profile;
  const ws={readyState:1,send(data){const m=JSON.parse(data);if(m.type==='user')profile=m}};
  const send=(op,data)=>tables.message(ws,{op,...data});
  send('hello');
  send('portrait',{portrait:134});
  send('bind',{name:'玩家小夏',face:2});
  // The account key identifies the saved profile. The arena link only restores a live seat.
  const {key,link}=profile;
  assert.ok(key&&(dir||link&&link!==key));
  const lookup=()=>tables.accounts.account.get(createHash('sha256').update(key).digest('hex'));
  assert.equal(lookup().portrait,134);
  assert.throws(()=>send('portrait',{portrait:135}));
  send('portrait',{portrait:0});
  assert.equal(lookup().portrait,0);
  assert.equal(lookup().face,2);
  assert.ok(tables.users.delete(link||key));
  delete ws.user;
  send('hello',{key});
  assert.equal(ws.user.portrait,0);
  assert.equal(profile.portrait,0);
  assert.equal(profile.face,2);
});
