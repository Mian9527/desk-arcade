const $=id=>document.getElementById(id);
const paths={
 cup:'M8 20h8M12 16v4M6 4h12v5a6 6 0 0 1-12 0zM6 6H3v2a4 4 0 0 0 4 4m11-6h3v2a4 4 0 0 1-4 4',
 close:'M6 6l12 12M6 18 18 6',back:'M14 5 7 12l7 7',
 next:'m9 5 7 7-7 7',check:'m5 12 5 5 10-11',
 fish:'M3 6v12l5-5c4 6 10 5 14-1-4-6-10-7-14-1zM17 11h.2',
 user:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM4 21a8 7 0 0 1 16 0',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2',
 copy:'M9 8h10a2 2 0 0 1 2 2v10H9zM5 15H3V3h12v2',
 anchor:'M15 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM12 8v13M8 11h8M3 15q9 12 18 0M3 19v-4h4m10 0h4v4',
 plus:'M5 12h14M12 5v14',rank:'M4 20v-8h5v8M9 20V5h6v15M15 20V9h5v11M2 20h20'
};
const icon=name=>'<svg class="glyph" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[name]+'"/></svg>';
const sites=['晴风码头','落霞礁','星眠湾'];
const rulesVersion=2;
const playVersion=3;
const relicNames=['','封蜡漂流瓶','月光珠贝','沉船宝箱'];
const zoneNames=['近滩','礁边','深水'];
const fishNames='银鲳 竹荚鱼 星斑河豚 公子小丑鱼 蓝倒吊 赤点石斑鱼 红友鱼 黄金鲹 真鲷 金线鱼 黄尾鲹 五带雀鲷 蓝线笛鲷 东星斑 皇帝神仙鱼 鲯鳅 沙丁鱼 花腹鲭 黑鲷 大眼鲷 月光蝶鱼 青衣鱼 黄鳍金枪鱼 蓝枪鱼'.split(' ');
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const btn=(id,label,style='secondary',off=false)=>'<button type="button" data-do="'+id+'" class="'+style+'"'+(off?' disabled':'')+'>'+label+'</button>';
const head=(glyph,label,side='',close='close')=>'<div class="head"><div class="line">'+icon(glyph)+'<h2 id="heading">'+label+'</h2></div><div class="line">'+side+(close?'<button type="button" class="close" data-do="'+close+'" aria-label="关闭">'+icon('close')+'</button>':'')+'</div></div>';
const timeText=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const kg=g=>g>=1000?(g/1000).toFixed(2)+' kg':g?g+' g':'—';
const keyOf=n=>n.normalize('NFKC').trim().replace(/ +/g,' ').toLowerCase();
const prefix='arcade2.island.';
const read=(k,fallback=null)=>{try{return JSON.parse(localStorage.getItem(prefix+k))??fallback;}catch{return fallback;}};
const put=(k,o)=>{try{localStorage.setItem(prefix+k,JSON.stringify(o));return true;}catch{return false;}};
function nameHere(){
  try{return sessionStorage.getItem(prefix+'tab')??read('name','');}catch{return '';}
}
function remember(name){
  try{sessionStorage.setItem(prefix+'tab',name);}catch{}
  put('name',name);
}
function toBase64(data){
  let text='';for(let i=0;i<data.length;i+=0x4000)text+=String.fromCharCode(...data.subarray(i,i+0x4000));
  return btoa(text);
}
function fromBase64(s){return Uint8Array.from(atob(s),c=>c.charCodeAt(0));}
export class Harbor {
  constructor(actions){
    this.game=actions;
    this.site=0;this.duration=90;this.lobby={rooms:[],online:0};
    this.screen='';this.room=null;this.ws=null;this.connected=false;this.ready=false;
    this.intent='';this.off=0;this.started=false;
    this.requested=new URL(location.href).searchParams.get('room');
    if(!/^\d{4}$/.test(this.requested||''))this.requested='';
    this.veil=$('veil');this.sheet=$('sheet');this.board=$('board');
    this.localKey='guest';
    this.cache=read(this.localKey,{rev:0});this.activeName=nameHere();
    this.veil.addEventListener('click',ev=>{
      const button=ev.target.closest('button[data-do]');
      if(button&&!button.disabled)this.action(button.dataset.do);
      else if(ev.target===this.veil)this.escape();
    });
    this.veil.addEventListener('submit',e=>{
      e.preventDefault();const field=$('nickname');if(!field)return;
      const name=field.value.trim().normalize('NFKC').replace(/ +/g,' ');
      if(!name)return;
      const found=read('auth.'+keyOf(name));
      this.bind(name,found?.key);
    });
    this.board.addEventListener('click',ev=>{
      const action=ev.target.closest('[data-do]')?.dataset.do;
      if(action)this.action(action);
    });
    window.addEventListener('online',()=>this.ensure());
  }
  async resume(){
    if(!this.activeName)return;
    const auth=read('auth.'+keyOf(this.activeName));
    if(!auth)return;
    return new Promise(resolve=>{
      this.complete=resolve;
      this.bind(auth.name,auth.key);
      this.deadline=setTimeout(()=>{
        if(!this.complete)return;
        this.complete=null;
        // When the LAN is temporarily unavailable, keep the island associated
        // with this login. Never start writing those changes to the guest slot.
        const saved=Number.isSafeInteger(auth.id)&&read('save.'+auth.id);
        if(saved?.saved){
          this.localKey='save.'+auth.id;this.cache=saved;
          this.player={id:auth.id,name:auth.name,stats:auth.stats||{games:0,wins:0,best:0}};
        }else this.activeName='';
        resolve();
      },4200);
    });
  }
  begin(){
    this.started=true;
    if(window.seatScreen){
      this.connected=this.ready=true;
      window.seatScreen.island=m=>{
        if(m.type==='islandFrame')this.game.receive(fromBase64(m.bytes).buffer);
        else{
          this.player=m.players.find(p=>p.id===m.viewer);
          this.handle(m);
        }
      };
      return;
    }
    if(this.room){this.enterRoom();return;}
    if(this.failure){this.login(this.failure);return;}
    if(this.requested)this.contest();
    else if(location.hash==='#player'){history.replaceState(null,'',location.pathname);this.account();}
  }
  notify(message,ms=2600){
    const box=$('pop');box.textContent=message;box.hidden=false;
    clearTimeout(this.popTimer);this.popTimer=setTimeout(()=>box.hidden=true,ms);
  }
  send(m){
    if(this.ws?.readyState!==1)return false;
    this.ws.send(JSON.stringify(m));return true;
  }
  ensure(){
    if(this.ws?.readyState===1||this.ws?.readyState===0||!this.wanted)return;
    clearTimeout(this.retry);
    const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/island/play');
    window.ArcadeChat?.attach(ws);
    this.ws=ws;ws.binaryType='arraybuffer';
    ws.onopen=()=>{if(this.ws===ws&&this.wanted)this.send({op:'bind',...this.wanted});};
    ws.onmessage=e=>{
      if(ws!==this.ws)return;
      if(e.data instanceof ArrayBuffer){
        if(this.ready&&this.started&&this.room?.state==='racing')this.game.receive(e.data);
      }else this.handle(JSON.parse(e.data));
    };
    ws.onclose=e=>{
      if(ws!==this.ws)return;
      // A write may be durable even if the acknowledgement never arrived.
      // Keep its identity if the player makes another change while offline.
      if(this.syncing)this.cache.pending=this.syncing;
      this.connected=false;this.syncing=false;this.ws=null;
      if(this.room)this.game.release();
      if(!this.wanted||e.code===4001)return;
      if(this.room||this.screen==='lobby')this.notify('连接中断，正在重连…',3800);
      if($('auth-error'))$('auth-error').textContent='正在重新连接服务器…';
      this.retry=setTimeout(()=>this.ensure(),1500);
    };
  }
  bind(name,key,force=false){
    this.wanted={name,key,force,rulesVersion,playVersion};
    if($('auth-error'))$('auth-error').textContent='正在连接…';
    if(!this.send({op:'bind',...this.wanted}))this.ensure();
  }
  setAccount(m){
    this.connected=true;this.ready=true;
    this.wanted={name:m.name,key:m.key,rulesVersion,playVersion};
    this.scoring=m.scoring;
    this.playVersion=m.playVersion;
    const key='auth.'+keyOf(m.name);
    if(!put(key,{...this.wanted,id:m.id,stats:m.stats}))this.notify('请允许浏览器保存数据以保持绑定');
    remember(m.name);
    const first=!this.player;
    const previous=this.cache,local='save.'+m.id;
    const same=!first&&this.player.id===m.id&&this.localKey===local;
    const old=same?previous:read(local,{rev:0});
    this.player={id:m.id,name:m.name,stats:m.stats};
    // An earlier save can reach SQLite while its acknowledgement is lost.
    // Only rebase queued changes if the server has that exact sent payload.
    const accepted=old.rev+1===m.rev&&old.pending&&old.pending===m.saved;
    const localDirty=old.dirty&&old.saved&&old.saved!==m.saved&&(old.rev===m.rev||accepted);
    this.localKey=local;
    this.cache=localDirty?{...old,rev:m.rev}:{rev:m.rev,saved:m.saved,previous:m.previous,dirty:false};
    delete this.cache.pending;
    this.syncing=false;
    if(!localDirty&&old.dirty&&old.saved&&old.saved!==m.saved)put('conflict.'+local,old);
    const migrate=!m.saved&&!localDirty&&first&&previous?.saved&&!this.activeName&&read('guest')?.saved===previous.saved;
    if(migrate){
      this.cache={...previous,rev:0,dirty:true};
    }
    this.activeName=m.name;
    if(put(local,this.cache)&&migrate)put('guest',{rev:0});
    this.off=m.server-Date.now();
    if(this.complete){clearTimeout(this.deadline);this.complete();this.complete=null;}
    if(!first){
      if(this.started&&(!same||previous.saved!==this.cache.saved)){
        this.readOnly=true;location.reload();return;
      }
      if(this.cache.dirty)this.flush();
      if(this.screen==='busy'||this.screen==='login')this.close();
      if(this.room)this.resumeRoom=true;
      else if(this.screen==='lobby')this.showLobby();
      return;
    }
    if(this.started){
      // A running guest session must never save over a loaded account during pagehide.
      if(m.saved||localDirty){this.readOnly=true;location.reload();return;}
      this.game.rename(m.name);this.game.save();
      this.close();
      if(this.intent==='contest'||this.requested)this.contest();
      else this.notify('已绑定 '+m.name);
    }
    if(this.cache.dirty)this.flush();
  }
  storage(op,ptr,n,mem){
    if(op<2){
      const text=op?this.cache.previous:this.cache.saved;if(!text)return 0;
      try{
        const raw=fromBase64(text);
        if(ptr&&raw.length===n)new Uint8Array(mem,ptr,n).set(raw);
        return raw.length;
      }catch{return 1;}
    }
    if(this.readOnly)return 1;
    const blob=toBase64(new Uint8Array(mem,ptr,n));
    if(op===4)put('damaged.'+this.localKey+'.'+Date.now(),this.cache);
    if(this.cache.saved===blob&&!this.cache.failed)return 1;
    if(op===2)this.cache.previous=this.cache.saved||blob;
    if(op===4)this.cache.previous=blob;
    this.cache.recover=op!==2;
    this.cache.saved=blob;this.cache.dirty=!!this.player;
    if(this.syncing)this.cache.pending=this.syncing;
    const ok=put(this.localKey,this.cache);
    this.cache.failed=!ok;
    if(this.player)this.flush();
    return ok||this.connected?1:0;
  }
  flush(){
    if(!this.cache.dirty||this.syncing||!this.connected||this.conflict)return;
    this.syncing=this.cache.saved;
    if(!this.send({op:'save',rev:this.cache.rev,save:this.cache.saved,recover:this.cache.recover}))this.syncing=false;
  }
  handle(m){
    switch(m.type){
      case 'account':this.setAccount(m);break;
      case 'denied':case 'busy':{
        if(this.complete){clearTimeout(this.deadline);this.complete();this.complete=null;}
        this.failure=m.message;
        this.busy=m.type==='busy'?this.wanted:null;this.wanted=null;
        if(this.started)this.login(m.message);
        break;
      }
      case 'saved':
        this.cache.rev=m.rev;this.cache.dirty=this.cache.saved!==this.syncing;this.syncing=false;
        delete this.cache.pending;
        put(this.localKey,this.cache);this.flush();break;
      case 'conflict':
        this.syncing=false;this.conflict=true;
        this.notify(put('conflict.'+this.localKey,this.cache)?
          '存档版本有变化，已保留本地副本，请刷新页面后继续':'存档不同步，请先检查浏览器可用空间',9000);break;
      case 'stats':
        this.player.stats=m.stats;
        if(this.wanted)put('auth.'+keyOf(this.player.name),{...this.wanted,id:this.player.id,stats:m.stats});
        break;
      case 'switched':
        this.wanted=null;this.connected=false;this.ready=false;this.readOnly=true;this.game.release();
        this.present('switched',head('user','已在其他页面继续','','')+
          '<div class="foot">'+btn('switch','切换昵称')+btn('reload','重新连接','prime grow')+'</div>','narrow');
        break;
      case 'lobby':
        this.lobby=m;
        if(this.resumeRoom){this.resumeRoom=false;if(this.room){this.endRoom();this.showLobby();}}
        if(this.screen==='lobby')this.showLobby();break;
      case 'room':{
        this.resumeRoom=false;
        const changed=this.room?.state!==m.state||this.room?.id!==m.id;
        this.off=m.server-Date.now();this.room=m;
        this.site=m.site;this.duration=m.duration;
        if(this.started&&changed)this.enterRoom();
        else if(this.started&&['waiting','over'].includes(m.state))this.waiting();
        break;
      }
      case 'left':this.endRoom();this.showLobby();break;
      case 'records':this.records(m);break;
      case 'error':this.notify(m.message);break;
    }
  }
  present(id,html,cls=''){
    if(!this.screen)this.game.release();
    this.screen=id;this.sheet.className=cls;this.sheet.innerHTML=html;this.veil.hidden=false;
  }
  close(){
    if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    this.screen='';this.veil.hidden=true;this.sheet.replaceChildren();this.game.redraw();
  }
  escape(){
    if(['waiting','over','switched'].includes(this.screen))return;
    if(this.screen==='records'){this.showLobby();return;}
    if(this.screen){this.close();return;}
    if(this.room?.state==='racing')this.confirmLeave();
  }
  login(message=''){
    if(this.busy){
      this.present('busy',head('user','选择玩家')+
        '<p class="lead">'+esc(message)+'。可切换到这里，或使用其他昵称。</p><div class="foot">'+
        btn('other','其他昵称')+btn('force','在此处继续','prime grow')+'</div>','narrow');
      return;
    }
    this.present('login',head('user','绑定昵称')+
      '<form id="bind-form"><input id="nickname" name="nickname" maxlength="12" placeholder="输入昵称" aria-label="昵称" required autocomplete="off" spellcheck="false">'+
      '<div id="auth-error" role="alert">'+esc(message)+'</div><div class="foot">'+btn('close','取消','quiet')+
      '<button type="submit" class="prime grow">'+(this.intent==='contest'?'进入竞赛':'绑定并保存')+'</button></div></form>'+
      '<p class="footnote">下次在这个浏览器打开时自动登录。</p>','narrow boarding');
    $('nickname').focus({preventScroll:true});
  }
  account(){
    this.intent='profile';
    if(!this.player)return this.login();
    const {games,wins,best}=this.player.stats;
    this.present('profile',head('user',esc(this.player.name))+
      '<div class="profile-grid">'+[[games,'参赛'],[wins,'夺冠'],[best,'最高分']].map(([n,t])=>'<div><b>'+n+'</b>'+t+'</div>').join('')+'</div>'+
      '<p class="lead">'+(this.connected?this.cache.dirty?'正在同步进度':'进度已同步至本机服务器':'离线游玩中，恢复连接后同步')+'</p>'+
      '<div class="foot">'+btn('switch','切换昵称','quiet')+btn('contest',icon('cup')+'钓鱼竞赛','prime grow')+'</div>','narrow');
  }
  contest(){
    this.intent='contest';this.failure='';
    if(!this.player)return this.login();
    if(!this.connected){this.ensure();this.notify('正在连接服务器…');return;}
    if(this.scoring?.version!==rulesVersion||this.playVersion!==playVersion){this.notify('比赛已更新，请刷新页面后参赛');return;}
    if(this.requested){
      const id=this.requested;this.requested='';
      history.replaceState(null,'',location.pathname);this.showLobby();this.joinBox(id);return;
    }
    this.send({op:'lobby'});this.showLobby();
  }
  joinBox(code){
    ArcadeRoomEntry.join({name:this.player.name,bound:true,code,submit:(_,id)=>this.send({op:'join',id})});
  }
  durations(){
    return '<div class="seg">'+[90,180].map(n=>btn('duration-'+n,n+' 秒',n===this.duration?'chosen':'')).join('')+'</div>';
  }
  showLobby(){
    if(this.room)return;
    const rooms=this.lobby.rooms;
    const list=rooms.map(r=>{
      const open=r.state==='waiting'&&r.size<8,label=r.state==='over'?'已结算':r.state!=='waiting'?'比赛中':open?'加入':'已满';
      return '<div class="row room"><div><h3>'+esc(r.owner)+'</h3><span>'+r.id+' · '+sites[r.site]+' · '+r.duration+' 秒</span></div><span class="dim">'+r.size+'/8</span>'+btn('join-'+r.id,label,'teal',!open)+'</div>';
    }).join('');
    if(this.screen==='lobby'&&$('rooms')&&this.sheet.dataset.options===this.site+':'+this.duration){
      $('rooms').innerHTML=list||this.empty();$('online').textContent=this.lobby.online+' 人在线';return;
    }
    const side='<span class="badge" id="online">'+this.lobby.online+' 人在线</span>'+btn('records',icon('rank')+'排行榜','quiet small');
    const spots=sites.map((title,j)=>'<button class="site sea'+j+(this.site===j?' selected':'')+'" data-do="site-'+j+'"><span>'+title+'</span>'+(j===this.site?icon('check'):'')+'</button>').join('');
    const rules=this.scoring;
    const zones=rules.zones.map((points,i)=>zoneNames[i]+' <b>'+points+'</b> 分').join('　');
    const weights=rules.weights.map(([kg,n])=>kg+' kg <b>+'+n+'</b>').join('　');
    this.present('lobby',head('cup','钓鱼竞赛',side)+
      '<div class="duo"><div>'+ArcadeLobby.entry({key:'do',name:this.player.name,bound:true})+this.durations()+'<div class="sites">'+spots+
      '</div></div><div class="join"><div class="spread"><h3>可加入的房间</h3></div>'+
      '<div id="rooms">'+(list||this.empty())+'</div></div></div>'+
      '<div class="rule"><div>'+zones+'　 ·　稀有度每级 +'+rules.rarity+'　完美收竿 +'+rules.perfect+'　奇遇另计</div>'+
      '<div>每尾按重量加分　'+weights+'　 ·　同分依次比总重、最重单鱼、尾数</div></div>','wide harbor');
    this.sheet.dataset.options=this.site+':'+this.duration;
  }
  empty(){return '<div class="empty"><h3>还没有房间</h3><p>创建房间，邀请好友来比一场</p></div>';}
  records(data){
    if(this.room||!['lobby','records'].includes(this.screen))return;
    const top=data.top.map((p,k)=>'<div class="row score"><i>'+(k+1)+'</i><strong class="grow">'+esc(p.name)+'</strong><span>'+p.wins+' 胜</span><b class="gold">'+p.best+' 分</b></div>').join('');
    const history=data.history.map(p=>'<div class="row score history"><span>'+sites[p.site]+' · '+p.duration+' 秒</span><span>'+
      (p.rules===rulesVersion?kg(p.grams):'旧赛制')+'</span><b>'+(p.place?'第 '+p.place+' 名':'已退出')+'</b><strong>'+p.points+' 分</strong></div>').join('');
    const filters='<div class="seg">'+sites.map((s,k)=>btn('site-'+k,s,k===this.site?'chosen':'')).join('')+'</div>';
    this.present('records',head('rank','排行榜',this.durations(),'lobby')+
      '<div class="duo"><div class="half">'+filters+'<div class="scroll">'+(top||'<p class="muted">该组还没有成绩</p>')+'</div></div>'+
      '<div class="join"><div class="spread"><h3>我的近况</h3></div><div class="scroll">'+(history||'<p class="muted">完成比赛后查看战绩</p>')+
      '</div></div></div><div class="foot">'+btn('lobby',icon('back')+'返回大厅','secondary')+'</div>','wide');
  }
  enterRoom(){
    const r=this.room;
    if(!r)return;
    if(r.state==='waiting'||r.state==='over'){
      this.game.match(false,0);this.board.hidden=true;
      this.waiting();return;
    }
    this.close();
    this.game.match(true,r.site);
    this.board.hidden=false;
    this.board.innerHTML='<div class="race-top">'+btn('quit',icon('back')+'退赛','race-exit')+'<div class="race-clock">'+icon('clock')+'<b id="timer">--:--</b></div></div>'+
      '<div id="standing"></div><div id="catch-feed" hidden></div><div id="countdown" hidden></div>';
    this.signature='';this.tick();
  }
  endRoom(){
    this.room=null;this.requested='';this.board.hidden=true;this.board.replaceChildren();
    this.game.match(false,0);this.close();
  }
  waiting(){
    const r=this.room,host=r.host===this.player.id,over=r.state==='over';
    if(!over){
      this.present('waiting',ArcadeLobby.render({code:r.id,host,max:8,me:r.players.findIndex(p=>p.id===this.player.id),
        users:r.players.map(p=>({name:p.name,host:p.id===r.host,online:!p.offline})),copy:'invite',leave:'leave',
        fields:{site:['水域',r.site,sites],duration:['比赛时长',r.duration,{90:'90 秒',180:'180 秒'}]},
        apply:v=>this.send({op:'settings',site:+v.site,duration:+v.duration})}));
      return;
    }
    const rows=r.players.map((p,k)=>{
      const me=p.id===this.player.id;
      const rowClass='row player'+(me?' self':'');
      const flag=me?'我':'';
      const badge=flag?'<small class="badge">'+flag+'</small>':'';
      return '<div class="'+rowClass+'"><i class="num">'+(over?p.place||'–':k+1)+'</i><strong class="grow">'+esc(p.name)+badge+'</strong>'+
        '<span>'+p.catches+' 尾</span><span>'+kg(p.grams)+'</span><span>'+kg(p.best)+'</span>'+
        '<span>'+p.zone+'</span><span class="mint">+'+p.weight+'</span><span title="稀有 '+p.rare+'，完美 '+p.perfect+'">+'+(p.rare+p.perfect)+'</span>'+
        '<span title="'+p.finds+' 件宝物">'+(p.finds?'+'+p.treasure:'—')+'</span><b class="gold">'+p.score+' 分</b></div>';
    }).join('');
    const hint=r.players[0].score>0?r.players.filter(p=>p.place===1).map(p=>esc(p.name)).join('、')+' 获胜':'本场无人得分';
    const button=host?btn('again','再来一局','prime grow'):btn('leave','回到大厅','prime grow');
    const line='<div class="row player labels"><i></i><strong class="grow">玩家</strong><span>渔获</span><span>总重</span><span>最重</span>'+
      '<span>水域分</span><span class="mint" title="每尾鱼按 40 × log₂(1 + 千克数) 四舍五入">重量分</span><span>稀有及完美</span><span>奇遇分</span><b>总分</b></div>';
    this.present('over',head('cup','比赛结果','','')+
      '<div class="banner sea'+r.site+'"><div>'+sites[r.site]+'　·　'+r.duration+' 秒</div><strong>'+hint+'</strong></div>'+
      '<div class="roster">'+line+rows+'</div><div class="foot">'+(host?btn('leave','回到大厅','quiet'):'')+button+'</div>','results');
  }
  confirmLeave(){
    this.present('exit',head('cup','确定退出比赛？')+'<p class="lead">退出后，本场成绩不参与排名。</p>'+
      '<div class="foot">'+btn('leave','退出比赛','danger')+btn('close','继续钓鱼','prime grow')+'</div>','narrow');
  }

