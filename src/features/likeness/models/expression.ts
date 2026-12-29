/** The same opening controls lashes, iris shading and catchlights. A
 * blink always wins, even if someone is already squinting or looking down. */
export const lids = `
float startle(){
  return smoothstep(.33,.92,expression.z)*smoothstep(.14,.56,inflection.z)*(1.-expression.x);
}
float closure(){
  if(!FITTED)return expression.x;
  float squint=.147*max(0.,-expression.z)+.092*max(0.,expression.w);
  float follow=.26*max(0.,inflection.x);
  return expression.x+(1.-expression.x)*(squint+follow);
}
`;

/** Registered to the front plate of each head. Move the skin, underlying
 * planes, and facial hair together. The profile and hairline stay fixed. */
export const features = `
void expressionShape(vec3 p, vec2 uv, bool scruff, inout vec3 local, inout vec3 n){
  float side=sign(p.x);
  vec2 face=scruff?vec2(abs(p.x)/.321,400.+(1666.-p.z)/.321):vec2(abs(uv.x-447.5),uv.y);
  float x=face.x;
  float y=face.y;
  // The outer brow can go up alone. The inner end slides toward the
  // bridge and down under tension. Let the forehead follow it partway.
  float front=smoothstep(33.,54.,p.y);
  float outer=smoothstep(47.,129.,x);
  float raise=expression.z+inflection.y*side*(.18+.84*outer);
  float furrow=max(0.,-expression.z);
  float brow=arch(x,88.,82.)*arch(y,344.-outer*7.,38.)*front;
  float inner=arch(x,48.,48.)*arch(y,355.,26.)*furrow*front;
  float temple=arch(x,113.,56.)*arch(y,323.,53.)*front;
  float separate=smoothstep(1.,19.,x);
  float lift=brow*raise;
  local.z+=lift*4.65+temple*max(0.,raise)*1.95-inner*1.81;
  local.x+=side*separate*(.74*lift-1.64*inner);
  local.y+=1.17*inner-.48*lift;
  // Pull towards the ear and collect the cheek beneath the lower
  // orbital rim. Leave the corners of the nose and the philtrum alone.
  float smile=expression.w*(1.+side*(.085+.15*inflection.y));
  float grin=max(0.,smile);
  float press=max(0.,-inflection.z);
  float open=max(0.,inflection.z);
  // A startle lifts the inner brow more than the arch and releases
  // the corners even on a face photographed with a half-smile.
  float alarm=smoothstep(.18,.49,open)*smoothstep(.22,.92,expression.z);
  float slack=alarm*arch(x,84.,42.)*arch(y,611.,52.)*front;
  local.z+=alarm*brow*(1.32-3.78*outer)-4.61*slack;
  local.x-=side*separate*(1.54*alarm*brow+.83*slack);
  float jaw=arch(y,695.,99.)*(1.-smoothstep(58.,178.,x))*front;
  float lip=arch(y,614.,24.)*(1.-smoothstep(21.,72.,x))*front;
  float corner=arch(x,82.,58.)*arch(y,607.,48.)*front;
  float cheek=arch(x,113.,65.)*arch(y,514.,72.)*front*grin;
  float squint=arch(x,105.,50.)*arch(y,462.,32.)*front;
  float pull=corner*smile;
  float tension=abs(pull);
  local.x+=side*separate*(3.9*tension+1.21*cheek-.83*press*lip);
  local.y+=2.1*cheek-2.69*tension+1.55*press*lip-1.73*jaw*open;
  local.z+=pull*6.3+cheek*4.3+.91*grin*jaw+1.72*squint*(grin+furrow);
  local.z+=press*(1.94*lip*clamp((y-612.)*.108,-1.,1.)+1.54*jaw);
  local.z-=open*4.9*jaw*smoothstep(614.,663.,y);
  n=normalize(n+vec3(side*(.093*pull+.05*inner),0.,.13*cheek-.11*lift+.071*squint*furrow));
}
`;
