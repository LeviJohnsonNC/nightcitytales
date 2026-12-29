import { add, dot, mix, mul, unit, type V } from "@/features/play/people/frames";
import { FINISH as F } from "./format";
import { smooth } from "./hands";
import type { LightView } from "./renderer";

type Fixture = { color: V; way: V };

// These directions and colors are uniform across a person. Compute them
// once for a draw, including in the small apartment and tactical views.
export function reflectors(view: LightView, [warm, cool]: readonly [V, V], light?: Fixture) {
  const { to, up, key, right } = view;
  const power = light ? Math.max(...light.color) : 0;
  const lamp: V = light ? mul(light.color, 1 / Math.max(0.001, power)) : [0, 0, 0];
  const local = smooth(0.09, 0.85, power);
  // Strong saturated fixtures overtake the two soft city reflections.
  const spill = local * smooth(0.08, 0.62, 1 - Math.min(...lamp));
  const left = mix(warm, lamp, 0.65 * spill);
  const side = mix(cool, lamp, 0.53 * spill);
  const ceiling = mix(add(mul(cool, 0.46), mul(warm, 0.18)), lamp, 0.9 * spill);
  // Bring a reverse key around to the same side of the face.
  const front = add(add(mul(to, 0.89), mul(up, 0.41)), mul(right, dot(key, right) * 0.82));
  const soft = unit(light ? add(front, mul(light.way, 0.16 * local)) : front);
  // At a raised camera angle the eye sockets, upper body and boots
  // compete with a lit floor. Widen the reflected light on those planes.
  const elevation = smooth(0.12, 0.59, to[2]);
  const half = unit(add(soft, to));
  const overhead = unit(add(light?.way ?? [0, 0, 1], mul(to, 0.28)));
  const glancing = unit(add(half, add(mul(right, 0.3), mul(up, 0.17))));
  const indirect = add(
    mix([0.92, 0.91, 0.99], [0.79, 0.87, 1.03], local),
    mul(add(lamp, [-0.48, -0.48, -0.48]), 0.21 * spill),
  );
  const direct = add(
    mix([1.025, 0.997, 0.976], [1, 1.048, 1.085], local),
    mul([0.073, 0.064, 0], spill),
  );
  const sky = mix(add(mul([0.88, 0.94, 1], 0.84), mul(cool, 0.16)), lamp, 0.56 * spill);
  return {
    lamp,
    left,
    side,
    ceiling,
    soft,
    half,
    local,
    spill,
    elevation,
    overhead,
    glancing,
    indirect,
    direct,
    sky,
  };
}

// One upload for the whole light rig. The first six directions and
// colors are also shared by the strand and equipment shading below.
export const PANEL_COUNT = 12;
export function writePanels(out: Float32Array, rig: ReturnType<typeof reflectors>) {
  out.set(rig.lamp, 0);
  out.set(rig.left, 3);
  out.set(rig.side, 6);
  out.set(rig.ceiling, 9);
  out.set(rig.soft, 12);
  out.set(rig.half, 15);
  out[18] = rig.local;
  out[19] = rig.spill;
  out[20] = rig.elevation;
  out.set(rig.overhead, 21);
  out.set(rig.glancing, 24);
  out.set(rig.indirect, 27);
  out.set(rig.direct, 30);
  out.set(rig.sky, 33);
}

// Keep the original lamp response for rigid machinery and shots with
// their own art direction. A custom finish receives this light as input.
export const fixtureLight = `
    shade+=ao*fixture*(light(dot(normal,bounce),2.)*(.28*base+.19*fres)+glossy*light(dot(r,bounce),10.));
`;

