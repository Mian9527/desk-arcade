#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cfloat>
#include <string>
#include <utility>
#include <vector>
#include <limits>
#include <stdexcept>
#include <cstdio>
#include <cstring>
#include <cwchar>
#include <cstdlib>
#include <functional>
#include <iterator>
#include "bridge.hpp"

namespace tide {
using std::vector;
using std::wstring;
using std::array;
using std::min;
using std::max;
using std::clamp;
using u32=uint32_t;
using i64=int64_t;
constexpr float pi=3.14159265359f, tau=pi*2;
inline float rad(float deg){return deg*(pi/180.f);}
template<typename T> T mix(T a,T b,float u){return a+(b-a)*u;}
inline float sat(float a){return clamp(a,0.f,1.f);}
inline float sqr(float a){return a*a;}
inline float smooth(float a,float b,float x){auto t=sat((x-a)/(b-a));return t*t*(3-2*t);}
inline float wrap(float a){return atan2f(sinf(a),cosf(a));}
inline float approach(float val,float to,float k,float dt){return mix(val,to,1-expf(-dt*k));}
struct V2 {
  float x=0,y=0;
  V2 operator*(float n)const{return {x*n,y*n};}
  V2 operator+(V2 b)const{return {x+b.x,y+b.y};}
  V2 operator-(V2 b)const{return {x-b.x,y-b.y};}
};
struct V {
  float x=0,y=0,z=0;
  constexpr V()=default;
  constexpr V(float X,float Y,float Z):x(X),y(Y),z(Z){}
  V operator-()const{return {-x,-y,-z};}
  V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
  V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
  V operator*(float n)const{return {x*n,y*n,z*n};}
  V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
  V operator/(float n)const{return {x/n,y/n,z/n};}
  V& operator+=(V b){x+=b.x;y+=b.y;z+=b.z;return *this;}
  V& operator-=(V b){x-=b.x;y-=b.y;z-=b.z;return *this;}
  V& operator*=(float m){x*=m;y*=m;z*=m;return *this;}
  V withY(float t)const{return {x,t,z};}
};
const V X{1,0,0},Y{0,1,0},Z{0,0,1},one{1,1,1};
inline V operator*(float n,V v){return v*n;}
inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
inline V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
inline float len(V a){return sqrtf(dot(a,a));}
inline float dist(V a,V b){return len(a-b);}
inline float dist2(float x,float z){return sqrtf(x*x+z*z);}
inline V unit(V a){return a*(1.f/sqrtf(max(dot(a,a),1.e-15f)));}
inline V dir(float a){return {cosf(a),0,sinf(a)};}
inline V yaw(V p,float a){float c=cosf(a),s=sinf(a);return {p.x*c-p.z*s,p.y,p.x*s+p.z*c};}
inline V spin(V a,V axis,float r){float c=cosf(r);return a*c+cross(axis,a)*sinf(r)+axis*(dot(axis,a)*(1-c));}
struct F4 {
  float x=0,y=0,z=0,w=0;
  constexpr F4()=default;
  constexpr F4(float X,float Y,float Z,float W=0):x(X),y(Y),z(Z),w(W){}
  constexpr F4(V v,float W=0):x(v.x),y(v.y),z(v.z),w(W){}
};
struct Mat {
  float m[4][4]{};
  static Mat axes(V a=X,V b=Y,V c=Z,V pos={}){
    return {{{a.x,a.y,a.z,0},{b.x,b.y,b.z,0},{c.x,c.y,c.z,0},{pos.x,pos.y,pos.z,1}}};
  }
  static Mat at(V pos,float yawAngle=0,float scale=1){
    V right=dir(yawAngle);return axes(right*scale,Y*scale,cross(right,Y)*scale,pos);
  }
  Mat operator*(const Mat& b)const{
    Mat a;for(int i=0;i<4;i++)for(int j=0;j<4;j++)for(int k=0;k<4;k++)a.m[i][j]+=m[i][k]*b.m[k][j];return a;
  }
  F4 apply(V p,float w=1)const{
    auto p1=[&](int k){return p.x*m[0][k]+p.y*m[1][k]+p.z*m[2][k]+w*m[3][k];};
    return {p1(0),p1(1),p1(2),p1(3)};
  }
};
struct Camera {
  V eye,forward,right,up;
  float sy=0,sx=0,zn=.04f,zf=520;
  Mat vp;
  void look(V from,V target,float angle,float aspect,float nearPlane=.04f,V vert=Y,float ortho=0){
    zn=nearPlane;eye=from;forward=unit(target-from);right=unit(cross(vert,forward));up=cross(forward,right);
    Mat v={{{right.x,up.x,forward.x,0},{right.y,up.y,forward.y,0},{right.z,up.z,forward.z,0},
      {-dot(eye,right),-dot(eye,up),-dot(eye,forward),1}}};
    sy=ortho?ortho*.5f:tanf(rad(angle)*.5f);sx=sy*aspect;
    Mat p={};p.m[0][0]=1/sx;p.m[1][1]=1/sy;
    p.m[2][2]=(ortho?1:zf)/(zf-zn);p.m[2][3]=ortho?0:1;
    p.m[3][2]=-zn*p.m[2][2];p.m[3][3]=ortho?1:0;vp=v*p;
  }
  V project(V p,float w,float h)const{
    F4 q=vp.apply(p);if(q.w<=0)return {-10000,-10000,0};
    return {(q.x/q.w*.5f+.5f)*w,(.5f-q.y/q.w*.5f)*h,q.w};
  }
  V ray(float x,float y,float w,float h)const{return unit(forward+right*((x*2/w-1)*sx)+up*((1-y*2/h)*sy));}
};
inline u32 hash32(u32 x){
  x=((x>>16)^x)*0x7feb352du;x=((x>>15)^x)*0x846ca68bu;return (x>>16)^x;
}
inline float hash01(u32 x){return float(hash32(x)>>8)*(1.f/16777216.f);}
struct Rand {
  u32 state;
  explicit Rand(u32 seed=75371):state(seed){}
  float operator()(){state+=0x9e3779b9;return hash01(state);}
  float operator()(float lo,float hi){return mix(lo,hi,(*this)());}
  int index(int n){return int((*this)()*n)%n;}
  int sign(){return (*this)()>.5f?1:-1;}
};
inline float noise(float x,float z){
  int i=int(floorf(x)),j=int(floorf(z));
  float u=smooth(0,1,x-i),v=smooth(0,1,z-j);
  auto h=[](int a,int b){return hash01(u32(a)*331u+u32(b)*90301u);};
  return mix(mix(h(i,j),h(i+1,j),u),mix(h(i,j+1),h(i+1,j+1),u),v);
}
inline float fbm(float x,float z,int octaves=5){
  float h=0,amp=.5f;for(int i=0;i<octaves;i++){
    h+=noise(x,z)*amp;float q=x;
    x=x*1.8f+z*.94f+19;z=z*1.8f-q*.94f-30;amp*=.5f;
  }return h;
}
inline V color(u32 c){return {float(c>>16&255)/255,float(c>>8&255)/255,float(c&255)/255};}
inline u32 pack(V c,float a=1){auto f=[](float x){return u32(sat(x)*255+.5f);};return f(c.x)|(f(c.y)<<8)|(f(c.z)<<16)|(f(a)<<24);}
inline wstring ascii(const char* s){wstring v;while(*s)v.push_back(*s++);return v;}
inline wstring str(int x){char b[32];snprintf(b,sizeof b,"%d",x);return ascii(b);}
inline wstring fixed(float x,int n=1){char b[48];snprintf(b,sizeof b,"%.*f",n,x);return ascii(b);}
inline wstring kg(int gram){return gram<1000?str(gram)+L" g":fixed(gram*.001f,2)+L" kg";}
inline int integer(float n){return int(lroundf(n));}
} // namespace tide
