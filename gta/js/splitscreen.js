// Dynamic Split-Screen Engine for Local 2-Player Co-Op (Johan & Lusi)
// Seamless transition between Single Shared Camera (< 28m) and Dual Viewport (> 28m or Minigames)
GAME.splitscreen = (function () {
  var p2Camera = null;
  var splitActive = false;
  var dividerEl = null;
  var beaconP1El = null;
  var beaconP2El = null;
  var p2CamYaw = 0, p2CamPitch = 0.28, p2CamDist = 6.2;
  var freeLookT = 0;
  var SPLIT_DIST = 28.0;
  var MERGE_DIST = 20.0;

  function rotateP2Camera(dyaw, dpitch) {
    p2CamYaw += dyaw;
    if (dpitch !== undefined) {
      p2CamPitch = U.clamp(p2CamPitch + dpitch, 0.08, 0.85);
    }
    freeLookT = 1.6; // Don't snap-trail for 1.6s after manual camera look
  }

  function init() {
    if (!p2Camera) {
      p2Camera = new THREE.PerspectiveCamera(62, (window.innerWidth * 0.5) / window.innerHeight, 0.35, 3000);
      p2Camera.position.set(356, 5, 40);
    }
    createUI();
  }

  function createUI() {
    if (document.getElementById('split-divider')) return;

    // Center Neon Divider Line
    dividerEl = document.createElement('div');
    dividerEl.id = 'split-divider';
    dividerEl.style.cssText =
      'position:fixed;top:0;left:50%;width:3px;height:100%;transform:translateX(-50%);z-index:90;' +
      'background:linear-gradient(180deg,#ff007f 0%,#00e5ff 50%,#ffe14f 100%);' +
      'box-shadow:0 0 16px rgba(0,229,255,0.7), 0 0 8px rgba(255,0,127,0.7);' +
      'display:none;pointer-events:none;transition:opacity 0.3s ease;';
    document.body.appendChild(dividerEl);

    // Partner Beacon Arrow for Johan (Left Screen bottom right corner)
    beaconP1El = document.createElement('div');
    beaconP1El.id = 'beacon-p1';
    beaconP1El.style.cssText =
      'position:fixed;bottom:24px;left:calc(50% - 150px);z-index:88;display:none;' +
      'background:rgba(8,5,16,0.85);border:1px solid #00e5ff;border-radius:14px;padding:3px 12px;' +
      'color:#00e5ff;font-family:sans-serif;font-size:11px;font-weight:bold;letter-spacing:0.5px;' +
      'box-shadow:0 0 10px rgba(0,229,255,0.4);pointer-events:none;user-select:none;';
    beaconP1El.innerHTML = '📍 LUSI: <span id="beacon-p1-dist">45m</span> →';
    document.body.appendChild(beaconP1El);

    // Partner Beacon Arrow for Lusi (Right Screen bottom left corner)
    beaconP2El = document.createElement('div');
    beaconP2El.id = 'beacon-p2';
    beaconP2El.style.cssText =
      'position:fixed;bottom:24px;left:calc(50% + 20px);z-index:88;display:none;' +
      'background:rgba(8,5,16,0.85);border:1px solid #ff007f;border-radius:14px;padding:3px 12px;' +
      'color:#ff007f;font-family:sans-serif;font-size:11px;font-weight:bold;letter-spacing:0.5px;' +
      'box-shadow:0 0 10px rgba(255,0,127,0.4);pointer-events:none;user-select:none;';
    beaconP2El.innerHTML = '← 📍 JOHAN: <span id="beacon-p2-dist">45m</span>';
    document.body.appendChild(beaconP2El);
  }

  function shouldSplit() {
    // Only split if co-op is active and P2 is alive
    if (!GAME.coop || !GAME.coop.active || !GAME.coop.p2 || GAME.coop.p2.dead) return false;

    // Minigames force split-screen active!
    if (GAME.minigames && GAME.minigames.isRacing()) return true;

    var P1 = GAME.player, P2 = GAME.coop.p2;
    if (!P1 || !P1.pos || !P2 || !P2.pos) return false;

    // If both in the same car or interior, stay together in 1 shared screen
    if (P1.inCar && P2.inCar && P1.car === P2.car) return false;
    if (P1.interior && P2.interior) return false;

    var dist = Math.hypot(P1.pos.x - P2.pos.x, P1.pos.z - P2.pos.z);
    if (!splitActive && dist > SPLIT_DIST) return true;
    if (splitActive && dist < MERGE_DIST) return false;
    return splitActive;
  }

  function updateP2Camera(dt) {
    var P2 = GAME.coop.p2;
    if (!P2 || !p2Camera) return;

    var focusPos = P2.inCar && P2.car ? P2.car.pos : P2.pos;
    var heading = P2.inCar && P2.car ? P2.car.heading : P2.heading;

    if (freeLookT > 0) freeLookT -= dt;

    if (P2.inCar && P2.car) {
      if (freeLookT <= 0) {
        p2CamYaw = U.angleLerp(p2CamYaw, heading, Math.min(1, dt * 3.5));
        p2CamPitch = U.damp(p2CamPitch, 0.26, 3, dt);
      }
      p2CamDist = U.damp(p2CamDist, 7.5 + Math.abs(P2.car.speed || 0) * 0.12, 3, dt);
    } else {
      if (freeLookT <= 0) {
        if ((P2.moveSpeed || 0) > 0.5) {
          p2CamYaw = U.angleLerp(p2CamYaw, heading, Math.min(1, dt * 2.8));
        }
        p2CamPitch = U.damp(p2CamPitch, 0.32, 4, dt);
      }
      p2CamDist = U.damp(p2CamDist, P2.aiming ? 3.4 : 5.8, 6, dt);
    }

    var camX = focusPos.x - Math.sin(p2CamYaw) * Math.cos(p2CamPitch) * p2CamDist;
    var camZ = focusPos.z - Math.cos(p2CamYaw) * Math.cos(p2CamPitch) * p2CamDist;
    var camY = focusPos.y + 1.6 + Math.sin(p2CamPitch) * p2CamDist;

    var groundLimit = GAME.city ? GAME.city.groundY(camX, camZ) + 0.5 : 0.5;
    camY = Math.max(camY, groundLimit);

    p2Camera.position.set(camX, camY, camZ);
    p2Camera.lookAt(focusPos.x, focusPos.y + 1.4, focusPos.z);
  }

  function updateBeacons() {
    var P1 = GAME.player, P2 = GAME.coop.p2;
    if (!P1 || !P2 || !P1.pos || !P2.pos) return;
    var dist = Math.round(Math.hypot(P1.pos.x - P2.pos.x, P1.pos.z - P2.pos.z));

    var d1 = document.getElementById('beacon-p1-dist');
    if (d1) d1.textContent = dist + 'm';
    var d2 = document.getElementById('beacon-p2-dist');
    if (d2) d2.textContent = dist + 'm';
  }

  function render(renderer, dt) {
    try {
      if (!p2Camera) init();

      var wantSplit = shouldSplit();
      if (wantSplit !== splitActive) {
        splitActive = wantSplit;
        if (dividerEl) dividerEl.style.display = splitActive ? 'block' : 'none';
        if (beaconP1El) beaconP1El.style.display = splitActive ? 'block' : 'none';
        if (beaconP2El) beaconP2El.style.display = splitActive ? 'block' : 'none';

        // Reset aspect on Johan camera if merged
        if (!splitActive && GAME.cameraObj) {
          var vp = renderer.getSize(new THREE.Vector2());
          GAME.cameraObj.aspect = vp.x / vp.y;
          GAME.cameraObj.updateProjectionMatrix();
          renderer.setViewport(0, 0, vp.x, vp.y);
          renderer.setScissorTest(false);
        }
      }

      if (!splitActive) {
        renderer.setScissorTest(false);
        renderer.render(GAME.scene, GAME.cameraObj);
        return;
      }

      // --- DUAL VIEWPORT SPLIT-SCREEN RENDER ---
      var size = renderer.getSize(new THREE.Vector2());
      var totalW = size.x;
      var totalH = size.y;
      var halfW = Math.floor(totalW * 0.5);

      updateP2Camera(dt);
      updateBeacons();

      renderer.setScissorTest(true);

      // 1. Left Viewport (Player 1 - Johan)
      renderer.setViewport(0, 0, halfW, totalH);
      renderer.setScissor(0, 0, halfW, totalH);
      if (GAME.cameraObj) {
        GAME.cameraObj.aspect = halfW / totalH;
        GAME.cameraObj.updateProjectionMatrix();
        if (GAME.city && GAME.city.skyAnchor) {
          GAME.city.skyAnchor.position.set(GAME.cameraObj.position.x, 0, GAME.cameraObj.position.z);
        }
        renderer.render(GAME.scene, GAME.cameraObj);
      }

      // 2. Right Viewport (Player 2 - Lusi)
      renderer.setViewport(halfW, 0, totalW - halfW, totalH);
      renderer.setScissor(halfW, 0, totalW - halfW, totalH);
      if (p2Camera) {
        p2Camera.aspect = (totalW - halfW) / totalH;
        p2Camera.updateProjectionMatrix();
        if (GAME.city && GAME.city.skyAnchor) {
          GAME.city.skyAnchor.position.set(p2Camera.position.x, 0, p2Camera.position.z);
        }
        renderer.render(GAME.scene, p2Camera);
      }

      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, totalW, totalH);
    } catch (err) {
      console.error('Split-screen render fallback:', err);
      renderer.setScissorTest(false);
      if (GAME.cameraObj) renderer.render(GAME.scene, GAME.cameraObj);
    }
  }

  return {
    init: init,
    render: render,
    isSplit: function () { return splitActive; },
    get p2Camera() { return p2Camera; },
    getYaw: function () { return p2CamYaw; },
    setYaw: function (y) { p2CamYaw = y; },
    rotateP2Camera: rotateP2Camera,
    setSplitForce: function (on) { splitActive = !!on; }
  };
})();
