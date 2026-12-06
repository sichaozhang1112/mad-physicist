// The final pass resolves one color per art pixel. The native 2D framebuffer
// bypasses this pass so it keeps the original cartridge's sixteen exact colors.
(() => {
  // Share one integer art-pixel pitch between the world and the in-game display.
  window.gamePixelGrid = function gamePixelGrid(w, h) {
    const previousStep = w < 600 ? 1 : Math.max(1, Math.round(h / 385));
    return {
      width: Math.max(1, Math.round(Math.round(w / previousStep) / 2)),
      height: Math.max(1, Math.round(Math.round(h / previousStep) / 2)),
      step: previousStep * 2
    };
  };

  const levels = 32;
  // In-between pigments belong to the same materials as the original palette:
  // steel hulls, optical glass, skin and copper, cloth, fire, and artifact light.
  const pigments = [
    '#171a28',
    '#202a35',
    '#243039',
    '#2b3b45',
    '#394e56',
    '#536971',
    '#73868b',
    '#7d8789',
    '#96a7a5',
    '#97a799',
    '#a6b3a5',
    '#b5c2bb',
    '#dce4d7',
    '#eff0dc',
    '#1d384c',
    '#30546b',
    '#416e85',
    '#56899f',
    '#6b9eac',
    '#98c5ce',
    '#b5dbda',
    '#3b242c',
    '#58302e',
    '#703e30',
    '#884a32',
    '#a45a37',
    '#b76a39',
    '#dd9d58',
    '#e9b678',
    '#f0c995',
    '#ffe3b6',
    '#532731',
    '#76343a',
    '#a2483b',
    '#b75a43',
    '#de7153',
    '#ed9269',
    '#59452d',
    '#785835',
    '#996c39',
    '#b48645',
    '#d1a351',
    '#e4be60',
    '#f8e899',
    '#2b3d38',
    '#415a44',
    '#5d764b',
    '#78a14c',
    '#afcf70',
    '#42334c',
    '#694769',
    '#995581',
    '#c173a1',
    '#e993c8',
    '#b83068',
    '#e84384',
    '#ff64a3',
    '#172954',
    '#223b75',
    '#315294',
    // Neon sign gas in the cover's pink and peach, and the light it throws on the navy backer.
    '#fc589c',
    '#ff9cc6',
    '#ffe4f0',
    '#f28c74',
    '#ffcf9e',
    '#ffe9bc',
    '#8a2a60',
    '#5a1f45',
    '#5f8ba8'
  ];
  function linear(x) {
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  }
  function lab(r, g, b) {
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }
  function texture(T, bytes, w, h) {
    const t = new T.DataTexture(bytes, w, h, T.RGBAFormat);
    t.minFilter = t.magFilter = T.NearestFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
  function colorTables(T) {
    const colors = [...new Set([...window.MadCartridge.palette, ...pigments])];
    const bytes = new Uint8Array(colors.length * 4);
    const palette = colors.map((hex, i) => {
      const rgb = [1, 3, 5].map((pos) => parseInt(hex.slice(pos, pos + 2), 16));
      bytes.set([...rgb, 255], i * 4);
      return lab(...rgb.map((v) => linear(v / 255)));
    });
    const lookup = new Uint8Array(levels ** 3 * 4);
    const samples = Array.from({ length: levels }, (_, i) => linear(i / (levels - 1)));
    for (let g = 0; g < levels; g++)
      for (let b = 0; b < levels; b++)
        for (let r = 0; r < levels; r++) {
          const [l, a, c] = lab(samples[r], samples[g], samples[b]);
          let best = 0,
            next = 0,
            nearest = Infinity,
            second = Infinity;
          for (let i = 0; i < palette.length; i++) {
            const [L, A, C] = palette[i];
            const d = (l - L) ** 2 + 1.8 * ((a - A) ** 2 + (c - C) ** 2);
            if (d < nearest) {
              second = nearest;
              next = best;
              nearest = d;
              best = i;
            } else if (d < second) {
              second = d;
              next = i;
            }
          }
          const p = palette[best],
            q = palette[next];
          const dl = q[0] - p[0],
            da = q[1] - p[1],
            dc = q[2] - p[2];
          const dist = dl * dl + 1.8 * (da * da + dc * dc);
          const blend = ((l - p[0]) * dl + 1.8 * ((a - p[1]) * da + (c - p[2]) * dc)) / Math.max(1e-8, dist);
          // Stipple only adjacent tones, leaving engraved tile details and silhouettes intact.
          const mix = nearest > 0.00012 && dist < 0.01 ? Math.max(0, Math.min(0.35, blend * 0.68)) : 0;
          lookup.set([best, next, Math.round(mix * 255), 255], ((g * levels + b) * levels + r) * 4);
        }
    return {
      colors: texture(T, bytes, colors.length, 1),
      lookup: texture(T, lookup, levels * levels, levels),
      count: colors.length
    };
  }
  window.createPixelLook = function createPixelLook(T, renderer, wallCutaway) {
    const tables = colorTables(T);
    const target = new T.WebGLRenderTarget(1, 1, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false
    });
    target.texture.colorSpace = T.SRGBColorSpace;
    target.texture.generateMipmaps = false;
    const reveal = wallCutaway ? target.clone() : null;
    if (reveal) reveal.scissorTest = true;
    const aperture = new T.Vector4();
    const material = new T.ShaderMaterial({
      defines: wallCutaway ? { WALL_CUTAWAY: 1 } : {},
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      extensions: { derivatives: true },
      uniforms: {
        sceneColor: { value: target.texture },
        revealedColor: { value: reveal?.texture ?? null },
        aperture: { value: aperture },
        inkTable: { value: tables.lookup },
        inkColors: { value: tables.colors },
        inkCount: { value: tables.count }
      },
      vertexShader: `varying vec2 texCoord;
        void main(){texCoord=uv;gl_Position=vec4(position.xy,0.0,1.0);}`,
      fragmentShader: `uniform sampler2D sceneColor,revealedColor,inkTable,inkColors;
        uniform float inkCount;
        uniform vec4 aperture;
        varying vec2 texCoord;
        vec3 displayRGB(vec3 x){
          return mix(12.92*x,1.055*pow(max(x,vec3(0.0)),vec3(1.0/2.4))-.055,step(vec3(.0031308),x));
        }
        float order(vec2 coords){
          vec2 p=mod(floor(coords),2.);
          return p.y<.5 ? p.x*2. : 3.-p.x*2.;
        }
        vec3 lookupInks(vec3 col){
          vec3 idx=floor(clamp(col,0.,1.)*31.+.5);
          vec2 pos=vec2((idx.x+32.*idx.z+.5)/1024.,(idx.y+.5)/32.);
          return texture2D(inkTable,pos).rgb;
        }
        vec3 inkColor(float id){
          return texture2D(inkColors,vec2((floor(255.*id+.5)+.5)/inkCount,.5)).rgb;
        }
        vec3 paletteInk(vec3 col){
          vec3 inks=lookupInks(col);
          float order4=(4.*order(gl_FragCoord.xy)+order(floor(gl_FragCoord.xy/2.))+.5)/16.;
          // A large machined panel is one ink. Stipple belongs to curved transitions,
          // not to every pixel on a flat roof or to engraved high-contrast lines.
          vec3 change=max(abs(dFdx(col)),abs(dFdy(col)));
          float slope=max(change.r,max(change.g,change.b));
          float chroma=max(col.r,max(col.g,col.b))-min(col.r,min(col.g,col.b));
          float stipple=smoothstep(.009,.035,slope)*(1.-smoothstep(.11,.22,slope))*smoothstep(.04,.18,chroma);
          return inkColor(order4<inks.b*stipple?inks.g:inks.r);
        }
        void main(){
          vec3 scene=paletteInk(displayRGB(texture2D(sceneColor,texCoord).rgb));
          #ifdef WALL_CUTAWAY
          vec3 behind=paletteInk(displayRGB(texture2D(revealedColor,texCoord).rgb));
          float radius=distance(gl_FragCoord.xy,aperture.xy);
          // Six opacity bands. Only the boundary between neighbouring bands interlocks by one pixel.
          float ramp=smoothstep(aperture.z,aperture.w,radius);
          float band=floor(5.*ramp+.5+.15*(order(gl_FragCoord.xy)-1.5));
          vec3 color=scene;
          if(band==0.) color=behind;
          else if(band<5. && any(notEqual(scene,behind)))
            color=inkColor(lookupInks(mix(behind,scene,band/5.)).r);
          gl_FragColor=vec4(color,1.);
          #else
          gl_FragColor=vec4(scene,1.);
          #endif
        }`
    });
    const stage = new T.Scene();
    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    stage.add(quad);
    const camera = new T.Camera();
    return {
      begin(w, h, student, pixelsPerUnit) {
        if (target.width !== w || target.height !== h) {
          target.setSize(w, h);
          reveal?.setSize(w, h);
        }
        renderer.setRenderTarget(target);
        if (!reveal) return;
        if (!student) {
          aperture.set(-2, -2, 0, 1);
          return;
        }
        aperture.set(
          ((student.x + 1) * w) / 2,
          ((student.y + 1) * h) / 2,
          0.73 * pixelsPerUnit,
          1.9 * pixelsPerUnit
        );
        // Leave the adjacent texels available for paletteInk's screen-space derivatives.
        const extent = Math.ceil(aperture.w) + 2;
        reveal.scissor.set(
          Math.floor(aperture.x) - extent,
          Math.floor(aperture.y) - extent,
          2 * extent + 1,
          2 * extent + 1
        );
      },
      beginReveal() {
        renderer.setRenderTarget(reveal);
      },
      present() {
        renderer.setRenderTarget(null);
        renderer.render(stage, camera);
      }
    };
  };
})();
