import { BONES } from "@/features/play/people/bones";

/** The neutral mesh was fitted to REST. Sculpt before skinning so current
 * equipment, seated poses and cut limbs all use the same reference axes. */
export const fit = `
uniform vec4 reg[3];
uniform vec4 profileShape;
uniform vec4 contour;
uniform vec4 planes[4];
uniform vec4 features;
uniform vec4 drape;
uniform vec2 shoulderInset;
uniform float missing[${BONES.length}];
out float lost;

float arch(float x,float center,float width){
 float t=(x-center)/width;
 return exp(-t*t);
}

// Front and profile registration measured by tools/art/models/measure.ts.
// Adjacent controls overlap smoothly. Apply in bind space, so a contact,
// sideburn or implant follows the same surface as the face beneath it.
vec3 sculpted(vec3 p, vec3 raw){
  float y=400.+(1666.-raw.z)/.321;
  if(y<51.||y>813.)return p;
  vec4 ridge=planes[0],lip=planes[1],width=planes[2],level=planes[3];
  float x=abs(raw.x);
  float front=smoothstep(27.,76.,raw.y);
  float cheek=smoothstep(-30.,29.,raw.y);
  float ear=arch(y,444.,98.)*smoothstep(50.,76.,x)*(1.-cheek);
  float chin=arch(y,703.,87.);
  float bone=arch(y,610.,119.);
  float brow=arch(y,269.,115.);
  float temple=arch(y,323.,74.);
  float tip=arch(y,505.,39.)*arch(x,0.,15.);
  float bridge=arch(x,0.,18.);
  float nose=mix(ridge.y,ridge.z,smoothstep(401.,464.,y));
  nose=mix(nose,ridge.w,smoothstep(464.,506.,y));
  nose=mix(nose,lip.x,smoothstep(507.,552.,y));
  nose*=bridge*smoothstep(350.,398.,y)*(1.-smoothstep(515.,574.,y));
  float mouth=mix(lip.x,lip.y,smoothstep(545.,586.,y));
  mouth=mix(mouth,lip.z,smoothstep(584.,635.,y));
  mouth=mix(mouth,.75*lip.w,smoothstep(635.,704.,y));
  mouth*=arch(x,0.,41.)*smoothstep(512.,570.,y)*(1.-smoothstep(720.,785.,y));
  float hinge=arch(y,634.,83.)*arch(x,49.,24.);
  p.x*=(1.+.0058*(width.x*brow+width.y*bone)+
       .005*width.y*hinge-.0062*width.z*chin+.0055*width.w*arch(y,641.,68.)*(1.-cheek)
       +.004*temple*level.w);
  p.y+=front*(.62*nose+.57*mouth+.43*ridge.x*brow*arch(x,0.,56.));
  p.y+=cheek*hinge*(.38*width.y-.43*width.z);
  p.z+=arch(y,605.,99.)*arch(raw.y,17.,36.)*3.61;
  p.z+=ear*.75*level.y+front*tip*.93*level.x;
  p.z-=smoothstep(391.,743.,y)*(.51*level.z)*(1.-smoothstep(735.,808.,y));
  return p;
}
vec3 fitTo(vec3 p,float bone){
 bool woman=reg[2].z>0.;
 float bulk=reg[2].w;
 float x=abs(p.x);
 float z=p.z;
 if (bone==2.){
    // A paired sitting is already shaped, including the fitted blink
    // and skin-mounted contacts. Scale the complete assembly together.
    if(reg[2].y<0.)return woman ? (p-vec3(0.,0.,1666.))*.976+vec3(0.,0.,1666.) : p;
    vec3 raw=p;
    float y=400.+(1666.-z)/.321;
    float cheek=arch(y,480.,87.);
    float jaw=arch(y,636.,118.);
    float front=smoothstep(28.,70.,p.y);
    float centre=arch(x,0.,16.)*front;
    float tip=centre*arch(y,502.,42.);
    float socket=arch(x,31.,19.)*arch(y,402.,21.)*front;
    float brow=arch(y,361.,19.)*arch(x,32.,23.)*front;
    float throat=1.-smoothstep(0.,46.,p.y);
    float skull=1.-.024*float(woman);
    p.x*=skull + (1.-.59*throat)*jaw*(profileShape.x-.056*float(woman)) + cheek*profileShape.y +
        features.x*arch(y,496.,62.)*centre;
    p.x+=features.y*tip*3.1;
    p.y*=skull+profileShape.z*cheek*front*.53;
    p.y+=(2.58*features.z-2.35*float(woman))*brow-2.4*tip*float(woman);
    p.y+=profileShape.y*36.*arch(x,45.,20.)*cheek*front;
    p.y+=profileShape.x*28.*arch(y,628.,100.)*arch(x,46.,19.)*front;
    p.y-=profileShape.w*38.*arch(y,488.,35.)*centre;
    p.y+=features.y*2.41*front*arch(y,486.,52.)*arch(x,7.,12.);
    p.y-=front*arch(y,594.,57.)*arch(x,0.,25.)*(float(woman)*3.55+.8);
    {
      float nose=arch(x,0.,21.)*arch(y,494.,63.);
      p.x+=sign(p.x)*front*arch(x,32.,26.)*arch(y,402.,56.)*contour.w;
      p.y+=.64*front*(contour.x*nose+contour.y*arch(x,0.,40.)*arch(y,701.,60.)+
        contour.z*arch(x,0.,24.)*arch(y,614.,41.));
    }
    if(woman&&y>390.){
      p.y-=front*(2.1*arch(y,729.,56.)+arch(x,0.,12.)*arch(y,507.,51.)*3.41);
      p.z+=smoothstep(525.,760.,y)*6.31;
      p.x*=1.-smoothstep(527.,753.,y)*.059;
    }
    p.z+=((z-1650.)*smoothstep(390.,740.,y)*profileShape.w)
      + socket*features.w*(z-1665.) + brow*(.83+1.8*float(features.z==.55));
    p.z+=(1666.-z)*.024*float(woman);
    if(reg[2].y<.5){
      p.y+=front*arch(x,44.,22.)*arch(y,544.,60.)*(2.42+profileShape.z*41.);
      p.y+=front*arch(y,684.,77.)*(profileShape.x*23.-.4);
      p=sculpted(p,raw);
    }
 } else if(bone!=19.){
    float waist=arch(z,1120.,131.);
    float chest=arch(z,1344.,107.);
    float taper=1.-smoothstep(200.,305.,x);
    float body=smoothstep(140.,650.,z)*(1.-smoothstep(1440.,1560.,z));
    float width=body*taper;
    float slim=(bulk>.10 && bulk<.15)?.16:0.;
    if(bone<=1.||bone>=15.){
      p.x*=1.+width*(bulk-slim*waist);
      p.y*=1.+width*(bulk-slim*.8*waist);
      if(woman){
        float curve=arch(z,1318.,76.)*arch(x,75.,64.);
        p.x*=1.-.18*waist-.12*chest+.04*arch(z,899.,71.);
        p.y+=smoothstep(0.,96.,p.y)*(curve*28.+chest*5.);
        p.y*=1.-.12*waist;
      }
      // The rest joint already moved with the wearer's frame. Bring
      // only the outside of the yoke in to meet it. Keep the lapel,
      // fasteners and front of the vest at the intended chest volume.
      float seam=smoothstep(93.,187.,x)*arch(z,1468.,88.)*shoulderInset.y;
      p.x-=sign(p.x)*seam*(shoulderInset.x+.86*bulk*width*x);
      p.y*=1.-seam*(.53*bulk+.063*float(woman));
    } else if(bone>=3.&&bone<=8.){
      // The shoulder is already placed by the skeleton. Taper about
      // the actual upper-arm line so the sleeve meets it at every width.
      if(bone==3.||bone==6.){
        float q=mix(192.,351.,clamp((1449.-p.z)/250.,0.,1.));
        p.x+=(p.x-sign(p.x)*q)*(bulk*.46-float(woman)*.125);
        p.y+=(p.y+20.)*(bulk*.55-float(woman)*.095);
      }
    } else {
      float scale=1.+(bulk*.58-float(woman)*.1)*smoothstep(195.,655.,z);
      float mid=sign(p.x)*mix(164.,98.,smoothstep(72.,936.,z));
      p.x=mid+(p.x-mid)*scale;
      p.y*=scale;
    }
 }
 return p;
}
`;
