#pragma once
#include "world.hpp"
namespace tide {
namespace ink {
constexpr u32 snow=0xfff4d7,mist=0xc5e0df,faint=0x95b6be,navy=0x102b3c,deep=0x081c2b,shadow=0x020e19,
     bronze=0xe58339,gold=0xffc759,lemon=0xffe79e,mint=0x81f4d9,teal=0x127470,red=0xff907b,sea=0x123444,lake=0x265469,
     sky=0x88c5ff,lilac=0xd8adff;
constexpr u32 rarityColors[]={mist,mint,lilac,gold};
}
struct Rect {
  float x=0,y=0,w=0,h=0;
  float right()const{return x+w;}float bottom()const{return y+h;}
  float cx()const{return x+w*.5f;}float cy()const{return y+h*.5f;}
  bool inside(float px,float py)const{return px>=x&&px<right()&&py>=y&&py<bottom();}
  Rect inset(float p)const{return {x+p,y+p,w-2*p,h-2*p};}
  Rect shift(float a,float b)const{return {x+a,y+b,w,h};}
};
inline Rect mid(float x,float y,float w,float h){return {x-w*.5f,y-h*.5f,w,h};}
enum class I {
  None,Logo,Money,Back,Next,Down,Close,Play,Pause,Audio,Mute,Home,Anchor,Hook,Market,Windmill,Reef,Fish,Wave,
  Pack,Book,Scroll,Spanner,Upgrade,Sun,Moon,Feed,Camera,Center,Lock,Add,Check,Star,View,Ship,Clock,Eye,Rest,
  Basket,Tag,Warning,Mouse,Turn,Leaf,Shrimp,Diamond,Cup,Tower,Arrow,Loop,Full,Help,Info,Coin,Rod
};
enum class Style {Prime,Sea,Dark,Ghost,Danger,Pick,Soft};
using Tap=std::function<void()>;
struct Click {Rect r;Tap go;bool press=false;bool active=true;bool body=false;};
struct Hud {
  Renderer* r=nullptr;
  vector<Click> hits;
  float w=1440,h=850,scale=1,mx=-1,my=-1,clock=0;
  bool interactive=true,pressed=false;
  void init(Renderer& ren,int){r=&ren;resize();}
  void resize(){scale=min(float(r->width)/1320.f,float(r->height)/820.f);w=r->width/scale;h=r->height/scale;}
  void begin(float time){hits.clear();clock=time;interactive=true;overlay(0,scale);}
  void end(){int i=find(mx,my);overlay(1,i>=0&&hits[i].active&&bool(hits[i].go));}
  void target(Rect q,Tap f,bool down=false,bool active=true,bool body=false){
    if(interactive)hits.push_back({q,std::move(f),down,active,body});
  }
  int find(float x,float y)const{
    for(int i=int(hits.size())-1;i>=0;i--)if(hits[i].r.inside(x,y))return i;
    return -1;
  }
  bool hot(Rect q)const{return interactive&&q.inside(mx,my);}
  void rect(Rect q,u32 c,float a=1,float radius=0){
    if(q.w>0&&q.h>0&&a>0)overlay(2,q.x,q.y,q.w,q.h,c,a,radius);
  }
  void strokeRect(Rect q,u32 c,float a=1,float radius=0,float lineWidth=1){
    if(q.w>0&&q.h>0)overlay(3,q.x,q.y,q.w,q.h,c,a,radius,lineWidth);
  }
  void ln(float x,float y,float x1,float y1,u32 c,float size=1.8f,float a=1){
    overlay(4,x,y,x1,y1,c,a,size);
  }
  void dot(float x,float y,float r,u32 c,float a=1,float ry=0){
    if(r>0&&a>0)overlay(5,x,y,r,ry>0?ry:r,c,a);
  }
  void ring(float x,float y,float radius,u32 c,float weight=1.8f,float a=1,float ry=0){
    if(radius>0)overlay(6,x,y,radius,ry>0?ry:radius,c,a,weight);
  }
  void arc(float x,float y,float r,float a,float b,u32 c,float weight=1.8f,float alpha=1,float ry=0){
    if(r>0)overlay(7,x,y,r,ry>0?ry:r,c,alpha,weight,a,b);
  }
  void poly(std::initializer_list<V2> vertices,u32 c,float a=1){
    overlay(8,uintptr_t(vertices.begin()),vertices.size(),0,0,c,a);
  }
  void gradient(Rect q,u32 rgb0,float alpha0,u32 rgb1,float alpha1,bool y=true,float radius=0){
    overlay(9,q.x,q.y,q.w,q.h,rgb0,alpha0,rgb1,alpha1,y,radius);
  }
  void silhouette(Rect q,float radius=18){
    for(int i=3;i>=0;i--)rect(q.inset(-2.f*i).shift(0,5+i),ink::shadow,.058f+.018f*(3-i),radius+2*i);
  }
  void card(Rect q,u32 c=ink::navy,float a=.91f,float radius=17,float edge=.13f,bool shadow=false){
    if(shadow)silhouette(q,radius);
    rect(q,c,a,radius);
    if(edge>0)strokeRect(q.inset(.6f),ink::lemon,min(1.f,edge*1.48f),radius-.6f,1.35f);
    if(edge>0&&q.h>122&&q.w>270&&shadow)
      strokeRect(q.inset(4.3f),ink::gold,min(.48f,edge),radius-3.8f,1.f);
  }
  void text(Rect q,const wstring& s,float size=19,u32 c=ink::snow,int weight=400,int align=-1,float a=1,bool multiline=false){
    if(!s.empty())overlay(10,q.x,q.y,q.w,q.h,c,a,uintptr_t(s.data()),s.size(),size,weight,align,multiline);
  }
  void center(Rect q,const wstring& s,float size=19,u32 c=ink::snow,int weight=600,float a=1){text(q,s,size,c,weight,0,a);}
  void right(Rect q,const wstring& s,float size=18,u32 c=ink::mist,int weight=400){text(q,s,size,c,weight,1);}
  void shadowText(Rect q,const wstring& s,float size=20,u32 c=ink::snow,int weight=600,int align=-1){
    text(q.shift(0,2),s,size,ink::shadow,weight,align,.61f);
    text(q,s,size,c,weight,align);
  }
  void photo(int id,Rect q,float opacity=1){
    float w=min(q.w,q.h*World::photoW/World::photoH);
    auto box=mid(q.cx(),q.cy(),w,w*World::photoH/World::photoW);
    overlay(11,box.x,box.y,box.w,box.h,id,opacity);
  }
  void icon(I id,float x,float y,float size=24,u32 c=ink::snow,float a=1){
    if(id==I::None)return;
    float f=size/24.f,w=max(1.36f,f*1.86f);
    auto l=[&](float u,float v,float r,float s,float k=1.f){ln(x+u*f,y+v*f,x+r*f,y+s*f,c,w*k,a);};
    auto d=[&](float u,float v,float r){dot(x+u*f,y+v*f,r*f,c,a);};
    auto o=[&](float u,float v,float r,float h=0){ring(x+u*f,y+v*f,r*f,c,w,a,h*f);};
    auto arc0=[&](float u,float v,float r,float from,float to,float h=0){arc(x+u*f,y+v*f,r*f,from,to,c,w,a,h*f);};
    auto box=[&](float u,float v,float width,float height,float r=1){strokeRect({x+u*f,y+v*f,width*f,height*f},c,a,r*f,w);};
    auto fill=[&](float u,float v,float width,float height,float r=1){rect({x+u*f,y+v*f,width*f,height*f},c,a,r*f);};
    auto path=[&](std::initializer_list<V2> p){
      bool first=true;V2 origin;
      for(auto q:p){if(!first)l(origin.x,origin.y,q.x,q.y);origin=q;first=false;}
    };
    auto wave=[&](float p){
      for(int j=-1;j<=1;j++)arc0(j*6.f,p,3.01f,0,pi,1.88f);
    };
    switch(id){
      case I::Logo:{
        u32 sun=ink::gold;
        dot(x+4.91f*f,y-4.4f*f,4.2f*f,sun,a);
        path({{-9,-5},{-3,-1},{-4,-8},{1,-3},{5,-2},{8,1},{6,3},{2,4},{-2,3},{-6,0},{-9,-5}});
        d(4,1,.76f);wave(6);
        break;
      }
      case I::Money:case I::Coin:
        dot(x,y,10*f,0xffc46b,a);ring(x,y,8.33f*f,0x895b30,w*.57f,a);
        poly({{x,y-f*5.74f},{x+f*4.44f,y},{x,y+5.74f*f},{x-4.44f*f,y}},0x99622f,a);
        ln(x-3.6f*f,y-1.21f*f,x,y-5.7f*f,0xffe8b9,w*.66f,a);break;
      case I::Home:path({{-10,-1},{0,-10},{10,-1},{8,-1},{8,9},{2,9},{2,3},{-2,3},{-2,9},{-8,9},{-8,-1},{-10,-1}});break;
      case I::Back:path({{3,-7},{-4,0},{3,7}});break;
      case I::Next:path({{-3,-7},{4,0},{-3,7}});break;
      case I::Down:path({{-7,-3},{0,4},{7,-3}});break;
      case I::Play:poly({{x-f*5,y-8*f},{x+f*8,y},{x-f*5,y+f*8}},c,a);break;
      case I::Pause:fill(-6,-7,4,14,1.4f);fill(2,-7,4,14,1.4f);break;
      case I::Close:l(-6.5f,-6.5f,6.5f,6.5f);l(-6.5f,6.5f,6.5f,-6.5f);break;
      case I::Mute:case I::Audio:
        path({{-10,-3},{-6,-3},{0,-8},{0,8},{-6,3},{-10,3},{-10,-3}});
        if(id==I::Mute){l(5,-3,10,3);l(5,3,10,-3);}
        else{arc0(0,0,5,-.78f,.78f);arc0(0,0,9,-.85f,.85f);}break;
      case I::Hook:case I::Anchor:{
        o(2,-7,2.58f);l(2,-4,2,3);
        if(id==I::Anchor){l(-2,-2,6,-2);path({{-9,2},{0,9},{9,2}});l(0,8,2,2);}
        else{arc0(-3,3,5,0,pi);path({{-8,3},{-8,-1},{-5,1}});}break;
      }
      case I::Ship:path({{-10,4},{10,4},{6,9},{-6,9},{-10,4}});path({{-1,1},{-1,-10},{-8,1},{-1,1}});path({{3,-6},{3,1},{8,1},{3,-6}});break;
      case I::Rod:path({{-9,9},{-4,0},{2,-7},{9,-9},{9,2}});o(-6,2,2);d(9,5,1.69f);break;
      case I::Market:path({{-7,-9},{7,-9},{10,-3},{-10,-3},{-7,-9}});
        arc0(-6,-3,3.36f,0,pi);arc0(0,-3,3.05f,0,pi);arc0(6,-3,3.36f,0,pi);
        path({{-8,1},{-8,9},{8,9},{8,1}});l(-7,5,3,5);break;
      case I::Windmill:
        o(0,-2,2);for(int j=0;j<4;j++){
          V v=dir(.55f+j*pi*.5f),t=dir(.55f+j*pi*.5f+1.57f);
          l(v.x*2,v.z*2-2,v.x*10,v.z*10-2);l(v.x*6,v.z*6-2,v.x*9+t.x*2,v.z*9+t.z*2-2,1.46f);
        }path({{-3,3},{-4,10},{4,10},{3,4}});break;
      case I::Reef:case I::Fish:
        path({{-4,0},{-10,-5},{-10,5},{-4,0},{-1,-4},{3,-5},{7,-4},{10,0},{7,4},{3,5},{-1,4},{-4,0}});
        d(5,-.66f,1.17f);if(id==I::Reef){d(-4,-7,1.53f);d(0,-9,.83f);wave(8);}break;
      case I::Wave:wave(-5);wave(1);wave(7);break;
      case I::Basket:case I::Pack:
        o(0,-4,8,2.91f);path({{-8,-4},{-9,6},{-5,9},{5,9},{9,6},{8,-4}});
        l(-4,3,-4,6);l(0,3,0,6);l(4,3,4,6);arc0(0,-6,4,pi,tau,4);break;
      case I::Book:path({{0,-6},{-5,-8},{-10,-8},{-10,7},{-6,7},{0,9},{5,7},{10,7},{10,-8},{5,-8},{0,-6},{0,9}});break;
      case I::Scroll:box(-8,-8,16,18,2);box(-3,-10,6,4,1);path({{-4,1},{-1,4},{4,-1}});break;
      case I::Upgrade:case I::Spanner:
        path({{-9,7},{1,-3},{2,-8},{6,-10},{5,-6},{8,-3},{11,-4},{9,0},{4,1},{-6,10},{-9,7}});
        if(id==I::Upgrade){l(-6,-10,-6,-3);l(-9.5f,-6.5f,-2.5f,-6.5f);}break;
      case I::Sun:
        o(0,0,5);for(int j=0;j<8;j++){V q=dir(tau*j/8);l(q.x*8,q.z*8,q.x*10,q.z*10);}break;
      case I::Moon:arc0(0,0,9,.2f,4.43f);arc0(6,-6,9,1.3f,3.43f);d(6,-6,1.42f);break;
      case I::Camera:box(-10,-6,20,14,3);o(0,1,3.77f);path({{-4,-6},{-3,-9},{3,-9},{4,-6}});break;
      case I::Center:o(0,0,7);d(0,0,2);l(-10,0,-7,0);l(7,0,10,0);l(0,-10,0,-7);l(0,7,0,10);break;
      case I::Lock:box(-7,-1,14,11,2);arc0(0,-3,4.4f,pi,tau,5.78f);l(-4.4f,-3,-4.4f,-1);l(4.4f,-3,4.4f,-1);d(0,4,1.58f);break;
      case I::Add:l(-8,0,8,0);l(0,-8,0,8);break;
      case I::Check:path({{-8,0},{-2,6},{8,-6}});break;
      case I::Star:case I::Feed:
        for(int j=0;j<4;j++){auto d=dir(j*pi*.5f);l(0,0,9*d.x,9*d.z,1.46f);}
        for(int j=0;j<4;j++){auto d=dir(j*pi*.5f+pi*.25f);l(0,0,5*d.x,5*d.z);}break;
      case I::Tower:path({{-6,9},{-4,-3},{4,-3},{6,9},{-6,9}});l(-5,5,5,1);l(-7,-3,7,-3);
        path({{-4,-3},{-4,-8},{0,-10},{4,-8},{4,-3}});break;
      case I::View:case I::Eye:
        path({{-10,0},{-5,-5},{0,-6},{5,-5},{10,0},{5,5},{0,6},{-5,5},{-10,0}});o(0,0,3);break;
      case I::Rest:box(-10,-8,20,14,2);l(0,7,0,9);l(-5,9,5,9);break;
      case I::Clock:o(0,0,9);path({{0,-5},{0,0},{4,2}});break;
      case I::Warning:o(0,0,9);l(0,-5,0,1);d(0,5,1.1f);break;
      case I::Loop:case I::Turn:arc0(0,0,8,-2.2f,3.46f);path({{-5,-9},{-5,-5},{.2f,-5}});break;
      case I::Leaf:path({{-6,6},{-7,1},{-4,-5},{9,-9},{7,3},{3,6},{-6,6},{4,-4}});l(-9,9,-4,4);break;
      case I::Shrimp:path({{10,-7},{0,-9},{-7,-6},{-10,0},{-8,6},{-3,8},{3,7},{7,9},{8,5},{3,4},{-3,3},{-4,0},{1,-1},{5,-5},{10,-7}});d(1,-5,1.23f);break;
      case I::Diamond:path({{-10,-3},{-5,-8},{5,-8},{10,-3},{0,9},{-10,-3},{10,-3}});l(-4,-3,0,9);l(4,-3,0,9);break;
      case I::Cup:path({{-6,-8},{6,-8},{5,0},{0,4},{-5,0},{-6,-8}});l(0,4,0,9);l(-4,9,4,9);path({{-6,-6},{-10,-6},{-9,-2},{-5,0}});path({{6,-6},{10,-6},{9,-2},{5,0}});break;
      case I::Arrow:l(-9,0,8,0);path({{2,-6},{8,0},{2,6}});break;
      case I::Full:for(int i:{1,-1})for(int j:{1,-1}){l(5*i,8*j,9*i,8*j);l(9*i,8*j,9*i,4*j);}break;
      case I::Help:o(0,0,9);arc0(0,-2,2.9f,-3.14f,1.46f);l(0,1,0,2);d(0,5,1);break;
      case I::Info:o(0,0,9);l(0,-1,0,5);d(0,-5,1);break;
      default:break;
    }
  }
  float measure(const wstring& s,float fontSize=18,int weight=600){
    return s.empty()?0.f:float(overlay(12,uintptr_t(s.data()),s.size(),fontSize,weight));
  }
  void button(Rect q,const wstring& caption,Tap go,Style style=Style::Dark,I mark=I::None,bool enabled=true,float sz=18,bool hold=false){
    using namespace ink;
    bool hover=hot(q)&&enabled;
    target(q,std::move(go),hold,enabled);
    float roundness=min(16.f,q.h*.32f);
    if(caption.empty())roundness=q.h*.5f;
    if(hover&&pressed)q=q.shift(0,1);
    u32 textColor=snow;
    if(!enabled){card(q,0x294050,.51f,roundness,.077f);textColor=faint;}
    else if(style==Style::Prime){
      silhouette(q,roundness);
      rect(q.shift(0,4),0x663318,1,roundness);
      rect(q.shift(0,2),0xb45b1c,1,roundness);
      gradient(q,hover?0xfff3b2:0xffe68c,1,hover?0xffb74f:0xffa133,1,true,roundness);
      strokeRect(q.inset(1.1f),lemon,.98f,roundness-1,2.2f);textColor=0x4a250d;
    }else if(style==Style::Sea){
      rect(q.shift(0,3),0x083541,1,roundness);
      gradient(q,hover?0xbdffee:0x9dfbe3,1,hover?0x64ebcf:0x47d5bc,1,true,roundness);
      strokeRect(q.inset(1),0xccfff2,.9f,roundness-1,2);textColor=0x0a3438;
    }
    else if(style==Style::Pick){card(q,hover?0x22676c:0x20565b,.95f,roundness,.05f);strokeRect(q.inset(.8f),mint,.8f,roundness,1.47f);textColor=mint;}
    else if(style==Style::Ghost){
      if(hover)rect(q,sky,.14f,roundness);textColor=hover?mint:mist;
    }else if(style==Style::Soft){
      card(q,hover?0x305264:0x1d3d4e,.94f,roundness,.067f);
    }else if(style==Style::Danger){card(q,hover?0x75433a:0x512f32,.85f,roundness,.14f);textColor=red;}
    else card(q,hover?0x1a4857:0x0b2231,hover?.98f:.89f,roundness,hover?.31f:.158f);
    float iconSize=caption.empty()?min(q.h*.57f,sz+6):sz+3;
    if(mark!=I::None&&caption.empty()){icon(mark,q.cx(),q.cy(),iconSize,textColor);return;}
    if(mark!=I::None){
      float tw=measure(caption,sz,600),space=8;
      icon(mark,q.cx()-(tw+space)*.5f,q.cy(),iconSize,textColor);
      q.x+=iconSize+space;q.w-=iconSize+space;
    }
    center(q,caption,sz,textColor,600);
  }
  void circleBtn(float x,float y,I glyph,Tap go,float sz=48,bool enabled=true,Style style=Style::Dark){
    button(mid(x,y,sz,sz),L"",std::move(go),style,glyph,enabled);
  }
  void bar(Rect q,float value,u32 color=ink::mint){
    rect(q,ink::deep,.71f,q.h*.5f);
    rect({q.x,q.y,q.w*sat(value),q.h},color,1,q.h*.5f);
  }
  void chip(Rect q,const wstring& caption,u32 color=ink::mint,float sz=15){
    rect(q,color,.124f,8);center(q,caption,sz,color,600);
  }
  void badge(float x,float y,int total){
    if(!total)return;
    float radius=total<10?11:total<100?13:16;
    dot(x,y,radius,ink::gold,1,11);center(mid(x,y,radius*2+1,24),total>=100?L"99+":str(total),12,ink::navy,700);
  }
  void key(float x,float y,const wstring& str,float width=30,float height=27){
    auto q=mid(x,y,width,height);
    card(q,ink::deep,.57f,6,.23f);
    center(q,str,14,ink::mist,600);
  }
  void coins(float x,float y,int cash,float size=20,u32 color=ink::gold){
    icon(I::Coin,x+size*.54f,y,size*1.16f);
    text({x+size*1.41f,y-size,113.f,size*2},str(cash),size,color,600);
  }
};
} // namespace tide
