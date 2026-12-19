'use strict';
window.RelayDevices=(()=>{
 const E=RelayGame,B=E.book;
 const roleName=i=>B.roles[i].name;
 const art=(file,extra='')=>`<img src="${file}.webp" alt="" draggable="false" ${extra}>`;
 function plate(r,cls='',caption=''){
   const img=E.illustration(r);
   if(!img)return '';
   return `<button class="stillFrame ${cls}" data-action="inspect" aria-label="查看插图 · ${E.view(r).name}"><img src="${img.file}.webp" alt="${img.alt}" draggable="false">${caption}</button>`;
 }
 const pad=n=>String(n).padStart(2,'0');
 const action=(k,t,active=false,n='')=>`<button data-action="${k}" data-index="${n}" aria-pressed="${active}">${t}</button>`;
 const hold=(caption,dest='')=>`<span class="lead-in">${caption}${dest?'<b>'+dest+'</b>':''}</span>`;
 const wave=bits=>`<span class="morse" aria-label="${bits.map(x=>x===1?'长':x===0?'短':'空').join('、')}">${Array.from({length:3},(_,i)=>`<i class="${bits[i]===1?'long':bits[i]===0?'short':'blank'}"></i>`).join('')}</span>`;
 const names=['短音','长音'];
 const svg=(view,data,extra='')=>`<svg viewBox="${view}" aria-hidden="true" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" ${extra}>${data}</svg>`;
 const symbols=[
   '<circle cx="48" cy="30" r="22"/><path d="M48 15v16l12 5M39 3h18"/>',
   '<path d="M48 7v43m-27 3h54M12 15h72M20 16 7 36h26zM76 16 63 36h26z"/><path d="M7 36q13 18 26 0M63 36q13 18 26 0"/>',
   '<circle cx="21" cy="15" r="10"/><circle cx="21" cy="45" r="10"/><path d="M30 18 83 50M30 42 83 10M47 30h3"/>'
 ];
 const sig=i=>svg('0 0 96 60',symbols[i],'stroke-width="4"');
 const emergency=svg('0 0 64 40','<circle cx="31" cy="8" r="3" fill="currentColor"/><path d="m12 20 8-8 8 2 9 8 6-4M28 14 22 24 7 33M23 24h10l4 12M45 10h13v21H45m-3-10h12m-5-5 5 5-5 5"/>','stroke-width="3.6"');
 const help={
  tune:['拖动调谐条，往信号更强的方向试。波形清楚后再用短音和长音抄录。','把指针移到 73 左右，照着三个波形的宽度输入短、短、长。'],
  plan:['看每个地点旁边的三段横线，宽度代表铃响的时长。','排水廊的铃声依次是短、短、长。选中半坡。'],
  wire:['点左边的来源，再点右边的去处。想换线时重新选两端即可。','排水廊接救援台，总机监听接录音机。'],
  film:['拖动遮板显示全部画面，再找绿色的紧急出口图案。','把遮板移到最右端，选择挂着剪刀招牌的卷帘门。'],
  gate:['找出旧照片上灯箱的形状。旧店和现在的门牌不按顺序排列。','裁缝铺是剪刀灯箱。查表可知是三号门。'],
  route:['经过的每段路都要花时间。点已走过的节点可以退回。','从市场口走石阶，过雨棚到三号门，三段各花一分钟。'],
  record:['点两位来电人的头像即可录制。可以随时切换，当前句会保留。'],
  mix:['点卡片放进口信轨道，先后顺序由你定。点已选卡片可以撤回。两人说过的话会影响结局。']
 };
 function scope(n){
   const strength=Math.min(100,Math.round(108-Math.abs(n-73)*2.7));
   let path='';
   const clear=E.clear(n);
   for(let x=0;x<540;x++){
     const a=(Math.sin(x*.71)+Math.sin(x*2.7)*.76+Math.sin(x*.125)*.51);
     const offset=x<100?x-42:x<260?x-184:x-330;
     const top=offset>=0&&offset<(x<260?55:161);
     const y=59+(clear?(top?Math.sin(x*1.5)*35*(.79+Math.cos(x*.31)*.21):Math.sin(x)*1.2):a*16+Math.cos(x*2.35+n)*12);
     path+=(x?'L':'M')+x+' '+y.toFixed(1);
   }
   return `<div class="signalHead"><span>接收强度　${Math.max(3,strength)}%</span><b>${clear?'信号清晰':'有干扰'}</b></div>
     ${svg('0 0 540 118','<path stroke-width="1.5" d="'+path+'"/>','preserveAspectRatio="none"')}
     <div class="pulseRead" aria-live="polite">${clear?wave([0,0,1]):'沿着信号变强的方向调谐'}</div>`;
 }
 function range(name,n){
   return `<input class="slide" type="range" value="${n}" min="0" max="100" step="1" aria-label="${name}">`;
 }
 function brief(r){
   return `<div class="briefCard">${plate(r,'archivePicture','<strong>月岭山线</strong><time>1999. 01. 08</time>')}
     <div class="firstNews"><small>东川日报　 /　旧闻重读</small><h2>最后一班电车停在半坡</h2>
     <p>${B.intro[0]}</p><p>${B.intro[1]}</p><div class="twenty"><small>2023. 01. 08　｜　二十四年后</small><p>${B.intro[2]}</p></div><p class="openingGoal">${B.mission}</p></div>
     </div>`;
 }
 function cast(r){
   return `<div class="castBrief"><div class="frameTitle">${plate(r)}<h2>同一部电话，三个午夜</h2><p>${B.rule}</p></div>
    <div class="portraits">${B.roles.map((p,i)=>`<section style="--hue:${p.color}"><div>${art(p.image)}<b>${p.year}</b></div>
      <strong>${p.name}<small>${p.job}</small></strong><p>${p.motive}</p></section>`).join('')}</div>
    <p class="operate">点角色或按 Q、W、E 换人。先从徐允书的夜班开始，找出白师傅的位置。阅读时不会消耗救援时间。</p></div>`;
 }
 function tune(d){
   return `<div class="testkit tuner"><div class="crt">${scope(d[0])}</div>
    <div class="rangeBar"><em>0</em>${range('调谐',d[0])}<em>100</em></div>
    <div class="dataRow">${action('play','重听铃声')}<strong>抄录</strong>${wave(d.slice(1))}</div>
    <div class="selectors">${action('tone','<i class="pip"></i>短音',false,0)}${action('tone','<i class="pip big"></i>长音',false,1)}${action('undo','退一格')}</div></div>`;
 }
 function plan(d){
   const stations=[['山顶','水塔',[1]],['半坡','排水廊',[0,0,1]],['山脚','站台',[0,1]]];
   return `<div class="planBoard">
     <div class="sampleLine">${hold('徐允书发来的铃声')}${wave([0,0,1])} ${action('play','重听')}</div>
     <div class="blueprint">
       ${svg('0 0 900 260','<g stroke-width="2" opacity=".56"><path d="M-10 70Q120 52 354 132T910 221 M-10 80Q120 62 354 142T910 231"/><path d="M0 124 110 116 152 145 236 139 396 193 480 191 576 220 760 250M10 150 87 143 143 168 228 164 362 221 461 225 588 257"/><path d="m56 240 86-32 30 12 37-10 63 42M368 5l146 46 81-14 96 45 90-5 119 45M588 4l116 42 83-1 108 38"/><circle cx="449" cy="158" r="26"/></g>','preserveAspectRatio="none"')}
       ${stations.map(([pos,label,bits],i)=>action('select',`<small>${pos}</small><strong>${label}</strong>${wave(bits)}`,d[0]===i,i)).join('')}
     </div></div>`;
 }
 function wire(d,local){
   const cap=['A 排水廊','B 总机监听'],to=['站内广播','救援台','录音机'];
   const colors=['#83edd1','#ffc77b'];
   const path=d.map((j,i)=>j===-1?'':`<path stroke="${colors[i]}" stroke-width="4.6" d="M0 ${i*100+50} C100 ${i*100+50+36} 108 ${33.33+66.66*j+52} 200 ${33.33+66.66*j}"/>`).join('');
   return `<div class="socketBox"><div class="wiring">
    <div class="inputs">${cap.map((t,i)=>action('from',t+'<i></i>',local.from===i,i)).join('')}</div>
    ${svg('0 0 200 200',path,'preserveAspectRatio="none"')}
    <div class="outputs">${to.map((t,i)=>action('to','<i></i>'+t,d.includes(i),i)).join('')}</div>
    </div><div class="wireHelp"><span>${local.from>=0?'已选 '+cap[local.from]+'，点右边的插孔':'先点左边的来源，再点右边的插孔'}</span>${action('reset','拔掉接线')}</div></div>`;
 }
 function changed(id,d){
   const first=id==='news';
   const older=first?['求救中断，搜救队误赴山顶','总机接线员徐允书被停职调查。获救青年的身份仍未确认。']:['救援队在市场寻门未果','队员挨家敲门，直到零点十分水淹通道，仍没找到入口。'];
   const newer=first?['转接成功，半坡仍有一人失踪','值班录音证明徐允书始终在岗。救援队被积水困在正门，没能及时在市场找到后门。']:['零点零八分，救援队抵达三号门','破门还需两分钟。白贤洙以为年轻人仍在通道里，折回去找他。等队员进去，门边只剩一部电话。'];
   const doc=(line,after)=>`<div class="sheetCopy ${after?'updated':''}"><div><span>${first?'东 川 日 报':'月 岭 山 线　 /　搜 救 档 案'}</span><small>${after?'改写后':'原记录'}</small></div><h3>${line[0]}</h3><p>${line[1]}</p></div>`;
   return `<div class="comparison" style="--slide:${d[0]}%"><div class="clipping">${doc(older,false)}${doc(newer,true)}<b></b></div>
    <div class="rangeBar"><span>原记录</span>${range('对照改写前后',d[0])}<span>改写后</span></div>
    <p class="cause">${first?'你接通救援台，也留下了录音。':'你的路线让队伍提前到了。'}<span>${d[0]>=95?(first?'现在缺的是后门的位置。':'还得让白师傅别往回走。'):''}</span></p></div>`;
 }
 function film(d){
   return `<div class="enlarger" style="--slide:${d[0]}%"><div class="negative">
    ${art('market')}
    ${[0,1,2].map(i=>`<button data-action="door" data-index="${i}" aria-label="照片中第${i+1}扇门" aria-pressed="${d[1]===i}">${sig(i)}${i===2?'<b>'+emergency+'</b>':''}</button>`).join('')}
    <div class="mask"><span>17</span></div></div>
    <div class="rangeBar"><span>见报范围</span>${range('拉开印相遮板',d[0])}<span>完整底片</span></div></div>`;
 }
 function gate(d){
   const shops=[['03','裁缝铺',2],['11','钟表行',0],['07','米粮店',1]];
   return `<div class="directory"><div class="sampleLine">${hold('姜泰律的口信','“门上面是把大剪刀。”')}</div>
    <div class="ledgerGrid">${shops.map(([n,name,k],i)=>action('select',`<small>门号　${n}</small>${sig(k)}<strong>${name}</strong>`,d[0]===i,i)).join('')}</div></div>`;
 }
 function route(path){
   const xy=[[10,51],[36,19],[36,81],[65,19],[65,81],[90,51]];
   const roads=E.paths.map(([a,b,c])=>{
     const [x,y]=xy[a],[u,v]=xy[b],p=path.indexOf(a),q=path.indexOf(b);
     const done=p!==-1&&q!==-1&&Math.abs(p-q)===1;
     return `<path d="M${x} ${y} L${u} ${v}" class="${done?'used':''}"/>`;
   }).join('');
   const costs=E.paths.map(([a,b,c])=>`<i style="left:${(xy[a][0]+xy[b][0])/2}%;top:${(xy[a][1]+xy[b][1])/2}%">${c}</i>`).join('');
   const stops=xy.map(([x,y],i)=>`<button data-action="walk" data-index="${i}" style="left:${x}%;top:${y}%" aria-pressed="${path.includes(i)}" class="${E.cost(path.at(-1),i)&&path.at(-1)!==5?'near':''}">${E.routeNodes[i]}</button>`).join('');
   return `<div class="routeCard"><div class="trail">${svg('0 0 100 100',roads,'preserveAspectRatio="none"')}${costs}${stops}</div>
    <div class="wireHelp"><strong class="${E.minutes(path)>3?'over':''}">用时　${E.minutes(path)} / 3 分钟</strong>${action('reset','重新标记')}</div></div>`;
 }
 function clip(r,i){
   const k=i?'daughter':'report',c=r.clips[i];return c<0?'':B.replies[k][c][1];
 }
 function voices(r,mix){
   return `<div class="voiceDeck">${[0,1].map(i=>{
     const p=B.roles[i+1],text=clip(r,i),order=r.draft.indexOf(i);
     return `<button class="tape" data-action="${mix?'queue':'record'}" data-index="${i}" aria-pressed="${mix?order>=0:!!text}" style="--hue:${p.color}">
        ${art(p.image)}<span><b>${p.year}　${p.name}</b><span>${text?'“'+text+'”':i?'她知道父亲害怕什么。':'他是唯一能证明自己平安的人。'}</span></span>
        <em>${mix?order<0?'加入':pad(order+1):text?'已录':'去录音'}</em></button>`;
   }).join('')}
   ${mix?`<div class="playOrder">${[0,1].map(i=>`<span>${pad(i+1)}　${r.draft[i]===undefined?'待加入':roleName(r.draft[i]+1)}</span>`).join('<b>➜</b>')}</div>`:''}</div>`;
 }
 function standby(r){
   const who=B.roles[r.focus],on=B.roles[B.nodes[r.step].who];
   return `<div class="personal" style="--hue:${who.color}">${art(who.image)}<div><small>${who.year}　${who.job}</small><h2>${who.name}</h2><p>${who.motive}</p>
      <p>${r.step==='record'&&r.focus?('已录口信　“'+clip(r,r.focus-1)+'”'):r.bag.length>2?B.records[r.bag.at(-1)].body:'电话刚刚接通。'}</p>
      <strong>正在等${on.name}　·　${B.nodes[r.step].goal}</strong></div></div>`;
 }
 function end(r){
   const out=E.outcome(r);
   return `<div class="endCard">${plate(r)}${hold('零点十分','救援结果 '+pad(out.kind+1)+' / 03')}<h2>${out.title}</h2>
      <p>通话断了七秒。候车室里，另一部电话响了。</p>
      <div class="endStats"><span>已改写 2 份记录</span> <span>本次用时 ${Math.max(1,Math.ceil(r.elapsed/60000))} 分钟</span></div>
      <div class="selectors">${action('replay','重录口信')+action('main','回到首页')}</div></div>`;
 }
 function summary(r){
   const node=B.nodes[r.step],final=r.id==='finish',out=B.finale(r);
   const duration=Math.max(1,Math.ceil(r.elapsed/60000));
   const {choices,findings}=E.chapterReview(r,node.part);
   const rescue=final?`<div><dt>开场救援</dt><dd>零点十分 · ${E.outcome(r).title}</dd></div>`:'';
   return `<div class="endCard">${plate(r)}${hold(final?'全篇完':'本章完',final?'本次结局 '+pad(out.ending+1)+' / '+pad(B.captions.length):pad(node.part+1)+' / 10')}
    <h2>${final?out.title:node.name}</h2>
    <dl class="dispatchLog">${rescue}<div><dt>${final?'终章':'本章'}选择</dt><dd>${choices.join('<br>')}</dd></div>
     ${final?'':`<div><dt>本章调查</dt><dd>${findings.join('、')}</dd></div>`}</dl>
    <div class="endStats"><span>手记 ${r.bag.length} 份</span><span>相册 ${E.album(r).length} 幅</span><span>用时 ${duration>=60?Math.floor(duration/60)+' 小时 ':''}${duration%60} 分钟</span></div>
    <div class="selectors">${action('volumes','章节目录')+action('main','回到首页')}</div></div>`;
 }
 function content(r,local){
   const d=r.draft;
   if(B.tasks[r.id])return RelayBoard.render(B.tasks[r.id],d,local);
   if(B.nodes[r.id]?.summary)return summary(r);
   switch(r.id){
     case 'brief':return brief(r);
     case 'cast':return cast(r);
     case 'standby':return standby(r);
     case 'tune':return tune(d);
     case 'plan':return plan(d);
     case 'wire':return wire(d,local);
     case 'news':case 'amend':return changed(r.id,d);
     case 'film':return film(d);
     case 'gate':return gate(d);
     case 'route':return route(d);
     case 'record':return voices(r,false);
     case 'mix':return voices(r,true);
     case 'end':return end(r);
   }
   return '';
 }
 return {content,help,scope,plate};
})();
