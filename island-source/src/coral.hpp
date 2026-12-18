#pragma once
#include "habitat.hpp"
#include "fauna.hpp"

namespace tide::reef {
using coast::stone;
inline V tint(int i){
  constexpr u32 table[]={0xf67055,0xc9566f,0xd49956,0x9c74bd,0xc0643e,0xebb367,0x70a590,0x879688};
  return color(table[i%8]);
}
inline void horn(Mesh& m,V p,V ray,float r,V c,Rand& rng,int depth){
  V a=p+ray;
  V tip=depth==0?mix(c,one,.55f):c;
  m.cone(p,a,r,r*(depth?.78f:.52f),c,Paint,6,false);
  if(depth==0){
    m.ball(a,.66f*r,tip,Paint,6);return;
  }
  int count=depth==4?3:2;
  for(int i=0;i<count;i++){
    V turn=i==0?ray+Y*.28f:dir(rng(0,tau))*(i==1?.68f:1.33f)+Y*rng(.31f,.99f);
    V d=unit(turn)*len(ray)*rng(.63f,1.05f);
    horn(m,mix(p,a,rng(.57f,1.f)),d,r*.72f,c*rng(.95f,1.16f),rng,depth-1);
  }
}
inline void fan(Mesh& m,V p,float a,float l,V c,Rand& rng,int levels){
  V q=p+V{sinf(a),cosf(a),rng(-.13f,.17f)}*l;
  m.cone(p,q,.054f*l,.038f*l,c,Paint,5,false);
  if(!levels)return;
  for(int i:{-1,1})fan(m,q,.854f*a+i*rng(.16f,.75f),l*rng(.68f,.887f),c*1.062f,rng,levels-1);
}
inline void flutes(Mesh& m,V p,float unitSize,V tint,Rand& r){
  for(int j=0;j<8;j++){
    V a=p+dir(j*2.39f)*unitSize*r(.02f,.32f);
    float h=unitSize*r(.28f,1.f),radius=r(.045f,.107f)*unitSize;
    V n=unit(Y+(a-p)*1.24f);
    V b=a+n*h;
    m.cone(a,b,radius*.62f,radius,tint*r(.79f,1.04f),Reef,11,false,.7f);
    m.cone(b,b-n*radius*.6f,radius,radius*.46f,tint*.41f,Paint,11,false);
    m.rod(b-n*radius*.65f,b-n*radius*.61f,radius*.54f,tint*.13f,Paint,10);
    m.circle(b,n,radius*.938f,radius*.118f,tint*1.27f,Paint,13,4);
  }
}
inline void lettuce(Mesh& m,V p,float r,V tint,Rand& rand){
  for(int i=0;i<4;i++){
    float amp=r*rand(.37f,1.1f);
    V q=p+dir(i*2.4f)*(i==3?0:r*.4f)+Y*(i*r*.228f);
    float phase=rand(0,6.3f);
    for(int j=0;j<=4;j++)for(int a=0;a<=29;a++){
      float u=j*.25f,w=a*tau/29;
      float d=amp*u*(.89f+.09f*sinf(5*w+phase)+.054f*sinf(w*11));
      V x=q+dir(w)*d+Y*(.31f*u*u+.052f*sinf(8*w+phase)*u)*amp;
      V n=unit(Y-dir(w)*(.6f*u)+dir(w+1.57f)*(.31f*cosf(8*w+phase)));
      V c=tint*(.72f+.29f*u);
      auto k=m.push(x,n,{x.x,x.z},j==4?mix(c,one,.41f):c,Reef,.52f+.48f*u);
      if(a&&j)m.pair(k-31,k-30,k,k-1);
    }
  }
}
inline float bed(float x,float z){
  float rock=smooth(1.13f,4.2f,z)+smooth(2.99f,5.85f,fabsf(x));
  return -.16f+.143f*fbm(x,z)+.066f*sinf(2*x+z)+rock*1.87f*fbm(2*x+43,1.6f*z);
}
inline void scenery(Mesh& m){
  Rand r(41405);
  int Xn=94,Zn=74;
  for(int j=0;j<=Zn;j++)for(int i=0;i<=Xn;i++){
    float x=(i-Xn*.5f)*.227f,z=-5+j*.22f,y=bed(x,z);
    V n=unit({y-bed(x+.15f,z),.15f,y-bed(x,z+.15f)});
    float shade=.53f+.4f*noise(x*.69f,z*.69f);
    u32 q=m.push({x,y,z},n,{x*.338f,z*.338f},{0,0,0},Sand,shade);
    if(i&&j)m.pair(q-Xn-2,q-Xn-1,q,q-1);
  }
  for(int i=0;i<(m.simplified?281:1080);i++){
    float x=r(-5,5),z=r(-4,3),k=r(.007f,.061f);
    stone(m,{x,bed(x,z),z},{k,k*.64f,k*.84f},color(0xb9af93)*r(.53f,1.21f),r,5,3,Reef);
  }
  for(int i=0;i<(m.simplified?75:132);i++){
    float x=r(-15,15),z=r(8.8f,19);
    float size=r(.61f,2.67f)*(.56f+.64f*smooth(1.66f,8.6f,fabsf(x)));
    stone(m,{x,0,z},{size,size*r(.69f,1.52f),size*1.3f},color(0x718387)*r(.4f,.89f),r,10,8,Reef);
  }
  for(int s:{-1,1}){
    for(int i=0;i<(m.simplified?21:42);i++){
      V a={s*r(4.4f,8.44f),0,r(-2.4f,6.2f)};
      a.y=bed(a.x,a.z)-.05f;
      float h=r(.18f,1.11f)*(.71f+smooth(-1.43f,4.f,a.z));
      stone(m,a,{h*.78f,h,h*1.11f},color(0x778784)*r(.71f,1.07f),r,12,8,Reef);
      if(i%3==0)lettuce(m,a+Y*h*.83f,h*.5f,tint(r.index(7))*.78f,r);
      if(i%4==0)horn(m,a+Y*h*.61f,Y*h*.37f,h*.04f,tint(r.index(7)),r,4);
    }
    for(int j=0;j<22;j++){
      float z=r(-2.41f,4.f);
      float x=s*r(3.18f,4.4f)*(.894f+.11f*z);
      float h=r(.34f,1.57f);
      V p={x,bed(x,z)-.036f,z};
      coast::plant(m,p,h,color(j%2?0x478764:0x7ca34c),r,10,Kelp);
    }
  }
  for(int i=0;i<(m.simplified?51:107);i++){
    float z=r(2.46f,6.59f),x=r(-6.9f,6.9f);
    V p={x,bed(x,z)-.22f,z};
    float h=r(.29f,1.08f)*(.51f+.53f*smooth(1.f,5.6f,fabsf(x)));
    stone(m,p,{1.51f*h,h,1.21f*h},color(0x8c9482)*r(.53f,1.13f),r,8,5,Reef);
    p.y+=h*.83f;
    V c=tint(r.index(8))*r(.55f,1.01f);
    if(i%4==0)lettuce(m,p,h*.62f,c,r);
    else if(i%4==1)flutes(m,p,h*.85f,c,r);
    else if(i%4==2)horn(m,p,Y*h*.36f,.056f*h,c,r,4);
    else coast::plant(m,p,h*.97f,color(0x547555),r,12,Kelp);
  }
  for(int s:{-1,1}){
    for(int j=0;j<(m.simplified?15:27);j++){
      float x=s*r(2.4f,4.2f),z=r(-2.4f,-.24f);float h=r(.21f,.58f);
      V p={x,bed(x,z)-.1f,z};
      stone(m,p,{h*1.2f,h,h*1.32f},color(0x85866e)*r(.54f,1.f),r,8,6,Reef);
      V c=tint(r.index(5));
      if(j%3==0)lettuce(m,p+Y*h*.51f,h*.61f,c,r);
      if(j%3==1)flutes(m,p+Y*h*.59f,h*1.17f,c,r);
      if(j%3==2)horn(m,p+Y*h*.55f,Y*h*.53f,.047f*h,c,r,4);
    }
    for(int j=0;j<6;j++)fan(m,{s*r(3.01f,3.79f),r(.21f,.69f),r(-1.36f,.22f)},-s*r(.36f,.69f),r(.22f,.58f),color(j%2?0xb94327:0x90353e),r,7);
  }
  // Underside of the water surface.
  m.quad({-21,5.91f,-10},{21,5.91f,-10},{21,5.91f,21},{-21,5.91f,21},one,25);
}
struct Swimmer {
  int uid=0,id=0,shine=0;
  float scale=1,yaw=0,pitch=0,roll=0,speed=0,beat=0,seed=0,amplitude=0;
  V pos,heading=X;
};
struct School {
  vector<Swimmer> group;
  int selected=0;
  bool follow=false,quiet=false,orbit=false;
  float feedTime=0,zoom=0,tilt=0,bearing=0,focus=0,clock=0;
  V meal,anchor{0,2.27f,0},focusTarget{0,2.27f,0};
  Swimmer* get(int uid){for(auto& b:group)if(b.uid==uid)return &b;return nullptr;}
  V2 pan{};
  void resetView(){selected=0;follow=quiet=orbit=false;zoom=tilt=bearing=focus=0;anchor=focusTarget={0,2.27f,0};pan={};}
  void drag(float dx,float dy,float h){
    pan.x=clamp(pan.x+dx/h,-.36f,.36f);
    pan.y=clamp(pan.y+dy/h,-.24f,.24f);
  }
  void add(const Fish& f){
    int i=int(group.size());float seed=hash01(f.uid*13413u);
    Swimmer b;b.uid=f.uid;b.id=f.id;b.shine=f.shine;b.seed=seed*tau;
    float length=.93f+.18f*f.age+.034f*float(logf(1+f.grams*.002f));
    if(f.id==23)length*=1.04f;
    if(f.id==3||f.id==11)length*=.81f;
    b.scale=length;b.speed=.29f+seed*.18f;b.yaw=i%2?pi:0;b.beat=b.seed;
    constexpr V a[]={{-1.76f,2.71f,-.46f},{1.38f,1.65f,-.38f},{-.97f,1.19f,.38f},{1.49f,3.32f,.31f},
        {-.34f,2.01f,.81f},{2.45f,2.55f,.8f}};
    b.pos=i<6?a[i]:V{cosf(b.seed)*2.4f,1+sinf(b.seed*2.56f)*1.11f+1.24f,1+hash01(f.uid)*.6f};
    b.heading=dir(b.yaw);group.push_back(b);
  }
  void sync(const Economy& eco){
    std::erase_if(group,[&](Swimmer& swimmer){
      auto* f=eco.get(swimmer.uid);return !f||f->zone!=Tank;
    });
    for(auto& f:eco.fish)if(f.zone==Tank&&!get(f.uid))add(f);
    if(!get(selected)){selected=0;follow=false;}
  }
  void cycle(int step){
    if(group.empty())return;
    int idx=-1;
    for(int i=0;i<int(group.size());i++)if(group[i].uid==selected)idx=i;
    int n=int(group.size());selected=group[idx<0?0:(idx+step+n)%n].uid;
  }
  void focusOn(int uid){if(!get(uid))return;selected=uid;follow=true;zoom=0;pan={};}
  void update(float dt){
    clock+=dt;feedTime=max(0.f,feedTime-dt);
    if(feedTime>0)meal.y=max(.7f,meal.y-.086f*dt);
    for(auto& b:group){
      V p=b.pos;float angular=clock*(.118f+.013f*sinf(b.seed))+b.seed;
      float distToMeal=dist(meal,p);
      bool feeding=feedTime>.381f;
      V target={sinf(angular)*2.98f,2.29f+1.24f*sinf(angular*1.78f+b.seed),.25f+cosf(angular*1.13f+b.seed)*.836f};
      if(feeding)target=meal+dir(b.seed+clock*.62f)*.389f+Y*(.2f*cosf(b.seed));
      V delta=target-p;V wanted=unit(delta+dir(b.yaw)*.38f);
      for(auto& other:group)if(&other!=&b){
        V diff=p-other.pos;
        float l=len(diff);
        wanted+=unit(diff)*(smooth(.73f,.14f,l)*2.74f);
      }
      float horizontal=max(.2f,dist2(wanted.x,wanted.z));
      float steer=wrap(atan2f(wanted.z,wanted.x)-b.yaw);
      float turn=(feeding?2.77f:1.38f);
      b.yaw+=clamp(steer,-turn,turn)*dt;
      b.pitch=approach(b.pitch,clamp(atan2f(wanted.y,horizontal),-.38f,.38f),2.26f,dt);
      b.roll=approach(b.roll,clamp(steer*.198f,-.26f,.26f),2.5f,dt);
      b.heading=dir(b.yaw)*cosf(b.pitch)+Y*sinf(b.pitch);
      float speed=feeding?mix(.242f,1.13f,smooth(.25f,2.25f,distToMeal)):.296f+.136f*sinf(angular*4.15f)+.078f*sat(len(delta));
      speed*=1-.43f*smooth(.96f,2.81f,fabsf(steer));
      b.speed=approach(b.speed,speed,4,dt);
      b.pos+=b.heading*b.speed*dt;
      b.pos.y=clamp(b.pos.y,.694f,4.18f);b.pos.x=clamp(b.pos.x,-3.09f,3.09f);b.pos.z=clamp(b.pos.z,-1.21f,1.84f);
      b.beat+=dt*(2.6f+b.speed*7.8f);
      b.amplitude=.091f+b.speed*.103f+.045f*min(1.f,fabsf(steer));
    }
    auto f=get(selected);
    focus=approach(focus,follow&&f?1.f:0,4.27f,dt);
    if(f)focusTarget=approachV(focusTarget,f->pos,5.14f,dt);
    anchor=mix(V{0,2.3f,.2f},focusTarget,focus);
  }
  static V approachV(V p,V q,float rate,float dt){return mix(p,q,1-expf(-rate*dt));}
  void camera(Camera& c,float aspect)const{
    float distance=mix(6.52f,3.05f,focus)*expf(-zoom);
    float a=bearing+.032f*sinf(clock*.178f);
    V offset={distance*sinf(a),distance*(tilt-.022f+.016f*sinf(clock*.212f)),-distance*cosf(a)};
    V eye=anchor+offset;eye.x=clamp(eye.x,-2.3f,2.3f);
    float fov=45.f+max(0.f,1.57f-aspect)*19.f;
    V forward=unit(anchor-eye),right=unit(cross(Y,forward)),up=cross(forward,right);
    V shift=(up*pan.y-right*pan.x)*(2*len(anchor-eye)*tanf(rad(fov)*.5f));
    shift.y=clamp(shift.y,.38f-eye.y,4.9f-eye.y);
    c.look(eye+shift,anchor+shift,fov,aspect);
  }
  int pick(const Camera& c,float x,float y,float w,float h){
    float best=1;int hit=0;
    for(auto& b:group){
      V p=c.project(b.pos,w,h);if(p.z<=0)continue;
      float length=b.scale*h/(2*c.sy*p.z);
      float norm=sqr((x-p.x)/(length*.5f))+sqr((y-p.y)/(length*.302f));
      if(norm<best){best=norm;hit=b.uid;}
    }return hit;
  }
  void scatter(const Camera& c,float x,float y,float w,float h){
    auto ray=c.ray(x,y,w,h);
    V p=c.eye+ray*((.28f-c.eye.z)/max(.1f,ray.z));
    meal={clamp(p.x,-2.73f,2.73f),clamp(p.y,.96f,3.87f),.28f};feedTime=6.25f;
  }
  void render(Scene& s,const array<int,24>& models,int coral,bool night)const{
    auto& e=s.env;
    e.tank=true;e.shadowSpan=18.f;e.center={0,1,0};e.timeOfDay=night?2:0;
    e.sun=unit(V{.38f,1,-.703f});e.fog=night?.119f:.099f;
    e.ambient=night?V{.17f,.33f,.67f}:V{.42f,.617f,.69f};
    e.light=night?V{.41f,.74f,1.1f}:V{.97f,1.07f,1.08f};e.intensity=night?.678f:1.34f;
    e.haze=night?V{.01f,.112f,.215f}:V{.005f,.351f,.454f};
    s.draw(coral,Mat::axes(),{},true,false);
    Rand rng(912);
    for(auto& b:group){
      fauna::display(s,models[b.id],b.pos,b.heading,b.scale,b.beat,b.amplitude,b.id,b.shine,false,b.roll);
      if(b.shine)for(int i=0;i<11;i++){
        float w=e.time*1.12f+i*1.484f;
        s.drop(b.pos+V{.48f*sinf(w),.286f*cosf(w*2),-.27f},.039f,color(0xffdf97),sqr(sinf(w*.81f)),0);
      }
    }
    for(int i=0;i<372;i++){
      bool plume=i<165;
      float x=plume?(i%3==0?-2.385f:i%3==1?2.867f:.91f):rng(-5,5),z=plume?(i%3==2?2.5f:-.08f):rng(-2,4.5f);
      float y=fmodf(rng(.14f,5.4f)+clock*rng(.132f,.619f),5.24f)+.19f;
      x+=sinf(y*3+i)*.078f+rng(-.216f,.189f);
      V p{x,y,z};
      float r=rng(.006f,.008f)+(plume?.023f:night?.015f:.006f)*sqr(rng());
      V c=night&&i%4==0?color(0x37fac1):color(0xb8f5fe);
      s.drop(p,r,c,plume?.46f:night?.7f:.44f,plume?1:0);
      if(night&&i%4==0)s.drop(p,r*5,c,.44f,2);
    }
    if(feedTime>0){
      for(int i=0;i<32;i++){
        V p=meal+V{rng(-.47f,.47f),rng(-.36f,.36f)+max(0.f,feedTime-5.57f)*rng(.2f,.85f),rng(-.49f,.49f)};
        s.transient.ball(p,rng(.011f,.021f)*smooth(i*.117f,i*.117f+.89f,feedTime),color(0xe8a550),Paint,6);
      }
    }
  }
};
} // namespace tide::reef
