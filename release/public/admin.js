'use strict';
const $=s=>document.querySelector(s);
const login=$('#login'),settings=$('#settings'),records=$('#records'),filter=$('#filter'),dialog=$('dialog');
let token,user,initial,query,cursors,expiry,request=0;
const player=createSeatPlayer(api);
dialog.addEventListener('close',()=>player.close());
function show(panel,message=''){
  for(const el of [login,settings,records])el.hidden=el!==panel;
  $('nav').hidden=panel===login;
  $('#edit').hidden=panel!==records;
  $('#notice').textContent=message;
}
function reset(message){
  request++;
  clearTimeout(expiry);
  token=null;
  dialog.close();
  for(const id of ['list','events','summary'])$('#'+id).replaceChildren();
  $('h2').textContent='';
  filter.game.length=1;
  filter.reset();settings.reset();login.reset();
  show(login,message);
}
async function api(action,args={}){
  const seq=++request;
  try{
    const response=await fetch('/admin/api',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,token,...args})});
    const data=await response.json();
    if(seq!==request)return;
    if(!response.ok){
      if(response.status===401&&['history','replay'].includes(action))return reset('登录已失效，请重新登录');
      throw Error(data.error||({400:'请检查账号及新密码，密码须与原密码不同',401:'账号或密码错误',
        403:'请在服务所在电脑或公网 HTTPS 地址登录',429:'尝试次数过多，请稍后再试',503:'对局日志不可用'})[response.status]||'请求失败');
    }
    $('#notice').textContent='';
    return data;
  }catch(e){
    if(seq===request){
      dialog.close();
      $('#notice').textContent=e.message;
    }
  }
}
function edit(){
  settings.reset();settings.user.value=user;
  show(settings,initial?'首次登录请修改管理密码':'');
}
login.onsubmit=async e=>{
  e.preventDefault();
  user=login.user.value.trim();
  const data=await api('login',{user,password:login.password.value});
  login.password.value='';
  if(!data)return;
  token=data.token;initial=data.initial;
  expiry=setTimeout(()=>reset('登录已过期'),1800000);
  if(initial)return edit();
  show(records);search();
};
settings.onsubmit=async e=>{
  e.preventDefault();
  const {user,password,next,again}=settings.elements;
  if(next.value!==again.value){$('#notice').textContent='两次输入的新密码不一致';return}
  if(await api('change',{user:user.value,password:password.value,next:next.value}))reset('已保存，请重新登录');
};
$('#edit').onclick=edit;
$('#cancel').onclick=()=>initial?$('#logout').click():(settings.reset(),show(records));
$('#logout').onclick=()=>{api('logout');reset('')};
function node(tag,text){
  const el=document.createElement(tag);el.textContent=text;return el;
}
const time=t=>t?new Date(t).toLocaleString('zh-CN',{hour12:false}):'开局记录已过期';
function row(values,match){
  const el=node(match?'button':'div','');
  el.className='row';
  values.forEach((value,i)=>{
    const cell=node(i===0?'b':'span',value);
    if(i===3&&match?.result)cell.className='ok';
    el.append(cell);
  });
  if(match)el.onclick=()=>details(match);
  return el;
}
async function list(pages,params){
  const data=await api('history',{query:{...params,before:pages.at(-1)}});
  if(!data)return;
  cursors=pages;query=params;
  const selected=filter.game.value;
  filter.game.length=1;
  for(const [id,title] of data.games)filter.game.add(new Option(title,id));
  filter.game.value=selected;
  const list=$('#list');
  list.replaceChildren(row(['游戏','开局时间','模式 / 房号','状态','结果','']));
  for(const r of data.rows)list.append(row([r.title,time(r.start),r.mode+(r.room?' · '+r.room:''),
    r.status,r.result||'—',r.replay==null?'›':'▶'],r));
  if(!data.rows.length)list.append(node('p','暂无符合条件的对局'));
  $('#page').textContent='第 '+pages.length+' 页';
  $('#prev').disabled=pages.length===1;
  $('#next').disabled=!data.more;
  $('#next').onclick=()=>list([...pages,data.rows.at(-1).seq],params);
}
function search(){list([0],Object.fromEntries(new FormData(filter)))}
filter.onsubmit=e=>{e.preventDefault();search()};
filter.onreset=()=>{if(token)queueMicrotask(search)};
$('#prev').onclick=()=>list(cursors.slice(0,-1),query);
$('#close').onclick=()=>dialog.close();
const events={start:'开局',move:'操作',order:'指令',state:'局面',client:'本地上报',result:'结算',
  shutdown:'服务停止',left:'离开',replaced:'重新开局'};
