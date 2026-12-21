'use strict';
(()=>{
const T=Tenpin,$=id=>document.getElementById(id),canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d');
const panel=$('panel'),names={short:'残局挑战',tour:'十格巡回',duo:'同屏轮流',cpu:'挑战电脑'};
const labels=['站位','准星','旋转','力度'],steps=[1,.5,1,1],mins=[-4,-4,-4,1],maxs=[4,4,4,3];
globalThis.window?.ArcadeSolo?.track?.('sport',()=>s);
let s,mode='menu',shot,delay=0,choice=0,a,selected=1,audio,preview,feedback='',last=0;
function storage(key,value){
 try{
   if(value===undefined)return localStorage.getItem('tenpin-'+key);
   localStorage.setItem('tenpin-'+key,value)
 }catch{$('notice').textContent='存储不可用，本次进度可能无法保留'}
}
let sound=storage('audio')!=='off',saved=T.load(storage('game'));
const number=(key,max)=>{const v=Number(storage(key));return Number.isInteger(v)&&v>=0&&v<=max?v:0};
let cleared=number('stars',255),best=number('best',300);
function audioReady(){
 if(sound)try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}
}
function tone(hz,d=.1,end=hz,type='sine',offset=0){
 if(!audio||!sound)return;
 const t=audio.currentTime+offset,o=audio.createOscillator(),g=audio.createGain();
 o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(end,t+d);
 g.gain.setValueAtTime(.065,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g).connect(audio.destination);o.start(t);o.stop(t+d)
}
function soundText(){$('sound').textContent='音效 '+(sound?'开':'关')}
soundText();
$('sound').onclick=()=>{sound=!sound;storage('audio',sound?'on':'off');soundText();audioReady();tone(660)};
function state(m){mode=m;window.ArcadeSolo?.active(m==='play');$('pause').hidden=m!=='play';last=0}
function popup(title,body,buttons){
 panel.replaceChildren();
 for(const [tag,text] of [['h2',title],['p',body]]){
   const el=document.createElement(tag);el.textContent=text;panel.append(el)
 }
 buttons.forEach(([text,fn],i)=>{
   const b=document.createElement('button');b.textContent=text;if(!i)b.className='hot';
   b.onclick=()=>{panel.close();fn()};panel.append(b)
 });
 panel.showModal()
}
panel.oncancel=e=>e.preventDefault();
function menu(){
 state('menu');$('play').hidden=true;$('home').hidden=false;
 $('record').textContent='残局 ★ '+T.count(cleared)+' / 8　·　个人最佳 '+best+' 分';
 $('resume').hidden=!saved;
 if(saved)$('resume').textContent='继续 · '+names[saved.mode]+(saved.mode==='tour'?' 第 '+(saved.level+1)+' 站':'');
 $('oil').textContent=T.oils[choice]
}
$('prev').onclick=()=>{choice=(choice+3)%4;menu()};
$('next').onclick=()=>{choice=(choice+1)%4;menu()};
const lockedAim=()=>s.mode==='short'&&T.puzzles[s.level].lock;
const bot=()=>s.mode==='cpu'&&s.turn===1;
const who=i=>s.mode==='cpu'?(i?'电脑':'你'):'玩家'+(i+1);
function checkpoint(){
 if(s.mode==='short')return;
 saved=s.done?(s.mode==='tour'&&T.result(s)>0&&s.level<2?T.fresh('tour',s.level+1):s.mode==='tour'&&T.result(s)<0?T.fresh('tour',s.level):null):T.load(T.save(s));
 storage('game',saved?T.save(saved):'')
}
function start(next){
 s=next;shot=null;delay=0;selected=1;feedback='';$('flash').textContent='';
 $('home').hidden=true;$('play').hidden=false;state('play');checkpoint();prepare()
}
function restart(){start(T.fresh(s.mode,s.level,s.oil))}
for(const m of Object.keys(names))$(m).onclick=()=>{
 audioReady();
 const go=()=>start(T.fresh(m,m==='short'?Math.max(0,T.puzzles.findIndex((_,i)=>!(cleared&1<<i))):0,choice));
 if(m!=='short'&&saved)popup('开始新比赛？','将替换当前的长局存档。',[['继续原局',()=>start(saved)],['替换并开局',go],['返回',menu]]);
 else go()
};
$('resume').onclick=()=>{audioReady();start(saved)};
function resume(){state('play');audioReady();if(document.activeElement?.closest('header'))document.activeElement.blur()}
function pause(){
 if(mode!=='play')return;
 state('paused');
 popup('已暂停',s.mode==='short'?'本球暂停中':'每球落定后自动保存。重开会重置本场分数。',[['继续游戏',resume],['重新开始',restart],['返回菜单',menu]])
}
$('pause').onclick=pause;
window.addEventListener('blur',pause);window.addEventListener('arcade-pause',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
$('help').onclick=()=>{
 const playing=mode==='play';if(playing)state('paused');
 popup('瞄准一号瓶旁的空隙','站位决定起点，准星是直线经过前排的位置。点球道或用方向键微调，空格投球。后四关锁定站位和准星。旋转负数向左、正数向右，慢球弯得更急。球道有轻微侧偏，蓝色油区会随投球缩短，虚线只预测前段。\n\n残局只有一次机会。巡回三站分别要达到 120、175、225 分。对战每格换人，总分高者胜。\n\n首球全中 X 加后两球，次球补中 / 加下一球，待结算显示 …。第十格全中再投两球，补中再投一球。Esc 暂停。',[[playing?'继续游戏':'知道了',playing?resume:menu]])
 window.ArcadeSolo?.guide?.('#panel>h2');
};
function prepare(){
 a=bot()?T.cpu(s):[0,lockedAim()||0,0,2];if(lockedAim())selected=2;delay=bot()?1050:0;
 update();draw()
}
function update(){
 const fs=s.fs[s.turn],idx=fs.length&& !T.complete(fs.at(-1),fs.length-1)?fs.length-1:fs.length;
 const short=s.mode==='short';
 $('info').textContent=T.oils[s.oil]+' · '+(short?'残局 '+(s.level+1)+'/8':s.mode==='tour'?'第 '+(s.level+1)+' 站 ≥ '+T.goals[s.level]+' 分':names[s.mode]);
 $('turn').textContent=short?T.puzzles[s.level].name+' · 一球清台':s.done?'比赛结束':who(s.turn)+' · 第 '+(idx+1)+' 格 / 第 '+((fs[idx]?.length||0)+1)+' 球';
 $('status').textContent=feedback||(lockedAim()?'站位和准星锁定！只用旋转和力度清台。':short?'瞄准剩余的 '+T.count(s.rack)+' 个瓶，弯球可绕出新线路。':'试试准星 +0.5，打进前排两瓶之间。');
 $('sheet').replaceChildren();
 if(short)$('sheet').textContent=T.puzzles.map((p,i)=>i===s.level?'◆':cleared&1<<i?'★':'◇').join('　');
 else s.fs.forEach((frames,j)=>{
   const row=document.createElement('div'),{sums,total}=T.score(frames);row.className='row';
   function cell(txt,on=false){const d=document.createElement('div');if(on)d.className='now';d.textContent=txt;row.append(d);return d}
   cell(who(j),j===s.turn&&!s.done);
   for(let i=0;i<10;i++){
     const f=frames[i],d=cell(f?T.marks(f):i+1,i===idx&&j===s.turn&&!s.done);
     const v=document.createElement('strong');v.textContent=f?sums[i]??'…':'·';d.append(v)
   }
   cell(total);$('sheet').append(row)
 });
 adjust()
}
function adjust(){
 preview=T.simulate(s.rack,s.oil,a,true,T.wear(s));
 const locked=!!shot||bot()||s.done;
 $('throw').disabled=locked;$('throw').textContent=shot?'滚动中…':bot()?'电脑瞄准中…':'投球　空格';
 [...$('controls').children].forEach((row,i)=>{
   row.classList.toggle('selected',selected===i);
   row.children[1].textContent=labels[i]+' '+(i===3?['','轻','中','猛'][a[i]]:(a[i]>0?'+':'')+a[i]);
   row.firstChild.disabled=locked||!!lockedAim()&&i<2||a[i]<=mins[i];row.lastChild.disabled=locked||!!lockedAim()&&i<2||a[i]>=maxs[i]
 })
}
function ready(){return mode==='play'&&!shot&&!bot()&&!s.done}
function change(i,n){
 if(!ready())return;
 if(lockedAim()&&i<2){if(n)return;i=selected===2?3:2}selected=i;a[i]=Math.max(mins[i],Math.min(maxs[i],a[i]+steps[i]*n));adjust();draw();tone(400+i*100,.04)
}
labels.forEach((label,i)=>{
 const r=document.createElement('div');r.className='adjust';
 for(const n of [-1,0,1]){
   const b=document.createElement(n?'button':'strong');
   if(n){b.textContent=n>0?'+':'−';b.ariaLabel=(n>0?'增加':'减少')+label;b.onclick=()=>{change(i,n);b.blur()}}
   r.append(b)
 }
 $('controls').append(r)
});
function launch(){
 shot={time:0,hit:0};$('flash').textContent='';adjust();tone(165,.65,46,'triangle')
}
$('throw').onclick=()=>{if(ready()){audioReady();launch()}};
window.addEventListener('keydown',e=>{
 if(mode!=='play'||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable],dialog')||document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'){e.preventDefault();pause();return}
 if(!ready())return;
 if(e.code==='Space'&&e.target.closest?.('button,a'))return;
 if(!['ArrowUp','ArrowDown','ArrowRight','ArrowLeft','Space'].includes(e.code))return;
 e.preventDefault();
 if(e.code==='Space'){if(!e.repeat)$('throw').click();return}
 if(e.code==='ArrowUp'||e.code==='ArrowDown')change((selected+(e.code==='ArrowUp'?3:1))%4,0);
 else change(selected,e.code==='ArrowRight'?1:-1)
});
function finish(){
 const win=T.result(s),short=s.mode==='short',tour=s.mode==='tour';
 if(short&&win>0){cleared|=1<<s.level;storage('stars',cleared)}
 if(!short){best=Math.max(best,...s.fs.slice(0,s.mode==='cpu'?1:2).map(f=>T.score(f).total));storage('best',best)}
 const title=short?(win>0?'清台成功':'还差 '+T.count(s.rack)+' 瓶'):tour?(win>0?s.level===2?'巡回冠军':'本站达标':'未达目标'):win===0?'平局':who(win>0?0:1)+'获胜';
 const buttons=[];
 if(win>0&&(short||tour&&s.level<2))buttons.push([short?'下一关':'下一站',()=>start(T.fresh(s.mode,(s.level+1)%8))]);
 buttons.push(['再来一局',restart],['返回菜单',menu]);
 state('end');popup(title,short?'已攻克 '+T.count(cleared)+' / 8 关':s.fs.map(f=>T.score(f).total).join(' 比 ')+' 分'+(tour?'　目标 '+T.goals[s.level]+' 分':''),buttons)
}
function tick(dt){
 if(!shot){if(bot()&&(delay-=dt)<=0)launch();return}
 const len=preview.frames.length;
 shot.time+=dt*.066;
 while(preview.hits[shot.hit]<=shot.time){tone(580+shot.hit*57,.15,125,'triangle');shot.hit++}
 if(shot.time>=len&&!shot.settled){
   shot.settled=true;
   const n=preview.hits.length,clear=!preview.left;
   shot.text=s.mode==='short'&&clear?'清台！':n===10?'全中！':clear?'补中！':preview.gutter?'落沟':n+' 瓶';
   $('flash').textContent=shot.text;
   if(clear)[440,554,659,880].forEach((f,i)=>tone(f,.32,f,'triangle',i*.072));else tone(n?330:150,.23,n?440:70)
 }
 if(shot.time>=len+45){
   feedback=who(s.turn)+' · '+shot.text+'　'+(preview.left?'击倒 '+preview.hits.length+' 瓶':'漂亮的线路！');
   T.roll(s,preview.left);shot=null;checkpoint();$('flash').textContent='';
   if(s.done){update();finish()}else prepare()
 }else draw(preview.frames[Math.min(len-1,Math.floor(shot.time))])
}
function frame(now){
 if(mode==='play'){tick(last?Math.min(60,now-last):0);last=now}
 requestAnimationFrame(frame)
}
// Project the boards and pin deck into the same lane coordinates.
const scale=y=>64-y*1.24,X=(x,y)=>480+x*scale(y),Y=y=>716-23*y+.162*y*y;
function aim(e){if(!ready()||lockedAim())return;
 if(!ready())return;
 const rect=canvas.getBoundingClientRect();
 a[1]=Math.min(4,Math.max(-4,Math.round(((e.clientX-rect.left)/rect.width*960-480)/scale(24)*2)/2));
 selected=1;adjust();draw()
}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);aim(e)};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))aim(e)};
const c=ctx;
function poly(color,...pts){
 c.fillStyle=color;c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.closePath();c.fill()
}
function strip(color,x1,x2,y1,y2){
 poly(color,[X(x1,y1),Y(y1)],[X(x2,y1),Y(y1)],[X(x2,y2),Y(y2)],[X(x1,y2),Y(y2)])
}
function dot(x,y,r,color,h=r){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,h,0,0,Math.PI*2);c.fill()
}
function grad(g,...colors){colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));return g}
function pin([x,y,t],i){
 const k=scale(y);
 c.save();c.translate(X(x,y),Y(y));c.scale(k,k);
 dot(.09,.09,.61,'#2b133878',.18);
 if(t){c.globalAlpha=Math.max(0,1-t/26);c.rotate((i%2?1:-1)*Math.min(1.7,t*.15));c.translate(0,-Math.sin(t/26*Math.PI)*.7)}
 c.fillStyle=grad(c.createLinearGradient(-.46,0,.46,0),'#99bdda','#fffdf1','#ffffff','#b488aa');
 c.beginPath();c.moveTo(-.28,0);
 c.bezierCurveTo(-.78,-.93,-.04,-1.11,-.25,-1.78);
 c.bezierCurveTo(-.52,-2.61,.52,-2.61,.25,-1.78);
 c.bezierCurveTo(.04,-1.11,.78,-.93,.28,0);
 c.closePath();c.strokeStyle='#50304b';c.lineWidth=.042;c.stroke();c.fill();
 c.fillStyle='#f3294f';c.fillRect(-.23,-1.71,.46,.13);c.fillRect(-.22,-1.51,.44,.09);
 c.restore()
}
function draw(f){
 const bg=grad(c.createLinearGradient(0,0,0,800),'#201641','#653460','#161432','#080c21');
 c.fillStyle=bg;c.fillRect(0,0,960,800);
 for(let i=0;i<30;i++){
   const top=46+(i*997%115);c.fillStyle='#15132e';c.fillRect(i*34,top,33,310);
   for(let j=0;j<6;j++){c.fillStyle=(i+j)%3?'#39274d':'#ffc478';c.fillRect(i*34+6,top+j*22+7,8,7)}
 }
 for(const side of [-1,1]){
   strip('#251737',side*6,side*22,-4,32);
   for(let i=7;i<22;i+=2)strip(i%4===1?'#733768':'#412954',side*i,side*(i+.12),-4,32);
   c.shadowColor='#ff4682';c.shadowBlur=22;
   strip('#ff5585',side*6,side*6.12,-4,32);c.shadowBlur=0;
   strip('#100d29',side*4.95,side*5.98,-4,32);
   strip('#70ffe4',side*5.83,side*5.89,-4,32);
   for(let i=0;i<3;i++){
     const x=480+side*321,y=230+i*43;
     poly('#ffae6d',[x-26,y],[x,y-19],[x+26,y],[x+26,y+10],[x,y-9],[x-26,y+10])
   }
 }
 c.fillStyle='#140e2c';c.fillRect(290,18,380,94);
 c.strokeStyle='#fd568e';c.lineWidth=4;c.strokeRect(290,18,380,94);
 c.textAlign='center';c.font='bold 30px system-ui';c.fillStyle='#68ffdf';c.shadowBlur=14;c.shadowColor='#41e3dd';
 c.fillText('★　'+T.oils[s.oil]+'　★',480,60);c.shadowBlur=0;
 c.font='bold 20px system-ui';c.fillStyle='#ffdb99';c.fillText(s.mode==='short'?'剩余 '+T.count(s.rack)+' 瓶  /  仅一球':'油区缩短 '+T.wear(s).toFixed(1)+' 格  ·  剩 '+T.count(s.rack)+' 瓶',480,94);
 for(let i=-10;i<10;i++){
   strip(['#d98851','#e79859','#eda760','#e79b53'][Math.abs(i)%4],i/2,(i+1)/2,-4,31);
   strip('#69234334',i/2,i/2+.023,-4,31);
   for(let j=0;j<6;j++)strip('#62254644',i/2,(i+1)/2,j*5+i%4,j*5+i%4+.05)
 }
 for(let i=-10;i<10;i++){
   for(let y=0;y<23;y+=.5){
     const oil=T.oilAt(s.oil,i/2+.25,y,T.wear(s));
     if(oil)strip('rgba(0,142,220,'+oil*.6+')',i/2,(i+1)/2,y,y+.51)
   }
 }
 strip('#fff7d5',-5,5,-.1,0);
 for(let i=-3;i<=3;i++){
   const x=X(i,10),y=Y(10)+Math.abs(i)*12;
   poly('#683b46',[x,y-16],[x-8,y],[x+8,y]);
   dot(X(i,4),Y(4),4,'#422644')
 }
 if(!f){
   const x=X(a[1],24),y=Y(24)+14;
   poly('#fff9e1',[x,y],[x-11,y+17],[x+11,y+17]);
   for(let i=3;i<preview.frames.length;i+=4){
     const b=preview.frames[i];if(b.y>=20)break;
     dot(X(b.x,b.y),Y(b.y),scale(b.y)*.088,b.gutter?'#ff2849':'#ffffda')
   }
 }
 const rack=f?f.rack:T.pins.map(([x,y],i)=>s.rack&1<<i?[x,y,0]:null);
 const b=f||{x:a[0],y:0},k=scale(b.y);
 function ball(){
   if(b.y>31)return;
   c.save();c.translate(X(b.x,b.y),Y(b.y));c.scale(k,k);
   dot(0,0,.86,'#1b123979',.28);c.translate(0,b.gutter?-.18:-.69);
   dot(0,0,.73,grad(c.createRadialGradient(-.3,-.38,.01,0,0,.76),'#fff2ab','#ff684c','#dc1b59','#410f48'));
   c.rotate(b.y*.9);
   for(const [x,y] of [[-.17,-.2],[.14,-.2],[0,.12]])dot(x,y,.092,'#3b1239');
   c.restore()
 }
 let shown=false;
 for(let i=9;i>=0;i--)if(rack[i]){
   if(!shown&&rack[i][1]<b.y){ball();shown=true}
   pin(rack[i],i)
 }
 if(!shown)ball()
}
menu();requestAnimationFrame(frame)
})();
