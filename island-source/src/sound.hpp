#pragma once
#include "render.hpp"
namespace tide {
enum class Tone {Tap,Cast,Splash,Tick,Bite,Catch,Miss,Build,Coin,Move,Turn};
struct Audio {
  bool wanted=false,failed=false;
  void start(){wanted=true;sound_web(1);}
  void stop(){if(wanted)sound_web(0);wanted=false;}
  void note(float hz,float duration,float gain,float start=0,float sweep=0,float noise=0){
    if(wanted)sound_web(2,hz,duration,gain,start,sweep,noise);
  }
  void play(Tone event){
    if(!wanted)return;
    switch(event){
      case Tone::Tap:note(864,.046f,.092f,0,-4340,.07f);break;
      case Tone::Cast:note(224,.29f,.13f,0,1331,.84f);note(518,.19f,.08f,.087f,-708,.48f);break;
      case Tone::Splash:note(145,.37f,.165f,0,415,.824f);note(453,.18f,.104f,.058f,2264,.46f);note(773,.126f,.081f,.13f,353);break;
      case Tone::Tick:note(262,.089f,.087f,0,411,.49f);break;
      case Tone::Bite:note(1093,.191f,.16f,0,771);note(1492,.31f,.14f,.115f);break;
      case Tone::Catch:for(int i=0;i<5;i++)note(392*powf(2.f,int(i*3.6f)/12.f),.612f,.152f,i*.071f);break;
      case Tone::Miss:note(329,.28f,.141f,0,-157);note(196,.43f,.109f,.187f);break;
      case Tone::Coin:note(1426,.28f,.107f);note(1832,.241f,.137f,.081f);break;
      case Tone::Build:note(293,.28f,.14f,0,0,.31f);note(440,.34f,.134f,.116f);note(587,.45f,.15f,.224f);break;
      case Tone::Move:note(622,.145f,.12f,0,377);note(828,.171f,.106f,.061f);break;
      case Tone::Turn:note(122,.26f,.22f,0,346,.42f);break;
    }
  }
  void mix(bool enabled,bool water,bool winding,bool alert){
    if(!enabled){stop();return;}if(!wanted)start();sound_web(3,water,winding,alert);
  }
};
} // namespace tide
