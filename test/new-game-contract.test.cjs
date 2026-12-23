'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const rows=require('../release/cabinets.cjs');
const file=(...parts)=>path.join(__dirname,'..',...parts);
const read=(...parts)=>fs.readFileSync(file(...parts),'utf8');
const web=(...parts)=>read('release','public',...parts);
const hall=web('index.html'),readme=read('README.md');
// 清单按接入顺序追加。展示顺序由 hall.js 单独控制。
const start=rows.findIndex(row=>row.id==='minesweeper');
const additions=rows.slice(start);

test('新增游戏有统一的交付入口，README 索引和大厅数量同步',()=>{
  assert.ok(readme.includes('## 新增游戏交付清单'));
  assert.ok(readme.includes('收录 '+hall.match(/data-total>(\d+)/)[1]+' 款游戏'));
  for(const [key,title] of Object.entries({original:'原创游戏',classic:'经典游戏',regional:'新接入的地方棋牌'})){
    assert.ok(readme.includes(rows.filter(x=>x.series===key).length+' 款'+title),title);
  }
  for(const {id,title} of rows){
    assert.ok(readme.includes('['+title+'](docs/games/'+id+'.md)'),id);
    assert.ok(read('docs','games',id+'.md').includes(title),id);
  }
});

test('新批次必须排在此前上架的游戏之前，ID 不重复',()=>{
  assert.ok(start>=0);
  const newest=JSON.parse(web('hall.js').match(/const newest\s*=\s*(\[[^;]+\])/)[1]);
  assert.deepEqual([...newest].sort(),additions.map(row=>row.id).sort());
  const previous=['rainbow','hexland','minesweeper','sokoban','huarong','merge','matchthree','jigsaw','reversi','fourline','spider','freecell','zhajinhua','douniu','pingpong','breakout','snake'];
  assert.deepEqual(newest.slice(-previous.length),previous);
});

for(const {id} of additions)test(id+' 大厅缩略图、独立封面、统一菜单和对局入口',()=>{
  const src=web(id,'index.html')+'\n'+web(id,'game.js');
  for(const key of ['/arcade-new.css','/chat.js','/solo.js','id="guide"','id="home"','class="cover"','class="menu"','id="play"',id==='pawpark'?'class="track">${score}':'hud panel',id+'-cover.webp']){
    assert.ok(src.includes(key),id+' 缺少 '+key);
  }
  const bytes=type=>fs.statSync(file('release','public','art',id+'-'+type+'.webp')).size;
  assert.ok(bytes('thumb')>0 && bytes('thumb')<Math.min(64000,bytes('cover')));
  assert.ok(hall.includes('src="art/'+id+'-thumb.webp"'));
});

test('单机页不注入联机悬浮按钮，统一主入口保留建房与加入',()=>{
  assert.doesNotMatch(web('solo.js'),/arcade-online|多人联机/)
  for(const id of ['create','join'])assert.ok(web('online.html').includes('id="'+id+'"'))
  for(const {id} of rows)assert.ok(!web(id,'index.html').includes('class="arcade-online"'),id)
})
