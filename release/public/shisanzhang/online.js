'use strict';
(() => {
  const E=Thirteen, T=ThirteenTable, {button,parts}=T;
  const labels=new Map(Array.from({length:52},(_,c)=>[E.suits[E.suit(c)]+E.face(c),c]));
  const decode=hand=>hand.map(label=>labels.get(label));
  const storageKey='shisanzhang.online.draft';
  const link=document.createElement('link');
  link.rel='stylesheet'; link.href='/shisanzhang/online.css';
  document.head.append(link);
  // Keep the room shell, chat and dialogs outside the solo table's styles.
  const field=document.getElementById('field'), root=field.attachShadow({mode:'open'});
  const sheet=document.createElement('link'), app=document.createElement('div');
  sheet.rel='stylesheet'; sheet.href='/shisanzhang/style.css';
  root.append(sheet,app);
  const auto=document.getElementById('auto');
  document.querySelector('header nav').prepend(auto);
  let draft, key, pair, handle;
  function restore(cards) {
    try {
      const d=JSON.parse(sessionStorage.getItem(storageKey));
      if(d?.key===key && Array.isArray(d.rows) && d.rows.length===3 &&
        d.rows.every((row,i)=>Array.isArray(row)&&row.length<=E.size[i]) &&
        d.rows.flat().every(c=>cards.includes(c)) && new Set(d.rows.flat()).size===d.rows.flat().length)
        return d.rows;
    } catch {}
    return [[],[],[]];
  }
  function save(rows) {
    try {
      if(rows)sessionStorage.setItem(storageKey,JSON.stringify({key,rows}));
      else sessionStorage.removeItem(storageKey);
    } catch {}
  }
  app.onclick=ev=>{
    const b=ev.target.closest('[data-act]'), lane=ev.target.closest('[data-lane]');
    if(!handle||b?.disabled||(!b&&!lane))return;
    const action=b?.dataset.act||'put-'+lane.dataset.lane;
    handle(action);
    if(!ev.detail&&b&&!b.isConnected)app.querySelector('[data-act="'+action+'"]')?.focus({preventScroll:true});
  };
  window.addEventListener('keydown',ev=>{
    if(!handle||ev.isComposing||ev.defaultPrevented||ev.repeat||ev.ctrlKey||ev.metaKey||ev.altKey||
       ev.target.closest?.('input,textarea,select,#arcade-chat,dialog')||document.querySelector('dialog[open]'))return;
    const k=ev.key.toLowerCase();
    const action=({'1':'put-0','2':'put-1','3':'put-2',h:'hint',z:'undo'})[k];
    if(action || k==='escape'&&draft?.picked.length){ev.preventDefault();handle(action||'deselect')}
  });
  function render({$,room,g,can,act,submit,name,notice}) {
    const me=room.me, mode=room.opts.mode, user=i=>room.users.find(u=>u.seat===i);
    const cards=decode(g.hand||[]), ended=g.phase==='end';
    // Each accepted play advances rev and step together. A new deal resets step.
    const nextKey=[room.code,me,room.rev-g.step,mode].join(':');
    if(nextKey!==key){
      key=nextKey;pair=0;
      draft={rows:restore(cards),undo:[],picked:[],order:false};
    }
    field.hidden=false;
    $('hint').hidden=true;
    const bar='<div class="line ribbon"><div><strong>'+(mode==='hk'?'港式庄家桌':'沿海十三水')+
      '</strong><span>联机 · '+(mode==='hk'?'庄闲比牌':'四家互比 · 打枪 ×2 / 全垒打 ×4')+'</span></div><b>'+
      (ended?'比牌结算':g.table)+'</b></div>';
    if(ended){
      save(null);handle=null;
      if(g.board?.kind!=='shisanzhang'){app.replaceChildren();return}
      const seats=g.board.seats.map(s=>{
        const rows=s.rows.map(decode);
        return s.report?{rows,report:{name:s.report}}:E.arrange(rows);
      });
      const outcome={seats,dealer:0,pairs:g.board.pairs,delta:g.scores};
      const names=seats.map((_,i)=>name(i)+(i===me?'（我）':''));
      const review=()=>app.innerHTML=T.review({outcome,pair,names,mode,me,bar,tools:''});
      handle=action=>{
        if(action.startsWith('pair-')){pair=Number(action.slice(5));review()}
      };
      review();return;
    }
    const sent=!!g.myRows, locked=sent||user(me).auto;
    if(sent){draft.rows=g.myRows.map(decode);draft.undo=[];save(null)}
    if(locked)draft.picked=[];
    const players=Array.from({length:4},(_,offset)=>{
      const i=(me+offset)%4,u=user(i);
      const state=u&&!u.online?'重连中':g.details[i]==='已提交'?'已提交':u?.auto?'托管':g.details[i];
      return {name:name(i),face:u?.face??i,dealer:mode==='hk'&&i===0,
        status:[offset===0?'我':u?.host?'房主':'',state].filter(Boolean).join(' · ')};
    });
    const reportIndex=g.actions.findIndex(a=>!a.cards&&a.label.startsWith('报到'));
    function draw(){
      const {rows,picked,order,undo}=draft;
      const {full,bad}=E.inspect(rows);
      const message=sent?(g.myReport?'已报到 · '+g.myReport:'三墩已提交')+'，等待其余玩家亮牌':
        locked?'电脑托管中，可在顶部取消托管':!can&&!picked.length&&!full&&!bad.length?'可以先摆牌，轮到你时再确认提交。':'';
      const ready=can?'顺序正确，确认后不能修改':'已摆好，轮到你时即可提交';
      const report=can&&reportIndex>=0?button('report',g.actions[reportIndex].label,'coral'):'';
      const tools=locked?'':[
        button('sort',order?'按点数':'按花色'),
        button('undo','撤销','',undo.length?'':'disabled'),
        button('reset','收回全部','',rows.flat().length?'':'disabled'),
        button('hint','提示','outline'),
        button('show',!can?'等待提交':bad.length?'请调整倒水':'确认摆牌','gold',can&&full&&!bad.length?'':'disabled')
      ].join('');
      app.innerHTML=T.desk({cards,rows,picked,order,players,bar,tools,message,ready,report});
      if(locked)for(const b of app.querySelectorAll('button'))b.disabled=true;
    }
    function change(rows){
      draft.undo.push(draft.rows);
      if(draft.undo.length>60)draft.undo.shift();
      draft.rows=rows; draft.picked=[]; save(rows);
    }
    handle=action=>{
      if(locked)return;
      const [op,arg]=action.split('-'),i=Number(arg);
      const {picked,rows,undo}=draft;
      if(op==='pick'){
        const at=picked.indexOf(i);
        if(at>=0)picked.splice(at,1);
        else if(picked.length>=Math.max(1,...E.size.map((n,k)=>n-rows[k].length)))return notice('已选够一墩，请先放牌');
        else picked.push(i);
      }else if(op==='put'){
        if(!picked.length)return notice('请先点选手牌');
        if(rows[i].length+picked.length>E.size[i])return notice(parts[i]+'放不下，可选一张换牌');
        change(rows.map((r,k)=>i===k?r.concat(picked).sort(E.desc):r));
      }else if(op==='return'){
        if(picked.length>1)return notice('换牌只需选一张，请先取消多选');
        change(rows.map(r=>r.includes(i)?r.filter(c=>c!==i).concat(picked).sort(E.desc):r));
      }else if(op==='sort')draft.order=!draft.order;
      else if(op==='reset')change([[],[],[]]);
      else if(op==='undo'&&undo.length){draft.rows=undo.pop();draft.picked=[];save(draft.rows)}
      else if(op==='deselect')draft.picked=[];
      else if(op==='hint'){
        const hint=g.actions[g.hint]?.cards?.map(index=>cards[index]);
        const fixed=rows.flat().length>0&&rows.flat().length<13?E.plans(cards,rows)[0]:null;
        change(fixed||(hint?[hint.slice(0,3),hint.slice(3,8),hint.slice(8)]:E.plans(cards)[0]));
      }else if(op==='report'&&can&&reportIndex>=0)return act(reportIndex);
      else if(op==='show'&&can){
        const {full,bad}=E.inspect(rows);
        if(full&&!bad.length)return submit('select',{cards:rows.flat().map(c=>cards.indexOf(c))});
      }
      draw();
    };
    draw();
  }
  render.stop=()=>{handle=null};
  window.ArcadeRender=render;
})();
