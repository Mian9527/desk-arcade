'use strict'
const H=require('./public/highrise/engine.js')
module.exports={
 max:4,kind:'highrise',seats:(_,n)=>n,scripts:['/arcade-new.js','engine.js','game.js'],
 help:'2～4 人轮流吊装，24 次后总分最高者获胜。',
 create(_,n){
  const s=H.start(n)
  return {
   archiveAnswer:()=>({deck:s.deck,wind:s.wind,rules:s.rules}),
   frame(){
    const {deck,wind,locks,...site}=s
    if(!s.finish){site.current=deck[s.step];site.gust=wind[s.step]}
    return {turn:s.turn,round:Math.min(24,s.step+1),status:'已吊装 '+s.step+' / 24',scores:s.scores,
     details:s.scores.map(v=>v+' 分'),finish:s.finish,winner:s.winner,
     view:()=>({site}),answer:data=>H.place(s,data),auto:()=>H.place(s,H.bot(s))}
   }
  }
 }
}
