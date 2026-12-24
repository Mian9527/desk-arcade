'use strict';
// Clip numbers correspond to the existing 1.2-second segments in calls.wav.
(function(root){
  function createAnnouncer(){
    let warned=false,rare=false,last=-Infinity;
    return function announce(game,mode,now){
      const ev=game.history.at(-1);
      if(!ev){warned=rare=false;last=-Infinity}
      if(mode==='off')return;
      if(game.winner!==null)return 11;
      if(!ev)return mode==='all'?0:undefined;
      if(!ev.cards.length)return mode==='all'?1:undefined;
      const one=game.counts[ev.seat]===1;
      const clip=['单张','对子','三条','顺子','同花','葫芦','铁支','同花顺'].indexOf(ev.name)+2;
      if(mode==='all'){
        if(one)return 10;
        if(clip>2||game.history.at(-2)?.cards.length)return clip;
        return;
      }
      if(now-last<12000)return;
      if(one&&!warned){warned=true;last=now;return 10}
      if(clip>=8&&!rare){rare=true;last=now;return clip}
    };
  }
  if(typeof module==='object')module.exports=createAnnouncer;
  else root.createAnnouncer=createAnnouncer;
})(globalThis);
