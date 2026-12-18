#pragma once
#include "tackle.hpp"
#include "moonbay.hpp"
#include "dahuang.hpp"

namespace tide {
enum class Place {Home,Jetty,Gallery};
namespace coast {
inline void upgrades(Mesh& m,int key,int grade){
  if(key==0){
    // Sea cages alongside the original pond.
    V center={-18.78f-grade*3.85f,.293f,-12.87f+grade*.86f};
    for(int k:{0,1}){
      V p=center-Z*(k*3.22f);
      for(int j:{-1,1}){
        m.box(p+X*(1.56f*j),{.211f,.161f,3.35f},wood,Deck);
        m.box(p+Z*(1.56f*j),{3.35f,.161f,.21f},board,Deck);
        for(int i:{-1,1}){
          V q=p+X*(1.56f*j)+Z*(1.56f*i);
          m.rod(q-Y*.7f,q+Y*.63f,.086f,oak,Timber);m.ball(q+Y*.66f,.156f,white);
        }
      }
      for(int j=0;j<7;j++)m.rod(p+V{-1.6f+j*.5f,-.06f,-1.56f},p+V{-1.6f+j*.5f,-.06f,1.56f},.012f,rope,Paint,4);
      m.rod(p+V{-1.56f,.6f,-1.56f},p+V{-1.56f,2.5f,-1.56f},.046f,wood,Timber);
      m.triangle(p+V{-1.56f,2.49f,-1.56f},p+V{-.597f,2.38f,-1.436f},p+V{-1.56f,1.98f,-1.56f},red);
    }
  }
  if(key==1){
    V p={grade==0?-5.61f:4.76f,0,-5.14f};p.y=landHeight(p.x,p.z);
    for(int i:{-1,1})for(int j:{-1,1}){
      V q=p+V{i*1.42f,0,j*.77f};m.rod(q-Y*.47f,q+Y*2.86f,.066f,oak,Timber);
    }
    for(int i=0;i<6;i++){
      V q=p+V{(i-2.5f)*.56f,2.81f,0};
      for(int j:{-1,1})m.beam(q+Y*.63f,q+Z*(j*1.05f),.58f,.084f,i%2?white:teal,Paint,X);
      m.oval(q-Z*1.06f,{.28f,.26f,.057f},i%2?white:teal);
    }
    m.box(p+Y*.53f,{3,.96f,1.55f},wood,Deck);
    for(int j=-1;j<=1;j++)crate(m,p+Y*1.056f+X*(j*.911f),.85f,.31f,1.25f,board);
  }
  if(key==2){
    V p={grade==0?6.7f:15.21f,0,6.94f};p.y=landHeight(p.x,p.z);
    m.rod(p-Y,p+Y*3.57f,1.35f,ivory,Plaster,19);
    m.cone(p+Y*3.46f,p+Y*4.69f,1.54f,.105f,red,Tile,19);
    m.circle(p+Y*3.47f,Y,1.37f,.061f,teal,Metal,19);
    window(m,p+V{0,1.61f,-1.34f},.78f,1.064f,0,true);
  }
  if(key==3){
    V p=museum+V{grade==0?5.41f:-5.28f,-.26f,-1.38f};
    m.rod(p-Y*2,p+Y*2.66f,1.899f,white,Plaster,24);
    m.rod(p+Y*.72f,p+Y*2.47f,1.921f,one,Glass,24);
    m.oval(p+Y*2.63f,{2,1.61f,2},color(0xb7def2),Glass,24,13);
    for(int i=0;i<12;i++){
      V q=p+dir(i*pi/6)*1.922f;
      m.rod(q+Y*.56f,q+Y*2.67f,.053f,ivory,Paint,6);
    }
    m.circle(p+Y*2.62f,Y,2,.15f,teal,Metal,24);
  }
}
inline void gull(Mesh& m,V pos,V toward,float span,float phase,V hue){
  V fw=unit(toward),right=unit(cross(fw,Y));
  float lift=.24f*sinf(phase);
  for(int sign:{-1,1}){
    V tip=pos+(right*(sign*.54f)+Y*lift-fw*.14f)*span;
    V joint=pos+(right*(sign*.295f)+Y*(.12f+lift*.46f)+fw*.05f)*span;
    m.triangle(joint,tip,joint-fw*(span*.119f),hue);
    m.quad(pos,joint,joint-fw*(span*.119f),pos-fw*(.16f*span),hue);
    m.triangle(tip,mix(tip,joint,.24f),mix(tip,joint-fw*(span*.121f),.26f),slate);
    m.triangle(pos,pos-fw*(.22f*span)+right*(.059f*span*sign),pos-fw*(.26f*span),hue);
  }
}
} // namespace coast
struct Orbit {
  float heading=-.049f,angle=.202f,distance=55.5f;
  float targetHeading=heading,targetAngle=angle,targetDistance=distance;
  V2 pan{};
  void drag(float dx,float dy,float h){
    // Store the displacement in screen heights. The camera and pivot move
    // together, so both near and distant buildings follow the mouse.
    pan.x=clamp(pan.x+dx/h,-.47f,.47f);
    pan.y=clamp(pan.y+dy/h,-.193f,.32f);
  }
  void orbit(float dx,float dy){targetHeading-=dx*.0061f;targetAngle=clamp(targetAngle+dy*.0032f,.12f,1.18f);}
  void zoom(float ticks){targetDistance=clamp(targetDistance*expf(-ticks*.105f),28.f,80.f);}
  void reset(){targetHeading=-.049f;targetAngle=.202f;targetDistance=55.5f;pan={};}
  void update(float dt){
    heading=approach(heading,targetHeading,12.6f,dt);angle=approach(angle,targetAngle,12.6f,dt);
    distance=approach(distance,targetDistance,11.3f,dt);
  }
  void camera(Camera& c,float aspect,float t)const{
    V target={0,1.95f,0};
    float a=angle+.0026f*sinf(.79f*t);
    V delta={sinf(heading)*cosf(a),sinf(a),-cosf(heading)*cosf(a)};
    float height=max(0.f,1.59f-aspect)*20.f;
    V right=unit(cross(Y,-delta)),up=cross(-delta,right);
    V shift=(up*pan.y-right*pan.x)*(2*distance*tanf(rad(39+height)*.5f));
    shift.y=max(shift.y,1.9f-target.y-delta.y*distance);
    target+=shift;
    V eye=target+delta*distance;
    c.look(eye,target,39+height,aspect,.101f);
  }
};
struct World {
  Scene s;
  Orbit orbit;Tackle rig;reef::School aquarium;
  coast::MoonBay bay;
  coast::Dahuang dog;
  float time=1.31f;
  array<int,24> models{};
  int thumbnails=0;
  static constexpr int photoW=376,photoH=244;
  int backdrop=0,ground=0,rocks=0,trees=0,buildingsMesh=0,tower[2]{},jetty=0,rotor=0,boat=0,coral=0,levels[4][2]{};
  Place lastPlace=Place::Home;
  struct Cape {V center;float radius;int mesh;};
  vector<Cape> horizon;
  bool simplified=false;
  void init(Renderer& r){
    using namespace coast;
    Mesh m;
    auto load=[&](auto fn){m.clear();fn(m);return r.load(m);};
    for(int j=0;j<24;j++)models[j]=load([&](Mesh& m){fauna::specimen(m,j);});
    rig.salvage.init(load);
    Scene sheet;
    sheet.cam.look({0,3,-14},{0,3,0},44,4.f*photoW/(6.f*photoH),.04f,Y,6);
    sheet.env.sun=unit({.39f,.73f,-.87f});sheet.env.haze={.19f,.3f,.34f};
    sheet.env.fog=0;sheet.env.light={1,.945f,.86f};sheet.env.intensity=1.19f;sheet.env.ambient={.51f,.63f,.78f};
    for(int j=0;j<24;j++){
      float dx=(j%4-1.5f)*photoW/float(photoH)-(j==23?.06f:0);
      V p={dx,5.5f-j/4,0};
      fauna::display(sheet,models[j],p,X-Z*.14f,j==14?1.18f:j==23?1.113f:1.384f,2.43f+j*.66f,.075f,j);
    }
    thumbnails=r.portraitSheet(sheet,4*photoW,6*photoH);
    m.simplified=simplified=r.warp;
    m.clear();
    summits(m,[&](V pos,float radius){
      horizon.push_back({pos,radius,r.load(m)});m.clear();
    });
    ground=load(coast::ground);rocks=load(coast::rocks);
    trees=load(greenery);
    buildingsMesh=load([](Mesh& m){fishPond(m);market(m);coast::aquarium(m);workshop(m);});
    jetty=load(wharf);rotor=load(coast::rotor);boat=load(sailboat);
    for(int i=0;i<2;i++){
      tower[i]=load([&](Mesh& m){lightHouse(m,i);});
      for(int j=0;j<4;j++)levels[j][i]=load([&](Mesh& m){coast::upgrades(m,j,i);});
    }
    coral=load(reef::scenery);
    bay.init(load);dog.init(load);
  }
  void settings(bool fishing,int site){
    auto& e=s.env;
    if(fishing&&site==2){
      e.timeOfDay=2;e.sun=unit({-.183f,.108f,-1});
      e.light={1.11f,.742f,.357f};e.ambient={.174f,.382f,.492f};
      e.haze={.105f,.252f,.267f};e.intensity=.956f;e.wind=.581f;
      for(int i=0;i<375;i++){
        V v=unit({hash01(55*i)*2.31f-1.155f,hash01(i*79)*.352f+.013f,-1});
        if(dot(v,e.sun)>.9977f)continue;
        s.drop(s.cam.eye+v*309,.075f+.491f*hash01(323*i),one,.63f+.34f*sinf(time*.77f+i*2.67f),0);
      }
    }else if(fishing&&site==1){
      e.timeOfDay=1;e.sun=unit({.28f,.129f,-1});
      e.light={1,.62f,.36f};e.haze={.916f,.571f,.394f};e.ambient={.52f,.41f,.44f};
      e.intensity=1.51f;e.wind=.72f;
      s.drop(s.cam.eye+e.sun*310.f,33.f,color(0xffae50),.56f,2);
    }else{
      e.sun=unit(fishing?V{.61f,.733f,-.82f}:V{-.712f,.83f,-.594f});
      e.light={1,.91f,.782f};e.ambient={.48f,.584f,.728f};e.haze={.736f,.813f,.886f};
      e.intensity=1.376f;e.wind=fishing?.625f:.683f;
    }
    e.center=fishing?V{0,0,-33}:V{0,2,0};e.shadowSpan=fishing?74.f:72.f;
    e.fog=fishing?.0061f:.0057f;
    e.time=time;
  }
  void outside(bool fishing,const Economy& eco){
    using namespace coast;
    float t=time;
    // Coarse frustum test on each headland, shared by the scene and its reflection.
    for(const auto& cape:horizon){
      V delta=cape.center-s.cam.eye;
      float forward=dot(delta,s.cam.forward);
      float lateral=abs(dot(delta,s.cam.right));
      if(lateral<=forward*s.cam.sx+cape.radius*sqrtf(1+s.cam.sx*s.cam.sx))
        s.draw(cape.mesh,Mat::axes(),{},false,!simplified);
    }
    if(!fishing){
      dog.show(s,time);
      s.draw(ground);s.draw(trees,Mat::axes(),{},true,!simplified);s.draw(buildingsMesh);s.draw(tower[eco.a.gear[4]]);
      float a=t*.369f+.68f;
      s.draw(rotor,Mat::axes({cosf(a),sinf(a),0},{-sinf(a),cosf(a),0},Z,hub()));
      s.draw(boat,Mat::at({-11.054f,.01f+.066f*sinf(t*1.97f),-18.93f},-.33f+.037f*sinf(t*.925f),.563f));
      for(int i=0;i<4;i++)for(int n=0;n<eco.a.gear[i];n++)s.draw(levels[i][n]);
      if(eco.a.gear[4]){
        V p=beacon+Y*10.97f;
        s.drop(p,3.f,color(0xffda80),.88f,2);
        V ray=dir(t*1.024f);
        for(int j=0;j<24;j++)s.drop(p+ray*(1.142f+j*.63f),.345f+j*.061f,color(0xffdf97),.389f*(1-j/24.f),2);
      }
      for(auto& f:eco.fish)if(f.zone==PondZone){
        float a=t*(.35f+.064f*hash01(f.uid*92))+f.uid*2.311f;
        V p=nursery+V{cosf(a)*3.23f,-.035f+.061f*sinf(t*.875f+f.uid),sinf(a)*1.946f};
        fauna::display(s,models[f.id],p,{-3.23f*sinf(a),.008f,1.946f*cosf(a)},.91f+.26f*f.age,t*3.46f+f.uid,.149f,f.id,f.shine);
      }
    }
    s.draw(rocks);s.draw(jetty);
    if(s.env.timeOfDay==2)bay.night(s,t,tower[1]);
    else{
      float farX=21.58f+9.5f*sinf(t*.023f);
      s.draw(boat,Mat::at({farX,.022f+.093f*sinf(t*1.516f),-87},-.33f+.038f*sinf(t),.814f),{},false);
      s.draw(boat,Mat::at({-42+8.36f*sinf(t*.017f+3),.01f,-121},2.81f,.61f),{},false);
      for(int i=0;i<11;i++){
        float a=t*.092f+i*.186f+1.037f;
        V p={cosf(a)*42,7.48f+5.35f*hash01(i*37)+.63f*sinf(t*.719f+i),sinf(a)*17.f+(fishing?-106.f:17.f)};
        gull(s.transient,p,{-sinf(a),0,cosf(a)},.87f+hash01(i)*.57f,t*4.1f+2.42f*i,fishing?slate:ivory);
      }
    }
  }
  void advance(Place scene,float dt){
    time+=dt;
    if(scene==Place::Home)orbit.update(dt);
    if(scene==Place::Gallery)aquarium.update(dt);
  }
  void prepare(Place scene,const Economy& eco,const Angler& b,float aspect){
    s.clear();s.env=Environment{};s.env.time=time;
    if(scene==Place::Gallery){
      aquarium.camera(s.cam,aspect);
      aquarium.render(s,models,coral,eco.a.night);
    }else{
      bool fishing=scene==Place::Jetty;
      if(fishing)rig.camera(s.cam,b,aspect,time);else orbit.camera(s.cam,aspect,time);
      settings(fishing,b.site);outside(fishing,eco);
      if(fishing){
        s.env.portrait=b.phase==Phase::Caught?1.f:0.f;
        if(b.relic&&(b.phase==Phase::Caught||(b.phase==Phase::Scoop&&b.t>.45f)))
          s.env.portrait=1.f+smooth(.45f,.97f,b.t+(b.phase==Phase::Caught?.70f:0.f));
        rig.battle(s,b,eco,models,time);
      }
    }
    lastPlace=scene;
  }
};
} // namespace tide
