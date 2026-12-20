'use strict';
(function(root){
const rows = [
 [88,'大四喜 四风刻','大三元 三箭刻','绿一色 仅23468条与发','九莲宝灯 同门1112345678999听九张','四杠 四组杠','连七对 同门连续七对','十三幺 十三种幺九字各一加任一重复'],
 [64,'清幺九 仅一九','小四喜 三风刻与第四风将','小三元 两箭刻与第三箭将','字一色 仅风箭','四暗刻 四副暗刻或暗杠','一色双龙会 同门两组123与789配5将'],
 [48,'一色四同顺 四副相同顺子','一色四节高 同门四组连续刻'],
 [32,'一色四步高 同门四顺都隔一或都隔二','三杠 三组杠','混幺九 只有幺九和字'],
 [24,'七对 四张相同可作两对','七星不靠 七字齐加七张错位序数单牌','全双刻 仅偶数刻与偶数将','清一色 一门无字','一色三同顺 三副相同顺子','一色三节高 同门三组连续刻','全大 仅789','全中 仅456','全小 仅123'],
 [16,'清龙 同门123、456、789','三色双龙会 两门各123与789配第三门5将','一色三步高 同门三顺都隔一或都隔二','全带五 每组及将均含五','三同刻 三门同数刻','三暗刻 三副暗刻或暗杠'],
 [12,'全不靠 从组合龙和七字中取十四种','组合龙 三门分配147、258、369','大于五 仅6789','小于五 仅1234','三风刻 三组风刻'],
 [8,'花龙 三门分配123、456、789','推不倒 仅1234589筒、245689条与白','三色三同顺 三门同数顺','三色三节高 三门连续刻','无番和 成和却无其他番（不含花）','妙手回春 自摸最后一张','海底捞月 和最后一张弃牌','杠上开花 杠后直接补进和牌','抢杠和 截和别家加杠'],
 [6,'碰碰和 四刻或杠','混一色 一门加字','三色三步高 三门顺子起点依次差一','五门齐 万筒条风箭俱全','全求人 明副露四组后点和','双暗杠 两组暗杠','双箭刻 两组箭刻'],
 [4,'全带幺 每组与将均有一九或字','不求人 门清自摸','双明杠 两组明杠','和绝张 和公开三张后的第四张'],
 [2,'箭刻 中发白刻','圈风刻 与圈风相同的刻','门风刻 与座风相同的刻','门前清 未吃碰明杠而点和','平和 四顺与数牌将','四归一 非杠的四张相同牌','双同刻 两门同数刻','双暗刻 两副暗刻或暗杠','暗杠 手牌四张开杠','断幺 不含一九或字'],
 [1,'一般高 两副相同顺','喜相逢 两门同数顺','连六 同门连续六张组成两顺','老少副 同门123与789','幺九刻 一九或非役字刻','明杠 直杠或加杠','缺一门 只有两门数牌','无字 没有风箭','边张 只等12的3或89的7','坎张 只等顺子中张','单钓将 只等将牌','自摸 自己摸和','花牌 每张加一，不计起和']
];
const book=rows.flatMap(([v,...a])=>a.map(s=>[...s.split(' '),v]));
const price=Object.fromEntries(book.map(([n,,v])=>[n,v]));
price.明暗杠=5;
const suit=t=>Math.floor(t/9), rank=t=>t<27?t%9+1:0;
const num=(a,b)=>a-b, uniq=a=>[...new Set(a)];
function counts(a){const c=Array(34).fill(0);for(const t of a)c[t]++;return c}
const orphans=[0,8,9,17,18,26,27,28,29,30,31,32,33];
const dragons=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]]
 .map(a=>a.flatMap((v,i)=>[0,3,6].map(k=>i*9+v+k)));
