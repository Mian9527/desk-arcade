'use strict';
(()=>{
  const G=Glyph, $=id=>document.getElementById(id), store=ArcadeKit.store('glyph');
  const saved=store.get('best',[]);
  let best=G.levels.map((_,i)=>[1,2,3].includes(saved?.[i])?saved[i]:0);
  let sound=store.get('sound',true), s, level, cursor, moves;
  const tone=f=>ArcadeKit.beep(f,.09,'triangle',.055,sound);
  const text=(id,value)=>$(id).textContent=value;
  const tip=msg=>text('tip',msg);
  const firstGap=()=>s.slots.indexOf(null);
  const title=id=>['初识活字','双字对排','巧调字盘','短句付印'][id<8?0:id<14?1:id<20?2:3];
  function button(parent,label,name,fn){
    const b=document.createElement('button');
    b.textContent=label;
    b.setAttribute('aria-label',name);
    b.onclick=fn;
    parent.append(b);
    return b;
  }
  function home(choose=false){
    s=null;
    ArcadeSolo.active(false);
    $('home').hidden=false;
    $('play').hidden=true;
    document.querySelector('.hallReturn').hidden=choose;
    $('back').hidden=$('levels').hidden=!choose;
    $('mainActions').hidden=choose;
    const id=Math.max(0,best.indexOf(0));
    text('start',best.every(Boolean)?'从头再玩':id?'继续排字 · 第 '+(id+1)+' 关':'开始排字');
    $('start').onclick=()=>begin(id);
    text('record','已印 '+best.filter(Boolean).length+' / '+best.length+' 页　·　收藏 '+best.reduce((a,b)=>a+b,0)+' 印');
    if(choose){
      $('levels').replaceChildren();
      best.forEach((n,i)=>{
        const b=button($('levels'),(i+1)+'\n'+(n?'◆'.repeat(n):'—'),'第'+(i+1)+'关 '+title(i)+' '+n+'印',()=>begin(i));
        if(n)b.className='done';
      });
      $('levels').children[id].focus();
    }
  }
  function begin(id){
    s=G.start(id);
    moves=cursor=0;
    level=G.levels[id];
    $('home').hidden=true;
    $('play').hidden=false;
    $('back').hidden=false;
    document.querySelector('.hallReturn').hidden=true;
    text('stage',title(id)+' · '+(id+1)+'/'+best.length);
    text('clue',level.clue);
    render();
    tip(id?'点整字拆开，再点部件填入亮格。':'先点「休」和「村」拆字，再各取一个「木」。');
    ArcadeSolo.active(true);
    $('tray').querySelector('button').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function phrase(){
    let n=0;
    return level.line.replaceAll('□',()=>G.word(s,n++)||'□');
  }
  function render(){
    text('stats','提示 '+s.hints+'　错印 '+s.errors);
    let n=0;
    $('line').replaceChildren();
    for(const c of level.line){
      if(c!=='□')$('line').append(c);
      else{
        const mark=document.createElement('b');
        mark.textContent=G.word(s,n++)||'□';
        $('line').append(mark);
      }
    }
    $('frames').replaceChildren();
    [...level.answer].forEach((c,i)=>{
      const v=G.vertical.includes(c), frame=document.createElement('div');
      frame.className=v?'vertical':'';
      $('frames').append(frame);
      for(let j=0;j<2;j++){
        const k=2*i+j, p=s.pool[s.slots[k]], side=(v?'上下':'左右')[j];
        const b=button(frame,p||side,'第'+(i+1)+'空'+side+(p?' 退回'+p:' 选格'),()=>{
          const removed=G.take(s,k);
          if(removed)moves++;
          cursor=k;
          render();
          $('frames').querySelectorAll('button')[k].focus({preventScroll:true});
          tone(320);
          tip((removed?'已退回。':'')+'点木盘中的部件填入第'+(i+1)+'空'+side+'侧。');
        });
        b.className=p?'filled':'';
        b.setAttribute('aria-pressed',cursor===k);
      }
    });
    $('tray').replaceChildren();
    [...level.source].forEach((c,i)=>{
      const group=document.createElement('div');
      $('tray').append(group);
      if(!s.open[i]){
        button(group,c,'拆开'+c,()=>{
          G.split(s,i);
          moves++;
          render();
          tone(210);
          $('tray').children[i].firstChild.focus({preventScroll:true});
          tip(!s.id?'取两个「木」左右并排。':'拆出 '+G.parts[c].split('').join(' 和 ')+'，点部件入格。');
        }).className='whole';
      }else{
        [...G.parts[c]].forEach((p,j)=>{
          const k=2*i+j;
          const b=button(group,p,'取'+c+'中的'+p,()=>{
            if(!G.put(s,k,cursor))return tip('格子已满，点已放的部件退回，或盖印校对。');
            moves++;
            cursor=firstGap();
            render();
            tone(450);
            const buttons=[...$('tray').querySelectorAll('button')];
            (cursor<0?$('print'):buttons.slice(buttons.findIndex(x=>x.dataset.id===String(k))+1).find(x=>!x.disabled)||buttons.find(x=>!x.disabled))?.focus({preventScroll:true});
            tip(cursor<0?'排好了，点「盖印」校对。':'继续选部件，点已放的部件可退回。');
          });
          b.dataset.id=k;
          b.disabled=s.slots.includes(k);
        });
      }
    });
    $('clear').disabled=s.slots.every(k=>k==null);
    $('print').disabled=firstGap()>=0;
  }
  function sheet(){
    text('heading',s.won?phrase():'暂停排字');
    text('explain',s.won?level.gloss:'第 '+(s.id+1)+' 关 · '+title(s.id));
    text('marks',s.won?'本页 '+G.score(s)+' 印　最佳 '+best[s.id]+' 印':'当前字盘已保留');
    text('go',s.won?(G.next(s.id)==null?'回到选关':'下一关'):'继续排字');
    $('sheet').showModal();
  }
  $('clear').onclick=()=>{
    s.slots.forEach((_,i)=>G.take(s,i));
    cursor=0;
    moves++;
    render();
    tone(240);
    tip('部件已全部退回木盘。');
  };
  $('hint').onclick=()=>{tip(G.hint(s));render();};
  $('print').onclick=()=>{
    if(!G.check(s)){
      render();
      tone(120);
      tip('第'+(G.mismatch(s)+1)+'空不合题意，点格中部件拆回再试。');
      return;
    }
    best=G.record(best,s);
    store.set('best',best);
    tone(720);
    ArcadeSolo.active(false);
    sheet();
  };
  $('go').onclick=()=>{
    $('sheet').close();
    if(s.won){
      const id=G.next(s.id);
      if(id==null)home(true);
      else begin(id);
    }
  };
  $('sheet').oncancel=e=>{if(s.won)e.preventDefault();};
  $('again').onclick=()=>{$('sheet').close();begin(s.id);};
  $('menu').onclick=()=>{$('sheet').close();home();};
  $('select').onclick=()=>home(true);
  $('pause').onclick=sheet;
  $('back').onclick=()=>home();
  $('guideBtn').onclick=()=>{
    $('guide').showModal();
    ArcadeSolo.guide('#guideTitle','#guideClose');
  };
  $('guideClose').onclick=()=>$('guide').close();
  $('soundBtn').onclick=()=>{
    sound=!sound;
    store.set('sound',sound);
    text('soundBtn',sound?'音效开':'音效关');
    tone(520);
  };
  text('soundBtn',sound?'音效开':'音效关');
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&s&&!document.querySelector('dialog[open]')&&!e.repeat&&!e.isComposing&&
      !e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]')){
      e.preventDefault();sheet();
    }
  });
  ArcadeSolo.track('puzzle',()=>s&&({
    level:s.id+1,moves,errors:s.errors,hints:s.hints,won:s.won,score:G.score(s),
    last:s.slots.map(i=>i??-1)
  }));
  home();
})();
