'use strict';
function createSeatPlayer(api){
  const el=id=>document.getElementById(id);
  const movie=el('movie'),screen=el('screen'),seek=el('seek'),seats=el('viewpoint'),play=el('playback'),loading=el('loading');
  let session,frame,renderer,resize,playing=false,raf,previous,revision=0;
  const stamp=ms=>[Math.floor(ms/60000),Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')+
    '.'+String(Math.floor(ms/100)%10);
  function pause(){
    if(playing)revision++;
    playing=false;cancelAnimationFrame(raf);play.textContent='播放';
  }
  function close(){
    revision++;pause();session=null;renderer=null;
    resize?.disconnect();screen.replaceChildren();movie.hidden=true;loading.textContent='';
    el('watch').hidden=true;el('older').disabled=false;
  }
  function busy(on){
    for(const c of movie.querySelectorAll('select,button,input'))c.disabled=on;
    el('older').disabled=on;
  }
  async function run(fn){
    pause();const id=++revision;
    busy(true);loading.textContent='正在还原局面…';
    try{await fn(id)}
    catch(e){
      if(id===revision){
        loading.textContent=e.message==='invalid'?'回放数据不完整，无法还原该视角':'回放加载失败，请重新打开';
        pause();renderer=null;screen.replaceChildren();
      }
      return;
    }finally{if(id===revision){
      busy(false);
      if(!renderer)for(const c of [play,seek,el('forward'),el('backward')])c.disabled=true;
    }}
    if(id===revision)loading.textContent='';
  }
  async function open(id){
    el('watch').hidden=true;movie.hidden=false;seats.replaceChildren();
    el('rate').value='1';seek.value='0';
    await run(async rev=>{
      const film=await api('replay',{id});
      if(rev!==revision)return;
      if(!film?.seats?.length)throw Error('invalid');
      session={id,film,time:0};
      for(const seat of film.seats)seats.add(new Option((seat+1)+' 号位',seat));
      seek.max=String(film.duration);
      await switchSeat(rev,true);
    });
  }
  async function switchSeat(rev,initial=false){
    const {id,film}=session;
    // The two Rummikub seat snapshots can arrive a few ms apart.
    // Keep a completed round at settlement when changing seats.
    const atEnd=!initial&&film.game==='rummikub'&&session.cursor===session.count-1;
    const time=atEnd?film.duration:session.time;
    const s=session={id,film,time,seat:Number(seats.value),cache:new Map()};
    renderer=null;screen.replaceChildren();
    const {index}=await api('replay',{id:s.id,seat:s.seat,index:true});
    if(rev!==revision)return;
    s.index=index;s.count=0;
    if(!index.length)throw Error('invalid');
    let last=0;
    for(const [part,b] of index.entries()){
      if(b.part!==part||!Number.isSafeInteger(b.count)||b.count<=0||b.first<last||
          b.last<b.first||b.last>film.duration)throw Error('invalid');
      b.offset=s.count;s.count+=b.count;last=b.last;
    }
    await jump(rev,time,initial&&index[0].first===0?0:undefined);
  }
  async function block(s,part){
    if(!s.cache.has(part)){
      const data=await api('replay',{id:s.id,seat:s.seat,part});
      if(!data||session!==s)throw Error('closed');
      s.cache.clear();
      for(const b of data.blocks)s.cache.set(b.part,b.data);
    }
    const bytes=Uint8Array.from(atob(s.cache.get(part)),c=>c.charCodeAt(0));
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
    const rows=await new Response(stream).json().catch(()=>{throw Error('invalid')});
    const b=s.index[part];
    if(!Array.isArray(rows)||rows.length!==b.count||rows[0]?.[0]!==b.first||
       rows.at(-1)?.[0]!==b.last||rows.some((r,i)=>!Array.isArray(r)||!Number.isSafeInteger(r[0])||
       (i&&r[0]<rows[i-1][0])||typeof r[1]?.type!=='string'))throw Error('invalid');
    return rows;
  }
  function locate(index,key,target){
    let lo=0,hi=index.length;
    while(lo+1<hi){
      const mid=Math.floor((lo+hi)/2);
      if(index[mid][key]<=target)lo=mid;
      else hi=mid;
    }
    return index[lo];
  }
  async function get(s,i){
    if(i<0||i>=s.count)return null;
    if(!s.batch||i<s.offset||i>=s.offset+s.batch.length){
      const item=locate(s.index,'offset',i);
      const rev=revision,batch=await block(s,item.part);
      if(rev!==revision)return null;
      s.batch=batch;s.offset=item.offset;s.part=item.part;
    }
    return s.batch[i-s.offset];
  }
  async function mount(s,rev){
    resize?.disconnect();
    frame=document.createElement('iframe');
    frame.title='对局画面';frame.tabIndex=-1;frame.inert=true;
    frame.setAttribute('sandbox','allow-scripts allow-same-origin');
    frame.width='1440';frame.height='810';
    frame.src='/'+s.film.game+'/seat-replay.html';
    screen.replaceChildren(frame);
    resize=new ResizeObserver(()=>{
      const scale=Math.min(screen.clientWidth/1440,screen.clientHeight/810);
      frame.style.transform='translate('+((screen.clientWidth-1440*scale)/2)+'px,'+((screen.clientHeight-810*scale)/2)+'px) scale('+scale+')';
    });
    resize.observe(screen);
    const deadline=performance.now()+15000;
    while(rev===revision&&performance.now()<deadline){
      const bridge=frame.contentWindow?.seatScreen;
      if(bridge?.ready()&&frame.contentDocument.readyState==='complete'){
        renderer=bridge;renderer.init(s.film.start,s.film.info,s.seat);return;
      }
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    throw Error('renderer');
  }
  function update(s,time){
    s.time=time;renderer.at(time);seek.value=String(time);
    el('position').textContent=stamp(time)+' / '+stamp(s.film.duration)+'　'+(s.cursor+1)+' / '+s.count;
  }
  async function jump(rev,time,exact){
    const s=session;
    // A later first packet must not leave an empty table at time zero.
    if(s.film.game==='rummikub'&&exact==null&&(time===0||time<s.index[0].first))exact=0;
    s.batch=null;
    await mount(s,rev);
    if(rev!==revision)return;
    const shared=s.film.info?.kind==='shared';
    // Room snapshots are self-contained. Shared games must run the ordered
    // input stream again from their original seed, including any reconnect.
    let start=0;
    if(!shared){
      const b=exact==null?locate(s.index,'first',time):locate(s.index,'offset',exact);
      start=b.offset;
      const batch=await get(s,start);
      if(rev!==revision)return;
      const anchor=s.batch.findLastIndex(([at,m],i)=>
        (m.type==='room'||m.type==='table')&&(exact==null?at<=time:start+i<=exact));
      if(anchor>=0){
        start+=anchor;
      }else if(start>0){
        const first=await get(s,0);
        if(rev!==revision)return;
        renderer.receive(...first);
        if((batch[1].type==='live'&&batch[1].rev!==first[1].rev)||batch[1].type==='islandFrame'){
          // A presence change can introduce a new revision between live frames.
          let k=start-1;
          while(k>0){
            const row=await get(s,k);
            if(rev!==revision)return;
            if(row[1].type==='room'){renderer.receive(...row);break}
            k--;
          }
        }
      }
    }
    s.cursor=start-1;
    await advance(s,time,exact,rev);
  }
  async function advance(s,time,exact,rev){
    let budget=performance.now()+25;
    while(s.cursor+1<s.count){
      if(exact!=null&&s.cursor>=exact)break;
      if(exact==null&&s.batch&&s.cursor+1===s.offset+s.batch.length){
        const next=s.index[s.part+1];
        if(next?.first>time)break;
      }
      const row=await get(s,s.cursor+1);
      if(rev!==revision)return;
      if(exact==null?row[0]>time:s.cursor+1>exact)break;
      renderer.receive(...row);s.cursor++;s.time=row[0];
      if(performance.now()>budget){
        update(s,s.time);
        await new Promise(requestAnimationFrame);
        if(rev!==revision)return;
        budget=performance.now()+25;
      }
    }
    update(s,time);
  }
  async function tick(now){
    if(!playing)return;
    const s=session,rev=revision;
    const time=Math.min(s.film.duration,s.time+Math.max(0,Math.min(250,now-previous))*Number(el('rate').value));
    previous=now;
    try{await advance(s,time,null,rev)}
    catch{if(rev===revision){pause();loading.textContent='回放中断，请重新打开'}return}
    if(!playing||rev!==revision)return;
    if(time>=s.film.duration)return pause();
    raf=requestAnimationFrame(tick);
  }
  play.onclick=async()=>{
    if(playing)return pause();
    if(session.time>=session.film.duration&&session.cursor===session.count-1)
      await run(rev=>jump(rev,0,session.index[0].first===0?0:undefined));
    if(!session||loading.textContent)return;
    playing=true;play.textContent='暂停';previous=performance.now();raf=requestAnimationFrame(tick);
  };
  function step(dir){
    return run(async rev=>{
      const s=session,i=Math.max(0,Math.min(s.count-1,s.cursor+dir));
      const row=await get(s,i);
      if(rev!==revision)return;
      if(dir<0)await jump(rev,row[0],i);
      else await advance(s,row[0],i,rev);
    });
  }
  el('backward').onclick=()=>step(-1);
  el('forward').onclick=()=>step(1);
  seats.onchange=()=>run(switchSeat);
  seek.oninput=pause;
  seek.onchange=()=>run(rev=>jump(rev,Number(seek.value)));
  el('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():movie.requestFullscreen();
  return {open,close};
}
