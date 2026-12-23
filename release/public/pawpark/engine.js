'use strict';
const PawPark=(()=>{
 const names='布丁 饼干 麦芽 雪球 可可 花生 云朵 黑糖 桃酥 薄荷 奶盖 蜜柚 栗子 芝麻 松露 冰沙 焦糖 圆圆 棉花 乌龙 泡芙 海苔 麻薯 柚子 汤圆 豆豆 年糕 蜜糖 核桃 蛋挞 奶茶 豆乳'.split(' ');
 const tricks=[
   ['howl','嚎叫','补 1 只狗，掷 1 枚'],
   ['walk','散步','掷 2 枚，可加 1 枚'],
   ['run','奔跑','掷 3 枚，可反复加 1 枚'],
   ['over','打滚','重掷后院，可加 1 枚'],
   ['fetch','叼回','掷 8 枚，选一种点数'],
   ['beg','讨食','拿 1 份零食，每爪再加 1'],
   ['dig','挖洞','每爪可调后院骰 ±1，再掷 2 枚'],
   ['retrieve','取物','按牌顶点数放 1 枚，再掷 2 枚'],
   ['track','追踪','掷 3 枚，可花零食部分重掷'],
   ['trot','小跑','可移动一枚狗身骰，再掷 2 枚'],
   ['bolt','疾驰','预留 3～12 枚，逐枚掷'],
   ['dogpile','叠罗汉','拿 2 枚加自己 1 枚重掷，可重复'],
   ['chase','追逐','从 1 枚起，每次多掷 1 枚'],
   ['sprint','冲刺','每只未填满狗掷 1 枚，可重复'],
   ['guard','守卫','先报数再掷 4 枚，丢掉大点'],
   ['scavenge','拾荒','掷 4 枚，可丢低于后院总数的骰'],
   ['search','搜寻','掷 7 枚，选出总和为 8 的骰'],
   ['hunt','狩猎','掷 2 枚，每爪加 1，只分配 2 枚'],
   ['stay','待命','每张其他背面牌给 1 份零食'],
   ['gobble','狼吞','拿 7 份，退还最大空位点数份'],
   ['dead','装睡','掷 1 枚，埋下未爆得等点零食'],
   ['chew','咀嚼','零食翻倍，再拿 1 份']
 ];
 const sets=[
   ['base','领养日 · 基础','walk run fetch beg'],
   ['park','狗狗公园','dig chase guard chew'],
   ['agility','敏捷赛','trot bolt fetch gobble'],
   ['field','猎场','retrieve sprint hunt stay'],
   ['club','犬舍俱乐部','track dogpile search beg'],
   ['pups','幼犬围栏','retrieve bolt scavenge dead'],
   ['random','随机组合'],['all','自由跑 · 同色叠牌']
 ];
 const colors=[['walk','dig','retrieve','track','trot'],['run','bolt','dogpile','chase','sprint'],['fetch','guard','scavenge','search','hunt'],['beg','stay','gobble','dead','chew']];
 function mix(list){
   const a=list.slice();
   for(let i=a.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
   return a;
 }
 function layout(set){
   const row=sets.find(r=>r[0]===set);
   if(!row)throw Error('未知行动组合');
   const groups=colors.map((group,i)=>row[2]?[row[2].split(' ')[i]]:mix(group));
   const stacks=[['howl'],groups[0],groups[1],['over'],groups[2],groups[3]];
   return {set,stacks,tiles:stacks.map(([key])=>({key,up:true,treats:0}))};
 }
 const cardName=key=>tricks.find(t=>t[0]===key)[1];
 const cards='26 56 35 34 16 145 645 235 134 253 6253 12 13 14 15 23 24 25 36 45 46 126 135 136 146 156 234 236 246 256 345 346'.split(' ').map((r,id)=>({name:names[id],rules:[...r].map(Number),paws:Math.max(0,r.length-2)}));
 const full=d=>d.a.every(Boolean);
 const total=p=>p.yard.reduce((a,b)=>a+b,0);
 const paws=p=>p.dogs.reduce((n,d)=>n+cards[d.id].paws,0);
 const supply=s=>40-s.dice.length-s.players.reduce((n,p)=>n+p.yard.length+p.dogs.reduce((v,d)=>v+d.a.filter(Boolean).length,0),0);
 const food=s=>20-s.players.reduce((n,p)=>n+p.treats,0)-s.tiles.reduce((n,t)=>n+t.treats,0);
 const label=(s,i)=>s.players[i].robot?'d0g':s.mode==='online'?i+1+' 号':i?'电脑':'你';
 const roll=()=>1+Math.floor(Math.random()*6);
 function draw(s,p){
   if(p.dogs.length+p.score>=6)return;
   const id=s.deck[s.cursor++];
   s.top=s.deck[s.cursor];p.dogs.push({id,a:cards[id].rules.map(()=>0)});
 }
 function start(n,mode=n===1?'solo':'bot',level=1,set="base"){
   if(!Number.isInteger(n)||n<1||n>4||(mode==='solo')!==(n===1))throw Error('限1～4人');
   const deck=cards.map((_,i)=>i);
   for(let i=deck.length-1;i;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
   const s={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),version:3,mode,level,deck,cursor:0,
     players:[],...layout(set),round:1,first:0,turn:0,dice:[],phase:'pick',trick:'',extra:false,retry:false,step:0,opening:[],finish:''};
   for(let i=0;i<n;i++){
     const p={bot:mode==='bot'&&i>0,score:0,won:[],dogs:[],yard:[],treats:1};
     draw(s,p);draw(s,p);s.players.push(p);
   }
   let tied=s.players.map((_,i)=>i);
   do{
     const results=tied.map(seat=>({seat,x:roll()}));
     s.opening.push(results);
     for(const {seat,x} of results)s.players[seat].yard=[x];
     const high=Math.max(...results.map(v=>v.x));
     tied=results.filter(v=>v.x===high).map(v=>v.seat);
   }while(tied.length>1);
   s.first=s.turn=tied[0];
   if(mode==='solo'){
     const robot={robot:true,bot:true,score:0,won:[],dogs:[],yard:[],treats:level};
     s.players.push(robot);
     if(robot.treats>=2){robot.treats-=2;robot.won.push(deck[s.cursor++]);robot.score++}
   }
   s.note=s.opening.map(batch=>batch.map(v=>label(s,v.seat)+'掷出 '+v.x).join('，')).join(' · 重掷 ')+' · '+label(s,s.first)+'先手';
   return s;
 }
 function freeSpots(p,filled){
   return p.dogs.flatMap((d,j)=>d.a.flatMap((x,k)=>Boolean(x)===filled?[j+':'+k]:[]));
 }
 function haveDice(p){return p.yard.length||freeSpots(p,true).length}
 function subsets(dice,accept){
   const out=[];
   for(let mask=1;mask<1<<dice.length;mask++){
     const list=dice.filter((_,i)=>mask>>i&1);
     if(accept(list))out.push(mask);
   }
   return out;
 }
 function advanced(s,p){
   switch(s.phase){
     case 'dig':return ['skip',...s.players.flatMap((v,j)=>v.yard.flatMap((x,k)=>[
       'lower:'+j+':'+k,...(x<6?['raise:'+j+':'+k]:[])]))];
     case 'trot':return ['skip',...freeSpots(p,true).map(pos=>'from:'+pos)];
     case 'move':return ['skip',...freeSpots(p,false).map(pos=>'to:'+pos)];
     case 'guard':return [1,2,3,4,5,6].map(x=>'limit:'+x);
     case 'bolt':return Array.from({length:10},(_,i)=>'count:'+(i+3));
     case 'dogpile':return [...p.yard.map((x,i)=>'digup:'+i),...freeSpots(p,true).map(pos=>'lift:'+pos)];
     case 'retrieve':return [...new Set(cards[s.top].rules)].map(x=>'take:'+x);
     case 'search':{
       const sets=subsets(s.dice,list=>list.reduce((a,b)=>a+b,0)===8);
       return sets.length?sets.map(m=>'group:'+m):['miss'];
     }
     case 'filter':return ['filter'];
   }
 }
 function describe(s,key){
   const [op,a,b]=key.split(':'),p=s.players[s.turn];
   const spot=()=>cards[p.dogs[a].id].name+' 第'+(+b+1)+'格';
   const selected=()=>s.dice.filter((_,i)=>a>>i&1).join('、');
   switch(op){
     case 'skip':return '跳过，掷 2 枚';
     case 'lower':case 'raise':{
       const x=s.players[a].yard[b];
       return label(s,+a)+' 后院 '+x+' → '+(op==='raise'?x+1:x===1?'移除':x-1);
     }
     case 'from':case 'lift':return '取 '+spot();
     case 'to':return '移到 '+spot();
     case 'limit':return '保留 ≤'+a;
     case 'count':return '留 '+a+' 枚';
     case 'digup':return '取后院 '+p.yard[a]+' 点';
     case 'take':return '取 '+a+' 点';
     case 'group':return '保留 '+selected();
     case 'miss':return '无解，丢弃全部';
     case 'filter':return '丢弃大于 '+s.limit+' 的骰';
     case 'partial':return '重掷 '+selected();
     case 'discard':return '丢弃 '+s.dice[a]+' 点';
   }
 }
 function options(s){
   if(s.finish)return [];
   const p=s.players[s.turn];
   if(p.robot)return ['d0g'];
   if(s.phase==='pick'){
     const choices=s.tiles.filter(t=>t.up).map(t=>t.key);
     if(p.dogs.some(full))choices.push('score');
     return choices;
   }
   if(s.phase==='extra')return ['more','stop'];
   const out=s.retry&&p.treats?['retry']:[];
   const other=advanced(s,p);
   if(other)return out.concat(other);
   if(s.retry&&p.treats&&s.trick==='track')out.push(...subsets(s.dice,list=>list.length<s.dice.length).map(m=>'partial:'+m));
   if(s.phase==='fetch')return out.concat([...new Set(s.dice)].map(x=>'keep:'+x));
   s.dice.forEach((x,i)=>{
     out.push('yard:'+i);
     if(s.trick==='scavenge'&&x<total(p))out.push('discard:'+i);
     p.dogs.forEach((d,j)=>cards[d.id].rules.forEach((v,k)=>{
       if(!d.a[k]&&v===x)out.push('place:'+j+':'+k+':'+i);
     }));
   });
   return out;
 }
 function clear(p){
   p.yard=[];
   for(const d of p.dogs)d.a.fill(0);
 }
 function endTurn(s){
   s.top=s.deck[s.cursor];
   s.dice=[];s.extra=false;s.retry=false;s.phase='pick';s.trick='';
   s.turn=(s.turn+1)%s.players.length;
   if(s.turn===s.first)s.round++;
   const left=s.tiles.filter(t=>t.up);
   if(left.length===1){
     if(food(s)>0)left[0].treats++;
     for(const [i,t] of s.tiles.entries()){
       const stack=s.stacks[i];
       if(!t.up&&s.set==='all'&&stack.length>1){stack.push(stack.shift());t.key=stack[0]}
       t.up=true;
     }
     s.event.reset=left[0].key;
   }
   if(!supply(s)){
     s.players.forEach(clear);s.event.shortage=true;s.note+=' · 骰池空了，全员清骰';
   }
 }
 function win(s,p){
   if(p.score!==6)return false;
   s.finish=label(s,s.turn)+'率先计分 6 只，获胜！';
   s.winner=s.turn;s.phase='end';return true;
 }
 function score(s,p){
   const ids=p.dogs.filter(full).map(d=>d.id);
   p.won.push(...ids);p.score=p.won.length;
   p.dogs=p.dogs.filter(d=>!full(d));
   for(const id of ids)draw(s,p);
   s.event.scored=ids;
   s.note=label(s,s.turn)+'计分 '+ids.length+' 只 · 已完成 '+p.score+'/6';
   return win(s,p);
 }
 function move(s,key,random=roll){
   if(!options(s).includes(key))throw Error('当前不能这样操作');
   const [op,j,k,i]=key.split(':'),p=s.players[s.turn];
   s.step++;s.event={key,seat:s.turn,rolled:[]};
   function throwDice(n){
     s.dice=Array.from({length:n},()=>random());
     s.event.rolled=s.dice.slice();s.retry=true;
     s.phase=s.trick==='guard'?'filter':['search','fetch'].includes(s.trick)?s.trick:'assign';
     s.note=label(s,s.turn)+' · '+tricks.find(t=>t[0]===s.trick)[1]+' '+s.dice.join('、');
   }
   function flip(t){
     p.treats+=t.treats;s.event.bonus=t.treats;t.treats=0;t.up=false;
   }
   function extraOrEnd(){
     if(p.dogs.every(full)&&score(s,p))return;
     if(s.thenTwo){
       s.thenTwo=false;
       if(supply(s)){throwDice(Math.min(2,supply(s)));return}
     }
     if(s.trick==='bolt'&&s.reserve){
       if(paws(p)<s.reserve){s.reserve--;throwDice(1);return}
       s.extra=true;
     }
     if(s.extra&&supply(s))s.phase='extra';
     else endTurn(s);
   }
   function pile(){
     s.extra=true;
     if(haveDice(p)){s.phase='dogpile';s.note='选一枚自己的骰子一同掷出'}
     else throwDice(Math.min(2,supply(s)));
   }
   function repeat(){
     if(s.trick==='dogpile'){pile();return}
     const n=s.trick==='sprint'?p.dogs.filter(d=>!full(d)).length:s.trick==='chase'?++s.chase:1;
     s.extra=['chase','sprint','run'].includes(s.trick);
     if(!n){endTurn(s);return}
     if(s.trick==='bolt')s.reserve--;
     throwDice(Math.min(n,supply(s)));
   }
   function takeFood(count){
     const amount=Math.min(count,food(s));
     p.treats+=amount;return amount;
   }
   if(op==='skip'){throwDice(Math.min(2,supply(s)));return}
   if(op==='lower'||op==='raise'){
     const v=s.players[j];v.yard[k]+=op==='lower'?-1:1;
     if(!v.yard[k])v.yard.splice(+k,1);
     if(total(v)>7){clear(v);s.event.bustSeat=+j;if(v===p){s.note='挖洞爆掉';endTurn(s);return}}
     if(!--s.adjust||!s.players.some(v=>v.yard.length))throwDice(Math.min(2,supply(s)));
     return;
   }
   if(op==='from'){s.origin=[+j,+k];s.phase='move';return}
   if(op==='to'){
     const [a,b]=s.origin;p.dogs[a].a[b]=0;p.dogs[j].a[k]=cards[p.dogs[j].id].rules[k];
     throwDice(Math.min(2,supply(s)));return;
   }
   if(op==='take'){s.dice=[+j];s.phase='assign';s.thenTwo=true;s.retry=false;return}
   if(op==='limit'){s.limit=+j;throwDice(Math.min(4,supply(s)));return}
   if(op==='count'){s.reserve=Math.min(+j,supply(s))-1;throwDice(1);return}
   if(op==='digup'||op==='lift'){
     if(op==='digup')p.yard.splice(+j,1);else p.dogs[j].a[k]=0;
     throwDice(Math.min(3,supply(s)));return;
   }
   if(op==='group'||op==='miss'||op==='filter'||op==='discard'){
     s.dice=s.dice.filter((v,a)=>op==='filter'?v<=s.limit:op==='discard'?a!==+j:op==='group'&&(+j>>a&1));
     s.phase='assign';s.retry=false;
     if(!s.dice.length)extraOrEnd();
     return;
   }
   if(op==='partial'){
     p.treats--;
     s.dice=s.dice.map((x,a)=>{
       if(!(+j>>a&1))return x;
       const v=random();s.event.rolled.push(v);return v;
     });
     s.note='追踪重掷 · '+s.dice.join('、');return;
   }
   if(op==='d0g'){
     const x=random(),t=s.tiles[x-1];s.event.rolled=[x];
     s.note='d0g 掷出 '+x;
     if(t.up){flip(t);s.note+=' · 翻下'+cardName(t.key)}
     else{s.note+=' · 命中背面';p.won.push(s.deck[s.cursor++]);p.score++}
     if(p.treats>=2&&p.score<6){p.treats-=2;p.won.push(s.deck[s.cursor++]);p.score++}
     if(!win(s,p))endTurn(s);
     return;
   }
   if(op==='score'){if(!score(s,p))endTurn(s);return}
   if(op==='stop'){s.note=label(s,s.turn)+'结束行动';endTurn(s);return}
   if(op==='more'){repeat();return}
   if(op==='retry'){p.treats--;throwDice(s.dice.length);return}
   if(s.phase==='pick'){
     flip(s.tiles.find(t=>t.key===op));s.trick=op;
     s.note=label(s,s.turn)+' · '+cardName(op);
     s.chase=0;s.adjust=paws(p);s.reserve=0;s.thenTwo=false;
     if(['beg','stay','gobble','chew'].includes(op)){
       const before=p.treats;
       if(op==='gobble'){
         takeFood(7);
         const highest=Math.max(0,...p.dogs.flatMap(d=>cards[d.id].rules.filter((x,a)=>!d.a[a])));
         p.treats=Math.max(0,p.treats-highest);
       }else takeFood(op==='beg'?1+paws(p):op==='stay'?s.tiles.filter(t=>!t.up).length-1:p.treats+1);
       s.note+=' · 零食 '+before+' → '+p.treats;endTurn(s);return;
     }
     if(op==='guard'||op==='bolt'||op==='retrieve'||
        op==='dig'&&s.adjust&&s.players.some(v=>v.yard.length)||
        op==='trot'&&freeSpots(p,true).length&&freeSpots(p,false).length){s.phase=op;return}
     if(op==='dogpile'){pile();return}
     if(op==='chase'||op==='sprint'){repeat();return}
     if(op==='howl')draw(s,p);
     s.extra=['walk','run','over'].includes(op);
     s.toPlace=op==='hunt'?2:0;
     const count={howl:1,walk:2,run:3,over:p.yard.length,fetch:8,dig:2,trot:2,track:3,
       search:7,scavenge:4,hunt:2+paws(p),dead:1}[op];
     if(op==='over')p.yard=[];
     if(count)throwDice(Math.min(count,supply(s)));
     else{s.phase='extra';s.note='后院为空，可加掷 1 枚'}
     return;
   }
   s.retry=false;
   if(op==='keep'){
     s.dice=s.dice.filter(x=>x===+j);s.phase='assign';s.note='叼回 '+s.dice.length+' 枚 '+j+' 点';return;
   }
   if(op==='place'){
     const d=p.dogs[j],x=s.dice.splice(+i,1)[0];d.a[k]=x;
     s.note=cards[d.id].name+' 收到 '+x+' 点';
   }else{
     const x=s.dice.splice(+j,1)[0];p.yard.push(x);s.event.yard=p.yard.slice();
     s.note=x+' 点送入后院';
     if(total(p)>7){
       s.event.bust=true;s.note=label(s,s.turn)+'后院 '+total(p)+' 点爆掉，清空后院和未计分骰';
       clear(p);endTurn(s);return;
     }
   }
   if(s.trick==='dead'&&op==='yard')takeFood(s.event.yard.at(-1));
   if(s.trick==='hunt'&&!--s.toPlace)s.dice=[];
   if(s.dice.length)return;
   extraOrEnd();
 }
 function bot(s){
   const keys=options(s),p=s.players[s.turn];
   if(p.robot)return 'd0g';
   if(s.phase==='pick'){
     return ['score',total(p)>=4?'over':'',p.dogs.length<3?'howl':'','fetch',
       !p.treats?'beg':'','walk','over','run','howl','beg'].find(k=>keys.includes(k))||keys[0];
   }
   if(s.phase==='extra')return total(p)<3&&!p.dogs.some(full)?'more':'stop';
   if(!['assign','fetch'].includes(s.phase))return keys.find(k=>k!=='retry');
   const places=keys.filter(k=>k.startsWith('place:'));
   const missing=x=>p.dogs.reduce((n,d)=>n+cards[d.id].rules.filter((v,i)=>v===x&&!d.a[i]).length,0);
   const hits=s.dice.filter(x=>missing(x));
   if(keys.includes('retry')&&!hits.length)return 'retry';
   if(s.phase==='fetch'){
     const value=x=>Math.min(missing(x),s.dice.filter(v=>v===x).length)*10-x*Math.max(0,s.dice.filter(v=>v===x).length-missing(x));
     return 'keep:'+s.dice.slice().sort((a,b)=>value(b)-value(a))[0];
   }
   return places.find(k=>p.dogs[k.split(':')[1]].a.filter(x=>!x).length===1)||places[0]||'yard:'+s.dice.indexOf(Math.min(...s.dice));
 }
 function progress(s,seat){
   const p=s.players[seat],active=!s.finish&&seat===s.turn;
   return {active,robot:!!p.robot,score:p.score,treats:p.treats,won:p.won.slice(),
     yard:p.yard.slice(),dice:active?s.dice.slice():[],dogs:p.dogs.map(d=>({id:d.id,a:d.a.slice()}))};
 }
 return {progress,sets,describe,cards,tricks,start,options,move,full,bot,total,paws,label,supply,food};
})();
if(typeof module!=='undefined')module.exports=PawPark;
