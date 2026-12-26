'use strict';
(()=>{
  let race,twins,shortcut;
  window.addEventListener('keydown',e=>{
    if(!shortcut||e.isComposing||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||
        e.target.closest?.('input,textarea,select,dialog,#arcade-chat')||document.querySelector('dialog[open]'))return;
    const i=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(e.key);
    if(i>=0){e.preventDefault();shortcut(i)}
  });
  window.ArcadeRender=({$,node,button,g,can,room,act,submit,notice})=>{
    const field=$('field'),b=g.board;
    field.hidden=false;field.className=b.kind;shortcut=null;
    if(b.kind==='twins'){
      if(!twins)twins=[0,1].map(i=>{
        const el=node('canvas');el.width=760;el.height=610;
        field.append(el);
        return {el,art:TwinsArt.make(el,i)};
      });
      const l=Twins.levels[b.id],plan=l.paired?Twins.plans(l,b.state):null;
      twins.forEach(({art,el},i)=>{
        if(!el.isConnected)field.append(el);
        el.className=i===room.me?'own':'';
        art.draw(l,b.state,i===room.me,performance.now(),true,plan,b.draft,null,null);
        el.onclick=e=>{
          if(!can||i!==room.me)return;
          const d=[-7,1,7,-1].indexOf(art.hit(e)-b.state.p[i]);
          if(d>=0)act(d);
        };
      });
      if(can)shortcut=act;
      $('prompt').textContent=g.prompt||'';
      return;
    }
    if(b.kind!=='twentyfour')return;
    const e=TwentyFour;
    if(!race||g.phase==='end'||race.key!==room.rev){
      race={key:room.rev,stack:[b.initial],path:[],pick:null,op:null};
    }
    const {stack,path}=race;
    function update(){
      const nodes=stack.at(-1);
      field.replaceChildren();
      field.append(node('p',b.initial.map(x=>e.fmt(x)).join('　')+'　→　'+(b.mode==='color'?'±24':'24')));
      const row=node('div',undefined,'numbers'),ops=node('div',undefined,'ops');
      for(const x of nodes){
        const card=button('',()=>{
          if(!race.op||x.mask===race.pick){
            race.pick=x.mask===race.pick?null:x.mask;race.op=null;update();return;
          }
          const move=[race.pick,race.op,x.mask],next=e.merge(nodes,move,b.mode);
          if(!next)return notice('这个运算不符合本题规则');
          stack.push(next);path.push(move);race.pick=race.op=null;
          if(next.length===1&&e.target(next[0],b.mode))submit('answer',{data:path});
          update();
        });
        card.className='puzzleCard';
        card.innerHTML=TwentyFourCards.content(x);
        card.setAttribute('aria-label',TwentyFourCards.label(x));
        card.disabled=!can;card.setAttribute('aria-pressed',x.mask===race.pick);row.append(card);
      }
      for(const op of e.ops){
        const el=button(op,()=>{race.op=op;update()});
        el.disabled=!race.pick||!can;el.setAttribute('aria-pressed',race.op===op);ops.append(el);
      }
      field.append(row,ops);
      for(const a of stack.slice(1))field.append(node('p',a.at(-1).line));
      $('moves').replaceChildren();
      $('prompt').textContent=nodes.length===1?'可撤销上一步再试。':'先选一个数，再选运算符和第二个数。';
      if(can&&path.length)$('moves').append(button('撤销上一步',()=>{path.pop();stack.pop();race.pick=race.op=null;update()}));
    }
    update();
  };
})();
