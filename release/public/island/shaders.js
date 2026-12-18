// GLSL ES 3.00. Off-screen passes use the original top-down coordinates.
export const vertex = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

layout(location=0) in vec3 vPos;
layout(location=1) in vec3 vNormal;
layout(location=2) in vec2 vTex;
layout(location=3) in vec4 vTint;
layout(location=4) in float vMaterial;
out vec3 wp0,n0;
out vec2 st0;
out vec4 tint0;
flat out float mat0;
void main(){
  st0=vTex;tint0=vTint;mat0=vMaterial;
  vec3 p=vPos,n=vNormal;
  if(motion.w>0.0){
    if(mat0==26.0||mat0==27.0){
      // The root remains in the skin. The distal edge sculls in mirrored arcs.
      float sideSign=sign(p.z),reach=st0.y;
      float sweep=motion.x*1.24-1.18*reach-st0.x*.41;
      float paddle=(mat0==26.0?.018:.006)*reach*reach;
      p.z+=sideSign*paddle*sin(sweep);
      p.y+=paddle*.64*cos(sweep);
      p.x+=paddle*.44*(1.0+sin(sweep));
      n.x+=sideSign*n.z*reach*.18*sin(sweep);
    }
    // A wave of increasing amplitude travels towards the tail.
    float u=saturate(.46-p.x);
    float k=motion.x-5.8*u;
    float w=motion.y;
    float bend=w*u*u;
    p.z+=sin(k)*bend;
    p.x+=.36*bend*(1.0-cos(k))*u;
    n.x+=n.z*(w*u*(2.0*sin(k)-5.8*u*cos(k)));
    if(mat0==15.0)p.z+=w*.085*st0.y*st0.y*sin(motion.x*1.48+p.y*6.0);
  }else if(mat0==11.0||mat0==12.0||mat0==24.0) {
    float amp=mat0==11.0?.055:mat0==24.0?.16:.035;
    float w=eye.w*(mat0==24.0?.77:1.69)+p.z*.68+p.x;
    p.xz+=vec2(sin(w)+sin(w*.58),cos(.91*w))*(amp*st0.y);
  }

  vec4 modelPos=world*vec4(p,1.);
  wp0=modelPos.xyz;
  n0=mat3(world)*n;
#ifdef SHADOW
  vec4 clip=lightVP*modelPos;
  if (mat0==25.) clip=vec4(2.,2.,2.,1.);
#else
  vec4 clip=vp*modelPos;
#endif
  gl_Position=vec4(clip.x,-clip.y,clip.z*2.-clip.w,clip.w);
}
`;
export const screen = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

out vec2 st0;
void main(){
  vec2 corner=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  st0=corner;
#ifdef DISPLAY
  st0.y=1.-corner.y;
#endif
  gl_Position=vec4(corner*2.-1.,0.,1.);
}
`;
const moonSky = `
  if(ambient.w>1.5&&haze.w<.5){
    // Broken cloud, lunar seas, and a warm corona above the phosphorescent bay.
    vec2 cloudUV=d.xy*vec2(.135,1.12)+vec2(.15+eye.w*.0018,.39);
    float cloud=textureLod(ripples,cloudUV,1.3).b;
    cloud=.78*cloud+.22*textureLod(ripples,cloudUV*2.61+vec2(0.0,eye.w*.0011),.72).b;
    float mask=smoothstep(.47,.75,cloud)*(1.0-smoothstep(.06,.29,d.y));
    float dist=length(d-sun.xyz);
    float halo=exp(-6.85*dist);
    c=c*vec3(.174,.454,.43)+vec3(.003,.022,.042);
    c=mix(haze.rgb*.81,c,smoothstep(-.026,.118,d.y));
    c+=vec3(.09,.25,.196)*smoothstep(.18,.86,cloud)*.316;
    c+=vec3(1.0,.51,.15)*(.19*halo+.53*halo*halo);
    if(dist<.067){
      vec2 plate=(d.xy-sun.xy)*2.93+vec2(.44,.28);
      float rock=textureLod(ripples,plate,.4).b;
      float fine=textureLod(ripples,plate*3.92,0.0).b;
      float maria=smoothstep(.36,.53,.711*rock+.289*fine);
      vec3 disc=mix(vec3(.91,.58,.186),vec3(1.0,.85,.462),maria);
      disc+=vec3(.16,.21,.161)*smoothstep(.051,.063,dist)+.119*(fine-.46);
      c=mix(c,disc,1.0-smoothstep(.061,.063,dist));
    }
    c=mix(c,vec3(.026,.118,.149)+vec3(.37,.231,.107)*halo,mask*.69);
    return c;
  }
  if(ambient.w>1.5)c*=vec3(.43,.55,.74);`;
export const mesh = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

uniform sampler2DArray materials;
uniform sampler2D sky,ripples,frame,depthMap,mirror;
uniform sampler2DShadow sunDepth;
in vec2 st0;
out vec4 result;
const float PI=3.14159265;
const vec3 up=vec3(0.0,1.0,0.0);
vec2 environmentUV(vec3 d){
  return vec2(atan(d.x,d.z)*.15915494+.5+lightColor.w,.5-asin(clamp(d.y,-.99999,.99999))*.31830989);
}
vec3 atmosphere(vec3 d){
  vec3 c=textureLod(sky,environmentUV(d),.15).rgb;
  float s=saturate(dot(d,sun.xyz));
${moonSky}
  else if(ambient.w>.5)c=pow(abs(c),vec3(.95,1.14,1.34))*vec3(1.0,.93,.94);
  else {
    // Keep the moving cloud silhouettes but tint the sky in gouache blues.
    float cloud=smoothstep(.61,.885,dot(c,vec3(.33,.54,.13)));
    vec3 wash=mix(vec3(.52,.839,.941),vec3(.052,.489,.807),smoothstep(.015,.61,d.y));
    c=mix(c,mix(wash,vec3(1.0,.953,.839),cloud),.72);
  }
  c=mix(haze.rgb,c,smoothstep(-.055,.085,d.y));
  c+=pow(s,55.0)*lightColor.rgb*.08;
  return c+smoothstep(.99983,.99992,s)*lightColor.rgb*.73;
}
vec3 waterColumn(vec3 d){
  float a=saturate(d.y*.78+.57);
  vec3 c=mix(haze.rgb*.42,haze.rgb*1.2,a);
  return c+pow(saturate(d.y),3.6)*ambient.rgb*.32;
}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 seam(vec2 p){
  return textureLod(ripples,p,0.0).rg*2.0-1.0;
}
float wavePattern(vec2 p){
  float t=eye.w;
  vec2 q=p*.124;
  vec2 a=seam(q+vec2(t*.018,.21));
  vec2 b=seam(q.yx*.8+vec2(-t*.009,t*.018));
  float s=1.0-saturate(abs(a.x+b.y*.87)*3.5);
  return s*s;
}
float fresnel(float v){float x=saturate(1.0-v);float x2=x*x;return x2*x2*x;}

