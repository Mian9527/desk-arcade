#pragma once
#include "habitat.hpp"

// A real headland with a light and a moving lantern skiff. The reflection pass
// sees the same geometry and sky as the main camera. All coordinates in metres.
namespace tide::coast {
struct MoonBay {
  static constexpr V base{-24.30f,0,-85.2f};
  static constexpr float ground=5.23f,scale=.524f;
  int island=0,skiff=0;
  static void pine(Mesh& m,V p,float h,Rand& r){
    // Wind-shaped crowns with exposed branches on the offshore side.
    V bark=color(0x443729),green=color(0x174038);
    V joint=p+V{-.076f,.48f,.035f}*h,peak=p+V{-.31f,.91f,0}*h;
    m.cone(p-Y*.3f,joint,.054f*h,.038f*h,bark,Timber,6);
    m.cone(joint,peak,.039f*h,.012f*h,bark,Timber,6);
    int n=m.simplified?5:8;
    for(int j=0;j<n;j++){
      float u=j/float(n-1),reach=(j%3?-1.f:1.f)*h*r(.21f,.42f)*(1-.63f*u);
      V start=mix(joint,peak,u),point=start+V{reach,r(.077f,.125f)*h,r(-.19f,.19f)*h};
      m.cone(start,point,.018f*h,.006f*h,bark,Timber,5);
      for(int i=0;i<4;i++){
        V q=point+V{.065f*(i-1.5f),r(-.013f,.055f),r(-.12f,.089f)}*h;
        m.oval(q,V{r(.098f,.227f),r(.041f,.076f),.12f}*h,green*r(.56f,1.29f),Paint,7,4);
      }
    }
  }
  static void headland(Mesh& m){
    Rand r(4872);
    const V granite=color(0x465956),chalk=color(0x939781);
    stone(m,{0,-.62f,0},{8.6f,5.2f,8.4f},granite,r,14,9);
    for(int i=0;i<58;i++){
      V normal=dir(2.4f*i);
      float k=(i+.5f)/58,dist=8.75f*sqrtf(k);
      V p=normal*dist;p.x*=1.26f;
      float h=4.05f*(1-k)+.16f;
      float size=r(1.9f,3.4f)*(1-.52f*k);
      stone(m,p+Y*(h-size*.71f),V{1.f,r(1.f,1.46f),.92f}*size,
            mix(granite,chalk,.43f*r()),r,9,6);
    }
    m.cone({0,1.65f,0},Y*ground,4.2f,1.73f,granite,Stone,11);
    pine(m,{-2.69f,3.84f,.5f},4.16f,r);
    pine(m,{-4.28f,3.12f,1.1f},2.52f,r);
    pine(m,{4.67f,2.93f,-.54f},3.32f,r);
    // Keeper's cottage. Warm window panes stay distinct from the rotating beam.
    V home={2.61f,4.39f,1.7f};
    m.box(home,{2.81f,2.76f,1.79f},slate,Plaster);
    for(int side:{-1,1}){
      m.beam(home+Y*2.08f,home+Y*1.28f+Z*(side*1.18f),3.32f,.17f,dark,Tile,X);
      m.triangle(home+V{side*1.4f,1.35f,-.91f},home+V{side*1.4f,1.35f,.91f},
                 home+V{side*1.4f,2.f,0},slate);
    }
    for(int i=0;i<4;i++)m.box(home+V{.63f*(i-1.5f),.65f,.92f},{.35f,.49f,.062f},color(0xffb043),Lamp);
    m.box(home+V{1.415f,.65f,0},{.067f,.49f,.45f},color(0xffa448),Lamp);
  }
  static void lanternBoat(Mesh& m){
    V hull=color(0x633222),trim=color(0xc08a45),lamp=color(0xffd36a);
    for(int side:{-1,1})for(int k=0;k<16;k++){
      auto point=[&](int i,int hi){
        float u=(i-8)*.125f;
        return V{u*(2.39f+.33f*hi),-.162f+.69f*hi+.41f*u*u,
          side*(.54f+.28f*hi)*(1-u*u)};
      };
      m.quad(point(k,0),point(k+1,0),point(k+1,1),point(k,1),hull,Timber);
      m.rod(point(k,1),point(k+1,1),.051f,trim,Paint,5,false);
    }
    m.box({-.18f,.35f,0},{3.3f,.21f,.72f},oak,Deck);
    for(int side:{-1,1})for(int front:{-1,1}){
      V p={side*.912f-.41f,.49f,.57f*front};m.rod(p,p+Y*1.14f,.049f,wood,Timber,5);
    }
    for(int side:{-1,1})m.beam({-.41f,1.89f,0},{-.41f,1.56f,side*.91f},2.43f,.076f,dark,Timber,X);
    m.box({-.41f,1.035f,0},{1.79f,.831f,1.057f},color(0xa36125),Lamp);
    m.rod({1.43f,.34f,0},{1.75f,2.41f,0},.043f,wood,Timber,7);
    m.rod({1.65f,2.3f,0},{2.31f,2.3f,0},.04f,trim,Timber,6);
    m.rod({2.19f,2.31f,0},{2.19f,2.02f,0},.017f,wood,Timber,5);
    m.oval({2.19f,1.91f,0},{.161f,.23f,.16f},lamp,Lamp);
  }
  template<class Loader>void init(Loader& load){
    island=load(headland);skiff=load(lanternBoat);
  }
  void night(Scene& s,float t,int tower)const{
    const V warm=color(0xffb244),pool=color(0x66ffe8);
    s.draw(island,Mat::at(base),{},false);
    V footing=base+Y*ground;
    s.draw(tower,Mat::at(footing-beacon*scale,0,scale),{},false);
    V light=footing+Y*(scale*10.97f),ray=dir(t*.40f-.11f);
    float intensity=.83f+.14f*sinf(t*1.02f);
    s.drop(light+Z*.69f,3.72f,warm,intensity,2);
    s.drop(light+Z*.72f,1.35f,color(0xffeb94),.94f,2);
    s.drop(light+Z*.74f,3.3f,warm,.65f,2,.052f);
    s.drop(base+V{2.61f,5.07f,2.91f},2.14f,warm,.54f,2);
    for(int i=0;i<42;i++){
      float age=i/42.f;
      s.drop(light+ray*(1.19f+i*.525f),.63f+age*2.11f,warm,.207f*sqr(1-age),2);
    }
    V pos={16.44f+5.68f*sinf(.036f*t),.049f+.057f*sinf(t*1.94f),-71.f+2.4f*cosf(t*.048f)};
    float yaw=-.297f+.031f*sinf(.608f*t);
    Mat bob=Mat::at(pos,yaw,.928f);
    s.draw(skiff,bob,{},false);
    V front=pos+(dir(yaw)*2.19f+Y*1.91f)*.928f+Z*.175f;
    s.drop(front,1.49f,warm,.84f,2);s.drop(front,.30f,color(0xffed96),.85f,0);
    s.drop(pos+Y*1.02f+Z*.74f,1.48f,warm,.4f,2);
    // Flecks of luminous plankton follow the swell, outside the cast markers.
    for(int i=0;i<112;i++){
      float phase=t*.72f+i*2.398f,k=hash01(i*117+42);
      V p={(i%2?-1:1)*(3.7f+k*14)+.37f*sinf(phase),.038f+.025f*sinf(1.75f*phase),-27.44f-18.65f*hash01(i*86+91)};
      float a=sqr(max(0.f,sinf(phase*.92f)))*.71f;
      s.drop(p,.013f+.031f*k,pool,a,0);
      s.drop(p,.124f+.12f*k,pool,a*.36f,2,.48f);
    }
  }
};
}
