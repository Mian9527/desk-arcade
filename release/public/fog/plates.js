'use strict';
// The casebook uses the actual exhibits: the route followed, waveform, punched
// ticket or selected evidence is drawn on a contact print. No image URLs in saves.
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make(require('./engine.js'));
 else root.HarborPlates=make(root.FogGame);
})(globalThis,function(E){
 const B=E.book;
 const list=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const art=B.landscapes;
 const portraits=Object.entries(E.direction.actors);
 const companions={mate:['灯前的结','xu'],relay:['一条没有挂断的线','lu'],own:['纸包里的声音','yan']};
 const num=n=>String(n).padStart(2,'0');
 const text=(x,y,s,size=20,color='#243f40',align='start')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${align}" font-family="serif">${s}</text>`;
 function svg(body){return `<svg viewBox="0 0 640 340" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">${body}</svg>`}
 const circle=(x,y,r,fill,line='none',w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="${w}"/>`;
 const stamp=(serial,x=522,y=238)=>`<g transform="translate(${x} ${y}) rotate(-13)" opacity=".8" fill="none" stroke="#923b26">
   ${circle(0,0,44,'none','#923b26',3)}${circle(0,0,39,'none','#923b26',1)}
   <path d="M-40 -12H40M-40 12H40M34 -6q20 -9 40 0t40 0M36 2q20 -9 40 0t40 0M37 10q20 -9 40 0t40 0"/>
   ${text(0,-17,'雾 港',14,'#923b26','middle')}${text(0,7,serial,17,'#923b26','middle')}${text(0,30,'收 讫',13,'#923b26','middle')}</g>`;
 function envelope(n){
   return svg(`<g transform="rotate(${n%2?3:-3},314,170)">
   <rect x="100" y="75" width="448" height="230" rx="3" fill="#081d24" opacity=".54"/>
   <rect x="93" y="63" width="448" height="230" fill="#ddbc85"/>
   <path d="M93 293 310 114 541 293" fill="#efdbb5" stroke="#b99762"/>
   <path d="M93 63 302 209 Q317 216 332 209 L541 63" fill="#f9e9c9" stroke="#b99762"/>
   <g transform="translate(129 89)" stroke="#ac5238" fill="none">${list(6,i=>`<rect x="${i*24}" width="19" height="23"/>`)}</g>
   <path d="M422 89h89v72h-89z" fill="#316365" stroke="#fdf3cc" stroke-dasharray="5 1" stroke-width="8"/>
   <path d="M433 132q15 -20 45 -5l16 -9 -6 15 7 7 -17 -3q-18 20 -45 -5M450 114l3 -7 4 7" fill="#f8deb2"/>
   ${text(317,172,'第'+B.number(n)+'封信',25,'#68412d','middle')}${stamp('09 · '+num(n),407,205)}
   </g>`);
 }
 function board(q){
   const ink='#173b3e',brick='#aa4c32',pale='#f8e9be';
   if(q.board==='route'||q.board==='print'||q.board==='ticket'){
     const n=q.board==='route'?4:q.board==='ticket'?3:5,g=172/n,grid=i=>[184+(i%n+.5)*g,94+(Math.floor(i/n)+.5)*g];
     const lines=list(n*n,i=>{
       const [x,y]=grid(i);
       return `<rect x="${x-g/2}" y="${y-g/2}" width="${g}" height="${g}" fill="${q.answer.includes(i)?'#4b7d73':pale}" stroke="#aeac8a" stroke-width="1.7"/>`;
     });
     return lines+(q.board==='route'?`<polyline points="${q.answer.map(i=>grid(i).join(',')).join(' ')}" stroke="${pale}" fill="none" stroke-width="5"/>${q.answer.map(i=>circle(...grid(i),6,brick,pale,2)).join('')}`:'');
   }
   if(q.kind==='dial'){
     return `<rect x="115" y="127" width="315" height="109" rx="14" fill="${ink}"/>${q.answer.map((v,i)=>{
       const dx=306/q.answer.length;
       return `<rect x="${123+i*dx}" y="135" width="${dx-8}" height="93" rx="5" fill="#e7d5ac"/>${text(119+(i+.5)*dx,198,v,51,ink,'middle')}`;
     }).join('')}${circle(95,181,6,brick)}${circle(449,181,6,brick)}`;
   }
   if(q.board==='wave'||q.kind==='mix'){
     return `<rect x="100" y="101" width="315" height="152" rx="13" fill="#294e4d" stroke="${ink}" stroke-width="4"/>
       <rect x="116" y="120" width="282" height="80" rx="9" fill="#c5ad77"/>
       ${[157,355].map((x,i)=>circle(x,160,33,ink)+circle(x,160,16,'#fff6d9')+circle(x,160,11,'#896c50',ink,5)).join('')}
       ${list(26,i=>{const high=6+Math.abs(Math.cos((i+1)*(q.answer[0]+.7)))*33;return `<path stroke="${brick}" stroke-width="3" d="M${195+i*5} ${160-high/2}v${high}"/>`})}
       ${list(5,i=>circle(171+i*43,224,9,q.answer.includes(i)?'#efa863':'#71938b',ink,2))}`;
   }
   const captions=q.kind==='matrix'?q.rows.map(([name,opts],i)=>name+'   '+opts[q.answer[i]]):
     q.answer.map(i=>q.kind==='proof'?B.records[q.items[i]].name:q.items[i]);
   return captions.map((cap,i)=>{
     const y=108+(i+.72)*141/captions.length;
     return `<path d="M117 ${y+9}h325" stroke="#aca385"/>${circle(137,y-5,6,brick)}${text(164,y,String(cap).slice(0,14),captions.length>4?18:20)}`;
   }).join('');
 }
 function plate(q,ch){
   return svg(`<g transform="rotate(${(ch+q.ordinal)%2?2:-2} 315 170)">
    <rect x="73" y="43" width="515" height="268" fill="#071417" opacity=".56"/>
    <path d="M60 32H576V294H60Z" fill="#ecdcb7"/><path d="M74 46H562V280H74Z" fill="none" stroke="#9d815a"/>
    <path d="M464 35V295" stroke-dasharray="5 5" stroke="#987345" stroke-width="2"/>
    ${text(100,78,q.title,23)}${text(482,75,'档 案',18)}${text(484,109,num(ch)+' / '+num(q.ordinal),17)}
    ${board(q)}${stamp(num(ch)+' · '+num(q.ordinal),502,218)}
    <path fill="#ebdbafa8" d="m121 35 114 -22 4 25 -114 20zm289 246 102 -9 3 29 -104 7z"/></g>`);
 }
 const cards=[];
 for(let ch=1;ch<=B.chapters.length;ch++){
   cards.push({id:B.starts[ch-1],group:'沿岸',name:B.chapterName(ch),file:art[ch-1],ch});
   for(const [id,q] of Object.entries(B.tasks).filter(([id])=>B.pages[id].chapter===ch)){
     cards.push({id,group:'调查',ch,name:q.title,file:E.direction.byPage[id].art,draw:()=>plate(q,ch)});
   }
   for(const [i,id] of B.letters.entries())if(B.records[id].chapter===ch){
     cards.push({id,group:'家书',ch,name:B.records[id].name,file:'lamplight',draw:()=>envelope(i+1)});
   }
 }
 for(const [name,src] of portraits)cards.push({id:'person-'+src,name,portrait:src,group:'人物',file:src==='xi'?'bay':'lane'});
 for(const [id,[name,src]] of Object.entries(companions))cards.push({id,name,group:'同行',portrait:src,file:'pontoon',ch:1});
 for(const {id,name} of B.endings)cards.push({id,name,group:'结局',file:B.pages[id].art,ch:10});
 const index=new Map(cards.map(c=>[c.id,c]));
 function unlocked(run){
   const seen=new Set(run.journal.map(j=>j.id)),people=new Set();
   for(const id of run.path){
     const cast=E.direction.byPage[id].cast;
     if(cast)people.add(cast);
   }
   return cards.filter(c=>c.group==='人物'?people.has(c.portrait):c.group==='同行'?run.bag.includes(c.id):
     c.group==='调查'||c.group==='结局'?seen.has(c.id):run.seen.has(c.id));
 }
 function render(c){
   const actor=c.portrait?`<img class="subject" src="${c.portrait}.webp" alt="">`:'';
   return `<span class="harborPrint" role="img" aria-label="${c.name}"><img src="${c.file}.webp" loading="lazy" alt="">${actor}${c.draw?c.draw():''}</span>`;
 }
 return {cards,index,unlocked,render,envelope};
});