float solarShadow(vec3 p,float facing){
  if(flags.y<.5)return 1.;
  vec4 pos=lightVP*vec4(p,1.);
  vec2 uv=pos.xy*vec2(.5,-.5)+.5;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.;
  float d=pos.z-.00006-(1.-abs(facing))*.00017;
  float sum=0.;
  if(flags.z<.5||flags.x>.5){
    sum=texture(sunDepth,vec3(uv,d));
  }else{
    float span=screen.z*.68;
    sum=(texture(sunDepth,vec3(uv+vec2(-span,-span),d))+
      texture(sunDepth,vec3(uv+vec2(span,span),d))+
      texture(sunDepth,vec3(uv+vec2(-span,span),d))+
      texture(sunDepth,vec3(uv+vec2(span,-span),d)))*.25;
  }
  return mix(1.,sum,saturate(45.*min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y))));
}

in vec3 wp0,n0;
in vec4 tint0;
flat in float mat0;
vec3 bump(vec3 q,vec3 p,vec3 n,vec2 uv,float intensity){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec2 tx=dFdx(uv),ty=dFdy(uv);
  vec3 A=cross(dy,n),B=cross(n,dx);
  vec3 T=A*tx.x+B*ty.x,b=A*tx.y+B*ty.y;
  float scale=inversesqrt(max(1e-16,max(dot(T,T),dot(b,b))));
  return normalize(n+intensity*scale*(T*q.x-b*q.y));
}
vec3 glassShade(vec3 p,vec3 d,vec3 n){
  vec3 r=reflect(-d,n);
  float f=fresnel(abs(dot(n,d)));
  vec3 c=atmosphere(r);
  vec3 tint=ambient.w>1.5?vec3(.13,.25,.31):vec3(.056,.22,.255);
  if(r.y<.04)c=mix(c,vec3(.082,.335,.35)+.066*seam(r.xz*.17+vec2(p.y*.038,p.x*.022)).y,saturate(1.0-r.y*17.0));
  float k=.93+.068*sin(p.y*2.1+r.x*12.0)+.047*sin(19.0*r.z);
  return k*mix(tint,c,vec3(.67,.76,.81)*(.68+f*.84))+
    pow(saturate(dot(r,sun.xyz)),450.0)*lightColor.rgb;
}
vec3 film(vec3 c){
  c=max(c,0.0);
  return sqrt(saturate((c*(1.26*c+.94))/(c*(1.21*c+.88)+.93)));
}
// Body coordinates follow the actual mesh. Markings turn with the fish.
float mark(float v,float width){return 1.0-smoothstep(width-.006,width+.006,abs(v));}
vec3 markings(vec3 color,vec2 uv){
  float u=uv.x,h=sin(uv.y*6.2831853);
  float v=h*pow(saturate(sin(3.141593*pow(saturate(u),.78))),.62);
  float id=motion.w-1.0;
  const vec3 dark=vec3(.046,.064,.085);
  vec3 c=color;
  float w=0.0;
  if(id==3.0){
    float first=abs(u-.225-.029*h);
    float second=abs(u-.531-.044*h-.088*exp(-h*h*7.0));
    float third=abs(u-.886-.023*h);
    float s=min(first-.052,min(second-.059,third-.042));
    c=mix(c,dark,1.0-smoothstep(.017,.028,s));
    c=mix(c,vec3(.986,.98,.94),1.0-smoothstep(-.005,.002,s));
  }else if(id==4.0){
    float v1=v+.047;
    float b=sin(3.14159*saturate((u-.15)*1.4));
    float outer=.14+.53*b;
    float inner=.028+.126*b;
    float s=max(max(v1-outer,inner-v1),.147-u);
    float oval=length(vec2((u-.444)*7.9,(v-.309)*5.4));
    w=(1.0-smoothstep(-.012,.027,s))*smoothstep(.95,1.08,oval);
    w=max(w,mark(v+.12+.216*sin((u-.56)*5.2),.082)*smoothstep(.594,.68,u));
    c=mix(c,vec3(.01,.036,.106),w);
  }else if(id==14.0){
    float band=sin(34.6*v+12.6*u+5.0*u*u);
    c=mix(c,vec3(.996,.835,.151),smoothstep(-.12,.19,band)*smoothstep(.18,.263,u));
    float face=abs(u-.131+.079*v);
    c=mix(c,vec3(.88,.937,.966),mark(face,.079));
    c=mix(c,dark,mark(face,.053));
    c=mix(c,vec3(.04,.13,.31),mark(u-.246+.082*v,.038));
  }else if(id==2.0||id==5.0||id==13.0||id==21.0||id==8.0||id==15.0){
    vec2 cell=vec2(u*16.1,(v+.1)*5.1);
    if(id==2.0)cell*=.73;
    if(id==8.0||id==15.0)cell*=1.37;
    vec2 k=floor(cell);
    float z=hash(k),r=length(fract(cell)-.5+(vec2(z,hash(k+7.0))-.5)*.45);
    float spot=(1.0-smoothstep(.14,.26,r))*smoothstep(.11,.24,z)*smoothstep(id==2.0?-.05:-.63,.16,h);
    if(id==2.0)c=mix(c,vec3(.985,.93,.73),spot);
    if(id==5.0)c=mix(c,vec3(.615,.136,.075),spot);
    if(id==13.0||id==21.0){
      c=mix(c,dark,spot);
      c=mix(c,vec3(.16,.71,.92),spot*(1.0-smoothstep(.06,.17,r)));
    }
    if(id==8.0||id==15.0)c=mix(c,vec3(.12,.56,.94),spot);
    if(id==5.0||id==21.0)c*=.74+.26*smoothstep(-.9,.57,sin(u*31.0+sin(4.0*v)+2.0*sin(v*7.0+2.0*u)));
  }else if(id==7.0||id==11.0||id==17.0||id==18.0){
    float frequency=id==7.0?8.8:id==11.0?5.61:id==17.0?14.8:9.6;
    float band=u*frequency+v*.132+(id==17.0?.224*sin(v*11.0+u*13.0):0.0);
    float k=abs(fract(band)-.5);
    float mask=id==17.0?smoothstep(.03,.29,v):smoothstep(-.764,.066,v);
    float size=id==11.0?.161:id==7.0?.105:.123;
    c=mix(c,dark,(1.0-smoothstep(size-.042,size+.042,k))*mask*(id==11.0?.944:id==18.0?.423:.707));
  }else if(id==12.0||id==9.0||id==1.0||id==10.0||id==22.0||id==16.0){
    float stripe=v-.149*sin(4.25*u+.04)+.071;
    if(id==12.0||id==9.0){
      float q=abs(fract(stripe*(id==9.0?5.1:3.14))-.5);
      w=(1.0-smoothstep(.07,.146,q))*smoothstep(.059,.19,u)*smoothstep(-.45,-.34,v);
    }else w=mark(stripe,.043)*smoothstep(.126,.23,u);
    c=mix(c,id==12.0?vec3(.12,.45,.78):id==16.0?vec3(.15,.26,.32):vec3(.982,.814,.282),.87*w);
  }else if(id==20.0){
    c=mix(c,dark,mark(u-.142+.049*h,.05));
    c=mix(c,vec3(.47,.24,.1),.35*mark(fract(u*13.0+.91*v)-.5,.062));
    c=mix(c,vec3(.94,.63,.031),smoothstep(.65,.78,u));
  }else if(id==23.0){
    c+=.18*vec3(.23,.79,1.0)*smoothstep(-.45,.47,v)*smoothstep(.54,1.0,sin(77.0*u+v));
  }
  float gill=.273-.089*(h+.18)*(h+.18);
  c*=1.0-.14*mark(u-gill,.004)*smoothstep(-.75,.036,h);
  c*=1.0+.074*(hash(floor(uv*vec2(102.0,76.0)))-.5);
  return c;
}
vec4 shade(){
  if(flags.x>.5&&wp0.y<.005)discard;
  vec3 p=wp0,n=normalize(n0);
  vec3 d=eye.xyz-p;
  float range=length(d);
  d/=max(range,.001);
  if(dot(d,n)<0.0)n=-n;
  vec3 albedo=tint0.rgb;
  float ao=tint0.a;
  float m=mat0;
  float shine=.025, power=32.0,light=0.0;
  vec2 uv=st0;
  vec3 detail=vec3(1.0);
  if(m>=.5&&m<=8.5) {
    float layer=(m-1.0)*2.0;
    detail=texture(materials,vec3(uv,layer)).rgb;
    vec3 ms=texture(materials,vec3(uv,layer+1.0)).xyz*2.0-1.0;
    n=bump(ms,p,n,uv,m==2.0?.29:m==1.0?.14:.235);
    if(m==1.0||m==7.0){
      vec2 uv2=p.xz*.23;
      float blend=albedo.r;
      vec3 grass=texture(materials,vec3(uv2,12.0)).rgb;
      vec3 sand=texture(materials,vec3(uv,0.0)).rgb;
      float scatter=texture(ripples,p.xz*.088).b;
      blend=smoothstep(.16,.82,blend+(scatter-.5)*.61);
      albedo=mix(mix(vec3(1.0,.815,.54),sand*vec3(1.61,1.54,1.25),.34),
        mix(vec3(.377,.706,.325),grass*vec3(.62,.91,.69),.38),blend)*ao;
      ao=1.0;
      if(p.y<.29)albedo*=mix(.64,1.0,smoothstep(.0,.29,p.y));
    }else if(m==2.0){
      albedo*=mix(vec3(1.03,1.12,1.22),detail*1.67,.41);
      albedo*=mix(vec3(.45,.54,.52),vec3(1.0,1.0,1.0),smoothstep(-.2,.64,p.y));
    }else if(m==6.0){albedo*=mix(vec3(1.17,1.11,1.05),detail*vec3(1.22,1.07,1.1),.4);shine=.025;power=72.0;}
    else if(m==8.0){albedo*=detail*1.6;}
    else albedo*=mix(vec3(1.12,1.03,.985),detail*1.68,.44);
  }else if(m==10.0){
    float brushed=seam((p.xz+p.yy*.45)*1.67).x;
    shine=.36+.063*brushed;power=128.0;albedo*=.934+.084*brushed;
  }else if(m==23.0){
    vec2 uvS=mix(p.zy,p.xy,abs(n.z));
    float patina=texture(materials,vec3(uvS*.268,0.0)).r;
    float age=texture(ripples,uvS*.071).b;
    albedo*=.63+.47*patina+.154*age;
    n=bump(texture(materials,vec3(uvS*.26,1.0)).xyz*2.0-1.0,p,n,uvS,.19);
    albedo*=mix(.67,1.0,smoothstep(.58,1.94,p.y));
  }
  else if(m==11.0||m==12.0||m==24.0){
    float l=.83+.12*sin(st0.x*120.0+st0.y*4.0)+.05*sin(st0.y*28.0);
    albedo*=l;
  }else if(m==14.0||m==15.0||m==26.0||m==27.0){
    vec2 sc=uv*vec2(52.0,19.0);
    sc.x+=floor(sc.y)*.5;
    vec2 st=fract(sc)-.5;
    float edgeScale=smoothstep(.29,.5,length(st*vec2(.9,1.15)));
    if(m==14.0){
      albedo=markings(albedo,uv)*(1.0-edgeScale*.132*smoothstep(.08,.35,uv.x));
      albedo+=vec3(.1,.2,.16)*pow(saturate(1.0-abs(dot(n,d))),3.0)*.6;
      n=normalize(n+vec3(st.x,.5-st.y,0.0)*.047);
    }else if(m==26.0||m==27.0){
      float spokes=m==26.0?14.0:10.0;
      float ribs=pow(abs(cos(3.14159*spokes*uv.x)),9.0);
      albedo*=(.92+.16*ribs+.034*sin(uv.y*68.0))*mix(.82,1.04,smoothstep(.015,.32,uv.y));
    }else albedo*=.942+.061*cos(uv.x*119.0);
    power=64.0;shine=.13;
    if(motion.z>.5){
      albedo=albedo*vec3(1.06,.84,.52)+vec3(.23,.14,.035);shine=.36;
    }
  }else if(m==16.0){power=160.0;shine=.55;}
  float nl=dot(n,sun.xyz);
  float shadow=solarShadow(p,nl);
  float direct=saturate(nl);
  if(m==11.0||m==12.0||m==24.0)direct=.34+.7*abs(nl);
  vec3 h=normalize(sun.xyz+d);
  float spec=pow(saturate(dot(n,h)),power)*shine+(m==10.0?.58:.035)*fresnel(abs(dot(d,n)));
  vec3 c=albedo*albedo;
  float hemi=.52+.48*max(-.48,n.y);
  vec3 key=lightColor.rgb*sun.w*shadow;
  // Broad light bands with soft borders leave scales visible as fish turn.
  float band=.09+.24*smoothstep(.065,.135,direct)+.36*smoothstep(.39,.46,direct)+.31*smoothstep(.75,.825,direct);
  float diffuse=mix(direct,band,.77);
  c=c*ao*(ambient.rgb*(hemi*.78+.30)+key*diffuse)+key*spec;
  if(m==10.0)c+=.22*atmosphere(reflect(-d,n))*max(.0,n.y+.2);
  if(m==14.0||m==15.0||m==26.0||m==27.0){
    float iridescent=sin(22.0*uv.x+eye.w*2.0+uv.y*17.0);
    c+=albedo*albedo*.25+vec3(.035,.08,.09)*saturate(iridescent-.6);
  }
  if(haze.w>.5&&m!=13.0){
    c*=1.0+wavePattern(p.xz+p.yy*.21)*.52;
    c+=vec3(.003,.019,.025)*hemi;
  }else if(p.y<.0){
    c*=.94+wavePattern(p.xz)*.83;
  }
  c=film(c);
  if(m==9.0)c=glassShade(p,d,n)*tint0.rgb;
  if(m==13.0)c=albedo;
  if(motion.w>.5){
    // Front fill for the catch display, a lamp-coloured iris and fine ray tips.
    bool fin=m==15.0||m==26.0||m==27.0;
    if(flags.w>.5&&range<2.18&&(fin||m==14.0||m==16.0)){
      float fill=saturate(dot(n,normalize(d+upDir.xyz*.55+rightSide.xyz*.26)));
      vec3 card=albedo*(.48+.57*fill)+vec3(.053,.103,.116)*pow(1.0-saturate(dot(d,n)),2.0);
      c=mix(c,card,ambient.w>1.5?.42:.17);
    }
    if(motion.z>.5){
      if(m==14.0){
        // Bioluminescent markings follow the curved flank of each fish.
        float u=uv.x,h=sin(uv.y*6.2831853);
        float band=smoothstep(.25,.34,u)*(1.0-smoothstep(.82,.96,u));
        float wave=.146+.158*sin(u*5.3-.29);
        vec2 pearl=vec2(fract(u*24.0)-.5,(h-wave)*2.37);
        float row=exp(-dot(pearl,pearl)*34.0);
        float trail=exp(-abs(h-wave+.17)*39.0);
        float flash=.77+.23*cos(eye.w*2.71-u*22.0);
        c+=band*flash*(vec3(.67,.99,.58)*row+vec3(.15,.37,.32)*trail);
      }
      if(fin){
        float fringe=smoothstep(.61,.97,uv.y);
        float ribs=pow(abs(cos(uv.x*68.0)),8.0);
        c+=vec3(.307,.189,.042)*fringe+vec3(.11,.143,.11)*ribs;
      }
      if(m==16.0){
        float ring=smoothstep(.56,.62,uv.x)*(1.0-smoothstep(.877,.92,uv.x));
        c=mix(c,vec3(.99,.561,.102)*(.9+.1*cos(uv.y*17.0)),ring*.92);
      }
    }
  }
  if(flags.w>1.0&&range<2.35){
    // A warm key and a cool grazing light keep the seal and gold readable at night.
    float facing=saturate(dot(n,d));
    float detail=saturate(dot(n,normalize(d+upDir.xyz*.68-rightSide.xyz*.44)));
    float rim=pow(1.0-facing,3.0);
    vec3 studio=albedo*(vec3(.33,.44,.5)+vec3(.75,.64,.48)*detail);
    if(m==9.0)studio=albedo*(.32+.26*detail)+vec3(.015,.07,.1);
    if(m==10.0)studio+=vec3(.26,.18,.08)*pow(detail,8.0);
    c=mix(c,studio+vec3(.16,.43,.38)*rim,(flags.w-1.0)*.57);
  }
    if(m==28.0){
      float edge=1.0-clamp(dot(d,n),0.,1.);
      vec3 opal=.5+.5*cos(vec3(.3,2.1,4.4)+edge*7.+n.y*1.7);
      float spot=pow(max(0.,dot(reflect(-d,n),normalize(vec3(.32,.57,.82)))),38.);
      c=mix(c,albedo,.41)+(.055+.24*edge)*opal+.47*spot;
    }
  if(m==19.0)c=mix(vec3(.025,.26,.265),glassShade(p,d,n),.41);
  if(m==25.0){
    vec2 q=p.xz;
    float wave=.47+.41*seam(q*.13+eye.w*.014).x+.26*seam(q*.16+vec2(-.018,.013)*eye.w).y;
    float gleam=pow(saturate(dot(d,-sun.xyz)),12.0);
    c=haze.rgb*(1.34+.3*wave)+ambient.rgb*(.12+wave*.58+gleam*.67+wavePattern(q*.6)*.33);
  }
  if(m==17.0)c=albedo*(1.16+.15*sin(eye.w*1.5));
  if(m==18.0){
    vec2 landUV=(p.xz+vec2(.24,.62)*p.yy)*.052;
    vec3 grass=texture(materials,vec3(landUV*1.7,12.0)).rgb;
    vec3 stone=texture(materials,vec3(landUV,2.0)).rgb;
    float shade=texture(ripples,landUV*.16).b;
    vec3 coat=mix(stone*1.67,grass*vec3(.42,.86,.38),smoothstep(.38,.79,abs(n.y)+shade*.24));
    c=film(mix(coat,albedo,.31)*(.39+.67*shade)*(ambient.rgb*.25+lightColor.rgb*(.18+direct*.53)*sun.w));
    c=mix(c,vec3(.09,.152,.192),.27);
  }
  // Bring out the rounded silhouettes on the animals, foliage and architecture.
  if(m!=13.0&&m!=17.0&&m!=19.0&&m!=20.0){
    float edge=1.0-smoothstep(.06,.254,abs(dot(d,n)));
    float wide=1.0-smoothstep(.14,.57,abs(dot(d,n)));
    c+=vec3(.051,.036,.021)*wide*(.45+.55*shadow);
    c=mix(c,c*vec3(.36,.44,.59)+vec3(.022,.035,.056),edge*(motion.w>.5?.74:.51));
  }
  vec3 fogColor=haze.rgb;
  float fog=1.0-exp(-max(0.0,range-71.0)*breeze.z);
  if(m==18.0)fog=1.0-exp(-max(0.0,range-77.0)*breeze.z*.78);
  if(haze.w>.5){
    fog=1.0-exp(-max(0.0,range-2.65)*breeze.z);
    fogColor=waterColumn(-d);
    if(m==25.0)fog=smoothstep(8.0,23.0,range);
    else if((m>=14.0&&m<=16.0)||m==26.0||m==27.0)fog*=.55;
    else c*=mix(vec3(1.0,1.0,1.0),vec3(.29,.79,.88),smoothstep(4.0,15.0,range));
  }
  return vec4(mix(c,fogColor,fog),1.0);
}

