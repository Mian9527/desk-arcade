'use strict';
// Run the existing full-round scenarios over the same codec as the game pages.
const WS=require('../release/vendor/ws');
const {command,view}=require('../release/public/room-protocol.js');
const {unpack}=require('../release/public/shared-frame.js');
class Player extends WS{
  constructor(url,opts){
    super(url,'arcade.v3',opts);
    this.gameId=new URL(url).pathname.split('/')[1];
  }
  send(raw,...args){
    return super.send(JSON.stringify(command(this.gameId,JSON.parse(raw))),...args);
  }
  emit(event,data,...args){
    if(event!=='message'||args[0])return super.emit(event,data,...args);
    const m=view(this.gameId,JSON.parse(data));
    if(m.type==='presence')return true;
    if(m.type==='room'||m.type==='lobby'){
      if(m.ticket)this.ticket=m.ticket;
      else if(this.ticket)m.ticket=this.ticket;
    }
    if(m.type==='gone')this.ticket=null;
    if(m.snap&&['cart','parcel'].includes(this.gameId)){
      m.view=this.previous=unpack(m.snap,this.previous);
      delete m.snap;
    }
    return super.emit(event,Buffer.from(JSON.stringify(m)),...args);
  }
}
module.exports=process.env.ARCADE_LEGACY==='1'?WS:Player;
