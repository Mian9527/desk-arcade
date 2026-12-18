#pragma once
#include "economy.hpp"
#include "geometry.hpp"

namespace tide::fauna {
// Model length is one metre in local space. The head faces +X; spine motion is
// driven by the swimming phase in the vertex shader, including all appendages.
struct Anatomy {
  const SpeciesInfo& fish;
  int id;
  Form form;
  V back,side,belly,fin;
  float depth,thick;
  bool disk,fast,round,longnose;
  explicit Anatomy(int i):fish(species[i]),id(i),form(fish.form),back(color(fish.back)),side(color(fish.side)),
    belly(color(fish.belly)),fin(color(fish.fin)),depth(fish.tall*.5f),thick(fish.girth*.5f),
    disk(form==Form::Oval||form==Form::Tang||form==Form::Angel||form==Form::Reef),
    fast(form==Form::Runner||form==Form::Bill||form==Form::Tuna||form==Form::Mahi),round(form==Form::Puffer),
    longnose(form==Form::Bill){}
  float width(float u)const{
    float head=1.f-u;
    float shape=powf(max(0.f,sinf(pi*powf(u,round?.65f:disk?.84f:.789f))),round?.56f:fast?.722f:.67f);
    if(form==Form::Mahi)shape=powf(shape,.67f);
    if(form==Form::Grouper)shape=powf(shape,.88f);
    return max(shape*(1-.19f*smooth(.48f,.92f,u)),.14f*(1-head*1.7f));
  }
  float nose()const{return round?.443f:longnose?.394f:.467f;}
  float hip()const{return disk?-.259f:round?-.273f:fast?-.361f:-.312f;}
  float mid(float u)const{
    return depth*((form==Form::Mahi?.16f:.02f)*sinf(u*pi)-(.08f+(disk?.08f:0))*powf(1-u,6)+.04f*sinf(u*5.4f));
  }
  float vertical(float u)const{
    return depth*width(u)*(1-.12f*smooth(.66f,.88f,u))+.009f*smooth(.8f,1.f,u);
  }
  V point(float u,float t)const{
    float y=sinf(t),z=cosf(t);
    float snout=(form==Form::Angel?.044f:form==Form::Grouper?.01f:0)*powf(1-u,12.f);
    return {mix(nose(),hip(),u)+snout,mid(u)+vertical(u)*y,
      max(.00005f,thick*width(u))*(1-.38f*smooth(.58f,.95f,u))*z*(1-.083f*y)};
  }
  V flank(float u,float h,int s)const{
    float a=asinf(clamp(h,-1.f,1.f));return point(u,s==1?a:pi-a);
  }
  V pigment(float u,float h)const{
    V v=mix(side,back,smooth(.08f,.96f,h));
    v=mix(v,belly,smooth(.22f,.87f,-h));
    float gill=.273f-.089f*(h+.18f)*(h+.18f);
    v*=.93f+.07f*smooth(.018f,.048f,fabsf(u-gill));
    if(form==Form::Mahi)v=mix(v,color(0x15846b),.35f*smooth(0,1,u));
    if(form==Form::Puffer)v=mix(v,belly,smooth(.06f,.24f,-h));
    return v;
  }
  void skin(Mesh& m)const{
    size_t a=m.points.size(),b=m.idx.size();
    constexpr int U=62,T=36;
    for(int i=0;i<=U;i++){
      float k=i/float(U),u=1-cosf(k*pi*.5f);
      u=(u*.38f+k*.62f);
      for(int j=0;j<=T;j++){
        float v=j/float(T);
        V p=point(u,v*tau);V c=pigment(u,sinf(v*tau));
        auto q=m.push(p,{},V2{u,v},c,Skin);
        if(i&&j)m.pair(q-T-2,q-T-1,q,q-1);
      }
    }
    // Roll the peduncle into the leading edge of the tail. Share the last
    // ring of the body and taper laterally, preserving the skin's UV seam.
    constexpr int tail=5;
    for(int i=1;i<=tail;i++)for(int j=0;j<=T;j++){
      float f=i/float(tail),v=j/float(T),t=v*tau,h=sinf(t);
      V p=point(1,t);
      float ext=(disk?.042f:fast?.016f:.032f)*(.83f+.37f*h*h);
      p.x-=ext*f;p.z*=1-.995f*f*f;
      p.y+=h*depth*.029f*smooth(0,1,f);
      V c=mix(pigment(1,h),fin,smooth(0,1,f)*.92f);
      auto q=m.push(p,{},V2{1+.036f*f,v},c,Skin);
      if(j)m.pair(q-T-2,q-T-1,q,q-1);
    }
    m.normals(a,b);
    for(int i=0;i<=U+tail;i++){
      size_t l=a+i*(T+1);
      m.points[l].n=m.points[l+T].n=unit(m.points[l].n+m.points[l+T].n);
      if(!i)for(int j=0;j<=T;j++)m.points[l+j].n=X;
    }
  }
  template<class Fn> void membrane(Mesh& m,int ribs,Fn sample,V tint,bool dark=false,float strength=1)const{
    size_t a=m.points.size(),b=m.idx.size();
    const int K=6;
    for(int i=0;i<=ribs;i++){
      float u=i/float(ribs);
      for(int j=0;j<=K;j++){
        float v=j/float(K);V p=sample(u,v);
        V c=mix(tint*.67f,tint*1.09f,sqrtf(v))*(1-.14f*float(i%2));
        if(dark)c=mix(c,color(0x161926),.86f*smooth(.83f,.98f,v));
        u32 q=m.push(p,{},V2{u,v},c*strength,Fin);
        if(i&&j)m.pair(q-K-2,q-K-1,q,q-1);
      }
    }
    m.normals(a,b);
  }
  void caudal(Mesh& m)const{
    bool fork=fast||form==Form::Jack||form==Form::Snapper||form==Form::Oval;
    float h=round?.092f:fast?.16f:.148f;
    if(form==Form::Tuna||form==Form::Bill||form==Form::Jack)h=.208f;
    if(form==Form::Clown)h=.108f;
    membrane(m,34,[&](float u,float v){
      float f=u*2-1,q=fabsf(f);
      float stern=fork?-.383f-.155f*powf(q,1.68f):-.535f+(round||form==Form::Clown?.076f:.019f)*q*q;
      if(form==Form::Bill||form==Form::Tuna)stern=-.413f-.131f*q;
      float x0=hip()+.038f-.03f*q,y0=mid(.98f)+f*.84f*vertical(.986f);
      return V{mix(x0,stern,v),mix(y0,f*h,powf(v,.84f)),.024f*sinf(pi*v)*(1-q*q)};
    },fin,form==Form::Clown||form==Form::Tang||form==Form::Angel);
  }
  void fins(Mesh& m)const{
    bool broad=disk||form==Form::Clown;
    float u0=round?.62f:form==Form::Mahi?.105f:broad?.208f:.267f;
    float u1=round?.84f:form==Form::Mahi?.913f:fast?.73f:.862f;
    for(int sign:{1,-1}){
      bool lower=sign==-1;
      float begin=lower?max(.485f,u0):u0;
      V tint=(id==4||(id==14&&lower))?back:lower?mix(fin,belly,.14f):mix(back,fin,.42f);
      if(form==Form::Mahi)tint=back;
      membrane(m,49,[&](float u,float v){
        float k=mix(begin,u1,u);
        float top=vertical(k);
        float f=powf(max(.001f,sinf(pi*u)),.51f);
        float heave=(.052f+.058f*expf(-sqr((u-.19f)*5)))*f;
        if(broad)heave=(disk?.076f:.054f)*f+.021f*smooth(.43f,.77f,u);
        if(fast)heave=f*(.031f+.098f*expf(-sqr((u-.27f)*7)));
        if(form==Form::Bill||form==Form::Mahi)heave=f*(.058f+.071f*expf(-sqr((u-.18f)*4)));
        if(round)heave=.092f*f;
        heave*=lower?.8f:1;
        if(form==Form::Snapper)heave+=float(int(u*47)%2)*.012f;
        if((id==22||id==14)&&u>.5f)heave+=.121f*expf(-sqr((u-.65f)*10));
        float swept=(broad?.087f:fast?.075f:.059f)*powf(v,.7f)*(.3f+.7f*f);
        return V{mix(nose(),hip(),k)-swept,mid(k)+sign*(top*(.73f+.27f*v)+heave*v),.011f*sinf(v*pi)*sinf(u*4)};
      },tint,broad||form==Form::Grouper,1.04f);
      if(form==Form::Tuna||id==17){
        for(int j=0;j<6;j++){
          V a=point(.72f+j*.037f,sign*pi*.5f);
          m.triangle(a-Y*(sign*.008f),a-X*.038f-Y*(sign*.02f),a-X*.026f+Y*(sign*.019f),fin,Fin);
        }
      }
    }
    for(int s:{-1,1})paired(m,s);
  }
  // A fan of fin rays grows from a curved strip behind the operculum.
  // u follows the root from the leading to the trailing ray; v goes to its tip.
  void paired(Mesh& m,int s)const{
    const bool sweep=fast||form==Form::Jack||form==Form::Oval;
    const bool fan=round||form==Form::Reef||form==Form::Clown||form==Form::Grouper;
    const float span=round?.102f:form==Form::Clown?.127f:form==Form::Tuna?.238f:form==Form::Bill?.216f:
        form==Form::Jack?.193f:form==Form::Runner?.145f:disk?.15f:.163f;
    const float flare=round?.073f:fan?.053f:sweep?.036f:.047f;
    const float cheek=round?.321f:form==Form::Clown?.303f:.296f;
    V tint=mix(side,fin,sweep?.63f:.49f);
    if(id==4)tint=mix(side,back,.36f);
    if(id==14)tint=mix(side,fin,.24f);
    auto pectoral=[&](float u,float v){
      float rootU=cheek+.021f*u-.011f*u*u;
      float rootH=mix(round?.079f:.038f,sweep?-.185f:-.239f,u);
      float arc=sqrtf(max(0.f,1-sqr(2*u-1)));
      float radius=fan?.57f+.44f*arc-.11f*u:sweep?1.f-.772f*powf(u,.72f):.91f+.196f*arc-.53f*u;
      float reach=span*radius*(1-.014f*sqr(sinf(14*pi*u))*v);
      float along=rootU+reach*v/(nose()-hip());
      float endH=fan?mix(.074f,-.57f,u):sweep?mix(.123f,-.415f,u):mix(.094f,-.557f,u);
      if(form==Form::Oval)endH+=.097f*(1-u);
      if(form==Form::Tuna||form==Form::Bill)endH+=.061f*(1-u);
      float h=mix(rootH,endH,v)-(.071f+.042f*u)*sinf(pi*v);
      V p=flank(along,h,s);
      float cup=(.012f+.006f*arc)*sinf(pi*v);
      float relief=flare*v*(.88f+.17f*arc-.15f*u)+cup-.0018f*(1-v);
      p.z+=s*(relief+.00072f*v*cosf(28*pi*u));
      return p;
    };
    auto first=m.points.size();
    membrane(m,42,pectoral,tint,form==Form::Clown||id==20,1.06f);
    for(size_t j=first;j<m.points.size();j++){
      auto& q=m.points[j];q.mat=Pectoral;
      float u=q.uv.x,v=q.uv.y;
      V c=mix(pigment(cheek,-.11f),tint,smooth(0,.35f,v));
      c=mix(c,mix(belly,tint,.58f),.63f*smooth(.25f,.97f,v));
      c*=.81f+.19f*sqrtf(v)+.085f*sqr(cosf(14*pi*u));
      if(form==Form::Clown||id==20)c=mix(c,color(0x251b18),.87f*smooth(.80f,.98f,v));
      else c=mix(c,back,.38f*smooth(.89f,1.f,v));
      q.tint=pack(c);
    }
    // A rearward blade with a broad, seated root under the belly.
    if(round||form==Form::Oval)return;
    first=m.points.size();
    membrane(m,20,[&](float u,float v){
      // A slender fish carries the entire pelvic fin farther back. Moving
      // just its base folds the last rays over the leading edge.
      const bool slender=form==Form::Runner;
      float k=slender?.472f+.072f*u:.349f+.094f*u;
      V p=flank(k,-.915f-.034f*u,s);
      float radius=(fast?.102f:.091f)*(1-.54f*u);
      float down=(disk?.081f:fast?.031f:.052f)*(1-.856f*u);
      V tip=flank(slender?.552f:.455f,-.98f,s)+V{-radius,-down,.027f*s*(1-u)};
      return mix(p,tip,v)+V{-.007f,-.011f,.009f*s}*sinf(pi*v)-Z*(s*.003f*(1-v));
    },mix(fin,belly,.21f),form==Form::Clown);
    for(size_t j=first;j<m.points.size();j++)m.points[j].mat=Pelvic;
  }
  void face(Mesh& m)const{
    V ink=color(0x101c22),iris=color(0xc39645);
    if(id==4||id==14)iris=color(0x56739b);
    if(id==8||id==19)iris=color(0xe58636);
    if(id==0||id==1||id==16||id==22)iris=color(0xc1c7bc);
    for(int s:{-1,1}){
      float u=round?.166f:form==Form::Mahi?.124f:.135f;
      float h=round?.43f:disk?.315f:.286f;
      // Lens and iris follow the curved cheek. No separate floating spheres.
      V center=flank(u,h,s);
      float e=clamp(.171f*depth,.0198f,.0298f);
      if(id==19)e=.041f;
      auto eyePoint=[&](float dx,float dy,float radius){
        float k=clamp(u-dx*e/(nose()-hip()),.032f,.28f);
        float H=clamp((center.y+dy*e-mid(k))/vertical(k),-.96f,.96f);
        auto p=flank(k,H,s);
        p.z+=s*(.0011f+e*(.276f*max(0.f,1-radius*radius)-.042f*smooth(.99f,1.115f,radius)));
        return p;
      };
      auto first=m.points.size(),triangles=m.idx.size();
      constexpr int sectors=32;
      constexpr float rings[]={.001f,.25f,.475f,.567f,.596f,.62f,.747f,.871f,.912f,.935f,1,1.066f,1.12f};
      for(int j=0;j<int(std::size(rings));j++){
        float r=rings[j];
        for(int k=0;k<=sectors;k++){
          float angle=k*tau/sectors,ca=cosf(angle),sa=sinf(angle);
          V p=eyePoint(ca*r,sa*r,r);
          V c=iris*(.98f-.23f*sa+.13f*cosf(13*angle));
          if(r<.59f)c=mix(color(0x020811),color(0x193947),sat(sa*.22f+.16f));
          if(r>.92f)c=mix(ink,pigment(u,h)*.91f,smooth(1,1.125f,r));
          if(r>.6f&&r<.7f)c=mix(c,belly,.34f);
          auto q=m.push(p,{},V2{r,angle},c,Eye);
          if(j&&k)m.pair(q-sectors-2,q-sectors-1,q,q-1);
        }
      }
      m.normals(first,triangles);
      m.ball(eyePoint(.225f,.327f,.397f)+Z*(s*.0005f),.116f*e,color(0xe9fcff),Lamp,8);
      m.ball(eyePoint(-.255f,.4f,.47f),.047f*e,color(0xacc6cc),Lamp,6);
      V nostril=flank(.045f,round?.42f:.23f,s);
      m.ball(nostril,.0047f,back*.5f,Paint,7);
      V last=point(0,0);
      for(int k=0;k<=12;k++){
        float t=k/12.f;
        V q=flank(.0001f+(form==Form::Grouper?.16f:.118f)*t,-.118f-.134f*t-.043f*sinf(pi*t),s)+Z*(.0011f*s);
        if(k)m.cone(last,q,.0023f-.0011f*t,.0022f-.0011f*t,mix(ink,back,.28f),Paint,6,false);
        last=q;
      }
      for(int k=0;k<=28;k++){
        float f=mix(-.77f,.54f,k/28.f),u=.273f-.089f*sqr(f+.18f);
        V q=flank(u,f,s)+Z*(.00085f*s);
        if(k){
          m.rod(last,q,.00181f,mix(back,ink,.45f),Paint,4,false);
          m.rod(last+X*.006f,q+X*.006f,.0023f,mix(belly,side,.57f),Paint,4,false);
        }
        last=q;
      }
    }
    V lip=point(.003f,0);lip.z=0;
    m.oval(lip-Y*.005f-X*.004f,{.010f,.005f,.012f},mix(back,side,.57f),Paint,12,7);
    if(longnose)m.cone(lip,lip+X*.281f+Y*.012f,.019f,.0015f,back,Paint,12);
  }
  void build(Mesh& m)const{skin(m);caudal(m);fins(m);face(m);}
};
inline void specimen(Mesh& m,int id){Anatomy(id).build(m);}
inline Mat pose(V p,V forward,float roll,float scale){
  V x=unit(forward),z=unit(cross(x,Y)),y=unit(cross(z,x));
  return Mat::axes(x*scale,spin(y,x,roll)*scale,spin(z,x,roll)*scale,p);
}
inline void display(Scene& s,int mesh,V p,V face,float scale,float phase,float amplitude,int species,bool shine=false,bool shadow=false,float roll=0){
  s.draw(mesh,pose(p,face,roll,scale),{phase,amplitude,shine?1.f:0.f,species+1.f},shadow,false);
}
} // namespace tide::fauna
