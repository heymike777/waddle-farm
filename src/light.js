import * as T from 'three'

// Orthographic horizon sampling in opposing pairs. A smooth slope cancels itself
// out, while creases under the hat, rails and crops gather soft warm shade.
export function softLight(renderer, camera) {
  const mobile = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
  const target = new T.WebGLRenderTarget(1, 1, {
    depthTexture: new T.DepthTexture(1, 1),
    samples: mobile ? 2 : 4,
    colorSpace: T.SRGBColorSpace,
  })
  const post = new T.Scene(),
    eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    colorMap: { value: target.texture },
    depthMap: { value: target.depthTexture },
    viewport: { value: new T.Vector2() },
    range: { value: camera.far - camera.near },
  }
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 v;
    uniform sampler2D colorMap,depthMap;
    uniform vec2 viewport;
    uniform float range;
    float horizon(float center,vec2 uv,float radius){
      float h=(center-texture2D(depthMap,uv).x)*range;
      return clamp(h*inversesqrt(radius*radius+h*h),-1.,1.)*(1.-smoothstep(.26,.97,abs(h)));
    }
    void main(){
      vec3 color=texture2D(colorMap,v).rgb;
      float z=texture2D(depthMap,v).r;
      float angle=6.283*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
      vec2 dir=vec2(cos(angle),sin(angle));
      float ao=0.;
      for(int i=0;i<${mobile ? 6 : 10};i++){
        float r=.029+${mobile ? '.010' : '.0031'}*float(i*i);
        vec2 d=dir*r/viewport;
        ao+=max(0.,horizon(z,v+d,r)+horizon(z,v-d,r)-.076);
        dir=mat2(-.737,.676,-.676,-.737)*dir;
      }
      color*=exp(-vec3(.089,.128,.16)*ao*${mobile ? '1.667' : '1.0'});
      color*=1.08-.32*dot(v-.5,v-.5);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  post.add(quad)
  const size = new T.Vector2()
  const draw = (scene) => {
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    uniforms.viewport.value.set(camera.right - camera.left, camera.top - camera.bottom)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.render(post, eye)
  }
  draw.dispose = () => {
    target.dispose()
    quad.geometry.dispose()
    quad.material.dispose()
  }
  return draw
}
