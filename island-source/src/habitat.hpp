#pragma once
#include "land.hpp"
namespace tide {
namespace coast {
inline void crate(Mesh& m,V p,float w,float h,float d,V c){
  m.box(p+Y*.045f,{w,.09f,d},c,Deck);
  for(int i:{-1,1})for(int j:{-1,1})
    m.box(p+V{i*(w*.5f-.06f),h*.5f,j*(d*.5f-.06f)},{.1f,h,.1f},c,Deck);
  for(int i=0;i<3;i++){
    float y=h*(i+.5f)/3;
    for(int k:{-1,1}){
      m.box(p+V{0,y,k*d*.5f},{w,h*.27f,.039f},c,Deck);
      m.box(p+V{k*w*.5f,y,0},{.04f,h*.27f,d},c,Deck);
    }
  }
}
inline void drum(Mesh& m,V p,float h,V c=wood){
  m.rod(p,p+Y*h,h*.37f,c,Timber,13);
  for(float f:{.06f,.23f,.75f,.96f})m.rod(p+Y*h*(f-.034f),p+Y*h*f,h*.384f,slate,Metal,13,false);
  m.rod(p+Y*h,p+Y*h*1.024f,h*.315f,c,Deck,13);
}
inline void window(Mesh& m,V p,float w,float h,float angle,bool shutters=false,V c=teal){
  size_t start=m.points.size();
  m.box({0,0,0},{w,.98f*h,.072f},color(0x92bcc5),Glass);
  for(int j=-1;j<=1;j++){
    m.box({.5f*w*j,0,-.067f},{j?.091f:.043f,h,.099f},white);
    m.box({0,.5f*h*j,-.067f},{w,j?.093f:.043f,.102f},white);
    if(j&&shutters){
      m.box({w*.755f*j,0,-.039f},{w*.416f,h,.075f},c);
      for(int a=0;a<8;a++)m.box({w*.755f*j,h*(a-3.5f)*.113f,-.108f},{w*.377f,h*.063f,.032f},c*.73f);
    }
  }
  m.box({0,-h*.5f-.045f,-.08f},{w+.28f,.13f,.252f},c);
  m.transform(start,p,angle);
}
inline void door(Mesh& m,V p,float w,float h,V c=teal,float a=0){
  size_t first=m.points.size();
  m.box({0,h*.5f,0},{w,h,.145f},c);
  for(int i=-3;i<=3;i++)
    m.box({w*i/7,h*.47f,-.071f},{w*.134f,h*.91f,.04f},c*(1+.05f*(i%2)));
  for(int k:{-1,1})m.box({k*w*.51f,h*.5f,-.1f},{.13f,h+.06f,.17f},ivory);
  m.box({0,h,-.11f},{w+.32f,.14f,.29f},white);
  m.ball({w*.29f,h*.46f,-.137f},.072f,brass,Metal);
  m.transform(first,p,a);
}
inline void cottage(Mesh& m,V p,float w,float h,float d,float pitch,V wall,float angle,V roof=white,bool main=false){
  size_t start=m.points.size();
  m.box({0,-.42f,0},{w+.44f,.88f,d+.42f},color(0xc4b8a1),Stone,0,2);
  m.box({0,h*.5f,0},{w,h,d},wall,Plaster);
  for(int i:{-1,1}){
    m.triangle({i*w*.5f,h,-d*.5f},{i*w*.5f,h+pitch,0},{i*w*.5f,h,d*.5f},wall,Plaster);
    for(int k:{-1,1})m.box({i*w*.5f,h*.5f,k*d*.5f},{.145f,h,.145f},ivory);
    // Gable, fascia, ceramic ridge and timber rafters.
    V A{-w*.5f-.58f,h+pitch+.11f,0},B=A+V{0,-pitch-.36f,i*(d*.5f+.48f)};
    V v=B-A,u=X*(w+1.16f);
    m.quad(A,A+u,B+u,B,roof,Tile,(w+1.16f)*.42f,len(v)*.49f);
    m.beam(B,B+u,.15f,.16f,dark);
    for(int k=0;k<=10;k++){
      V side=u*(float(k)/10);
      m.beam(A+side-Y*.089f,B+side-Y*.089f,.126f,.145f,oak,Timber,X);
    }
    for(int j:{0,1})m.beam(A+u*j,B+u*j,.156f,.24f,white,Paint,X);
    for(int k=0;k<5;k++){
      float z=(k/4.f-.5f)*d*.83f;
      m.box({i*(w*.5f+.02f),.26f,z},{.058f,.43f,d*.2f},ivory,Stone);
    }
  }
  m.rod({-w*.5f-.65f,h+pitch+.148f,0},{w*.5f+.65f,h+pitch+.148f,0},.119f,color(0xb64628),Paint,9);
  if(main){
    m.box({-w*.28f,h+pitch*.69f,.53f},{.64f,2.43f,.66f},color(0xf2ebd5),Stone);
    m.box({-w*.28f,h+pitch*.69f+1.27f,.53f},{.79f,.22f,.79f},red);
    m.box({-w*.28f,h+pitch*.69f+1.4f,.53f},{.54f,.04f,.54f},dark);
    m.box({0,.25f,-d*.5f-.105f},{w,.33f,.225f},teal);
    door(m,{-2.85f,0,-d*.5f-.07f},1.38f,2.57f);
    window(m,{.96f,1.83f,-d*.5f-.06f},4.81f,1.85f,0);
    for(int i:{-1,1}){
      window(m,{i*(w*.5f+.044f),1.74f,0},1.52f,1.49f,i*pi*.5f,true);
      window(m,{i*w*.235f,1.7f,d*.5f+.051f},1.63f,1.49f,pi,true);
    }
  }else{
    door(m,{-.55f,0,-d*.5f-.07f},.89f,min(1.99f,h-.16f),teal);
    window(m,{w*.276f,h*.57f,-d*.5f-.05f},w*.238f,h*.5f,0);
    window(m,{-w*.5f-.04f,h*.55f,0},d*.4f,h*.48f,-pi*.5f);
  }
  m.transform(start,p,angle);
}
inline void pennants(Mesh& m,V left,V right,float sag,int count){
  m.cord(left,right,sag,.014f,rope,Paint,count);
  V colors[]={white,red,color(0xe7ad38),teal};
  auto pt=[&](float t){return mix(left,right,t)-Y*(sag*t*(1-t)*4);};
  for(int i=0;i<count;i++){
    V a=pt((i+.12f)/count),b=pt((i+.87f)/count);
    m.triangle(a,b,(a+b)*.5f+V{.071f,-.475f,.14f},colors[i%4]);
  }
}
inline void ring(Mesh& m,V p,float r,float ang=0){
  size_t start=m.points.size();
  m.circle({},Z,r,r*.29f,color(0xde401c),Paint,24,8);
  for(int i=0;i<4;i++){
    float a=i*pi*.5f+.72f;V d{cosf(a),sinf(a),0},n=cross(Z,d);
    m.rod(r*d-r*.192f*n,r*d+r*.192f*n,r*.306f,white,Paint,9);
  }
  m.circle({},Z,r*1.386f,r*.038f,rope,Paint,18,4);m.transform(start,p,ang);
}
inline void market(Mesh& m){
  Rand rnd(497);
  cottage(m,shop,8.1f,3.46f,5.12f,1.95f,white,0,white,true);
  V front=shop-Z*2.6f;
  m.box(front+V{.35f,-.28f,-1.13f},{9.5f,.57f,2.85f},board,Deck,0,3.26f);
  for(int j=0;j<3;j++)m.box(front+V{-.62f,-.28f+j*.093f,-3.47f+j*.33f},{3.77f,.14f,.36f},wood,Deck);
  for(int i=0;i<14;i++){
    V p=front+V{-3.89f+.586f*i,2.96f,-.046f};
    V u=X*.59f,v={0,-.655f,-2.28f};
    V c=i%2?color(0xd55132):white;
    m.quad(p,p+u,p+u+v,p+v,c);
    p+=v;
    m.quad(p,p+u,p+u-Y*.19f,p-Y*.19f,c);
    for(int k=0;k<8;k++){
      auto point=[&](float f){return p+V{.293f+.295f*cosf(pi*f),-.151f-.19f*sinf(pi*f),-.01f};};
      m.triangle(p+u*.5f-Y*.1f,point(float(k)/8),point((k+1.f)/8),c);
    }
  }
  for(int i:{-1,1}){
    V p=front+V{i*4.04f+.22f,0,-2.28f};m.rod(p,p+Y*2.51f,.081f,wood,Timber);
    V k=front+V{i*4.7f,0,-1.45f};m.rod(k,k+Y*4.2f,.047f,white,Metal);
  }
  pennants(m,front+V{-4.7f,4.13f,-1.45f},front+V{4.7f,4.13f,-1.45f},.576f,16);
  m.box(front+V{1.24f,.442f,-1.246f},{4.98f,.87f,1.03f},wood,Deck);
  m.box(front+V{1.24f,.881f,-1.246f},{5.15f,.112f,1.09f},board,Deck);
  for(int i=0;i<5;i++){
    V p=front+V{-.74f+i*.986f,.95f,-1.23f};crate(m,p,.91f,.245f,.88f,board);
    for(int j=-2;j<3;j++)m.oval(p+V{j*.154f,.218f,rnd(-.12f,.12f)},{.081f,.084f,.25f},j%2?slate:color(0xc0c9bc),Enamel,7,4,rnd(-.16f,.16f));
  }
  drum(m,front+V{4.52f,.025f,-.65f},1.03f);
  drum(m,front+V{-4.16f,.046f,-.97f},.81f);
  crate(m,front+V{-1.81f,.012f,-1.72f},.86f,.52f,.82f,wood);
  ring(m,front+V{-4,1.78f,-.18f},.407f);
  // Painted timber fascia with the outline of a wild tuna.
  V q=shop+V{1,4.49f,-1.411f};
  m.box(q,{3.1f,.94f,.122f},teal);
  m.oval(q-Z*.108f,{.83f,.257f,.063f},ivory,Paint);
  m.triangle(q+V{-.64f,0,-.12f},q+V{-1.01f,.325f,-.12f},q+V{-1.01f,-.325f,-.12f},ivory);
  m.ball(q+V{.55f,.036f,-.168f},.055f,dark);
  for(int j:{-1,1})m.rod(q+V{j*1.22f,-.43f,0},q+V{j*1.22f,-1.f,.13f},.048f,oak,Timber);
}
inline void lightHouse(Mesh& m,bool working){
  V b=beacon;
  m.rod(b-Y*1.39f,b+Y*.12f,2.63f,color(0xb8b7ac),Stone,28);
  m.cone(b+Y*.09f,b+Y*1.01f,2.08f,1.66f,ivory,Plaster,28);
  for(int j=0;j<5;j++){
    float l=1+j*1.75f;
    m.cone(b+Y*l,b+Y*(l+1.75f),1.72f-.114f*j,1.72f-.114f*(j+1),j==1||j==3?red:white,Plaster,32);
    if(j%2==0)for(int k=0;k<4;k++){
      float a=k*pi*.5f;V q=b+Y*(l+1)+dir(a)*(1.68f-.114f*j);
      m.box(q,{.096f,.73f,.344f},slate,Paint,a);
    }
  }
  m.cone(b+Y*9.58f,b+Y*9.95f,1.104f,1.81f,slate,Metal,32);
  m.rod(b+Y*9.93f,b+Y*10.09f,1.87f,ivory,Paint,32);
  m.rod(b+Y*10.09f,b+Y*11.78f,1.074f,working?color(0xffdc82):white,working?Lamp:Glass,32);
  for(int i=0;i<16;i++){
    V n=dir(i*tau/16);
    m.rod(b+n*1.77f+Y*10,b+n*1.77f+Y*10.91f,.029f,slate,Metal,5);
    if(i%2==0)m.rod(b+n*1.07f+Y*10,b+n*1.07f+Y*11.88f,.067f,dark,Metal,6);
  }
  for(float h:{10.48f,10.9f})m.circle(b+Y*h,Y,1.77f,.032f,dark,Metal,32,5);
  m.rod(b+Y*11.79f,b+Y*11.96f,1.39f,dark,Metal,24);
  m.cone(b+Y*11.92f,b+Y*12.93f,1.43f,.084f,red,Paint,32);
  m.rod(b+Y*12.89f,b+Y*14.08f,.046f,steel,Metal);m.ball(b+Y*13.04f,.162f,brass,Metal);
  door(m,b+V{0,.1f,-1.665f},1,1.92f,teal);
  cottage(m,b+V{-2.99f,-.48f,.21f},3.66f,2.22f,3.04f,1.14f,white,.18f);
}
inline V hub(){return mill+V{0,5.86f,-1.834f};}
inline void workshop(Mesh& m){
  V p=mill;
  m.rod(p-Y*1.0f,p+Y*.28f,2.94f,color(0xdad3b4),Stone,24);
  m.cone(p+Y*.27f,p+Y*5.38f,2.15f,1.373f,white,Plaster,24);
  m.cone(p+Y*5.25f,p+Y*6.36f,1.61f,1.23f,teal,Paint,24);
  m.cone(p+Y*6.35f,p+Y*7.44f,1.35f,.07f,slate,Metal,24);
  m.ball(p+Y*7.52f,.194f,brass,Metal);
  m.rod(hub()+Z*1.25f,hub()-Z*.15f,.18f,oak,Timber);
  for(int i=0;i<6;i++){
    V u=dir(tau*i/6);
    m.box(p+u*1.713f+Y*3.22f,{.18f,.88f,.56f},dark,Paint,tau*i/6);
  }
  m.rod(p+Y*2.49f,p+Y*2.64f,2.49f,teal,Paint,24);
  for(int i=0;i<16;i++){
    V g=p+dir(tau*i/16)*2.337f;
    m.rod(g+Y*2.55f,g+Y*3.37f,.032f,white,Paint,6);
  }
  m.circle(p+Y*3.37f,Y,2.34f,.047f,white,Paint,24,5);
  door(m,p+V{0,.18f,-2.035f},1.28f,1.96f,teal);
  cottage(m,p+V{2.97f,-.26f,.34f},3.85f,2.34f,3.1f,.98f,ivory,-.15f);
  drum(m,p+V{-1.62f,.33f,-1.83f},.87f,wood);
  drum(m,p+V{2.43f,.1f,-1.44f},.85f,steel);
}
inline void rotor(Mesh& m){
  for(int i=0;i<4;i++){
    float a=i*pi*.5f;
    V u{cosf(a),sinf(a),0},v{-sinf(a),cosf(a),0};
    m.beam({},u*4.68f,.15f,.119f,oak,Timber);
    m.beam(u*1.4f+v*.88f,u*4.68f+v*.89f,.11f,.064f,wood,Timber);
    m.quad(u*1.43f+v*.035f,u*4.65f+v*.04f,u*4.65f+v*.86f+Z*.11f,u*1.44f+v*.86f+Z*.11f,color(0xebd1a2));
    for(int j=0;j<8;j++){
      V t=u*(1.34f+j*.475f)-Z*.088f;
      m.beam(t-v*.21f,t+v*.98f,.053f,.041f,oak);
    }
  }
  m.rod(-Z*.22f,Z*.19f,.29f,teal,Metal,12);m.ball(-Z*.23f,.15f,brass,Metal);
}
inline void aquarium(Mesh& m){
  V p=museum;
  m.rod(p-Y*1.66f,p+Y*.2f,5.03f,ivory,Stone,44);
  m.rod(p+Y*.2f,p+Y*.96f,4.68f,white,Plaster,40);
  m.rod(p+Y*.95f,p+Y*3.79f,4.6f,color(0x97dfef),Glass,40);
  m.rod(p+Y*3.73f,p+Y*3.97f,4.83f,teal,Metal,40);
  m.rod(p+Y*3.98f,p+Y*4.13f,4.72f,ivory,Paint,40);
  for(int j=0;j<20;j++){
    V r=dir(tau*j/20);
    m.rod(p+r*4.58f+Y*.8f,p+r*4.58f+Y*3.99f,.103f,ivory,Metal);
  }
  auto dome=[&](float u,float t){
    return p+Y*(4.12f+2.82f*sinf(t*pi*.5f))+dir(u*tau)*(4.58f*cosf(t*pi*.5f));
  };
  for(int j=0;j<40;j++)for(int i=0;i<9;i++){
    float a=j/40.f,b=(j+1)/40.f,t=i/9.f,v=(i+1)/9.f;
    m.quad(dome(a,t),dome(b,t),dome(b,v),dome(a,v),color(0x9fe0f2),Glass);
    if(j%2==0)m.rod(dome(a,t),dome(a,v),.067f,ivory,Metal,7,false);
    if(i%3==0)m.rod(dome(a,t),dome(b,t),.048f,brass,Metal,7,false);
  }
  m.rod(p+Y*6.89f,p+Y*7.08f,1.02f,teal,Metal,20);
  m.rod(p+Y*7.08f,p+Y*7.53f,.84f,ivory,Paint,20);
  m.cone(p+Y*7.53f,p+Y*7.87f,.99f,.06f,brass,Metal,20);
  m.rod(p+Y*7.75f,p+Y*8.41f,.039f,brass,Metal);
  m.box(p+V{0,1.79f,-4.48f},{3.38f,3.26f,1.56f},ivory,Plaster);
  m.box(p+V{0,3.42f,-4.9f},{3.99f,.23f,2.04f},teal,Paint);
  m.box(p+V{0,.04f,-4.99f},{3.65f,.32f,1.7f},white,Deck);
  for(int j:{-1,1}){
    door(m,p+V{j*.658f,.205f,-5.26f},1.22f,2.42f,teal);
    m.rod(p+V{j*1.66f,0,-5.67f},p+V{j*1.66f,3.37f,-5.67f},.095f,brass,Metal);
  }
  for(int i=0;i<4;i++)m.box(p+V{0,-.03f-i*.175f,-5.91f-i*.32f},{3.92f,.18f,.34f},board,Deck);
}
inline void wharf(Mesh& m){
  Rand r(778);
  for(int i=0;i<54;i++){
    float z=-26+.299f*i;
    float w=i<13?6.7f:3.25f;
    m.box({0,.89f,z},{w,.19f,.278f},board*r(.8f,1.11f),Deck,0,r(2.8f,3.8f));
    for(int j:{-1,1})m.rod({j*(w*.5f-.18f),.981f,z},{j*(w*.5f-.18f),.993f,z},.019f,slate,Metal,7);
  }
  for(int j:{-1,1}){
    m.box({j*1.12f,.683f,-18.176f},{.22f,.23f,15.96f},wood,Timber);
    m.box({j*2.86f,.68f,-24.248f},{.21f,.24f,3.86f},wood,Timber);
    for(int i=0;i<=6;i++){
      V p{j*1.5f,.09f,-22.26f+i*1.974f};
      m.rod(p-Y*2,p+Y*1.63f,.119f,wood,Timber,10);
      m.rod(p+Y*1.61f,p+Y*1.685f,.133f,slate,Metal);
      if(i)m.cord(p+Y*1.55f,p+Y*1.55f-Z*1.974f,.294f,.036f,rope);
    }
    for(int i=0;i<2;i++){
      V p{j*3.16f,.01f,-25.84f+i*3.45f};
      m.rod(p-Y*2,p+Y*1.483f,.177f,wood,Timber);
      m.rod(p+Y*1.47f,p+Y*1.566f,.19f,slate,Metal);
      for(int j=0;j<4;j++)m.circle(p+Y*(1.31f-j*.06f),Y,.18f,.034f,rope,Paint,18,5);
    }
  }
  for(int j=0;j<7;j++)m.box({0,.986f+j*.091f,-12.f+j*.359f},{3.f,.177f,.37f},board,Deck);
  ring(m,{-1.6f,1.377f,-20.4f},.405f,pi*.5f);
  crate(m,{2.34f,1,-23.38f},.93f,.69f,.76f,wood);
  drum(m,{2.48f,1,-24.64f},.76f);
  for(int i=0;i<4;i++)m.circle({-2.21f,1.02f+i*.047f,-24.64f},Y,.386f+i*.014f,.038f,rope,Paint,23,6);
  m.rod({-1.68f,.06f,-18.7f},{-1.68f,3.85f,-18.7f},.075f,teal,Metal);
  m.cone({-1.68f,3.7f,-18.7f},{-1.68f,4.f,-18.7f},.3f,0,slate,Metal);
  m.rod({-1.68f,3.39f,-18.7f},{-1.68f,3.71f,-18.7f},.16f,color(0xffde95),Lamp);
}
inline void sailboat(Mesh& m){
  constexpr int n=25;
  auto hull=[](float a,int j){
    float u=cosf(a),w=sinf(a);
    float f=float(j)/3;
    return V{u*(3.55f+f*.41f),-.41f+f*1.325f+.22f*u*u,w*(.9f+.45f*f)*(1-.16f*u)};
  };
  for(int i=0;i<n;i++){
    float a=tau*i/n,b=tau*(i+1)/n;
    for(int j=0;j<3;j++)m.quad(hull(a,j),hull(b,j),hull(b,j+1),hull(a,j+1),j==1?teal:white);
    m.triangle({0,.915f,0},hull(a,3),hull(b,3),board,Deck);
    m.rod(hull(a,3),hull(b,3),.06f,oak,Timber,7,false);
    if(i%2==0)m.rod(hull(a,3),hull(a,3)+Y*.51f,.019f,steel,Metal,5);
    m.rod(hull(a,3)+Y*.51f,hull(b,3)+Y*.51f,.016f,steel,Metal,4,false);
  }
  m.box({-.84f,1.128f,0},{2.3f,.49f,1.54f},white);
  m.box({-.84f,1.45f,0},{1.54f,.3f,1.22f},color(0x647878),Glass);
  m.box({-.84f,1.66f,0},{1.81f,.15f,1.38f},white);
  m.rod({.32f,.5f,0},{.32f,10.31f,0},.068f,steel,Metal);
  m.rod({-2.85f,2.34f,0},{.32f,2.34f,0},.071f,steel,Metal);
  for(int j:{-1,1}){
    V q{.33f,9.96f,0},w{j*3.58f,1.15f,0};
    m.rod(q,w,.018f,slate,Metal,5);
    for(int i=0;i<10;i++){
      auto cloth=[&](int k,bool outer){
        float u=k/10.f;V v=mix({.33f,j==1?1.62f:2.4f,0},q,u);
        if(outer)v+=V{j*(j==1?2.97f:3.f)*(1-u),0,j*(1-u)*.45f};
        else v+=V{.04f*j,0,.33f*sinf(u*pi)};
        return v;
      };
      m.quad(cloth(i,true),cloth(i,false),cloth(i+1,false),cloth(i+1,true),i==6?(j>0?red:teal):white);
    }
  }
  m.triangle({.33f,10.17f,0},{-.79f,10.15f,.15f},{.33f,9.67f,0},red);
}
} // namespace coast
} // namespace tide
