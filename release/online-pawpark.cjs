'use strict';
const P=require('./public/pawpark/engine.js');
module.exports={
 max:4,kind:'pawpark',seats:(_,n)=>n,scripts:['engine.js','game.js'],
 help:'2～4 人轮选六张公共行动牌，或用回合计分。先计分 6 只狗获胜。',
 options:{set:['行动牌组合',P.sets.map(([key,name])=>[key,name])]},
 create(opts,n){
   const s=P.start(n,'online',1,opts.set);
   return {archiveAnswer:()=>({deck:s.deck,stacks:s.stacks}),frame(){
     const {deck,stacks,...park}=s;
     return {turn:s.turn,round:s.round,status:'第 '+s.round+' 轮',
       scores:s.players.map(p=>p.score),finish:s.finish,winner:s.winner,
       view:()=>({park}),answer:key=>P.move(s,key),auto:()=>P.move(s,P.bot(s))};
   }};
 }
};
