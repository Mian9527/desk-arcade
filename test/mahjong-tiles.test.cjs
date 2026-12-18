'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const window={Mahjong:require('../release/public/mahjong/rules.js')};
const source=fs.readFileSync(require.resolve('../release/public/mahjong/tiles.js'),'utf8');
vm.runInNewContext(source,{window});
const {tile}=window.MJTiles;
const rods=n=>[...tile(17+n).matchAll(/class="bamboo" transform="translate\((\d+) (\d+)\)/g)].map(m=>[+m[1],+m[2]]);
test('四川麻将牌面 · 每张牌有独立名称和图案，条子竹节数与点数一致',()=>{
  const all=Array.from({length:28},(_,i)=>tile(i));
  assert.equal(new Set(all.map(s=>s.slice(s.indexOf('<svg')))).size,28);
  assert.equal(new Set(all.map(s=>s.match(/title="(.+?)"/)[1])).size,28);
  for(let n=2;n<=9;n++)assert.equal(rods(n).length,n);
});
test('四川麻将牌面 · 六条始终为两列三排，四条两列两排',()=>{
  for(const n of [4,6]){
    const xy=rods(n);
    assert.equal(new Set(xy.map(p=>p[0])).size,2);
    const ys=[...new Set(xy.map(p=>p[1]))];
    assert.equal(ys.length,n/2);
    for(const y of ys)assert.equal(xy.filter(p=>p[1]===y).length,2);
    if(n===6)assert.ok(ys[1]-ys[0]>=20&&ys[2]-ys[1]>=20);
  }
});
