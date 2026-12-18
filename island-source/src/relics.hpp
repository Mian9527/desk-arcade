#pragma once
#include "geometry.hpp"
#include "angler.hpp"

namespace tide {
// Local +Y is up. Both hinges lie on +Z, away from the viewer. The lid,
// shell and pearl are separate solid meshes and share the same world pivot.
struct Salvage {
  int bottle=0,base=0,lid=0,lower=0,upper=0,pearl=0;
  inline static const V brass=color(0xda9745),gold=color(0xffcb62),iron=color(0x352e29);
  inline static const V oak=color(0x954527),cord=color(0xe3b980),dark=color(0x281815);
  static void flask(Mesh& m){
    const V jade=color(0x33b9ad),tide=color(0x07596b),wax=color(0xb42c20);
    m.cone({0,-.348f,0},{0,.088f,0},.151f,.158f,jade,Glass,48);
    m.cone({0,.088f,0},{0,.15f,0},.158f,.127f,jade,Glass,48);
    m.cone({0,.15f,0},{0,.207f,0},.127f,.067f,jade,Glass,48);
    m.cone({0,.207f,0},{0,.349f,0},.067f,.058f,jade,Glass,40);
    m.circle(Y*(-.34f),Y,.138f,.016f,tide,Enamel,48,12);
    m.circle(Y*.087f,Y,.15f,.0085f,jade,Glass,48,9);
    m.circle(Y*.336f,Y,.062f,.013f,tide,Enamel,36,10);
    m.cone(Y*.333f,Y*.407f,.049f,.059f,color(0xb48259),Timber,22,true,.047f);
    for(int i=0;i<6;i++)m.circle(Y*(.228f+i*.011f),Y,.067f,.0064f,cord*(i%2?.78f:1),Paint,33,6);
    // Worn chart label wrapped around the curved wall.
    const V paper=color(0xf8d798),ink=color(0x42352e);
    auto surface=[](float a,float h,float extra=0.f){
      return V{sinf(a),0,-cosf(a)}*(.157f+.016f*(h+.13f)+extra)+Y*h;
    };
    auto bound=[&](float a,float s){return surface(a,-.131f+s*.129f+.014f*a+.004f*sinf(36*a));};
    for(int j=0;j<60;j++){
      float a=-1.25f+j/24.f,b=a+1/24.f;
      m.quad(bound(a,-1),bound(b,-1),bound(b,1),bound(a,1),paper*(.93f+.066f*hash01(j)),Paint);
      for(float s:{-1.f,1.f})m.rod(surface(a,-.131f+s*.111f+.014f*a,.001f),
        surface(b,-.131f+s*.111f+.014f*b,.001f),.002f,ink,Paint,5,false);
    }
    for(int j=0;j<32;j++){
      for(int k=0;k<4;k++){
        float a=j*.056f-1,b=a+.056f;
        auto shore=[&](float v){return surface(v,-.124f+.058f*sinf(v*4.7f+k*.32f)+.014f*cosf(v*12.1f+k)+k*.011f,.0017f);};
        m.rod(shore(a),shore(b),.0011f,ink,Paint,4,false);
      }
      float v=-.82f+j*.046f;
      if(j%3!=0)m.rod(surface(v,-.13f+.08f*v,.004f),surface(v+.046f,-.13f+.08f*(v+.046f),.004f),.0025f,wax,Paint,6,false);
    }
    V knot={.079f,.129f,-.134f};
    for(int s:{1,-1})m.rod(knot,V{s*.033f,.25f,-.062f},.0048f,cord,Paint,7);
    m.oval(knot,{.053f,.059f,.017f},wax,Enamel,21,14);
    m.circle(knot-Z*.014f,Z,.039f,.0049f,wax,Paint,22,6);
    for(int j=0;j<4;j++){
      V p=knot-Z*.019f,ray=spin(Y,Z,j*pi*.5f);
      m.triangle(p+ray*.034f,p+spin(ray,Z,pi*.5f)*.009f,p-spin(ray,Z,pi*.5f)*.009f,gold,Metal);
    }
  }
  static void valve(Mesh& m,int s){
    const V outer=color(s>0?0x0c6970:0x095667),rim=color(0xffd987);
    auto vane=[&](float u,float v,bool inside){
      float a=(u-.5f)*2.37f,ridge=cosf(30*pi*u);
      float r=v*(.625f-.107f*sqr(2*u-1)+.016f*ridge);
      float y=.138f*powf(max(.0f,sinf(v*pi)),.74f)*(1-.51f*sqr(2*u-1));
      y+=.015f+(.010f+.013f*v)*ridge*smooth(.08f,.64f,v);
      y-=(inside?.019f:0);
      return V{.808f*sinf(a)*r,s*y,.245f-cosf(a)*r};
    };
    for(int layer=0;layer<2;layer++){
      size_t first=m.points.size(),index=m.idx.size();
      for(int i=0;i<=120;i++)for(int j=0;j<=24;j++){
        float u=i/120.f,v=max(.001f,j/24.f);
        V c=layer?mix(color(0x86d2cc),color(0xf6c9bc),v):mix(outer,color(0x269fa4),v);
        c*=.876f+.097f*cosf(30*pi*u)+.054f*cosf(126*v);
        auto k=m.push(vane(u,v,layer),{},V2{u,v},c,layer?Nacre:Enamel);
        if(i&&j)m.pair(k-26,k-25,k,k-1);
      }
      m.normals(first,index);
    }
    for(int i=0;i<120;i++){
      float a=i/120.f,b=(i+1)/120.f;
      m.quad(vane(a,1,false),vane(b,1,false),vane(b,1,true),vane(a,1,true),rim,Metal);
      m.rod(vane(a,1,false),vane(b,1,false),.005f,rim,Metal,6,false);
      if(i%8==4)m.ball(vane(a,.885f,false),.009f,rim,Metal,9);
    }
    for(float u:{0.f,1.f})for(int i=0;i<24;i++){
      float a=i/24.f,b=(i+1)/24.f;
      m.quad(vane(u,a,true),vane(u,a,false),vane(u,b,false),vane(u,b,true),rim,Metal);
    }
    m.rod({-.083f,0,.245f},{.083f,0,.245f},.031f,brass,Metal,16);
  }
  static void chest(Mesh& m){
    // Recessed boards and straps with individually modelled rivets.
    m.box({0,-.134f,0},{.749f,.258f,.428f},dark);
    for(int k=0;k<4;k++){
      const float y=-.228f+k*.062f;
      for(int s:{1,-1}){
        m.box({0,y,.216f*s},{.74f,.059f,.016f},oak*(1.04f-.077f*k),Timber,0,.35f);
        m.box({s*.375f,y,0},{.013f,.059f,.433f},oak*(.81f+.07f*k),Timber,0,.35f);
      }
    }
    for(float y:{-.26f,-.012f}){
      m.box({0,y,0},{.79f,.029f,.472f},brass,Metal);
      m.box({0,y+.012f,0},{.791f,.004f,.475f},gold,Metal);
    }
    // Dark lining below the loose coins; the brass edging stays visible.
    m.box({0,.004f,0},{.736f,.006f,.416f},color(0x582825),Paint);
    for(int s:{1,-1}){
      for(float x:{.351f,.225f}){
        m.box({s*x,-.135f,0},{.047f,.268f,.46f},brass*(x>.3f?1.f:.72f),Metal);
        for(int j=0;j<4;j++)m.ball({s*x,-.231f+.063f*j,-.233f},.0087f,gold,Metal,8);
      }
      m.box({s*.389f,-.145f,0},{.022f,.21f,.087f},brass,Metal);
      m.circle({s*.41f,-.143f,0},X,.074f,.011f,brass,Metal,22,7);
    }
    m.box({0,-.078f,-.241f},{.127f,.121f,.028f},iron,Metal);
    m.box({0,-.077f,-.258f},{.106f,.104f,.011f},gold,Metal,pi*.08f);
    m.ball({0,-.061f,-.269f},.018f,dark,Paint,12);
    m.triangle({0,-.062f,-.274f},{-.016f,-.103f,-.274f},{.016f,-.103f,-.274f},dark,Paint);
    Rand rand(751);
    for(int i=0;i<116;i++){
      float x=rand(-.328f,.328f),z=rand(-.161f,.161f),y=.019f+.022f*rand()+.044f*sat(1-abs(x)*2.85f);
      V p={x,y,z},n=unit(Y+X*rand(-.49f,.49f)+Z*rand(-.49f,.49f));
      m.rod(p-Y*.014f,p+n*.007f,.034f,gold*rand(.76f,1.2f),Metal,12);
      if(i%3==0)m.circle(p+n*.008f,n,.027f,.0028f,brass,Metal,12,4);
    }
    for(int i=0;i<5;i++){
      V p={-.225f+.118f*i,.056f+.025f*rand(),rand(-.109f,.124f)};
      V hue=color(i%2?0x39e4ba:0x179cbe);
      m.cone(p-Y*.022f,p+Y*.021f,.026f,.046f,hue,Enamel,6);
      m.cone(p+Y*.021f,p+Y*.053f,.046f,.018f,hue,Enamel,6);
    }
  }
  static void cover(Mesh& m){
    auto arc=[](float a,float x,float add=0.f){return V{x,.026f+(.19f+add)*sinf(a),(.228f+add)*cosf(a)};};
    for(int j=0;j<24;j++){
      float a=pi*j/24.f,b=pi*(j+1)/24.f;
      m.quad(arc(a,-.38f),arc(a,.38f),arc(b,.38f),arc(b,-.38f),oak*(j%3?.99f:.82f),Timber);
      m.quad(arc(a,-.37f,-.014f),arc(a,.37f,-.014f),arc(b,.37f,-.014f),arc(b,-.37f,-.014f),dark*(1.19f+.14f*(j%3)),Timber);
      for(int s:{1,-1}){
        m.triangle(V{.38f*s,.026f,0},arc(a,.38f*s),arc(b,.38f*s),oak,Timber);
        for(float k:{.353f,.224f}){
          float x=k*s;
          m.quad(arc(a,x-.025f,.006f),arc(a,x+.025f,.006f),arc(b,x+.025f,.006f),arc(b,x-.025f,.006f),brass,Metal);
          if(j%4==2)m.ball(arc(a,x,.009f),.009f,gold,Metal,9);
        }
      }
    }
    for(int s:{1,-1}){
      m.box({0,.022f,s*.226f},{.786f,.036f,.024f},brass,Metal);
      m.box({s*.377f,.023f,0},{.029f,.037f,.457f},brass,Metal);
    }
    // The inside of the lid carries the island's brass wind rose.
    V seal={0,.184f,0};
    m.rod(seal-Y*.016f,seal,.088f,color(0x165954),Enamel,32);
    m.circle(seal-Y*.018f,Y,.085f,.0048f,brass,Metal,32,6);
    for(int i=0;i<8;i++){
      V u=dir(i*pi*.25f),side=cross(u,Y);
      V root=seal-Y*.019f,tip=root+u*(i%2?.058f:.080f);
      for(int j:{-1,1})m.triangle(root-Y*.009f,tip,root+u*.018f+side*(j*.015f),j<0?gold:brass,Metal);
    }
    m.ball(seal-Y*.028f,.012f,gold,Metal,12);
    m.box({0,.016f,-.25f},{.08f,.093f,.015f},gold,Metal);
  }
  template<class Loader> void init(Loader& load){
    bottle=load(flask);base=load(chest);lid=load(cover);
    lower=load([](Mesh& m){valve(m,-1);});upper=load([](Mesh& m){valve(m,1);});
    pearl=load([](Mesh& m){m.ball({},.112f,color(0xfef1ff),Nacre,40);});
  }
  void show(Scene& s,const Angler& b,float time)const{
    auto& c=s.cam;bool landed=b.phase==Phase::Caught,raise=b.phase==Phase::Scoop;
    float u=landed?1:raise?smooth(0,.70f,b.t):0;
    float t=landed?b.t+.70f:raise?b.t:0;
    float open=smooth(.46f,1.16f,t);
    V anchor=b.bob();anchor.y=-.285f+.064f*sinf(time*5);
    // Leave clear space above the fully opened lid and below the hull.
    float rise=b.relic==2?-.174f:b.relic==3?-.028f:.016f;
    V target=c.eye+c.forward*1.64f+c.up*(rise+.012f*cosf(time*1.5f));
    V pos=mix(anchor,target,u)+Y*(.90f*sinf(pi*u));
    float scale=mix(.71f,min(b.relic==1?1.012f:.935f,c.sx*1.56f),u);
    float tilt=b.relic==2?-.337f:b.relic==3?-.303f:-.185f,turn=.21f*sinf(time*1.1f)+.19f+.97f*(1-u);
    float roll=(b.relic==1?-.436f:.018f)+.052f*cosf(time);
    auto axis=[&](V a){
      V v=spin(spin(yaw(a,turn),X,tilt),Z,roll)*scale;
      return c.right*v.x+c.up*v.y+c.forward*v.z;
    };
    auto draw=[&](int mesh,V pivot={},float rotation=0,V move={}){
      V y=spin(Y,X,rotation),z=spin(Z,X,rotation);
      V offset=pivot-spin(pivot,X,rotation)+move;
      s.draw(mesh,Mat::axes(axis(X),axis(y),axis(z),pos+axis(offset)),{},false,false);
    };
    if(b.relic==1)draw(bottle);
    if(b.relic==2){
      draw(lower);draw(upper,Z*.245f,1.24f*open);
      if(open>.16f)draw(pearl,{},{},Y*(-.069f+.181f*open+.009f*sinf(3*time))-Z*.047f);
    }
    if(b.relic==3){
      draw(base);draw(lid,{0,.018f,.225f},1.317f*open);
    }
    if(t>.34f){
      const V hue=color(b.relic==3?0xffc45a:0x77ffed);
      float flash=sinf(pi*smooth(.34f,1.55f,t));
      s.drop(pos+c.forward*.36f,.87f,hue,.28f+.41f*flash,2);
      s.drop(pos+c.forward*.12f,.69f,hue,.104f+.45f*flash,2,.11f);
      for(int i=0;i<57;i++){
        float a=tau*hash01(i*91+3),age=fmodf(t*.53f+hash01(i*223),1.f);
        V p=pos+c.right*cosf(a)*(.19f+.42f*age)+c.up*(sinf(a)*.29f+age*.316f-.138f)-c.forward*.20f;
        s.drop(p,.005f+.011f*hash01(789*i),i%3?gold:one,sinf(pi*age)*(.65f+.24f*flash),0);
      }
    }
  }
};
} // namespace tide
