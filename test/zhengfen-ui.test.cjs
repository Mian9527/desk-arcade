'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const E=require('../release/public/zhengfen/engine.js');

test('争分座位只计已收墩分，分赛累计另列，本墩未收不入账',()=>{
  const s=E.newGame({seed:1,target:500});
  while(s.phase==='play' && (!s.taken.some(E.sum)||!E.sum(s.pot))){
    assert.ok(E.play(s,E.decide(E.view(s))));
  }
  assert.equal(s.phase,'play');
  const match=E.save(s);
  let readTable;
  const page={
    Zhengfen:E,ArcadeTable:{watch:read=>{readTable=read;}},
    document:{getElementById:()=>({}),body:{dataset:{}},addEventListener(){}},
    localStorage:{getItem:key=>key==='zhengfen.match.v1'?JSON.stringify({humans:1,match}):null},
    addEventListener(){},clearTimeout
  };
  page.window=page;
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/zhengfen/game.js'),'utf8'),page);
  const table=readTable();
  assert.deepEqual(table.scores,s.taken.map(E.sum));
  assert.notDeepEqual(table.scores,s.totals);
  assert.equal(table.scoreUnit,'分');
  assert.equal(table.info(0),'累计 0 分');
});

test('同屏交接和暂停返回需确认，取消不翻牌，选桌和正常牌桌交回原流程',()=>{
  const match=E.save(E.newGame({seed:1}));
  let click,exit;
  const link={href:'./'};
  const app={querySelectorAll:()=>[],querySelector:()=>({})};
  const sheet={dataset:{},querySelector:()=>({}),contains:()=>true,
    showModal(){this.open=true},close(){this.open=false}};
  const document={body:{dataset:{}},getElementById:id=>({app,sheet}[id]||{}),
    querySelector:()=>link,addEventListener(type,fn){if(type==='click')click=fn}};
  const page={document,Zhengfen:E,SeatCard:()=>'',addEventListener(){},clearTimeout,
    location:{assign(url){exit=url}},
    localStorage:{getItem:key=>key==='zhengfen.match.v1'?JSON.stringify({humans:2,match}):null}};
  page.window=page;
  vm.runInNewContext(fs.readFileSync(require.resolve('../release/public/zhengfen/game.js'),'utf8'),page);
  const press=act=>click({button:0,target:{closest:sel=>sel.startsWith('button')?{dataset:{act}}:null}});
  function back(expected){
    let blocked=false;
    click({button:0,target:{closest:sel=>sel.startsWith('header')?link:null},preventDefault(){blocked=true}});
    assert.equal(blocked,expected);
    assert.equal(!!sheet.open,expected);
  }
  back(false);
  press('resume');
  back(true);
  press('close');
  assert.match(app.innerHTML,/请交给玩家一/);
  assert.doesNotMatch(app.innerHTML,/data-act="card"/);
  press('show');
  back(false);
  press('pause');
  back(true);
  press('close');
  assert.match(app.innerHTML,/继续游戏/);
  assert.doesNotMatch(app.innerHTML,/data-act="card"/);
  assert.equal(exit,undefined);
  back(true);
  press('leave');
  assert.equal(exit,'./');
});