void main(){result=shade();}
`;
export const sky = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

uniform sampler2DArray materials;
uniform sampler2D sky,ripples,frame,depthMap,mirror;
uniform sampler2DShadow sunDepth;
in vec2 st0;
out vec4 result;
const float PI=3.14159265;
const vec3 up=vec3(0.0,1.0,0.0);
vec2 environmentUV(vec3 d){
  return vec2(atan(d.x,d.z)*.15915494+.5+lightColor.w,.5-asin(clamp(d.y,-.99999,.99999))*.31830989);
}
vec3 atmosphere(vec3 d){
  vec3 c=textureLod(sky,environmentUV(d),.15).rgb;
  float s=saturate(dot(d,sun.xyz));
${moonSky}
  else if(ambient.w>.5)c=pow(abs(c),vec3(.95,1.14,1.34))*vec3(1.0,.93,.94);
  else {
    // Keep the moving cloud silhouettes but tint the sky in gouache blues.
    float cloud=smoothstep(.61,.885,dot(c,vec3(.33,.54,.13)));
    vec3 wash=mix(vec3(.52,.839,.941),vec3(.052,.489,.807),smoothstep(.015,.61,d.y));
    c=mix(c,mix(wash,vec3(1.0,.953,.839),cloud),.72);
  }
  c=mix(haze.rgb,c,smoothstep(-.055,.085,d.y));
  c+=pow(s,55.0)*lightColor.rgb*.08;
  return c+smoothstep(.99983,.99992,s)*lightColor.rgb*.73;
}
vec3 waterColumn(vec3 d){
  float a=saturate(d.y*.78+.57);
  vec3 c=mix(haze.rgb*.42,haze.rgb*1.2,a);
  return c+pow(saturate(d.y),3.6)*ambient.rgb*.32;
}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 seam(vec2 p){
  return textureLod(ripples,p,0.0).rg*2.0-1.0;
}
float wavePattern(vec2 p){
  float t=eye.w;
  vec2 q=p*.124;
  vec2 a=seam(q+vec2(t*.018,.21));
  vec2 b=seam(q.yx*.8+vec2(-t*.009,t*.018));
  float s=1.0-saturate(abs(a.x+b.y*.87)*3.5);
  return s*s;
}
float fresnel(float v){float x=saturate(1.0-v);float x2=x*x;return x2*x2*x;}
vec3 viewdir(vec2 uv){return normalize(front.xyz+rightSide.xyz*rightSide.w*(2.0*uv.x-1.0)+upDir.xyz*upDir.w*(1.0-uv.y*2.0));}
vec4 shade(){
  vec3 d=viewdir(st0);
  if(haze.w>.5)return vec4(waterColumn(d),1.0);
  return vec4(atmosphere(d),1.0);
}

void main(){result=shade();}
`;
export const water = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

