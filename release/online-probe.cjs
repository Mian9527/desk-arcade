'use strict'
const {choice,seat}=require('./online-utils.cjs')
const {puzzle}=require('./public/probe/engine.js')
const countSolutions=require('./online-probe-solver.cjs')
const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
module.exports={
  kind:'race',cooperative:true,max:4,seats:(_,n)=>Math.max(2,n),
  scripts:['optics.js','board.js','online.js'],
  options:{
    setter:choice('出题人',...[0,1,2,3].map(i=>[i,seat(i)+' 出题']))
  },
  help:'一人秘密摆星，其余玩家独立竞速，试摆和记录互不可见。服务器最先收到的正确提交获胜。房主指定出题人，出题人从六颗镜星中任选 1–6 颗。多解时可应用建议再确认。出题人点空格摆星、点星旋转，确认后锁定唯一解。解题者点编号发射，观察出口与混色，试摆并提交。探针遇斜镜转直角，从上方射入时 ／ 向左，＼ 向右。同色只计一次，同色星可互换。出题人只能旁观解题，通关后所有人可复盘。',
  create({setter=0},n){
    if(!valid(setter,0,n-1))throw Error('出题座位还没有玩家，请在房间设置里换人')
    const size=6
    const blank=Array(size).fill(null)
    const draft=puzzle(blank)

    let games=null,winner=null,suggestions=null,previous=null
    function answer(data,i){
      if(!Array.isArray(data)||winner!==null||!valid(i,0,n-1))throw Error('无效操作')
      if(!games&&i!==setter)throw Error('请等待出题人确认星图')
      if(games&&i===setter)throw Error('出题人不能参与解题')
      const [op,x,id]=data
      const target=games?games[i]:draft
      if(op==='lock'&&!games&&data.length===1){
        if(!draft.board.some(Boolean))throw Error('请至少摆一颗镜星')
        if(suggestions)return
        if(countSolutions(draft.board)!==1){
          suggestions=countSolutions.suggest(draft.board)
          return
        }
        previous=null
        const stars=draft.board.map(s=>s&&{...s})
        games=Array.from({length:n},(_,j)=>j===setter?null:puzzle(stars))
      }else if(op==='apply'&&!games&&data.length===2&&suggestions&&valid(x,0,suggestions.length-1)){
        previous={cells:draft.board.slice(),suggestions}
        for(const {id,cell,flip} of suggestions[x])draft.board[id]={cell,flip}
        suggestions=null
      }else if(op==='undo'&&!games&&data.length===1&&previous){
        draft.board.splice(0,size,...previous.cells)
        suggestions=previous.suggestions
        previous=null
      }else if(op==='fire'&&games&&data.length===2&&valid(x,1,20)){
        target.current=x
        target.fire(x)
      }else if(op==='edit'&&data.length===3&&valid(x,0,24)&&valid(id,-1,size-1)){
        if(games&&id>=0&&!draft.board[id])throw Error('本题没有这颗镜星')
        if(id===-1&&!target.board.some(s=>s?.cell===x))throw Error('这里没有镜星')
        const error=target.edit(x,id)
        if(error)throw Error(error)
        if(!games)suggestions=previous=null
      }else if(op==='submit'&&games&&data.length===1){
        if(!target.submit())throw Error('星图尚未吻合，请继续推理')
        winner=i
      }else throw Error('无效操作')
    }
    function snapshot(game){
      return {cells:game.board,log:[...game.log],current:game.current??null}
    }
    return {frame(){
      const solved=winner!==null
      const inventory=draft.board.flatMap((s,id)=>s?[id]:[])
      const status=seat(setter)+' 出题'+(games?' · '+inventory.length+' 颗镜星':'')
      return {turn:-1,independent:!!games&&!solved,observer:setter,winner,
        details:Array.from({length:n},(_,i)=>i===setter?'出题人':winner===i?'获胜':'解题者'),answer,
        view(me){
          const mine=me===setter
          const role=solved?'review':games?(mine?'watch':'solve'):(mine?'set':'waiting')
          const board={kind:'probe',role,solved,winner,cells:blank,log:[],current:null}
          if(games)board.inventory=inventory
          if(games&&!mine)Object.assign(board,snapshot(games[me]))
          if(solved||role==='set')board.cells=draft.board
          if(role==='set'){
            if(suggestions)board.suggestions=suggestions
            if(previous)board.canUndo=true
          }
          if(role==='watch'){
            board.answer=draft.board
            board.others=games.map(g=>g?snapshot(g):null)
          }
          const progress=solved?'竞速结束':!games?'秘密布阵中':mine?'独立竞速':'已测 '+board.log.length+'/20'
          return {status:status+' · '+progress,board}
        },
        finish:solved?seat(winner)+' 率先还原星图，获胜！':''}
    }}
  }
}