  tick(){
    if(!this.room||this.board.hidden)return;
    const r=this.room,now=Date.now()+this.off;
    const left=Math.max(0,Math.ceil((r.ends-now)/1000));
    const timer=$('timer'),countdown=$('countdown');
    if(!timer)return;
    const label=timeText(Math.min(r.duration,left));
    if(timer.textContent!==label)timer.textContent=label;
    timer.classList.toggle('hot',left<=15);
    const remaining=Math.ceil((r.starts-now)/1000);
    countdown.hidden=remaining<=0||r.state!=='countdown';
    if(!countdown.hidden&&countdown.dataset.seconds!=remaining){
      countdown.dataset.seconds=String(remaining);
      countdown.innerHTML='<b>'+remaining+'</b><strong>'+sites[r.site]+'</strong><span>按住蓄力，松开抛竿。咬钩再提竿，张力保持在绿区。</span>';
    }
    const text=r.players.map((p,k)=>'<div class="rankrow'+(p.id===this.player.id?' me':'')+'"><i>'+(p.left?'–':p.place||k+1)+'</i><strong>'+esc(p.name)+'</strong><span>'+(p.left?'退出':p.offline?'离线':p.hauling?'打捞':p.phase)+'</span><b>'+p.score+'</b></div>').join('');
    if(text!==this.signature){$('standing').innerHTML=text;this.signature=text;}
    const other=r.players.filter(p=>p.id!==this.player.id&&p.last&&now-p.last.time<3650)
      .sort((a,b)=>b.last.time-a.last.time)[0];
    const feed=$('catch-feed');
    feed.hidden=!other;
    if(other&&feed.dataset.time!==String(other.last.time)){
      feed.dataset.time=String(other.last.time);
      const label=other.last.relic?relicNames[other.last.relic]:fishNames[other.last.fish]+' · '+kg(other.last.grams);
      feed.innerHTML='<strong>'+esc(other.name)+'</strong><span>'+esc(label)+'</span><b>+'+other.last.points+'</b>';
    }
  }
  input(cmd,value=0){
    if(this.room?.state!=='racing'||!this.connected)return;
    this.send({op:'input',cmd,value});
  }
  async invite(){
    const url=location.origin+'/island/?room='+this.room.id;
    let ok=false;
    try{
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);ok=true;}
      else {
        const box=document.createElement('textarea');box.value=url;box.style.position='fixed';box.style.opacity='0';
        document.body.append(box);box.select();
        try{ok=document.execCommand('copy');}finally{box.remove();}
      }
    }catch{}
    this.notify(ok?'邀请链接已复制':url,5000);
  }
  action(which){
    if(which==='close')return this.close();
    if(which==='switch'){
      remember('');location.replace(location.pathname+'#player');location.reload();return;
    }
    if(which==='other'){
      if(this.player)return this.action('switch');
      this.busy=null;this.failure='';this.intent='profile';remember('');this.activeName='';return this.login();
    }
    if(which==='reload'){location.reload();return;}
    if(which==='force'){const q=this.busy;this.busy=null;return this.bind(q.name,q.key,true);}
    if(which==='contest')return this.contest();
    if(which==='lobby')return this.showLobby();
    if(which==='invite')return this.invite();
    if(which==='quit')return this.confirmLeave();
    if(which.startsWith('site-')||which.startsWith('duration-')){
      const [key,n]=which.split('-');this[key]=Number(n);
      if(this.screen==='records')this.action('records');else this.showLobby();return;
    }
    if(!this.connected){this.ensure();this.notify('连接恢复后请重试');return;}
    if(which==='join')return this.joinBox();
    if(which.startsWith('join-'))return this.joinBox(which.slice(5));
    if(['create','start','leave','again','records'].includes(which))this.send({op:which,site:this.site,duration:this.duration});
  }
}
