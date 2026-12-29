// Surface gradient in world space. W is in metres, heights in mm.
// Differentiate the actual pose so the relief follows a turning surface
// even across a stretched or mirrored projection. Bound the slope at
// silhouettes and at triangles that become smaller than one pixel.
export const surfaceRelief = `
vec3 raised(vec3 n,float height){
  vec3 dx=dFdx(W)*1000.,dy=dFdy(W)*1000.;
  vec3 a=cross(dy,n), b=cross(n,dx);
  float det=dot(dx,a);
  vec3 gradient=a*dFdx(height)+b*dFdy(height);
  vec3 slope=gradient*sign(det)/max(.001,abs(det)+1.5*length(gradient));
  return normalize(n-slope);
}
`;

// A branching vein across the back of the hand, tendons at the wrist,
// knuckle planes and short folds. All distances follow the unposed limb.
// detailCoord.z is progress along a digit, negative along the thumb.
export const handRelief = `
void creases(vec3 q,float inner,float scale,float pore, inout vec3 skin,inout vec3 normal,inout float gloss){
  float fine=1.-smoothstep(.8,2.94,scale);
  float show=1.-smoothstep(2.7,6.4,scale);
  float side=sign(bound.x);
  float along=q.x, across=q.y;
  float back=1.-inner;
  float pink=abs(q.z);
  float flow=across+side*3.4*sin(.089*along)+1.06*sin(.32*along+.63*side);
  float vein=gauss(flow+5.-.387*along,1.54)*gauss(along-22.,31.);
  vein+=gauss(flow-14.+.43*along,1.23)*gauss(along-40.,17.);
  vein+=gauss(flow+6.+.314*along,1.27)*gauss(along-23.,25.);
  vein*=back*smoothstep(-9.,13.,along)*(1.-smoothstep(47.,69.,along));
  float d=along+134.;
  float path=across-12.+.177*d-6.9*sin(.037*d+side)-1.54*cos(.127*d+side)+.62*sin(.31*d);
  float split=path+.48*d+2.2*sin(.08*d);
  vein+=back*(gauss(path,1.57)*gauss(d,74.)+.66*gauss(split,1.32)*gauss(d-26.,23.));
  vein*=show*(reg[2].z>.5?.68:.98);
  // Variation along the digit keeps the folds from forming rings.
  float finger=smoothstep(.06,.215,pink);
  float t=pink+.012*sin(.33*across+side)+.004*sin(.94*across)+.0031*pore;
  float knuckle=gauss(pink-.177,.097)+.67*gauss(pink-.544,.06)+.46*gauss(pink-.775,.056);
  float crease=(gauss(t-.521,.008)+.65*gauss(t-.551,.0064)+.71*gauss(t-.768,.007))*back;
  crease+=inner*(gauss(t-.436,.014)+.72*gauss(t-.47,.012)+gauss(t-.721,.014));
  if(q.z<0.){
    crease=gauss(t-.69,.008)+.65*gauss(t-.715,.009);
    knuckle=gauss(pink-.70,.054);
  }
  crease*=fine*finger;
  float palm=inner*(gauss(along-44.+.41*across+.014*across*across,.67)+
    .61*gauss(along-55.-.19*across,.76))*fine;
  float flush=knuckle*(.35+.37*back)*show;
  float height=.637*vein-.156*crease-.17*palm+.058*pore*fine;
  normal=raised(normal,height);
  skin*=vec3(1.+.045*flush,1.-.082*flush,1.-.086*flush);
  skin*=(1.-.188*crease-.146*palm)*(1.+vec3(.004,.063,.074)*vein);
  gloss+=.025*knuckle*back+.011*vein;
}
`;
