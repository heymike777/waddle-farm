import * as T from 'three'

// All patterns use model space so the grain follows the moving pieces.
const clay = `
    // Fine pressed ridges fade away at the scale of a wardrobe card.
    float ridge=dot(localPoint,vec3(41.,118.,32.))+3.4*sin(11.*localPoint.x+7.*localPoint.z);
    float grain=sin(ridge)*sin(89.*localPoint.x+35.*localPoint.y);
    diffuseColor.rgb*=1.+.045*grain*(1.-smoothstep(.85,2.4,fwidth(ridge)));
  `
const details = {
  simonFace: `
    float x=abs(localPoint.x), y=localPoint.y, z=localPoint.z;
    float temple=smoothstep(.33,.56,x);
    float hairline=.367+.055*smoothstep(.0,.28,x)-.303*temple-.57*(1.-smoothstep(-.25,.25,z));
    float fadeLine=y-hairline;
    float aa=max(.004,.6*fwidth(fadeLine));
    float grain=fract(sin(dot(floor(localPoint*125.),vec3(3.1,17.4,8.5)))*471.37);
    grain=(grain-.5)*(1.-smoothstep(.72,1.8,fwidth(x+y)*125.));
    vec3 buzz=mix(vec3(.212,.108,.073),vec3(.063,.032,.03),smoothstep(.03,.24,fadeLine));
    diffuseColor.rgb=mix(diffuseColor.rgb,buzz*(1.+grain*.51),smoothstep(-.018-aa,.018+aa,fadeLine));
    float cheek=-.303+.199*smoothstep(.06,.388,x)+.36*smoothstep(.49,.59,x);
    float jaw=min(cheek-y,z-.098+.414*max(0.,-y));
    aa=max(.006,.61*fwidth(jaw));
    vec3 beard=mix(vec3(.044,.018,.02),vec3(.087,.041,.032),smoothstep(-.58,-.06,y));
    diffuseColor.rgb=mix(diffuseColor.rgb,beard*(1.+grain*.34),smoothstep(-aa,aa,jaw));
  `,
  simonJersey: `
    // The college-style 23 follows the curve of the chest.
    float x=atan(localPoint.x*.779,localPoint.z)*.606;
    float y=localPoint.y-.91;
    float u=abs(x)-.156;
    float horizontal=max(abs(u)-.117,abs(abs(y)-.155)-.034);
    float middle=max(abs(u)-.11,abs(y)-.034);
    float stem=max(abs((x<0. && y>0. ? -u : u)-.087)-.03,abs(y)-.157);
    float d=min(stem,min(horizontal,middle));
    d=max(d,abs(u)+abs(y)-.267);
    float aa=max(.002,.58*fwidth(d));
    diffuseColor.rgb*=.91+.09*cos(76.*x)*(1.-smoothstep(.016,.038,fwidth(x)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.99,.9,.82),1.-smoothstep(.014-aa,.014+aa,d));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.019,.042),1.-smoothstep(-aa,aa,d));
    float side=abs(localPoint.x)-.425+.235*(localPoint.y-1.42);
    float piping=min(side,localPoint.y-1.22);
    aa=max(.002,.58*fwidth(piping));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.02,.036),1.-smoothstep(.032-aa,.032+aa,abs(piping)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.945,.84),1.-smoothstep(.011-aa,.011+aa,abs(piping)));
    float neck=localPoint.y-1.482-.35*abs(x);
    aa=max(.003,.57*fwidth(neck));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.87,.014,.033),smoothstep(-aa,aa,neck));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.98,.921,.88),smoothstep(.029-aa,.029+aa,neck));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.437,.21),smoothstep(.051-aa,.051+aa,neck));
  `,
  kumekaHorn: `
    float stripe=sin(9.*3.141593*localPoint.y);
    float aa=max(.012,.55*fwidth(stripe));
    diffuseColor.rgb=mix(vec3(.051,.17,.89), vec3(.96,.147,.009),smoothstep(-aa,aa,stripe));
    diffuseColor.rgb*=.55+.45*smoothstep(.03,.17+aa,abs(stripe));
  `,
  kumekaHoodie: `
    // Keep the three touching circles round as the sweatshirt curves away.
    float x=atan(localPoint.x*.818,localPoint.z)*.706;
    float cx=clamp(floor(x/.322+.5),-1.,1.);
    float d=length(vec2(x-cx*.322,localPoint.y-.935));
    float aa=max(.002,.58*fwidth(d));
    vec3 logo=cx<0.?vec3(.88,.52,.62):cx>0.?vec3(.94,.175,.041):vec3(.85,.321,.256);
    diffuseColor.rgb=mix(diffuseColor.rgb,logo,1.-smoothstep(.162-aa,.162+aa,d));
  `,
  wifKnit: `
    // Chevron stitches wrap around the dome, with raised ribs on the cuff.
    float angle=atan(localPoint.x,localPoint.z);
    float column=angle*48.;
    float y=localPoint.y;
    float rib=cos(column);
    float stitch=cos(y*100.+2.8*abs(fract(column/6.2831853)-.5)*2.);
    float knit=mix(.16*rib,.05*rib+.107*stitch,smoothstep(.193,.216,y));
    float fade=1.-smoothstep(.85,2.7,fwidth(column)+fwidth(y*80.));
    diffuseColor.rgb*=1.+knit*fade;
    diffuseColor.rgb*=mix(vec3(1.,.74,.81),vec3(1.),smoothstep(.175,.31,y));
  `,
  wifFace: `
    float x=abs(localPoint.x);
    float d=-.155+.113*smoothstep(.16,.51,x)-localPoint.y-.67*max(0.,.26-localPoint.z);
    float aa=max(.002,.58*fwidth(d));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.716),smoothstep(-aa,aa,d));
  `,
  wifBib: `
    float d=localPoint.z-.334+.135*localPoint.y;
    float aa=max(.002,.58*fwidth(d));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.9,.716),smoothstep(-aa,aa,d));
  `,
  clay,
  clayBelly: `
    float patchZ=localPoint.z-.32-.105*localPoint.y;
    float aa=max(.002,.58*fwidth(patchZ));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.863,.497),smoothstep(-aa,aa,patchZ));
    ${clay}
  `,
  rayFace: `
    float x=abs(localPoint.x);
    float edgeY=.183+.095*sin(x*5.7)-.38*x*x;
    float d=min(edgeY-localPoint.y,localPoint.z-.12-.52*x*x);
    float aa=max(.002,.58*fwidth(d));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.255,.043,.93),smoothstep(.055,.64,localPoint.y));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.054,.88,1.),smoothstep(-.044-aa,-.044+aa,d));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.823,.97,1.),smoothstep(-aa,aa,d));
    float gem=abs(x-.303)+abs(localPoint.y-.413)*.75;
    gem=min(gem+.024, x+abs(localPoint.y-.383)*.78);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,1.,1.),1.-smoothstep(.081-aa,.081+aa,gem));
  `,
  rayWing: `
    float t=localPoint.y/sizes.y;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.034,1.),smoothstep(.23,.66,t));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0,.91,1.),smoothstep(.58,.93,t));
    float dots=length(vec2((t-.53)*.92,localPoint.z-.125));
    dots=min(dots,length(vec2(t-.648,localPoint.z-.034))+.014);
    dots=min(dots,length(vec2(t-.43,localPoint.z-.188))+.021);
    float aa=max(.002,.57*fwidth(dots));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.99,1.),1.-smoothstep(.054-aa,.054+aa,dots));
  `,
  rayTip: `
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.0,.945,1.),smoothstep(.12,.48,localPoint.y));
  `,
  rayBib: `
    float d=localPoint.z-.301-.13*localPoint.y;
    float aa=max(.002,.6*fwidth(d));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.654,.87,1.),smoothstep(-aa,aa,d));
  `,
  orcaFace: `
    // Wrap the two white saddle patches around the temples.
    float angle=atan(abs(localPoint.x),localPoint.z);
    float y=localPoint.y;
    float spot=.148-length(vec2((angle-1.09)*.315,y-.182-.165*(angle-1.09)));
    float jaw=-.169-y-.36*smoothstep(.72,2.03,angle);
    float d=max(jaw,spot);
    float aa=max(.002,.58*fwidth(d));
    diffuseColor.rgb+=vec3(.017,.041,.092)*smoothstep(.0,.673,y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.985,1.),smoothstep(-aa,aa,d));
  `,
  orcaBelly: `
    float bib=localPoint.z-.286-.23*localPoint.y;
    float aa=max(.002,.58*fwidth(bib));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.985,1.),smoothstep(-aa,aa,bib));
  `,
  moonSilk: `
    diffuseColor.rgb=mix(vec3(.335,.243,.84),diffuseColor.rgb,smoothstep(.04,.57,localPoint.y));
  `,
  obsidian: `
    diffuseColor.rgb+=vec3(.039,.023,.075)*smoothstep(.0,.54,localPoint.y-localPoint.x*.28);
  `,
  twilight: `
    float fold=.5+.5*cos(10.*atan(localPoint.z,localPoint.x));
    diffuseColor.rgb=mix(vec3(.029,.013,.105),diffuseColor.rgb,smoothstep(-.435,.243,localPoint.y));
    diffuseColor.rgb*=1.-.24*fold*(1.-smoothstep(-.45,.02,localPoint.y));
  `,
  sunray: `
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.51,.028),smoothstep(.15,.43,localPoint.y/sizes.y));
  `,
  lionTail: `
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.065,.012),smoothstep(.69,.75,localPoint.y));
  `,
  heliusJacket: `
    // Alternate long and short points around the unprinted centre.
    vec2 p=localPoint.xy-vec2(0.,.042);
    float r=length(p);
    float a=atan(p.x,p.y)*2.228169;
    float peak=mod(floor(a+.5),2.)<.5?.251:.203;
    float rayEdge=mix(peak,.137,2.*abs(fract(a+.5)-.5));
    float d=min(r-.15,rayEdge-r);
    float aa=max(.002,.56*fwidth(d));
    float printMask=smoothstep(-aa,aa,d)*step(.15,localPoint.z);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.105,.019),printMask);
  `,
  aurora: `
    float band=smoothstep(-.015,.54,localPoint.y/sizes.y);
    diffuseColor.rgb=mix(vec3(.29,.042,.925),vec3(.023,.327,1.),smoothstep(.07,.67,band));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.93,.545),smoothstep(.59,.98,band));
  `,
  foxTail: `
    float u=localPoint.y;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.023,.32,1.),smoothstep(.15,.55,u));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.94,.55),smoothstep(.45,.7,u));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.98,1.),smoothstep(.72,.74,u));
  `,
  nightfall: `
    float glow=1.-smoothstep(.0,.44,localPoint.y+.74);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.86,1.),glow);
    diffuseColor.rgb+=vec3(.16,.105,.18)*smoothstep(.17,.72,localPoint.y);
  `,
  tabbyEye: `
    vec2 p=localPoint.xy/vec2(.1135,.134);
    float aa=max(.01,fwidth(length(p))*.55);
    float iris=smoothstep(.72-aa,.72+aa,length(p-vec2(0.,.17)))*
      (1.-smoothstep(.91-aa,.91+aa,length(p)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.064,.74,.54),iris);
  `,
  tabbyEar: `
    vec2 p=localPoint.xy;
    float pink=min(localPoint.z, min(.12-abs(p.x)-.36*(p.y-.075), min(p.y-.076,.337-p.y)));
    float aa=max(.002,fwidth(pink)*.55);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.254,.235),smoothstep(-aa,aa,pink));
  `,
  marmalade: `
    // A broad cream blaze between the ears widens over the muzzle.
    float x=abs(localPoint.x);
    float marking=localPoint.y+.105-.29*exp(-x*x*18.)-.33*max(0.,-localPoint.z);
    float aa=max(.003,fwidth(marking)*.6);
    vec3 ginger=vec3(.92,.258,.047);
    float stripe=min(abs(x-.183),x)-.038+.13*(.43-localPoint.y);
    ginger=mix(ginger,vec3(.48,.081,.017),1.-smoothstep(-aa,aa,stripe));
    diffuseColor.rgb=mix(diffuseColor.rgb,ginger,smoothstep(-aa,aa,marking));
  `,
  penguinFace: `
    // Two rounded lobes meet at a soft point above the beak.
    float x=sqrt(localPoint.x*localPoint.x+.0016);
    vec2 lobe=vec2((x-.226)/.306, max(0.,localPoint.y+.06)/.39);
    float chin=min(0.,localPoint.y+.06);
    float faceWidth=.532-.88*chin*chin;
    float maskEdge=min(localPoint.z-.012,chin<0. ? faceWidth-x : .306*(1.-length(lobe)));
    float aa=max(.002,fwidth(maskEdge)*.6);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,.982,1.),smoothstep(-aa,aa,maskEdge));
  `,
  penguinBelly: `
    float bib=localPoint.z-.314+.035*localPoint.y;
    float aa=max(.002,fwidth(bib)*.6);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.97,.982,1.),smoothstep(-aa,aa,bib));
    diffuseColor.rgb*=1.-.24*smoothstep(.22,.56,localPoint.y);
  `,
  iris: `
    float cyan=1.-smoothstep(-.154,.047,localPoint.y);
    diffuseColor.rgb=mix(vec3(.002,.009,.038),vec3(.001,.81,.94),cyan*cyan);
  `,
  fur: `
    diffuseColor.rgb*=mix(vec3(.50,.83,1.),vec3(1.),smoothstep(-.58,-.16,localPoint.y));
  `,
  wood: `
    vec3 axis=abs(normalize(modelAxis));
    vec2 wood=axis.y>.78 ? localPoint.xz : (axis.x>.72 ? localPoint.zy : localPoint.xy);
    if(abs(wood.y)>1e-4 && sizes.y>max(sizes.x,sizes.z))wood=wood.yx;
    float waves=wood.y*138.+2.7*sin(wood.x*3.1+wood.y*12.)+sin(25.*wood.y+wood.x*8.);
    float fibers=sin(waves)+.4*sin(2.66*waves);
    diffuseColor.rgb*=1.+.047*fibers/(1.+fwidth(waves)*.68);
  `,
  down: `
    vec2 cheek=vec2(abs(localPoint.x)-.411,localPoint.y+.151);
    float blush=exp(-dot(cheek*vec2(8.,10.),cheek*vec2(8.,10.)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.207,.034),.73*blush*smoothstep(.15,.32,localPoint.z));
  `,
  denim: `
    float wale=(localPoint.x+localPoint.y*.62)*478.;
    diffuseColor.rgb*=1.+.16*sin(wale)/(1.+fwidth(wale));
  `,
  straw: `
    vec2 uv=vec2(atan(localPoint.x,localPoint.z)*10.1859,(localPoint.y+length(localPoint.xz)*-.37)*17.);
    vec2 straw=fract(vec2(uv.x+.5*floor(uv.y),uv.y));
    vec2 groove=1.-smoothstep(vec2(.0),vec2(.15),min(straw,1.-straw));
    diffuseColor.rgb*=1.+.125*straw.y-.26*max(groove.x,groove.y);
  `,
  earth: `
    vec3 uvw=localPoint*73.;
    float stone=fract(sin(dot(floor(uvw),vec3(1.134,4.633,7.63)))*643.3);
    diffuseColor.rgb*=.845+.31*stone;
  `,
}
// View-space rim and softbox reflections leave the face visible from any camera angle.
function visor() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 viewNormal;
      void main(){
        viewNormal=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 viewNormal;
      void main(){
        vec3 n=normalize(viewNormal);
        float edge=pow(1.-max(0.,n.z),2.);
        vec2 p=mat2(.8,-.6,.6,.8)*n.xy;
        float shine=1.-smoothstep(.88,1.,length((p-vec2(-.04,.855))*vec2(4.4,22.)));
        shine+=1.-smoothstep(.68,1.,length((p-vec2(.262,.841))*vec2(20.,27.)));
        vec3 tint=mix(vec3(.011,.64,.96),vec3(.67,1.,1.),smoothstep(.53,.86,edge));
        gl_FragColor=vec4(mix(tint,vec3(1.),shine),min(.96,.036+edge*1.08+shine*.87));
        #include <colorspace_fragment>
      }
    `,
  })
}
export function surface(finish) {
  if (finish === 'visor') return visor()
  if (finish === 'aether') return new T.MeshBasicMaterial()
  const lens = finish === 'smbLens'
  const gloss = lens || finish === 'gloss' || finish === 'produce',
    plumage = finish === 'down'
  const material = new T.MeshPhongMaterial({
    side: lens ? T.DoubleSide : T.FrontSide,
    vertexColors: lens || finish === 'bonkTail' || finish === 'stripedTail',
    shininess: gloss ? 52 : 24,
    specular: finish === 'produce' ? 0x51402c : gloss ? 0x826b51 : 0x282018,
  })
  const inputs = 'varying vec3 localPoint,modelAxis,sizes;\n'
  material.customProgramCacheKey = () => finish
  material.onBeforeCompile = (s) => {
    s.vertexShader =
      inputs +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      sizes=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      localPoint=position*sizes;
      ${finish === 'lionTail' || finish === 'foxTail' ? 'localPoint.y=1.-uv.y;' : ''}
      ${finish === 'kumekaHorn' ? 'localPoint.y=uv.x;' : ''}
      modelAxis=normal;`,
      )
    s.fragmentShader =
      inputs +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      ${details[finish] || ''}
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float edge=pow(1.-clamp(normal.z,0.,1.),3.);
      outgoingLight+=vec3(.165,.113,.065)*edge*max(0.,normal.y+.28);
      ${plumage ? 'outgoingLight+=diffuseColor.rgb*vec3(.31,.255,.06);' : ''}
      #include <opaque_fragment>`,
        )
  }
  return material
}
