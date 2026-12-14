// Console-grade frame finishing, done in six cheap passes.
//
// The renderer hands us a finished, flat, unlit-looking frame: no bloom on the
// neon, no falloff at the edges, no grain, nothing that says "camera" rather
// than "viewport". This module takes that frame into a render target and puts
// it back on screen through one composite shader — bright pass, two blur
// passes for the glow, then vignette, grain, a touch of chromatic fringe and a
// radial smear that only exists above walking pace.
//
// WHY A TARGET AT ALL. Everything here needs to read the whole frame, and a
// material cannot read the frame it is part of. One target is the price of
// admission; the bloom chain then runs at a QUARTER resolution, where a blur
// costs a fraction of a millisecond and nobody can tell, because the thing
// being blurred is by definition the low frequencies.
//
// WHY NOT sRGB + ACES. The city's palette was authored against a linear
// pipeline that never encoded anything — every hex in city.js is a final
// display value. Encoding on the way out would brighten all of it and force a
// re-grade of three megabytes of colour literals. So the composite keeps the
// authored range and adds only what was never there: contrast, glow, falloff.
// `exposure` and `contrast` are dials, not constants, for the day that grade
// does happen.
//
// The whole module is optional by construction. If the target cannot be
// created, if the shaders fail to compile, or if the player turns it off, the
// renderer draws straight to the canvas exactly as it always did — main.js
// checks `GAME.post.active()` and nothing else.
GAME.post = (function () {
  var MODES = ['off', 'fx', 'cinematic'];
  // 'fx' is the tasteful one: glow, a soft edge, a whisper of grain.
  // 'cinematic' leans on the same shader with the dials up and a wider fringe,
  // for the screenshots and the people who like their games graded.
  var PRESET = {
    off: null,
    // 'fx' is now a whisper, not a look: it should be hard to spot unless
    // you put the two frames side by side. 'cinematic' is the deliberate
    // grade for people who ask for it, not the thing you get by default.
    fx: { bloom: 0.18, threshold: 0.88, knee: 0.35, vignette: 0.12, grain: 0.008, aberration: 0.0004, contrast: 0.02, exposure: 1.0, smear: 0.5, rain: 0.35 },
    cinematic: { bloom: 0.55, threshold: 0.75, knee: 0.40, vignette: 0.32, grain: 0.025, aberration: 0.0012, contrast: 0.08, exposure: 1.01, smear: 1.0, rain: 0.7 }
  };

  var renderer = null, mode = 'fx', failed = false;
  var rtScene = null, rtBrightA = null, rtBrightB = null;
  var quadScene = null, quadCam = null, quad = null;
  var brightMat = null, blurMat = null, compMat = null;
  var rtW = 0, rtH = 0;
  var halfFloat = false;

  // driven from the frame: how fast the player is actually moving, and a
  // smoothed version so the smear eases instead of snapping with the throttle
  var speed01 = 0, speedSmooth = 0, t = 0;
  var wetSmooth = 0;    // rain on the lens, eased so a passing shower is not a switch
  var shakePunch = 0;   // a one-frame kick from an impact, decays on its own

  var VERT = [
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = uv;',
    '  gl_Position = vec4(position.xy, 0.0, 1.0);',
    '}'
  ].join('\n');

  // Threshold with a knee: a hard cut makes the glow arrive as a hard edge
  // that pops on and off as a car crosses a streetlight; the smoothstep gives
  // it a ramp to climb instead.
  var BRIGHT = [
    'uniform sampler2D tDiffuse;',
    'uniform float threshold;',
    'uniform float knee;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 c = texture2D(tDiffuse, vUv).rgb;',
    '  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));',
    '  float w = smoothstep(threshold, threshold + knee, l);',
    '  gl_FragColor = vec4(c * w, 1.0);',
    '}'
  ].join('\n');

  // Nine-tap gaussian along one axis. Called twice with the axes swapped,
  // which is what makes a separable blur cost 2n samples instead of n squared.
  var BLUR = [
    'uniform sampler2D tDiffuse;',
    'uniform vec2 dir;',
    'varying vec2 vUv;',
    'void main() {',
    '  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;',
    '  sum += texture2D(tDiffuse, vUv + dir * 1.3846153846).rgb * 0.3162162162;',
    '  sum += texture2D(tDiffuse, vUv - dir * 1.3846153846).rgb * 0.3162162162;',
    '  sum += texture2D(tDiffuse, vUv + dir * 3.2307692308).rgb * 0.0702702703;',
    '  sum += texture2D(tDiffuse, vUv - dir * 3.2307692308).rgb * 0.0702702703;',
    '  gl_FragColor = vec4(sum, 1.0);',
    '}'
  ].join('\n');

  var COMPOSITE = [
    'uniform sampler2D tScene;',
    'uniform sampler2D tBloom;',
    'uniform vec2 texel;',
    'uniform float bloom;',
    'uniform float vignette;',
    'uniform float grain;',
    'uniform float aberration;',
    'uniform float contrast;',
    'uniform float exposure;',
    'uniform float smear;',
    'uniform float time;',
    'uniform float speed;',
    'uniform float wet;',
    'uniform float rain;',
    'varying vec2 vUv;',
    '',
    'float hash(vec2 p) {',
    '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);',
    '}',
    '',
    'void main() {',
    '  vec2 uv = vUv;',
    '  vec2 fromCentre = uv - 0.5;',
    '  float r = length(fromCentre);',
    '  // The smear only bites away from the middle and only above a walking',
    '  // pace, so a man on foot has a steady lens and a bike at top speed has',
    '  // the edges of the street pulling past him.',
    '  float s = speed * smear * smoothstep(0.12, 0.62, r);',
    '  vec3 col;',
    '  if (s > 0.002) {',
    '    col = vec3(0.0);',
    '    for (int i = 0; i < 6; i++) {',
    '      float k = float(i) / 5.0;',
    '      col += texture2D(tScene, uv - fromCentre * (k * s * 0.075)).rgb;',
    '    }',
    '    col /= 6.0;',
    '  } else {',
    '    col = texture2D(tScene, uv).rgb;',
    '  }',
    '  // Fringe: the red channel pushed out, the blue pulled in, both scaled by',
    '  // the square of the radius so the middle of the screen stays clean.',
    '  if (aberration > 0.00001) {',
    '    float k = aberration * r * r;',
    '    col.r = mix(col.r, texture2D(tScene, uv - fromCentre * k * 2.0).r, 0.65);',
    '    col.b = mix(col.b, texture2D(tScene, uv + fromCentre * k * 2.0).b, 0.65);',
    '  }',
    '  col += texture2D(tBloom, uv).rgb * bloom;',
    '  col *= exposure;',
    '  // A gentle S: lift the shoulder, pull the toe. Mixing toward 0.5 around',
    '  // the pivot is the cheapest curve that reads as "graded" instead of "flat".',
    '  col = mix(vec3(0.5), col, 1.0 + contrast);',
    '  col *= 1.0 - vignette * smoothstep(0.30, 0.98, r * 1.28);',
    '  if (grain > 0.0) {',
    '    // Animated, and weighted against the bright end: grain over a neon sign',
    '    // is dirt, grain in the shadows is film.',
    '    float n = hash(uv * texel + vec2(time * 61.7, time * 37.3)) - 0.5;',
    '    float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));',
    '    col += n * grain * (1.0 - smoothstep(0.35, 1.0, luma));',
    '  }',
    '  // Rain on the lens, not on the road: small beads and their tails creep',
    '  // down the outside of the frame. One hash and no extra scene sample, so',
    '  // a downpour costs the same as a dry night.',
    '  float w = wet * rain;',
    '  if (w > 0.002) {',
    '    float edge = smoothstep(0.14, 0.72, r);',
    '    vec2 cell = vec2(floor(uv.x * 34.0), floor((uv.y + time * 0.28) * 20.0));',
    '    vec2 f = vec2(fract(uv.x * 34.0), fract((uv.y + time * 0.28) * 20.0)) - 0.5;',
    '    float on = step(0.955 - 0.10 * w, hash(cell));',
    '    float bead = 1.0 - smoothstep(0.10, 0.34, length(vec2(f.x * 2.6, f.y * 1.3)));',
    '    float tail = smoothstep(-0.08, 0.06, f.y) * (1.0 - smoothstep(0.06, 0.5, f.y));',
    '    float trail = (1.0 - smoothstep(0.035, 0.10, abs(f.x))) * tail;',
    '    float mark = (bead + trail * 0.45) * on * edge * w;',
    '    col = mix(col, col * 0.78 + vec3(0.12, 0.15, 0.20), clamp(mark * 0.30, 0.0, 0.30));',
    '  }',
    '  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);',
    '}'
  ].join('\n');

  function makeRT(w, h) {
    var o = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false
    };
    if (halfFloat) o.type = THREE.HalfFloatType;
    return new THREE.WebGLRenderTarget(w, h, o);
  }

  function init(r) {
    renderer = r;
    halfFloat = !!(r.capabilities && r.capabilities.isWebGL2);
    try {
      quadScene = new THREE.Scene();
      quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
      quad.frustumCulled = false;
      quadScene.add(quad);

      brightMat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, threshold: { value: 0.62 }, knee: { value: 0.32 } },
        vertexShader: VERT, fragmentShader: BRIGHT, depthTest: false, depthWrite: false
      });
      blurMat = new THREE.ShaderMaterial({
        uniforms: { tDiffuse: { value: null }, dir: { value: new THREE.Vector2(1, 0) } },
        vertexShader: VERT, fragmentShader: BLUR, depthTest: false, depthWrite: false
      });
      compMat = new THREE.ShaderMaterial({
        uniforms: {
          tScene: { value: null }, tBloom: { value: null },
          texel: { value: new THREE.Vector2(1, 1) },
          bloom: { value: 0.85 }, vignette: { value: 0.42 }, grain: { value: 0.035 },
          aberration: { value: 0.0016 }, contrast: { value: 0.1 }, exposure: { value: 1.02 },
          smear: { value: 1 }, time: { value: 0 }, speed: { value: 0 },
          wet: { value: 0 }, rain: { value: 0.7 }
        },
        vertexShader: VERT, fragmentShader: COMPOSITE, depthTest: false, depthWrite: false
      });
      resize(true);
      applyPreset();
      return true;
    } catch (err) {
      console.warn('[post] disabled:', err);
      failed = true;
      return false;
    }
  }

  function resize(force) {
    if (!renderer) return;
    var v = new THREE.Vector2();
    renderer.getDrawingBufferSize(v);
    var w = Math.max(2, Math.floor(v.x)), h = Math.max(2, Math.floor(v.y));
    if (!force && w === rtW && h === rtH) return;
    rtW = w; rtH = h;
    var bw = Math.max(2, Math.floor(w / 4)), bh = Math.max(2, Math.floor(h / 4));
    if (rtScene) rtScene.dispose();
    if (rtBrightA) rtBrightA.dispose();
    if (rtBrightB) rtBrightB.dispose();
    rtScene = makeRT(w, h);
    rtBrightA = makeRT(bw, bh);
    rtBrightB = makeRT(bw, bh);
    if (compMat) compMat.uniforms.texel.value.set(1 / w, 1 / h);
    if (blurMat) blurMat.uniforms.dir.value.set(1 / bw, 0);
  }

  function applyPreset() {
    var p = PRESET[mode];
    if (!p || !compMat) return;
    var u = compMat.uniforms;
    u.bloom.value = p.bloom;
    u.vignette.value = p.vignette;
    u.grain.value = p.grain;
    u.aberration.value = p.aberration;
    u.contrast.value = p.contrast;
    u.exposure.value = p.exposure;
    u.smear.value = p.smear;
    u.rain.value = p.rain || 0;
    if (brightMat) {
      brightMat.uniforms.threshold.value = p.threshold;
      brightMat.uniforms.knee.value = p.knee;
    }
  }

  function blit(material, target) {
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.clear(true, false, false);
    renderer.render(quadScene, quadCam);
  }

  function render(r, scene, camera) {
    if (!r) return false;
    if (failed || mode === 'off' || !PRESET[mode]) return false;
    if (!rtScene && !init(r)) return false;
    if (renderer !== r) { renderer = r; resize(true); }
    resize(false);

    // the frame itself, into the target. Clearing is left to the renderer,
    // which is already clearing to the day cycle's sky colour.
    renderer.setRenderTarget(rtScene);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);

    // bright pass at quarter res, then blur it along each axis. Two axis
    // passes are enough at this size: a third would be invisible.
    brightMat.uniforms.tDiffuse.value = rtScene.texture;
    blit(brightMat, rtBrightA);

    blurMat.uniforms.tDiffuse.value = rtBrightA.texture;
    blurMat.uniforms.dir.value.set(1 / Math.max(1, rtBrightA.width), 0);
    blit(blurMat, rtBrightB);

    blurMat.uniforms.tDiffuse.value = rtBrightB.texture;
    blurMat.uniforms.dir.value.set(0, 1 / Math.max(1, rtBrightA.height));
    blit(blurMat, rtBrightA);

    // and the finish
    compMat.uniforms.tScene.value = rtScene.texture;
    compMat.uniforms.tBloom.value = rtBrightA.texture;
    compMat.uniforms.time.value = t;
    compMat.uniforms.speed.value = speedSmooth + shakePunch;
    quad.material = compMat;
    renderer.setRenderTarget(null);
    renderer.render(quadScene, quadCam);
    return true;
  }

  // Called once per frame with the player's speed in metres per second. The
  // ease is deliberately asymmetric: the smear arrives with the throttle and
  // leaves slowly, so lifting off does not snap the lens back.
  function tick(dt, metresPerSecond) {
    t += dt;
    var target = Math.min(1, Math.max(0, (metresPerSecond || 0) / 32));
    var k = target > speedSmooth ? 1 - Math.exp(-dt * 4.5) : 1 - Math.exp(-dt * 1.8);
    speedSmooth += (target - speedSmooth) * k;
    var wetTarget = (GAME.weather && GAME.weather.rain) || 0;
    var wk = wetTarget > wetSmooth ? 1 - Math.exp(-dt * 3) : 1 - Math.exp(-dt * 1.2);
    wetSmooth += (wetTarget - wetSmooth) * wk;
    if (compMat) compMat.uniforms.wet.value = wetSmooth;
    if (shakePunch > 0.0001) shakePunch *= Math.exp(-dt * 9);
    else shakePunch = 0;
  }

  function setMode(next) {
    if (MODES.indexOf(next) < 0) next = 'off';
    mode = next;
    applyPreset();
    return mode;
  }
  function cycle() {
    return setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]);
  }

  return {
    // main.js asks this and nothing else
    active: function () { return !failed && mode !== 'off' && !!PRESET[mode]; },
    render: render,
    tick: tick,
    setMode: setMode,
    cycle: cycle,
    get mode() { return mode; },
    get modes() { return MODES.slice(); },
    // a kick for the lens: impacts punch the smear for a moment
    punch: function (amount) { shakePunch = Math.min(0.5, shakePunch + (amount || 0.12)); },
    // exposed for the headless checks and for a future grade
    tune: function (overrides) {
      if (!compMat || !overrides) return;
      for (var k in overrides) if (compMat.uniforms[k]) compMat.uniforms[k].value = overrides[k];
    },
    dispose: function () {
      if (rtScene) rtScene.dispose();
      if (rtBrightA) rtBrightA.dispose();
      if (rtBrightB) rtBrightB.dispose();
      rtScene = rtBrightA = rtBrightB = null;
    }
  };
})();
