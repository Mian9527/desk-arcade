#pragma once
#include "geometry.hpp"
#include "bridge.hpp"

namespace tide {
struct Frame {
  Mat vp,lightVP;
  F4 eye,right,up,front,sun,lightColor,haze,ambient;
  F4 screen,flags,splash,breeze;
};
static_assert(sizeof(Frame)==80*4 && sizeof(Draw)==88 && offsetof(Draw,shadow)==84);
struct Renderer {
  int width=1440,height=820,quality=1;
  bool haveShadow=false,warp=false,staticPicture=false;
  void resize(int w,int h){width=w;height=h;haveShadow=staticPicture=false;}
  void textures(){
    const int N=512;

    vector<u32> data(N*N);vector<float> vals(N*N);
    Rand random(88722);
    for(int step=16;step<=256;step*=2){
      vector<float> heights(step*step);
      for(auto &r:heights)r=random(-1,1);
      auto get=[&](int i,int j){return heights[(j%step)*step+(i%step)];};
      for(int j=0;j<N;++j)for(int i=0;i<N;++i){
        float x=float(i)*step/N,y=float(j)*step/N;
        int a=int(x),b=int(y);
        float u=smooth(a,a+1,x),v=smooth(b,b+1,y);
        vals[j*N+i]+=mix(mix(get(a,b),get(a+1,b),u),mix(get(a,b+1),get(a+1,b+1),u),v)*(16.f/step);
      }
    }
    auto s=[&](int x,int y){return vals[((y+N)%N)*N+(x+N)%N];};
    for(int j=0;j<N;j++)for(int i=0;i<N;i++){
      V n=unit({(s(i-1,j)-s(i+1,j))*3.3f,(s(i,j-1)-s(i,j+1))*3.3f,1});
      data[j*N+i]=pack({n.x*.5f+.5f,n.y*.5f+.5f,s(i,j)*.33f+.5f},1);
    }
    wave_table(data.data(),N);
  }
  int load(const Mesh& m){
    return upload_mesh(m.points.data(),m.points.size(),m.idx.data(),m.idx.size());
  }
  int portraitSheet(const Scene& s,int w,int h){paint(s,w,h);return 1;}
  void paint(const Scene& s,int sheetW=0,int sheetH=0){
    const auto& e=s.env;const auto& c=s.cam;
    Camera light;light.look(e.center+e.sun*105,e.center,60,1,.1f,Z,e.shadowSpan);
    Frame f{};
    f.vp=c.vp;f.lightVP=light.vp;f.eye={c.eye,e.time};
    f.right={c.right,c.sx};f.up={c.up,c.sy};f.front={c.forward,c.zn};
    f.sun={e.sun,e.intensity};f.lightColor={e.light,.1f-atan2f(e.sun.x,e.sun.z)/tau};
    f.haze={e.haze,float(e.tank)};f.ambient={e.ambient,float(e.timeOfDay)};
    f.flags={0,sheetW?0.f:1.f,float(quality),float(e.portrait)};
    f.breeze={e.wind,0,e.fog,0};f.splash=e.splash;
    Frame mirror=f;mirror.vp=Mat::axes(X,-Y,Z)*c.vp;mirror.flags.x=1;
    mirror.eye.y*=-1;mirror.right.y*=-1;mirror.up.y*=-1;mirror.front.y*=-1;
    auto& t=s.transient;
    scene_render(&f,&mirror,s.draws.data(),s.draws.size(),t.points.data(),t.points.size(),t.idx.data(),t.idx.size(),
      s.particles.data(),s.particles.size(),sheetW,sheetH,!haveShadow);
    if(!sheetW)haveShadow=true;
  }
  // The HUD is composited independently. Menus can reuse the last GPU frame.
  void remember(){staticPicture=true;}
  void recall(){}
};
} // namespace tide
