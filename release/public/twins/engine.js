'use strict';
(function(root){
const regions=['初阳庭','折光渡','镜湖殿','暮潮塔','鸣弦谷','星轨庭'];
const levels=[];
function island(name,tip,sun,moon,paired=false){
  const tiles=[sun,moon].map(s=>s.replaceAll('/',''));
  const pos=k=>tiles.map(t=>t.indexOf(k));
  const linked=tiles.some(t=>t.includes('K'));
  const start={p:pos('S'),c:pos(linked?'K':'X'),time:0,gem:false};
  const id=levels.length;
  levels.push({id,name,tip,tiles,start,region:regions[id/5|0],swap:tiles.some(t=>t.includes('P')),
    linked,paired,sockets:pos('k'),glint:pos('*')});
}
island('隔水相逢','让光灵向右踩住金色圆盘。等影灵走过同色门，再一起去各自的光环。',
'......./..--.../.S-a-E./...-.../...*.../.......',
'......./....-../.S-A-E./.--.-../......./.......');
island('借一束光','影灵穿过金门后，去踩青色菱盘，让光灵通过青门。',
'......./.S-a.../..--.../...B.../..*--E./.......',
'......./..---E./..b.-../..A..../.S-..../.......');
island('石上花','从石箱后方推它到圆盘上。箱子只能推，无法拉回。',
'......./....*-./.S-X-a./...-.../..-E.../.......',
'......./....-E./..--A../..-..../.S--.../.......');
island('借道而行','先用箱子替光灵压盘，影灵才能安心穿门并为同伴开路。',
'......./..--B-E/..-..../.SX-a../.--*-../.......',
'......./.S--.../...A.../..-b-E./..--.../.......');
island('悬花密室','绕到两个箱子后方。推之前先找好落脚点，别急着进入门后的窄路。',
'...a.../.---.../.--X--./.S--.B./..*..E./.......',
'......./..-S-../..-X--b/..--.../...A.../...-E..');

island('错岸','任一精灵站上紫色双箭头时可换位。让另一只先走到断路对岸所对应的位置。',
'......./...P-../.S--.-E/.....-./.....*./.......',
'......./..-E.--/.....-./....-S./....--./.......');
island('隔空拾星','先在两座岛间对好位置，再换位。两侧落点都要有石砖。',
'......./.--P.../.S.-.../....--./....-E./.......',
'......./...-E*./.....-./..S---./..--.../.......');
island('彼岸石','箱子不会跟着换位。出发前，给同伴的落点开门。',
'......./..-P.../.SX-a../.....-./....-E./.......',
'......./..EA.../..*..../....--./.S----./.......');
island('归航','让箱子压住金盘。换位之后，影灵要亲自去踩菱盘。',
'......./..-P.../.SX-a../....EB-/......./.......',
'......./.E-A.../..-b*../......-/..S----/.......');
island('空舟密室','石箱要留在正确的半岛上。换位之后别忘了帮同伴解除最后的封印。',
'......./.-SP.../.-X..../.--..../..a.EB-/.......',
'......./.E-A.../..-X-../..*b.../......-/.S-----');

island('照影','从银镜格走出时，同伴会同时走一步。左右反向，上下同向，两边都要能走。',
'......./....*-./.S-M-E./..--.../......./.......',
'......./..--.../.E---S./...-.../......./.......');
island('指尖回声','银镜只能在离开时带动对方。利用它推箱，或让同伴先就位。',
'......./..--.../.S-MXa./.---.../...--E./.......',
'......./..-S-../..-.-../.EA-M-./....*../.......');
island('相背而行','让影灵等在可以向左走的位置，镜面会让两人同时靠近出口。',
'......./.S-M.../...-.../...P.-./....-E./.......',
'......./...*.../..E-.../..-M.-./....-S./.......');
island('双镜廊','从镜格移向机关前，先看另一边有没有退路。镜像不会连续触发。',
'......./..-M-BE/..X-.../.Sa-.../.--..../.......',
'......./.E-b.../...A.../.S-M-*./..--.../.......');
island('倒月密室','把光灵送到换位点右侧，给镜像留足空间。换位后再推第二只箱子。',
'......./.S-MP-./.X--.../.a...../....EB-/.......',
'......./..E-A../...-X-./...*b-./......-/.S---M-');

island('听潮','踏上红色沙漏，红门随即开放 4 步。任何一方行动都会消耗潮汐。',
'......./.S-t-*./..---../....-E./......./.......',
'......./....-E./....T../..---../.S-..../.......');
island('潮汐接力','先送影灵到红门前。赶在潮水退去前推箱过门，再绕到箱子下方。',
'......./..-A-E./..-..../.St-*../......./.......',
'......./...--a./.S-TX-./...--../....-E./.......');
island('镜中一刻','两个精灵同步移动只算一步。试试从银镜直接踏上沙漏。',
'......./.S-Mt-./..--.-./....TE./......./.......',
'......./.E-T-../..*.-../...-MS./......./.......');
island('群星归位','先留住金光，再把两只精灵送到换位的两端。需要时可以重新踩下沙漏。',
'......./..-MP-./.SX-a../......./....ET-/.......',
'......./.E-TA../..--t../...*.../......-/.S---M-');
island('永昼密室','趁两岸相连时准备好箱子。踏上沙漏后，两扇红门共用同一段潮汐。',
'......./.S-MP-./.-X-.../.--a.../...EBT-/.......',
'......./.ET-A../...tX-./..*Mb-./......-/.S---M-');

// The last two regions use simultaneous turns. Each player contributes one
// direction or a rest. The clocks, switches and the whole move history advance
// only after the two choices form a legal pair.
function duet(name,tip,sun,moon){island(name,tip,sun,moon,true)}
duet('初合弦','先同时向右走两拍。影灵上台阶时，光灵可以原地等。',
'......./......./.S-I-E./..-..../..*..../.......',
'......./....-E./....-../.S-I-../......./.......');
duet('逆水行舟','光灵从金盘折回左侧，在影灵踏上菱盘时一起反向过桥。',
'......./..-a.../.S-V.../...-.-./..*B-E./.......',
'......./..bA-S./..-..../..V--../....-E./.......');
duet('借来一拍','影灵走到红门中间先停住。光灵往左多退一步，就能向右配合过桥。',
'......./.S-t.../..-..../..I--B./..*..E./.......',
'......./.S-TI-./.....-./..E-Vb./......./.......');
duet('错综回廊','光灵抵达后也能转身。两人从反方向同时进入粉桥，帮影灵脱困。',
'......./.....E./.SX-aV./..I..B./..----./.......',
'......./.E--.../...V.-S/..-b-A./..-..../..*....');
duet('余音密室','先把石箱往右推到金盘，等影灵进门。再绕到下方，将同一只箱子送上菱盘。',
'......./.*..b../.SX-aI./...--I./.....-./.EBTI-.',
'......./.---.../.A.V.../.-.B.../.S.t--E/.......');
duet('星辰牵引','光灵站在箱子左边，影灵站在另一只上面。光向右、影向下，一起连推两拍。',
'......./...*.../...-.../.S-K-k./..--.../..E....',
'......./.S---../....K../.-V--../.E..k../.......');
duet('进退之间','影界至少需要推三次。光灵可以先把箱子推离星座，再绕到另一边把它推回来。',
'......./..---../.S-Kk-./..---../..I-E../.......',
'......./..-V-S./..K..../.--..../.--k.../E-I*...');
duet('折返星桥','先向右合推，再一起往下。影灵踏上沙漏时，光灵要准备接手金盘。',
'......./.---.../.-KI.../.---aV./.-.k.B./.S...E.',
'......./.---S../.*-K-../...At../.bT-k../.E.....');
duet('群星合奏','两只箱子都需要先绕远。第一推光灵往上、影灵往左，给下一次转弯留空间。',
'......./.S--.E./.---.T./..K-I-./.----k./...*-..',
'......./.E--t../..V-K-./...---./..k---./..S--..');
duet('无尽星室','先一起往下推，再左右分推。最后一推前，光灵绕下方去踩金盘，影灵先别急着触发沙漏。',
'......./..--.E./.S-KbT./.---V-./.*-.-k./..--a-.',
'......./.EBtA../..-.--./..-.K-./..---S./..k....');

// Cells use a common coordinate system across both islands. All sensors read
// the pre-action board, including both halves of a mirror step.
function pressed(l,s,k){
 return l.tiles.some((t,i)=>t[s.p[i]]===k||t[s.c[i]]===k);
}
function open(l,s,k){
 return k==='A'?pressed(l,s,'a'):k==='B'?pressed(l,s,'b'):k==='T'?s.time>0:
   k==='E'&&l.linked?s.c.every((n,i)=>n===l.sockets[i]):true;
}
function win(l,s){return l.tiles.every((t,i)=>t[s.p[i]]==='E')&&open(l,s,'E')}
const offsets=[-7,1,7,-1];
const validDir=d=>Number.isInteger(d)&&d>=0&&d<=4;
function chord(u,v){
 return validDir(u)&&validDir(v)&&(u!==4||v!==4)?9+u*5+v:null;
}
function unchord(a){
 return Number.isInteger(a)&&a>=9&&a<=32?[(a-9)/5|0,(a-9)%5]:null;
}
function options(l,s,i){
 const t=l.tiles[i],p=s.p[i],c=s.c[i],moves=[];
 function can(from,n){
   return t[n]&&t[n]!=='.'&&Math.abs(n%7-from%7)<=1&&open(l,s,t[n]);
 }
 for(let d=0;d<4;d++){
   const q=p+offsets[d],push=q===c,dest=push?q+offsets[d]:c;
   if(!can(p,q)||push&&!can(q,dest))continue;
   const tile=t[q],box=push?t[dest]:'';
   const same=tile==='I'||box==='I',opposite=tile==='V'||box==='V';
   if(same&&opposite)continue;
   moves[d]={p:q,c:dest,push,partner:same?d:opposite?(d+2)%4:-1,
     pulse:tile==='t'||box==='t',gem:tile==='*'};
 }
 moves[4]={p,c,push:false,partner:-1,pulse:false,gem:false};
 return moves;
}
function compatible(l,x,y,u,v){
 return !!x&&!!y&&(u!==4||v!==4)&&(!l.linked||x.push===y.push)&&
   (x.partner===-1||x.partner===v)&&(y.partner===-1||y.partner===u);
}
function together(s,x,y){
 return {p:[x.p,y.p],c:[x.c,y.c],time:x.pulse||y.pulse?4:Math.max(0,s.time-1),gem:s.gem||x.gem||y.gem};
}
// The controller uses the same compatibility matrix as the search. An
// unpaired direction can be previewed but never ticks a timer by itself.
function plans(l,s){
 if(!l.paired)return null;
 const light=options(l,s,0),shadow=options(l,s,1),possible=[[],[]];
 for(let u=0;u<5;u++)for(let v=0;v<5;v++){
   if(!compatible(l,light[u],shadow[v],u,v))continue;
   (possible[0][u]??=[]).push(v);
   (possible[1][v]??=[]).push(u);
 }
 return {moves:[light,shadow],possible};
}
function step(l,s,a){
 if(l.paired){
   const dirs=unchord(a);
   if(!dirs)return null;
   const [u,v]=dirs,x=options(l,s,0)[u],y=options(l,s,1)[v];
   return compatible(l,x,y,u,v)?together(s,x,y):null;
 }
 if(!Number.isInteger(a)||a<0||a>8)return null;
 const p=s.p.slice(),c=s.c.slice();
 function ok(i,n){
   const k=l.tiles[i][n];
   return !!k&&k!=='.'&&open(l,s,k);
 }
 function move(i,d){
   const offset=offsets[d];
   const next=p[i]+offset;
   if(!ok(i,next)||Math.abs(p[i]%7-next%7)>1)return false;
   if(c[i]===next){
     const to=next+offset;
     if(!ok(i,to)||Math.abs(next%7-to%7)>1)return false;
     c[i]=to;
   }
   p[i]=next;return true;
 }
 if(a===8){
   if(!l.swap||p[0]===p[1]||!l.tiles.some((t,i)=>t[p[i]]==='P'))return null;
   p.reverse();
   if(!p.every((n,i)=>n!==c[i]&&ok(i,n)))return null;
 }else{
   const i=a>>2,d=a%4;
   if(!move(i,d))return null;
   if(l.tiles[i][s.p[i]]==='M'&&!move(1-i,[0,3,2,1][d]))return null;
 }
 const pulse=l.tiles.some((t,i)=>t[p[i]]==='t'&&p[i]!==s.p[i]||t[c[i]]==='t'&&c[i]!==s.c[i]);
 return {p,c,time:pulse?4:Math.max(0,s.time-1),gem:s.gem||p.some((n,i)=>l.tiles[i][n]==='*')};
}
function key(s){
 return ((((s.p[0]*42+s.p[1])*43+s.c[0]+1)*43+s.c[1]+1)*5+s.time)*2+Number(s.gem);
}
// A solo distance table for each island. Relax the partner, gates and clock,
// but keep the walls, box and its target. Taking the larger of the two
// distances is a lower bound on the remaining number of joint turns.
const estimates=new WeakMap();
const localKey=(p,c,gem)=>(p*43+c+1)*2+Number(gem);
function distances(l,i,treasure){
 const t=l.tiles[i],need=treasure&&l.glint[i]>=0;
 const reverse=new Map(),q=[],dist=new Int16Array(42*43*2).fill(-1);
 const onBoard=(from,to)=>!!t[to]&&t[to]!=='.'&&Math.abs(from%7-to%7)<=1;
 const crates=l.start.c[i]===-1?[-1]:[...t].flatMap((k,n)=>k==='.'?[]:[n]);
 for(let p=0;p<42;p++){
   if(t[p]==='.')continue;
   for(const c of crates){
     if(c===p)continue;
     for(let found=need?0:1;found<=1;found++){
       const a=localKey(p,c,found);
       if(found&&t[p]==='E'&&(!l.linked||c===l.sockets[i])){
         dist[a]=0;q.push(a);
       }
       for(const offset of offsets){
         const n=p+offset,box=n===c?c+offset:c;
         if(!onBoard(p,n)||box!==c&&!onBoard(c,box))continue;
         const b=localKey(n,box,found||t[n]==='*');
         if(!reverse.has(b))reverse.set(b,[]);
         reverse.get(b).push(a);
       }
     }
   }
 }
 for(let j=0;j<q.length;j++){
   const b=q[j];
   for(const a of reverse.get(b)||[]){
     if(dist[a]!==-1)continue;
     dist[a]=dist[b]+1;q.push(a);
   }
 }
 return s=>dist[localKey(s.p[i],s.c[i],!need||s.gem)];
}
function projections(l,treasure){
 if(!estimates.has(l))estimates.set(l,[[],[]]);
 const tables=estimates.get(l);
 return tables.map((set,i)=>set[Number(treasure&&l.glint[i]>=0)]??=distances(l,i,treasure));
}
function stranded(l,s,treasure=false){
 // A dead end even with every door open is conclusive. A crate that merely
 // moves away from its socket is often part of a good solution.
 return l.paired?projections(l,treasure).findIndex(distance=>distance(s)<0):-1;
}
function pairedSolve(l,start,treasure,limit,draft){
 const [left,right]=projections(l,treasure);
 // Integer cost buckets avoid sorting the whole frontier. LIFO ties prefer a
 // promising continuation to exploring all permutations of independent steps.
 const costs=new Map(),buckets=[];
 let best=Infinity,expanded=0;
 function offer(s,prev,a){
   const d=prev?prev.d+1:0,k=key(s);
   if(costs.has(k)&&costs.get(k)<=d)return;
   const p=left(s),q=right(s);
   if(p<0||q<0)return;
   const f=d+Math.max(p,q);
   costs.set(k,d);best=Math.min(f,best);
   (buckets[f]??=[]).push({s,prev,a,d,k});
 }
 offer(start);
 while(best<buckets.length&&expanded<limit){
   if(!buckets[best]?.length){best++;continue}
   let item=buckets[best].pop();
   if(costs.get(item.k)!==item.d)continue;
   expanded++;
   if(win(l,item.s)){
     if(treasure&&!item.s.gem)continue;
     const route=[];
     for(;item.prev;item=item.prev)route.push(item.a);
     return route.reverse();
   }
   const light=options(l,item.s,0),shadow=options(l,item.s,1);
   for(let u=0;u<5;u++)for(let v=0;v<5;v++){
     if(draft&&!item.prev&&draft.d!==(draft.i?v:u))continue;
     if(compatible(l,light[u],shadow[v],u,v))offer(together(item.s,light[u],shadow[v]),item,chord(u,v));
   }
 }
 return null;
}
function solve(l,start=l.start,treasure=false,limit=45000,draft=null){
 if(l.paired)return pairedSolve(l,start,treasure,limit,draft);
 const queue=[{s:start}],seen=new Set([key(start)]);
 for(let j=0;j<queue.length&&j<limit;j++){
   let item=queue[j];
   if(win(l,item.s)){
     if(treasure&&!item.s.gem)continue;
     const route=[];
     for(;item.prev;item=item.prev)route.push(item.a);
     return route.reverse();
   }
   for(let a=0;a<(l.swap?9:8);a++){
     const s=step(l,item.s,a);
     if(!s)continue;
     const k=key(s);
     if(seen.has(k))continue;
     seen.add(k);queue.push({s,prev:item,a});
   }
 }
 return null;
}
// Verified shortest paths. In relic trials both the gem and the exact budget matter.
const par=[8,14,13,15,20,6,9,9,15,18,7,10,9,13,20,13,16,14,20,25,6,15,12,16,16,11,16,15,30,30];
const trial=[12,16,15,17,22,8,11,11,17,20,9,14,11,18,22,15,20,16,22,31,9,17,14,18,18,15,18,17,31,32];
const valid=id=>Number.isInteger(id)&&id>=0&&id<levels.length;
function begin(id,hard=false){
 if(!valid(id))throw RangeError('无此关卡');
 return {id,hard,focus:0,draft:null,moves:[],states:[levels[id].start]};
}
function result(g){
 const s=g.states.at(-1);
 if(win(levels[g.id],s))return !g.hard||s.gem?'won':'miss';
 if(g.moves.length>=(g.hard?trial[g.id]:200))return 'spent';
 return 'play';
}
function act(g,a){
 if(result(g)!=='play')return false;
 const s=step(levels[g.id],g.states.at(-1),a);
 if(!s)return false;
 g.moves.push(a);g.states.push(s);
 if(a<8)g.focus=a>>2;
 g.draft=null;
 return true;
}
// Either player can go first. Keep a rejected reply out of the log, and return
// solo control to the leading player after committing both halves.
function pick(g,i,d){
 const l=levels[g.id];
 if(!l.paired||result(g)!=='play'||(i!==0&&i!==1)||!validDir(d))return 'invalid';
 const {moves,possible}=plans(l,g.states.at(-1)),first=g.draft;
 if(!moves[i][d])return 'blocked';
 if(first&&first.i!==i){
   const a=i===1?chord(first.d,d):chord(d,first.d);
   if(!act(g,a))return 'conflict';
   g.focus=first.i;
   return 'moved';
 }
 if(!possible[i][d])return 'unavailable';
 g.draft={i,d};
 g.focus=1-i;
 return 'ready';
}
function undo(g){
 if(g.draft){
   g.focus=g.draft.i;
   g.draft=null;
   return true;
 }
 if(!g.moves.length)return false;
 const a=g.moves.pop();g.states.pop();
 if(a<8)g.focus=a>>2;
 return true;
}
function recovery(g){
 // Earlier states can replay the intervening turns, so feasible prefixes
 // form one interval. Return a verified checkpoint without altering play.
 if(g.draft||!g.moves.length||result(g)!=='play')return null;
 const l=levels[g.id],budget=g.hard?trial[g.id]:200;
 let left=0,right=g.moves.length,remaining=g.hard?trial[g.id]:par[g.id];
 const path=solve(l,g.states[right],g.hard);
 if(path&&right+path.length<=budget)return null;
 while(right-left>1){
   const j=(left+right)>>1;
   const route=solve(l,g.states[j],g.hard);
   if(route&&j+route.length<=budget){left=j;remaining=route.length}
   else right=j;
 }
 return {remove:g.moves.length-left,remaining,dropGem:g.states.at(-1).gem&&!g.states[left].gem};
}
function unlock(records,id){
 if(!valid(id))return false;
 const base=id-id%5;
 if(base&&!records[base-2])return false;
 switch(id%5){
 case 0:return true;
 case 1:case 2:return !!records[base];
 case 3:return !!(records[base+1]||records[base+2]);
 default:return !!records[base+3]&&records.slice(base,base+4).filter(r=>r?.gem).length>=2;
 }
}
function finish(records,g){
 if(result(g)!=='won')return false;
 const r=records[g.id],n=g.moves.length;
 records[g.id]={best:Math.min(n,r?.best??Infinity),gem:g.states.at(-1).gem||!!r?.gem,trial:g.hard||!!r?.trial};
 return true;
}
function load(raw){
 const data={sound:true,duo:false,duetDuo:true,journey:null,quick:null,duet:null,
   records:levels.map(()=>null),practice:levels.map(()=>null),ensemble:levels.map(()=>null)};
 try{
   if(typeof raw!=='string'||raw.length>12000)return data;
   const d=JSON.parse(raw);
   if(d?.version!==1)return data;
   data.sound=d.sound!==false;data.duo=d.duo===true;data.duetDuo=d.duetDuo!==false;
   for(const k of ['records','practice','ensemble']){
     for(let id=0;id<levels.length;id++){
       if(k==='ensemble'&&!levels[id].paired)continue;
       const r=d[k]?.[id];
       if(!Number.isInteger(r?.best)||r.best<par[id]||r.best>200||k==='records'&&!unlock(data.records,id))continue;
       data[k][id]={best:r.best,gem:r.gem===true,trial:r.trial===true&&r.gem===true&&r.best<=trial[id]};
     }
   }
   for(const k of ['journey','quick','duet']){
     const slot=d[k];
     if(!valid(slot?.id)||k==='journey'&&!unlock(data.records,slot.id)||k==='duet'&&!levels[slot.id].paired||
       !Array.isArray(slot.moves)||slot.moves.length>200)continue;
     const g=begin(slot.id,slot.hard===true);
     if(!slot.moves.every(a=>act(g,a))||result(g)!=='play')continue;
     if(slot.draft)pick(g,slot.draft.i,slot.draft.d);
     g.focus=slot.focus===1?1:0;
     data[k]=g;
   }
 }catch{}
 return data;
}
function save(data){
 return JSON.stringify({...data,version:1},(k,v)=>k==='states'?undefined:v);
}
const api={levels,regions,pressed,open,win,step,solve,par,trial,begin,result,act,undo,unlock,finish,load,save,
  chord,unchord,plans,pick,stranded,recovery};
if(typeof module==='object')module.exports=api;
else root.Twins=api;
})(globalThis);
