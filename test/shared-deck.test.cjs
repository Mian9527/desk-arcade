'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../release/public');
const Gdy=require('../release/public/gdy/rules.js');
const Cards=vm.runInNewContext(fs.readFileSync(path.join(root,'gdy/cards.js'),'utf8')+'\nCards',{Gdy});

test('共享扑克 · 54 张牌使用干瞪眼原字图，花色前后、中文牌名和旧接龙牌号均可转换',()=>{
  const library=new Set();
  for(let id=0;id<54;id++){
    const name=Gdy.label(id),s='♠♥♣♦'[id%4],r=Gdy.faces[Gdy.rank(id)];
    assert.equal(Cards.index(name),id,name);
    if(id<52){
      assert.equal(Cards.index(s+r),id);
      assert.equal(Cards.index(r+s),id);
      const legacy=(id%4)*13+'A23456789TJQK'.indexOf(r==='10'?'T':r);
      assert.equal(Cards.legacy(legacy),Cards.picture(name));
    }
    const html=Cards.picture(name);
    library.add(html);
    const svg=Cards.front(id).match(/<svg.*?<\/svg>/)[0];
    assert.ok(html.includes(svg),name);
    assert.equal(html.includes('court'),id>=32&&id<=43||id>=52,name);
  }
  assert.equal(library.size,54);
  assert.equal(Cards.legacy(52),Cards.back);
  assert.doesNotMatch(Cards.back,/小王|大王|<svg|data-id|[♠♥♣♦]/);
  assert.notEqual(Cards.picture('小王'),Cards.legacy(52));
  assert.equal(Cards.picture('红心10'),Cards.picture('♥10'));
  assert.equal(Cards.picture('♠3'),Cards.picture('3♠'));
  for(const invalid of ['','unknown','♠11','♠♠3','♠2<script>','♠','第四家',null,undefined]){
    assert.equal(Cards.index(invalid),-1);
    assert.equal(Cards.picture(invalid),'');
  }
});

test('共享扑克 · 只有点数时四种花色同框，不推测玩家手里的花色',()=>{
  for(const label of Gdy.faces.slice(3,16)){
    const group=Cards.picture(label);
    assert.match(group,/不分花色/);
    assert.equal((group.match(/<path /g)||[]).length,4);
    assert.equal(Cards.index(label),-1);
    assert.doesNotMatch(Cards.picture('♠'+label),/不分花色/);
  }
});

test('共享扑克 · 蓝金牌背资源只在共用样式中定义一次',()=>{
  const css=fs.readFileSync(path.join(root,'gdy/cards.css'),'utf8');
  assert.match(css,/#205480,#10294b/);
  assert.match(css,/#ffe19a33/);
  const found=fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.css')&&
    /#205480,\s*#10294b/.test(fs.readFileSync(path.join(root,f),'utf8')));
  assert.deepEqual(found.map(f=>f.replaceAll('\\','/')),['gdy/cards.css']);
});