// Irradiance and the baked surface detail are already in shade. Reflect
// the local sources with the same normals, before emission and the flash.
// A dedicated shot can supply its own finish instead. No additional textures.
export const reflectedLight = `
  if(rigid){${fixtureLight}}else{
    vec3 lamp=panels[0], leftLight=panels[1], rightLight=panels[2];
    vec3 ceiling=panels[3], soft=panels[4], halfSoft=panels[5];
    float local=panels[6].x, spill=panels[6].y, elevation=panels[6].z;
    float broad=smoothstep(-.42,.97,dot(normal,soft));
    float rise=cameraN.y;
    float top=light(dot(cameraN,normalize(vec3(.21,1.,-.19))),2.76);
    vec3 reflected=leftLight*leftEdge+rightLight*rightEdge;
    vec3 border=mix(leftLight,rightLight,smoothstep(-.42,.42,turn));
    vec3 wrap=reflected+.56*border*fres*smoothstep(-.89,.19,rise)+.7*ceiling*top;
    wrap*=1.+.43*elevation;
    float dark=1.-smoothstep(.115,.49,lightness);
    float overhead=light(dot(normal,panels[7]),2.6);

    if(face||part==${F.skin}){
      // Keep the color of the direct light and the cool reflected light
      // separate. Shadow detail comes from the wearer's actual pigment.
      float exposed=smoothstep(-.90,.48,rise);
      float scatter=neck?.25:1.;
      shade*=mix(panels[9],panels[10],broad)*(.966+.100*dark)*(.967+.064*exposed);
      shade*=.90+.10*smoothstep(-.30,.62,dot(normal,key));
      vec3 skinKey=vec3(1.,.89,.83);
      float amount=.058+.037*local+.104*spill+elevation*(face?.071+.099*dark:.048+.018*dark);
      vec3 skinFill=base*amount*skinKey*broad*(face?.85:.61)*(1.+.74*dark);
      skinFill+=(.006+.021*dark)*broad;
      skinFill+=elevation*(.24*base+.017)*(.28+.72*broad)*max(.22,dark);
      skinFill+=fixture*(.11*base+.047)*overhead;
      skinFill+=ceiling*.044*light(dot(cameraN,normalize(vec3(.74,.2,.68))),6.);
      skinFill+=wrap*(face?.205:.25)*(1.08+.33*spill)+reflected*base*.14;
      skinFill+=spill*lamp*(.012+.031*(1.-broad));
      // Small specular highlights sit on a broad lobe. Retain pores on
      // both light and dark skin without whitening an entire shoulder.
      float broadSheen=light(dot(normal,halfSoft),28.);
      float glisten=broadSheen*broadSheen;
      float sky=light(dot(cameraN,normalize(vec3(.08,1.,.99))),20.);
      vec3 skyColor=panels[11];
      float polish=clamp(.12+glossy*8.,.22,.99);
      skinFill+=skinKey*(.043*glisten+.017*broadSheen)*(.51+.49*dark);
      if(scalp){
        vec3 p=bound-vec3(0.,-2.,1666.);
        float high=gauss(p.z-26.,23.);
        float cheek=gauss(abs(p.x)-36.,23.)*gauss(p.z+22.,19.);
        float tip=gauss(p.x,11.)*gauss(p.z+29.,22.);
        float oil=.29+smoothstep(15.,54.,p.y)*(.88*cheek+.71*tip+.43*high);
        float sheen=light(dot(normal,panels[8]),35.);
        skinFill+=oil*((.046*glisten+.049*sheen)*skinKey+.064*sky*skyColor)*(.58+.51*polish);
        skinFill+=base*(.044+.102*dark)*exposed*broad;
      }else if(part==${F.skin}){
        float corner=light(dot(cameraN,normalize(vec3(.53,.82,.72))),41.);
        skinFill+=skyColor*(.126*sky+.082*corner)*(.46+1.13*polish)*mix(vec3(1.),vec3(1.,.83,.68),dark);
      }
      shade+=ao*scatter*skinFill;
    }else if(part==${F.cornea}||part==${F.lid}){
      // Iris and the fine wet rim stay visible against the shaded socket.
      shade=shade*1.11+ao*base*(.078+.093*elevation);
    }else if(hair){
      // The interpolated tangent runs along a lock even when it bends.
      // A thin streak slides along the cuticle, off the darker undercoat.
      float lock=part==${F.strand}?1.:part==${F.hair}?.8:.14;
      vec3 glimmer=mix(vec3(.97,.89,.79),rightLight,.41);
      shade+=ao*glimmer*cuticle*(.075+.058*elevation+.041*spill)*(.26+.74*broad)*(.4+.6*dark);
      vec3 dye=base*(.18+.47*dark);
      shade+=ao*lock*(wrap*(.072+.72*dye)+dye*(1.05*top+.27*broad+.46*local*overhead));
    }else if(part!=${F.glow}&&part!=${F.led}&&part!=${F.signal}&&part!=${F.optic}){
      // The fabric's weave carries the bounce. Polished surfaces also
      // mirror a strip of the lamp, with the reflection broken by wear.
      bool chrome=metal||part==${F.titanium}||part==${F.brushed}||part==${F.brass}||
                  part==${F.nickel}||part==${F.zipper}||part==${F.frame}||part==${F.lens}||part==${F.faceglass};
      bool leather=part==${F.hide}||part==${F.boot}||part==${F.jacket}||part==${F.glove}||part==${F.belting};
      float smoothness=smoothstep(.028,.19,glossy);
      float skyBand=light(dot(cameraN,normalize(vec3(-.33,1.,.34))),12.);
      float mirror=light(dot(vec3(x,y,dot(r,to)),normalize(vec3(.72,.15,.72))),29.);
      bool steel=part==${F.prop};
      float rim=chrome?.29:leather?.173:steel?.21:.088+.072*smoothness;
      vec3 response=wrap*rim*(.44+.68*dark);
      response+=ceiling*skyBand*min(.36,.025+glossy*1.06);
      response+=rightLight*mirror*min(.25,glossy*.76);
      response+=fixture*(overhead*(.16*base+.105*fres)+glossy*light(dot(r,bounce),10.));
      if(chrome||steel){
        float strip=band(y,.43-.32*turn,.085);
        float warmStrip=band(x,-.63,.087);
        response+=(rightLight*strip+leftLight*warmStrip)*(steel?.063:.052+.143*smoothness);
      }else if(leather){
        response+=light(dot(normal,halfSoft),24.)*(.032+.054*smoothness);
      }
      float fill=(.069+.20*dark)*broad+.053*local;
      fill+=elevation*(.045+.27*dark)*(.38+.62*broad);
      shade+=ao*(response+base*fill);
    }
  }
`;
