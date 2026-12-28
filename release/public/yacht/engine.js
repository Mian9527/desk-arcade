'use strict'
const Yacht=(()=>{
  const labels=['一点','二点','三点','四点','五点','六点','全选','四同','葫芦','小顺','大顺','五同']
  const sum=a=>a.reduce((v,x)=>v+x,0)
  function points(dice){
    const counts=Array.from({length:6},(_,i)=>dice.filter(x=>x===i+1).length)
    const run=counts.map(n=>n?'1':'0').join('')
    const all=sum(dice),max=Math.max(...counts)
    return [...counts.map((n,i)=>n*(i+1)),all,max>=4?all:0,
      max===3&&counts.includes(2)?all:0,run.includes('1111')?15:0,run.includes('11111')?30:0,max===5?50:0]
  }
  const upper=card=>sum(card.slice(0,6))
  const total=card=>sum(card)+(upper(card)>=63?35:0)
  function create(n,die=()=>1+Math.floor(Math.random()*6)){
    if(!Number.isInteger(n)||n<1||n>4)throw Error('人数错误')
    let round=1,finish,winners=[],ranking=null
    const removed=new Set()
    const players=Array.from({length:n},()=>({card:Array(12).fill(null)}))
    const active=()=>players.filter((_,i)=>!removed.has(i))
    function deal(){
      for(const p of active()){
        Object.assign(p,{dice:[],held:Array(5).fill(false),rolls:0,pick:null})
        if(n===1)throwDice(p)
      }
    }
    function throwDice(p){
      p.dice=p.held.map((keep,i)=>keep?p.dice[i]:die())
      p.rolls++
    }
    deal()
    function answer(data,i){
      const p=players[i]
      if(!p||removed.has(i)||finish||p.pick!==null||!data||Object.keys(data).length!==1)throw Error('操作无效')
      const {hold,roll,pick}=data
      if(p.rolls>0&&p.rolls<3&&Number.isInteger(hold)&&hold>=0&&hold<5){
        p.held[hold]=!p.held[hold]
      }else if(p.rolls<3&&roll===true&&!p.held.every(Boolean)){
        throwDice(p)
      }else if(p.rolls>0&&Number.isInteger(pick)&&p.card[pick]===null){
        p.pick=pick
        settle()
      }else throw Error('请重新选择')
    }
    function drop(seat){
      if(finish||!players[seat]||removed.has(seat))throw Error('座位无效')
      removed.add(seat)
      if(active().length<2)finish='仅剩一人，本局提前结束'
      else settle()
    }
    function settle(){
      const remaining=active()
      if(remaining.some(x=>x.pick===null))return
      for(const x of remaining){
        x.card[x.pick]=points(x.dice)[x.pick]
        x.last=x.pick
      }
      if(round<12){round++;deal();return}
      ranking=standings()
      winners=ranking.filter(row=>row.rank===1).map(row=>row.seat)
      finish=winners.map(k=>k+1+' 号位').join('、')+(winners.length>1?'并列第一':'获胜')+' · '+ranking[0].score+' 分'
    }
    function standings(){
      const rows=players.flatMap((p,seat)=>removed.has(seat)?[]:[{seat,score:total(p.card)}])
      rows.sort((a,b)=>b.score-a.score)
      rows.forEach((row,i)=>{
        row.rank=i&&rows[i-1].score===row.score?rows[i-1].rank:i+1
      })
      return rows
    }
    function frame(){
      const scores=players.map(x=>total(x.card))
      return {turn:-1,independent:round,notifyPeers:true,round,answer,finish,scores,status:'第 '+round+' / 12 轮',
        winner:winners.length===1?winners[0]:-1,
        view:i=>({yacht:{...players[i],round,finish,winners,scores,me:i,ranking,
          opponents:players.flatMap((p,seat)=>seat===i||removed.has(seat)?[]:[{
            seat,dice:p.dice,held:p.held,rolls:p.rolls,card:p.card,locked:p.pick!==null
          }]),
          last:players.map(x=>x.last==null?null:labels[x.last]+' +'+x.card[x.last])}})}
    }
    return {frame,drop}
  }
  function botStep(game){
    const state=()=>game.frame().view(1).yacht
    const move=data=>game.frame().answer(data,1)
    if(!state().rolls)return move({roll:true})
    while(state().rolls<3){
      const {dice,card,held}=state(),scores=points(dice)
      if([7,8,9,10,11].some(i=>card[i]===null&&scores[i]))break
      const strength=v=>dice.filter(x=>x===v).length*10+v+(card[v-1]===null?3:0)
      const face=dice.slice().sort((a,b)=>strength(b)-strength(a))[0]
      if(dice.every(v=>v===face))break
      const changes=dice.flatMap((v,i)=>(v===face)!==held[i]?[i]:[])
      if(changes.length){
        for(const hold of changes)move({hold})
        return 'held'
      }
      return move({roll:true})
    }
    const {dice,card}=state(),scores=points(dice)
    const value=i=>scores[i]-[2,4,6,8,10,12,20,6,6,5,8,7][i]
    const available=scores.map((_,i)=>i).filter(i=>card[i]===null)
    move({pick:available.sort((a,b)=>value(b)-value(a))[0]})
  }
  return {labels,points,total,upper,create,botStep}
})()
if(typeof module!=='undefined')module.exports=Yacht
