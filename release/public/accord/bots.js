'use strict'
// Sample unseen cards from this seat's perspective. No other seat's hand is used.
function preferredChip({hand,common,chips}){
  const poker=typeof module==='undefined'?Holdem:require('../holdem/engine.js')
  const known=new Set([...hand,...common])
  const pool=Array.from({length:52},(_,i)=>i).filter(c=>!known.has(c))
  const trials=240
  let wins=0
  for(let i=0;i<trials;i++){
    const deck=pool.slice()
    const draw=()=>deck.splice(Math.floor(Math.random()*deck.length),1)[0]
    const board=common.slice()
    while(board.length<5)board.push(draw())
    const mine=poker.score([...hand,...board],true)
    const other=poker.score([draw(),draw(),...board],true)
    wins+=(1+Math.sign(poker.compare(mine,other)))/2
  }
  return 1+Math.min(chips.length-1,Math.floor(chips.length*wins/trials))
}
function accordBots(){
  let round,targets
  return function step(frame,choose=preferredChip){
    if(frame.round>4)return false
    const {chips,ready}=frame.view(1).board
    if(round!==frame.round){
      round=frame.round
      targets=new Map()
    }
    // Each agent makes one contested bid per round. Displaced agents
    // subsequently take the closest free chip, so even identical bids settle.
    for(let i=1;i<chips.length;i++){
      if(targets.has(i))continue
      const target=choose(frame.view(i).board)
      targets.set(i,target)
      frame.answer(target,i)
      return true
    }
    const empty=chips.findIndex((c,i)=>i>0&&!c)
    if(empty>0){
      const target=targets.get(empty)
      const free=chips.map((_,i)=>i+1).filter(c=>!chips.includes(c))
      free.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))
      frame.answer(free[0],empty)
      return true
    }
    const pending=ready.findIndex((ok,i)=>i>0&&!ok)
    if(pending<0)return false
    frame.answer('ok',pending)
    return true
  }
}
if(typeof module!=='undefined')module.exports=accordBots
