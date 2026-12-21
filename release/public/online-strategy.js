'use strict';
window.ArcadeRender=({$,node,button,g,can,submit,room,name})=>{
  const board=g.board,s=board.state,me=room.me,field=$('field');
  field.hidden=false;field.className='strategy '+board.kind;
  const controls=$('fields');
  controls.replaceChildren();
  function select(label,items,initial,fn){
    const wrap=node('label',label),el=node('select');
    for(const [value,text] of items)el.add(new Option(text,value,false,value===initial));
    el.onchange=()=>fn(+el.value);
    wrap.append(el);controls.append(wrap);
    return el;
  }
  if(board.kind==='sail'){
    const orders=board.orders.map(a=>a||[0,1,0]),ship=s.b.ships[me];
    const changed=()=>{
      const legal=Sail.legal(s,ship,orders[me]);
      $('moves').replaceChildren();
      if(can&&ship.hp){
        $('prompt').textContent=!legal?'当前不能这样转向或猛击。':board.orders[me]?'已下令，等待同伴。仍可修改。':'确认后等待同伴下令。';
        const b=button('确认舰令',()=>submit('answer',{data:orders[me]}),'primary');
        b.disabled=!legal;$('moves').append(b);
      }else $('prompt').textContent='本舰已沉没，观看队友作战。';
      const preview=Sail.preview(s,orders.map((v,i)=>Sail.legal(s,s.b.ships[i],v)?v:[0,1,0]));
      Chart.draw(s.b,preview,me,performance.now()/1000);
    };
    if(can&&ship.hp)for(const [i,[label,...items]] of [
      ['转向','左转','直行','右转'],['帆速','收帆','半帆','满帆'],['战术','齐射','猛击','架盾']
    ].entries())select(label,items.map((t,k)=>[i?k:k-1,t]),orders[me][i],k=>{orders[me][i]=k;changed()});
    changed();return;
  }
  const e=window.Bazaar;
  field.replaceChildren();
  for(const [i,p] of s.players.entries()){
    const row=node('div',undefined,'workshop');
    row.append(node('b',`${name(i)} · ${p.total} 分`),node('small',p.silk.map((n,j)=>e.colors[j]+'丝 '+n).join(' · ')));
    const line=node('div',undefined,'weave');
    for(let k=0;k<6;k++)line.append(node('span',p.board[k]===undefined?'·':e.face(p.board[k]),'hue'+e.byColor(p.board[k])));
    row.append(line);field.append(row);
  }
  field.append(node('p','订单 · '+s.orders.map((o,i)=>e.orders[o][0]+(s.owners[i]===-1?'':' ✓')).join('　')));
  if(!can)return;
  const a=board.suggested.slice();
  function update(){
    controls.replaceChildren();
    const set=i=>n=>{a[i]=n;update()};
    select('丝盘',s.lots.flatMap((lot,i)=>s.taken[i]<0?[[i,lot.map(k=>e.colors[k]).join(' + ')]]:[]),a[0],set(0));
    select('工坊',e.stations.flatMap((x,i)=>e.options(s,i).length?[[i,x[0]+' · '+x[1]]]:[]),a[1],set(1));
    const opts=e.options(s,a[1]);
    if(!opts.includes(a[2]))a[2]=opts[0];
    if(opts.length>1)select('加成',opts.map(i=>[i,a[1]===1?e.colors[i]+'丝':e.techs[i][0]]),a[2],set(2));
    const stock=e.acquire(s,...a.slice(0,3));
    const patterns=Array.from({length:9},(_,i)=>i).filter(i=>e.fits(stock.silk,i));
    if(!patterns.includes(a[3]))a[3]=-1;
    select('织锦',[[-1,'留料'],...patterns.map(i=>[i,e.face(i)])],a[3],set(3));
    const q=e.project(s,...a,stock);
    a[4]=q.move[4];
    if(q.choices.length)select('接单',q.choices.map(i=>[i,e.orders[s.orders[i]][0]]),a[4],set(4));
    $('prompt').textContent='本次 +'+q.score+' 分 · 剩余丝料 '+q.silk.join(' / ');
    $('moves').replaceChildren(button('确认方案',()=>submit('answer',{data:a}),'primary'),
      button('重新推荐',()=>{a.splice(0,5,...board.suggested);update()}));
  }
  update();
};