const labels={round:'回合',step:'步数',score:'得分',turn:'行动位编号',phase:'阶段',delta:'分差',scores:'比分',finish:'结果',reason:'原因',left:'剩余',bid:'叫价'};
const fields={...labels,mode:'模式',room:'房号',source:'来源',solo:'单人',handNo:'局数',humans:'真人数',dealer:'庄家编号',
  totals:'累计分',winner:'胜方编号',players:'玩家',ranked:'排名',i:'座位编号',place:'名次',rank:'排名',points:'点数',
  time:'时间',moves:'步数',status:'状态',won:'获胜',over:'已结束',hp:'生命',kills:'击杀',bot:'电脑',hand:'手牌数',
  cards:'牌',cash:'现金',chips:'筹码',gold:'金币',pot:'底池',wins:'胜局',level:'等级',stage:'关卡',wave:'波次',
  seat:'座位编号',cmd:'指令',op:'操作',play:'出牌',pass:'跳过',trick:'轮次',auto:'托管',settled:'结算明细',move:'走法',
  board:'棋盘',path:'路径',fast:'快速模式',red:'红中癞子',direction:'方向',reveal:'揭晓',penalty:'罚分',answer:'答案'};
const words={client:'浏览器',server:'服务端',play:'进行中',playing:'进行中',end:'结束',over:'结束',
  won:'胜利',lost:'失败',discard:'打牌',hu:'胡牌',kong:'杠',pass:'过',exchange:'换牌',lack:'定缺'};
function describe(value,indent=''){
  if(value===null)return '—';
  if(typeof value==='boolean')return value?'是':'否';
  if(typeof value!=='object')return Object.hasOwn(words,value)?words[value]:String(value);
  if(Array.isArray(value)&&value.every(v=>typeof v!=='object'))return value.join(' / ')||'—';
  return Object.entries(value).map(([k,v])=>{
    const label=Array.isArray(value)?'#'+(Number(k)+1):Object.hasOwn(fields,k)?fields[k]:k;
    const detail=describe(v,indent+'  ');
    return indent+label+(detail.startsWith(indent+'  ')?'\n':'　')+detail;
  }).join('\n');
}
async function details(r,before=0){
  const data=await api('history',{query:{id:r.id,before}});
  if(!data)return;
  if(!before){
    player.close();
    $('#watch').hidden=r.replay==null;
    $('#watch').textContent=r.replay===0?'回放已记录片段':'回放对局';
    $('#watch').onclick=()=>player.open(r.id);
    $('h2').textContent=r.title+' · '+r.status;
    $('#summary').textContent=[r.result,r.mode,r.room&&'房号 '+r.room,r.hand&&'第 '+r.hand+' 局',
      time(r.start)+' 至 '+time(r.last),'版本 '+r.version].filter(Boolean).join('　');
    $('#events').replaceChildren();
    dialog.showModal();dialog.scrollTop=0;
  }
  for(const ev of data.events){
    const entry=node('details','');
    const parts=[time(ev.at),events[ev.event]||ev.event];
    const d={...ev.detail};
    // Server seat indices start at zero. Local engines use game-specific colours and IDs.
    if(ev.event==='result'&&Number.isInteger(d.winner)&&d.winner>=0){
      d['本局结果']=r.result;
      delete d.winner;
    }
    if(ev.event!=='client'&&Number.isInteger(d.turn)&&d.turn>=0){
      if(ev.event!=='result')parts.push((d.turn+1)+' 号位行动');
      delete d.turn;
    }
    if(Number.isInteger(d.seat))parts.push((d.seat+1)+' 号位');
    for(const key of Object.keys(labels)){
      if(d[key]!=null&&typeof d[key]!=='object')parts.push(labels[key]+' '+describe(d[key]));
      else if(Array.isArray(d[key]))parts.push(labels[key]+' '+d[key].join(' / '));
    }
    entry.append(node('summary',parts.join('　')),node('pre',describe(d)||'无附加信息'));
    $('#events').append(entry);
  }
  $('#older').hidden=!data.more;
  $('#older').onclick=()=>details(r,data.events.at(-1).seq);
}
