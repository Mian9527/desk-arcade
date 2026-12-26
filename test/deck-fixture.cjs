'use strict';
// The web server loads the same two scripts before each controller.
// Supply an isolated document.currentScript for the game-specific label adapter.
const fs=require('node:fs');
const vm=require('node:vm');
const source=name=>fs.readFileSync(require.resolve('../release/public/'+name),'utf8');
const Gdy=require('../release/public/gdy/rules.js');
const Cards=vm.runInNewContext(source('gdy/cards.js')+'\nCards',{Gdy});
const adapter=source('seat-plays.js');
module.exports=(game,window)=>{
  const document={currentScript:{dataset:{game}},documentElement:{dataset:{}}};
  vm.runInNewContext(adapter,{Cards,window,document});
  return Cards;
};
