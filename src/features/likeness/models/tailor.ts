import { BONES } from "@/features/play/people/bones";

/** The neutral mesh was fitted to REST. Sculpt before skinning so current
 * equipment, seated poses and cut limbs all use the same reference axes. */
export const fit = `
uniform vec4 reg[3];
uniform vec4 profileShape;
uniform vec4 contour;
uniform vec4 features;
uniform vec4 drape;
uniform float missing[${BONES.length}];
out float lost;

float arch(float x,float center,float width){
 float t=(x-center)/width;
 return exp(-t*t);
}
vec3 fitTo(vec3 p,float bone){
 bool woman=reg[2].z>0.;
 float bulk=reg[2].w;
 float x=abs(p.x);
 float z=p.z;
 if (bone==2.){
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
    p.y+=front*arch(y,614.,63.)*arch(x,0.,19.)*float(woman)*2.1;
    {
      float nose=arch(x,0.,21.)*arch(y,494.,63.);
      p.x+=sign(p.x)*front*arch(x,32.,26.)*arch(y,402.,56.)*contour.w;
      p.y+=front*(contour.x*nose+contour.y*arch(x,0.,40.)*arch(y,701.,60.)+
        contour.z*arch(x,0.,24.)*arch(y,614.,41.));
    }
    if(woman&&y>390.){
      p.y-=front*(4.6*arch(y,729.,56.)+arch(x,0.,12.)*arch(y,507.,51.)*3.41);
      p.z+=smoothstep(525.,760.,y)*6.31;
      p.x*=1.-smoothstep(527.,753.,y)*.044;
    }
    p.z+=((z-1650.)*smoothstep(390.,740.,y)*profileShape.w)
      + socket*features.w*(z-1665.) + brow*(.83+1.8*float(features.z==.55));
    p.z+=(1666.-z)*.024*float(woman);
    if(reg[2].y<.5){
      p.y+=front*arch(x,44.,22.)*arch(y,544.,60.)*(2.42+profileShape.z*41.);
      p.y+=front*arch(y,684.,77.)*(profileShape.x*23.-.4);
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
