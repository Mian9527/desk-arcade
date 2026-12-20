'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {render}=require('../scripts/build-hall.cjs');
const rows=require('../release/cabinets.cjs');
const root=path.join(__dirname,'../release/public');
const read=(...names)=>fs.readFileSync(path.join(root,...names),'utf8').replace(/\r\n/g,'\n');
const html=read('index.html');

test('大厅在所有宽度默认收起聊天，展开时才为聊天预留一栏',()=>{
  assert.match(html,/<script defer src="\/chat\.js" data-collapse="all"><\/script>/);
  assert.match(html,/<div class="tools">[^]*?<button id="chatToggle"[^>]*aria-expanded="false"[^>]*>[^]*?<sup hidden><\/sup><\/button>/);
  assert.match(read('hall.css'),/main:has\(> #arcade-chat\[data-open\]\)\{display:grid/);
});

test('hall generation is current and repeatable, including the count and category tabs',()=>{
  assert.equal(render(html)===html,true,'Run node scripts/build-hall.cjs');
  const links=[...html.matchAll(/<a class="game ([a-z]+)" href="([a-z]+)\/" aria-label="([^"]+)"/g)];
  assert.equal(links.length,Number(html.match(/<small data-total>(\d+)/)?.[1]));
  assert.equal(new Set(links.map(m=>m[3])).size,links.length);
  for(const [,id,dir,title] of links)assert.equal(dir,id,title);
  const filters=new Set([...html.matchAll(/data-filter="([a-z]+)"/g)].map(m=>m[1]));
  assert.ok(html.includes('data-view="regional"'));
  for(const kind of ['boards','tokens','tiles','cards'])assert.ok(filters.has(kind),kind);
  for(const row of rows){
    assert.ok(filters.has(row.category),row.id);
    if(row.series==='regional')assert.ok(filters.has(row.family),row.id);
  }
});

test('classic game references match the hall titles and routes without duplicates',()=>{
  const sources=fs.readFileSync(path.join(__dirname,'../经典游戏-来源.md'),'utf8');
  const listed=[];
  for(const line of sources.split(/\r?\n/)){
    const game=line.match(/\[([^\]]+)\]\(release\/public\/([a-z]+)\/\)/);
    if(!game)continue;
    assert.match(line,/\]\(https?:\/\/[^\s]+\)/,game[1]+' needs a rules or history reference');
    listed.push(game[2]+'/'+game[1]);
  }
  const expected=rows.filter(g=>g.series==='classic').map(g=>g.id+'/'+g.title);
  assert.deepEqual(listed.sort(),expected.sort());
});

test('麻将选桌表、地方筛选和原有四川麻将入口保持一致',()=>{
  const guide=fs.readFileSync(path.join(__dirname,'../README.md'),'utf8')
    .split('### 麻将选桌')[1].split(/\n##+ /)[0];
  const listed=[...guide.matchAll(/^\| ([^|]+) \| [^|]+ \| `\/([a-z]+)\/` \|\r?$/gm)]
    .map(([,title,id])=>id+'/'+title);
  const tiles=rows.filter(row=>row.family==='tiles');
  assert.ok(tiles.length>0);
  assert.deepEqual(listed.sort(),tiles.map(row=>row.id+'/'+row.title).sort());
  for(const {id,series,category,keywords} of tiles){
    assert.equal(series,'regional',id);
    assert.equal(category,'table',id);
    assert.ok(keywords.trim(),id);
    assert.ok(html.includes('data-family="tiles" data-keywords="'+keywords+'"'),id);
  }
  assert.match(guide,/#regional\/tiles/);
  assert.match(html,/data-series="online">\s*<a class="game mahjong" href="mahjong\/" aria-label="四川麻将"/);
});

test('invalid catalog entries cannot shadow old games, duplicate a title or inject markup',()=>{
  const row=rows.find(g=>g.series==='regional');
  assert.ok(row);
  for(const bad of [{id:'relay'},{id:'../bad'},{id:rows[0].id},{title:rows[0].title},
    {title:'<b>'},{genre:' '},{category:'action'},{family:'other'},{keywords:'" x="y'},{keywords:''}]){
    assert.throws(()=>render(html,[rows[0],{...row,...bad}]),/检查/);
  }
  assert.throws(()=>render(html+'<!-- cabinets:end -->'),/起止/);
  assert.throws(()=>render(html.replace('<!-- cabinets:start -->','')),/起止/);
});

test('titles, dedicated test files and local worker dependencies agree with the cabinet list',()=>{
  function localScript(id,ref){
    assert.match(ref,/^[\w.-]+\.js$/,id+' '+ref);
    const source=read(id,ref);
    for(const [,dep] of source.matchAll(/(?:new\s+Worker|importScripts)\(\s*['"]([^'"]+)['"]/g)){
      assert.match(dep,/^[\w.-]+\.js$/,id);
      assert.ok(fs.statSync(path.join(root,id,dep)).isFile(),id+' '+dep);
    }
  }
  for(const {id,title} of rows){
    const entry=read(id,'index.html');
    assert.equal(entry.match(/<title>([^<]+)<\/title>/)?.[1],title,id);
    assert.ok(fs.existsSync(path.join(__dirname,id+'.test.cjs')),id);
    for(const file of fs.readdirSync(path.join(root,id)))if(file.endsWith('.js'))localScript(id,file);
  }
});
