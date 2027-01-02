'use strict';
(()=>{
 const id=document.body.dataset.game,game=TathamGames[id];
 const labels={easy:'入门',normal:'标准',hard:'挑战',start:'开局',pointer:'棋盘操作',key:'键盘操作',undo:'撤销',redo:'重做',solve:'查看答案',abandon:'结束本局',won:'独立完成',assisted:'已查看答案',abandoned:'中途结束',playing:'进行中'};
 let api,base,seed;
 window.TathamReady=engine=>{api=engine};
 window.seatScreen={
  ready:()=>!!api,init(){},at(){},
  receive(ms,f){
   if(seed!==f.seed){
    api.newGame(game.levels[f.level]+'#'+f.seed);
    base=api.save();seed=f.seed;
   }
   PuzzleFrames.restore(api,base,f.moves);
   api.resize(720,720);
   document.querySelector('h1').textContent=game.title+' · '+labels[f.level];
   document.querySelector('p').textContent='第 '+f.seq+' 步 · '+labels[f.action];
   document.querySelector('strong').textContent=labels[f.status];
  }
 };
})();
