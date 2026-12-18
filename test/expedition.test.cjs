'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {arms}=require('../release/public/dungeon/data.js');
const {run}=require('./expedition.cjs');
test('all 30 starting weapons can clear ten floors and all seven optional routes at normal stats with frequent reloads',()=>{
  for(const w of arms){
    const g=run(w.id,319271923);
    assert.equal(g.phase,'won',w.id);
    assert.equal(g.trials,3,w.id);assert.equal(g.quests,7,w.id);assert.equal(g.bosses,2,w.id);
    assert.ok(g.casts>0&&g.checks>=25,w.id);
  }
});