uniform sampler2DArray materials;
uniform sampler2D sky,ripples,frame,depthMap,mirror;
uniform sampler2DShadow sunDepth;
in vec2 st0;
out vec4 result;
const float PI=3.14159265;
const vec3 up=vec3(0.0,1.0,0.0);
vec2 environmentUV(vec3 d){
  return vec2(atan(d.x,d.z)*.15915494+.5+lightColor.w,.5-asin(clamp(d.y,-.99999,.99999))*.31830989);
}
vec3 atmosphere(vec3 d){
  vec3 c=textureLod(sky,environmentUV(d),.15).rgb;
  float s=saturate(dot(d,sun.xyz));
${moonSky}
  else if(ambient.w>.5)c=pow(abs(c),vec3(.95,1.14,1.34))*vec3(1.0,.93,.94);
  else {
    // Keep the moving cloud silhouettes but tint the sky in gouache blues.
    float cloud=smoothstep(.61,.885,dot(c,vec3(.33,.54,.13)));
    vec3 wash=mix(vec3(.52,.839,.941),vec3(.052,.489,.807),smoothstep(.015,.61,d.y));
    c=mix(c,mix(wash,vec3(1.0,.953,.839),cloud),.72);
  }
  c=mix(haze.rgb,c,smoothstep(-.055,.085,d.y));
  c+=pow(s,55.0)*lightColor.rgb*.08;
  return c+smoothstep(.99983,.99992,s)*lightColor.rgb*.73;
}
vec3 waterColumn(vec3 d){
  float a=saturate(d.y*.78+.57);
  vec3 c=mix(haze.rgb*.42,haze.rgb*1.2,a);
  return c+pow(saturate(d.y),3.6)*ambient.rgb*.32;
}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 seam(vec2 p){
  return textureLod(ripples,p,0.0).rg*2.0-1.0;
}
float wavePattern(vec2 p){
  float t=eye.w;
  vec2 q=p*.124;
  vec2 a=seam(q+vec2(t*.018,.21));
  vec2 b=seam(q.yx*.8+vec2(-t*.009,t*.018));
  float s=1.0-saturate(abs(a.x+b.y*.87)*3.5);
  return s*s;
}
float fresnel(float v){float x=saturate(1.0-v);float x2=x*x;return x2*x2*x;}

