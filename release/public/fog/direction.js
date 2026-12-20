'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports)module.exports=make();
 else root.FogDirection=make();
})(globalThis,function(){
 // The active setting is derived from progress, never baked into an exported save.
 const byPage={};
 const cue=(art,cast,pages)=>{
   for(const id of pages.split(' '))byPage[id]={art,cast};
 };
 cue('cabin','yan','start read');
 cue('station','yan','wait letter');
 cue('station','xu','dock direct soft fare');
 cue('repair','xi','playback cup tin');
 cue('pier','xu','stairs');
 cue('apartment','yan','home look wall hook wallet');
 cue('home','','box inside newspaper reverse');
 cue('bazaar','gu','downstairs');
 cue('bazaar','','map');
 cue('counter','he','ticket queue teabag rush ledger stamp');
 cue('booth','he','punch stampTime clock ticketAsk');
 cue('counter','he','deck deckTalk ticketDone');
 cue('radio','lu','studio onAir air quiet private');
 cue('studio','lu','spool');
 cue('console','xi','sample');
 cue('console','lu','line noise filter clean voice');
 cue('radio','lu','offer takeKey leaveKey studioDone');
 cue('noodles','gu','diner eat askGu glass mirror nod orders bill listen press turn guPhoto dinerDone');
 cue('lamplight','yan','desk locate only exchange booths road result who deduced');
 cue('shutter','xu','confront shield');
 cue('diner','xu','frank refute answer why bag memoryAsk decide withXu');
 cue('diner','lu','withLu');
 cue('diner','yan','alone');
 cue('waterline','','crossing door');
 cue('switchboard','tao','register oldWire mail light signal');
 cue('pontoon','tang','seal self post return');
 cue('pontoon','xu','xu');
 cue('waterline','lu','lu');
 cue('openwater','','shore');
 const actors={'沈砚':'yan','许鹤年':'xu','沈汐':'xi','何青':'he','陆遥':'lu','顾姨':'gu','陶师傅':'tao','老唐':'tang'};
 const left=new Set(['yan','xi','lu','gu']);
 const first={dock:1,ticket:1,diner:1,confront:1,seal:2,home:1,studio:1};
 const rain=['cover','pier','lane','shed','bay','waterline','station','bazaar','empty','pontoon','openwater','shutter','tidehouse','nets'];
 const places={
   cabin:'渡轮 · 客舱',station:'雾港 · 客运站',repair:'省城 · 工作室',bazaar:'鱼市',empty:'夜市后巷',
   counter:'售票处',radio:'广播站',console:'广播站 · 录音室',lamplight:'家中',apartment:'家中',noodles:'面摊',
   shutter:'面摊外',waterline:'堤岸',switchboard:'值班室',pontoon:'栈桥',openwater:'海上'
 };
 function setting(run,v){
   const id=v.id,n=run.beat,seen=k=>run.seen.has(k);
   let {art,cast}=byPage[id];
   const voice=actors[v.lines?.[n]?.name]||'';
   let remote=['playback','cup','tin','sample','exchange','booths','withLu','lu'].includes(id);
   if((first[id]||0)>n)cast='';
   if(id==='read'&&n>=v.lines.length-2)art='station';
   if(id==='stairs'&&n>=2){art='lane';cast='yan'}
   if(id==='map'){
     const count=['ticketDone','studioDone','dinerDone'].filter(seen).length;
     art=count===3?'empty':count<2?'bazaar':'lane';
   }
   if(id==='downstairs'&&n<2)cast='yan';
   if(id==='exchange'||id==='booths'){cast='yan';remote=false}
   if((id==='refute'||id==='answer'&&n<4)&&seen('shield'))art='shutter';
   if(id==='answer'&&n>=8||id==='why'&&n<=1||id==='withXu'&&n<4)cast='gu';
   if(id==='alone'&&n===v.lines.length-1||id==='withXu'&&n===v.lines.length-1){art='empty';cast=seen('withXu')?'xu':''}
   if(id==='crossing'&&seen('withXu'))cast='xu';
   if(id==='door'&&n>0){cast='tao';if(n>1)art='switchboard'}
   if(id==='light'&&n>=3){art='shed';cast=''}
   if(id==='signal')art='shed';
   if(id==='return'&&n>=7){art='switchboard';cast='yan'}
   if(id==='shore'&&n>=2){art='bay';cast='yan'}
   if(id==='playback'&&n<=1){cast='yan';remote=false}
   if(voice&&voice!=='yan')cast=voice;
   if(cast==='yan')remote=false;
   const people=[];
   if(cast){
     if(cast!=='yan'&&!remote){
       const near=left.has(cast);
       people.push({src:'yan',side:near?'right':'left',flip:near,dim:!!voice&&voice!=='yan'});
       people.push({src:cast,side:near?'left':'right',dim:voice==='yan'});
     }else people.push({src:cast,side:'solo',remote,dim:false});
   }
   return {art,people,place:v.place||places[art]};
 }
 return {setting,byPage,rain,actors};
});
