#pragma once
#include "angler.hpp"
#include "coral.hpp"
#include "relics.hpp"
namespace tide {
struct Tackle {
  Salvage salvage;
  V floatTop,rodEnd,projectile;
  static float smoothArc(float f){return sinf(pi*sat(f));}
  static float draw(const Angler& b){
    float held=b.phase==Phase::Charge?b.t:b.drawTime;
    return smooth(0,.355f,held)*(.67f+.33f*b.charge);
  }
  static void camera(Camera& c,const Angler& b,float aspect,float t){
    float pull=b.fighting()?smooth(8,0,b.left):b.phase==Phase::Scoop?1-smooth(0,.67f,b.t):0;
    float action=b.phase==Phase::Duel?.014f*b.burst:0;
    bool casting=b.phase==Phase::Cast;
    float flight=casting?sat((b.t-b.launch)/(b.flyTime-b.launch)):0;
    float load=b.phase==Phase::Charge?draw(b):casting?draw(b)*(1-smooth(0,.31f,b.t)):0;
    float follow=casting?smooth(.014f,.29f,b.t)*(1-smooth(.36f,1,flight)):0;
    float slope=-.226f-pull*.336f+load*.038f+follow*.073f+b.yank*.06f+
                action*sinf(12*t)+.003f*sinf(t*1.8f);
    float turn=b.fighting()?b.fishYaw*.218f:
      casting?b.trueYaw*.072f*smooth(.042f,.682f,b.t/b.flyTime):
      b.phase==Phase::Wait||b.phase==Phase::Strike?b.trueYaw*.072f:0;
    V eye{0,2.49f+.014f*sinf(.97f*t)+.023f*load,-24.39f+.049f*load-.038f*follow};
    c.look(eye,eye+V{-sinf(turn),slope,-cosf(turn)},53.5f+max(0.f,1.43f-aspect)*28.f,aspect,.026f);
  }
  struct RodPose {
    V grip,shaft,side,vertical,under,axle,hanging;
    array<V,33> nodes;
    V arc(float u)const{
      float k=u*32;int i=clamp(int(k),0,31);return mix(nodes[i],nodes[i+1],k-i);
    }
    V tip()const{return nodes[32]+under*.0233f;}
  };
  static RodPose pose(const Camera& c,const Angler& b,float t){
    RodPose p;
    float strain=b.fighting()?b.strain:.068f;
    float jiggle=sinf(1.618f*t)*.007f+cosf(t*2.05f)*.004f;
    bool cast=b.phase==Phase::Cast;
    float load=b.phase==Phase::Charge?draw(b):cast?draw(b)*(1-smooth(.017f,.228f,b.t)):0;
    float punch=.54f+.46f*sqrtf(sat(b.charge));
    float drive=cast?smooth(.008f,.199f,b.t)*(1-smooth(.219f,.605f,b.t))*(.68f+.32f*punch):0;
    float stretch=cast?smooth(.009f,.092f,b.t)*(1-smooth(.094f,.194f,b.t)):0;
    float lag=cast?max(0.f,b.t-.115f):0;
    float ring=sinf(lag*24.6f)*expf(-lag*9.1f)*smooth(0,.053f,lag)*(1-smooth(.38f,.565f,lag));
    float drop=b.phase==Phase::Lost?.22f*smooth(0,.67f,b.t):0;
    float lift=b.yank*.275f+.285f*strain+.057f*(b.pressed&&b.fighting());
    float d=b.fighting()?b.fishYaw*.58f+b.side*.35f:b.heading*.5f;
    if(b.phase==Phase::Scoop)d=b.fishYaw*.53f;
    V x=c.right,y=c.up,z=c.forward;
    p.grip=c.eye+z*(.619f-.056f*load+.122f*drive)+
        x*(min(c.sx*.389f,.351f)+jiggle+.027f*b.side+.048f*load-.098f*drive)+
        y*(-.204f+.057f*lift+jiggle*.84f-drop+.047f*load+.028f*stretch-.026f*drive);
    float pitch=.344f+lift+.388f*load-.186f*drive-.082f*ring+jiggle*2-drop;
    p.shaft=unit(z+x*(.046f+d+.063f*load-.061f*drive)+y*pitch);
    p.side=unit(cross(y,p.shaft));p.vertical=unit(cross(p.shaft,p.side));
    p.under=unit(-p.vertical-p.side*(.41f+.246f*load-.154f*drive));
    p.axle=unit(cross(p.shaft,p.under));
    // Integrate a variable-curvature beam. The tip lags the accelerating grip
    // and rings after unloading, while the blank keeps its physical length.
    float flex=-strain*1.37f-.105f*b.burst-.069f*load+(.46f*stretch-.58f*ring)*punch;
    p.nodes[0]=p.grip+p.shaft*.175f;
    for(int i=1;i<=32;i++){
      float u=(i-.5f)/32.f,theta=flex*u*(.33f+.67f*u);
      float sideways=u*u*(b.burst*.19f*b.sign+.097f*ring+.09f*stretch);
      V tangent=unit(p.shaft*cosf(theta)+p.vertical*sinf(theta)+x*sideways);
      p.nodes[i]=p.nodes[i-1]+tangent*(2.52f/32);
    }
    float toss=cast?smooth(.068f,b.launch,b.t):0;
    float swing=-.17f*load-.254f*stretch+.79f*toss+.067f*sinf(t*2.39f);
    V pendulum=unit(-Y*cosf(swing)+z.withY(0)*sinf(swing)-x*(.089f*sinf(1.945f*t)+.125f*load));
    p.hanging=p.tip()+pendulum*.537f;
    return p;
  }
  static V inFlight(const Camera& c,const Angler& b,float t,const RodPose& rod){
    // During the final flick the line starts paying out. Match both the
    // position and velocity of the swinging lure to the free-flight arc.
    constexpr float start=Angler::launch-.087f;
    if(b.phase!=Phase::Cast||b.t<=start)return rod.hanging;
    const float origin=t-b.t,aspect=c.sx/c.sy;
    auto atTime=[&](float local,Camera& view){
      Angler state=b;state.t=local;
      camera(view,state,aspect,origin+local);
      return pose(view,state,origin+local);
    };
    Camera release;
    const auto end=atTime(b.launch,release);
    const V target=b.bob();
    const V heading=unit((target-end.tip()).withY(0));
    const V from=end.tip()+heading*(.39f+.48f*b.charge)-Y*(.38f-.096f*b.charge);
    const float duration=b.flyTime-b.launch;
    const V wind=release.right*(b.wind*b.castMeters*.048f);
    const V velocity=(target-from-wind)/duration+Y*(4.905f*duration);
    if(b.t<b.launch){
      Camera view;
      const float durationHeld=b.launch-start,u=(b.t-start)/durationHeld;
      const V begin=atTime(start,view).hanging;
      const V next=atTime(start+.001f,view).hanging;
      const V prior=atTime(start-.001f,view).hanging;
      const V speed=(next-prior)*500.f;
      return mix(begin,from,smooth(0,1,u))+
        (speed*(1-u)-velocity*u)*(durationHeld*u*(1-u));
    }
    float elapsed=clamp(b.t-b.launch,0.f,duration),u=elapsed/duration;
    return mix(from,target,u)+Y*(4.905f*elapsed*(duration-elapsed))-wind*(u*(1-u));
  }
  V rings[3]{};
  void ripples(Scene& s,const Angler& b,float time){
    if(b.lastRipple>=0&&b.lastRipple<8)s.env.splash={b.ripple,b.lastRipple};
    Rand rng(8841);
    auto& m=s.transient;
    for(int i=0;i<3;i++){
      rings[i]=b.spot(i);
      if(b.phase>Phase::Charge)continue;
      for(int j=0;j<12;j++){
        float angle=rng(0,tau);V q=dir(angle);
        float radius=rng(.49f,1.43f)+sinf(time*.83f+i)*.22f;
        float traveling=fmodf(rng(0,4.1f)+time,4.1f);
        V p=rings[i]+q*radius+dir(angle+pi*.5f)*(.61f*sinf(time*1.62f+j));
        float a=sat(1-traveling/.95f);
        if(a>.03f&&a<.99f){
          m.circle(p+Y*.018f,Y,.05f+.43f*(1-a),.011f*a+.002f,color(0xc2ede6),Foam,19,4);
          for(int k=0;k<7;k++){
            float f=traveling*(1+.094f*k);
            s.drop(p+Y*max(0.f,f*2.1f-4.9f*f*f)+dir(k*2.4f)*f*.71f,.027f,color(0xe9fcff),a,0);
          }
        }
      }
    }
    if(b.lastRipple<1.08f){
      V p=b.ripple;
      for(int i=0;i<98;i++){
        float life=rng(.08f,.89f);float t=b.lastRipple;
        float dy=4.9f*(life-t)*t,dx=rng(.4f,2.55f)*t;
        if(dy<0)continue;
        V q=p+dir(rng(0,tau))*dx+Y*dy;
        float r=rng(.011f,.05f);
        s.drop(q,r,color(0xf0fcff),1-t/life,0,1.42f);
        if((i%7)==0)m.ball(q,r*.45f,one,Foam,5);
      }
    }
  }
  void tackle(Scene& s,const Angler& b,const Economy& eco,float t){
    using namespace coast;
    auto& c=s.cam;auto& m=s.transient;
    V carbon=color(0x182331),bronze=color(0xc69753),copper=color(0xc05b31),silver=color(0xc5cdca),rubber=color(0x212024);
    if(eco.a.gear[5]>=1)carbon=color(0x10454d);
    if(eco.a.gear[5]>=2)copper=color(0xd19d4f);
    if(eco.a.gear[6]>=1)bronze=color(0xf2c788);
    float strain=b.fighting()?b.strain:.068f;
    float reel=b.spool*5.35f;
    const auto rod=pose(c,b,t);
    V grip=rod.grip,shaft=rod.shaft,side=rod.side,under=rod.under,axle=rod.axle,x=c.right;
    auto gripAt=[&](float distance){return grip+shaft*distance;};
    auto handle=[&](float a,float b,float r,float h,V tint,int mat){
      m.cone(gripAt(a),gripAt(b),r,h,tint,mat,19,true,.2f);
    };
    handle(-.49f,-.062f,.024f,.024f,rubber,Paint);
    handle(-.085f,-.057f,.027f,.025f,carbon,Metal);
    handle(-.057f,.109f,.023f,.022f,carbon,Metal);
    handle(.098f,.182f,.025f,.021f,wood,Timber);
    for(float i:{-.111f,-.104f,-.071f,.035f,.097f,.102f,.161f,.178f,.189f})handle(i,i+.0038f,.0254f,.0254f,bronze,Metal);
    for(int i=0;i<18;i++)handle(-.087f-.0087f*i,-.089f-.0087f*i,.0247f,.0247f,rubber,Paint);
    // Spinning reel. The crank, bail wire and spool have different gear ratios.
    V joint=gripAt(.041f)+under*.105f;
    m.beam(gripAt(.059f),joint,.026f,.033f,carbon,Metal,side);
    m.rod(gripAt(.036f)+under*.018f,joint,.011f,bronze,Metal,12);
    m.cone(joint-shaft*.047f,joint+shaft*.053f,.035f,.042f,carbon,Metal,20);
    m.rod(joint-axle*.047f,joint+axle*.047f,.029f,silver,Metal,18);
    V winding=unit(-under*sinf(reel)+shaft*cosf(reel));
    V handleAxis=joint-axle*.061f;
    if(dot(axle,x)<0)handleAxis=joint+axle*.061f;
    V extremity=handleAxis+winding*.071f-side*.023f;
    m.rod(joint,handleAxis,.012f,carbon,Metal,14);m.rod(handleAxis,extremity,.006f,bronze,Metal,9);
    m.rod(extremity,extremity-side*.052f,.012f,rubber,Paint,14);
    V hub=joint+shaft*(.079f+.009f*sinf(reel));
    m.rod(hub-shaft*.055f,hub+shaft*.037f,.034f,bronze,Metal,20);
    m.rod(hub-shaft*.016f,hub+shaft*.025f,.035f,color(0x8fae93),Paint,20);
    for(int i=0;i<12;i++)m.circle(hub+shaft*(.024f-.0033f*i),shaft,.035f,.00083f,one*.74f,Paint,17,4);
    for(float u:{-.04f,-.018f,.029f})m.rod(hub+shaft*u,hub+shaft*(u+.004f),.039f,carbon,Metal,20);
    m.circle(hub+shaft*.019f,unit(winding+under*.23f+shaft*.31f),.049f,.00188f,silver,Metal,20,5);
    V prev=hub+under*.026f+shaft*.041f;
    auto arc=[&](float u){return rod.arc(u);};
    V last=arc(0);
    for(int i=1;i<=32;i++){
      float u=i/32.f;V p=arc(u);
      m.cone(last,p,.0031f+.017f*(1-u+.03125f),.0031f+.017f*(1-u),carbon,Metal,12,false);
      last=p;
    }
    for(float u:{.089f,.281f,.446f,.603f,.762f,.895f,1.f}){
      V p=arc(u),n=unit(arc(u+.004f)-arc(u-.004f));
      float radius=.0044f+.021f*(1-u),width=.0049f+.0176f*(1-u);
      V center=p+under*(radius+.014f+width);
      m.rod(p-n*.026f,p+n*.013f,width,copper,Metal,10);
      m.rod(p+n*.013f,p+n*.018f,width*1.043f,silver,Metal,10);
      m.rod(p-n*.026f,center-under*radius,.0026f,silver,Metal,6);
      m.circle(center,n,radius,.00258f,silver,Metal,14,4);
      m.rod(prev,center,.00103f,color(0xd4eeeb),Line,4,false);
      prev=center;
    }
    rodEnd=prev;
    V floatP=inFlight(c,b,t,rod);
    bool water=b.phase>=Phase::Wait&&b.phase<=Phase::Duel;
    float air=b.phase==Phase::Cast?sat((b.t-b.launch)/(b.flyTime-b.launch)):0;
    if(water){
      floatP=b.bob();
      floatP.y=.017f*sinf(t*6+.54f)+.017f*cosf(t*3.47f);
      if(b.phase==Phase::Wait)floatP.y=floatP.y*smooth(0,.097f,b.t)-.189f*expf(-b.t*5.4f)*sinf(b.t*16.7f);
      floatP.y-=b.nibble()*.134f;
      if(b.phase==Phase::Strike)floatP.y-=.415f*smooth(0,.14f,b.t);
      if(b.fighting())floatP.y=-.24f;
    }
    projectile=floatP;
    float scale=clamp(dist(floatP,c.eye)*.126f,1.f,3.51f);
    floatTop=floatP+Y*.193f*scale;
    if(b.phase!=Phase::Scoop&&b.phase!=Phase::Lost){
      V d=unit(Y*(1.f+.21f*sinf(8*t))+X*(.12f*sinf(5*t)));
      float lean=smoothArc(air)*1.28f;
      d=unit(d*cosf(lean)-c.forward*sinf(lean)+x*(b.wind*.12f*lean));
      V p=floatP;
      if(!b.fighting()&&b.phase!=Phase::Strike){
        size_t base=m.points.size();
        m.oval({}, {.029f*scale,.069f*scale,.029f*scale},white,Enamel,12,8);
        V axis=unit(cross(d,Z)),perp=cross(axis,d);
        for(size_t j=base;j<m.points.size();++j){
          auto rotate=[&](V v){return axis*v.x+d*v.y+perp*v.z;};
          auto& v=m.points[j];v.p=p+rotate(v.p);v.n=rotate(v.n);
        }
        m.rod(p-d*.103f*scale,p+d*.183f*scale,.0062f*scale,carbon,Paint);
        m.cone(p+d*.021f*scale,p+d*.067f*scale,.029f*scale,.013f*scale,red,Signal);
        m.rod(p+d*.119f*scale,p+d*.158f*scale,.007f*scale,color(0xff802c),Lamp);
        m.rod(p+d*.17f*scale,p+d*.203f*scale,.007f*scale,color(0xeafe57),Signal);
        if(!water){
          V bottom=p-d*(.318f-.078f*smoothArc(air));
          m.rod(p,bottom,.0015f,one*.78f,Line,5);
          m.ball(bottom,.016f,b.bait>=0?bronze:color(0xb0583a),Paint,10);
        }
      }
      float sag=water&&!b.fighting()?.137f:b.fighting()?.058f*(1-sat(strain)):.038f;
      V anchor=b.fighting()?p.withY(.028f):b.phase==Phase::Strike?p.withY(.001f):p+d*.179f*scale;
      // The loop pays out from the last guide and tightens on touchdown.
      float arcSize=smoothArc(air), span=dist(prev,anchor);
      if(b.phase==Phase::Cast)sag+=.099f*smooth(.71f,1,air);
      if(b.phase==Phase::Wait)sag+=.089f*sinf(10*b.t)*expf(-3.8f*b.t);
      V prevLine=prev;
      for(int i=1;i<=28;i++){
        float u=i/28.f,envelope=4*u*(1-u);
        float loop=arcSize*(.089f+.019f*span)*sinf(5.47f*u-air*6.32f);
        V q=mix(prev,anchor,u)+Y*((loop-sag)*envelope)+x*(envelope*arcSize*(b.wind*.096f+.118f*sinf(8*u-air*5)));
        m.rod(prevLine,q,.00147f+.00013f*span,color(0xe4ffe8),Line,5,false);
        prevLine=q;
      }
    }
  }
  void battle(Scene& s,const Angler& b,const Economy& eco,const array<int,24>& models,float t){
    auto& c=s.cam;
    if(b.phase!=Phase::Caught)tackle(s,b,eco,t);
    ripples(s,b,t);
    if(b.relic&&(b.fighting()||b.phase==Phase::Scoop||b.phase==Phase::Caught)){
      if(!b.fighting()||b.left<3.6f)salvage.show(s,b,t);
      return;
    }
    if(b.phase==Phase::Duel||b.phase==Phase::Scoop){
      V fish=b.bob();
      float jump=b.jump(),size=.68f+sqrtf(b.grams*.000026f)+.112f*rarity(b.id);
      float nose=jump*.78f+.16f*sinf(b.t*2.f);
      V forward=unit(c.right*(b.sign*(.36f+.65f*b.burst))+Y*nose+Z*(1-b.burst*.78f));
      fish.y=-.274f+.12f*b.strain+1.27f*jump+.096f*cosf(t*6);
      if(b.phase==Phase::Scoop){float u=smooth(0,.71f,b.t);
        fish=mix(fish,c.eye+c.forward*1.6f,u);fish.y+=smoothArc(u);
        forward=unit(mix(forward,c.right,u));size=mix(size,1.f,u);}
      fauna::display(s,models[b.id],fish,forward,size,b.spool*2+t*9,.232f,b.id,b.shiny,false,b.burst*.5f*sinf(t*8));
      for(int j=0;j<49;j++){
        float age=fmodf(j*.715f+t,.66f);
        V p=fish.withY(.014f)+dir(j*2.34f)*(.23f+age*.34f)+Z*age*.59f;
        p.y+=smoothArc(age/.66f)*(.1f+.24f*b.burst)*hash01(j);
        s.drop(p,.016f+.053f*hash01(j*23),color(0xe0fbff),.72f*(1-age/.66f),0);
      }
    }
    if(b.phase==Phase::Caught){
      float angle=.16f+.365f*sinf(.927f*t);
      V face=c.right*cosf(angle)-c.forward*sinf(angle)+c.up*(.055f*sinf(1.21f*t));
      V center=c.eye+c.forward*1.44f+c.up*(.083f+.013f*cosf(t));
      float scale=min(1.03f,c.sx*1.27f)*(b.id==23?.81f:b.id==14?.788f:species[b.id].tall>.367f?.89f:.974f);
      fauna::display(s,models[b.id],center,face,scale,t*3.15f,.083f,b.id,b.shiny,false,.047f*sinf(t));
      for(int i=0;i<49;i++){
        float age=fmodf(t*.35f+hash01(i*4215),1.f);
        V p=center+c.right*((hash01(i*841)-.5f)*1.4f)+c.up*((age-.5f)*.537f)-c.forward*.18f;
        s.drop(p,.012f*hash01(i*124),b.shiny?color(0xffca6b):color(0xd4f9ff),smoothArc(age),0);
      }
    }
  }
};
} // namespace tide
