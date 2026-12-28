'use strict'
const {randomUUID}=require('node:crypto')

module.exports={
  max:2,kind:'planes',scripts:['engine.js','board.js','online.js'],
  help:'双方各布三架飞机。旋转后点机头位置，点已放的飞机可收回。确认后不能修改，布阵中离席则本局结束。双方就绪后房主先攻，轮流猜一个坐标。布阵不限时，每步攻击限 60 秒。到时未出手，系统随机攻击一个未炸格，随后正常换手。标记和换色不重置倒计时。灰点落空，橙叉命中机身，红星击毁机头。先击毁三个机头获胜。标记机身仅自己可见，不消耗回合。可选蓝、橙、紫三色。同色再点取消，换色再点改色并保留编号。标记按先后顺序编号，取消后自动补齐序号，重新标记排到末尾。终局保留颜色和编号，用绿勾和红叉核对机身标记。标到机头或空格算错，标后再炸仍计入，主动取消不计。',
  create(){
    const P=require('./public/planes/engine.js')
    const id=randomUUID(),fleets=[null,null],last=[-1,-1]
    const notes=[new Map(),new Map()]
    let battle,randomSide=null
    function timeout(){
      const shot=battle.expire()
      if(!shot)return false
      randomSide=shot.side
      last[shot.side]=shot.index
      return true
    }
    function deploy(data,seat){
      if(fleets[seat])throw Error('已经确认布阵')
      if(!P.isFleet(data))throw Error('布阵无效')
      fleets[seat]=data
      if(fleets.every(Boolean))battle=P.start(...fleets)
    }
    function attack(i,seat){
      if(!battle.fire(seat,i))throw Error('请选择未攻击的坐标')
      randomSide=null
      last[seat]=i
    }
    return {
      mark(seat,index,color){
        if(!battle||battle.winner!==null||battle.shots[seat][index]||!P.editMark(notes[seat],index,color))
          throw Error('标记无效')
      },
      frame(){
      const winner=battle?.winner??null
      return {
        turn:battle?battle.turn:-1,
        expiresAt:battle?.deadline,
        onTimeout:battle&&winner===null?timeout:undefined,
        scores:battle?.shots.map(row=>row.filter(v=>v==='head').length),
        details:battle?undefined:fleets.map(f=>f?'已就绪':'布阵中'),
        winner,finish:winner===null?undefined:(winner+1)+' 号位击毁全部机头，获胜！',
        answer:battle?attack:deploy,
        auto(){
          if(timeout())return
          const side=battle.turn
          attack(P.choose(battle.shots[side]),side)
        },
        view(me){
          const them=1-me
          return {board:{id,kind:'planes',marks:[...notes[me]],mine:fleets[me],enemy:battle&&this.finish?fleets[them]:null,
            ms:battle&&!this.finish?Math.max(0,battle.deadline-Date.now()):undefined,
            randomSide,
            outgoing:battle?.shots[me],incoming:battle?.shots[them],last:last[me],received:last[them]}}
        }
      }
    }}
  }
}
