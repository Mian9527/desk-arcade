'use strict';
const Spy=(()=>{
  const homes=n=>n===3?[3,45,27]:[0,48,6,42].slice(0,n),walls=[16,18,30,32],doors=[10,22,26,38];
  const delta={U:-7,D:7,L:-1,R:1};
  const dist=(a,b)=>Math.abs(a%7-b%7)+Math.abs(Math.floor(a/7)-Math.floor(b/7));
  function start(n,me=null,id=Date.now().toString(36)+"-"+Math.random().toString(36).slice(2)){
    if(!Number.isInteger(n)||n<2||n>4)throw Error('需要 2～4 名特工');
    const state={pos:homes(n),owner:-1,closed:[],round:1,finish:'',frames:[],orders:Array(n).fill(null),sequence:[]};
    state.record={game:'spy',rules:2,id,mode:me===null?'online':'solo',me,
      seats:state.pos.map((_,i)=>me===null||i===me?'human':'bot'),
      initial:{...snapshot(state),walls:[...walls],doors:[...doors],limit:12},
      rounds:[],steps:[],end:null};
    return state;
  }
  function snapshot({pos,owner,closed}){return {pos:[...pos],owner,closed:[...closed]}}
  function view(s,me){
    return {...snapshot(s),me,round:s.round,finish:s.finish,frames:s.frames,locked:s.orders.map(Boolean),mine:s.orders[me]};
  }
  function walk(s,p,a){
    const q=p+delta[a];
    return q>=0&&q<49&&dist(p,q)===1&&!walls.includes(q)&&!s.closed.includes(q)?q:p;
  }
  function step(s,acts,k){
    const {pos}=s;
    const near=(i,p)=>dist(pos[i],p)<=1;
    const jam=pos.map((p,i)=>acts[i]!=='J'&&acts.some((a,j)=>a==='J'&&near(j,p)));
    const notes=acts.map((a,i)=>jam[i]?'受扰':a==='J'?'脉冲':a==='W'?'等待':'落空');
    const active=(i,a)=>!jam[i]&&acts[i]===a;
    for(const d of doors){
      const ids=pos.map((_,i)=>i).filter(i=>active(i,'T')&&near(i,d));
      if(!ids.length)continue;
      const open=s.closed.includes(d);
      if(open)s.closed.splice(s.closed.indexOf(d),1);
      else if(!pos.includes(d))s.closed.push(d);
      for(const i of ids)notes[i]=open?'开门':pos.includes(d)?'门被占':'关门';
    }
    // Positions are reserved until the entire movement phase ends.
    const dest=pos.map((p,i)=>jam[i]?p:walk(s,p,acts[i]));
    s.pos=dest.map((q,i)=>{
      if(jam[i]||!delta[acts[i]])return pos[i];
      const blocked=pos.includes(q)||dest.indexOf(q)!==dest.lastIndexOf(q);
      notes[i]=q===pos[i]?'受阻':blocked?'相撞':'移动';
      return blocked?pos[i]:q;
    });
    const target=s.pos[s.owner]??24;
    const grabs=pos.map((_,i)=>i).filter(i=>active(i,'G')&&dist(s.pos[i],target)<=1);
    if(grabs.length===1){
      const [i]=grabs;
      notes[i]=s.owner===i?'守住':'得手';
      s.owner=i;
    }else for(const i of grabs)notes[i]='争抢失败';
    const frame={seq:s.record.steps.length+1,round:s.round,step:k+1,...snapshot(s),acts,notes};
    s.frames.push(frame);
    s.record.steps.push(frame);
    if(s.owner>=0&&s.pos[s.owner]===homes(pos.length)[s.owner]){
      s.winner=s.owner;s.finish=(s.owner+1)+' 号特工携密撤离，获胜！';
    }else if(s.round===12&&k===2)s.finish='封楼 · 平局';
  }
  function submit(s,i,data){
    if(s.finish||!Number.isInteger(i)||s.orders[i]!==null||data?.round!==s.round||
      typeof data.plan!=='string'||!/^[UDLRGTJW]{3}$/.test(data.plan)||data.plan.split('J').length>2)throw Error('指令无效或已锁定');
    s.orders[i]=data.plan;
    s.sequence.push(i);
    if(!s.orders.every(Boolean))return;
    s.record.rounds.push({round:s.round,order:s.sequence,plans:s.orders.slice()});
    s.sequence=[];
    s.frames=[];
    for(let k=0;k<3&&!s.finish;k++)step(s,s.orders.map(p=>p[k]),k);
    s.orders.fill(null);
    if(!s.finish)s.round++;
    else conclude(s,s.finish,s.winner);
  }
  function conclude(s,reason,winner){
    s.record.end={reason,winner:winner??-1,scores:s.pos.map((_,i)=>Number(i===winner)),
      step:s.record.steps.length,...snapshot(s)};
  }
  // Reapply archived plans, never ask the current bot to guess past decisions.
  function publicRecord(record){
    const copy=structuredClone(record);
    const used=copy.steps.length%3;
    if(used){
      const last=copy.rounds.at(-1);
      last.plans=last.plans.map(p=>p.slice(0,used).padEnd(3,'W'));
    }
    return copy;
  }
  function restore(record){
    try{
      const {id,me,seats,rounds,end}=record;
      if(typeof id!=='string'||!id||rounds.length>12||
         (me!==null&&(!Number.isInteger(me)||me<0||me>=seats.length)))throw Error();
      const s=start(seats.length,me,id);
      for(const {round,order,plans} of rounds){
        for(const i of order)submit(s,i,{round,plan:plans[i]});
      }
      if(!end&&record.interruption?.step===s.record.steps.length&&!s.finish){
        s.record.interruption={reason:'中断',step:s.record.steps.length};
      }else if(!s.finish&&/^(主动退出|中断|[1-4] 号位(已离开|认输)，本局结束)$/.test(end.reason)){
        const seat=Number(end.reason[0])-1;
        conclude(s,end.reason,seats.length===2&&seat>=0?1-seat:undefined);
      }
      if(JSON.stringify(s.record)!==JSON.stringify(record))throw Error();
      return s.record;
    }catch{throw Error('记录不完整、版本不匹配或步骤校验失败')}
  }
  // Compact, cumulative copy for the existing solo journal's numeric board field.
  const actions='UDLRGTJW';
  function pack(record){
    return [record.rules,record.me,record.seats.length,...record.rounds.flatMap(r=>
      r.plans.map(plan=>[...plan].reduce((n,a)=>8*n+actions.indexOf(a),1)))];
  }
  function unpack(board,id){
    const [version,me,n,...codes]=board;
    if(version!==2||codes.length>48||!Number.isInteger(me)||me<0||me>=n)throw Error('记录版本或座位无效');
    const s=start(n,me,id);
    if(codes.length%n)throw Error('记录断步');
    for(let k=0;k<codes.length;k+=n){
      const round=s.round;
      for(const i of [me,...s.pos.map((_,j)=>j).filter(j=>j!==me)]){
        const c=codes[k+i];
        if(!Number.isInteger(c)||c<512||c>=1024)throw Error('记录动作无效');
        submit(s,i,{round,plan:actions[c>>6&7]+actions[c>>3&7]+actions[c&7]});
      }
    }
    return s.record;
  }
  // Rotating a fixed UDLR order favors one axis at two of the four corners.
  function shuffledDirs(random){
    const dirs=['U','D','L','R'];
    for(let j=3;j>0;j--){
      const t=Math.floor(random()*(j+1));
      [dirs[j],dirs[t]]=[dirs[t],dirs[j]];
    }
    return dirs;
  }
  function bot(v,random=Math.random){
    const i=v.me,home=homes(v.pos.length)[i];
    const others=v.pos.filter((_,j)=>j!==i);
    let p=v.pos[i],carry=v.owner===i,plan='';
    for(let k=0;k<3;k++){
      const goal=carry?home:v.pos[v.owner]??24;
      if(!carry&&dist(p,goal)<=1){
        // Vary timing when another agent can reach the file in this step.
        const contested=others.some(q=>dist(q,goal)<=k+1);
        if(contested&&random()<.42){
          plan+=plan.includes('J')?'W':'J';
        }else{plan+='G';carry=true}
        continue;
      }
      const queue=[[p,'']],seen=new Set([p]);
      let action='W';
      for(const [q,path] of queue){
        if(q===goal){action=path[0]||'W';break}
        for(const a of shuffledDirs(random)){
          const r=walk(v,q,a);
          if(!seen.has(r)&&(!v.pos.includes(r)||r===goal)){
            seen.add(r);queue.push([r,path+a]);
          }
        }
      }
      if(action==='W'&&doors.some(d=>dist(p,d)<=1&&v.closed.includes(d)))action='T';
      plan+=action;p=walk(v,p,action);
    }
    return plan;
  }
  // Only the local plan advances. Other agents reserve their visible squares.
  function preview(v,plan){
    const s={...snapshot(v),round:v.round,frames:[],record:{steps:[]}};
    for(const a of plan){
      step(s,s.pos.map((_,i)=>i===v.me?a:'W'),s.frames.length);
      if(s.finish)break;
    }
    return s.frames;
  }
  // A closed door costs one extra action. A shortest route never needs
  // to cross the same door twice, so the search only keeps the best arrival.
  function route(v,i,goal,range,dirs=Object.keys(delta)){
    const queue=[[v.pos[i],'']],seen=new Set();
    while(queue.length){
      queue.sort((a,b)=>a[1].length-b[1].length);
      const [p,path]=queue.shift();
      if(seen.has(p))continue;
      seen.add(p);
      if(dist(p,goal)<=range)return path;
      for(const a of dirs){
        const q=walk({closed:[]},p,a);
        if(!seen.has(q)&&!v.pos.includes(q))queue.push([q,path+(v.closed.includes(q)?'T':'')+a]);
      }
    }
    return null;
  }
  function shouldClose(state,i,goal,path){
    const {pos,closed,owner}=state;
    const gate=doors.find(d=>dist(d,pos[i])===1&&!closed.includes(d)&&!pos.includes(d));
    if(gate===undefined)return false;
    const shut={pos,closed:[...closed,gate]};
    // A flank can seal the carrier's shortcut even one move from grab range.
    // Don't spend that last move on a distant rival or block our own approach.
    if(path.length===1&&(owner<0||i===owner||dist(pos[owner],gate)!==1))return false;
    if(route(shut,i,goal,i===owner?0:1)?.length!==path.length)return false;
    return pos.some((q,j)=>{
      if(i===j||dist(q,gate)>3||path.length===1&&j!==owner)return false;
      const target=j===owner?homes(pos.length)[j]:pos[owner]??24,range=j===owner?0:1;
      const before=route(state,j,target,range),after=route(shut,j,target,range);
      return before&&after&&after.length>before.length;
    });
  }
  function hardBot(v,random=Math.random){
    const i=v.me,bases=homes(v.pos.length);
    let state=snapshot(v),plan='';
    while(plan.length<3){
      const k=plan.length,{pos,owner}=state,p=pos[i],carry=owner===i;
      const goal=carry?bases[i]:pos[owner]??24;
      const path=route(state,i,goal,carry?0:1,shuffledDirs(random));
      let a=path?.[0]||'W';
      if(!carry&&dist(p,goal)<=1){
        const rival=pos.some((q,j)=>i!==j&&dist(q,goal)<=k+1);
        const contact=pos.some((q,j)=>i!==j&&dist(q,goal)<=1&&dist(q,p)===1);
        a='G';
        if(k<2&&rival){
          // Across the file a pulse cannot reach. Vary the number of grabs
          // to retry ties or defend a success without retreating in lockstep.
          if(contact&&!plan.includes('J')&&random()<.35)a='J';
          else if(!contact)a='G'.repeat(1+Math.floor(random()*(3-k)));
        }
      }else if(path&&shouldClose(state,i,goal,path)){
        a='T';
      }else if(k===0&&v.frames?.some(f=>f.notes[i]==='相撞')&&random()<.4){
        a=pos.some((q,j)=>j!==i&&dist(p,q)===1)?'J':'W';
      }
      plan+=a;
      state=preview(v,plan).at(-1);
      if(state.owner===i&&state.pos[i]===bases[i])break;
    }
    return plan.padEnd(3,'W');
  }
  return {preview,hardBot,publicRecord,restore,conclude,pack,unpack,bot,homes,walls,doors,start,submit,view,walk,dist};
})();
if(typeof module!=='undefined')module.exports=Spy;
