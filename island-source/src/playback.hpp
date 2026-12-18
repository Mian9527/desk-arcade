#pragma once
#include "angler.hpp"

namespace tide {
// The server decides when a cast starts and ends. Between packets, only
// advance the pose clock. The angler, catch, controls and score stay untouched.
struct CastPlayback {
  float displayed=-1;
  void reset(){displayed=-1;}
  void advance(const Angler& server,float dt){
    if(server.phase!=Phase::Cast){reset();return;}
    float next=displayed+dt;
    if(displayed<0||fabsf(next-server.t)>.095f)displayed=server.t;
    else {
      const float target=server.t+.012f;
      next=approach(next,target,7.f,dt);
      next=clamp(next,server.t-.015f,server.t+.046f);
      displayed=clamp(next,displayed,server.flyTime);
    }
  }
  Angler pose(const Angler& server)const{
    Angler visible=server;
    if(server.phase==Phase::Cast&&displayed>=0)visible.t=displayed;
    return visible;
  }
};
} // namespace tide
