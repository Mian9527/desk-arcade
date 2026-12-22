'use strict';
const style=document.createElement('link');
style.rel='stylesheet';style.href='style.css';document.head.append(style);
document.querySelector('a[href*="solo"]').lastChild.textContent='单人 / 同屏';
window.ArcadeRender=({$,g,room,submit,name})=>{
  $('field').hidden=false;
  const waiting=!room.ready?'等待重连':'轮到 '+name(g.turn)+' 猜测';
  $('prompt').textContent=room.ready&&g.acting?'点历史行复制，点两颗已选球交换位置。':'';
  ColorBoard($('field'),{...g,users:room.users},data=>submit('answer',{data}),!room.ready);
  if(!g.finish){
    $('turn').textContent=!room.ready?'等待重连':g.acting?'轮到你猜了':waiting;
    const notice=$('field').querySelector('[role=status]');
    if(notice)notice.textContent=waiting;
  }
};
window.ArcadeRender.lobbyLabels={
  start:'开始抢答',wait:'等待玩家加入',guest:'等待房主开始抢答'
};
for(const id of ['prefs','setup','settingsTitle']){
  document.getElementById(id).textContent='抢答设置';
}
