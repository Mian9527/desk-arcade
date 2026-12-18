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
   const lamps=values.reduce((bits,i)=>bits^q.masks[i],31);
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
 function render(q,d){
   const facts=q.lines?`<div class="facts ${q.kind==='dial'?'compact':''}">${q.caption?'<small>'+q.caption+'</small><br>':''}${q.lines.join('<br>')}</div>`:'';
   const body=q.kind==='dial'?dials(q,d):q.board==='ticket'?pair(q,d):
     q.kind==='mix'?mix(q,d):q.kind==='matrix'?matrix(q,d):list(q,d);
   const label={order:'依次点选',many:'点选',proof:'选择'}[q.kind];
   const count=label?`<div class="puzzleLine">${label} ${d.length} / ${q.answer.length}　·　再次点按取消</div>`:'';
   return `<h3>${q.title}<button data-do="reset">重置</button></h3>${q.board==='map'?map():''}${facts}
      ${body}${count}<div role="alert" class="warning" hidden></div>`;
 }
 return {render};
})();
