'use strict'
;(()=>{
  let update,selector
  window.ArcadeRender=({$,g,submit,notice,prev,room,name})=>{
    const field=$('field')
    field.hidden=false
    field.style.width='100%'
    field.style.minWidth='0'
    const {solved,role,answer,others,winner}=g.board
    const fresh=!update||prev?.game?.board?.role!==role||g.step<prev.game.step
    if(!update){
      const root=field.shadowRoot||field.attachShadow({mode:'open'})
      root.innerHTML=`<link rel="stylesheet" href="/arcade-new.css">
        <link rel="stylesheet" href="style.css">
        <div class="probe network">
          <label class="spectate" hidden>旁观 <select aria-label="选择旁观的解题者"></select></label>
          <div id="chart"></div>
        </div>`
      selector=root.querySelector('select')
      update=mountProbeChart(root.querySelector('#chart'),{
        online:true,notice,send:data=>submit('answer',{data})
      })
    }
    field.inert=g.phase==='end'&&!solved
    selector.parentElement.hidden=!others||field.inert
    if(others&&fresh){
      selector.replaceChildren()
      others.forEach((board,i)=>{
        if(board)selector.add(new Option((i+1)+' 号 · '+name(i),i))
      })
    }
    function render(reset){
      const {cells,log,current}=others?.[selector.value]??g.board
      const {suggestions,canUndo}=g.board
      update({board:cells,inventory:g.board.inventory,log:new Map(log),current,won:solved,interrupted:field.inert,role,suggestions,canUndo,answer:()=>answer},reset)
    }
    selector.onchange=()=>render(true)
    render(fresh)
    $('turn').textContent=field.inert?'本局结束':{
      set:'你来出题',waiting:'等待出题',watch:'旁观竞速',solve:'独立解题',review:winner===room.me?'你赢了！':'竞速结束'
    }[role]
    if(solved)$('finish').textContent=(winner+1)+' 号 · '+(room.users.find(u=>u.seat===winner)?.name||'已离席玩家')+' 率先解出，获胜！'
    $('prompt').hidden=true
  }
  window.ArcadeRender.stop=()=>{update=null;selector=null}
})()
