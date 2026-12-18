'use strict';
// Cart and Parcel have a public world shared by every seat. WebSocket delivers
// frames in order. Keep a rolling event window, with full state for new peers.
const SharedFrame=(()=>{
  function pack(view,last){
    const row={...view};
    if(view.players){
      row.players=view.players.map(p=>({...p,enemies:p.enemies.map(
        m=>[m.id,m.kind,m.from,m.hp,m.max,m.s,m.ice,m.chill,m.aura])}));
    }
    if(last&&view.events.length&&view.events[0].id<=last){
      row.keepFrom=view.events[0].id;
      row.events=view.events.filter(e=>e.id>last);
    }
    return row;
  }
  function unpack(row,previous){
    const {keepFrom,...view}=row;
    if(row.players){
      view.players=row.players.map(p=>({...p,enemies:p.enemies.map(
        ([id,kind,from,hp,max,s,ice,chill,aura])=>({id,kind,from,hp,max,s,ice,chill,aura}))}));
    }
    if(keepFrom!=null)view.events=previous.events.filter(e=>e.id>=keepFrom).concat(row.events);
    return view;
  }
  return {pack,unpack};
})();
if(typeof module!=='undefined')module.exports=SharedFrame;