float solarShadow(vec3 p,float facing){
  if(flags.y<.5)return 1.;
  vec4 pos=lightVP*vec4(p,1.);
  vec2 uv=pos.xy*vec2(.5,-.5)+.5;
  if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return 1.;
  float d=pos.z-.00006-(1.-abs(facing))*.00017;
  float sum=0.;
  if(flags.z<.5||flags.x>.5){
    sum=texture(sunDepth,vec3(uv,d));
  }else{
    float span=screen.z*.68;
    sum=(texture(sunDepth,vec3(uv+vec2(-span,-span),d))+
      texture(sunDepth,vec3(uv+vec2(span,span),d))+
      texture(sunDepth,vec3(uv+vec2(-span,span),d))+
      texture(sunDepth,vec3(uv+vec2(span,-span),d)))*.25;
  }
  return mix(1.,sum,saturate(45.*min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y))));
}
vec3 viewdir(vec2 uv){return normalize(front.xyz+rightSide.xyz*rightSide.w*(2.0*uv.x-1.0)+upDir.xyz*upDir.w*(1.0-uv.y*2.0));}
vec2 swell(vec2 q,float t,float lod){
  vec2 a=textureLod(ripples,q*.056+vec2(-t*.009,t*.016),lod).rg;
  vec2 b=textureLod(ripples,q.yx*vec2(.093,.164)+vec2(-.01,-.009)*t,lod+.7).gr;
  vec2 c=textureLod(ripples,q*.31+vec2(t*.022,t*.009),lod+1.0).rg;
  vec2 f=(a*.45+b*.36+c*.19-.5);
  return f*vec2(1.37,1.12)+vec2(sin(dot(q,vec2(.79,.36))+t*.94),cos(dot(q,vec2(.9,1.71))-t*1.28))*.06;
}
float linearZ(float v){return 520.0*front.w/(520.0-v*(520.0-front.w));}
// Short range horizon occlusion in view space. Reject distant samples and
// depth discontinuities so isolated silhouettes and the sea stay clean.
vec3 surfaceVector(vec2 uv){
  return front.xyz+rightSide.xyz*rightSide.w*(2.0*uv.x-1.0)+upDir.xyz*upDir.w*(1.0-2.0*uv.y);
}
float contactAO(vec2 uv,vec3 position,vec3 dx,vec3 dy,float z){
  if(z>107.0||flags.z<.5)return 1.0;
  vec3 g=cross(dx,dy);
  vec3 n=g*inversesqrt(max(dot(g,g),1e-14));
  if(dot(n,position)>0.0)n=-n;
  float radius=haze.w>.5?.43:clamp(z*.027,.06,1.37);
  float worldPixel=z*(2.0*upDir.w)/screen.y;
  if(max(length(dx),length(dy))>worldPixel*7.3)return 1.0;
  float span=min(39.0,radius/max(.00001,worldPixel));
  float accum=0.0;
  vec2 arm=vec2(.864,.504);
  for(float j=0.0;j<12.0;j++){
    vec2 tc=uv+arm*(2.1+j*(span-2.1)/12.0)/screen.xy;
    float depth=linearZ(textureLod(depthMap,tc,0.0).r);
    vec3 v=depth*surfaceVector(tc)-position;
    float d2=dot(v,v);
    float falloff=saturate(1.0-d2/(radius*radius));
    accum+=saturate((dot(n,v)-.57*worldPixel)*inversesqrt(max(d2,.0000001))-.078)*falloff;
    arm=vec2(arm.x*-.73737-arm.y*.67549,arm.x*.67549-arm.y*.73737);
  }
  return 1.0-min(.37,accum*.102);
}
vec4 shade(){
  vec2 uv=st0;
  vec3 cam=viewdir(uv);
  vec3 c=textureLod(frame,uv,0.0).rgb;
  float t=eye.w,eyeDot=dot(cam,front.xyz);
  float shaft=linearZ(textureLod(depthMap,uv,0.0).r);
  float d0=shaft/eyeDot;
  vec3 view=cam*d0,dx=dFdx(view),dy=dFdy(view);
  if(cam.y>=-.00005||eye.y<0.0||haze.w>.5||eye.y+view.y>.005)
    return vec4(c*contactAO(uv,view,dx,dy,shaft),1.0);
  float dist=-eye.y/cam.y;
  vec3 p=eye.xyz+dist*cam;
  float gap=(d0-dist);
  if(gap<-.004)return vec4(c,1.0);
  float lod=clamp(log2(dist*.022/max(.13,-cam.y)),0.0,5.5);
  vec2 w=swell(p.xz,t,lod)*mix(1.0,.34,smoothstep(46.0,212.0,dist));
  float height=max(.001,-cam.y*gap);
  float distRing=length(p.xz-splash.xz);
  float sw=0.0;
  if(splash.w>=0.0&&splash.w<9.0&&distRing<5.0){
    float age=splash.w;
    sw=exp(-abs(distRing-1.82*age)*5.0)*exp(-1.2*age);
    sw+=exp(-distRing*3.1)*(.7+.3*cos(t*12.0));
    w+=sw*(p.xz-splash.xz)/max(.01,distRing)*sin(distRing*14.0-t*9.0)*.71;
  }
  vec3 n=normalize(vec3(w.x*breeze.x,1.0,w.y*breeze.x));
  float fres=.028+.91*fresnel(saturate(dot(n,-cam)));
  vec2 bend=vec2(dot(n.xz,rightSide.xz),dot(n.xz,front.xz));
  vec2 refrUV=uv+bend*vec2(.054,.08)*saturate(gap*.64);
  float bottom=linearZ(textureLod(depthMap,refrUV,0.0).r);
  if(bottom>dist*eyeDot)c=textureLod(frame,refrUV,0.0).rgb;
  vec3 refl=textureLod(mirror,uv+bend*vec2(.09,.115)*saturate(gap*1.3),0.0).rgb;
  vec3 r=reflect(cam,n);
  float glow=saturate(dot(r,sun.xyz));
  float wh=solarShadow(p,1.0);
  vec3 daylight=ambient.w>1.5?vec3(.168,.553,.49):ambient.w>.5?vec3(1.0,.86,.8):vec3(1.0,1.0,1.0);
  float shelf=.5+5.4*smoothstep(.96,2.7,length((p.xz-vec2(0.0,1.7))/vec2(25.0,18.3)));
  vec3 deep=mix(vec3(.013,.555,.59),vec3(.016,.225,.424),smoothstep(1.0,5.8,shelf));
  deep*=daylight;
  vec3 glowSide=vec3(.057,.822,.78)*daylight;
  float u=saturate(1.0-exp(-gap*.43));
  vec3 aqua=mix(glowSide,deep,saturate(1.0-exp(-shelf*.94)));
  c*=mix(vec3(1.0,1.0,1.0),vec3(.47,.97,1.0),saturate(gap*.57));
  vec3 color=mix(c,aqua*(.73+.27*wh+w.x*.095),u);
  vec2 shoreUv=p.xz*.144;
  float ripple=textureLod(ripples,shoreUv+vec2(-.018,.02)*t,lod).b;
  float foam=saturate((.097+sin(t*1.7+p.x*.8)*.05+(ripple-.5)*.2-height)*11.0);
  float streak=exp(-abs(height-.19-.11*sin(t*1.28+p.z*.42)) *25.0)*smoothstep(.42,.88,ripple);
  float spec=pow(glow,690.0)*1.6+pow(glow,35.0)*.12;
  color=mix(color,refl,clamp(fres+.07,0.0,.97));
  color+=lightColor.rgb*spec*wh;
  if(ambient.w>1.5){
    // Phosphorescence follows the line and waves; no added cast targets.
    float glint=pow(saturate(.53*w.x+.59*w.y+.241),4.0);
    float current=textureLod(ripples,p.xz*.033+vec2(.004,.008)*t,lod).b;
    float plankton=smoothstep(.38,.84,current)*smoothstep(.19,.76,ripple+glint);
    color+=vec3(.003,.23,.187)*plankton*(.17+1.5*glint);
    color+=vec3(.076,.832,.672)*saturate(sw*1.61);
    color+=vec3(.175,.085,.021)*wh*pow(glow,89.0);
  }
  float crest=smoothstep(.74,.83,ripple+.64*w.x+.35*w.y)*smoothstep(.11,.34,gap);
  float lace=smoothstep(.21,.48,foam+streak*.83);
  color+=vec3(.19,.38,.42)*daylight*crest*(.5+.5*wh);
  color=mix(color,vec3(.89,.991,.975)*daylight*(wh*.44+.56),saturate(foam*.39+lace*.45+streak*.57+sw*.86));
  color=mix(color,haze.rgb,1.0-exp(-max(0.0,dist-32.0)*breeze.z*.51));
  return vec4(color,1.0);
}

