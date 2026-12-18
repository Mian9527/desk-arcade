#pragma once
#include "geometry.hpp"

namespace tide::coast {
// Dahuang sits at the end of the timber pier. Local -Z points out to sea.
// Rigid meshes keep the silhouette intact while the head and curled tail move.
struct Dahuang {
  int body=0,head=0,tail=0;
  static constexpr float size=1.41f;
  static constexpr V seat{-.38f,1.003f,-25.86f};
  template<class Loader>void init(Loader& load){
    const V honey=color(0xf6a437),ochre=color(0xc96e1f),cream=color(0xffe3ae);
    const V scarlet=color(0xea2725),blue=color(0x12777d),gold=color(0xffc345);
    const V boot=color(0x723519),ink=color(0x24151b),pupil=color(0x201522);
    body=load([&](Mesh& m){
      // Haunches and the two boots hanging clear of the deck.
      m.oval({0,.21f,.045f},{.44f,.27f,.4f},blue);
      m.cone({0,.12f,0},{0,.86f,0},.436f,.315f,blue,Paint,18);
      m.rod({0,.325f,0},{0,.416f,0},.431f,boot,Paint,18);
      m.box({0,.37f,-.43f},{.17f,.113f,.035f},gold);
      for(float j:{-1.f,1.f}){
        V knee={j*.267f,.096f,-.48f},heel={j*.29f,-.235f,-.639f};
        m.rod({j*.202f,.23f,-.089f},knee,.184f,honey,Paint,12);
        m.rod(knee,heel,.158f,boot,Paint,14);
        m.rod(knee,knee+V{0,-.072f,-.032f},.19f,color(0x944822),Paint,14);
        m.oval(heel-Z*.066f,{.182f,.159f,.234f},boot);
        m.oval(heel-Z*.074f-Y*.095f,{.18f,.064f,.213f},ink);
        const V paw{.18f-.18f*j,.65f-.132f*j,-.711f+.071f*j},shoulder{.328f*j,.72f,-.046f};
        V cuff=mix(shoulder,paw,.56f);
        m.rod(shoulder,cuff,.165f,blue,Paint,12);
        m.rod(cuff,mix(shoulder,paw,.65f),.173f,cream,Paint,12);
        m.rod(mix(shoulder,paw,.63f),paw,.116f,honey,Paint,12);
        m.ball(paw,.141f,honey,Paint,14);
      }
      m.oval({0,.845f,-.032f},{.463f,.174f,.485f},scarlet,Paint,18,9);
      m.oval({0,.79f,-.062f},{.423f,.145f,.453f},color(0xc91c15),Paint,16,7);
      for(int j=0;j<5;j++){
        V a={0,.788f,-.517f},u={sinf(j*tau/5),cosf(j*tau/5),0},v={u.y,-u.x,0};
        m.triangle(a-u*.062f-v*.061f,a+u*.147f,a-u*.062f+v*.061f,gold,Signal);
      }
      // The two hands anchor a bowed cane and the line terminates at the float.
      V at={-.171f,.412f,-.591f};
      for(int i=1;i<=14;i++){
        float v=i/14.f;
        V next={-.171f+2.32f*v,.412f+3.44f*v-1.61f*v*v,-.591f-1.66f*v};
        m.cone(at,next,.042f-.022f*v,.04f-.022f*v,i%3?gold:boot,Paint,8);
        at=next;
      }
      V bob={at.x,(.042f-seat.y)/size,at.z-.13f};
      m.rod(at,bob,.009f,cream,Paint,5);m.ball(bob,.093f,scarlet,Paint,10);m.ball(bob+Y*.10f,.054f,cream);
    });
    head=load([&](Mesh& m){
      m.oval({0,0,0},{.566f,.545f,.529f},honey,Paint,22,13);
      for(float j:{-1.f,1.f}){
        m.oval({.328f*j,-.176f,-.233f},{.235f,.219f,.262f},cream,Paint,16,10);
        // Rounded folded ears, no upright points.
        m.oval({.458f*j,.295f,.021f},{.221f,.195f,.218f},ochre,Paint,14,9);
        m.oval({.554f*j,.231f,-.096f},{.201f,.281f,.161f},honey*.89f,Paint,16,10);
        m.oval({.581f*j,.131f,-.073f},{.153f,.209f,.157f},ochre);
        m.oval({.236f*j,.054f,-.47f},{.083f,.108f,.054f},pupil,Paint,13,8);
        m.ball({.23f*j-.018f,.098f,-.523f},.0245f,one,Signal);
        m.oval({.238f*j,.202f,-.433f},{.09f,.027f,.038f},boot);
      }
      m.oval({0,-.294f,-.419f},{.263f,.152f,.245f},cream,Paint,15,10);
      m.oval({0,-.263f,-.518f},{.259f,.132f,.233f},ink);
      m.oval({0,-.352f,-.715f},{.129f,.122f,.076f},color(0xff6861));
      m.oval({0,-.136f,-.493f},{.329f,.178f,.373f},cream,Paint,20,10);
      m.oval({0,-.063f,-.839f},{.14f,.104f,.089f},pupil,Paint,16,10);
      m.oval({-.034f,-.035f,-.908f},{.037f,.016f,.011f},color(0xffedcd),Signal);
    });
    tail=load([&](Mesh& m){
      V prev{};
      for(int i=1;i<=15;i++){
        const float a=i*.318f,rad=.312f-.005f*i;
        V next={-rad*sinf(a)-.07f*i,rad*(1-cosf(a)),.029f*i};
        const float r=.132f-.0018f*i;
        m.rod(prev,next,r,i>12?cream:honey,Paint,10,false);
        m.ball(next,r,i>12?cream:honey,Paint,10);prev=next;
      }
    });
  }
  void show(Scene& s,float t)const{
    const V pos=seat;
    const float facing=.32f,look=facing+.178f*sinf(t*.92f);
    s.draw(body,Mat::at(pos,facing,size));
    V normal=dir(look),up=spin(Y,normal,.042f+.037f*sinf(t*2.37f));
    up=spin(up,normal,.14f+.042f*sinf(t*1.68f));
    s.draw(head,Mat::axes(normal*size,up*size,cross(normal,up)*size,pos+V{0,1.381f+.021f*sinf(t*3.2f),0}*size));
    s.draw(tail,Mat::at(pos+yaw({-.22f,.331f,.225f},facing)*size,facing+.38f*sinf(t*4.87f),size));
    // Two fluttering scarf ends. Only the fabric moves, not the character mesh.
    Mesh& m=s.transient;
    for(float side:{0.f,1.f}){
      V prev=pos+V{-.254f,.853f,.24f}*size,across=Y*(.094f*size);
      for(int j=1;j<=9;j++){
        float u=j/9.f;
        V next=pos+V{-.254f-u*(1.23f-.3f*side),.853f+u*(.21f-.28f*side+.103f*sinf(t*3.1f-6*u+side)),.24f+.28f*u}*size;
        V end=(Y+Z*(.3f*sinf(6*u+t*3)))*((.094f-.025f*u)*size);
        m.quad(prev-across,prev+across,next+end,next-end,color(side?0xe62522:0xff4130),Paint);
        prev=next;across=end;
      }
    }
  }
};
} // namespace tide::coast
