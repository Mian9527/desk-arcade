'use strict';
// Both modes use engine card IDs here. Only the network adapter converts hand indexes.
const ThirteenTable=(()=>{
  const E=Thirteen, parts=['头墩','中墩','尾墩'];
  const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const num=n=>n>0?'+'+n:String(n);
  const signed=n=>'<b class="'+(n>0?'positive':n<0?'negative':'')+'">'+num(n)+'</b>';
  const button=(action,label,cls='',extra='')=>`<button data-act="${action}" class="${cls}" ${extra}>${label}</button>`;
  function card(c,action='',picked=[]) {
    // 十三张按花色分组，从 2 开始。干瞪眼按点数分组，从 3 到 2。
    const rank=E.rank(c), id=(rank===2?12:rank-3)*4+E.suit(c);
    const face=Cards.front(id);
    return action?button(action,face,'tile'+(picked.includes(c)?' selected':''),`aria-label="${Gdy.label(id)}" aria-pressed="${picked.includes(c)}"`):face;
  }
  function desk({cards,rows,picked,order,players,bar,tools,report='',fresh=false,message='',ready='顺序正确，可以亮牌'}) {
    const pool=cards.filter(c=>!rows.flat().includes(c)).sort(order?E.bySuit:E.desc);
    const {line,bad,full}=E.inspect(rows);
    const desc=message||(bad.length?bad.map(i=>parts[i]+'强于'+parts[i+1]).join('，')+'，会倒水':
      full?ready:picked.length?'已选 '+picked.length+' 张，点亮起的墩放入':'先选下方手牌，再点目标墩。点已摆牌可收回。');
    return `<section class="desk ${fresh?'enter':''}">${bar}
      <div class="field">
        <aside><small>同 桌 牌 友</small>${players.map(({name,face,status,score,dealer},i)=>`
          <div class="seat seat-${i}">${Cards.avatar(face)}<div><span class="nick">${escape(name)}</span>${dealer?'<em>庄</em>':''}<small>${status}</small></div>${score==null?'':signed(score)}</div>`).join('')}
          <p>头墩 ≤ 中墩 ≤ 尾墩<br>先稳尾，再分配头中。</p>
        </aside>
        <div class="lanes">${rows.map((row,i)=>{
          const room=E.size[i]-row.length, ok=picked.length && room>=picked.length, hand=line[i];
          const reward=hand?E.pay(i,hand.type):1;
          return `<div class="lane ${bad.some(k=>k===i||k+1===i)?'danger':''} ${ok?'ready':''}" data-lane="${i}">
            ${button('put-'+i,`${parts[i]}<small>${row.length} / ${E.size[i]}</small>`,'target')}
            <div class="run">${row.map(c=>card(c,'return-'+c)).join('')}${Array.from({length:room},()=>button('put-'+i,'＋','empty','aria-label="放入'+parts[i]+'"')).join('')}</div>
            <div class="analysis">${hand?hand.name:ok?'放入':room===E.size[i]?'待摆牌':'缺 '+room+' 张'}${reward>1?'<small>赢 '+reward+' 分</small>':''}</div>
          </div>`;
        }).join('')}</div>
      </div>
      <div class="line feedback"><span class="${bad.length?'negative':''}" role="status">${desc}</span>${report}</div>
      <div class="tools">${tools}</div>
      <div class="hand ${fresh?'dealt':''}">${pool.map(c=>card(c,'pick-'+c,picked)).join('')||'<div class="complete">◇　十三张已就位　◇</div>'}</div>
    </section>`;
  }
  function review({outcome,pair,names,mode,bar,tools,me=0,totals,end=false,tour=false}) {
    const {pairs,delta,dealer,seats:all}=outcome, p=pairs[pair], seats=names.map(escape);
    const values=end?totals:delta;
    const best=Math.max(...values), winners=seats.filter((_,i)=>values[i]===best);
    const title=winners.length===4?'全桌平局':winners.join('、')+(winners.length>1?'并列第一':'胜出');
    const label=i=>seats[i]+(mode==='hk'&&i===dealer?' · 庄':'');
    const status=i=>all[i].report?.name || (all[i].foul?'倒水':'');
    const lineLabel=(i,k)=>all[i].report?'报到':all[i].line[k].name;
    const reason=q=>[q.reason,q.mult===4?'全垒打 ×4':q.mult===2?'打枪 ×2':''].filter(Boolean).join(' · ')||'逐墩计分';
    const rowView=(i,k)=>`<div class="compare"><small>${lineLabel(i,k)}</small><div class="run">${all[i].rows[k].map(c=>card(c)).join('')}</div></div>`;
    return `<section class="result">${bar}
      <div class="line win"><h2>${tour?'巡航结束':'本局结算'} · ${title}</h2><span>你本局 ${signed(delta[me])} 分</span></div>
      <div class="totals">${seats.map((s,i)=>`<div class="${values[i]===best?'first':''}"><strong>${label(i)}</strong> ${signed(delta[i])}<small>${totals?'累计 '+num(totals[i])+'　':''}${status(i)}</small></div>`).join('')}</div>
      <div class="review">
        <div class="picks"><small>点选任意一笔复盘 · 按左方计分</small>${pairs.map((q,i)=>button('pair-'+i,`<span>${seats[q.a]} 对 ${seats[q.b]}<small>${reason(q)}</small></span>${signed(q.net)}`,i===pair?'on':'')).join('')}</div>
        <section class="showdown enter">
          <div class="duo"><strong>${label(p.a)}　${status(p.a)}</strong><em>对</em><strong>${label(p.b)}　${status(p.b)}</strong></div>
          ${parts.map((part,k)=>`<div class="duo">${rowView(p.a,k)}<div>${part}<br>${p.parts?signed(p.parts[k]):'—'}</div>${rowView(p.b,k)}</div>`).join('')}
          <div class="formula">${reason(p)}　${p.parts?'小计 '+num(p.sum)+' × '+p.mult: '固定分'} ＝ ${signed(p.net)}</div>
        </section>
      </div>
      <div class="tools">${tools}</div>
    </section>`;
  }
  return {parts,num,signed,button,desk,review};
})();
