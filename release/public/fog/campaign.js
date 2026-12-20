'use strict';
(function(root,make){
 if(typeof module==='object'&&module.exports){
   module.exports=make(require('./inquiry.js'),Array.from({length:9},(_,i)=>require('./voyage-'+String(i+2).padStart(2,'0')+'.js')),require('./lost-sounds.js'));
 }else root.HarborCampaign=make(root.HarborInquiry,root.HarborVolumes,root.LostSounds);
})(globalThis,function(P,volumes,visits){
 const story=x=>typeof x==='function'?s=>story(x(s)):x.replaceAll('|','\n\n');
 const number=n=>'〇一二三四五六七八九十'[n];
 const artNames={cabin:'舱里',station:'客运站',repair:'修复室',bazaar:'鱼市',empty:'夜巷',counter:'柜台',radio:'广播站',
   console:'录音室',lamplight:'灯下',apartment:'旧居',noodles:'面摊',shutter:'后门',waterline:'堤岸',switchboard:'值班室',pontoon:'栈桥',openwater:'海上',
   tidehouse:'水听站',foundry:'失物房',nets:'晒网场',aerial:'广播站天台',lamproom:'灯下站',repeater:'中继站',cobbler:'修鞋铺',beacons:'锚灯',lastpost:'临时邮局'};
 const landscapes=['pier','tidehouse','foundry','nets','aerial','lamproom','repeater','cobbler','beacons','lastpost'];
 function expand(book){
   const {pages,tasks,records,chapters,scenes}=book;
   const first=Object.keys(tasks),starts=['start'],endings=[],picks=[],mounts={},summary=[],letters=['letter'],reels={};
   Object.assign(scenes,artNames);
   for(const page of Object.values(pages))page.chapter=1;
   for(const record of Object.values(records))record.chapter=1;
   const voices={
     box:['后背那几个数字是身高，都用厘米。','我每年都在追你，最后一次只差一点儿。','把三条刻痕按年排，别按高低排。'],
     punch:['一联从正面看，一联只能从背面看。','我小时候总在车票反面画人，透过灯，左手就变成了右手。','把两张票竖着叠在一起，孔得正好透光。'],
     ticketAsk:['先看同一时刻两只钟各自指向哪儿。','广播的时间要准一点，爸以前教我拿它校手表。','票房那只旧钟走得快，得把快出来的几分钟扣掉。'],
     filter:['电闸下的数字都要看，一个动作会拨动不止一条线。','动过一次，再动一次。海水冲走脚印也得这样才好。','先从两头的灯找起，注意中间反复出现的号码。'],
     mirror:['镜子里看见的衣袖，换回人身上会在哪边？','雨衣的扣子我换过两次。只有那块蓝鲸，我一次也没舍得动。','认出一件衣服，还没认出穿它的人。'],
     orders:['每张凳子上都坐过一个人，找找谁挨着谁。','四碗面一块儿端，可别把我的葱花放到别人碗里。','从紧挨着的两张单子开始，再排除两端。'],
     locate:['录音里出现过的三种声音，每种都不能少。','我跑了三趟，录回来的天底下最吵的那一条，反倒最短。','双铃在三处都能录到，木槌和铁链才是区分地点的关键。'],
     road:['桥上打了封条，不要从上边走。','小时候去盐仓，比的从来不是谁走得近，是谁鞋上带回来的泥少。','图上标注的是分钟。最后一段到跳板的时间也要算。'],
     who:['票、雨衣都可以借，习惯做的小动作却未必。','左手食指那儿，我很小的时候就动过手术。','找两份相互印证的口述。得有一个在船上亲眼见过。'],
     refute:['只比钟点和赶路所需的时间。','潮水再快，也得一级一级地往上漫。','先推算最早能到的时刻，再对照最后一张船联。'],
     signal:['信号纸上标了引船、靠岸和拒绝。','晚上看灯，捂一只眼睛，再睁开，灯就没那么刺眼。','白灯得连着两回，别在中间换颜色。']
   };
   for(const [i,id] of first.entries())Object.assign(tasks[id],{ordinal:i+1,voices:voices[id]});
   // Preserve the last scene of the original chapter and its three different companions.
   pages.return.links=[['shore','收好退件条']];
   pages.shore={...pages.end,style:'',links:[['report1','整理手记']]};
   delete pages.end;
   let ch=1;
   function page(id,name,text,links,where,get=[],style=''){
     if(pages[id]||!name||!text)throw Error('Invalid page '+id);
     const [art,place,cast]=where;
     pages[id]={name,text:story(text),art,place,cast,get,links,chapter:ch,style};
     mounts[id]={art,cast};
   }
   function report(art,body){
     const id='report'+ch;
     summary.push(id);
     page(id,'第'+number(ch)+'章　'+chapters[ch-1],body,[['c'+(ch+1)+'_1','进入下一章']],art,[],'report');
   }
   report(['openwater','开往北汊','yan'],s=>
     '阿汐没有上那班客轮。她在盐仓打完电话，搭夜邮船去了北汊。小满借她的票和黄雨衣去了城南。'+
     '|'+(s.has('xu')?'许叔把父亲用过的结教给了我。':s.has('lu')?'陆遥留在台里，我们约好每隔一刻钟应答一次。':'我从绳结里挑出一小截接过的磁带，单独包好。')+
     '|退件条上转交人的名字，属于十二年前掉进海里的父亲。');
   function sideStory(entry,to){
     const v=visits[ch],tape='tape'+ch,splice='splice'+ch,owner='owner'+ch;
     const where=[landscapes[ch-1],v.place,v.cast];
     pages[entry].links=[[tape,'支线 · '+v.title],[to,'继续主线']];
     page(tape,v.title,v.open,[[splice,'打开接带台']],where);
     page(splice,'声音失物处 · '+v.title,v.job,[[owner,'交还录音']],where);
     reels[splice]=P.splice(v);
     const links=v.choice.map(([label,text],i)=>{
       const id='give'+ch+'_'+i;
       page(id,label,text,to,where);
       return [id,label];
     });
     records[tape]={chapter:ch,type:'留声',name:v.title,body:v.note};
     page(owner,'找到的声音 · '+v.title,v.reveal,links,where,[tape]);
     for(const id of [tape,splice,owner,...links.map(x=>x[0])])pages[id].extra=true;
   }
   for(const write of volumes){
     ch++;
     const volume=write(P),{steps}=volume;
     const prefix='c'+ch+'_';
     if(steps.length!==6||volume.title!==chapters[ch-1])throw Error('Wrong volume '+ch);
     starts.push(prefix+'1');
     let branch=0;
     const chosen=[];
     for(const [index,step] of steps.entries()){
       const n=index+1,from=prefix+n,task='q'+ch+'_'+n,note='n'+ch+'_'+n,after='after'+ch+'_'+n;
       const {name,where,text,question,q,clue,voices,fork,letter}=step;
       const next=n===6?'close'+ch:prefix+(n+1);
       page(from,name,text,[[task,step.action||'查看现场']],where);
       page(task,q.title,question,[[after,step.submit||'核对']],where);
       tasks[task]={...q,ordinal:n,voices};
       if(q.solutionLabel){
         tasks[task].hints=[...q.hints.slice(0,2),'解法　选中'+q.answer.map(i=>records[q.items[i]].name).join('、')+'。'];
       }
       records[note]={name:clue[0],body:clue[1],type:clue[2]||'调查',chapter:ch,plate:task};
       const to=letter?'letter'+(letters.length+1):next;
       let links=to;
       if(fork){
         const code='c'+ch+(branch++?'b':'a');
         links=fork.map(([label,response],i)=>{
           const id=code+i;
           page(id,label,response,to,where);
           return [id,label];
         });
         chosen.push({from:after,links});
       }
       page(after,clue[0],step.after,links,where,[note]);
       if(n===visits[ch].at){
         if(fork)throw Error('Two choices at '+after);
         sideStory(after,to);
       }
       if(letter){
         const caption='第'+number(letters.length+1)+'封信';
         const body=story(letter);
         records[to]={name:caption,body,type:'家书',plate:to,chapter:ch};
         page(to,caption,body,[[next,'夹进手记']],where,[to],'letter');
         letters.push(to);
       }
     }
     if(branch!==2)throw Error('Missing choice in chapter '+ch);
     picks[ch]=chosen;
     if(ch<10){
       page('close'+ch,'退潮以前',volume.close,[['report'+ch,'整理手记']],volume.last);
       report(volume.last,volume.report);
     }else{
       for(const [i,[name,where,text]] of volume.endings.entries()){
         const id='ending'+i;
         endings.push({id,name});
         page(id,name,text,[['end','读完这封信']],where);
       }
       page('close10','信纸的另一面',volume.close,s=>[[endings[volume.result(s)].id,'封好回信']],volume.last);
       page('end','给明天的信','全篇完',[],volume.last,[],'finish');
     }
   }
   if(ch!==10||letters.length!==7||endings.length!==5)throw Error('Incomplete harbor manuscript');
   const counts=chapters.map((_,i)=>Object.keys(tasks).filter(id=>pages[id].chapter===i+1).length);
   // Record plates are derived solely from unlocked investigations and letters.
   for(const name of first)for(const key of pages[name].get)records[key].plate=name;
   return Object.assign(book,{starts,picks,summary,endings,letters,counts,mounts,number,P,reels,landscapes,
     chapterName:ch=>'第'+number(ch)+'章 · '+chapters[ch-1]});
 }
 return expand;
});
