'use strict'
;(()=>{
  const $=id=>document.getElementById(id)
  const bot=new URLSearchParams(location.search).get('solo')==='bot'
  const records=ArcadeKit.store('yacht')
  let sound=true,game,timer
  $('guideBtn').onclick=()=>{$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')}
  $('guideClose').onclick=()=>$('guide').close()
  $('soundBtn').onclick=()=>{sound=!sound;$('soundBtn').textContent=sound?'音效开':'音效关'}
  window.ArcadeSolo?.track?.('board',()=>({round:game?.frame().round,score:game?.frame().scores[0]}))
  function move(data){
    game.frame().answer(data,0)
    render()
  }
  function render(botAction){
    const p=game.frame().view(0).yacht
    const best=records.get('best',0)
    let title=bot?'人机对战':'单人挑战'
    if(p.finish){
      if(bot)title=p.winners.length>1?'平局':p.winners[0]===0?'你赢了':'电脑获胜'
      else{
        title=p.scores[0]>best?'刷新个人最佳':'挑战完成'
        records.set('best',Math.max(best,p.scores[0]))
      }
    }
    if(bot&&!p.finish&&!p.opponents[0].locked&&!timer){
      timer=setTimeout(()=>{
        timer=null
        render(Yacht.botStep(game))
      },botAction==='held'?600:p.opponents[0].rolls?1750:650)
    }
    $('best').textContent=bot?'':'个人最佳　'+records.get('best',0)
    $('status').textContent=title+'　'+p.round+' / 12 轮'
    $('again').hidden=!p.finish
    ArcadeSolo.active(!p.finish)
    yachtTable($('deck'),p,move,bot?['我','电脑']:['总分'],!p.finish,sound)
  }
  $('again').onclick=()=>{clearTimeout(timer);timer=null;game=MatchSteps.watch(Yacht.create(bot?2:1),'yacht',bot?2:1,MatchSteps.local('yacht',bot?'bot':'solo'));render()}
  $('again').click()
})()
