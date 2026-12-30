/** Progress from the palm seam to the fingertip. The baker integrates
 * these same three bends to get the length of each phalanx at each ring. */
export const knuckleBands = [
  [0.065, 0.285],
  [0.412, 0.676],
  [0.679, 0.879],
] as const;

export const fingers = `
      // Three rotations in the palm plane. The radius is signed so the
      // inside of a closed finger shortens while its nail stays on top.
      float u=joints.z, t=hand[j/4][j%4], digit=float(j%4);
      mat2x3 plane=handPlane[j/4];
      vec3 edge=cross(plane[0],plane[1])*(j<4?1.:-1.);
      vec3 grip=vec3(.56,1.94,3.13)+vec3(.032,.037,.024)*digit;
      vec3 open=vec3(-.034,.086,.182)+vec3(.019,.026,.051)*digit;
      // The middle, ring and little fingers roll around a raked
      // handle. The other hand closes over those knuckles on a pistol.
      // Keep the trigger finger independent as the hand opens.
      if(j<4)grip=mix(grip,vec3(.607,1.925,3.07)+vec3(.011,-.06,-.17)*(digit-1.),contact.x*step(.5,digit));
      else grip=mix(grip,vec3(.453,1.69,2.92)+vec3(.104,.04,.03)*digit,contact.y);
      vec3 angle=fist?vec3(1.141,2.76,4.039)+digit*.041:mix(grip,open,t);

      // The support fingers go round a box section. Meet its bottom
      // with the first pad and turn up the outside face. The long middle
      // finger rolls a little farther over the lip than the shorter pinky.
      if(j>=4){
        vec3 support=vec3(.17,1.32,1.63)+vec3(.102,.131,.111)*(digit-1.5);
        support+=vec3(.09,.165,.087)*float(j==5);
        support-=vec3(.088,.152,.138)*float(j==7);
        support=mix(support,vec3(.006,.025,.15),t);
        angle=mix(angle,support,contact.z);
      }
      vec3 hinge=smoothstep(vec3(${knuckleBands.map((b) => b[0]).join(",")}),vec3(${knuckleBands.map((b) => b[1]).join(",")}),vec3(u));
      float turn=dot(vec3(hinge.x-hinge.y,hinge.y-hinge.z,hinge.z),angle);
      float c=cos(turn), s=sin(turn);
      vec2 radius=(curl.x/3.)*vec2(c-1.,s);
      vec2 reach=vec2(-dot(sin(angle),flex.yzw),dot(cos(angle)-1.,flex.yzw));
      local+=plane*(reach+radius);
      if(!fist)local+=edge*(curl.y/3.)*t*(j<4?1.-contact.x:1.-contact.z);
      vec2 across=transpose(plane)*n;
      n+=plane*(mat2(c,s,-s,c)*across-across);
`;