void main(){result=shade();}
`;
export const final = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

uniform sampler2DArray materials;
uniform sampler2D sky,ripples,frame,depthMap,mirror;
uniform sampler2DShadow sunDepth;
in vec2 st0;
out vec4 result;
const float PI=3.14159265;
const vec3 up=vec3(0.0,1.0,0.0);
vec2 environmentUV(vec3 d){
  return vec2(atan(d.x,d.z)*.15915494+.5+lightColor.w,.5-asin(clamp(d.y,-.99999,.99999))*.31830989);
}
vec3 atmosphere(vec3 d){
  vec3 c=textureLod(sky,environmentUV(d),.15).rgb;
  float s=saturate(dot(d,sun.xyz));
${moonSky}
  else if(ambient.w>.5)c=pow(abs(c),vec3(.95,1.14,1.34))*vec3(1.0,.93,.94);
  else {
    // Keep the moving cloud silhouettes but tint the sky in gouache blues.
    float cloud=smoothstep(.61,.885,dot(c,vec3(.33,.54,.13)));
    vec3 wash=mix(vec3(.52,.839,.941),vec3(.052,.489,.807),smoothstep(.015,.61,d.y));
    c=mix(c,mix(wash,vec3(1.0,.953,.839),cloud),.72);
  }
  c=mix(haze.rgb,c,smoothstep(-.055,.085,d.y));
  c+=pow(s,55.0)*lightColor.rgb*.08;
  return c+smoothstep(.99983,.99992,s)*lightColor.rgb*.73;
}
vec3 waterColumn(vec3 d){
  float a=saturate(d.y*.78+.57);
  vec3 c=mix(haze.rgb*.42,haze.rgb*1.2,a);
  return c+pow(saturate(d.y),3.6)*ambient.rgb*.32;
}
float hash(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
vec2 seam(vec2 p){
  return textureLod(ripples,p,0.0).rg*2.0-1.0;
}
float wavePattern(vec2 p){
  float t=eye.w;
  vec2 q=p*.124;
  vec2 a=seam(q+vec2(t*.018,.21));
  vec2 b=seam(q.yx*.8+vec2(-t*.009,t*.018));
  float s=1.0-saturate(abs(a.x+b.y*.87)*3.5);
  return s*s;
}
float fresnel(float v){float x=saturate(1.0-v);float x2=x*x;return x2*x2*x;}
vec3 viewdir(vec2 uv){return normalize(front.xyz+rightSide.xyz*rightSide.w*(2.0*uv.x-1.0)+upDir.xyz*upDir.w*(1.0-uv.y*2.0));}
float linearZ(float v){return 520.0*front.w/(520.0-v*(520.0-front.w));}
vec4 shade(){
  vec2 uv=st0;
  vec2 pixel=1.0/screen.xy;
  vec3 c=textureLod(frame,uv,0.0).rgb;
  const vec3 lum=vec3(.299,.587,.114);
  vec3 a=textureLod(frame,uv-pixel,0.0).rgb,b=textureLod(frame,uv+pixel,0.0).rgb;
  vec3 e=textureLod(frame,uv+vec2(-pixel.x,pixel.y),0.0).rgb,f=textureLod(frame,uv+vec2(pixel.x,-pixel.y),0.0).rgb;
  float la=dot(a,lum),lb=dot(b,lum),le=dot(e,lum),lf=dot(f,lum);
  float contrast=max(max(la,lb),max(le,lf))-min(min(la,lb),min(le,lf));
  if(contrast>.095){
    vec2 dir=vec2((lb+le)-(la+lf),(la+le)-(lb+lf));
    dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+.085),-4.0,4.0)*pixel*.275;
    vec3 next=(textureLod(frame,uv-dir,0.0).rgb+textureLod(frame,uv+dir,0.0).rgb)*.5;
    c=mix(c,next,saturate(contrast*2.7)*.78);
  }
  vec2 q=uv-.5;
  if(flags.w>.5&&(flags.z>.5||flags.w>1.0)){
    float focal=linearZ(textureLod(depthMap,uv,0.0).r);
    if(focal>2.18&&flags.z>.5){
      vec3 blur=c;
      float weight=1.0;
      vec2 dir=vec2(.698,.716);
      for(float j=0.0;j<19.0;j++){
        vec2 tap=uv+pixel*dir*(.96+sqrt(j+1.0)*1.33);
        float contribution=smoothstep(2.13,3.6,linearZ(textureLod(depthMap,tap,0.0).r));
        blur+=contribution*textureLod(frame,tap,0.0).rgb;
        weight+=contribution;
        dir=vec2(dir.x*-.73737-dir.y*.67549,dir.x*.67549-dir.y*.73737);
      }
      c=mix(c,blur/weight,smoothstep(2.18,5.0,focal))*.86;
    }else if(focal<=2.18)c*=1.064;
    if(flags.w>1.0&&focal>2.18){
      vec2 uvp=q*vec2(screen.x/screen.y,1.0);
      float v=dot(uvp,uvp);
      float shine=exp(-6.8*v);
      float fan=uvp.x/(uv.y+1.085);
      float shaft=.5+.5*cos(fan*48.0+.71*sin(fan*93.0+eye.w*.33)+.34*sin(eye.w*.47));
      float comb=pow(shaft,5.0)*(.55+.45*cos(fan*20.0-eye.w*.27));
      float beam=exp(-uv.y*2.9-v*1.84)*(.85+.64*comb);
      vec3 deep=vec3(.013,.067,.117)+vec3(.019,.193,.194)*beam;
      deep+=vec3(.038,.29,.223)*shine;
      deep+=c*vec3(.079,.177,.198)+vec3(.007,.014,.0105)*sin(110.0*sqrt(v)+eye.w*.67)*shine;
      c=mix(c,deep,flags.w-1.0);
    }
  }
  if(haze.w>.5){
    vec3 d=viewdir(uv);
    float beam=0.0;
     for(float j=0.0;j<7.0;j++){
      float k=3.0+.95*j;
      vec3 q=eye.xyz+d*k;
      vec2 w=q.xz+sun.xz*(5.61-q.y);
      float x=w.x*.062+w.y*.006+eye.w*.0019;
      float scatter=.46+.44*seam(vec2(x,.19+w.y*.017)).x+.24*seam(vec2(x*2.3,.11-eye.w*.002)).y;
      beam+=smoothstep(.36,.812,scatter);
    }
    c+=pow(beam*.143,1.63)*saturate(1.25-uv.y*1.31)*vec3(.213,.308,.327)*ambient.z;
  }
  // A fine inky contour at true depth steps. Screen-space deltas are relative
  // to distance, so the marks stay light on the water and across distant hills.
  float here=linearZ(textureLod(depthMap,uv,0.0).r);
  vec2 texel=pixel*1.08;
  vec2 nextZ=vec2(linearZ(textureLod(depthMap,uv+vec2(texel.x,0.),0.).r),
                  linearZ(textureLod(depthMap,uv+vec2(0.,texel.y),0.).r));
  float jump=max(nextZ.x,nextZ.y)-here;
  float stroke=smoothstep(.032,.108,jump/max(.5,here))*(1.-smoothstep(68.,98.,here));
  // The reflected sea hides geometry below the waterline. Don't outline
  // submerged rock edges or the far seam where the tank backdrop begins.
  float surfaceY=eye.y+here*(front.y+rightSide.y*rightSide.w*(uv.x*2.-1.)+upDir.y*upDir.w*(1.-uv.y*2.));
  if(haze.w>.5) stroke*=1.-smoothstep(7.2,13.,here);
  else if(eye.y>=0.) stroke*=smoothstep(-.035,.055,surfaceY);
  float tone=dot(c,lum);
  c=mix(vec3(tone),c,1.158);
  c+=mix(vec3(.015,.027,.052),vec3(.051,.029,-.012),smoothstep(.22,.85,tone));
  c=mix(c,vec3(.033,.089,.143),stroke*.46);
  c*=1.0-dot(q,q)*.305;
  c+=(hash(gl_FragCoord.xy)-.5)*.012;
  return vec4(c,1.0);
}

void main(){result=shade();}
`;
export const sprite = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

