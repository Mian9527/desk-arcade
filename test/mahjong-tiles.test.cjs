'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const window={Mahjong:require('../release/public/mahjong/rules.js')};
const source=fs.readFileSync(require.resolve('../release/public/mahjong/tiles.js'),'utf8');
vm.runInNewContext(source,{window});
const {tile}=window.MJTiles;
test('麻将馆 · 各桌按牌名共用四川牌面，六筒上二绿下四红，七筒上三斜排',()=>{
  const {face}=window.MJTiles;
  for(const [i,suit] of [...'万筒条'].entries())for(let n=1;n<=9;n++){
    const img=face(n+suit);
    assert.ok(img.startsWith('<svg')&&tile(i*9+n-1).includes(img));
    assert.equal(img,face('一二三四五六七八九'[n-1]+suit));
    if(i===2)assert.equal(img,face(n+'索'));
  }
  const pips=n=>[...face(n+'筒').matchAll(/class="pip" transform="translate\((\d+) (\d+)\)[^"]*" fill="([^"]+)"/g)].map(m=>[+m[1],+m[2],m[3]]);
  const g='#24582e',r='#bd1c25';
  assert.deepEqual(pips(6),[[17,13,g],[31,13,g],[17,35,r],[31,35,r],[17,49,r],[31,49,r]]);
  assert.deepEqual(pips(7),[[12,12,g],[24,17,g],[36,22,g],[17,36,r],[31,36,r],[17,50,r],[31,50,r]]);
  assert.equal(face('红中'),face('中'));
  assert.equal(new Set([...'东南西北中发白春夏秋冬梅兰竹菊'].map(face)).size,15);
});
test('麻将馆 · 风牌、箭牌、四季和四君子花牌使用同一套确认字图',()=>{
  const {face}=window.MJTiles;
  assert.equal(face('红中'),face('中'));
  assert.match(face('中'),/fill-rule="evenodd"/);
  for(const [short,long] of Object.entries({东:'东风',南:'南风',西:'西风',北:'北风',发:'发财',白:'白板'})){
    assert.equal(face(short),face(long));
  }
  for(const name of '春夏秋冬'){
    assert.match(face(name),new RegExp('fill="#bd1c25"[^>]*>'+name+'<'));
    assert.match(face(name),/#15472b|#1a542e/);
    assert.match(face(name),/#fff6dc/);
  }
  for(const name of '梅兰竹菊'){
    assert.match(face(name),new RegExp('fill="#20457b"[^>]*>'+name+'<'));
    assert.match(face(name),/#15472b|#1a542e/);
  }
  const drawings=[...'春夏秋冬梅兰竹菊'].map(k=>face(k).replace(/<text.*?<\/text>/,''));
  assert.equal(new Set(drawings).size,8);
});

const rods=n=>[...tile(17+n).matchAll(/class="bamboo" transform="translate\((\d+) (\d+)\)/g)].map(m=>[+m[1],+m[2]]);
test('四川麻将牌面 · 每张牌有独立名称和图案，条子笔画数与点数一致',()=>{
  const all=Array.from({length:28},(_,i)=>tile(i));
  assert.equal(new Set(all.map(s=>s.slice(s.indexOf('<svg')))).size,28);
  assert.equal(new Set(all.map(s=>s.match(/title="(.+?)"/)[1])).size,28);
  for(let n=2;n<=9;n++)assert.equal(rods(n).length,n);
});
test('四川麻将牌面 · 实物牌的四条和六条分两排，八条上下镜像',()=>{
  for(const n of [4,6]){
    const xy=rods(n),ys=[...new Set(xy.map(p=>p[1]))];
    assert.equal(ys.length,2);
    assert.ok(ys[1]-ys[0]>=22);
    assert.equal(new Set(xy.map(p=>p[0])).size,n/2);
    for(const y of ys)assert.equal(xy.filter(p=>p[1]===y).length,n/2);
  }
  const slopes=[...tile(25).matchAll(/rotate\((-?\d+)\)/g)].map(m=>Math.sign(+m[1]));
  assert.deepEqual(slopes,[0,1,-1,0,0,-1,1,0]);
});
test('四川麻将牌面 · 一筒花心，二至九筒按点数排列，牌面可读',()=>{
  for(let i=0;i<28;i++)assert.ok(tile(i).includes('aria-label="'+window.Mahjong.name(i)+'"'));
  for(let n=2;n<=9;n++)assert.equal((tile(8+n).match(/class="pip"/g)||[]).length,n);
  assert.equal((tile(9).match(/rotate\(/g)||[]).length,18);
});
const tableSource=fs.readFileSync(require.resolve('../release/public/mahjong/table.js'),'utf8');
vm.runInNewContext(tableSource,{window});
const {visibleWaits,winCall}=window.MJTable;
function table(){
  const players=['我','上家','对家','<下家>'].map(name=>({name,face:0,hand:[],river:[],won:[],melds:[],lack:2,hu:0}));
  const p=players[0];
  p.hand=[12,16,24,25,36,37,38,44,45,46];
  p.melds=[{kind:'peng',t:7}];
  return {players,phase:'play',mode:'battle',red:false,log:[]};
}
test('四川麻将听牌 · 双面听按牌分别显示可见剩余张数和基础倍率，摸牌和选牌预览不改手牌',()=>{
  const g=table(),p=g.players[0];
  g.players[1].river=[8,9];g.players[2].river=[20];
  const html=visibleWaits(g,p,[]);
  assert.match(html,/三万 · 平胡 · 1 倍 · 剩 2 张/);
  assert.match(html,/六万 · 平胡 · 1 倍 · 剩 3 张/);
  p.hand.push(72);p.drawn=72;
  assert.equal(visibleWaits(g,p,[]),html);
  assert.equal(visibleWaits(g,p,[72]),html);
  assert.equal(visibleWaits(g,p,[12]),'');
  assert.equal(p.hand.length,11);
  p.hu=1;
  assert.equal(visibleWaits(g,p,[]),'');
  g.mode='flow';
  assert.equal(visibleWaits(g,p,[]),html);
});
test('四川麻将听牌 · 可胡最后一张时保留牌面，抢杠和自摸采用实际倍率',()=>{
  const g=table(),p=g.players[0];
  g.players[2].river=[8,9,10,11];g.phase='react';g.offer={t:2};
  g.actions={hu:{points:2,labels:['平胡','海底炮']}};
  assert.match(visibleWaits(g,p,[]),/三万 · 平胡、海底炮 · 2 倍 · 剩 0 张/);
  g.actions=null;
  assert.doesNotMatch(visibleWaits(g,p,[]),/三万/);
  g.players[2].river=[];g.players[2].melds=[{kind:'peng',t:2}];
  g.offer={t:2,from:2,rob:true};g.actions={hu:{points:2,labels:['平胡','抢杠胡']}};
  assert.match(visibleWaits(g,p,[]),/三万 · 平胡、抢杠胡 · 2 倍 · 剩 0 张/);
  g.phase='play';g.offer=null;g.actions.hu.labels=['平胡','自摸'];p.drawn=21;p.hand.push(21);
  assert.match(visibleWaits(g,p,[]),/六万 · 平胡、自摸 · 2 倍 · 剩 3 张/);
});
test('四川麻将胡牌提示 · 自摸展示总分，一炮多响逐人列出，结算附加事件不覆盖胡牌',()=>{
  const g=table();
  const hu=(seat,points)=>({hu:true,t:5,seat,points,kind:'点炮胡',delta:[-points,points,points,points]});
  g.last={kind:'self',seat:1,t:5};
  g.log=[{...hu(1,2),kind:'自摸',delta:[-2,6,-2,-2]}];
  assert.match(winCall(g),/六万.*自摸.*上家.*\+6 分/);
  g.last={kind:'hu',seat:0,id:20,winners:[2,3]};
  g.log.push(hu(2,4),hu(3,8),{kind:'查大叫'});
  assert.match(winCall(g),/一炮双响.*对家.*\+4 分.*&lt;下家&gt;.*\+8 分/);
  assert.doesNotMatch(winCall(g),/上家|<下家>/);
  g.last={kind:'discard',seat:2,id:24};
  assert.equal(winCall(g),'');
});
