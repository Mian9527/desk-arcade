#include "panels.hpp"
using namespace tide;
namespace {
  Renderer gpu;
  Game game(gpu);
  Angler incoming;
  wchar_t nickname[32]{};
  int flags(){
    if(game.toggleTank){game.toggleTank=false;game.compact();control(5,game.smallTank);}
    if(game.toggleFull){game.toggleFull=false;control(4);}
    if(game.minimize){game.minimize=false;control(6);}
    return int(game.place)|(int(game.panel)<<3)|(int(game.b.phase)<<8)|
      (game.paused?4096:0)|(game.competing?8192:0)|(game.smallTank?16384:0)|(game.dragging?32768:0);
  }
}
static_assert(sizeof(wchar_t)==4);
EXPORT(label) wchar_t* label(){return nickname;}
EXPORT(renamePlayer) void renamePlayer(){game.nickname=nickname;}
EXPORT(init) void init(int w,int h,unsigned seed,bool economical){
  gpu.warp=economical;gpu.resize(w,h);gpu.textures();game.nickname=nickname;game.setup(seed);
}
EXPORT(resize) void resize(int w,int h,bool fullscreen){
  gpu.resize(w,h);game.u.resize();game.fullscreen=fullscreen;game.u.hits.clear();
}
EXPORT(frame) int frame(float dt){
  game.advanceTime(dt);game.u.pressed=game.mouseHeld;game.draw();return flags();
}
EXPORT(keys) int keys(int key,int down){game.onKey(key,down);return flags();}
EXPORT(pointer) int pointer(float x,float y,int mode){
  game.pointer(x/game.u.scale,y/game.u.scale);
  if(mode==1||mode==2)game.click(mode==1);
  if(mode==3)game.click(true,true);
  return flags();
}
EXPORT(scroll) void scroll(int step){game.wheel(step);}
EXPORT(releaseInput) void releaseInput(){
  if(game.competing){control(17);game.lastSteer=0;}
  game.stopKeys();
}
EXPORT(pauseGame) void pauseGame(int on){
  if(game.competing||game.smallTank){releaseInput();game.sound.stop();return;}
  game.pause(on);
}
EXPORT(resetView) void resetView(){game.world.orbit.reset();game.world.aquarium.resetView();}
EXPORT(competition) void competition(int on,int site){game.match(on,site);}
EXPORT(packet) void* packet(int bytes){return bytes==sizeof(Angler)?&incoming:nullptr;}
EXPORT(sync) void sync(){game.snapshot(incoming);}
EXPORT(save) void save(){game.save();}
