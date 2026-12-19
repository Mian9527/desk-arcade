'use strict';
// Keep editing on the board independent of the story and save format.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make(require('./inquiry.js'));
 else root.RelayBoard=make(root.RelayInquiry);
})(globalThis,function(U){
 const range=n=>Array.from({length:n},(_,i)=>i);
 const mark=(on,txt)=>`<span class="${on?'ready':'pending'}">${txt}</span>`;
 const btn=(action,i,body,on=false,extra='')=>`<button type="button" data-action="board-${action}" data-index="${i}" aria-pressed="${on}" ${extra}>${body}</button>`;
 const undo='<button data-action="board-undo">撤回</button>';
 const counter=(v,t,u)=>mark(v===t,v+' / '+t+' '+u);
 const at=(i,n)=>'第'+(1+Math.floor(i/n))+'行第'+(1+i%n)+'列';
 function paper(p,d){
   const ordered=p.kind==='order',packed=p.kind==='cargo';
   const head=ordered?`<div class="sortFeed">${d.map((i,k)=>btn('pick',i,(k+1)+'　'+p.items[i],true)).join('')}${p.items.slice(d.length).map((_,k)=>'<i aria-hidden="true">'+(d.length+k+1)+'</i>').join('')}</div>`:
     packed?`<div class="totals">${U.totals(p,d).map((v,i)=>counter(v,p.target[i],p.units[i])).join('')}</div>`:'';
   return head+'<div class="papers '+p.kind+'">'+p.items.map((text,i)=>{
     const active=d.includes(i);
     const label=ordered?(active?d.indexOf(i)+1:'·'):active?'✓':'＋';
     return btn('pick',i,'<i>'+label+'</i><span>'+text+
       (packed?'<small>'+p.values[i].map((v,j)=>v+' '+p.units[j]).join('　')+'</small>':'')+'</span>',active);
   }).join('')+'</div>';
 }
 function pairs(p,d,l){
   return `<div class="links"><div>${p.left.map((text,i)=>btn('left',i,text+'<small>'+(d[i]<0?'—':p.right[d[i]])+'</small>',l.from===i)).join('')}</div>
    <div>${p.right.map((text,i)=>btn('right',i,(d.includes(i)?'<i>✓</i>':'')+text,d.includes(i))).join('')}</div></div>`;
 }
 function matrix(p,d,l){
   const n=p.size,index=range(n*n);
   const cell=(i,body,on,desc)=>{
     const axis=l.cell!=null&&(i%n===l.cell%n||Math.floor(i/n)===Math.floor(l.cell/n));
     return btn('cell',i,body,on,`aria-label="${at(i,n)} ${desc}" class="${i===l.cell?'cursor':axis?'axis':''}"`);
   };
   let inside='';
   if(p.kind==='ink'){
     const clue=indices=>{
       const expected=U.clues(indices.map(i=>p.solution[i])).join(' ');
       const current=U.clues(indices.map(i=>+(d[i]===1))).join(' ');
       return mark(current===expected,expected);
     };
     inside='<i></i>'+range(n).map(i=>clue(range(n).map(j=>i+n*j))).join('')+index.map(i=>{
       const row=i%n===0?clue(range(n).map(j=>i+j)):'';
       return row+cell(i,d[i]===2?'×':'',d[i]===1,['未填','填黑','划去'][d[i]]);
     }).join('');
   }else if(p.kind==='light'){
     const lit=U.lit(p,d);
     inside=index.map(i=>cell(i,'<i></i>',lit[i]===1,lit[i]?'亮':'灭')).join('');
   }else{
     const {parts,visited}=U.tubes(p,d);
     const ports=['北','东','南','西'];
     inside=parts.map((part,i)=>{
       const ends=range(4).filter(k=>part&(1<<k));
       const path=ends.map(k=>['50 0','100 50','50 100','0 50'][k]);
       return cell(i,`<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M${path[0]}L50 50L${path[1]}"/></svg>`,visited.has(i),ends.map(k=>ports[k]).join('通'));
     }).join('');
   }
   return `<div class="gridTools">${btn('zoom',0,l.zoom?'适应屏幕':'放大棋盘',!!l.zoom)}
     <small aria-live="polite">${l.cell!=null?at(l.cell,n):l.zoom?'滑动查看棋盘':''}</small></div>
     <div class="boardScroll ${l.zoom?'zoomed':''}"><div class="matrix ${p.kind}" style="--n:${n}">${inside}</div></div>`;
 }
 function clocks(p,d){
   const val=U.clock(p,d);
   return '<div class="dials">'+val.map((v,i)=>`<div><b>${p.items[i]}</b>
     <small>${p.items[i]}每加 1，${p.items[(i+1)%3]}加 ${i===2?2:1}</small>
     ${btn('less',i,'−',false,'aria-label="调低'+p.items[i]+'"')}${mark(v===p.target[i],v)}${btn('more',i,'＋',false,'aria-label="调高'+p.items[i]+'"')}<strong>目标 ${p.target[i]}</strong></div>`).join('')+'</div>';
 }
 function lock(p,d,l){
   const results=(rows,own)=>rows.map(guess=>{
     const [yes,almost]=U.matches(p.solution,guess);
     return `<div class="${own?'own':''}"><b>${guess.join('　')}</b><span>● ${yes}</span><span>△ ${almost}</span></div>`;
   }).join('');
   return `<div class="cipher"><div class="slips"><div class="slipHead"><b>题面线索</b><span>● 全对</span><span>△ 错位</span></div>
     ${results(p.guesses,false)}<small>我的试拨 · 保留最近 4 次，复位清空</small>
     ${l.tries?.length?results(l.tries,true):'<small>尚未试拨</small>'}</div><div><strong>${p.solution.map((_,i)=>d[i]??'·').join('　')}</strong>
     <div class="digits">${range(p.base).map(i=>btn('pick',i,i,d.includes(i))).join('')}</div>
     <div class="row">${undo}${btn('try',0,'试拨')}</div></div></div>`;
 }
 function overlays(p,d){
   const n=p.rows[0].length;
   const merged=U.wave(p,d);
   const diff=merged.map((v,i)=>v!==p.target[i]);
   const strip=(a,roll=0,compare=false)=>'<div class="perforation">'+range(n).map(k=>{
     const mismatch=compare&&diff[k];
     return `<i class="${Number(a[(n+k-roll)%n])?'dot':''}${mismatch?' mismatch':''}" ${mismatch?'aria-label="第'+(k+1)+'列不同"':''}></i>`;
   }).join('')+'</div>';
   return `<div class="aligner">${p.rows.map((row,i)=>`<div>${btn('less',i,'‹',false,'aria-label="第'+(i+1)+'层左移"')}${strip(row,d[i])}${btn('more',i,'›',false,'aria-label="第'+(i+1)+'层右移"')}</div>`).join('')}
     <div><small>合成</small>${strip(merged,0,true)}<b></b></div><div><small>原样</small>${strip(p.target,0,true)}<b></b></div></div>
     <small class="differences" aria-live="polite">${diff.some(Boolean)?'还差 '+diff.filter(Boolean).length+' 列 · × 表示不同':'所有列已对齐'}</small>`;
 }
 function roads(p,d){
   const x=i=>Math.floor(i/2)*160+60,y=i=>i%2?190:40;
   const current=d.at(-1);
   const edges=p.edges.map(([i,j,t])=>{
     const active=d.includes(i)&&d.includes(j)&&Math.abs(d.indexOf(i)-d.indexOf(j))===1;
     return `<g class="${active?'visited':''}"><path d="M ${x(i)} ${y(i)} L ${x(j)} ${y(j)}"/><text x="${(x(i)+x(j))/2}" y="${(y(i)+y(j))/2+7}">${t}</text></g>`;
   }).join('');
   return `<div class="roadLog">${d.map(i=>p.items[i]).join(' → ')}　${mark(U.cost(p,d)<=p.limit,U.cost(p,d)+' / '+p.limit+' '+p.unit)}</div>
    <div class="travel"><svg viewBox="0 0 600 230" preserveAspectRatio="none" aria-hidden="true">${edges}</svg>
    ${p.items.map((name,i)=>{
      const linked=p.items.map((s,j)=>U.edge(p,i,j)?s+U.edge(p,i,j):'').filter(Boolean);
      return btn('road',i,name,d.includes(i),`style="left:${x(i)/6}%;top:${y(i)/2.3}%" aria-label="${name}，邻接${linked.join('、')}" class="${i===current?'here':p.must.includes(i)?'must':''}"`);
    }).join('')}</div>`;
 }
 function crossing(p,d,l){
   const {back,far,total,done}=U.cross(p,d),team=l.team||0;
   const bank=side=>'<div class="bank"><strong>'+['出发侧','对岸'][side]+(side===+back&&!done?'　◉ 持灯':'')+'</strong>'+
     p.items.map((name,i)=>!!(far&(1<<i))===!!side?btn('team',i,name+' <b>'+p.times[i]+p.unit+'</b>',!!(team&(1<<i)),side!==+back||done?'disabled':''):'').join('')+'</div>';
   return `<div class="crossing">${bank(0)}<div class="ferry">${mark(total<=p.limit,total+' / '+p.limit+' '+p.unit)}${btn('cross',0,done?'已过桥':back?'← 送回':'过桥 →',false,done?'disabled':'')}${undo}</div>${bank(1)}</div>
     <div class="journey">${d.map((bits,k)=>(k%2?'← ':'→ ')+p.items.filter((_,i)=>bits&(1<<i)).join('、')).join('　')}</div>`;
 }
 const panels={order:paper,select:paper,cargo:paper,match:pairs,light:matrix,ink:matrix,pipe:matrix,clock:clocks,code:lock,layers:overlays,map:roads,cross:crossing};
 function render(p,d,l={}){
   return `<section class="investigation"><p class="operation">${U.advice[p.kind]}</p>${panels[p.kind](p,d,l)}
     <div class="repair">${U.solved(p,d)?'<strong role="status">已吻合</strong>':''}<button data-action="board-reset">复位</button></div></section>`;
 }
 function act(p,d,l,what,i){
   const pos=d.indexOf(i);
   switch(what){
    case 'reset':l.from=-1;l.team=0;l.tries=[];l.cell=null;return U.initial(p);
    case 'zoom':l.zoom=!l.zoom;break;
    case 'pick':
      if(pos>=0)d.splice(pos,1);
      else if(p.kind==='code'&&d.length===p.solution.length)return '已有四位。点选过的数字可以取下。';
      else d.push(i);
      break;
    case 'left':l.from=l.from===i?-1:i;break;
    case 'right':
      if(!(l.from>=0)){
        if(pos<0)return '先点左栏要配对的那一项。';
        d[pos]=-1;l.from=pos;
      }else{
        if(pos>=0)d[pos]=-1;
        d[l.from]=i;l.from=-1;
      }
      break;
    case 'cell':
      l.cell=i;
      d[i]=(d[i]+1)%({light:2,ink:3,pipe:4}[p.kind]);
      break;
    case 'try':
      if(d.length!==p.solution.length)return '先选满四位。';
      if(U.solved(p,d))break;
      l.tries=[...(l.tries||[]),d.slice()].slice(-4);return [];
    case 'less':case 'more':{
      const n=p.kind==='clock'?10:p.rows[0].length;
      d[i]=(d[i]+(what==='less'?-1:1)+n)%n;break;
    }
    case 'road':
      if(pos>=0)return d.slice(0,pos+1);
      if(d.at(-1)===p.items.length-1)return '已到终点。点走过的站点退回。';
      if(!U.edge(p,d.at(-1),i))return '这两个地点不相邻。';
      d.push(i);break;
    case 'team':{
      const proposed=(l.team||0)^(1<<i);
      if(p.items.filter((_,k)=>proposed&(1<<k)).length>2)return '每趟最多选两人。';
      l.team=proposed;break;
    }
    case 'cross':
      if(!l.team)return '要有人带着灯走。';
      if(d.length>=64)return '往返过多，请复位再试。';
      d.push(l.team);l.team=0;break;
    case 'undo':d.pop();l.team=0;break;
    default:return '';
   }
   return d;
 }
 return {render,act};
});
