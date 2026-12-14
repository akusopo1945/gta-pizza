// Contact shadows: the one thing the city was missing that nothing else fixes.
//
// There is no shadow map in this build — no directional light casting, no
// second depth pass, nothing. So a man on the pavement, a parked bike and a
// bus at the lights all float a few centimetres above their own street, and
// the eye reads every one of them as pasted on. Contact shadowing is what
// tells you an object is TOUCHING the ground rather than hovering over it.
//
// The honest version of this is a shadow map and it costs a whole extra scene
// render. The cheap version is a dark blob on the ground under each body, and
// it is cheap in a way that matters: ONE instanced draw call for the whole
// street, whatever is on it. Every blob is a quad in a single buffer, and the
// per-instance work is seven floats written into a typed array.
//
// WHY A CUSTOM SHADER AND NOT InstancedMesh. An InstancedMesh fades with one
// material-wide opacity, so a car halfway through a jump and a man standing
// still would share a darkness — the one place this effect can be caught
// being fake. Instance colours cannot carry alpha either. So the transform is
// built here from our own instanced attributes (position, size, stretch,
// rotation, fade), which also keeps the shader free of three's instancing
// macros and safe on r128.
//
// Everything is skipped rather than clamped when there is no room: past the
// cap the nearest bodies keep their shadows and the far ones lose them, which
// at that distance is invisible.
GAME.groundShadows = (function () {
  var MAX = 192;
  var mesh = null, geo = null, mat = null;
  var aPos = null, aMisc = null;      // vec3 position, vec4 size/stretch/rot/fade
  var count = 0, enabled = true, built = false;
  var tex = null;

  // A soft disc, painted once. Two stops rather than a linear ramp: the hard
  // part of a contact shadow is the middle, and a straight falloff reads as a
  // grey circle with an edge. This keeps a dense core and lets go at the rim.
  function shadowTexture() {
    var cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    var g = cv.getContext('2d');
    var grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0.00, 'rgba(255,255,255,1)');
    grd.addColorStop(0.58, 'rgba(255,255,255,0.92)');
    grd.addColorStop(0.86, 'rgba(255,255,255,0.34)');
    grd.addColorStop(1.00, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    var t = new THREE.CanvasTexture(cv);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }

  var VERT = [
    'attribute vec3 aPos;',
    'attribute vec4 aMisc;',   // size, stretch, rotation, fade
    'varying vec2 vUv;',
    'varying float vFade;',
    'void main() {',
    '  vUv = uv;',
    '  vFade = aMisc.w;',
    '  float size = aMisc.x, stretch = aMisc.y, rot = aMisc.z;',
    '  vec3 p = vec3(position.x * size, 0.0, position.z * size * stretch);',
    '  float c = cos(rot), s = sin(rot);',
    '  vec2 r = vec2(p.x * c - p.z * s, p.x * s + p.z * c);',
    '  gl_Position = projectionMatrix * modelViewMatrix * vec4(r.x + aPos.x, aPos.y, r.y + aPos.z, 1.0);',
    '}'
  ].join('\n');

  var FRAG = [
    'uniform sampler2D tMap;',
    'uniform vec3 tint;',
    'uniform float strength;',
    'varying vec2 vUv;',
    'varying float vFade;',
    'void main() {',
    '  float a = texture2D(tMap, vUv).a * vFade * strength;',
    '  if (a < 0.004) discard;',
    '  gl_FragColor = vec4(tint, a);',
    '}'
  ].join('\n');

  function build() {
    if (built) return true;
    try {
      tex = shadowTexture();
      var px = new Float32Array([-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5]);
      var uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]);
      geo = new THREE.InstancedBufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(px, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      geo.setIndex([0, 2, 1, 0, 3, 2]);
      aPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
      aMisc = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
      aPos.setUsage(THREE.DynamicDrawUsage);
      aMisc.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aPos', aPos);
      geo.setAttribute('aMisc', aMisc);
      geo.instanceCount = 0;
      // the bounding sphere is never right for an instanced scatter: three
      // would cull the whole street the moment the first blob left the box
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

      mat = new THREE.ShaderMaterial({
        uniforms: {
          tMap: { value: tex },
          tint: { value: new THREE.Color(0x05030a) },
          strength: { value: 0.80 }
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        // a quad floating a centimetre above a road, seen from a hundred
        // metres, is exactly the case the depth buffer cannot separate
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
        side: THREE.DoubleSide
      });
      mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 1;
      mesh.matrixAutoUpdate = false;
      GAME.scene.add(mesh);
      built = true;
      return true;
    } catch (err) {
      console.warn('[groundShadows] disabled:', err);
      enabled = false;
      return false;
    }
  }

  // How hard a body presses on the ground. A car sits on its tyres and reads
  // heavy; a man reads light. Both fade as they lift off, which is what makes
  // a jump legible without a shadow map.
  function addOne(x, y, z, size, stretch, rot, fade) {
    if (count >= MAX || fade <= 0.01) return;
    var i3 = count * 3, i4 = count * 4;
    aPos.array[i3] = x; aPos.array[i3 + 1] = y; aPos.array[i3 + 2] = z;
    aMisc.array[i4] = size; aMisc.array[i4 + 1] = stretch;
    aMisc.array[i4 + 2] = rot; aMisc.array[i4 + 3] = fade;
    count++;
  }

  // where the ground is under something that is at height `y`, and how much
  // of its shadow survives the gap. Above about eight metres there is no
  // contact left to describe, and the blob is gone rather than smeared.
  function groundUnder(x, z, y) {
    var gy = 0, onPave = false;
    if (GAME.city && GAME.city.groundY) gy = GAME.city.groundY(x, z, y);
    // A pavement stands 18 cm proud of the road and the height model has never
    // known it, so a shadow laid at street level under a man on the pavement
    // sits inside the slab. Ask the pavement first.
    if (GAME.city && GAME.city.paveY) {
      var py = GAME.city.paveY(x, z);
      if (py > gy && y - py > -1.2) { gy = py; onPave = true; }
    }
    if (y - gy > 9 || y - gy < -2) { gy = y; onPave = false; }   // on a roof or a ramp: keep it local
    var gap = Math.max(0, y - gy);
    // How far above the surface the quad floats is not a taste: the road plane
    // sits 3 cm up and the pavement 18, so the shadow has to clear whichever
    // it is lying on, and no more — a quad at ankle height is cut in half by
    // the very legs it is supposed to be under.
    return { y: gy + (onPave ? 0.014 : 0.045), fade: Math.max(0, 1 - gap / 8) };
  }

  function update(dt) {
    if (!enabled) return;
    if (!built && !build()) return;
    var cam = GAME.cameraObj;
    if (!cam) return;
    var cx = cam.position.x, cz = cam.position.z;
    // a phone draws fewer of these, and from a smaller radius: the crowd it
    // can see is already smaller (see GAME.perf)
    var reach = GAME.isTouch ? 48 : 92;
    var reach2 = reach * reach;

    count = 0;

    // the player first: if the budget runs out, this is the shadow that stays
    var P = GAME.player;
    if (P && P.pos) {
      var px = P.inCar && P.car ? P.car.pos.x : P.pos.x;
      var pz = P.inCar && P.car ? P.car.pos.z : P.pos.z;
      var py = P.inCar && P.car ? P.car.pos.y : P.pos.y;
      if ((px - cx) * (px - cx) + (pz - cz) * (pz - cz) < reach2) {
        var g = groundUnder(px, pz, py);
        if (P.inCar && P.car) {
          var sp = P.car.spec || {};
          var L = sp.l || 4.2, W = sp.w || 1.8;
          addOne(px, g.y, pz, W * 1.55, L / Math.max(0.6, W), P.car.heading || 0, g.fade * 1.0);
        } else {
          addOne(px, g.y, pz, 1.25, 1.0, 0, g.fade * 0.85);
        }
      }
    }

    // the street: every body the world currently keeps alive, nearest first
    // by construction (the spawn bubble is centred on the player), so the
    // cap trims the far end rather than a random slice
    var cars = GAME.world && GAME.world.cars;
    if (cars) {
      for (var i = 0; i < cars.length; i++) {
        var c = cars[i];
        if (c.gone || !c.pos) continue;
        var dx = c.pos.x - cx, dz = c.pos.z - cz;
        if (dx * dx + dz * dz > reach2) continue;
        if (c === (P && P.car)) continue;   // already placed, and heavier
        var cg = groundUnder(c.pos.x, c.pos.z, c.pos.y);
        if (cg.fade <= 0.01) continue;
        var cs = c.spec || {};
        var cl = cs.l || 4.2, cw = cs.w || 1.8;
        addOne(c.pos.x, cg.y, c.pos.z, cw * 1.55, cl / Math.max(0.6, cw), c.heading || 0, cg.fade * 0.9);
      }
    }
    var peds = GAME.world && GAME.world.peds;
    if (peds) {
      for (var j = 0; j < peds.length; j++) {
        var p = peds[j];
        if (p.gone || !p.pos) continue;
        if (p.mesh && !p.mesh.visible) continue;   // riding, or hidden by a cutscene
        var ex = p.pos.x - cx, ez = p.pos.z - cz;
        if (ex * ex + ez * ez > reach2) continue;
        var pg = groundUnder(p.pos.x, p.pos.z, p.pos.y);
        if (pg.fade <= 0.01) continue;
        // a body on the ground lies flatter than one standing up
        var lie = p.dead ? 0.55 : 1.0;
        addOne(p.pos.x, pg.y, p.pos.z, 1.22 * (p.dead ? 1.3 : 1), lie, 0, pg.fade * 0.75);
      }
    }

    geo.instanceCount = count;
    if (count > 0) {
      aPos.needsUpdate = true;
      aMisc.needsUpdate = true;
    }
    mesh.visible = count > 0;
  }

  return {
    get enabled() { return enabled; },
    get count() { return count; },
    setEnabled: function (on) { enabled = !!on; if (mesh) mesh.visible = enabled && count > 0; return enabled; },
    toggle: function () { return this.setEnabled(!enabled); },
    update: update,
    // how hard the blobs press: one dial for the whole street
    setStrength: function (v) { if (mat) mat.uniforms.strength.value = v; }
  };
})();
