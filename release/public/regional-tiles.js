'use strict';
// One projection for the live regional tables. Never serialize a concealed hand,
// a pending response, the wall contents, or the identity of another seat's dark kong.
(function(root,make){
  if(typeof module!=='undefined')module.exports=make(require('./meld-faces.js'));
  else root.RegionalTiles=make(meldFaces);
})(globalThis,expand=>{
  const groupList=p=>p.melds||p.sets||p.ms||p.meld||p.m||[];
  const dark=m=>m.hidden||m.concealed||/^(?:a|an|hidden|closed|dark|concealed|anGang|angang)$|暗|闷/i.test(m.kind||m.type||m.k);
  function leftover(id,s,e){
    if(['hebei','qilu','jinma','hefei','ximah','yunma','twmah'].includes(id))return e.left(s);
    const size=(s.wall||s.deck).length;
    const reserve=id==='northwest'?e.reserve(s):id==='fuma'?16:id==='hangma'?s.reserve:0;
    return Math.max(0,size-(reserve||0));
  }
  function actor(id,s,e){
    if(id==='hainan'||id==='shangma')return e.actor(s);
    if(id==='guima')return e.turn(s);
    return s.actor??s.turn;
  }
  // Only include indicators explicitly turned up under this table's rules.
  // In particular the remaining Jiangxi indicators and Northeast treasure
  // cannot be copied from the deal into a common room status.
  function markers(id,s,e,face,me){
    let main=s.wild??s.gold??s.j??s.w,extra=[],label='混',note='';
    switch(id){
      case 'dongma':
        main=me>=0?e.shown(s,me):[];label='宝';break;
      case 'yunma':
        main=e.tables[s.mode].wild;label='飞';extra=s.tail;
        if(extra.length)note='杠补 '+extra.map(face).join('、');
        break;
      case 'ganma':
        main=[s.j,e.next(s.j)];label='正副精';
        if(s.opening){
          extra=[s.lower[0],e.next(s.lower[0])];
          note='下翻 '+extra.map(face).join('、');
        }
        break;
      case 'wuhan':
        label='赖';extra=[s.flip,...s.fixed];note='翻 '+face(s.flip)+' · 单杠 '+s.fixed.map(face).join('、');break;
      case 'zhongyuan':
        extra=[s.mark];
        if(s.mark>=0)note=(s.city==='l'?'次牌 ':'翻 ')+face(s.mark);
        break;
      case 'hebei':case 'qilu':case 'beima':case 'shangma':{
        if(id==='shangma')label='百搭';
        const t=s.marker??s.indicator;
        if(t>=0){extra=[t];note='翻 '+face(t)}
        break;
      }
      case 'northwest':
        if(s.face!=null){extra=[s.face];note='杠后明牌 '+face(s.face)}
        else if(e.reserve(s))note='留 '+e.reserve(s)+' 张';
        break;
      case 'hangma':label='财神';break;
      case 'fuma':label='金';break;
    }
    const show=a=>a.filter(t=>Number.isInteger(t)&&t>=0).map(face).filter(Boolean);
    const wilds=show([].concat(main));
    const specialText=[wilds.length?label+' '+wilds.join('、'):'',note].filter(Boolean).join(' · ');
    return {wilds,specials:wilds.concat(show(extra)),specialText};
  }
  function scores(id,s,e){
    if(id==='mcr'){
      const byId=e.totals(s);
      return s.players.map(p=>byId[p.id]);
    }
    if(id==='guima'||id==='northwest')return e.totals(s);
    if(id==='ximah')return s.total.map((v,i)=>v+(s.phase==='end'?0:s.delta[i]));
    if(id==='zhongyuan')return s.end?.total??s.base;
    if(id==='dongma')return s.result?.total??s.score;
    return [s.totals,s.total,s.scores,s.score,s.points].find(a=>Array.isArray(a)&&a.length===4);
  }
  function seatInfo(id,s,p,i){
    if(id==='qilu'&&p.locked)return s.r.lock;
    if(id==='ximah'&&s.r.pao&&s.phase!=='pao')return p.pao+' 炮';
    if(id==='zhongyuan'&&s.city==='z')return s.runs[i]+' 跑';
    if(id==='changma')return [s.locked[i]?'锁手':'',...s.bonuses[i]].filter(Boolean).join(' · ');
    if(id==='northwest'&&p.out)return '已胡';
    if(id==='fuma'&&p.swim)return ['','单游','双游','三游'][p.swim];
    if(id==='hangma'&&p.fly)return '飘 '+p.fly;
    return '';
  }
  function players(s){
    if(s.hands)return s.hands.map((hand,i)=>({hand,river:(s.rivers||s.pond)[i],melds:s.melds[i]}));
    return s.players||s.ps||s.p||s.seats;
  }
  function project(id,s,e,face,me){
    const ps=players(s);
    const points=scores(id,s,e);
    const rows=ps.map((p,i)=>{
      const river=p.river||p.d||[];
      const sets=groupList(p).map(m=>{
        const secret=dark(m);
        const list=secret&&i!==me?Array(4).fill('背'):expand([m],face);
        const from=m.from??m.source??m.by;
        return {list,secret:!!secret,from:Number.isInteger(from)&&from>=0&&from<4?from:null};
      });
      // Wuhan single-tile kongs are neither four-tile melds nor flowers.
      if(id==='wuhan')for(const m of p.bonus)sets.push({list:[face(m.t)],secret:false,from:null});
      const score=points?.[i]??p.total??p.score??p.points;
      const flowers=(p.flowers||p.f||[]).map(face).filter(Boolean);
      const exposed=id==='qilu'&&p.locked&&s.r.lock==='明楼'?e.sorted(p.hand).map(face):undefined;
      return {count:(p.hand||p.h).length+(id==='jinma'?p.lock.length:0),
        score:Number.isFinite(score)?score:0,ready:!!(p.ready||p.locked),flowers,sets,exposed,info:seatInfo(id,s,p,i),
        last:(s.lastOut?.[i]||p.lastOut||[]).map(t=>t===-1?'背':face(t)),
        river:river.map((t,k)=>t===-1||i!==me&&k===p.cover?'背':face(t))};
    });
    let turn=actor(id,s,e);
    // A grouped response is personal. The last discarder is not the viewer
    // currently deciding whether to claim. Never inspect another seat's options.
    if(me>=0&&['claim','react','reply','rob','pao'].includes(s.phase)){
      let options;
      if(id==='beima')options=e.options(e.view(s,me));
      else if(id==='hangma')options=e.moves(s,me);
      else if(['ximah','dongma','hkmah'].includes(id))options=e.legal(s,me);
      if(options)turn=options.length>1?me:null;
    }
    return {dealer:s.dealer??s.banker??0,left:leftover(id,s,e),turn,rows,...markers(id,s,e,face,me)};
  }
  return {project,dark,players,actor,scores};
});
