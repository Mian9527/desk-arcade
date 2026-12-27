'use strict';
const {randomInt,randomUUID}=require('node:crypto');
const E=require('./public/museum/engine.js');
const {choice}=require('./online-utils.cjs');
const fields={buy:['id','extra'],suggest:['id'],post:['id'],ballot:['report'],withdraw:[],endorse:['index'],hint:['level']};
module.exports={
  kind:'museum',max:4,seats:(_,n)=>n,cooperative:true,requirePresent:true,
  scripts:['coop.js'],frameScript:'coop.js',guide:true,
  help:'调查材料与行动力全队共用，各自浏览、试算和记笔记。用建议或置顶与队友讨论。每人独立提交，全部提交后对照意见，全员确认同一份报告才揭晓。新调查会清空已提交的意见。队友重连期间暂停提交。',
  options:{
    caseId:choice('案卷',...E.files.map(f=>[f.id,f.title])),
    mode:choice('动态案难度',['normal','普通'],['relaxed','宽松'],['expert','严谨'])
  },
  create({caseId='silver',mode='normal'}={},count){
    if(!Number.isInteger(count)||count<2||count>4)throw Error('请召集 2 至 4 名调查员');
    const s=E.create(caseId,randomInt(1,0x100000000),mode);
    const match=randomUUID(),empty=()=>Array(count).fill(null);
    const suggestions=empty(),pins=empty(),reports=empty(),endorsements=empty(),tips=empty(),authors=[];
    const comparing=()=>reports.every(Boolean);
    const seatOK=i=>Number.isInteger(i)&&i>=0&&i<count;
    let version=0;
    function answer(data,seat){
      if(s.result||!seatOK(seat)||!data||typeof data!=='object'||Array.isArray(data))throw Error('当前无法操作');
      const {action,round,version:rev,id}=data;
      if(round!==s.log.length+1||rev!==version)throw Error('案卷有变化，请重新确认');
      if(typeof action!=='string'||!Object.hasOwn(fields,action)||Object.keys(data).length!==fields[action].length+3||
        !fields[action].every(k=>Object.hasOwn(data,k)))throw Error('操作内容不完整');
      if(action==='buy'){
        E.inspect(s,id,data.extra);
        authors.push(seat);
        for(let i=0;i<count;i++)if(suggestions[i]===id)suggestions[i]=null;
        reports.fill(null);endorsements.fill(null);tips.fill(null);version++;
      }else if(action==='suggest'||action==='post'){
        const list=action==='suggest'?suggestions:pins;
        if(id!==null){
          const item=E.view(s).items.find(i=>i.id===id);
          if(!item||item.locked||s.log.some(l=>l.id===id)!==(action==='post'))throw Error('请选择相应的材料');
        }
        if(list[seat]===id)throw Error('请勿重复操作');
        list[seat]=id;
      }else if(action==='hint'){
        tips[seat]={level:data.level,text:E.hint(s,data.level)};
      }else if(action==='ballot'){
        if(reports[seat])throw Error('请先撤回原意见');
        reports[seat]=E.validate(s,data.report);
        if(comparing())version++;
      }else if(action==='withdraw'){
        if(!reports[seat])throw Error('尚未提交意见');
        reports[seat]=null;endorsements.fill(null);version++;
      }else if(action==='endorse'){
        if(!comparing()||data.index!==null&&!seatOK(data.index)||data.index===endorsements[seat])
          throw Error('请核对待确认的共同报告');
        endorsements[seat]=data.index;
        if(data.index!==null&&endorsements.every(i=>i===data.index)){
          E.close(s,reports[data.index]);version++;
        }
      }
    }
    return {frame(){
      const shared=comparing(),round=s.log.length+1;
      return {
        turn:-1,round,independent:match+'-'+version,notifyPeers:true,answer,
        status:s.title+' · 已查 '+s.log.length+' 份',
        details:reports.map((r,i)=>endorsements[i]!==null?'已确认':r?'已提交':'调查中'),
        finish:s.result?s.title+' · '+s.result.rank+' 级 · '+s.result.score+' 分':'',
        view:me=>({inquiry:{
          match,round,version,view:E.view(s),suggestions,pins,authors,
          tip:tips[me],voted:reports.map(Boolean),mine:reports[me],reports:shared?reports:null,endorsements
        }})
      };
    }};
  }
};
