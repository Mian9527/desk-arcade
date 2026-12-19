'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make(require('./cases.js'),Array.from({length:10},(_,i)=>require('./volume-'+String(i+1).padStart(2,'0')+'.js')));
 else root.RelayCampaign=make(root.RelayCases,root.RelayVolumes);
})(globalThis,function(cases,volumes){
 const titles=['雪夜第十九人','缝进袖口的票','暗房里的盲点','不熄灯的洗衣房','水追着车灯','退信保管处','慢七秒的钟','没有脸的证人','逆行的末班车','天亮请回电'];
 const captions=['回线长明','无名营业所','借展到期','更正栏','下一班的纸条'];
 const stills=[
   ['夜班柜门里的来电','徐允书在第十九号旧柜前掀开红呢大衣，发现一部没有拨号盘的电话。'],
   ['暗房门口','尹海真提着两碗夜宵推开暗房门，撞见了正在描纸样的姜泰律。'],
   ['留在风口的蓝条毛巾','白底蓝条毛巾挂在石桥下，补丁上绣着一只小鸟和一枚柿子。'],
   ['伞收起来的时候','旧院的女工把灰伞收起来，准备走出用白床单隔出的临时住处。'],
   ['三十秒的月台','洪在民扶住半开的车门，雪中的旅客正从绿白小巴下来。'],
   ['坐着也能摸到梨','长大的寄信人坐在挂着红水壶的梨树下，伸手就能碰到低枝。'],
   ['第二把椅子','两张椅子挨着总机，徐允书给身旁空着的那一张摆正了耳机。'],
   ['报纸的右下角','一张新报纸从印刷机滚出，窗里映着没有行人的道口。'],
   ['第十九盏灯','两位巡查员在救援队陪同下走向灯光，架子上还挂着装在透明袋中的旧头盔。'],
   ['天亮请回电','白夏景在清晨的车站窗边，给红电话那头留下最后一张回执。'],
 ];
 const chapters=titles.map((title,i)=>'第'+'一二三四五六七八九十'[i]+'章 · '+title);
 const key=i=>'c'+String(i+1).padStart(2,'0');
 const chapterStart=i=>i===0?'brief':key(i)+'s1';
 const number=(id,v)=>Number(v[id]||0);
 function flags(r){
   const a=r.answers;
   const sum=keys=>keys.split(' ').reduce((n,id)=>n+number(id,a),0);
   const proof=+(sum('3b 5b 6b 8a 8b')>=3);
   const safe=+(sum('1b 2b 4a 6a 10a')<=2);
   const relay=number('10b',a);
   const ending=safe?(relay?(proof?0:1):2):(proof?3:4);
   return {...a,proof,safe,relay,ending,dad:+(r.clips[0]===1||r.clips[1]===0),name:r.clips[0],song:+(r.clips[1]===0),order:r.order};
 }
 function finale(r){const f=flags(r);return {...f,title:captions[f.ending]}}
 function paragraph(line){
   const [,filter,text]=line.match(/^(?:\[([^\]]+)\])?(.+)$/);
   const conditions=filter?.split('&').map(c=>{const [id,n]=c.split(':');return [id,Number(n)]})||[];
   return {text,conditions};
 }
 function reading(scene,r){
   const f=flags(r);
   return scene.paragraphs.filter(row=>row.conditions.every(([k,n])=>f[k]===n)).map(row=>row.text).join('\n\n');
 }
 function parse(raw){
   const scenes=[];
   for(const row of raw.trim().split(/\r?\n/)){
     const line=row.trim();
     if(!line)continue;
     if(line.startsWith('@')){
       const [minute,who,art,...name]=line.slice(1).split(' ');
       scenes.push({minute:Number(minute),who:Number(who),art,name:name.join(' '),paragraphs:[]});
     }else if(line.startsWith('>')){
       const [id,...labels]=line.slice(1).split('|');
       scenes.at(-1).choice={id,labels};
     }else scenes.at(-1).paragraphs.push(paragraph(line));
   }
   return scenes;
 }
 function build({nodes,illustrations,records,roles}){
   const tasks={};
   nodes.outro.button='查看救援结果';
   Object.assign(nodes.end,{next:'c01s1',goal:'接起寄物柜里的电话。'});
   for(const [part,chapter] of chapters.entries()){
     const n=key(part),scenes=parse(volumes[part]),last=part===chapters.length-1;
     if(scenes.length!==7||cases[part].length!==6)throw Error('章节不完整 '+chapter);
     const end=last?'finish':n+'-close';
     scenes.forEach((scene,index)=>{
       const j=index+1,tail=j===7,p=cases[part][index];
       const id=n+'s'+j,plate=tail?'chapter-'+n.slice(1):n+'-'+j,next=tail?end:plate;
       const goal=tail?(last?'听见最后一次回铃。':'听完这段通话。'):p.name;
       const {who,minute,art}=scene;
       const previous=index?n+'-'+index:'';
       const lead=previous?[paragraph(cases[part][index-1].record)]:[];
       nodes[id]={...scene,id,plate,part,index,next,goal,previous,paragraphs:lead.concat(scene.paragraphs),
         button:tail?(last?'天亮以后':'本章小结'):'开始调查'};
       if(tail){
         illustrations[plate]=stills[part][1];
         nodes[end]={id:end,part,index:7,who,minute,art,desk:true,summary:true,plate,name:last?'天亮以后':chapter,
           goal:last?'回线已收。':'接听下一通电话。',next:last?'':chapterStart(part+1)};
         return;
       }
       illustrations[plate]=p.alt;
       const role=roles[who];
       records[plate]={name:p.name,type:'第'+(part+1)+'章 · '+role.name,body:p.record,plate};
       tasks[plate]=p;
       nodes[plate]={id:plate,plate,part,index,who,minute,art,name:p.name,goal:p.goal,desk:true,award:plate,next:n+'s'+(j+1)};
     });
   }
   return {chapters,titles,stills,chapterStart,tasks,reading,finale,captions};
 }
 return {build};
});
