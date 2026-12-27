/** Millimetres in the garment's original pattern. The cut follows the
 * skin through every pose, including the alternate body proportions.
 * Texture derivatives give both a stitched close-up and a quiet distant
 * silhouette on the board. See CUTS in studio.ts. */
export const FABRIC = `
in vec3 vPattern;
uniform sampler2D uInk;
uniform vec4 uCutting; // plate, cut, curved frame, under armor
uniform vec3 uDye;

float stripe(float x,float r,float aa){
  return 1.0-smoothstep(r-aa,r+aa,abs(x));
}
float bar(float x,float a,float b,float aa){
  return smoothstep(a-aa,a+aa,x)*(1.0-smoothstep(b-aa,b+aa,x));
}
void fabric(inout vec3 color,inout vec4 finish,inout vec3 glow){
  vec3 p=vPattern*1000.0;
  float x=abs(p.x), z=p.z;
  float cut=uCutting.y;
  bool shell=uFit.x==3.0;
  bool jacket=(cut<4.5 || cut==8.0);
  bool sport=cut==2.0 || cut==3.0;
  bool tank=cut==5.0 || cut==9.0;
  bool armor=uCutting.w>0.0;
  bool cloth=vMade==3||vMade==4||vMade==5||vMade==7;
  bool front=p.y>0.0;
  float aa=clamp(length(fwidth(p))*0.34,0.55,15.0);
  float near=1.0-smoothstep(1.2,4.6,aa);
  vec3 tape=mix(vec3(0.84,0.88,0.89),uDye,0.24);
  vec3 thread=vec3(0.058,0.064,0.092);
  if (!shell) {
    bool torso=x<186.0 && (z>973.0 || (cut==3.0 && z>456.0));
    if(torso && (vMade==1 || vMade==3 || vMade==4)){
      // Cut material boundaries per fragment to keep them smooth through
      // large triangles at the clavicle and where two garments meet.
      if(tank && x<176.0 && z>1366.0){
        float neckline=length(vec2(p.x,max(0.0,1518.0-z)*(front?0.92:1.44)));
        float bare=1.0-smoothstep(91.0-aa,91.0+aa,neckline);
        color=mix(uColor[3],uColor[1],bare);
        finish=mix(uShine[3],uShine[1],bare);
        color=mix(color,thread,stripe(neckline-94.0,3.0,aa)*0.85);
        cloth=bare<0.5;
      }
      if(!tank && z>1405.0){
        float base=1503.0-0.42*x;
        float neck=smoothstep(1504.0,1526.0,z)*(1.0-smoothstep(52.0,60.0,length(p.xy+vec2(0.0,9.0))));
        color=mix(uColor[3],uColor[7],smoothstep(base-35.0,base+2.0,z));
        color=mix(color,uColor[1],neck);
        finish=mix(uShine[3],uShine[1],neck);
        cloth=neck<0.5;
      }
      if(jacket && cut!=8.0 && front && z<1516.0){
        float edge=(cut==4.0 ? 27.0 : 54.0)+0.024*(1440.0-z)+6.0*sin(z*0.01);
        if(cut==4.0) edge+=max(0.0,z-1320.0)*0.21;
        float seam=x-edge;
        vec3 inset=z<996.0 ? uColor[5] : uColor[4];
        vec3 inner=mix(inset,thread,smoothstep(1410.0,1450.0,z));
        vec3 frontPanel=mix(inner,uColor[3],smoothstep(-aa,aa,seam));
        frontPanel=mix(frontPanel,thread,stripe(seam,7.0,aa)*0.88);
        float tooth=stripe(seam,2.3,aa)*(0.8+0.2*near*sin(z*1.1));
        frontPanel=mix(frontPanel,vec3(0.72,0.69,0.65),tooth);
        frontPanel+=tape*near*stripe(seam-10.0,0.8,aa)*0.45*step(0.0,sin(z*0.7));
        // Tailoring marks stay with the flat pattern. A folded lapel
        // on the suit, dark ribbing on the racer and one woven tab.
        if(cut==4.0){
          float lapel=edge+31.0-0.11*(z-1310.0)+15.0*step(1380.0,z);
          float face=bar(x,edge+2.0,lapel,aa)*bar(z,1238.0,1443.0,aa);
          frontPanel=mix(frontPanel,uColor[7]*0.42+uColor[3]*0.35,face);
          frontPanel+=tape*stripe(x-lapel,1.2,aa)*0.62*face;
        }
        if(cut==2.0){
          float side=x-141.0+0.13*(1290.0-z);
          float panel=smoothstep(-aa,aa,side)*bar(z,1040.0,1380.0,aa);
          frontPanel=mix(frontPanel,thread*(1.0+0.34*near*sin(z*0.68)),panel*0.86);
          frontPanel+=tape*stripe(side-3.0,1.35,aa)*0.54*panel;
        }
        if(!armor && p.x< -52.0 && x<171.0 && z>1224.0 && z<1388.0){
          float level=z-1294.0-0.26*(x-101.0);
          float line=bar(x,81.0,155.0,aa);
          float pocket=bar(level,-10.0,6.0,aa)*line;
          frontPanel=mix(frontPanel,thread,pocket*0.96);
          frontPanel+=tape*stripe(level+9.0,1.2,aa)*line*0.78;
          float tag=bar(x,81.0,112.0,aa)*bar(level,9.0,24.0,aa);
          glow+=tag*uDye*0.96;
          float code=bar(x,81.0,134.0,aa)*bar(level,33.0,48.0,aa);
          frontPanel=mix(frontPanel,thread,code);
          frontPanel+=tape*code*(0.26+0.163*near*sign(sin(x*0.73)+sin(x*1.27)));
        }
        float tapeEdge=stripe(seam-9.0,3.4,aa)*bar(z,1008.0,1425.0,aa);
        if(cut==3.0)tapeEdge*=0.34;
        glow+=uDye*tapeEdge*0.78;
        color=mix(frontPanel,color,smoothstep(1442.0,1487.0,z));
      }
    }
    if(tank && z>1210.0 && x>115.0 && (vMade==1 || vMade==3)){
      float armhole=x-(148.0-24.0*uCutting.z)-0.11*(z-1290.0);
      float bare=smoothstep(-aa,aa,armhole);
      color=mix(uColor[3],uColor[1],bare);
      color=mix(color,thread,stripe(armhole+4.0,3.1,aa)*0.78);
      finish=mix(uShine[3],uShine[1],bare);
      cloth=bare<0.5;
    }
    // Roll the edge of a sleeve around the actual wrist or elbow
    // opening. The knit ends on the same plane as the cuff geometry.
    if(!tank && x>251.0 && z>770.0 && vReach<0.091){
      float reach=vReach*1000.0;
      float knit=1.0-smoothstep(56.0-aa,56.0+aa,reach);
      color=mix(color,thread*(1.12+0.18*near*sin(0.96*reach)),knit);
      color+=tape*stripe(reach-48.0,1.5,aa)*0.58;
      glow+=uDye*stripe(reach-39.0,3.0,aa)*0.59;
      cloth=true;
    }
    if(cloth){
      float warp=z+0.44*p.y+6.0*sin(p.x*0.033+p.y*0.025);
      float rib=sin(warp*1.4)*sin((p.x+p.y)*1.05);
      float folds=grain(vPattern*1.2);
      float bias=0.5+0.5*sin(warp*0.137+2.6*folds);
      float pinch=exp(-abs(z-1040.0)*0.013)+exp(-abs(z-470.0)*0.022)+
        exp(-abs(z-1110.0)*0.018)*step(287.0,x);
      float crease=pinch*(bias*bias-0.38);
      color*=1.0+0.079*folds+0.072*near*rib+0.29*crease;
      bool leather=(sport && vMade==3) || vMade==7;
      finish.xy = leather ? vec2(0.5+0.16*crease,21.0) : vec2(0.17,13.0);
      if(tank && z>1010.0)color*=1.0+0.05*near*sin(1.9*(p.x+p.y));
      if(jacket && z>1010.0 && !armor){
        // Contrasting shoulder yoke, laid on the bias, and taped seams.
        float yoke=z-1411.0-0.17*x-0.12*p.y;
        if(x<216.0 && z<1505.0 && (!front || x>58.0)){
          color=mix(color,thread,smoothstep(-aa,aa,yoke)*0.61);
          color+=tape*stripe(yoke,1.7,aa)*0.56;
          if(!front)glow+=uDye*bar(x,64.0,154.0,aa)*stripe(yoke-10.0,2.9,aa)*0.65;
        }
        if(x>215.0 && sport){
          float around=(x-262.0)*0.72-(z-1370.0)*0.69;
          color=mix(color,thread,bar(around,-22.0,32.0,aa)*0.7);
          color=mix(color,tape,bar(around,-15.0,1.0,aa)*0.95);
          glow+=uDye*stripe(around-16.0,5.5,aa)*0.84;
        }
      }
      // Vertical panel joins, kick tape and ribbing on the trouser knees.
      if(z<972.0 && vMade==5){
        float strength=1.0-smoothstep(712.0,909.0,z);
        float leg=x-96.0-0.09*(915.0-z);
        float outer=abs(leg)-48.0;
        color*=1.0-0.28*smoothstep(-4.0,5.0,outer)*strength;
        color+=tape*stripe(outer,1.15,aa)*0.31*strength;
        float knee=z+abs(leg)*0.41;
        float guard=bar(knee,476.0,590.0,aa)*step(40.0,p.y);
        color*=1.0+guard*(0.23+0.21*sin(knee*0.39));
        float stripeZ=z-311.0-leg*0.51;
        color=mix(color,thread,bar(stripeZ,-13.0,27.0,aa));
        color+=tape*stripe(stripeZ,4.6,aa)*0.7;
        glow+=uDye*stripe(stripeZ-16.0,2.2,aa)*0.75;
      }
      if(vMade==3 && !armor && cut==3.0 && x<220.0 && z<1065.0){
        float band=z-1002.0+0.08*x;
        if(!front){
          float tab=bar(x,78.0,176.0,aa);
          color=mix(color,thread,bar(band,-24.0,23.0,aa)*0.84);
          color+=tape*(stripe(abs(band)-19.0,1.3,aa)*0.45+tab*stripe(band-5.0,2.5,aa)*0.54);
          glow+=uDye*tab*stripe(band+6.5,2.4,aa)*0.72;
          float sewn=x-18.0+0.04*max(0.0,z-746.0);
          color=mix(color,thread,(1.0-smoothstep(-aa,aa,sewn))*bar(z,484.0,985.0,aa)*0.86);
        }
      }
      if(cut==4.0 && x<184.0 && z<1031.0 && (vMade==3||vMade==4)){
        color=mix(thread,color,smoothstep(968.0,1002.0,z));
        color+=tape*stripe(z-980.0,1.08,aa)*0.6;
      }
      if(cut==3.0 && vMade==3 && z<1000.0){
        float tail=z-468.0-0.07*x;
        color=mix(color,thread,bar(tail,-30.0,47.0,aa)*0.74);
        glow+=uDye*stripe(tail-26.0,5.0,aa);
        color+=tape*stripe(tail-53.0,1.9,aa)*0.93;
        float bars=bar(tail,78.0,152.0,aa)*bar(-p.x,105.0,182.0,aa);
        color+=tape*bars*step(0.4,sin(tail*0.19+0.16*p.x))*0.66;
      }
    }
  }
  // Dyed webbing. Keep each armor shell's own surface and damage.
  if(shell && z<1515.0 && z>365.0){
    float wear=clamp(uFit.z,0.0,1.0);
    if(vMade==3 && z>1160.0) {
      float outside=step(185.0,x);
      float trace=z-1426.0+0.59*(x-257.0);
      float stripeMask=outside*bar(trace,-12.0,14.0,aa);
      float label=outside*bar(trace,19.0,25.0,aa);
      color=mix(color,thread,bar(trace,-24.0,36.0,aa)*outside*0.91);
      color=mix(color,uDye,stripeMask*(0.86-wear*0.4));
      glow+=uDye*(label*0.76+stripeMask*0.15)*(1.0-0.7*wear);
      // Shallow stippling and a clean chipped line round the carrier.
      if(x<176.0 && abs(p.y)>105.0){
        float split=abs(x-66.0)-0.07*(z-1322.0);
        float twill=sin(split*1.76+z*1.74)*sin(z*1.68-split*1.92);
        color*=0.98+0.082*twill*near;
        color=mix(color,thread,0.42*bar(z-0.17*x,1218.0,1264.0,aa));
        glow+=0.56*uDye*stripe(z-0.17*x-1240.0,2.6,aa)*(1.0-wear);
      }
    }
    if(vMade==8)color=mix(color,uDye,0.38-0.21*wear);
  }
  if(uCutting.x<0.0 || z<1020.0 || (!shell && !cloth)) return;
  // Clear of the blade rack on the chest. On a plate carrier use
  // the actual armor surface, leaving hardware and optics exposed.
  vec2 uv;
  if (shell) {
    if ((vMade!=3 && vMade!=4) || abs(p.y)<112.0) return;
    uv = front ? vec2(59.0-p.x,1328.0-z)/89.0 : vec2(p.x,1298.0-z)/201.0;
  } else if(!front){
    if(p.y> -62.0 || armor) return;
    uv=vec2(p.x,1284.0-z)/(245.0-uCutting.z*24.0);
  } else if (tank){
    uv=vec2(-p.x,1292.0-z)/(193.0-uCutting.z*20.0);
  } else {
    if(p.y<32.0 || armor) return;
    uv=vec2(113.0-10.0*uCutting.z-p.x,1349.0-z)/(85.0-uCutting.z*8.0);
  }
  vec2 q=vec2(mod(uCutting.x,2.0),floor(uCutting.x/2.0))*0.5+0.25+uv*0.4375;
  vec2 dx=dFdx(q),dy=dFdy(q);
  if(max(abs(uv.x),abs(uv.y))>0.546) return;
  vec3 mask=textureGrad(uInk,q,dx,dy).rgb;
  float coverage=mask.r+mask.g+mask.b;
  vec3 ivory=mix(vec3(0.94,0.93,0.85),uDye,0.16);
  color=mix(color,thread,coverage);
  color+=ivory*mask.r*0.94+uDye*mask.g;
  finish.xy=mix(finish.xy,vec2(0.52,28.0),mask.r);
  glow+=0.29*ivory*mask.r+0.9*uDye*mask.g;
}
`;
