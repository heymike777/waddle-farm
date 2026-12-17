import * as T from 'three'

// All patterns use model space so the grain follows the moving pieces.
const details = {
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
export function surface(finish) {
  const gloss = finish === 'gloss' || finish === 'produce',
    plumage = finish === 'down'
  const material = new T.MeshPhongMaterial({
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
