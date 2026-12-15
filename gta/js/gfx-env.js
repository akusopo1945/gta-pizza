// gfx-env.js — Sun/moon disc, parallax cloud layers, High-tier directional sun shadows,
// and enhanced wet-road neon reflections during rain.
// Plain ES5 module attached to GAME.gfxEnv (zero external textures).
GAME.gfxEnv = (function () {
  'use strict';

  var inited = false;
  var sunSprite = null, sunHalo = null, moonSprite = null;
  var cloudNear = null, cloudFar = null;
  var cloudMatNear = null, cloudMatFar = null;
  var wetEmissiveTex = null, wetHooked = false;
  var shadowsReady = false;
  var shadowTarget = null;
  var shadowFrame = 0, lastShX = 1e9, lastShZ = 1e9, highShadowsWanted = false;
  var _cA = new THREE.Color(), _cB = new THREE.Color(), _bbSz = new THREE.Vector3();

  function makeRadialTex(stops, size) {
    var c = document.createElement('canvas');
    c.width = c.height = size || 128;
    var ctx = c.getContext('2d');
    var r = c.width / 2;
    var g = ctx.createRadialGradient(r, r, 0, r, r, r);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeCloudTex(seed, density) {
    var c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    var s = seed || 1337;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    var count = density || 38;
    for (var i = 0; i < count; i++) {
      var cx = rnd() * 512, cy = rnd() * 512;
      var rx = 38 + rnd() * 78, ry = 16 + rnd() * 34;
      var alpha = 0.08 + rnd() * 0.16;
      // Draw wrapped across tile boundaries for seamless repeat
      for (var ox = -512; ox <= 512; ox += 512) {
        for (var oy = -512; oy <= 512; oy += 512) {
          var gx = cx + ox, gy = cy + oy;
          if (gx + rx < 0 || gx - rx > 512 || gy + ry < 0 || gy - ry > 512) continue;
          ctx.save();
          ctx.translate(gx, gy);
          ctx.scale(1, ry / rx);
          var g = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
          g.addColorStop(0, 'rgba(255,255,255,' + alpha.toFixed(3) + ')');
          g.addColorStop(0.55, 'rgba(255,255,255,' + (alpha * 0.45).toFixed(3) + ')');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, rx, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function makeWetReflectionTex() {
    var c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 256);
    var s = 9001;
    function rnd() { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }
    var colors = ['#ff4fa8', '#38e8ff', '#ffaa2b', '#8dffd8', '#c084fc'];
    for (var i = 0; i < 42; i++) {
      var x = rnd() * 256, y = rnd() * 256;
      var rx = 10 + rnd() * 28, ry = 4 + rnd() * 14;
      var col = colors[i % colors.length];
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, ry / rx);
      var g = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
      g.addColorStop(0, col);
      g.addColorStop(0.5, 'rgba(120,160,220,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    var tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function buildCelestial() {
    var anchor = GAME.city && GAME.city.skyAnchor;
    if (!anchor) return;

    // Sun disc + soft additive halo
    var sunTex = makeRadialTex([
      [0, 'rgba(255,255,245,1)'],
      [0.32, 'rgba(255,244,200,0.98)'],
      [0.52, 'rgba(255,190,110,0.45)'],
      [1, 'rgba(255,140,70,0)']
    ], 128);
    sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: sunTex, transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending
    }));
    sunSprite.scale.set(210, 210, 1);
    sunSprite.renderOrder = -7;
    anchor.add(sunSprite);

    var haloTex = makeRadialTex([
      [0, 'rgba(255,190,120,0.45)'],
      [0.45, 'rgba(255,110,160,0.16)'],
      [1, 'rgba(255,80,140,0)']
    ], 128);
    sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: haloTex, transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending
    }));
    sunHalo.scale.set(520, 520, 1);
    sunHalo.renderOrder = -8;
    anchor.add(sunHalo);

    // Moon disc
    var moonTex = makeRadialTex([
      [0, 'rgba(240,248,255,1)'],
      [0.36, 'rgba(210,230,255,0.92)'],
      [0.52, 'rgba(130,180,255,0.28)'],
      [1, 'rgba(90,140,255,0)']
    ], 128);
    moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, transparent: true, depthWrite: false, fog: false,
      blending: THREE.AdditiveBlending
    }));
    moonSprite.scale.set(130, 130, 1);
    moonSprite.renderOrder = -7;
    anchor.add(moonSprite);

    // Two parallax cloud layers (far high canopy + near drifting deck)
    var texFar = makeCloudTex(4201, 44);
    var texNear = makeCloudTex(8821, 30);
    cloudMatFar = new THREE.MeshBasicMaterial({
      map: texFar, transparent: true, opacity: 0.45, depthWrite: false,
      fog: false, side: THREE.DoubleSide
    });
    cloudMatNear = new THREE.MeshBasicMaterial({
      map: texNear, transparent: true, opacity: 0.34, depthWrite: false,
      fog: false, side: THREE.DoubleSide
    });
    var geoFar = new THREE.PlaneGeometry(2400, 2400);
    cloudFar = new THREE.Mesh(geoFar, cloudMatFar);
    cloudFar.rotation.x = Math.PI / 2;
    cloudFar.position.y = 390;
    cloudFar.renderOrder = -6;
    anchor.add(cloudFar);

    var geoNear = new THREE.PlaneGeometry(2200, 2200);
    cloudNear = new THREE.Mesh(geoNear, cloudMatNear);
    cloudNear.rotation.x = Math.PI / 2;
    cloudNear.position.y = 290;
    cloudNear.renderOrder = -5;
    anchor.add(cloudNear);
  }

  function setupWetRoad() {
    var rm = GAME.city && GAME.city.roadMat;
    if (!rm || wetHooked) return;
    wetHooked = true;
    wetEmissiveTex = makeWetReflectionTex();
    if (!rm.emissiveMap) {
      rm.emissiveMap = wetEmissiveTex;
      rm.emissive = new THREE.Color(0x6688cc);
      rm.emissiveIntensity = 0;
      rm.needsUpdate = true;
    }
  }

  function tagShadowMeshes() {
    if (shadowsReady || !GAME.scene) return;
    shadowsReady = true;
    var skyAnchor = GAME.city && GAME.city.skyAnchor;
    var roadMat = GAME.city && GAME.city.roadMat;
    GAME.scene.traverse(function (obj) {
      if (!obj || !obj.isMesh || !obj.geometry) return;
      if (obj.parent === skyAnchor) return;
      if (obj.name === 'rain' || obj.name === 'contactShadows') return;
      if (obj.position && obj.position.y < -5) return;
      var mat = obj.material;
      if (!mat || mat.isMeshBasicMaterial || mat.transparent) return;
      if (mat === roadMat) {
        obj.castShadow = false;
        obj.receiveShadow = true;
        return;
      }
      var isFlat = false;
      try {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          obj.geometry.boundingBox.getSize(_bbSz);
          if (_bbSz.y < 0.45) isFlat = true;
        }
      } catch (e) {}
      obj.castShadow = !isFlat;
      obj.receiveShadow = true;
    });
  }

  function syncQuality() {
    var r = GAME.renderer, L = GAME.lights;
    if (!r || !L || !L.dir) return;
    highShadowsWanted = GAME.quality === 'high' && !GAME.isTouch;
    r.shadowMap.enabled = highShadowsWanted;
    r.shadowMap.autoUpdate = false;
    if (highShadowsWanted) {
      r.shadowMap.type = THREE.PCFShadowMap;
      if (!shadowTarget) {
        shadowTarget = new THREE.Object3D();
        GAME.scene.add(shadowTarget);
        L.dir.target = shadowTarget;
      }
      L.dir.castShadow = true;
      L.dir.shadow.mapSize.width = 1024;
      L.dir.shadow.mapSize.height = 1024;
      L.dir.shadow.camera.left = -64;
      L.dir.shadow.camera.right = 64;
      L.dir.shadow.camera.top = 64;
      L.dir.shadow.camera.bottom = -64;
      L.dir.shadow.camera.near = 15;
      L.dir.shadow.camera.far = 240;
      L.dir.shadow.bias = -0.0008;
      L.dir.shadow.camera.updateProjectionMatrix();
      tagShadowMeshes();
      r.shadowMap.needsUpdate = true;
    } else {
      L.dir.castShadow = false;
    }
    if (cloudNear) cloudNear.visible = GAME.quality !== 'low';
  }

  function syncSky(df) {
    if (!inited) return;
    var phase = typeof GAME.dayPhase === 'number' ? GAME.dayPhase : 0.63;
    var W = GAME.weather;
    var wet = W ? W.rain : 0;
    var cloud = W ? W.cloud : 0;
    var mist = W ? W.mist : 0;
    var occlude = Math.max(mist, wet * 0.75, cloud * 0.65);

    // Sun & Moon orbital arc driven by 12-min dayPhase
    // phase 0.5 => noon (overhead), 0.75 => sunset, 0/1 => midnight
    var ang = (phase - 0.25) * Math.PI * 2;
    var sx = Math.cos(ang) * 950;
    var sy = Math.sin(ang) * 760;
    var sz = -420;

    if (sunSprite) {
      sunSprite.position.set(sx, sy, sz);
      sunHalo.position.set(sx, sy, sz);
      var sunVis = sy > -90 && occlude < 0.92;
      sunSprite.visible = sunVis;
      sunHalo.visible = sunVis;
      if (sunVis) {
        var elev = Math.max(0, Math.min(1, (sy + 40) / 520));
        // Warm sunset coral-gold near horizon -> bright pale sun high up
        _cA.setHex(0xff5e78).lerp(_cB.setHex(0xfff6dc), elev);
        sunSprite.material.color.copy(_cA);
        sunSprite.material.opacity = (1 - occlude * 0.85) * Math.min(1, (sy + 90) / 140);
        sunHalo.material.color.copy(_cA);
        sunHalo.material.opacity = (0.55 - elev * 0.25) * (1 - occlude * 0.9);
      }
    }

    if (moonSprite) {
      var mx = -sx, my = -sy, mz = -sz;
      moonSprite.position.set(mx, my, mz);
      var moonVis = my > -40 && occlude < 0.9;
      moonSprite.visible = moonVis;
      if (moonVis) {
        moonSprite.material.opacity = (1 - df * 0.85) * (1 - occlude * 0.85) * Math.min(1, (my + 40) / 140);
      }
    }

    // Tint parallax clouds by time of day & weather
    if (cloudMatFar && cloudMatNear) {
      var sunsetMix = Math.max(0, 1 - Math.abs(df - 0.45) * 3.2);
      _cA.setHex(0x281e46).lerp(_cB.setHex(0xf2f6ff), df);
      if (sunsetMix > 0.01) _cA.lerp(_cB.setHex(0xff8aa8), sunsetMix * 0.55);
      if (wet > 0 || cloud > 0) _cA.lerp(_cB.setHex(0x6e7688), Math.max(wet, cloud) * 0.65);
      cloudMatFar.color.copy(_cA);
      cloudMatNear.color.copy(_cA);
      var baseOp = 0.34 + cloud * 0.35 + wet * 0.25;
      cloudMatFar.opacity = Math.min(0.85, baseOp) * (1 - mist * 0.7);
      cloudMatNear.opacity = Math.min(0.72, baseOp * 0.78) * (1 - mist * 0.7);
    }

    // Wet-road neon reflection shimmer during rain
    var rm = GAME.city && GAME.city.roadMat;
    if (rm && wetHooked) {
      var nightBoost = 1.25 - df * 0.7; // neon puddle reflections pop strongest at dusk/night
      rm.shininess = 70 + 210 * wet;
      rm.emissiveIntensity = wet * 0.52 * nightBoost;
      _cA.setHex(0x90b4ff).lerp(_cB.setHex(0xff72b8), (1 - df) * 0.45);
      rm.emissive.copy(_cA);
    }
  }

  function update(dt) {
    if (!inited) return;
    // Drift parallax cloud layers at different speeds
    if (cloudMatFar && cloudMatFar.map) {
      cloudMatFar.map.offset.x += dt * 0.0045;
      cloudMatFar.map.offset.y += dt * 0.0018;
    }
    if (cloudMatNear && cloudMatNear.map && cloudNear && cloudNear.visible) {
      cloudMatNear.map.offset.x += dt * 0.011;
      cloudMatNear.map.offset.y += dt * 0.0042;
    }

    // High-tier directional sun shadows: disabled indoors & deep night, refreshed at 30Hz outdoors
    var L = GAME.lights, r = GAME.renderer;
    if (highShadowsWanted && r && L && L.dir && shadowTarget && GAME.focus) {
      var indoors = !!(GAME.player && GAME.player.interior);
      var dfNow = typeof GAME.timeOfDay === 'number' ? GAME.timeOfDay : 0.4;
      var needShadow = !indoors && dfNow >= 0.14;
      if (L.dir.castShadow !== needShadow) {
        L.dir.castShadow = needShadow;
        r.shadowMap.enabled = needShadow;
        if (needShadow) r.shadowMap.needsUpdate = true;
      }
      if (needShadow) {
        shadowFrame++;
        var f = GAME.focus();
        var jumped = Math.abs(f.x - lastShX) > 12 || Math.abs(f.z - lastShZ) > 12;
        if ((shadowFrame & 1) === 0 || jumped) {
          lastShX = f.x; lastShZ = f.z;
          var snap = 128 / 1024;
          var tx = Math.round(f.x / snap) * snap;
          var tz = Math.round(f.z / snap) * snap;
          shadowTarget.position.set(tx, 0, tz);
          var phase = typeof GAME.dayPhase === 'number' ? GAME.dayPhase : 0.63;
          var ang = (phase - 0.25) * Math.PI * 2;
          var sx = Math.cos(ang), sy = Math.max(0.35, Math.abs(Math.sin(ang)));
          L.dir.position.set(tx + sx * 105, sy * 130, tz - 52);
          r.shadowMap.needsUpdate = true;
        }
      }
    }
  }

  function init() {
    if (inited) return;
    inited = true;
    buildCelestial();
    setupWetRoad();
    syncQuality();
    syncSky(GAME.timeOfDay || 0.4);
  }

  return {
    init: init,
    update: update,
    syncSky: syncSky,
    syncQuality: syncQuality
  };
})();
