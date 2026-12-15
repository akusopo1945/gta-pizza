/**
 * HAP PIZZA - Jetpack HAP Propulsion System
 * - High-tech dual-canister rocket propulsion pack developed at HAP R&D Lab.
 * - Flight controls: Space (climb), Shift (descend), WASD (maneuver), Shift+W (turbo boost).
 * - Full Gamepad support: RT (climb), LT (descend), Left Stick (fly), btnA (boost).
 * - Mid-air combat: player can aim and fire weapons while hovering/flying!
 * - Dual-player Co-Op support: Johan and Lusi can both equip Jetpacks and fly together!
 * - Procedural Web Audio rocket thruster roar.
 * - Dynamic flame animations and particle emissions.
 */
GAME.jetpack = (function () {
  var scene = null;
  var rootGroup = null;

  // Active state for Player 1 & Player 2
  var p1 = {
    active: false,
    vy: 0,
    vx: 0,
    vz: 0,
    speed: 0,
    pitch: 0,
    roll: 0,
    fuel: 100,
    mesh: null,
    flameL: null,
    flameR: null,
    coreLight: null,
    audioGain: null,
    audioFilter: null,
    audioSource: null,
    flameTime: 0
  };

  var p2 = {
    active: false,
    vy: 0,
    vx: 0,
    vz: 0,
    speed: 0,
    pitch: 0,
    roll: 0,
    fuel: 100,
    mesh: null,
    flameL: null,
    flameR: null,
    coreLight: null,
    flameTime: 0
  };

  // Launchpad Pedestals on Madura Palace Rooftop
  var pedestalGroup = null;
  var pedestals = [
    {
      id: 'madura_roof_1',
      x: 1132 - 4.8,
      y: 32.7,
      z: -71,
      occupied: true,
      displayMesh: null,
      markerRing: null,
      beacon: null
    },
    {
      id: 'madura_roof_2',
      x: 1132 + 4.8,
      y: 32.7,
      z: -71,
      occupied: true,
      displayMesh: null,
      markerRing: null,
      beacon: null
    }
  ];

  function createSignMesh(text) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0a0a14';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 60);
    ctx.fillStyle = '#ffd54f';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 32);

    var tex = new THREE.CanvasTexture(canvas);
    var mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    var geom = new THREE.PlaneGeometry(3.0, 0.75);
    return new THREE.Mesh(geom, mat);
  }

  function setupRooftopLaunchpads(rx, rz, ry) {
    pedestals = [
      {
        id: 'madura_roof_1',
        x: rx - 5.0,
        y: ry,
        z: rz,
        occupied: true,
        displayMesh: null,
        markerRing: null,
        beacon: null
      },
      {
        id: 'madura_roof_2',
        x: rx + 5.0,
        y: ry,
        z: rz,
        occupied: true,
        displayMesh: null,
        markerRing: null,
        beacon: null
      }
    ];

    if (rootGroup) {
      buildPedestals();
    }
  }

  var lastEquipPressP1 = false;
  var lastEquipPressP2 = false;
  var audioCtx = null;
  var thrusterNoiseBuffer = null;

  // Constants
  var MAX_CLIMB_SPEED = 18.0;
  var MAX_SINK_SPEED = -12.0;
  var MAX_HORIZ_SPEED = 24.0;
  var TURBO_HORIZ_SPEED = 34.0;
  var ACCEL_HORIZ = 26.0;
  var DAMP_HORIZ = 3.6;
  var DAMP_HOVER = 4.2;

  function init(s) {
    scene = s || GAME.scene;
    if (!scene) return;

    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    if (GAME.easteregg && GAME.easteregg.getRooftopPos) {
      var rp = GAME.easteregg.getRooftopPos();
      if (rp) {
        setupRooftopLaunchpads(rp.x, rp.z, rp.y);
      } else {
        buildPedestals();
      }
    } else {
      buildPedestals();
    }

    initAudioContext();
  }

  // =========================================================================
  // 3D MODEL FACTORY: JETPACK HAP
  // =========================================================================
  function createJetpackMesh() {
    var g = new THREE.Group();

    var redMat = new THREE.MeshLambertMaterial({ color: 0xc62828 });   // Crimson HAP
    var goldMat = new THREE.MeshLambertMaterial({ color: 0xffd54f });  // Golden Trim
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x263238 });  // Gunmetal Frame
    var chromeMat = new THREE.MeshLambertMaterial({ color: 0xe0e0e0 });// Chrome Intakes
    var nozzleMat = new THREE.MeshLambertMaterial({ color: 0x37474f });// Exhaust Nozzles
    var cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff }); // Glowing Reactor Core

    // 1. Back Mounting Harness Plate
    var plate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.52, 0.08), darkMat);
    plate.position.set(0, 0, 0.04);
    g.add(plate);

    // Harness Straps
    var strapL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.22), goldMat);
    strapL.position.set(-0.16, 0.02, 0.12);
    var strapR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.22), goldMat);
    strapR.position.set(0.16, 0.02, 0.12);
    g.add(strapL, strapR);

    // 2. Central Mini-Reactor Core with Glowing Cyan Window
    var core = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.32, 16), darkMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(0, 0.02, -0.06);
    g.add(core);

    var coreLens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 16), cyanGlowMat);
    coreLens.rotation.x = Math.PI / 2;
    coreLens.position.set(0, 0.02, -0.06);
    g.add(coreLens);

    // 3. Dual Rocket Fuel/Oxidizer Canisters (Left & Right)
    var tankRadius = 0.11;
    var tankHeight = 0.62;

    [-0.20, 0.20].forEach(function (xOff) {
      // Main Crimson Cylinder
      var tank = new THREE.Mesh(new THREE.CylinderGeometry(tankRadius, tankRadius, tankHeight, 16), redMat);
      tank.position.set(xOff, 0, -0.06);
      g.add(tank);

      // Gold Accent Rings
      [-0.18, 0.18].forEach(function (yOff) {
        var ring = new THREE.Mesh(new THREE.CylinderGeometry(tankRadius + 0.012, tankRadius + 0.012, 0.04, 16), goldMat);
        ring.position.set(xOff, yOff, -0.06);
        g.add(ring);
      });

      // Top Chrome Intake Cone with Fins
      var topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.04, tankRadius, 0.14, 16), chromeMat);
      topCap.position.set(xOff, tankHeight / 2 + 0.07, -0.06);
      g.add(topCap);

      // Bottom Exhaust Nozzle Bell
      var bell = new THREE.Mesh(new THREE.CylinderGeometry(tankRadius * 0.9, tankRadius * 1.35, 0.16, 16, 1, true), nozzleMat);
      bell.position.set(xOff, -tankHeight / 2 - 0.08, -0.06);
      g.add(bell);
    });

    // 4. Chrome Cross-Pipes connecting tanks to reactor
    var crossPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), chromeMat);
    crossPipe.rotation.z = Math.PI / 2;
    crossPipe.position.set(0, 0.12, -0.06);
    g.add(crossPipe);

    // 5. Dynamic Jet Exhaust Flames (Left & Right)
    var flameMatOuter = new THREE.MeshBasicMaterial({
      color: 0xff6d00,
      transparent: true,
      opacity: 0.85
    });
    var flameMatInner = new THREE.MeshBasicMaterial({
      color: 0xffeb3b,
      transparent: true,
      opacity: 0.95
    });

    function makeFlameGroup(xOff) {
      var fg = new THREE.Group();
      fg.position.set(xOff, -tankHeight / 2 - 0.16, -0.06);

      var flameOuter = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.55, 12), flameMatOuter);
      flameOuter.rotation.x = Math.PI;
      flameOuter.position.y = -0.27;
      fg.add(flameOuter);

      var flameInner = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.38, 12), flameMatInner);
      flameInner.rotation.x = Math.PI;
      flameInner.position.y = -0.19;
      fg.add(flameInner);

      fg.scale.set(0.01, 0.01, 0.01); // hidden when idling
      return fg;
    }

    var flameL = makeFlameGroup(-0.20);
    var flameR = makeFlameGroup(0.20);
    g.add(flameL, flameR);

    g.userData.flameL = flameL;
    g.userData.flameR = flameR;
    g.userData.coreLens = coreLens;

    return g;
  }

  // =========================================================================
  // LAUNCHPAD PEDESTALS (ROOFTOP MADURA PALACE)
  // =========================================================================
  function buildPedestals() {
    if (!rootGroup) return;

    if (pedestalGroup) {
      rootGroup.remove(pedestalGroup);
      pedestalGroup = null;
    }

    pedestalGroup = new THREE.Group();

    var goldMat = new THREE.MeshLambertMaterial({ color: 0xffd54f });
    var darkBaseMat = new THREE.MeshLambertMaterial({ color: 0x1a237e });
    var ringMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true });
    var beamMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.32, side: THREE.DoubleSide });

    pedestals.forEach(function (ped, idx) {
      var pg = new THREE.Group();
      pg.position.set(ped.x, ped.y, ped.z);

      // Octagonal High-Tech Platform
      var base = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 0.40, 8), darkBaseMat);
      base.position.y = 0.20;
      pg.add(base);

      var rim = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 0.08, 8), goldMat);
      rim.position.y = 0.42;
      pg.add(rim);

      // Glowing Cyan Holographic Ring
      var holoRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.35, 24), ringMat);
      holoRing.rotation.x = -Math.PI / 2;
      holoRing.position.y = 0.47;
      pg.add(holoRing);

      // Giant 10-meter Vertical Light Beacon Beam (Visible across Madura!)
      var beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 10.0, 16, 1, true), beamMat);
      beacon.position.y = 5.0;
      pg.add(beacon);

      // Glowing Point Light
      var pLight = new THREE.PointLight(0x00e5ff, 2.2, 14);
      pLight.position.y = 1.8;
      pg.add(pLight);

      // Display Jetpack model hovering and rotating above pedestal
      var displayMesh = createJetpackMesh();
      displayMesh.position.set(0, 1.30, 0);
      pg.add(displayMesh);

      // Floating Neon 3D Label
      var sign = createSignMesh('JETPACK HAP #' + (idx + 1));
      sign.scale.set(0.6, 0.6, 0.6);
      sign.position.set(0, 2.5, 0);
      pg.add(sign);

      ped.displayMesh = displayMesh;
      ped.holoRing = holoRing;
      ped.beacon = beacon;
      ped.group = pg;

      pedestalGroup.add(pg);
    });

    rootGroup.add(pedestalGroup);
  }

  // =========================================================================
  // WEB AUDIO PROCEDURAL ROCKET SOUND
  // =========================================================================
  function initAudioContext() {
    try {
      var actx = (GAME.audio && GAME.audio.ctx) || window.AudioContext || window.webkitAudioContext;
      if (typeof actx === 'function') audioCtx = new actx();
      else if (actx && actx.sampleRate) audioCtx = actx;

      if (!audioCtx) return;

      var bufferSize = audioCtx.sampleRate * 2.0;
      thrusterNoiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
      var output = thrusterNoiseBuffer.getChannelData(0);
      var lastOut = 0.0;
      for (var i = 0; i < bufferSize; i++) {
        var white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.025 * white) / 1.025; // Pink/Brown noise
        lastOut = output[i];
        output[i] *= 3.5;
      }
    } catch (e) {}
  }

  function startThrusterAudio() {
    if (!audioCtx || !thrusterNoiseBuffer) initAudioContext();
    if (!audioCtx || p1.audioSource) return;

    try {
      if (audioCtx.state === 'suspended') audioCtx.resume();

      var src = audioCtx.createBufferSource();
      src.buffer = thrusterNoiseBuffer;
      src.loop = true;

      var filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;

      var gain = audioCtx.createGain();
      gain.gain.value = 0.0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      src.start(0);

      p1.audioSource = src;
      p1.audioFilter = filter;
      p1.audioGain = gain;
    } catch (e) {}
  }

  function updateThrusterAudio(thrustIntensity) {
    if (!p1.audioGain || !p1.audioFilter || !audioCtx) return;
    try {
      var t = audioCtx.currentTime;
      var targetGain = Math.min(0.7, thrustIntensity * 0.45);
      var targetFreq = 500 + thrustIntensity * 2200;

      p1.audioGain.gain.setTargetAtTime(targetGain, t, 0.08);
      p1.audioFilter.frequency.setTargetAtTime(targetFreq, t, 0.08);
    } catch (e) {}
  }

  function stopThrusterAudio() {
    if (!p1.audioGain || !audioCtx) return;
    try {
      var t = audioCtx.currentTime;
      p1.audioGain.gain.setTargetAtTime(0, t, 0.15);
      setTimeout(function () {
        if (p1.audioSource) {
          try { p1.audioSource.stop(); } catch (e) {}
          p1.audioSource = null;
        }
      }, 250);
    } catch (e) {}
  }

  // =========================================================================
  // EQUIP / UNEQUIP SYSTEM
  // =========================================================================
  function equipP1() {
    var P = GAME.player;
    if (!P || !P.mesh) return;

    if (!p1.mesh) {
      p1.mesh = createJetpackMesh();
      p1.flameL = p1.mesh.userData.flameL;
      p1.flameR = p1.mesh.userData.flameR;
      p1.coreLight = p1.mesh.userData.coreLens;

      // Attach to player torso
      if (P.mesh.userData && P.mesh.userData.joints && P.mesh.userData.joints.torso) {
        P.mesh.userData.joints.torso.add(p1.mesh);
        p1.mesh.position.set(0, 0, -0.22);
      } else {
        P.mesh.add(p1.mesh);
        p1.mesh.position.set(0, 1.15, -0.22);
      }
    }

    p1.mesh.visible = true;
    p1.active = true;
    P.jetpackActive = true;
    p1.vy = 2.0; // gentle initial lift

    startThrusterAudio();

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🚀 JETPACK HAP AKTIF! [Space: Naik · Shift: Turun · WASD: Terbang · F: Lepas]', 5.0);
    }
    if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
  }

  function unequipP1() {
    var P = GAME.player;
    if (!P) return;

    p1.active = false;
    p1.pitch = 0;
    p1.roll = 0;
    p1.speed = 0;
    p1.vy = 0;
    P.jetpackActive = false;
    if (p1.mesh) p1.mesh.visible = false;

    if (P.mesh) {
      P.mesh.rotation.x = 0;
      P.mesh.rotation.z = 0;
      if (P.mesh.userData && P.mesh.userData.joints) {
        var j = P.mesh.userData.joints;
        if (j.torso) j.torso.rotation.set(0, 0, 0);
        if (j.armL) j.armL.rotation.set(0, 0, 0);
        if (j.armR) j.armR.rotation.set(0, 0, 0);
        if (j.legL) j.legL.rotation.set(0, 0, 0);
        if (j.legR) j.legR.rotation.set(0, 0, 0);
      }
    }

    stopThrusterAudio();

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🚀 Jetpack HAP dilepas.', 2.5);
    }
  }

  function equipP2() {
    var coop = GAME.coop;
    if (!coop || !coop.p2 || !coop.p2.mesh) return;
    var P2 = coop.p2;

    if (!p2.mesh) {
      p2.mesh = createJetpackMesh();
      p2.flameL = p2.mesh.userData.flameL;
      p2.flameR = p2.mesh.userData.flameR;
      p2.coreLight = p2.mesh.userData.coreLens;

      if (P2.mesh.userData && P2.mesh.userData.joints && P2.mesh.userData.joints.torso) {
        P2.mesh.userData.joints.torso.add(p2.mesh);
        p2.mesh.position.set(0, 0, -0.22);
      } else {
        P2.mesh.add(p2.mesh);
        p2.mesh.position.set(0, 1.15, -0.22);
      }
    }

    p2.mesh.visible = true;
    p2.active = true;
    P2.jetpackActive = true;
    p2.vy = 2.0;

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🚀 PLAYER 2 (LUSI): JETPACK HAP AKTIF!', 4.0);
    }
  }

  function unequipP2() {
    var coop = GAME.coop;
    if (!coop || !coop.p2) return;
    p2.active = false;
    p2.pitch = 0;
    p2.roll = 0;
    p2.speed = 0;
    p2.vy = 0;
    coop.p2.jetpackActive = false;
    if (p2.mesh) p2.mesh.visible = false;

    if (coop.p2.mesh) {
      coop.p2.mesh.rotation.x = 0;
      coop.p2.mesh.rotation.z = 0;
      if (coop.p2.mesh.userData && coop.p2.mesh.userData.joints) {
        var j = coop.p2.mesh.userData.joints;
        if (j.torso) j.torso.rotation.set(0, 0, 0);
        if (j.armL) j.armL.rotation.set(0, 0, 0);
        if (j.armR) j.armR.rotation.set(0, 0, 0);
        if (j.legL) j.legL.rotation.set(0, 0, 0);
        if (j.legR) j.legR.rotation.set(0, 0, 0);
      }
    }
  }

  // =========================================================================
  // FLIGHT LOGIC: PLAYER 1 (HELICOPTER FLIGHT MECHANICS)
  // =========================================================================
  function updatePlayer(dt) {
    var P = GAME.player;
    if (!P || !P.mesh || !p1.active) return;

    var pad = GAME.pad && GAME.pad.on ? GAME.pad : null;
    var touch = (GAME.input && GAME.input.touch) || {};

    // 1. Inputs (Helicopter Collective & Cyclic)
    var up = 0;
    var fwd = 0;
    var yaw = 0;
    var boost = false;

    // Vertical Collective: Space = UP (+1), Shift = DOWN (-1)
    if (GAME.key('Space')) up += 1;
    if (GAME.key('ShiftLeft') || GAME.key('ShiftRight')) up -= 1;

    // Cyclic Forward / Backward (KeyW / KeyS)
    if (GAME.key('KeyW') || GAME.key('ArrowUp')) fwd += 1;
    if (GAME.key('KeyS') || GAME.key('ArrowDown')) fwd -= 1;

    // Rudder / Yaw Turn (KeyA / KeyD)
    if (GAME.key('KeyA') || GAME.key('ArrowLeft')) yaw += 1;
    if (GAME.key('KeyD') || GAME.key('ArrowRight')) yaw -= 1;

    if (fwd > 0 && (GAME.key('ShiftLeft') || GAME.key('ShiftRight'))) boost = true;

    // Gamepad (matches Helicopter in aircraft.js)
    if (pad) {
      fwd += -pad.ly || 0;
      yaw += -pad.lx || 0;
      up += (pad.rt || 0) - (pad.lt || 0);
      if (pad.btnA || pad.btnX) boost = true;
    }

    // Touch
    if (touch.active) {
      up += (touch.gas ? 1 : 0) - (touch.brake ? 1 : 0);
      if (touch.stickActive) {
        fwd += -(touch.stickY || 0);
        yaw += -(touch.stickX || 0);
      }
    }

    // 2. Heading / Yaw Update (Exact Helicopter Physics)
    P.heading += yaw * 2.2 * dt;

    var mdx = (GAME.input && GAME.input.mouseDX) ? GAME.input.mouseDX : 0;
    if (Math.abs(mdx) > 0.5) {
      P.heading -= mdx * 0.0032;
    }

    // Camera smoothly swings behind player heading
    if (GAME.cam) {
      GAME.cam.yaw = U.angleLerp ? U.angleLerp(GAME.cam.yaw, P.heading, Math.min(1, dt * 4.2)) : P.heading;
      GAME.cam.pitch = U.damp ? U.damp(GAME.cam.pitch, 0.28, 2.5, dt) : 0.28;
      GAME.cam.dist = U.damp ? U.damp(GAME.cam.dist, 8.5 + Math.abs(p1.speed || 0) * 0.12, 3.0, dt) : 8.5;
    }

    // 3. Horizontal Speed & Motion (Helicopter forward/reverse glide)
    var maxSpeed = boost ? TURBO_HORIZ_SPEED : MAX_HORIZ_SPEED;
    p1.speed = U.damp(p1.speed || 0, fwd * maxSpeed, 2.0, dt);

    var nx = P.pos.x + Math.sin(P.heading) * p1.speed * dt;
    var nz = P.pos.z + Math.cos(P.heading) * p1.speed * dt;

    // Collision check against solid buildings below roof height (from aircraft.js line 177)
    if (GAME.city && GAME.city.surfaceY) {
      var surfY = GAME.city.surfaceY(nx, nz);
      if (P.pos.y < surfY - 0.6) {
        nx = P.pos.x;
        nz = P.pos.z;
        p1.speed *= 0.25;
      }
    }

    P.pos.x = nx;
    P.pos.z = nz;

    // 4. Vertical Collective (Height holding hover)
    var targetVy = 0;
    if (up > 0) targetVy = MAX_CLIMB_SPEED * Math.min(1, up);
    else if (up < 0) targetVy = MAX_SINK_SPEED * Math.min(1, -up);
    else {
      p1.flameTime += dt * 3.0;
      targetVy = Math.sin(p1.flameTime) * 0.14;
    }

    p1.vy = U.damp(p1.vy || 0, targetVy, 2.8, dt);
    P.pos.y += p1.vy * dt;

    // Ground touchdown
    var groundY = GAME.city ? (GAME.city.surfaceY ? GAME.city.surfaceY(P.pos.x, P.pos.z) : 0) : 0;
    var floorY = groundY + 0.12;

    if (P.pos.y < floorY) {
      P.pos.y = floorY;
      if (p1.vy < -4.0 && GAME.audio && GAME.audio.playFootstep) {
        GAME.audio.playFootstep();
      }
      p1.vy = 0;
    }

    if (P.pos.y > 160.0) {
      P.pos.y = 160.0;
      p1.vy = 0;
    }

    if (GAME.city && GAME.city.clampInsideAirspace) {
      GAME.city.clampInsideAirspace(P.pos);
    }

    // 5. Mesh Positioning & Helicopter Tilts (Pitch & Bank Roll)
    P.mesh.position.copy(P.pos);
    P.mesh.rotation.y = P.heading;

    var targetPitch = (p1.speed / maxSpeed) * 0.32;
    p1.pitch = U.damp(p1.pitch || 0, targetPitch, 4.5, dt);
    P.mesh.rotation.x = p1.pitch;

    var targetRoll = -yaw * 0.24;
    p1.roll = U.damp(p1.roll || 0, targetRoll, 4.5, dt);
    P.mesh.rotation.z = p1.roll;

    // 6. Thruster Flames & Audio FX
    var thrustIntensity = Math.max(0.15, Math.abs(up) * 0.85 + (Math.abs(p1.speed) / maxSpeed) * 0.7);
    if (boost) thrustIntensity = 1.35;

    var flameScaleY = thrustIntensity * (0.8 + Math.random() * 0.4);
    var flameScaleXZ = 0.6 + thrustIntensity * 0.45;

    if (p1.flameL && p1.flameR) {
      p1.flameL.scale.set(flameScaleXZ, flameScaleY, flameScaleXZ);
      p1.flameR.scale.set(flameScaleXZ, flameScaleY, flameScaleXZ);
    }

    updateThrusterAudio(thrustIntensity);

    // 7. Unequip
    var equipDown = GAME.key('KeyF') || (pad && pad.btnY) || (touch.active && touch.enter);
    var equipJustPressed = equipDown && !lastEquipPressP1;
    lastEquipPressP1 = equipDown;

    if (equipJustPressed) {
      unequipP1();
    }
  }

  // =========================================================================
  // FLIGHT LOGIC: PLAYER 2 (CO-OP HELICOPTER FLIGHT)
  // =========================================================================
  function updateCoopP2(dt) {
    var coop = GAME.coop;
    if (!coop || !coop.p2 || !p2.active) return;
    var P2 = coop.p2;

    var pad2 = coop.getPad2 ? coop.getPad2() : null;

    var up = 0;
    var fwd = 0;
    var yaw = 0;

    // Gamepad 2
    if (pad2) {
      up += (pad2.rt || 0) - (pad2.lt || 0);
      fwd += -pad2.ly || 0;
      yaw += -pad2.lx || 0;
    }

    // Keyboard P2 secondary keys
    if (GAME.key('KeyI')) up += 1;
    if (GAME.key('KeyK')) up -= 1;
    if (GAME.key('ArrowUp')) fwd += 1;
    if (GAME.key('ArrowDown')) fwd -= 1;
    if (GAME.key('ArrowLeft') || GAME.key('KeyJ')) yaw += 1;
    if (GAME.key('ArrowRight') || GAME.key('KeyL')) yaw -= 1;

    P2.yaw = (P2.yaw || 0) + yaw * 2.2 * dt;

    p2.speed = U.damp(p2.speed || 0, fwd * MAX_HORIZ_SPEED, 2.0, dt);

    var nx = P2.pos.x + Math.sin(P2.yaw) * p2.speed * dt;
    var nz = P2.pos.z + Math.cos(P2.yaw) * p2.speed * dt;

    if (GAME.city && GAME.city.surfaceY) {
      var surfY = GAME.city.surfaceY(nx, nz);
      if (P2.pos.y < surfY - 0.6) {
        nx = P2.pos.x;
        nz = P2.pos.z;
        p2.speed *= 0.25;
      }
    }

    P2.pos.x = nx;
    P2.pos.z = nz;

    var targetVy = 0;
    if (up > 0) targetVy = MAX_CLIMB_SPEED * up;
    else if (up < 0) targetVy = MAX_SINK_SPEED * -up;
    else {
      p2.flameTime += dt * 3.0;
      targetVy = Math.sin(p2.flameTime) * 0.14;
    }

    p2.vy = U.damp(p2.vy || 0, targetVy, 2.8, dt);
    P2.pos.y += p2.vy * dt;

    var groundY = GAME.city ? (GAME.city.surfaceY ? GAME.city.surfaceY(P2.pos.x, P2.pos.z) : 0) : 0;
    if (P2.pos.y < groundY + 0.12) {
      P2.pos.y = groundY + 0.12;
      p2.vy = 0;
    }

    if (P2.mesh) {
      P2.mesh.position.copy(P2.pos);
      P2.mesh.rotation.y = P2.yaw;
      var targetPitch = (p2.speed / MAX_HORIZ_SPEED) * 0.32;
      p2.pitch = U.damp(p2.pitch || 0, targetPitch, 4.5, dt);
      P2.mesh.rotation.x = p2.pitch;
      var targetRoll = -yaw * 0.24;
      p2.roll = U.damp(p2.roll || 0, targetRoll, 4.5, dt);
      P2.mesh.rotation.z = p2.roll;
    }

    var thrustIntensity = Math.max(0.15, Math.abs(up) * 0.85 + (Math.abs(p2.speed) / MAX_HORIZ_SPEED) * 0.7);
    var flameScaleY = thrustIntensity * (0.8 + Math.random() * 0.4);
    var flameScaleXZ = 0.6 + thrustIntensity * 0.45;

    if (p2.flameL && p2.flameR) {
      p2.flameL.scale.set(flameScaleXZ, flameScaleY, flameScaleXZ);
      p2.flameR.scale.set(flameScaleXZ, flameScaleY, flameScaleXZ);
    }

    var p2Equip = (pad2 && pad2.btnY) || GAME.key('KeyO');
    var p2JustPressed = p2Equip && !lastEquipPressP2;
    lastEquipPressP2 = p2Equip;
    if (p2JustPressed) {
      unequipP2();
    }
  }

  // =========================================================================
  // MAIN UPDATE LOOP (PEDESTALS, FX, INTERACTION)
  // =========================================================================
  function update(dt) {
    // 1. Animate Pedestals & Rotating Jetpack Displays
    var t = Date.now() * 0.002;
    pedestals.forEach(function (ped) {
      if (ped.displayMesh) {
        ped.displayMesh.rotation.y += dt * 1.8;
        ped.displayMesh.position.y = 1.30 + Math.sin(t) * 0.12;
      }
      if (ped.holoRing) {
        ped.holoRing.rotation.z += dt * 2.2;
      }
      if (ped.beacon) {
        ped.beacon.rotation.y += dt * 1.2;
      }
    });

    var P = GAME.player;
    if (!P || !P.pos) return;

    // 2. Check Pedestal Proximity for Equip
    if (!p1.active && !P.inCar && (P.exitGraceT || 0) <= 0) {
      pedestals.forEach(function (ped) {
        var dist = Math.hypot(P.pos.x - ped.x, P.pos.z - ped.z);
        var hDiff = Math.abs(P.pos.y - ped.y);

        if (dist < 3.8 && hDiff < 3.8) {
          if (GAME.hud && GAME.hud.enterHint) {
            GAME.hud.enterHint('🚀 Tekan [F] / [Y] Pakai Jetpack HAP');
          }
          var equipDown = GAME.key('KeyF') || (GAME.pad && GAME.pad.btnY) || (GAME.input && GAME.input.touch && GAME.input.touch.enter);
          var equipJustPressed = equipDown && !lastEquipPressP1;
          lastEquipPressP1 = equipDown;

          if (equipJustPressed) {
            equipP1();
          }
        }
      });
    }

    // 3. Check Co-Op Player 2 Proximity
    var coop = GAME.coop;
    if (coop && coop.active && coop.p2 && !p2.active) {
      var P2 = coop.p2;
      pedestals.forEach(function (ped) {
        var dist2 = Math.hypot(P2.pos.x - ped.x, P2.pos.z - ped.z);
        var hDiff2 = Math.abs(P2.pos.y - ped.y);
        if (dist2 < 3.8 && hDiff2 < 3.8) {
          var pad2 = coop.getPad2 ? coop.getPad2() : null;
          var p2Equip = (pad2 && pad2.btnY) || GAME.key('KeyO');
          var p2JustPressed = p2Equip && !lastEquipPressP2;
          lastEquipPressP2 = p2Equip;
          if (p2JustPressed) {
            equipP2();
          }
        }
      });
    }

    // 4. Update Co-Op Player 2 Flight if active
    if (p2.active) {
      updateCoopP2(dt);
    }
  }

  return {
    init: init,
    update: update,
    updatePlayer: updatePlayer,
    setupRooftopLaunchpads: setupRooftopLaunchpads,
    equipP1: equipP1,
    unequipP1: unequipP1,
    equipP2: equipP2,
    unequipP2: unequipP2,
    isActiveP1: function () { return p1.active; },
    isActiveP2: function () { return p2.active; },
    getPedestals: function () { return pedestals; }
  };
})();
