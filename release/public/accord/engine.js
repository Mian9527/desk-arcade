'use strict'
function accordDeal(n,random){
  const poker=typeof module==='undefined'?Holdem:require('../holdem/engine.js')
  const deck=Array.from({length:52},(_,i)=>i)
  const draw=()=>deck.splice(random(deck.length),1)[0]
  const hands=Array.from({length:n},()=>[draw(),draw()])
  const common=[]
  const chips=Array(n).fill(0),ready=Array(n).fill(false),history=[],shown=[]
  function answer(a,i){
    if(a==='ok'&&chips[i]){
      ready[i]=!ready[i]
      if(ready.every(Boolean)){
        history.push(chips.slice())
        if(history.length<4){
          for(let k=history.length===1?3:1;k--; )common.push(draw())
          chips.fill(0)
        }
        ready.fill(false)
      }
      return
    }
    if(!Number.isInteger(a)||a<1||a>n)throw Error('请选择有效筹码')
    const prev=chips.indexOf(a)
    if(prev>=0)chips[prev]=0
    chips[i]=prev===i?0:a
    ready.fill(false)
  }
  const value=i=>poker.score([...hands[i],...common],true)
  const compare=(i,j)=>poker.compare(value(i),value(j))
  function reveal(action){
    if(action!=='show'||shown.length>=n)throw Error('请按顺序亮牌')
    const seat=chips.indexOf(shown.length+1)
    shown.push({seat,cards:hands[seat],label:poker.describe(value(seat))})
  }
  function result(){
    if(shown.length!==n)return
    const sorted=shown.every(({seat},j)=>!j||compare(shown[j-1].seat,seat)<=0)
    const prediction=compare(0,1)*(history[1][0]-history[1][1])>=0
    const groups=[]
    for(const seat of chips.map((_,i)=>i).sort(compare)){
      const last=groups.at(-1)
      if(last&&compare(last[0],seat)===0)last.push(seat)
      else groups.push([seat])
    }
    return {groups,sorted,prediction,points:2*sorted+Number(prediction)}
  }
  function frame(){
    const r=history.length,outcome=result()
    return {
      turn:-1,round:r+1,status:['潜入 · 底牌','接头 · 翻牌','跟踪 · 转牌','收网 · 河牌','解密 · 逐席亮牌'][r],
      details:chips.map((c,i)=>c?'筹码 '+c+(ready[i]?' ✓':''):'待选'),
      finish:outcome&&('行动得 '+outcome.points+' 分 · 排序 +'+(outcome.sorted?2:0)+' · 预测 +'+Number(outcome.prediction)),answer:r===4?reveal:answer,
      view(me){
        return {board:{kind:'accord',result:outcome,hand:hands[me],hint:poker.describe(value(me)),
          common:common.slice(),chips:chips.slice(),ready:ready.slice(),history:history.slice(),shown:shown.slice()}}
      }
    }
  }
  return {frame}
}
if(typeof module!=='undefined')module.exports=accordDeal
