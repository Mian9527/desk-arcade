'use strict';
window.FogPuzzles=(()=>{
 const {records}=FogGame;
 const digits=['一','二','三','四','五'];
 const marked=on=>'aria-pressed="'+on+'"';
 const button=(idx,label,on,extra='')=>`<button data-pick="${idx}" ${marked(on)} ${extra}>${label}</button>`;
 const selected=(arr,i)=>arr.includes(i);
 const number=(arr,i)=>arr.includes(i)?arr.indexOf(i)+1:'';
 function dials(q,values){
   return `<div class="dials">${q.prefix?'<strong>'+q.prefix+' ∶</strong>':''}${values.map((v,i)=>`<div class="wheel">
    <button data-dial="${i}" data-dir="1" aria-label="第${digits[i]}位加一">+</button>
    <output aria-label="第${digits[i]}位">${v}</output>
    <button data-dial="${i}" data-dir="-1" aria-label="第${digits[i]}位减一">−</button></div>`).join('')}</div>`;
 }
 function pair(q,values){
   return '<div class="slips">'+['岸联 · 正面','船联 · 背面'].map((t,k)=>`<section><h4>${t}</h4><div class="holes">${q.items.map((v,i)=>k?button(i,'',selected(values,i),`aria-label="${v}"`):`<span class="${q.front.includes(i)?'punched':''}" role="img" aria-label="${v}${q.front.includes(i)?'有孔':'无孔'}"></span>`).join('')}</div></section>`).join('')+'</div>';
 }
 function mix(q,values){
   const lamps=values.reduce((bits,i)=>bits^q.masks[i],q.initial??31);
   const ids=bits=>q.items.map((_,k)=>bits&(1<<k)?k+1:'').filter(Boolean).join('·');
   return `<div class="rack"><div class="bank">${q.items.map((_,i)=>`<output class="${lamps&(1<<i)?'lit':''}" aria-label="灯${i+1}${lamps&(1<<i)?'亮':'灭'}">${i+1}</output>`).join('')}</div>
    <div class="bank">${q.items.map((label,i)=>button(i,label+'<small>'+ids(q.masks[i])+'</small>',selected(values,i))).join('')}</div></div>
    <div class="puzzleLine">开关下方是对应的灯号　·　${lamps?'亮灯 '+ids(lamps):'已全部熄灭'}</div>`;
 }
 function map(){
   const pos=[[41,94],[173,121],[330,124],[351,44],[187,46],[130,199],[334,202]];
   const labels=['盐仓','鱼市','小巷','跳板','已封','泵房','堤口'];
   const links=[[0,1,3],[1,2,2],[2,3,3],[0,4,1],[4,3,1],[0,5,2],[5,6,2],[1,6,4],[6,3,2]];
   return `<svg class="mapArt" viewBox="0 0 432 245" aria-hidden="true">
    ${links.map(([i,j,t])=>{
      const [x,y]=pos[i],[a,b]=pos[j],far=i===6&&j===3;
      return `<path class="${i===4||j===4?'off':''}" d="M${x} ${y} ${far?'L401 202 401 44':''} L${a} ${b}"/>
       <text class="minutes" x="${far?401:(x+a)/2}" y="${(y+b)/2+4}">${t}</text>`;
    }).join('')}
    ${pos.map(([x,y],i)=>`<rect x="${x-30}" y="${y-15}" width="60" height="30"/><text x="${x}" y="${y+5}">${labels[i]}</text>`).join('')}
    </svg>`;
 }
 function matrix(q,values){
   const color={红:'#d96346',白:'#fffbeb',青:'#3bb4a2'};
   return q.rows.map(([name,opts],i)=>`<div class="gridrow" role="group" aria-label="${name}"><strong>${name}</strong>${opts.map((label,k)=>button(k,label,k===values[i],`data-row="${i}" aria-label="${name} · ${label}" ${color[label]?'class="lens" style="--led:'+color[label]+'"':''}`)).join('')}</div>`).join('');
 }
 function list(q,values){
   const proof=q.kind==='proof',order=q.kind==='order';
   const controls=q.items.map((item,i)=>{
     const label=proof?records[item].name:item;
     const sign=order?number(values,i):values.includes(i)?'✓':'';
     return button(i,`<b>${sign}</b>${label}`,selected(values,i));
   });
   let detail='';
   if(proof){
     detail=values.map(i=>`<p class="evidence"><strong>${records[q.items[i]].name}　</strong>${records[q.items[i]].body}</p>`).join('');
   }else if(order){
     let steps=q.answer.map((_,k)=>q.items[values[k]]||' · · · ');
     if(q.board==='map')steps=['盐仓',...steps,'跳板'];
     detail=`<div class="puzzleLine">${steps.join('　→　')}</div>`;
   }
   return `<div class="answers ${q.kind}">${controls.join('')}</div>${detail}`;
 }
 function route(q,d){
   const cell=c=>({S:'起点',E:'终点','#':'礁','1':'①','2':'②','3':'③','.':'·'})[c];
   return '<div class="tideRoute">'+q.items.map((label,i)=>{
     const n=d.indexOf(i),tail=n!==-1&&n===d.length-1;
     return button(i,`<small>${label}</small><strong>${cell(q.grid[i])}</strong>${n>=0?'<b>'+(n+1)+'</b>':''}`,n!==-1,
       `aria-label="${label} ${cell(q.grid[i])}" ${q.grid[i]==='#'?'disabled':''} ${tail?'aria-current="step"':''}`);
   }).join('')+'</div><div class="puzzleLine">'+d.length+' / '+q.answer.length+'　'+d.map(i=>q.items[i]).join(' → ')+'</div>';
 }
 function film(q,d){
   const match=FogGame.book.P.printMatches(q,d);
   const mark=(v,ok)=>`<span class="${ok?'match':''}">${v}</span>`;
   return `<div class="film"><i></i>${q.cols.map((v,i)=>mark(v,match.cols[i])).join('')}${q.rows.map((v,i)=>
     mark('ABCDE'[i]+'　'+v,match.rows[i])+q.cols.map((_,j)=>{
       const k=i*q.cols.length+j;
       return button(k,d.includes(k)?'◆':'',d.includes(k),'aria-label="'+q.items[k]+'"');
     }).join('')).join('')}</div>`;
 }
 function waves(q,d){
   const sum=FogGame.book.P.sum(q,d);
   return `<div class="channels" style="--n:${sum.length}">${q.strips.map((strip,k)=>{
     const adjust=dir=>`<button data-row="${k}" data-pick="${(d[k]+dir+strip.length)%strip.length}" aria-label="${q.rows[k][0]}${dir>0?'左':'右'}移">${dir>0?'‹':'›'}</button>`;
     return `<div><strong>${'甲乙丙'[k]} ${d[k]}</strong>${adjust(1)}${[...strip].map((_,i)=>{
       const h=strip[(i+d[k])%strip.length];
       return `<i style="--h:${h}">${h}</i>`;
     }).join('')}${adjust(-1)}</div>`;
   }).join('')}${[sum,q.goal].map((row,j)=>`<div><b>${j?'底片':'合成'}</b><span></span>${row.map((v,i)=>`<span class="${sum[i]===q.goal[i]?'match':'miss'}">${v}</span>`).join('')}</div>`).join('')}</div>`;
 }
 function tapeControls(q,d,id){
   const tag=i=>'甲乙丙丁戊己庚辛壬'[i];
   const total=d.reduce((t,i)=>t+q.items[i][2],0);
   const mismatch=d.findIndex((k,i)=>q.items[k][0]!==(!i?q.start:q.items[d[i-1]][1]));
   const feedback=mismatch>=0||d.length===q.answer.length?FogGame.book.P.seam(q,d)||'接头吻合':
     d.length?'下一段从「'+q.items[d.at(-1)][1]+'」起':'从「'+q.start+'」开始';
   const slots=q.answer.map((_,i)=>{
     const k=d[i],clip=q.items[k];
     if(!clip)return '<span>＋</span>';
     const off=clip[0]!==(!i?q.start:q.items[d[i-1]][1]);
     return `<span class="${off?'broken':'fitted'}">${off?'× ':''}${tag(k)}</span>`;
   }).join('');
   return `<div class="editBay"><div class="cutTrack"><strong>${q.start}</strong>${slots}<strong>${q.finish}</strong></div>
     <div class="cutTime"><button data-reel="${id}" aria-pressed="false" title="按顺序预演接头，打开声音可试听拟音" ${d.length?'':'disabled'}>▶ 试放</button>
       <span role="status">${feedback}</span><b>${total} / ${q.seconds} 秒</b></div></div>`;
 }
 function splice(q,d,id){
   const tag=i=>'甲乙丙丁戊己庚辛壬'[i];
   const cards=q.items.map(([a,b,sec,desc],i)=>{
     const n=d.indexOf(i);
     return button(i,`<b>${tag(i)}</b><strong>${a} → ${b}</strong><small>${sec} 秒</small><em>${desc}</em><i>${n<0?'＋':n+1}</i>`,n>=0);
   }).join('');
   return tapeControls(q,d,id)+`<div class="cutClips">${cards}</div>`;
 }
 function render(q,d,run){
   const facts=q.lines?`<div class="facts ${q.kind==='dial'?'compact':''}">${q.caption?'<small>'+q.caption+'</small><br>':''}${q.lines.join('<br>')}</div>`:'';
   const body=q.board==='splice'?splice(q,d,run.id):q.board==='route'?route(q,d):q.board==='print'?film(q,d):q.board==='wave'?waves(q,d):
     q.kind==='dial'?dials(q,d):q.board==='ticket'?pair(q,d):
     q.kind==='mix'?mix(q,d):q.kind==='matrix'?matrix(q,d):list(q,d);
   const label={order:'依次点选',many:'点选',proof:'选择'}[q.kind];
   const count=label&&q.board!=='route'&&q.board!=='splice'?`<div class="puzzleLine">${label} ${d.length} / ${q.answer.length}　·　再次点按取消</div>`:'';
   const attempts=run?.tries?.length?`<p class="puzzleLine">试拨记录　${run.tries.map(a=>a.join('')).join('　')}</p>`:'';
   return `<h3>${q.title}<button data-do="reset">重置</button></h3>${q.board==='map'?map():''}${facts}
      ${body}${count}${attempts}<div role="alert" class="warning" hidden></div>`;
 }
 return {render,tapeControls};
})();
