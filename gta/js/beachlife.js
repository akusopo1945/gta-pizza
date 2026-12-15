// beachlife.js — Lively Vice-Malang beach NPCs (supine sunbathers aligned on sunbeds,
// volleyball players + ball, shoreline joggers, lifeguards, beach shack vendor,
// seagulls gliding overhead, campfire hangout) and interactive Beach Shack popup menu.
// Plain ES5 module attached to GAME.beachLife.
GAME.beachLife = (function () {
  'use strict';

  var inited = false;
  var beachRoot = null;
  var sunbathers = [], volleyPlayers = [], joggers = [], campers = [], flames = [], gulls = [];
  var volleyBall = null, shackRing = null, shackArmed = true;

  var SHACK = { x: 376.4, z: 128, name: 'GUBUK ES KELAPA MUDA PANTAI' };
  var SHACK_SHOP = {
    id: 'beachshack0',
    kind: 'beach_shack',
    name: 'GUBUK ES KELAPA MUDA PANTAI',
    tag: 'Minuman kelapa segar, ikan bakar & sewa jetski tepi pantai',
    color: '#38e8ff',
    at: { x: SHACK.x, z: SHACK.z }
  };

  function spawnPed(x, y, z, heading, look) {
    if (!GAME.peds || !GAME.peds.buildPedMesh || !GAME.scene) return null;
    var m = GAME.peds.buildPedMesh({ look: look });
    m.position.set(x, y, z);
    m.rotation.y = heading;
    (beachRoot || GAME.scene).add(m);
    return m;
  }

  function init() {
    if (inited || !GAME.scene) return;
    inited = true;
    beachRoot = new THREE.Group();
    GAME.scene.add(beachRoot);

    // 1. Sunbathing NPCs lying FLAT ON THEIR BACK (terlentang) centered directly on sunbeds under umbrellas
    var beds = (GAME.city && GAME.city.beachSunbeds && GAME.city.beachSunbeds.length)
      ? GAME.city.beachSunbeds
      : [{ x: 386, z: 94 }, { x: 388, z: 168 }, { x: 386, z: 222 }, { x: 387, z: 44 }];
    var beachLooks = [
      [0xff4fa8, 0xfef08a], [0x38e8ff, 0xf8fafc], [0xf97316, 0xfef08a],
      [0xc084fc, 0xf8fafc], [0x4ade80, 0xfef08a], [0xf43f5e, 0xf8fafc],
      [0xfacc15, 0x38bdf8], [0x2dd4bf, 0xfef08a]
    ];
    for (var bi = 0; bi < beds.length; bi += 2) {
      if (sunbathers.length >= 10) break;
      var bd = beds[bi];
      var lk = beachLooks[sunbathers.length % beachLooks.length];
      // Outer group aligns with the sunbed X axis; inner ped lies supine (rotation.x = -PI/2) facing straight UP (+Y)
      var bedGrp = new THREE.Group();
      bedGrp.position.set(bd.x, 0.37, bd.z);
      bedGrp.rotation.y = Math.PI / 2; // head toward west/umbrella (-X), feet toward ocean (+X)
      var pm = GAME.peds.buildPedMesh({ look: { shirt: lk[0], pants: lk[1], skin: sunbathers.length % 2 ? 0xc89878 : 0xd8a888 } });
      if (pm) {
        pm.rotation.x = -Math.PI / 2; // flat on back (terlentang), face pointing straight up to sky
        pm.position.set(0, 0.14, 0.92); // center hips/torso along the 2.0m sunbed
        var sj = pm.userData && pm.userData.joints;
        if (sj) {
          // Relaxed sunbathing pose: arms resting slightly wide on the sunbed
          sj.armL.rotation.z = 0.28;
          sj.armR.rotation.z = -0.28;
          sj.armL.rotation.x = -0.12;
          sj.armR.rotation.x = -0.12;
        }
        bedGrp.add(pm);
        beachRoot.add(bedGrp);
        sunbathers.push({ mesh: pm, phase: sunbathers.length * 1.1 });
      }
    }

    // 2. 4 Beach Volleyball Players + Animated 3D Volleyball at (388, 184)
    var vSpots = [
      [386.2, 180.6, 0, 0xff4fa8],
      [389.8, 180.6, 0, 0x38e8ff],
      [386.2, 187.4, Math.PI, 0xffd166],
      [389.8, 187.4, Math.PI, 0x4ade80]
    ];
    vSpots.forEach(function (vp, idx) {
      var m = spawnPed(vp[0], 0.12, vp[1], vp[2], { shirt: vp[3], pants: 0x1e293b, skin: idx % 2 ? 0xd8a888 : 0xc89878 });
      if (m) volleyPlayers.push({ mesh: m, bx: vp[0], bz: vp[1], side: idx < 2 ? -1 : 1, phase: idx * 1.4 });
    });
    volleyBall = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      new THREE.MeshLambertMaterial({ color: 0xfff8dc })
    );
    volleyBall.position.set(388, 2.4, 184);
    beachRoot.add(volleyBall);

    // 3. 6 Shoreline Joggers & Beach Walkers patrolling near the bridge & coast
    var jogRoutes = [
      { x: 401, z0: 85, z1: 142, spd: 3.1, shirt: 0x38e8ff },
      { x: 403, z0: 162, z1: 238, spd: 2.8, shirt: 0xff4fa8 },
      { x: 374, z0: 76, z1: 144, spd: 1.9, shirt: 0xffd166 },
      { x: 374, z0: 162, z1: 240, spd: 1.8, shirt: 0x4ade80 },
      { x: 400, z0: -130, z1: -30, spd: 2.9, shirt: 0xf97316 },
      { x: 402, z0: 278, z1: 365, spd: 2.7, shirt: 0xc084fc }
    ];
    jogRoutes.forEach(function (jr, idx) {
      var startZ = jr.z0 + (jr.z1 - jr.z0) * ((idx * 0.27) % 1);
      var m = spawnPed(jr.x, 0.12, startZ, 0, { shirt: jr.shirt, pants: 0x1e2030, skin: idx % 2 ? 0xc89878 : 0xb88664 });
      if (m) joggers.push({ mesh: m, x: jr.x, z: startZ, z0: jr.z0, z1: jr.z1, dir: idx % 2 ? 1 : -1, spd: jr.spd, phase: idx * 0.9 });
    });

    // 4. Beach Shack Vendor + Lifeguards + Campfire Hangout NPCs + Flickering Flames
    var vendor = spawnPed(380.2, 0.12, 128, -Math.PI / 2, { shirt: 0x38bdf8, pants: 0xfef08a, skin: 0xc89878 });
    if (vendor) campers.push({ mesh: vendor, phase: 0.3 });

    [[390, 114, -Math.PI / 2], [390, 204, -Math.PI / 2]].forEach(function (lg, idx) {
      var m = spawnPed(lg[0], 0.12, lg[1], lg[2], { shirt: 0xdc2626, pants: 0xfef08a, skin: 0xc89878 });
      if (m) campers.push({ mesh: m, phase: idx * 2.0 });
    });
    [[396, 124], [396, 214]].forEach(function (cf, idx) {
      var fm = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.95, 7),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a })
      );
      fm.position.set(cf[0], 0.62, cf[1]);
      beachRoot.add(fm);
      flames.push({ mesh: fm, phase: idx * 1.7 });

      var c1 = spawnPed(cf[0] - 1.9, 0.12, cf[1], Math.PI / 2, { shirt: 0x60a5fa, pants: 0x1e293b, skin: 0xd8a888 });
      var c2 = spawnPed(cf[0] + 1.9, 0.12, cf[1], -Math.PI / 2, { shirt: 0xf472b6, pants: 0x222230, skin: 0xc89878 });
      if (c1) campers.push({ mesh: c1, phase: idx * 2.1 + 0.5 });
      if (c2) campers.push({ mesh: c2, phase: idx * 2.1 + 1.3 });
    });

    // 5. 5 Seagulls soaring & flapping overhead along the beachfront
    var gullMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (var gi = 0; gi < 5; gi++) {
      var gg = new THREE.Group();
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.55), gullMat);
      var wL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.24), gullMat);
      var wR = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.24), gullMat);
      wL.position.set(-0.4, 0, 0);
      wR.position.set(0.4, 0, 0);
      gg.add(body); gg.add(wL); gg.add(wR);
      beachRoot.add(gg);
      gulls.push({
        grp: gg, wL: wL, wR: wR,
        cx: 396 + (gi % 2) * 14, cz: 90 + gi * 36,
        r: 18 + (gi % 3) * 8, y: 15 + (gi % 3) * 4,
        spd: 0.42 + (gi % 3) * 0.1, phase: gi * 1.3
      });
    }

    // 6. Interactive Es Kelapa Muda Shack Ring (opens popup menu like The Gull Bar!)
    shackRing = new THREE.Mesh(
      new THREE.RingGeometry(0.65, 1.05, 24),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
    );
    shackRing.rotation.x = -Math.PI / 2;
    shackRing.position.set(SHACK.x, 0.16, SHACK.z);
    beachRoot.add(shackRing);
  }

  function update(dt) {
    if (!inited) return;
    var P0 = GAME.player, F0 = GAME.focus ? GAME.focus() : null;
    if (beachRoot) {
      var showBeach = !(P0 && P0.interior) && (!F0 || U.dist2(F0.x, F0.z, 385, 165) < 260 * 260);
      beachRoot.visible = showBeach;
      if (!showBeach) return;
    }
    var t = GAME.time;

    // Sunbathers gentle head/arm relaxation while lying supine
    for (var s = 0; s < sunbathers.length; s++) {
      var sb = sunbathers[s], j = sb.mesh.userData && sb.mesh.userData.joints;
      if (j && j.head) j.head.rotation.y = Math.sin(t * 0.65 + sb.phase) * 0.22;
      if (j && j.armR) j.armR.rotation.x = -0.15 + Math.sin(t * 0.8 + sb.phase) * 0.08;
    }

    // Volleyball arc + jumping players (or sideline cheering spectators during active match)
    if (volleyBall) {
      var vbLive = !!(GAME.volleyball && GAME.volleyball.active);
      volleyBall.visible = !vbLive;
      if (vbLive) {
        var cheer = !!(GAME.volleyball && GAME.volleyball.cheering);
        for (var v0 = 0; v0 < volleyPlayers.length; v0++) {
          var sp = volleyPlayers[v0], sj = sp.mesh.userData && sp.mesh.userData.joints;
          var sx = v0 % 2 === 0 ? 381.4 : 394.4;
          var sz = 181.5 + (v0 < 2 ? 0 : 5.0);
          sp.mesh.position.set(sx, 0.12 + (cheer ? Math.abs(Math.sin(t * 9 + sp.phase)) * 0.45 : 0), sz);
          sp.mesh.rotation.y = v0 % 2 === 0 ? Math.PI / 2 : -Math.PI / 2;
          if (sj) {
            sj.armL.rotation.x = cheer ? -2.6 : -0.35 + Math.sin(t * 2 + sp.phase) * 0.15;
            sj.armR.rotation.x = cheer ? -2.6 : -0.35 - Math.sin(t * 2 + sp.phase) * 0.15;
          }
        }
      } else {
        var cy = (t * 0.75) % 2;
        var side = cy < 1 ? cy : (2 - cy);
        var arc = Math.sin(side * Math.PI);
        volleyBall.position.set(388 + Math.sin(t * 1.1) * 1.6, 1.55 + arc * 2.5, 181.2 + side * 5.6);
        for (var v = 0; v < volleyPlayers.length; v++) {
          var vp = volleyPlayers[v], vj = vp.mesh.userData && vp.mesh.userData.joints;
          var activeSide = (vp.side < 0 && side < 0.25) || (vp.side > 0 && side > 0.75);
          var jump = activeSide ? Math.abs(Math.sin(t * 7 + vp.phase)) * 0.55 : 0;
          vp.mesh.position.set(vp.bx, 0.12 + jump, vp.bz);
          vp.mesh.rotation.y = vp.side < 0 ? 0 : Math.PI;
          if (vj) {
            vj.armL.rotation.x = activeSide ? -2.4 : -0.5 + Math.sin(t * 3 + vp.phase) * 0.2;
            vj.armR.rotation.x = activeSide ? -2.4 : -0.5 - Math.sin(t * 3 + vp.phase) * 0.2;
          }
        }
      }
    }

    // Shoreline joggers & walkers
    for (var g = 0; g < joggers.length; g++) {
      var jg = joggers[g];
      jg.z += jg.dir * jg.spd * dt;
      if (jg.z >= jg.z1) { jg.z = jg.z1; jg.dir = -1; }
      else if (jg.z <= jg.z0) { jg.z = jg.z0; jg.dir = 1; }
      jg.mesh.position.z = jg.z;
      jg.mesh.rotation.y = jg.dir > 0 ? 0 : Math.PI;
      var jj = jg.mesh.userData && jg.mesh.userData.joints;
      if (jj) {
        var sw = Math.sin(t * jg.spd * 2.8 + jg.phase);
        var amp = jg.spd > 2.2 ? 0.65 : 0.35;
        jj.legL.rotation.x = sw * amp;
        jj.legR.rotation.x = -sw * amp;
        jj.armL.rotation.x = -sw * amp;
        jj.armR.rotation.x = sw * amp;
      }
    }

    // Seagulls circling & flapping wings
    for (var gi = 0; gi < gulls.length; gi++) {
      var gl = gulls[gi];
      var a = t * gl.spd + gl.phase;
      gl.grp.position.set(gl.cx + Math.cos(a) * gl.r, gl.y + Math.sin(t * 1.2 + gl.phase) * 1.1, gl.cz + Math.sin(a) * gl.r);
      gl.grp.rotation.y = -a;
      var flap = Math.sin(t * 7.5 + gl.phase) * 0.45;
      gl.wL.rotation.z = flap;
      gl.wR.rotation.z = -flap;
    }

    // Campfire flames flicker + hangout NPCs chatting
    for (var f = 0; f < flames.length; f++) {
      var fl = flames[f];
      var sc = 0.8 + 0.35 * Math.sin(t * 13 + fl.phase) * Math.cos(t * 6.5);
      fl.mesh.scale.set(0.9 + (sc - 1) * 0.3, sc, 0.9 + (sc - 1) * 0.3);
    }
    for (var c = 0; c < campers.length; c++) {
      var cm = campers[c], cj = cm.mesh.userData && cm.mesh.userData.joints;
      if (cj) {
        cj.torso.rotation.y = Math.sin(t * 1.4 + cm.phase) * 0.16;
        cj.armR.rotation.x = -0.55 + Math.sin(t * 2.5 + cm.phase) * 0.25;
      }
    }

    // Interactive Beach Shack Ring -> opens native popup menu like The Gull Bar
    if (shackRing) {
      shackRing.material.opacity = 0.55 + 0.25 * Math.sin(t * 3.2);
      var P = GAME.player;
      if (!P || P.state !== 'alive' || P.inCar) { shackArmed = true; return; }
      var d2 = U.dist2(P.pos.x, P.pos.z, SHACK.x, SHACK.z);
      if (d2 > 2.4 * 2.4) shackArmed = true;
      if (d2 < 16) GAME.hud.setPoiHint('🥥 GUBUK ES KELAPA MUDA — injak untuk buka menu pantai & sewa jetski');
      if (shackArmed && d2 < 1.4 * 1.4 && !GAME.paused && !GAME.shopOpen) {
        shackArmed = false;
        if (GAME.shops) GAME.shops.open(SHACK_SHOP);
      }
    }
  }

  function blips() {
    return [{ id: 'beach_shack', name: SHACK.name, label: '🥥', color: '#38e8ff', x: SHACK.x, z: SHACK.z }];
  }

  return { init: init, update: update, blips: blips };
})();
