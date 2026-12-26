'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const engine=require('../release/public/qianfen/engine.js');
const {qianfen}=require('../release/online-cards.cjs');
const {frame,view}=require('../release/online-room.cjs');

// The leader on points may be tied and need not be the first player out.
// Use the actual deal, decisions, ranking and projections at every seat.
for(const [mode,seed,scores,winner] of [
  ['quick',57,[100,100,0],0],
  ['quick',108,[70,60,70],2],
  ['river',74,[-140,220,220],2],
  ['lake',88,[60,120,120],2]
]){
  test('千分联机 · '+mode+' 种子 '+seed+' 最高分并列按出完次序决胜',t=>{
    const start=engine.start;
    t.mock.method(engine,'start',(table,target)=>start(table,target,seed));
    const local=start(mode,0,seed);
    const game={driver:qianfen.create({mode},3,2),step:0};
    frame(game);
    while(local.phase==='play'){
      assert.equal(game.phase,'play');
      assert.equal(game.turn,local.turn);
      engine.act(local,engine.choose(engine.view(local)));
      game.frame.auto();
      game.step++;
      frame(game);
    }
    assert.deepEqual(local.scores,scores);
    assert.equal(local.history.at(-1).standings[0],winner);
    assert.equal(game.phase,'end');
    assert.equal(game.winner,winner);
    for(let i=0;i<3;i++){
      const result=view(game,i);
      assert.deepEqual(result.scores,scores);
      assert.equal(result.finish,(winner+1)+' 号位 获胜');
      assert.deepEqual(result.showdown.map(h=>h.length),local.hands.map(h=>h.length));
    }
  });
}
