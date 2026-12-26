'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const tables=require('../release/online-tiles.cjs');
const source=fs.readFileSync(require.resolve('../release/public/online.js'),'utf8');
const caption=vm.runInNewContext('('+source.match(/function matchCaption\(spec,m\)\{[\s\S]*?\n  \}/)[0]+')');
const room=mode=>({code:'0123',game:{},opts:{mode}});

test('地方麻将联机顶栏按本房实际桌规显示单局，含数值 0 和换桌',()=>{
  assert.match(source,/\$\('roomNumber'\)\.textContent=matchCaption\(info,m\)/);
  for(const [id,spec] of Object.entries(tables)){
    for(const [key,name] of spec.options.mode[1]){
      assert.equal(caption(spec,room(key)),'房间 0123 · '+name+' · 单局',id);
    }
  }
});

test('等待页清空顶栏，非地方桌规、未知模式不推测玩法或局数',()=>{
  const spec=tables.guima;
  assert.equal(caption(spec,{...room('gy'),game:null}),'');
  assert.equal(caption(spec,room('unknown')),'房间 0123');
  assert.equal(caption({...spec,kind:'cards'},room('gy')),'房间 0123');
  assert.equal(caption({kind:'tiles',options:{mode:['赛程',[['gy','八局']]]}},room('gy')),'房间 0123');
  assert.equal(caption(undefined,room('gy')),'房间 0123');
});