layout(location=0) in vec3 center;
layout(location=1) in vec2 size;
layout(location=2) in vec4 pigment;
layout(location=3) in float kind;
out vec4 color;
out vec2 coord;
out float effect;
void main(){
  const vec2 corners[6]=vec2[6](vec2(-1,-1),vec2(1,-1),vec2(-1,1),vec2(1,-1),vec2(1,1),vec2(-1,1));
  coord=corners[gl_VertexID];
  color=pigment;
  effect=kind;
  vec3 p=center+rightSide.xyz*coord.x*size.x+upDir.xyz*coord.y*size.y;
  vec4 clip=vp*vec4(p,1.);
  gl_Position=vec4(clip.x,-clip.y,clip.z*2.-clip.w,clip.w);
}
`;
export const particles = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)

in vec4 color;
in vec2 coord;
in float effect;
out vec4 result;
void main(){
  float r=length(coord),a=saturate(1.-r);
  if(effect>.5&&effect<1.5)a=saturate((.15-abs(.84-r))*5.5+exp(-length(coord-vec2(-.42,.45))*7.));
  else if(effect>=1.5)a=a*a*.8;
  result=vec4(color.rgb,a*color.a);
}
`;
export const depth = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DArray;
precision highp sampler2DShadow;
layout(std140) uniform Frame {
  mat4 vp,lightVP;
  vec4 eye,rightSide,upDir,front,sun,lightColor,haze,ambient;
  vec4 screen,flags,splash,breeze;
};
uniform mat4 world;
uniform vec4 motion;
#define saturate(x) clamp((x),0.,1.)
void main(){}
`;
