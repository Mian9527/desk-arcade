#pragma once
#include "render.hpp"

namespace tide {
namespace coast {
constexpr V beacon{-14,4.8f,7.3f}, shop{-.9f,1.75f,1.75f},mill{10.7f,3.28f,8.55f},
  museum{12.75f,1.48f,-4.6f}, nursery{-12.25f,.82f,-4.6f};
const V white=color(0xf5ebd6),ivory=color(0xe4dfce),red=color(0xc74224),dark=color(0x233434),
  brass=color(0xc88b42),steel=color(0x839698),teal=color(0x216364),wood=color(0xc0a280),
  oak=color(0x846249),rope=color(0xba9f74),board=color(0xe1cfb5),slate=color(0x425966);
inline float sdist(float x,float z,V origin){return dist2(x-origin.x,z-origin.z);}
inline float edgeAt(float x,float z){
  float v=dist2(x/26,(z-1.7f)/18);
  return v+(fbm(x*.105f,z*.105f,4)-.5f)*.17f+sinf(x*.32f+z*.52f)*.027f;
}
inline float pondRadius(float x,float z){
  return dist2((x-nursery.x)/5.55f,(z-nursery.z)/3.5f)+.05f*sinf(x*1.1f+z*.55f);
}
inline float landHeight(float x,float z){
  float q=edgeAt(x,z);
  float fall=smooth(1.17f,.69f,q);
  float coarse=fbm(x*.19f,z*.19f);
  float h=mix(-.92f,1.84f,fall)+(coarse-.5f)*.69f;
  h+=3.7f*smooth(11,1,sdist(x,z,beacon))*(.8f+.35f*coarse);
  h+=2.1f*smooth(10,.3f,sdist(x,z,mill));
  h+=2.15f*smooth(10,.9f,sdist(x,z,{-2,0,12.8f}))*coarse;
  h+=.38f*(fbm(x*.34f,z*.34f,3)-.5f);
  auto level=[&](V pos,float radius){
    float d=sdist(x,z,pos);
    h=mix(h,pos.y-.2f+coarse*.07f,smooth(radius+2.2f,radius-.13f,d));
  };
  level(shop,5.5f);level(beacon,2.7f);level(mill,3.5f);level(museum,5.55f);
  float a=pondRadius(x,z);
  if(a<1.33f)h=mix(h,.43f+.24f*coarse,smooth(1.32f,.96f,a));
  return mix(h,-9.f,smooth(1.025f,1.15f,q));
}
inline float depthFloor(float x,float z){
  float e=edgeAt(x,z);
  float d=.63f+smooth(1.05f,3.32f,e)*5.2f;
  float h=-d+.83f*(fbm(x*.17f,z*.13f)-.52f);
  h+=.41f*sinf(x*1.7f+z*.38f)*smooth(1.28f,2,e);
  return h;
}
inline float pathDistance(float x,float z){
  V p{x,0,z};
  auto distTo=[&](V a,V b){
    V d=(b-a).withY(0);a.y=0;
    return dist(p,a+d*sat(dot(p-a,d)/dot(d,d)));
  };
  V hub{-.38f,0,-6.05f},bend{.57f,0,-9.8f};
  float d=min(distTo({0,0,-14.4f},bend),distTo(bend,hub));
  d=min(d,distTo(hub,{-.85f,0,1.f}));
  d=min(d,distTo({-7.1f,0,-5.15f},hub));
  d=min(d,distTo(hub,{5.1f,0,-8.6f}));d=min(d,distTo({5.1f,0,-8.6f},{12.8f,0,-9.35f}));
  d=min(d,distTo({12.8f,0,-9.35f},museum));
  d=min(d,distTo(hub,{5.25f,0,-1.34f}));
  d=min(d,distTo({5.25f,0,-1.34f},{6.48f,0,3.65f}));d=min(d,distTo({6.48f,0,3.65f},mill));
  d=min(d,distTo({-6.8f,0,-5.15f},{-8.45f,0,.75f}));
  d=min(d,distTo({-8.45f,0,.75f},beacon));
  return d;
}
inline void ground(Mesh& m){
  auto grid=[&](int a,int b,float w,float h,float z0,bool floor){
    size_t v=m.points.size(),indices=m.idx.size();
    for(int j=0;j<=b;j++)for(int i=0;i<=a;i++){
      float x=(float(i)/a-.5f)*w,z=(float(j)/b-.5f)*h+z0;
      float y=floor?depthFloor(x,z):landHeight(x,z);
      float grass=floor?0:smooth(.12f,1.47f,y)*smooth(.64f,1.45f,pathDistance(x,z));
      float blend=floor?0:sat(grass*.94f+.41f*(noise(x*.75f,z*.75f)-.45f));
      float ao=floor?.95f:(.92f+.08f*noise(x,z));
      if(!floor){
        float shade=min(min(sdist(x,z,museum)-4.8f,sdist(x,z,mill)-2.2f),sdist(x,z,beacon)-1.7f);
        shade=min(shade,max(fabsf(x-shop.x)-4.38f,fabsf(z-shop.z)-3.31f));
        ao*=mix(.53f,1.f,smooth(-.12f,.81f,shade));
      }
      u32 n=m.push({x,y,z},{},{x*.22f,z*.22f},{blend,1,1},Sand,ao);
      if(i&&j) m.pair(n-a-2,n-1,n,n-a-1);
    }
    m.normals(v,indices);
  };
  if(m.simplified){grid(52,40,177,170,-4,true);grid(132,98,65,46,1.7f,false);}
  else{grid(90,78,177,170,-4,true);grid(222,164,65,46,1.7f,false);}
}
inline void stone(Mesh& m,V p,V size,V tint,Rand& rng,int ns=9,int nl=6,int mat=Stone){
  if(m.simplified){ns=max(5,ns-3);nl=max(3,nl-2);}
  size_t first=m.points.size(),idx=m.idx.size();
  float rot=rng(0,pi),seed=rng(0,145);
  V offset={rng(-.4,.4),0,rng(-.45,.45)};
  for(int v=0;v<=nl;v++){
    float t=pi*v/nl;
    for(int u=0;u<=ns;u++){
      float a=tau*(u%ns)/ns;
      V n=dir(a)*sinf(t)+Y*cosf(t);
      auto shape=[](float a){return copysignf(powf(fabsf(a),.72f),a);};
      V q{shape(n.x),shape(n.y),shape(n.z)};
      float d=fbm(2*n.x+n.y+seed,n.z*2.1f+n.y*1.51f+seed,3);
      q=(q*(.81f+.48f*d)+offset*n.y)*size;
      V pos=p+yaw(q,rot);
      float ao=mix(.49f,1.f,smooth(-.69f,.39f,n.y));
      u32 i=m.push(pos,{}, {u*1.f/ns*max(.85f,size.x*1.425f),v*1.f/nl*max(.53f,size.y*.78f)},tint*(.82f+d*.36f),mat,ao);
      if(v&&u)m.pair(i-ns-2,i-ns-1,i,i-1);
    }
  }
  m.normals(first,idx);
}
inline void rocks(Mesh& m){
  Rand r(713);
  for(int j=0;j<290;j++){
    float a=r(0,tau),k=r(.888f,1.08f);V p{26*k*cosf(a),0,1.7f+18*k*sinf(a)};
    if(p.z<-5&&abs(p.x)<6)continue;
    float size=r(.17f,1.56f)*(.5f+.6f*sinf(3*a+1)*sinf(3*a+1));
    if(p.z>1)size*=1.38f;
    p.y=max(-.68f,landHeight(p.x,p.z))-.18f*size;
    stone(m,p,{size,size*r(.55f,1.32f),size*r(.8f,1.73f)},color(0xbeb5a8)*r(.66f,1.18f),r,8,5);
  }
  for(int i=0;i<240;i++){
    V p={r(-30,30),0,r(-24,22)};float h=landHeight(p.x,p.z);
    if(h<.17f||pathDistance(p.x,p.z)<1.47f||pondRadius(p.x,p.z)<1.1f)continue;
    float size=r(.08f,.48f);stone(m,p.withY(h),{size,size*.83f,size*1.29f},color(0xcec6ba)*r(.61,1.12),r,6,4);
  }
  for(auto [x,z,s]:array<V,8>{{{-18,-36,1.4f},{28,-39,1.9f},{-42,-12,2.4f},{-13,-50,.4f},{15,-50,.45f},{36,23,2.2f},{-28,32,1.03f},{13,31,.5f}}}){
    for(int i=0;i<17;i++){
      float a=r(0,tau);V p=V{x,0,z}+dir(a)*r(0,3.8f*s);
      float k=r(.7f,2.7f)*s;
      stone(m,p.withY(k*-.63f),{k,k*r(.92f,1.72f),k*r(.71,1.8)},color(0xaaa6a0)*r(.69,1.15),r,10,7);
    }
  }
}
inline void palms(Mesh& m,V p,float h,float phase,Rand& r){
  V lean=dir(phase)*r(.14f,.34f);float rad=h*.025f;
  V last=p;
  for(int i=1;i<=12;i++){
    float t=float(i)/12;
    V a=p+Y*(t*h)+lean*(h*(t*.8f+.26f*sinf(t*3.4f)));
    float width=(1-.34f*t+.15f*sinf(7*t))*rad;
    m.cone(last,a,width*1.08f,width,color(0xe2c7a9),Bark,9,false,.75f);
    last=a;
  }
  V top=last;
  for(int i=0;i<17;i++){
    float k=(i+.1f)/17,angle=phase+i*2.39996f;
    float length=h*r(.31f,.54f)*(1.f-k*.35f);
    float elevation=.11f+k*1.16f;
    V forward=dir(angle),right=cross(Y,forward);
    V c=mix(color(0x566229),color(0x86ae34),k)*r(.66f,1.18f);
    auto trunk=[&](float t){return top+forward*(length*t*cosf(elevation*.7f))+Y*(length*t*(sinf(elevation)-t*.68f));};
    V prev=top;
    for(int j=1;j<=6;j++){
      V b=trunk(j/6.f);
      m.cone(prev,b,length*(.011f-.0016f*j),length*(.01f-.0016f*j),color(0x9a9a47),Paint,4,false);
      prev=b;
    }
    // Each pinna is a tapered strip folded along a separate midrib.
    int blades=m.simplified?7:h>5?14:10;
    for(int side:{-1,1})for(int j=0;j<blades;j++){
      float u=.055f+.93f*j/blades;
      float breadth=length*(.056f+.168f*sinf(u*pi))*r(.75f,1.13f);
      V root=trunk(u);
      V tip=root+(right*(side*breadth*.69f)+forward*breadth*.92f)-Y*(breadth*(.33f+u*.79f+r(0,.34f)));
      V mid=(root+tip)*.5f+Y*breadth*.19f;
      V color1=c*r(.76f,1.2f);
      V wide=forward*(length*.034f)-right*(side*breadth*.078f);
      V norm=unit(Y+right*(side*(.3f+u))+(tip-root)*.18f);
      u32 l=m.push(root-wide*.91f,norm,{0,.08f},color1*.62f,Frond);
      m.push(root+wide*.91f,norm,{1,.08f},color1*.72f,Frond);
      m.push(mid+wide*.71f,norm,{1,.56f},color1,Frond);
      m.push(mid-wide*.71f,norm,{0,.56f},color1,Frond);
      m.push(tip,norm,{.5f,1},color1*1.17f,Frond);m.pair(l,l+1,l+2,l+3);m.tri(l+3,l+2,l+4);
    }
  }
  for(int j=0;j<6;j++)m.oval(top+dir(j*2.4f)*rad*1.32f-Y*rad*r(.1f,2),{rad*.89f,rad*1.26f,rad*.95f},color(0x705020),Paint,7,5);
}
inline void plant(Mesh& m,V p,float h,V col,Rand& rng,int count,int mat=Tuft){
  for(int j=0;j<count;j++){
    float a=2.4f*j+rng(-.23,.23);
    V u=dir(a),v=cross(Y,u);float l=h*rng(.48,1.23);
    V base=p+u*(rng(0,.23)*h),q=base+Y*l+u*rng(.27,1.16)*h;
    V mid=mix(base,q,.42f)+Y*(h*.21f);
    V c=col*rng(.65f,1.25f);
    float d=h*(mat==Tuft?rng(.049,.17):rng(.05,.13));
    V n=unit(u+Y*rng(.02,1.4));
    u32 i=m.push(base,n,{0,0},c*.51f,mat,.74f);
    m.push(mid+v*d,n,{1,.57f},c,mat);m.push(mid+u*d*.42f,n,{.5f,.64f},c*1.27f,mat);
    m.push(mid-v*d,n,{0,.57f},c*.9f,mat);m.push(q,n,{.5f,1},c*1.32f,mat);
    m.pair(i,i+1,i+4,i+2);m.pair(i,i+2,i+4,i+3);
  }
}
inline bool plantable(float x,float z){
  return sdist(x,z,shop)>6.25f&&sdist(x,z,museum)>5.98f&&sdist(x,z,beacon)>2.4f&&sdist(x,z,mill)>4.3f&&
    pathDistance(x,z)>1.28f&&pondRadius(x,z)>1.15f&&landHeight(x,z)>.44f;
}
inline void greenery(Mesh& m){
  Rand r(8427);
  for(auto [x,h,z]:vector<V>{{-21,8.4,-2},{-20,6.5,-3},{-9,6.6,3.8},{-5,8,6},{-4,7.4,8},{4.4,6.1,8.5},{17.7,6.4,4},{17.4,9.2,8.2},{20,7,1.5},{21.3,6,0},{-6.25,5,-10.1},{7.4,6.8,-4},{24,6,2},{-20,5.7,7},{2,9.6,13},{1,7,14},{-8.4,5,11.7},{-18,5.6,8.2},{15.3,7.6,10.5},{-18.85,6.8,-6.86}}){
    float y=landHeight(x,z);
    if(y>.05f)palms(m,{x,y-.24f,z},h,r(0,tau),r);
  }
  for(int j=0;j<(m.simplified?850:2060);j++){
    float x=r(-25,25),z=r(-15,19);if(!plantable(x,z))continue;
    V p{x,landHeight(x,z)-.07f,z};
    float big=noise(x*.61f,z*.61f);
    float h=big*big*r(.36f,1.53f)+.2f;
    V c=mix(color(0x375e21),color(0x709632),r());
    if(z<-7&&abs(x)<6)h*=.5f;
    plant(m,p,h,c,r,h>.6f?15:8);
    if(r()<.081f&&h>.57f){
      for(int k=0;k<4;k++)m.ball(p+dir(k*2.3f)*(h*.27f)+Y*h*r(.65,1.12),h*.084f,k%2?color(0xd55231):color(0xe7a538),Paint,5);
    }
  }
  for(int i=0;i<(m.simplified?1550:5300);i++){
    V p={r(-25,25),0,r(-17,18)};
    if(!plantable(p.x,p.z))continue;
    p.y=landHeight(p.x,p.z);
    V baseCol=mix(color(0x717a32),color(0xacc252),r())*.76f;
    for(int j=0;j<5;j++){
      V root=p+r(.01f,.16f)*dir(j*2.4f),w=dir(j*2.4f)*.023f;
      V tip=root+Y*r(.077f,.39f)+X*r(-.08f,.12f);
      u32 l=m.push(root-w,Y,{0,0},baseCol*.44f,Tuft);
      m.push(root+w,Y,{1,0},baseCol*.54f,Tuft);m.push(tip,unit(Y+X),{.5f,1},baseCol*1.25f,Tuft);m.tri(l,l+1,l+2);
    }
  }
}
template<class Flush> inline void summits(Mesh& m,Flush flush){
  Rand r(920);
  for(int i=0;i<19;i++){
    float angle=tau*i/19+.08f;
    // Channel openings between the distant capes.
    if(i==15||i==6||i==18)continue;
    V mid=dir(angle)*r(177,237);float s=r(32,57);
    float h=r(12,29);if(i==14||i==16||i==13)h*=.46f;
    int nx=m.simplified?20:36,nz=nx;
    auto start=m.points.size(),index=m.idx.size();
    for(int j=0;j<=nz;j++)for(int k=0;k<=nx;k++){
      float x=k*2.f/nx-1,z=j*2.f/nz-1;
      V p=mid+V{x*s,0,z*s};
      float f=fbm(p.x*.047f,p.z*.047f);
      p.y=h*(1-dist2(x,z))*(.29f+1.27f*f+.63f*(fbm(p.x*.139f+13,p.z*.198f)-.4f))-h*.13f;
      p.y+=h*.23f*(fbm(p.x*.34f,p.z*.34f)-.52f)*smooth(.17f,4.f,p.y);
      V shade=mix(color(0x284431),color(0x70974c),f);
      if(p.y<3.4f)shade=mix(color(0x918776),shade,smooth(.7f,3.4f,p.y));
      u32 n=m.push(p,{}, {x*s/10,z*s/10},shade,18);
      if(j&&k)m.pair(n-nx-2,n-1,n,n-nx-1);
    }
    m.normals(start,index);
    flush(mid,s*1.48f);
  }
  for(auto pos:vector<V>{{-64,0,-83},{66,0,-79},{-89,0,26},{57,0,82},{-56,0,111}}){
    float size=r(17,26);float yMax=r(6.f,14.f);
    auto height=[&](V p){
      float h=(1-dist(p,pos)/size)*yMax*1.33f;
      return h*(.45f+fbm(p.x*.097f,p.z*.109f)*1.13f)-1.35f;
    };
    int n=37;size_t start=m.points.size(),indices=m.idx.size();
    for(int j=0;j<=n;j++)for(int k=0;k<=n;k++){
      V p=pos+V{k*2.f/n-1,0,j*2.f/n-1}*size;
      p.y=height(p);u32 l=m.push(p,Y,{p.x,p.z},color(0x465934),Hill);
      if(k&&j)m.pair(l-n-2,l-1,l,l-n-1);
    }
    m.normals(start,indices);
    for(int i=0;i<(m.simplified?62:203);i++){
      V p=pos+dir(i*2.39996f)*r(.1f,size);
      float y=height(p),w=r(.8f,2.65f);
      if(y<2)stone(m,p.withY(y-.11f),{w,w*r(.75f,1.52f),w*.89f},color(0x928575),r,7,4);
      else stone(m,p.withY(y+.24f),{w,w*r(.48f,1.22f),w*.82f},color(0x3d641f)*r(.66f,1.17f),r,7,4,Hill);
    }
    for(int j=0;j<(m.simplified?3:9);j++){
      V p=pos+dir(j*tau/9)*r(.48f,.76f)*size;
      palms(m,p.withY(height(p)-.32f),r(4.6f,8.65f),j*2.27f,r);
    }
    flush(pos,size*1.48f);
  }
}
inline void fishPond(Mesh& m){
  Rand r(1567);V s=nursery;
  V old;
  for(int i=0;i<=85;i++){
    float a=tau*i/85;V p=s+V{5.6f*cosf(a),0,3.53f*sinf(a)}*(1+.04f*sinf(5*a));
    if(i)m.triangle(s,old,p,color(0x91d9db),Pond);
    old=p;float w=r(.38f,.8f);
    stone(m,p+Y*.19f,{w,r(.35,.77),w},color(0xaa9985)*r(.87,1.18),r,7,5);
    if(r()<.71f)plant(m,p-Y*.1f,r(.42f,.93f),color(0x92a541),r,9);
  }
  for(int i=0;i<23;i++){
    float a=r(0,tau);V p=s+V{cosf(a)*4.63f,.033f,sinf(a)*2.74f};
    for(int j=0;j<4;j++){
      V loc=p+dir(j*1.4f)*r(.15f,.4f);
      float w=r(.09f,.21f);
      m.oval(loc,{w,.016f,w},color(0x689239),Paint,8,4);
      if(j==1)m.oval(loc+Y*.04f,{.07f,.083f,.07f},color(0xf69897),Paint,6,5);
    }
  }
  for(int i=0;i<15;i++)m.box(s+V{5.22f-i*.235f,.58f,0},{.224f,.12f,2.25f},wood,Deck);
  for(int k:{-1,1})for(int j=0;j<3;j++){
    V p=s+V{2.f+j*1.37f,.38f,k*1.01f};m.rod(p-Y,p+Y*.95f,.103f,wood,Timber,7);
    if(j)m.cord(p+Y*.85f,p+Y*.85f-X*1.37f,.21f,.035f,rope);
  }
}
} // namespace coast
} // namespace tide
