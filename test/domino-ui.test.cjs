'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const Domino = require('../release/public/domino/engine.js');

function table() {
  const listeners = {};
  const elements = {};
  const element = id => elements[id] ||= {
    dataset:{}, setAttribute(){}, addEventListener(type, fn){ listeners[id+type]=fn; },
    showModal(){ this.open=true; }, close(){ this.open=false; },
    querySelector(){return {focus(){}};}
  };
  const document = {getElementById:element, querySelector:element, addEventListener(){}};
  const window = {Domino,addEventListener(){}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/domino/game.js'),'utf8'),{
    document,window,localStorage:{getItem(){return null;}},clearTimeout(){},setTimeout(){}
  });
  const click = key => listeners.shellclick({target:{closest:()=>({dataset:{do:key}})}});
  click('single');
  return {click, panel:element('panel'), game:element('game'), listeners};
}
test('暂停返回主菜单可取消并原样继续，确认后才离桌',()=>{
  const {click,panel,game}=table();
  const before=game.innerHTML;
  click('pause');click('menu');
  assert.equal(panel.dataset.kind,'leave');
  click('back');
  assert.equal(panel.dataset.kind,'paused');
  click('play');
  assert.equal(game.innerHTML,before);
  click('pause');click('menu');click('leave');
  assert.match(game.innerHTML,/class="poster"/);
});
test('牌桌返回上一级先拦截并允许取消',()=>{
  const {listeners,click,panel}=table();
  let prevented=false;
  listeners['header aclick']({preventDefault(){prevented=true;}});
  assert.ok(prevented);
  assert.equal(panel.dataset.kind,'exit');
  click('back');
  assert.equal(panel.open,false);
});
test('桌面开局按钮使用至少 22px 字号，保留紧凑布局',()=>{
  const css=fs.readFileSync(require.resolve('../release/public/domino/style.css'),'utf8');
  const desktop=css.match(/@media\s*\(min-width:\s*1051px\)\s*and\s*\(min-height:\s*701px\)\s*\{\s*\.launch button\s*\{\s*font-size:\s*([\d.]+)px/);
  assert.ok(Number(desktop?.[1]) >= 22);
});
