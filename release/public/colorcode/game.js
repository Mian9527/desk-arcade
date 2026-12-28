'use strict';
(()=>{
  const $=id=>document.getElementById(id);
  let socket,sample,record,round,sound=true;
  window.ArcadeSolo?.track?.('puzzle',()=>sample);
  $('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'音效开':'音效关'};
  $('rules').onclick=()=>{$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')};
  $('guideClose').onclick=()=>$('guide').close();
  function menu(){
    socket?.close();socket=null;
    $('home').hidden=false;$('play').hidden=true;
    $('start').disabled=false;ArcadeSolo.active(false);
  }
  $('menu').onclick=menu;
  $('start').onclick=()=>{
    $('start').disabled=true;$('error').textContent='';
    round=null;
    const ws=socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/colorcode/play');
    const send=data=>ws.send(JSON.stringify({op:'local',...data}));
    const choice=name=>document.querySelector('input[name="'+name+'"]:checked').value;
    ws.onopen=()=>send({action:'start',count:+choice('count'),opts:{limit:+choice('limit'),repeat:choice('repeat')==='yes'}});
    ws.onclose=()=>{if(ws===socket){menu();$('error').textContent='连接断开，请重新开始'}};
    ws.onmessage=e=>{
      if(ws!==socket)return;
      const {type,game:g,message}=JSON.parse(e.data);
      if(type==='error')$('error').textContent=message;
      if(type!=='local')return;
      const {revision,...state}=g;
      if(round!==g.round){
        round=g.round;
        record=MatchSteps.local('colorcode',g.points.length===1?'solo':'local');
        record({type:'start'},{...state,seats:g.points.map(()=>'human')});
      }else{
        const last=g.history.at(-1);
        record({type:'guess',seat:last.player??0,input:last.balls},state,g.finish);
      }
      sample={round:g.round,moves:g.history.length,score:Math.max(...g.points)};
      $('home').hidden=true;$('play').hidden=false;ArcadeSolo.active(!g.finish);
      $('turn').textContent='第 '+g.round+' 局 · '+(g.finish||(g.points.length===1?'单人挑战':(g.player+1)+' 号猜'));
      $('points').textContent=g.points.map((v,i)=>(g.points.length===1?'累计 ':(i+1)+' 号 ')+v+' 分').join('  ');
      $('next').hidden=!g.finish;
      $('next').onclick=()=>send({action:'again'});
      ColorBoard($('desk'),g,data=>send({action:'guess',...data}));
      if(g.history.length)ArcadeKit.beep(g.finish?740:440,.12,'sine',.06,sound);
    };
  };
  addEventListener('pagehide',menu);
})();
