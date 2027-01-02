'use strict';
(()=>{
 const $=s=>document.querySelector(s),id=document.body.dataset.game,C=TathamGames[id],L=TathamLog,ENGINE='452591b64bd16486d92839bcf2a5be337dd7e54a-adapter1';
 let api,log=null,playing=false,blocked=false,pressed=null,mode=0;
 const beep=bindPuzzleSound($('#soundBtn'),id);
 const canvas=$('#puzzlecanvas');
 const resultText={playing:'进行中',won:'独立完成',assisted:'已查看答案',abandoned:'中途结束'};
 function message(text,error=false){$('#message').textContent=text;$('#message').classList.toggle('error',error);}
 function state(){return log?L.at(log,log.events.length):null;}
 function canInput(){return api&&playing&&!blocked&&state()?.result==='playing'&&!document.querySelector('dialog[open]');}
 function resize(){
  if(!api||$('#play').hidden)return;
  const side=Math.max(144,$('#boardHost').clientWidth-24);
  api.resize(side,side);
 }
 function write(next){try{L.persist(localStorage,next);blocked=false;return true;}catch(e){blocked=true;message(e.message,true);return false;}}
 function sync(){
  const current=state();
  const pos=Number(current?.save.match(/^STATEPOS:\d+:(\d+)/m)?.[1]);
  const count=Number(current?.save.match(/^NSTATES\s*:\d+:(\d+)/m)?.[1]);
  $('#undo').disabled=!(pos>1);$('#redo').disabled=!(pos<count);
  $('#moves').textContent=String(log?.events.length||0);
  $('#status').textContent=current?resultText[current.result]:'尚未开局';
  $('#roundId').textContent=log?.matchId.slice(0,8)||'—';
  $('#resume').hidden=!log||state().result!=='playing';
  $('#resume').disabled=!api;$('#start').disabled=!api;$('#loading').hidden=!!api;
  const lv=log?.level||'easy';
  $('#levelName').textContent=({easy:'入门',normal:'标准',hard:'挑战'})[lv]+' · '+C.levels[lv].match(/^\d+x\d+/)[0].replace('x',' × ');
  $('#toolTip').textContent=C.tips[mode===2?1:mode===1?2:0];
  $('#lock').hidden=id!=='net';
  for(const [sel,n]of [['#primary',0],['#secondary',2],['#lock',1]])$(sel).setAttribute('aria-pressed',String(mode===n));
  $('#puzzlecanvas').setAttribute('aria-label',C.title+'棋盘。'+C.instructions);
 }
 function finishDisplay(){
  const s=state();if(!s||s.result==='playing')return;
  $('#resultTitle').textContent=s.result==='won'?'推理完成！':s.result==='assisted'?'答案已展示':'本局已结束';
  $('#resultText').textContent=(s.result==='won'?'你独立完成了这道谜题。':s.result==='assisted'?'本局记为已查看答案，与独立完成分开记录。':'本局的有效步骤已保留。')+'共记录 '+log.events.length+' 步。';
  $('#result').showModal();
 }
 function act(action,fn){
  if(!canInput())return;
  const before=state().save;
  try{
   fn();const next=L.append(log,action,api.save(),api.status());
   if(next===log)return;
   log=next;write(log);PuzzleArchive.update(log);if(action.phase!=='move')beep(460,.035,.025);
   sync();if(state().result!=='playing'){pressed=null;finishDisplay();}
  }catch(e){api.load(before);blocked=true;message('操作已暂停：'+e.message,true);}
 }
 function archive(){if(log&&state().result==='playing'){log=L.append(log,{type:'abandon',label:'开始新局，保留旧局'},api.save(),0);PuzzleArchive.update(log);if(!write(log))throw Error('旧局未成功保存，不能开始新局');}}
 function begin(restart=false){
  if(!api)return;
  try{
   const prior=log,initial=restart&&log?log.initial.save:null,level=restart&&log?log.level:$('#difficulty').value;
   archive();if(initial)api.load(initial);else api.newGame(C.levels[level]);
   const next=L.create(id,api.save(),{matchId:Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),level,engine:ENGINE});
   if(!write(next)){if(prior)api.load(L.at(prior,prior.events.length).save);return;}
   mode=0;log=next;showBoard();
  }catch(e){message('开局失败：'+e.message,true);}
 }
 function resume(){
  if(!api||!log)return;
  api.load(state().save);showBoard();
 }
 function showBoard(){
  playing=true;$('#home').hidden=true;$('#play').hidden=false;
  $('#hallLink').textContent='‹ 返回上一级';$('#hallLink').href='#home';
  message('每次有效操作都会自动保存。');resize();sync();canvas.focus();
  PuzzleArchive.update(log);ArcadeSolo.active(true);
 }
 function home(){cancelPointer();playing=false;if(log)api.load(state().save);$('#play').hidden=true;$('#home').hidden=false;$('#hallLink').textContent='‹ 返回街机厅';$('#hallLink').href='/';sync();ArcadeSolo.active(false);$('#start').focus();}
 function xy(e){const r=canvas.getBoundingClientRect(),scale=api.scale();return{x:Math.round((e.clientX-r.left)*canvas.width/r.width/scale),y:Math.round((e.clientY-r.top)*canvas.height/r.height/scale)};}
 function pointer(phase,e){const p=xy(e),button=pressed.button;act({type:'pointer',phase,button,...p,label:phase==='down'?'按下棋盘':phase==='move'?'拖动棋盘':'松开棋盘'},()=>api.pointer(phase,p.x,p.y,phase==='move'?1<<button:button));}
 function cancelPointer(){if(!pressed)return;const p=pressed;pressed=null;if(canInput())act({type:'pointer',phase:'up',x:p.x,y:p.y,button:p.button,label:'结束拖动'},()=>api.pointer('up',p.x,p.y,p.button));}
 canvas.addEventListener('pointerdown',e=>{if(!canInput()||pressed||e.button>2)return;e.preventDefault();canvas.focus();const p=xy(e);pressed={...p,pointerId:e.pointerId,button:e.button===1||e.shiftKey&&id==='net'?1:e.button===2?2:mode};canvas.setPointerCapture(e.pointerId);pointer('down',e);});
 canvas.addEventListener('pointermove',e=>{if(!pressed||pressed.pointerId!==e.pointerId)return;const p=xy(e);if(p.x===pressed.x&&p.y===pressed.y)return;pressed.x=p.x;pressed.y=p.y;pointer('move',e);});
 canvas.addEventListener('pointerup',e=>{if(!pressed||pressed.pointerId!==e.pointerId)return;pointer('up',e);pressed=null;});
 canvas.addEventListener('pointercancel',cancelPointer);canvas.addEventListener('lostpointercapture',cancelPointer);canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('keydown',e=>{
  if(!canInput()||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter',' '].includes(e.key))return;
  e.preventDefault();act({type:'key',key:e.key,shift:e.shiftKey,ctrl:e.ctrlKey,label:'键盘 '+(e.key===' '?'空格':e.key)},()=>api.key(e.keyCode,e.key,e.key.length===1?e.key:'',e.shiftKey,e.ctrlKey));
 });
 for(const [sel,n]of [['#primary',0],['#secondary',2],['#lock',1]])$(sel).onclick=()=>{mode=n;sync();};
 $('#start').onclick=()=>begin();$('#resume').onclick=resume;
 $('#hallLink').onclick=e=>{if(!$('#play').hidden){e.preventDefault();home();}};
 $('#restart').onclick=()=>{$('#restartConfirm').showModal()};$('#confirmRestart').onclick=()=>{$('#restartConfirm').close();begin(true)};
 $('#undo').onclick=()=>act({type:'undo',label:'撤销'},()=>api.command(7));$('#redo').onclick=()=>act({type:'redo',label:'重做'},()=>api.command(8));
 $('#solve').onclick=()=>$('#solveConfirm').showModal();$('#confirmSolve').onclick=()=>{$('#solveConfirm').close();act({type:'solve',label:'查看答案'},()=>api.command(9));};
 $('#pause').onclick=()=>{cancelPointer();$('#pauseDialog').showModal()};$('#pauseHome').onclick=()=>{$('#pauseDialog').close();home()};
 $('#resultNew').onclick=()=>{$('#result').close();begin()};$('#resultHome').onclick=()=>{$('#result').close();home()};
 for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
 for(const b of document.querySelectorAll('[data-guide]'))b.onclick=()=>{cancelPointer();$('#guide').showModal()};
 ArcadeSolo.guide('#guide h2',()=>$('#guide').close());
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&playing){e.preventDefault();cancelPointer();$('#pauseDialog').showModal()}});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing&&!document.querySelector('dialog[open]')){cancelPointer();$('#pauseDialog').showModal()}});
 window.addEventListener('resize',resize);window.addEventListener('pagehide',()=>{cancelPointer();});
 window.TathamReady=engine=>{
  // The pinned drawing backend indexes these colours by each game's C enum.
  // Keep the error, locked, lit and cursor states visually distinct.
  const palette={
   bridges:['#0b4457','#ffe4a2','#ffffff','#65899e','#30c396','#79d7b7','#578ca7','#a9cbd9','#cc293e','#f3ae39'],
   net:['#0a2c35','#664f34','#38636a','#7598ac','#80bada','#49ffcc','#d69e50','#ff5652'],
   lightup:['#f5e8cf','#927d64','#273042','#fffdf6','#ffcf57','#df303d','#7250af'],
   loopy:['#fff2e7','#792339','#c59784','#fffdf9','#d11c3e','#147466','#d9c7bd'],
   galaxies:['#1e1d42','#574b85','#282143','#fff6d0','#130d26','#655b93','#debaff','#ff99e5','#ee7760']
  }[id];
  if(window.colours?.length===palette.length)Object.assign(window.colours,palette);
  api=engine;
  try{const saved=localStorage.getItem('arcade.tatham.'+id+'.current');if(saved){log=L.read(localStorage,id,saved,{engine:ENGINE});api.load(state().save);}}
  catch(e){log=null;message('旧存档无法续玩：'+e.message+'。原存档已保留。',true);}
  sync();
 };
 const script=document.createElement('script');script.src='/tatham/vendor/'+id+'.js';script.onerror=()=>message('谜题引擎加载失败，请刷新重试。',true);document.head.append(script);
 $('#loading').textContent='正在加载谜题引擎…';sync();
})();
