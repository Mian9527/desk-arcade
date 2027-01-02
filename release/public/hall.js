'use strict';
const $=s=>document.querySelector(s),note=$('#pad textarea'),pad=$('#pad'),search=$('#search');
const catalog=$('.games'),matches=$('#matches'),empty=$('#empty');
const hallColumns=$('#hallColumns');
function setHallColumns(value){
 hallColumns.value=['4','5','6'].includes(value)?value:'5';
 catalog.style.setProperty('--hall-columns',hallColumns.value);
}
let savedColumns;
try{savedColumns=localStorage.getItem('arcade.hall.columns')}catch{}
setHallColumns(savedColumns);
hallColumns.onchange=()=>{
 setHallColumns(hallColumns.value);
 try{localStorage.setItem('arcade.hall.columns',hallColumns.value)}catch{}
 resizePage();
};
const covers=[...catalog.querySelectorAll('.game:not(.hub)')];
const hub=$('#mahjongHub'),bar=$('#mahjongBar');
const regions={
 '全国':['mcr'],'西南':['mahjong','guima','yunma'],'华南':['guangma','guangxi','hainan'],
 '港台':['hkmah','twmah'],'华东':['shangma','hangma','nanjing','hefei','ganma','fuma','qilu'],
 '华中':['wuhan','changma','zhongyuan'],'华北':['beima','tianma','jinma','hebei'],
 '东北':['dongma'],'西北':['ximah','northwest']
};
const tileOrder=['mahjong',...Object.values(regions).flat().filter(id=>id!=='mahjong')];
const inTiles=()=>view==='regional'&&kind==='tiles';
let region='';
const initial=Object.fromEntries(covers.map(el=>{const b=el.querySelector('b');return [b.id,b.textContent]}));
const ids=new Set(Object.keys(initial));
const categoryName={story:'剧情 推理 故事 阅读',table:'棋牌 桌游',sport:'体育 运动 竞速',puzzle:'益智 解谜',sim:'模拟 养成 经营',action:'街机 动作',strategy:'战棋 策略'};
const familyName={cards:'扑克 纸牌',tiles:'麻将',tokens:'字牌 骨牌',boards:'棋类 棋盘'};
const aliases={
 rummikub:'lm xqlm 拉密 拉米 数字牌 rummikub',
 pottery:'tlwy 陶艺 拉坯 塑形 窑烧',
 lander:'ybzl 登月 航天 飞船 月球 反推',
 papercut:'chxp 剪纸 折叠 对称 窗花',
 glyph:'ppgf 汉字 文字 活字 偏旁 造字',
 sheep:'myqxd 牧羊犬 赶羊 牧场 羊群',
 fireworks:'hhjc 焰火 烟火 烟花 时间轴 编排',
 reef:'shcx 珊瑚礁 共生 生态 潮水 海底',
 rigging:'fzjxs 风筝 绳子 解绳 交叉 连线',
 ascent:'jbpd 攀岩 抱石 四肢 岩点 登山',
 clockbot:'ftyx 编程 指令 循环 机器人 函数',
 museum:'bgyy 侦探 博物馆 银潮 雾蓝通行证 第三把钥匙 夜班档案 悬疑 破案 证据 调查 推理 合作',
 flood:'hfzq 白鹭镇 合作 洪水 分洪 东闸 救援 防汛',
 spy:'tbtg 特工 夺密 撤离 同步策略',
 captain:'mwjz 潜艇 鱼雷 声呐 海战',
 highrise:'wlcbs 承包商 危楼 堆叠 高楼 吊车',
 pawpark:'wwsly 汪汪 狗狗 掷骰子 斑纹',
 relay:'ldhx 零点',fog:'wglx 雾岗',mahjong:'scmj 麻将 血战 川麻',gdy:'干瞪眼 扑克',puffer:'htcnj 骰子',banner:'wqzj',echo:'sjfs',parcel:'gwkd',cart:'fkkc',office:'gwdmm',dungeon:'xxdxc',tanks:'tkdz',arena:'pptt',auction:'kcdj',island:'myxd',
 orbit:'xhtw',glide:'yhxx',ricochet:'dzrl',harvest:'ytnc',convoy:'szsd',beacon:'dtsy',prism:'ljhy',sushi:'mzss',switchyard:'xzdc',abyss:'shxb',
 brass:'bxdc 自走棋',dice:'styz',shadow:'yyqx',grapple:'fsxz',rally:'xwll 赛车',angler:'xdwy',delta:'hwzc',mill:'clgf',elixir:'xsljs',twins:'ssyj 同屏 合作',curling:'bhds',sail:'qdjd',colony:'jyjd',club:'cgqh 足球',cadence:'yxgd 音游',bazaar:'jshh',signal:'yhdt',safari:'lyjt 拍照',fable:'lssg 宠物',stack:'ftgj',
 xiangqi:'zgxq xq',weiqi:'wq 围碁 go',chess:'gjxq 西洋棋',shogi:'jq 日本',draughts:'xytq checkers',gomoku:'wzq',morris:'jzq',oware:'fzbq',tavli:'slq backgammon',ur:'wewq',pegs:'kmq 独立钻石',tangram:'qqb',fifteen:'swpt 15拼图 华容道',hanoi:'hnt',dots:'dgq 点线棋',klondike:'zpjl 纸牌 solitaire',hearts:'hxbf 红桃大战',cribbage:'klbq',darts:'fb',pool:'bqtq 桌球 8球',
 tenpin:'spblq',golf:'hwgef',baseball:'jjbq',volley:'stpq',tennis:'cdwq',hoops:'jjlq',slalom:'xshz',boxing:'qtsex',canopy:'sgyc',lantern:'dsxy',cavern:'dxyh',cascade:'yhlc',nonogram:'fgzh 数织',latin:'jgsd 数独 sudoku',knight:'qsxy',nim:'qsqj',domino:'sllj 多米诺',gin:'jlm',whist:'hst',eights:'fkbd'
};
function read(key){
 try{
   const rows=JSON.parse(localStorage.getItem('arcade.hall.'+key));
   if(Array.isArray(rows))return [...new Set(rows.filter(id=>ids.has(id)))];
 }catch{}
 return [];
}
function save(key,list){try{localStorage.setItem('arcade.hall.'+key,JSON.stringify(list))}catch{}}
const starred=new Set(read('favorites'));
let recent=read('recent').slice(0,16);
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s·.，、_-]/g,'');
const items=covers.map((el,index)=>{
 const box=el.parentNode,{category,series}=box.dataset;
 const id=el.querySelector('b').id,title=el.getAttribute('aria-label');
 const family=box.dataset.family||({gdy:'cards',mahjong:'tiles',xiangqi:'boards',weiqi:'boards',gomoku:'boards'})[id];
 const area=family==='tiles'?Object.keys(regions).find(k=>regions[k].includes(id)):'';
  const online=series==='online'||box.hasAttribute('data-online');
  const terms=norm([title,id,aliases[id],area,family==='tiles'?'麻将馆':'',box.dataset.keywords,el.textContent,categoryName[category],
    online?'联网 多人 联机':'',series!=='online'?'单机':'',series==='classic'?'经典':'',family&&'地方棋牌',familyName[family]].join(' '));
 const star=document.createElement('button');star.className='favorite';
 star.innerHTML='<svg aria-hidden="true"><use href="#star"/></svg>';
 const label=()=>{star.title=(starred.has(id)?'取消收藏':'收藏')+'《'+title+'》';star.setAttribute('aria-label',star.title);star.setAttribute('aria-pressed',String(starred.has(id)))};
 label();box.append(star);
 star.onclick=()=>{if(starred.has(id))starred.delete(id);else starred.add(id);save('favorites',[...starred]);label();apply(page)};
 el.addEventListener('click',event=>{
   if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
     if(id==='captain')try{sessionStorage.setItem('captain:fromHall',String(Date.now()))}catch{}
     try{sessionStorage.setItem('arcade.hall.return',JSON.stringify(hallState()))}catch{}
   }
   recent=[id,...recent.filter(k=>k!==id)].slice(0,16);save('recent',recent);
 });
  return {id,el,box,category,series,family,terms,index,label,area,online};
});
const tileCount=items.filter(row=>row.family==='tiles').length;
hub.querySelector('.tag').textContent=tileCount+' 款麻将';
for(const area of ['',...Object.keys(regions)]){
 const button=document.createElement('button');
 button.textContent=area||'全部地区';
 button.dataset.area=area;
 button.onclick=()=>{region=area;apply()};
 bar.querySelector('nav').append(button);
}
$('#leaveTiles').onclick=()=>{search.value='';choose('all');hub.querySelector('a').focus()};
const sections=[...document.querySelectorAll('[data-view]')],filters=[...document.querySelectorAll('[data-filter]')];
let view='all',kind='all',shown=[],candidates=[],picked;
function within({id,series,family,online}){
 if(view==='starred')return starred.has(id);
 if(view==='recent')return recent.includes(id);
 if(view==='fresh')return series==='original'||series==='classic'||series==='regional';
 if(view==='classics')return series==='classic';
  if(view==='online')return online;
 if(view==='regional')return !!family;
 return true;
}
const newest=["rummikub","bridges","net","lightup","loopy","galaxies","rail","pottery","lander","papercut","glyph","sheep","fireworks","reef","rigging","ascent","clockbot","museum","flood","bigtwo","indigo","highrise","pawpark","spy","captain","yacht","colorcode","probe","accord","planes","rainbow","hexland","minesweeper","sokoban","huarong","merge","matchthree","jigsaw","reversi","fourline","spider","freecell","zhajinhua","douniu","pingpong","breakout","snake"];
const featured=['relay','fog','mahjong','rally','chess','orbit','gdy','sushi','angler','weiqi','banner','ricochet','prism','club','klondike'];
function rank(row){
 if(inTiles())return tileOrder.indexOf(row.id);
 if(view==='recent')return recent.indexOf(row.id);
 if(!search.value&&['all','fresh','classics','online'].includes(view)){
   const pos=newest.indexOf(row.id);
   if(pos>=0)return pos-newest.length;
 }
 if(view==='all'&&kind==='all'&&!search.value){
   const i=featured.indexOf(row.id);
   if(i>=0)return i;
 }
 return row.index+featured.length;
}
const wide=matchMedia('(min-width:1100px)');
const pageSize=()=>wide.matches?Number(hallColumns.value)*3:12;
let page=1,limit=pageSize();
function resizePage(){
 const offset=(page-1)*limit;
 limit=pageSize();
 showPage(1+Math.floor(offset/limit));
}
wide.addEventListener('change',resizePage);
function flip(n){
 showPage(n);
 window.scrollTo(0,0);
}
$('#prevPage').onclick=()=>flip(page-1);
$('#nextPage').onclick=()=>flip(page+1);
function showPage(n){
 const count=Math.max(1,Math.ceil(shown.length/limit));
 page=Math.min(count,Math.max(1,n));
 const rows=shown.slice((page-1)*limit,page*limit);
 const visible=new Set(rows.map(row=>row.box));
 hub.hidden=!visible.has(hub);
 for(const {box} of items)box.hidden=!visible.has(box);
 for(const {box} of rows)catalog.insertBefore(box,empty);
 if(picked&&!visible.has(picked.box)){picked.box.classList.remove('picked');picked=null}
 const pages=$('#pages');
 pages.hidden=$('#quickPages').hidden=count===1;
 $('#prevPage').disabled=page===1;
 $('#nextPage').disabled=page===count;
 $('#pageCount').textContent=page+' / '+count;
 pages.replaceChildren();
 for(let i=1;i<=count;i++){
   const button=document.createElement('button');
   button.textContent=i;
   button.setAttribute('aria-label','第 '+i+' 页');
   if(i===page)button.setAttribute('aria-current','page');
   button.onclick=()=>{flip(i);$('#pageCount').focus({preventScroll:true})};
   pages.append(button);
 }
 history.replaceState(hallState(),'');
}
function hallState(){
 return {view,kind,page,region,search:search.value};
}
function apply(n=1){
 const words=search.value.trim().split(/\s+/).map(norm).filter(Boolean);
 const scope=items.filter(row=>within(row)&&words.every(w=>row.terms.includes(w)));
 const filterKey=row=>view==='regional'?row.family:row.category;
 const kinds=new Set(scope.map(filterKey));
 if(!kinds.has(kind)&&!words.length)kind='all';
 for(const b of sections)b.setAttribute('aria-pressed',String(b.dataset.view===view));
 for(const b of filters){
   b.setAttribute('aria-pressed',String(b.dataset.filter===kind));
   b.hidden=b.dataset.filter!=='all'&&!kinds.has(b.dataset.filter)&&b.dataset.filter!==kind;
 }
 bar.hidden=!inTiles();
 if(bar.hidden)region='';
 for(const button of bar.querySelectorAll('[data-area]'))button.setAttribute('aria-pressed',String(button.dataset.area===region));
 const rows=scope.filter(row=>(kind==='all'||filterKey(row)===kind)&&(!region||row.area===region)).sort((a,b)=>rank(a)-rank(b));
 candidates=rows;
 const fold=!words.length&&!inTiles()&&['all','fresh','regional'].includes(view);
 const first=fold?rows.find(row=>row.family==='tiles'):null;
 shown=first?rows.flatMap(row=>row===first?[{el:hub.querySelector('a'),box:hub}]:row.family==='tiles'?[]:[row]):rows;
 showPage(n);
 matches.value=rows.length+' 款';
 $('#pick').disabled=!shown.length;
 empty.hidden=!!shown.length;
 if(!shown.length){
  const msg=!words.length&&kind==='all'&&view==='starred'?['还没有收藏','点封面右上角的星星，把喜欢的游戏放在这里。']:
    !words.length&&kind==='all'&&view==='recent'?['还没有游玩记录','从大厅进入游戏后，这里会保留最近的入口。']:
    ['没有找到游戏','试试其他关键词或切换游戏范围。'];
  empty.querySelector('h2').textContent=msg[0];empty.querySelector('p').textContent=msg[1];
 }
}
function choose(v,k='all'){
 view=v;kind=k;apply();
 syncRoute();
}
function syncRoute(){
 const route=[view,kind].filter(x=>x!=='all').join('/');
 history.replaceState(hallState(),'',location.pathname+location.search+(route?'#'+route:''));
}
function fromHash(){
 const parts=location.hash.slice(1).split('/');
 view=sections.find(b=>parts.includes(b.dataset.view))?.dataset.view||'all';
 kind=filters.find(b=>parts.includes(b.dataset.filter))?.dataset.filter||'all';
 if(inTiles())search.value='';
 apply(history.state?.page||1);
 if(inTiles()){
   window.scrollTo(0,0);
   bar.querySelector('h2').focus({preventScroll:true});
 }
}
for(const b of sections)b.onclick=()=>{search.value='';choose(b.dataset.view)};
for(const b of filters)b.onclick=()=>choose(view,b.dataset.filter);
search.oninput=()=>apply();
$('#clear').onclick=()=>{search.value='';choose('all');search.focus()};
$('#pick').onclick=()=>{
 if(!candidates.length)return;
 const pool=candidates.length>1?candidates.filter(r=>r!==picked):candidates;
 const next=pool[Math.floor(Math.random()*pool.length)];
 if(!shown.includes(next))choose('regional','tiles');
 showPage(1+Math.floor(shown.indexOf(next)/limit));
 picked?.box.classList.remove('picked');picked=next;
 picked.box.classList.add('picked');picked.el.focus({preventScroll:true});picked.box.scrollIntoView({block:'center'});
};
$('#up').onclick=()=>{window.scrollTo(0,0);search.focus({preventScroll:true})};
window.addEventListener('scroll',()=>$('#up').hidden=scrollY<innerHeight*.7,{passive:true});
function restoreHall(){
 let saved=history.state;
 try{
   const previous=sessionStorage.getItem('arcade.hall.return');
   sessionStorage.removeItem('arcade.hall.return');
   if(!saved&&!location.hash&&previous)saved=JSON.parse(previous);
 }catch{}
 if(!saved||!sections.some(b=>b.dataset.view===saved.view)||
    !filters.some(b=>b.dataset.filter===saved.kind))return fromHash();
 view=saved.view;
 kind=saved.kind;
 region=inTiles()&&Object.hasOwn(regions,saved.region)?saved.region:'';
 search.value=typeof saved.search==='string'?saved.search:'';
 apply(Number.isSafeInteger(saved.page)?saved.page:1);
 syncRoute();
}
window.addEventListener('hashchange',fromHash);
restoreHall();
catalog.dataset.ready='';
let pushed=false,refreshing=false;
function render(games){
 let total=0;
 for(const [key,v] of Object.entries(games)){
   total+=v.online;
   const slot=$('#'+key);if(!slot)continue;
   slot.textContent=v.active?v.active+((key==='fog'||key==='relay')?' 人阅读中':key==='dungeon'?' 人冒险中':slot.closest('[data-online]')?' 局进行中':slot.closest('[data-new]')?' 人游玩中':' 局对战中'):v.online?v.online+' 人在线':initial[key];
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
 if(!pad.hidden){if(e.key==='Escape')toggle(false);return}
 if(e.target===search){
   if(e.key==='Escape'){e.preventDefault();search.value='';apply();search.blur()}
   if(e.key==='Enter'&&shown.length===1){e.preventDefault();shown[0].el.click()}
   return;
 }
 if(e.target.closest?.('input,select,textarea,[contenteditable=true],#arcade-chat'))return;
 if(e.key==='/'){e.preventDefault();search.focus();search.select()}
 if(e.code==='KeyB'){e.preventDefault();toggle(true)}
});
window.addEventListener('pageshow',e=>{
 refresh();
 if(e.persisted){
   try{sessionStorage.removeItem('arcade.hall.return')}catch{}
   apply(page);
 }
});
window.addEventListener('visibilitychange',refresh);setInterval(refresh,5000);