function tiles(m){return m.k==='chi'?[m.t,m.t+1,m.t+2]:Array(m.k==='peng'?3:4).fill(m.t)}
// Decompose only the concealed part. Never dissolve a called set.
function shapes(hand,open){
 const c=counts(hand),out=[],sets=[];
 function walk(pair,start){
  let t=start;while(t<34&&!c[t])t++;
  if(t===34){if(pair>=0)out.push({pair,sets:sets.slice()});return}
  if(pair<0&&c[t]>=2){c[t]-=2;walk(t,t);c[t]+=2}
  if(c[t]>=3){c[t]-=3;sets.push({k:'peng',t});walk(pair,t);sets.pop();c[t]+=3}
  if(t<27&&rank(t)<=7&&c[t+1]&&c[t+2]){
   c[t]--;c[t+1]--;c[t+2]--;sets.push({k:'chi',t});walk(pair,t);sets.pop();c[t]++;c[t+1]++;c[t+2]++;
  }
 }
 walk(-1,0);
 if(!open){
  if(c.every(x=>x%2===0))out.push({sp:'七对'});
  if(orphans.every(t=>c[t]))out.push({sp:'十三幺'});
  if(c.every(x=>x<=1)&&dragons.some(d=>hand.every(t=>t>=27||d.includes(t)))){
   const h=hand.filter(t=>t>=27).length;
   out.push({sp:h===7?'七星不靠':'全不靠',knit:h===5});
  }
 }
 if(open<=1)for(const d of dragons)if(d.every(t=>c[t])){
  const first=out.length;
  for(const t of d)c[t]--;
  walk(-1,0);
  for(let i=first;i<out.length;i++)out[i].knit=d;
  for(const t of d)c[t]++;
 }
 return out;
}
// Enumerate group relations. A high pattern uses all its groups once.
// Lesser relations form a forest, with disjoint groups per repeated fan.
function relations(a,chow,pair){
 const n=a.length, r=a.map(rank).sort(num), s=uniq(a.map(suit)).length;
 const step=(v,d)=>v.every((x,i)=>!i||x===v[i-1]+d);
 if(n===4&&s===1){
  if(!chow&&step(r,1))return ['一色四节高'];
  if(chow){
   if(step(r,0))return ['一色四同顺'];
   if(step(r,1)||step(r,2))return ['一色四步高'];
   if(rank(pair)===5&&suit(pair)===suit(a[0])&&r.join('')==='1177')return ['一色双龙会'];
  }
 }
 if(chow&&n===4&&s===2&&rank(pair)===5&&!a.some(t=>suit(t)===suit(pair))&&
    a.every(t=>[1,7].includes(rank(t))&&a.includes(t+(rank(t)===1?6:-6)))&&uniq(a).length===4)return ['三色双龙会'];
 const edges=[],big=[];
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const x=a[i],y=a[j],d=Math.abs(x-y),same=suit(x)===suit(y);
  const name=chow?(same?({0:'一般高',3:'连六',6:'老少副'})[d]:rank(x)===rank(y)&&'喜相逢'):rank(x)===rank(y)&&'双同刻';
  if(name)edges.push({name,i,j,mask:(1<<i)|(1<<j)});
  for(let k=j+1;k<n;k++){
   const b=[x,y,a[k]],v=b.map(rank).sort(num),u=uniq(b.map(suit)).length;
   let f;
   if(chow&&u===1)f=step(v,0)?'一色三同顺':step(v,3)?'清龙':step(v,1)||step(v,2)?'一色三步高':null;
   if(chow&&u===3)f=step(v,0)?'三色三同顺':step(v,3)?'花龙':step(v,1)?'三色三步高':null;
   if(!chow)f=step(v,0)?'三同刻':step(v,1)?(u===1?'一色三节高':u===3?'三色三节高':null):null;
   if(f)big.push({f,mask:(1<<i)|(1<<j)|(1<<k)});
  }
 }
 let best=[],value=0;
 function consider(names){
  const v=names.reduce((sum,f)=>sum+price[f],0);
  if(v>value){best=names;value=v}
 }
 for(const {f,mask} of big){
  const extra=edges.find(e=>e.mask&~mask);
  consider(extra?[f,extra.name]:[f]);
 }
 if(big.length)return best;
 function grow(pos,path,groups){
  consider(path.map(e=>e.name));
  for(let k=pos;k<edges.length;k++){
   const e=edges[k],u=groups[e.i],v=groups[e.j];
   if(u===v||path.some(p=>p.name===e.name&&(p.mask&e.mask)))continue;
   grow(k+1,[...path,e],groups.map(g=>g===v?u:g));
  }
 }
 grow(0,[],a.map((_,i)=>i));
 return best;
}
function score(hand,melds=[],ctx={}){
 if(hand.length+3*melds.length!==14)return null;
 if(melds.some(m=>!m||!['chi','peng','gang','jia','an'].includes(m.k)||
   (m.k==='chi'&&(m.t>=27||rank(m.t)>7))))return null;
 const full=hand.concat(melds.flatMap(tiles)),c=counts(full);
 if(full.some(t=>!Number.isInteger(t)||t<0||t>=34)||c.some(x=>x>4))return null;
 const forms=shapes(hand,melds.length);
 if(!forms.length)return null;
 const win=hand.at(-1),before=hand.slice(0,-1),self=ctx.self,types=uniq(full).sort(num);
 const single=!Array.from({length:34},(_,i)=>i).some(t=>t!==win&&c[t]<4&&shapes([...before,t],melds.length).length);
 const suits=uniq(types.filter(t=>t<27).map(suit)).length,honor=types.at(-1)>=27;
 const closed=melds.every(m=>m.k==='an'),dark=melds.filter(m=>m.k==='an').length;
 const bars=melds.filter(m=>tiles(m).length===4).length;
 const lotus=!melds.length&&suits===1&&!honor&&before.map(rank).sort(num).join('')==='1112345678999';
 let best;
 for(const {sp,knit,pair,sets=[]} of forms){
  const choices=sets.filter(m=>tiles(m).includes(win));
  if(pair===win||sp||knit?.includes?.(win))choices.push(null);
  for(const finish of choices){
   const fan={};
   function add(f,n=1){if(n>0)fan[f]=(fan[f]||0)+n}
   function drop(names){for(const n of names.split(' '))delete fan[n]}
   if(sp==='七对'&&types.length===7&&suits===1&&!honor&&types[6]-types[0]===6)add('连七对');
   else if(sp)add(sp);
   if(knit)add('组合龙');
   if(lotus)add('九莲宝灯');
   if(ctx.last)add(self?'妙手回春':'海底捞月');
   if(ctx.rob)add('抢杠和');
   else if(ctx.fourth)add('和绝张');
   if(ctx.afterKong&&self)add('杠上开花');
   if(types.every(t=>[19,20,21,23,25,32].includes(t)))add('绿一色');
   if(types.every(t=>[9,10,11,12,13,16,17,19,21,22,23,25,26,33].includes(t)))add('推不倒');
   const ends=types.every(t=>orphans.includes(t));
   if(ends&&!fan.十三幺)add(!suits?'字一色':honor?'混幺九':'清幺九');
   if(suits===1&&!lotus&&!fan.连七对&&!fan.一色双龙会&&!(honor&&fan.绿一色))add(honor?'混一色':'清一色');
   if(suits===2&&!fan.推不倒)add('缺一门');
   if(suits===3&&types.some(t=>t>=27&&t<=30)&&types.at(-1)>=31&&(!sp||sp==='七对'))add('五门齐');
   if(!honor){
    const min=Math.min(...full.map(rank)),max=Math.max(...full.map(rank));
    if(min>=7)add('全大');else if(max<=3)add('全小');else if(min>=4&&max<=6)add('全中');
    else if(min>=6)add('大于五');else if(max<=4)add('小于五');
    if(min>1&&max<9&&!fan.全中)add('断幺');
    if(suits>1&&!ends&&min<=5&&max>=5&&!fan.断幺)add('无字');
   }
   add('四归一',c.filter(x=>x===4).length-bars);
   if(!sp){
    const all=sets.concat(melds),seq=all.filter(m=>m.k==='chi').map(m=>m.t);
    const p=all.filter(m=>m.k!=='chi').map(m=>m.t),numbers=p.filter(t=>t<27);
    const winds=p.filter(t=>t>=27&&t<=30),arrows=p.filter(t=>t>=31).length;
    const hidden=dark+sets.filter(m=>m.k!=='chi'&&(self||finish!==m)).length;
    for(const f of [...relations(seq,true,pair),...relations(numbers,false,pair)])add(f);
    if(winds.length===4)add('大四喜');
    else{
     if(winds.length===3)add(pair>=27&&pair<=30?'小四喜':'三风刻');
     if(winds.includes(27+(ctx.round??0)))add('圈风刻');
     if(winds.includes(27+(ctx.seat??0)))add('门风刻');
    }
    if(arrows===3)add('大三元');
    if(arrows===2)add(pair>=31?'小三元':'双箭刻');
    if(arrows===1)add('箭刻');
    if(!ends){
     if(winds.length<3)add('幺九刻',winds.filter(t=>t!==27+(ctx.round??0)&&t!==27+(ctx.seat??0)).length);
     add('幺九刻',lotus?Number([2,5,8].includes(rank(win))):numbers.filter(t=>orphans.includes(t)).length);
    }
    if(bars>=3)add(bars===4?'四杠':'三杠');
    else if(bars===2&&dark!==1)add(dark?'双暗杠':'双明杠');
    else if(bars===2&&ctx.rule!=='classic')add('明暗杠');
    else{add('明杠',bars-dark);add('暗杠',dark)}
    if(hidden>=2&&!(hidden===2&&fan.双暗杠))add(['','','双暗刻','三暗刻','四暗刻'][hidden]);
    if(p.length===4){
     if(!honor&&types.every(t=>rank(t)%2===0))add('全双刻');
     if(!ends&&!fan.全双刻&&!fan.四暗刻&&!fan.大四喜&&!fan.四杠&&!fan.一色四节高)add('碰碰和');
    }
    if(!p.length&&!honor&&!fan.一色双龙会&&!fan.三色双龙会){add('平和');drop('无字')}
    if(rank(pair)===5&&!knit&&all.every(m=>tiles(m).some(t=>rank(t)===5)))add('全带五');
    if(!ends&&!knit&&orphans.includes(pair)&&all.every(m=>tiles(m).some(t=>orphans.includes(t))))add('全带幺');
    if(melds.length===4&&!dark&&!self)add('全求人');
    if(single){
     if(!finish&&pair===win&&!fan.全求人&&!fan.四杠)add('单钓将');
     else if(finish?.k==='chi'){
      if(win===finish.t+1)add('坎张');
      else if(rank(finish.t)===1&&rank(win)===3||rank(finish.t)===7&&rank(win)===7)add('边张');
     }
    }
   }
   if(fan.一色四同顺)drop('四归一');
   if(fan.清幺九)drop('双同刻');
   if(fan.一色双龙会)drop('清一色');
   if(fan.三色双龙会)drop('无字');
   if(fan.全带五||fan.全双刻)drop('断幺');
   if(closed&&!sp&&!lotus&&!fan.四暗刻)add(self?'不求人':'门前清');
   if(self&&!fan.不求人&&!fan.妙手回春&&!fan.杠上开花)add('自摸');
   const base=Object.keys(fan).reduce((sum,n)=>sum+price[n]*fan[n],0);
   if(!best||base>best.base)best={base,fan};
  }
 }
 if(!best)return null;
 if(!best.base){best.fan.无番和=1;best.base=8}
 best.ok=best.base>=8;
 if(best.ok&&ctx.flowers)best.fan.花牌=ctx.flowers;
 best.total=best.base+(best.fan.花牌||0);
 return best;
}
const api={score,tiles,counts,book,price,shapes,rank,suit};
if(typeof module!=='undefined')module.exports=api;else root.McrScore=api;
})(globalThis);
