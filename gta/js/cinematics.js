/**
 * HAP PIZZA - Cinematic Camera & Cutscene Engine
 * - Smooth spline / smoothstep camera transitions (drone sweeps, flyovers, orbits, dollies).
 * - Letterbox black bars with gold neon trim and cinematic GTA-style title cards.
 * - Comprehensive cutscenes for Easter Eggs:
 *   1. "istana_madura_entrance": Grand reveal of Istana Adonan Koki Cilik on Madura cliff.
 *   2. "koki_cilik_altar": Sanctum Altar, Golden Imperial Oven & Koki Cilik dough show.
 *   3. "admin_milan_penthouse": Downtown Wagir 72m skyscraper rooftop & telemetry array.
 *   4. "turbo_sultan_pier": Secret Pizza Boy Turbo Sultan parked at Cove Pier.
 * - Non-destructive: instantly skippable with Space / Enter / Escape / Gamepad A / Touch.
 */
GAME.cinematics = (function () {
  var isPlaying = false;
  var currentSequence = null;
  var shotIndex = 0;
  var shotTimer = 0;
  var onCompleteCallback = null;

  var topBarEl = null;
  var bottomBarEl = null;
  var titleCardEl = null;
  var skipPromptEl = null;

  var camStart = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 45 };
  var camTarget = { x: 0, y: 0, z: 0, lx: 0, ly: 0, lz: 0, fov: 45 };
  var currentLook = new THREE.Vector3();

  // Registry of Predefined Cinematic Sequences
  var SEQUENCES = {};

  function init() {
    createCinematicDOM();
    registerEasterEggSequences();

    // Tap anywhere on screen to skip cinematic on mobile
    window.addEventListener('touchstart', function (e) {
      if (isPlaying) {
        if (e.target && e.target.id === 'cine-skip-btn') return;
        e.preventDefault();
        skip();
      }
    }, { passive: false });
  }

  // =========================================================================
  // DOM CREATION: LETTERBOX BARS & TITLE CARDS
  // =========================================================================
  function createCinematicDOM() {
    if (document.getElementById('cine-top-bar')) return;

    // 1. Top Letterbox Bar
    topBarEl = document.createElement('div');
    topBarEl.id = 'cine-top-bar';
    topBarEl.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:68px;background:#05070c;' +
      'border-bottom:2px solid rgba(255,213,79,0.35);z-index:9990;' +
      'transform:translateY(-100%);transition:transform 0.45s cubic-bezier(0.16,1,0.3,1);' +
      'pointer-events:none;box-shadow:0 8px 32px rgba(0,0,0,0.85);';
    document.body.appendChild(topBarEl);

    // 2. Bottom Letterbox Bar
    bottomBarEl = document.createElement('div');
    bottomBarEl.id = 'cine-bottom-bar';
    bottomBarEl.style.cssText =
      'position:fixed;bottom:0;left:0;width:100%;height:68px;background:#05070c;' +
      'border-top:2px solid rgba(255,213,79,0.35);z-index:9990;' +
      'transform:translateY(100%);transition:transform 0.45s cubic-bezier(0.16,1,0.3,1);' +
      'box-shadow:0 -8px 32px rgba(0,0,0,0.85);display:flex;align-items:center;' +
      'justify-content:flex-end;padding:0 28px;box-sizing:border-box;';
    document.body.appendChild(bottomBarEl);

    // Skip Button in Bottom Bar
    skipPromptEl = document.createElement('button');
    skipPromptEl.id = 'cine-skip-btn';
    skipPromptEl.innerHTML = 'LEWATKAN [SPACE / ENTER / A] ⏭';
    skipPromptEl.style.cssText =
      'background:rgba(255,213,79,0.18);color:#ffd54f;border:1.5px solid #ffd54f;' +
      'padding:8px 18px;border-radius:20px;font-family:"Arial Black",sans-serif;' +
      'font-size:12px;letter-spacing:1px;cursor:pointer;transition:all 0.2s;' +
      'outline:none;';
    skipPromptEl.onpointerover = function () { this.style.background = '#ffd54f'; this.style.color = '#111'; };
    skipPromptEl.onpointerout = function () { this.style.background = 'rgba(255,213,79,0.18)'; this.style.color = '#ffd54f'; };
    skipPromptEl.onclick = function (e) { e.stopPropagation(); skip(); };
    bottomBarEl.appendChild(skipPromptEl);

    // 3. Cinematic Lower-Third Title Card
    titleCardEl = document.createElement('div');
    titleCardEl.id = 'cine-title-card';
    titleCardEl.style.cssText =
      'position:fixed;bottom:85px;left:40px;z-index:9995;pointer-events:none;' +
      'opacity:0;transform:translateY(20px);transition:all 0.5s cubic-bezier(0.16,1,0.3,1);' +
      'font-family:"Arial Black",sans-serif;max-width:85%;text-shadow:0 2px 12px rgba(0,0,0,0.9);';
    document.body.appendChild(titleCardEl);
  }

  function showTitleCard(tag, title, subtitle) {
    if (!titleCardEl) return;
    if (!title) {
      titleCardEl.style.opacity = '0';
      titleCardEl.style.transform = 'translateY(20px)';
      return;
    }

    titleCardEl.innerHTML =
      '<div style="display:inline-block;background:rgba(0,229,255,0.22);color:#00e5ff;' +
      'padding:4px 10px;border-radius:4px;font-size:11px;letter-spacing:1.5px;' +
      'margin-bottom:6px;border:1px solid rgba(0,229,255,0.5);text-transform:uppercase;">' + (tag || 'SINEMATIK') + '</div>' +
      '<div style="font-size:26px;color:#ffd54f;letter-spacing:1px;line-height:1.15;text-transform:uppercase;">' + title + '</div>' +
      '<div style="font-size:13px;color:#eceff1;letter-spacing:1.5px;margin-top:4px;font-family:sans-serif;font-weight:bold;text-transform:uppercase;">' + (subtitle || '') + '</div>';

    titleCardEl.style.opacity = '1';
    titleCardEl.style.transform = 'translateY(0)';
  }

  function hideTitleCard() {
    if (!titleCardEl) return;
    titleCardEl.style.opacity = '0';
    titleCardEl.style.transform = 'translateY(20px)';
  }

  // =========================================================================
  // REGISTER EASTER EGG SEQUENCES
  // =========================================================================
  function registerEasterEggSequences() {
    // 1. ISTANA ADONAN KOKI CILIK (OUTDOOR FACADE & MADURA CLIFFS)
    SEQUENCES['istana_madura_entrance'] = [
      {
        duration: 3.6,
        tag: '✦ EASTER EGG PULAU MADURA ✦',
        title: 'ISTANA ADONAN KOKI CILIK',
        subtitle: 'PUSAT KERAJAAN RAHASIA FORMULA HAP PIZZA',
        from: { x: 1195, y: 16.0, z: -18, lx: 1132, ly: 22.0, lz: -71, fov: 50 },
        to:   { x: 1162, y: 26.0, z: -42, lx: 1132, ly: 24.0, lz: -71, fov: 45 },
        sound: 'win'
      },
      {
        duration: 3.8,
        tag: '✦ KEMEGAHAN ARSITEKTUR ✦',
        title: 'PATUNG PIZZA EMAS RAKSASA',
        subtitle: 'KOLOM MARMER ROMAWI & SKYDECK ROOFTOP',
        from: { x: 1106, y: 38.0, z: -40, lx: 1132, ly: 34.0, lz: -71, fov: 46 },
        to:   { x: 1150, y: 34.0, z: -55, lx: 1132, ly: 33.0, lz: -71, fov: 42 }
      },
      {
        duration: 3.2,
        tag: '✦ GERBANG PORTAL SULTAN ✦',
        title: 'PORTAL MASUK INDOOR 3 LANTAI',
        subtitle: 'INJAK LINGKARAN KUNING UNTUK MENJELAJAHI LAB & ALTAR',
        from: { x: 1132, y: 16.5, z: -44, lx: 1132, ly: 13.5, lz: -58, fov: 44 },
        to:   { x: 1132, y: 13.8, z: -48, lx: 1132, ly: 13.0, lz: -58, fov: 40 }
      }
    ];

    // 2. SANCTUM ALTAR KOKI CILIK (INDOOR LANTAI 3)
    SEQUENCES['koki_cilik_altar'] = [
      {
        duration: 3.5,
        tag: '✦ SANCTUM BALAIRUNG UTAMA ✦',
        title: 'BALAIRUNG ALTAR KAISAR',
        subtitle: 'LANTAI 3 · JANTUNG PRODUKSI ADONAN SULTAN',
        from: { x: -4500, y: 15.6, z: 18.0, lx: -4500, ly: 16.2, lz: -2.0, fov: 48 },
        to:   { x: -4500, y: 15.8, z: 9.5,  lx: -4500, ly: 16.2, lz: -2.0, fov: 42 },
        sound: 'win'
      },
      {
        duration: 3.6,
        tag: '✦ PUSAT ENERGI ADONAN ✦',
        title: 'OVEN EMAS KAISAR RAKSASA',
        subtitle: 'MEMASAK DENGAN BARA KAYU GAHARU & SUHU IDEAL',
        from: { x: -4506, y: 15.5, z: 2.0,  lx: -4500, ly: 18.0, lz: -5.0, fov: 46 },
        to:   { x: -4496, y: 18.2, z: -1.0, lx: -4500, ly: 18.5, lz: -5.0, fov: 40 }
      },
      {
        duration: 4.0,
        tag: '✦ SANG MAESTRO ADONAN ✦',
        title: 'KOKI CILIK',
        subtitle: 'ANUGERAH PIZZA HAP SULTAN (FULL HP, ARMOR & SPRINT 90S)',
        from: { x: -4498.2, y: 15.6, z: 3.8, lx: -4500, ly: 15.2, lz: 1.5, fov: 42 },
        to:   { x: -4501.8, y: 15.8, z: 4.2, lx: -4500, ly: 15.2, lz: 1.5, fov: 38 }
      }
    ];

    // 3. ADMIN MILAN ROOFTOP STATION (WAGIR DOWNTOWN 72M)
    SEQUENCES['admin_milan_penthouse'] = [
      {
        duration: 3.8,
        tag: '✦ PENCAKAR LANGIT WAGIR 72M ✦',
        title: 'PUSAT KONTROL UTAMA HAP',
        subtitle: 'PENTHOUSE PUNCAK GEDUNG TERTINGGI KOTA UTAMA',
        from: { x: -22, y: 94, z: -176, lx: 4, ly: 74, lz: -196, fov: 50 },
        to:   { x: 18,  y: 84, z: -172, lx: 4, ly: 73, lz: -196, fov: 44 },
        sound: 'win'
      },
      {
        duration: 3.4,
        tag: '✦ TELEMETRI & SURVEILLANCE ✦',
        title: 'ARRAY SATELIT KOTA',
        subtitle: 'MEMANTAU KONTROL PESANAN PIZZA WAGIR & SELURUH MADURA',
        from: { x: 12, y: 78, z: -192, lx: 4, ly: 74, lz: -196, fov: 45 },
        to:   { x: 7,  y: 75, z: -193, lx: 4, ly: 73.5, lz: -196, fov: 40 }
      },
      {
        duration: 3.8,
        tag: '✦ INTELIJEN HAP PIZZA ✦',
        title: 'ADMIN MILAN',
        subtitle: 'BICARA UNTUK MENGAMBIL BONUS OPERASIONAL CASH $2,500',
        from: { x: 4.0, y: 74.2, z: -193.8, lx: 4.0, ly: 73.4, lz: -196.2, fov: 42 },
        to:   { x: 4.8, y: 73.8, z: -194.6, lx: 4.0, ly: 73.4, lz: -196.2, fov: 38 }
      }
    ];

    // 4. PIZZA BOY TURBO SULTAN (DERMAGA TELUK MADURA)
    SEQUENCES['turbo_sultan_pier'] = [
      {
        duration: 3.5,
        tag: '✦ KENDARAAN RAHASIA SULTAN ✦',
        title: 'DERMAGA TELUK MADURA',
        subtitle: 'LOKASI TERSEMBUNYI KENDARAAN TUNING SPESIAL HAP',
        from: { x: 1388, y: 4.8, z: 24, lx: 1376.7, ly: 2.2, lz: 10.5, fov: 46 },
        to:   { x: 1381, y: 3.2, z: 16, lx: 1376.7, ly: 2.0, lz: 10.5, fov: 42 },
        sound: 'win'
      },
      {
        duration: 3.8,
        tag: '✦ TOP SPEED 62 M/S & AKSELERASI TURBO ✦',
        title: 'PIZZA BOY TURBO SULTAN',
        subtitle: 'KNALPOT KROM RACING & MESIN 200CC TUNING KHUSUS',
        from: { x: 1374.5, y: 2.4, z: 8.8,  lx: 1376.7, ly: 1.8, lz: 10.5, fov: 40 },
        to:   { x: 1378.8, y: 2.6, z: 8.4,  lx: 1376.7, ly: 1.8, lz: 10.5, fov: 36 }
      }
    ];

    // 5. MISI UTAMA BABAK 1: HOT PIZZA RUSH (SITIREJO)
    SEQUENCES['mission_hot_pizza_rush'] = [
      {
        duration: 3.6,
        tag: '✦ MISI UTAMA BABAK 1 ✦',
        title: 'HOT PIZZA RUSH',
        subtitle: 'PANGKALAN UTAMA SITIREJO · WAGIR (BASE JOHAN)',
        from: { x: -342, y: 3.5, z: -346, lx: -350, ly: 1.2, lz: -354, fov: 48 },
        to:   { x: -356, y: 2.2, z: -350, lx: -350, ly: 1.1, lz: -354, fov: 44 },
        sound: 'win'
      },
      {
        duration: 3.8,
        tag: '✦ ORDERAN DARURAT 4 TITIK ✦',
        title: 'PIZZA HANGAT MENGEPUL',
        subtitle: 'SELESAIKAN SETIAP TITIK SEBELUM SUHU DINGIN & WAKTU HABIS',
        from: { x: -353.0, y: 1.5, z: -358.0, lx: -350, ly: 1.1, lz: -354, fov: 40 },
        to:   { x: -348.0, y: 1.8, z: -350.0, lx: -350, ly: 1.1, lz: -354, fov: 36 }
      },
      {
        duration: 3.4,
        tag: '✦ SIAP MELUNCUR ✦',
        title: 'GASPOL LAWAN STOPWATCH',
        subtitle: 'KONTROL: GAS DENGAN [W] / [ATAS] / STIK · IKUTI RADAR KUNING',
        from: { x: -350, y: 2.4, z: -360, lx: -350, ly: 1.2, lz: -320, fov: 45 },
        to:   { x: -350, y: 3.0, z: -364, lx: -350, ly: 1.1, lz: -300, fov: 48 }
      }
    ];

    // 6. EKSPLORASI MARITIM & PESISIR PANTAI (BEACH DISCOVERY)
    SEQUENCES['beach_discovery'] = [
      {
        duration: 4.0,
        tag: '✦ EKSPLORASI MARITIM SELAT MADURA ✦',
        title: 'PESISIR PANTAI & LAUT LEPAS',
        subtitle: 'PERAIRAN BEBAS TERBUKA PENUH MISTERI & PETUALANGAN MARITIM',
        from: { x: 335, y: 19.0, z: -35, lx: 450, ly: 2.0, lz: -25, fov: 55 },
        to:   { x: 415, y: 8.5,  z: -28, lx: 530, ly: 0.5, lz: -25, fov: 48 },
        sound: 'win'
      },
      {
        duration: 3.8,
        tag: '✦ KENDARAAN AIR & ARMADA PERAHU ✦',
        title: 'SPEEDBOAT & JETSKI MARINA',
        subtitle: 'NAIKI DENGAN [F / Y] DI DERMAGA · PACU KECEPATAN TINGGI SEBERANGI SELAT',
        from: { x: 445, y: 6.2, z: -175, lx: 472, ly: 0.8, lz: -150, fov: 46 },
        to:   { x: 490, y: 3.5, z: -130, lx: 472, ly: 0.6, lz: -150, fov: 40 }
      },
      {
        duration: 3.6,
        tag: '✦ SISTEM MEMANCING REALISTIS ✦',
        title: 'GTA VI PRO ANGLER (MEMANCING)',
        subtitle: 'TEKAN [E / Y] DI TEPI AIR / PERAHU · 11 SPESIES IKAN LAUT & REWARD TUNAI',
        from: { x: 415, y: 3.4, z: 20, lx: 442, ly: 0.4, lz: 35, fov: 44 },
        to:   { x: 432, y: 1.8, z: 30, lx: 446, ly: -0.2, lz: 42, fov: 38 }
      },
      {
        duration: 4.4,
        tag: '✦ PETUALANGAN SELAM 3D & HARTA KARUN ✦',
        title: 'MENYELAM BEBAS & KACAMATA SELAM POV',
        subtitle: 'AMBIL O2 DI KONTAINER DERMAGA · SELAM [SHIFT] · KACAMATA 1ST PERSON [V / R3]',
        from: { x: 460, y: 4.4, z: -10,  lx: 472, ly: 1.2, lz: -22, fov: 48 },
        to:   { x: 474, y: 1.2, z: -25, lx: 520, ly: -8.0, lz: -55, fov: 42 }
      }
    ];
  }

  // =========================================================================
  // PLAYBACK CONTROL
  // =========================================================================
  function play(sequenceId, onComplete) {
    var seq = SEQUENCES[sequenceId];
    if (!seq || !seq.length) return false;
    return playSequence(seq, onComplete);
  }

  function playSequence(seq, onComplete) {
    if (isPlaying) skip();

    isPlaying = true;
    currentSequence = seq;
    shotIndex = 0;
    shotTimer = 0;
    onCompleteCallback = onComplete || null;

    // Slide in black letterbox bars
    if (topBarEl) topBarEl.style.transform = 'translateY(0)';
    if (bottomBarEl) bottomBarEl.style.transform = 'translateY(0)';

    // Suppress regular HUD if available
    if (GAME.hud && GAME.hud.cine) GAME.hud.cine(true);

    startShot(0);
    return true;
  }

  function startShot(idx) {
    if (!currentSequence || idx >= currentSequence.length) {
      finish();
      return;
    }

    shotIndex = idx;
    shotTimer = 0;
    var shot = currentSequence[idx];

    camStart = shot.from;
    camTarget = shot.to;

    var cam = GAME.cameraObj;
    if (cam) {
      cam.position.set(camStart.x, camStart.y, camStart.z);
      currentLook.set(camStart.lx, camStart.ly, camStart.lz);
      cam.lookAt(currentLook);
      cam.fov = camStart.fov || 45;
      cam.updateProjectionMatrix();
    }

    showTitleCard(shot.tag, shot.title, shot.subtitle);

    if (shot.sound && GAME.audio) {
      if (GAME.audio.sting) GAME.audio.sting(shot.sound);
      else if (GAME.audio.pickup) GAME.audio.pickup();
    }
  }

  function skip() {
    if (!isPlaying) return;
    finish();
  }

  function finish() {
    isPlaying = false;
    currentSequence = null;

    hideTitleCard();

    // Slide out black letterbox bars
    if (topBarEl) topBarEl.style.transform = 'translateY(-100%)';
    if (bottomBarEl) bottomBarEl.style.transform = 'translateY(100%)';

    if (GAME.hud && GAME.hud.cine) GAME.hud.cine(false);
    if (GAME.hud && GAME.hud.fadeSet) GAME.hud.fadeSet(0);

    // Reset camera projection to default
    var cam = GAME.cameraObj;
    if (cam) {
      cam.fov = 45;
      cam.updateProjectionMatrix();
    }

    if (GAME.player && GAME.player.inCar && GAME.player.car && GAME.cam) {
      GAME.cam.yaw = GAME.player.car.heading;
      GAME.cam.freeT = 0;
    }

    if (onCompleteCallback) {
      var cb = onCompleteCallback;
      onCompleteCallback = null;
      cb();
    }
  }

  // =========================================================================
  // UPDATE LOOP (SMOOTHSTEP CAMERA INTERPOLATION)
  // =========================================================================
  function update(dt) {
    if (!isPlaying || !currentSequence) return;

    // Gamepad quick skip for cutscenes
    if (GAME.pad && GAME.pad.on) {
      if (GAME.pad.btnA || GAME.pad.btnB || GAME.pad.btnX || GAME.pad.btnY || (GAME.pad.sent && GAME.pad.sent[9])) {
        skip();
        return;
      }
    }

    var shot = currentSequence[shotIndex];
    if (!shot) {
      finish();
      return;
    }

    shotTimer += dt;
    var duration = shot.duration || 3.5;
    var rawT = Math.min(1.0, shotTimer / duration);

    // Smoothstep Hermite Curve: 3t^2 - 2t^3
    var t = rawT * rawT * (3.0 - 2.0 * rawT);

    var cam = GAME.cameraObj;
    if (cam) {
      // Interpolate Camera Position
      var cx = camStart.x + (camTarget.x - camStart.x) * t;
      var cy = camStart.y + (camTarget.y - camStart.y) * t;
      var cz = camStart.z + (camTarget.z - camStart.z) * t;
      cam.position.set(cx, cy, cz);

      // Interpolate LookAt Target
      var lx = camStart.lx + (camTarget.lx - camStart.lx) * t;
      var ly = camStart.ly + (camTarget.ly - camStart.ly) * t;
      var lz = camStart.lz + (camTarget.lz - camStart.lz) * t;
      currentLook.set(lx, ly, lz);
      cam.lookAt(currentLook);

      // Interpolate FOV
      var startFov = camStart.fov || 45;
      var targetFov = camTarget.fov || 45;
      var curFov = startFov + (targetFov - startFov) * t;
      if (Math.abs(cam.fov - curFov) > 0.05) {
        cam.fov = curFov;
        cam.updateProjectionMatrix();
      }
    }

    // Check for Skip Input (Space, Enter, Escape, Gamepad A/B)
    var skipPressed = (GAME.key && (GAME.key('Space') || GAME.key('Enter') || GAME.key('Escape'))) ||
      (GAME.pad && (GAME.pad.btnA || GAME.pad.btnB || GAME.pad.btnX));

    if (skipPressed) {
      skip();
      return;
    }

    // Advance to Next Shot when current shot completes
    if (shotTimer >= duration) {
      startShot(shotIndex + 1);
    }
  }

  function playPizzaDeliveryShift(car, onComplete) {
    if (!car || !car.pos) {
      if (onComplete) onComplete();
      return false;
    }
    var cx = car.pos.x, cy = car.pos.y, cz = car.pos.z;
    var h = car.heading || 0;
    var fx = Math.sin(h), fz = Math.cos(h);
    var rx = Math.cos(h), rz = -Math.sin(h);

    var seq = [
      {
        duration: 3.4,
        tag: '✦ SHIFT RESMI HAP PIZZA ✦',
        title: 'HAP PIZZA DELIVERY',
        subtitle: 'TOPI KOKI RESMI DIPASANG · BOX TERISI PIZZA HANGAT BERASAP',
        from: {
          x: cx - fx * 3.6 + rx * 2.4,
          y: cy + 1.25,
          z: cz - fz * 3.6 + rz * 2.4,
          lx: cx - fx * 0.6,
          ly: cy + 0.9,
          lz: cz - fz * 0.6,
          fov: 46
        },
        to: {
          x: cx - fx * 2.0 - rx * 1.8,
          y: cy + 1.55,
          z: cz - fz * 2.0 - rz * 1.8,
          lx: cx - fx * 0.4,
          ly: cy + 0.95,
          lz: cz - fz * 0.4,
          fov: 38
        },
        sound: 'win'
      },
      {
        duration: 3.4,
        tag: '✦ TARGET PENGANTARAN ✦',
        title: 'ANTAR SEBELUM DINGIN',
        subtitle: 'TEMUKAN KONSUMEN DI RADAR · BONUS TIPS UNTUK PENGANTARAN MULUS!',
        from: {
          x: cx + fx * 2.8 + rx * 0.8,
          y: cy + 0.55,
          z: cz + fz * 2.8 + rz * 0.8,
          lx: cx,
          ly: cy + 1.25,
          lz: cz,
          fov: 40
        },
        to: {
          x: cx + fx * 1.4 - rx * 1.6,
          y: cy + 2.2,
          z: cz + fz * 1.4 - rz * 1.6,
          lx: cx + fx * 30.0,
          ly: cy + 1.5,
          lz: cz + fz * 30.0,
          fov: 48
        }
      }
    ];

    return playSequence(seq, onComplete);
  }

  return {
    init: init,
    update: update,
    play: play,
    playSequence: playSequence,
    playPizzaDeliveryShift: playPizzaDeliveryShift,
    skip: skip,
    isPlaying: function () { return isPlaying; },
    getSequences: function () { return SEQUENCES; }
  };
})();
