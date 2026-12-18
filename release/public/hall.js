'use strict';
const $=s=>document.querySelector(s),note=$('textarea'),pad=$('#pad');
const initial={relay:'三重视角',fog:'文字冒险',mahjong:'血战 / 血流',gdy:'顺接出牌',banner:'回合战棋',puffer:'加码质疑',echo:'十秒轮回',parcel:'寄怪守城',cart:'矿轨飞驰',office:'办公室潜行',dungeon:'随机闯关',tanks:'彩弹乱斗',arena:'弹射生存',island:'海岛竞赛',auction:'暗标夺宝'};
let pushed=false,refreshing=false;
function render(games){
 let total=0;
 for(const [key,v] of Object.entries(games)){
   total+=v.online;
   const slot=$('#'+key);if(!slot)continue;
   slot.textContent=v.active?v.active+((key==='fog'||key==='relay')?' 人阅读中':key==='dungeon'?' 人冒险中':' 局对战中'):v.online?v.online+' 人在线':initial[key];
 }
 $('#online').textContent=total?total+' 人在线':'已连接';
}
async function refresh(){
 if(pushed||refreshing||document.hidden||!pad.hidden)return;
 refreshing=true;
 try{
   const data=await (await fetch('/health',{cache:'no-store'})).json();
   if(!pushed)render(data.games);
 }catch{if(!pushed)$('#online').textContent='连接中'}
 finally{refreshing=false}
}
window.addEventListener('arcade-activity',e=>{pushed=true;render(e.detail)});
window.addEventListener('arcade-disconnected',()=>{pushed=false;refresh()});
window.addEventListener('pagehide',()=>{pushed=false});
function toggle(on){
 pad.hidden=!on;$('main').hidden=on;document.title=on?'随手记':'摸鱼街机厅';
 $('link[rel=icon]').href=on?'data:,':'mark.svg';
 if(on){try{note.value=localStorage.getItem('hall-notes')||'';}catch{}note.focus();}
 else note.blur();
}
note.oninput=()=>{try{localStorage.setItem('hall-notes',note.value);}catch{}};
$('#hide').onclick=()=>toggle(true);$('#back').onclick=()=>toggle(false);
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey||e.repeat)return;
 if(e.code==='KeyB'&&pad.hidden){e.preventDefault();toggle(true);}
 if(e.key==='Escape'&&!pad.hidden)toggle(false);
});
window.addEventListener('pageshow',refresh);
document.addEventListener('visibilitychange',refresh);setInterval(refresh,5000);
