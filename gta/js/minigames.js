// Minigames & 1v1 Local Duels Engine (Johan vs Lusi)
// 1. Wagir Grand Prix (1v1 Street Race)
// 2. Wagir Rooftop Brawl (Skyscraper 1v1 Boxing Duel)

GAME.minigames = (function () {
  var mode = null; // 'grandprix' | 'brawl' | null
  var state = 'idle'; // 'idle' | 'countdown' | 'active' | 'finished'
  var timer = 0;
  var countdown = 3;
  var modalEl = null;
  var hudEl = null;

  // --- GRAND PRIX STATE ---
  // Solid city grid roads R = [-450, -350, -250, -150, -50, 50, 150, 250, 350]
  var raceCheckpoints = [
    { x: 350, y: 0.5, z: 20, r: 12 },    // CP 0: Start Line (Costa Rosa Boulevard)
    { x: 350, y: 0.5, z: 150, r: 12 },   // CP 1: Costa Rosa South Straight
    { x: 350, y: 0.5, z: 250, r: 12 },   // CP 2: South Junction Turn
    { x: 250, y: 0.5, z: 250, r: 12 },   // CP 3: Neon Avenue Crossing
    { x: 150, y: 0.5, z: 250, r: 12 },   // CP 4: Palm Avenue South
    { x: 150, y: 0.5, z: 50, r: 12 },    // CP 5: Palm Avenue Mid-point
    { x: 150, y: 0.5, z: -150, r: 12 },  // CP 6: North Canal Turn
    { x: 250, y: 0.5, z: -150, r: 12 },  // CP 7: Canal East Highway
    { x: 350, y: 0.5, z: -150, r: 12 },  // CP 8: Turn South back to Boulevard
    { x: 350, y: 0.5, z: -10, r: 14 }    // CP 9: HAP Pizza Plaza Finish Line!
  ];
  var p1CP = 0, p2CP = 0;
  var p1Car = null, p2Car = null;
  var p1Nitro = 1, p2Nitro = 1;
  var p1NitroTimer = 0, p2NitroTimer = 0;
  var p1FinishTime = 0, p2FinishTime = 0;
  var cpMeshes = [];

  // --- BRAWL (ROOFTOP SKYSCRAPER ARENA) STATE ---
  var brawlRound = 1;
  var p1Wins = 0, p2Wins = 0;
  var ringMeshes = [];
  // Center of Helipad Skyscraper Tower Rooftop (x: 0, y: 72.06, z: -200)
  var ringCenter = { x: 0, y: 72.06, z: -200 };
  var ringBounds = { minX: -5.4, maxX: 5.4, minZ: -205.4, maxZ: -194.6 };

  function init() {
    createHUD();
    createMenuUI();
  }

  function createHUD() {
    if (document.getElementById('minigame-hud')) return;

    hudEl = document.createElement('div');
    hudEl.id = 'minigame-hud';
    hudEl.style.cssText =
      'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:96;' +
      'display:none;background:rgba(8,5,16,0.92);border:2px solid #ffe14f;border-radius:12px;' +
      'padding:8px 24px;color:#fff;font-family:sans-serif;box-shadow:0 0 20px rgba(255,225,79,0.5);' +
      'text-align:center;min-width:320px;user-select:none;backdrop-filter:blur(6px);';
    hudEl.innerHTML =
      '<div id="mg-title" style="font-size:14px;font-weight:900;color:#ffe14f;letter-spacing:1.5px;margin-bottom:4px;">🏁 WAGIR GRAND PRIX</div>' +
      '<div id="mg-countdown" style="font-size:32px;font-weight:900;color:#00e5ff;display:none;margin:4px 0;">3</div>' +
      '<div id="mg-info" style="font-size:12px;font-weight:bold;color:#cfd8dc;display:flex;justify-content:space-around;gap:16px;">' +
        '<span>P1 (JOHAN): <b id="mg-p1-stat" style="color:#00e676;">CP 0/10</b></span>' +
        '<span>P2 (LUSI): <b id="mg-p2-stat" style="color:#ff007f;">CP 0/10</b></span>' +
      '</div>' +
      '<div id="mg-timer" style="font-size:11px;color:#80deea;margin-top:4px;">⏱ WAKTU: 00:00.0</div>';
    document.body.appendChild(hudEl);
  }

  function createMenuUI() {
    if (document.getElementById('minigame-modal')) return;

    modalEl = document.createElement('div');
    modalEl.id = 'minigame-modal';
    modalEl.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;z-index:150;' +
      'background:rgba(6,3,12,0.85);backdrop-filter:blur(8px);display:none;' +
      'justify-content:center;align-items:center;font-family:sans-serif;user-select:none;';
    modalEl.innerHTML =
      '<div style="background:rgba(18,12,32,0.96);border:2px solid #00e5ff;border-radius:16px;padding:24px 32px;max-width:440px;width:90%;box-shadow:0 0 35px rgba(0,229,255,0.45);text-align:center;">' +
        '<div style="font-size:20px;font-weight:900;color:#00e5ff;letter-spacing:2px;margin-bottom:8px;">🏆 MODE MINIGAME & DUEL 1v1</div>' +
        '<div style="font-size:12px;color:#b0bec5;margin-bottom:20px;">Tanding seru Johan vs Lusi untuk hadiah kas Wagir City!</div>' +
        '<button id="btn-mg-gp" style="width:100%;padding:12px;margin-bottom:12px;background:linear-gradient(90deg,#00b0ff,#00e5ff);border:none;border-radius:8px;color:#050510;font-weight:900;font-size:14px;cursor:pointer;letter-spacing:1px;box-shadow:0 4px 14px rgba(0,229,255,0.4);transition:all 0.2s;">🏁 WAGIR GRAND PRIX (Balapan Mobil 1v1)</button>' +
        '<button id="btn-mg-brawl" style="width:100%;padding:12px;margin-bottom:12px;background:linear-gradient(90deg,#ff007f,#ff5252);border:none;border-radius:8px;color:#fff;font-weight:900;font-size:14px;cursor:pointer;letter-spacing:1px;box-shadow:0 4px 14px rgba(255,0,127,0.4);transition:all 0.2s;">🥊 ROOFTOP SKY BRAWL (Ring Tinju 1v1)</button>' +
        '<button id="btn-mg-close" style="width:100%;padding:10px;background:transparent;border:1px solid rgba(255,255,255,0.3);border-radius:8px;color:#cfd8dc;font-weight:bold;font-size:12px;cursor:pointer;margin-top:6px;">Tutup</button>' +
      '</div>';
    document.body.appendChild(modalEl);

    document.getElementById('btn-mg-gp').addEventListener('click', function () {
      closeMenu();
      startGrandPrix();
    });
    document.getElementById('btn-mg-brawl').addEventListener('click', function () {
      closeMenu();
      startBrawl();
    });
    document.getElementById('btn-mg-close').addEventListener('click', closeMenu);
  }

  function openMenu() {
    if (!modalEl) createMenuUI();
    modalEl.style.display = 'flex';
  }

  function closeMenu() {
    if (modalEl) modalEl.style.display = 'none';
  }

  function cleanCheckpointMeshes() {
    for (var i = 0; i < cpMeshes.length; i++) {
      if (cpMeshes[i].parent) cpMeshes[i].parent.remove(cpMeshes[i]);
    }
    cpMeshes = [];
  }

  function cleanRingMeshes() {
    for (var i = 0; i < ringMeshes.length; i++) {
      if (ringMeshes[i].parent) ringMeshes[i].parent.remove(ringMeshes[i]);
    }
    ringMeshes = [];
  }

  function buildRooftopRing() {
    cleanRingMeshes();
    var cx = ringCenter.x, cy = ringCenter.y, cz = ringCenter.z;
    var rw = 12, rd = 12;

    // 1. Ring Floor Mat
    var matGeo = new THREE.BoxGeometry(rw, 0.25, rd);
    var matMat = new THREE.MeshBasicMaterial({ color: 0x181822 });
    var matMesh = new THREE.Mesh(matGeo, matMat);
    matMesh.position.set(cx, cy + 0.12, cz);
    GAME.scene.add(matMesh);
    ringMeshes.push(matMesh);

    // Red / Blue Corner Canvas Squares
    var cRedGeo = new THREE.PlaneGeometry(3, 3);
    var cRedMat = new THREE.MeshBasicMaterial({ color: 0xff0055, side: THREE.DoubleSide });
    var cRed = new THREE.Mesh(cRedGeo, cRedMat);
    cRed.rotation.x = -Math.PI / 2;
    cRed.position.set(cx - rw / 2 + 1.6, cy + 0.26, cz - rd / 2 + 1.6);
    GAME.scene.add(cRed);
    ringMeshes.push(cRed);

    var cBlueGeo = new THREE.PlaneGeometry(3, 3);
    var cBlueMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide });
    var cBlue = new THREE.Mesh(cBlueGeo, cBlueMat);
    cBlue.rotation.x = -Math.PI / 2;
    cBlue.position.set(cx + rw / 2 - 1.6, cy + 0.26, cz + rd / 2 - 1.6);
    GAME.scene.add(cBlue);
    ringMeshes.push(cBlue);

    // 2. Four Corner Posts
    var corners = [
      { x: cx - rw / 2 + 0.3, z: cz - rd / 2 + 0.3, col: 0xff0055 },
      { x: cx + rw / 2 - 0.3, z: cz - rd / 2 + 0.3, col: 0xffe14f },
      { x: cx + rw / 2 - 0.3, z: cz + rd / 2 - 0.3, col: 0x00e5ff },
      { x: cx - rw / 2 + 0.3, z: cz + rd / 2 - 0.3, col: 0xffffff }
    ];

    corners.forEach(function (cp) {
      var postGeo = new THREE.CylinderGeometry(0.14, 0.14, 2.2, 8);
      var postMat = new THREE.MeshBasicMaterial({ color: cp.col });
      var post = new THREE.Mesh(postGeo, postMat);
      post.position.set(cp.x, cy + 1.25, cp.z);
      GAME.scene.add(post);
      ringMeshes.push(post);
    });

    // 3. Three Tiers of Glowing Elastic Ropes
    var ropeHeights = [0.65, 1.25, 1.85];
    ropeHeights.forEach(function (rh, idx) {
      var rCol = idx === 1 ? 0xff007f : 0x00e5ff;
      var pts = [
        new THREE.Vector3(cx - rw / 2 + 0.3, cy + rh + 0.2, cz - rd / 2 + 0.3),
        new THREE.Vector3(cx + rw / 2 - 0.3, cy + rh + 0.2, cz - rd / 2 + 0.3),
        new THREE.Vector3(cx + rw / 2 - 0.3, cy + rh + 0.2, cz + rd / 2 - 0.3),
        new THREE.Vector3(cx - rw / 2 + 0.3, cy + rh + 0.2, cz + rd / 2 - 0.3),
        new THREE.Vector3(cx - rw / 2 + 0.3, cy + rh + 0.2, cz - rd / 2 + 0.3)
      ];
      var rGeo = new THREE.BufferGeometry().setFromPoints(pts);
      var rMat = new THREE.LineBasicMaterial({ color: rCol, linewidth: 2 });
      var ropeLine = new THREE.Line(rGeo, rMat);
      GAME.scene.add(ropeLine);
      ringMeshes.push(ropeLine);
    });
  }

  // --- 1. WAGIR GRAND PRIX (1v1 STREET RACE) ---
  function startGrandPrix() {
    if (!GAME.coop || !GAME.coop.active) {
      if (GAME.hud && GAME.hud.message) GAME.hud.message('Aktifkan Player 2 (Lusi) terlebih dahulu!', 2.5);
      return;
    }

    var P1 = GAME.player, P2 = GAME.coop.p2;

    // Clear interior & swimming states
    if (P1.interior && GAME.interiors && GAME.interiors.leave) GAME.interiors.leave();
    P1.interior = null;
    P2.interior = null;
    if (GAME.stopSwim) GAME.stopSwim();

    // Clean exit old vehicles
    if (P1.inCar) GAME.exitCar(false);
    if (P2.inCar) GAME.coop.exitCarP2();

    mode = 'grandprix';
    state = 'countdown';
    timer = 0;
    countdown = 3;
    p1CP = 0;
    p2CP = 0;
    p1Nitro = 1;
    p2Nitro = 1;
    p1FinishTime = 0;
    p2FinishTime = 0;

    // Build Checkpoint Hologram Rings
    cleanCheckpointMeshes();
    for (var i = 0; i < raceCheckpoints.length; i++) {
      var cp = raceCheckpoints[i];
      var ringGeo = new THREE.TorusGeometry(3.6, 0.22, 8, 24);
      var ringMat = new THREE.MeshBasicMaterial({
        color: i === raceCheckpoints.length - 1 ? 0xff0055 : (i === 0 ? 0xffe14f : 0x00e5ff),
        transparent: true,
        opacity: 0.85
      });
      var ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(cp.x, cp.y + 2.4, cp.z);
      ring.rotation.y = Math.PI / 2;
      GAME.scene.add(ring);
      cpMeshes.push(ring);
    }

    // Spawn 2 Tuned Sports Cars (Vulture GT) Side by Side at Start Line
    var startX = 350, startZ = 20;
    var startH = Math.PI; // Heading South down Costa Rosa Blvd

    // Car 1 (Johan) - Cyan Vulture GT
    p1Car = GAME.vehicles.spawnCar('sports', startX - 2.8, startZ, startH, { color: 0x00e5ff });
    P1.inCar = true;
    P1.car = p1Car;
    P1.lastCar = p1Car;
    p1Car.occupied = 'player';
    p1Car.driver = 'p1';
    p1Car.controls = { throttle: 0, steer: 0, handbrake: true };
    P1.pos.copy(p1Car.pos);
    P1.heading = startH;
    P1.mesh.visible = true;

    // Car 2 (Lusi) - Magenta Vulture GT
    p2Car = GAME.vehicles.spawnCar('sports', startX + 2.8, startZ, startH, { color: 0xff007f });
    GAME.coop.enterCarP2(p2Car, true);
    p2Car.controls = { throttle: 0, steer: 0, handbrake: true };
    P2.pos.copy(p2Car.pos);
    P2.heading = startH;

    if (hudEl) {
      hudEl.style.display = 'block';
      document.getElementById('mg-title').textContent = '🏁 WAGIR GRAND PRIX (1v1)';
      document.getElementById('mg-countdown').style.display = 'block';
      document.getElementById('mg-countdown').textContent = '3';
      document.getElementById('mg-p1-stat').textContent = 'CP 0/' + raceCheckpoints.length;
      document.getElementById('mg-p2-stat').textContent = 'CP 0/' + raceCheckpoints.length;
    }

    if (GAME.splitscreen) GAME.splitscreen.setSplitForce(true);
    if (GAME.audio && GAME.audio.ding) GAME.audio.ding();
  }

  // --- 2. WAGIR ROOFTOP SKY BRAWL (SKYSCRAPER 1v1) ---
  function startBrawl() {
    if (!GAME.coop || !GAME.coop.active) {
      if (GAME.hud && GAME.hud.message) GAME.hud.message('Aktifkan Player 2 (Lusi) terlebih dahulu!', 2.5);
      return;
    }

    var P1 = GAME.player, P2 = GAME.coop.p2;

    // Clear interior & swimming states
    if (P1.interior && GAME.interiors && GAME.interiors.leave) GAME.interiors.leave();
    P1.interior = null;
    P2.interior = null;
    if (GAME.stopSwim) GAME.stopSwim();

    if (P1.inCar) GAME.exitCar(false);
    if (P2.inCar) GAME.coop.exitCarP2();

    mode = 'brawl';
    state = 'countdown';
    timer = 0;
    countdown = 3;
    brawlRound = 1;
    p1Wins = 0;
    p2Wins = 0;

    // Build Epic Skyscraper Rooftop Ring
    buildRooftopRing();

    // Position Johan & Lusi on Rooftop Ring Facing Each Other
    P1.pos.set(ringCenter.x - 2.8, ringCenter.y + 0.35, ringCenter.z);
    P1.heading = Math.PI / 2;
    P1.health = 100;
    P1.armor = 0;
    P1.currentWeapon = 'fist';

    P2.pos.set(ringCenter.x + 2.8, ringCenter.y + 0.35, ringCenter.z);
    P2.heading = -Math.PI / 2;
    P2.health = 100;
    P2.armor = 0;
    P2.currentWeapon = 'fist';
    GAME.coop.damageP2(-100, 'heal'); // Full heal

    if (hudEl) {
      hudEl.style.display = 'block';
      document.getElementById('mg-title').textContent = '🥊 ROOFTOP SKY BRAWL — ROUND ' + brawlRound;
      document.getElementById('mg-countdown').style.display = 'block';
      document.getElementById('mg-countdown').textContent = '3';
      document.getElementById('mg-p1-stat').textContent = 'HP 100%';
      document.getElementById('mg-p2-stat').textContent = 'HP 100%';
    }

    if (GAME.splitscreen) GAME.splitscreen.setSplitForce(false);
    if (GAME.audio && GAME.audio.ding) GAME.audio.ding();
  }

  function update(dt) {
    if (!mode || state === 'idle') return;

    timer += dt;

    // --- COUNTDOWN STATE ---
    if (state === 'countdown') {
      countdown -= dt;
      var curSec = Math.ceil(countdown);

      var cdEl = document.getElementById('mg-countdown');
      if (curSec <= 0) {
        state = 'active';
        if (cdEl) {
          cdEl.textContent = 'GO! 🚀';
          setTimeout(function () { if (cdEl) cdEl.style.display = 'none'; }, 900);
        }
        if (GAME.audio && GAME.audio.chime) GAME.audio.chime();
        if (p1Car && p1Car.controls) p1Car.controls.handbrake = false;
        if (p2Car && p2Car.controls) p2Car.controls.handbrake = false;
      } else {
        if (cdEl) {
          cdEl.style.display = 'block';
          cdEl.textContent = curSec.toString();
        }
        if (p1Car && p1Car.controls) p1Car.controls.handbrake = true;
        if (p2Car && p2Car.controls) p2Car.controls.handbrake = true;
      }
      return;
    }

    // Timer display
    var tmEl = document.getElementById('mg-timer');
    if (tmEl) {
      var min = Math.floor(timer / 60);
      var sec = Math.floor(timer % 60);
      var ms = Math.floor((timer * 10) % 10);
      tmEl.textContent = '⏱ WAKTU: ' + (min < 10 ? '0' : '') + min + ':' + (sec < 10 ? '0' : '') + sec + '.' + ms;
    }

    // --- GRAND PRIX ACTIVE LOOP ---
    if (mode === 'grandprix' && state === 'active') {
      var P1 = GAME.player, P2 = GAME.coop.p2;

      // Animate Checkpoints
      for (var ci = 0; ci < cpMeshes.length; ci++) {
        cpMeshes[ci].rotation.z += dt * 1.8;
      }

      // Check Checkpoints P1
      if (p1CP < raceCheckpoints.length) {
        var targetCP1 = raceCheckpoints[p1CP];
        var d1 = Math.hypot(P1.pos.x - targetCP1.x, P1.pos.z - targetCP1.z);
        if (d1 < targetCP1.r) {
          p1CP++;
          var p1Stat = document.getElementById('mg-p1-stat');
          if (p1Stat) p1Stat.textContent = 'CP ' + p1CP + '/' + raceCheckpoints.length;
          if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
          if (p1CP >= raceCheckpoints.length && p1FinishTime === 0) {
            p1FinishTime = timer;
          }
        }
      }

      // Check Checkpoints P2
      if (p2CP < raceCheckpoints.length) {
        var targetCP2 = raceCheckpoints[p2CP];
        var d2 = Math.hypot(P2.pos.x - targetCP2.x, P2.pos.z - targetCP2.z);
        if (d2 < targetCP2.r) {
          p2CP++;
          var p2Stat = document.getElementById('mg-p2-stat');
          if (p2Stat) p2Stat.textContent = 'CP ' + p2CP + '/' + raceCheckpoints.length;
          if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
          if (p2CP >= raceCheckpoints.length && p2FinishTime === 0) {
            p2FinishTime = timer;
          }
        }
      }

      // Nitro Boost handling
      // P1 Nitro: Shift held in car
      if ((GAME.key('ShiftLeft') || (GAME.pad && GAME.pad.btnA)) && p1Nitro > 0 && p1Car) {
        p1Car.speed = Math.min(46, p1Car.speed + 22 * dt);
        p1NitroTimer += dt;
        if (p1NitroTimer > 2.8) { p1Nitro = 0; }
        if (GAME.fx && GAME.fx.spawn) GAME.fx.spawn(p1Car.pos.x, p1Car.pos.y + 0.3, p1Car.pos.z, { color: 0x00e5ff, count: 4, spread: 0.5 });
      }

      // Check Finish
      if (p1CP >= raceCheckpoints.length || p2CP >= raceCheckpoints.length) {
        finishGrandPrix(p1FinishTime > 0 && (p2FinishTime === 0 || p1FinishTime <= p2FinishTime) ? 'P1' : 'P2');
      }
    }

    // --- BRAWL ACTIVE LOOP ---
    if (mode === 'brawl' && state === 'active') {
      var P1 = GAME.player, P2 = GAME.coop.p2;

      // Elastic Rope Bounce
      var b = ringBounds;
      if (P1.pos.x <= b.minX || P1.pos.x >= b.maxX || P1.pos.z <= b.minZ || P1.pos.z >= b.maxZ) {
        P1.pos.x = U.clamp(P1.pos.x, b.minX + 0.25, b.maxX - 0.25);
        P1.pos.z = U.clamp(P1.pos.z, b.minZ + 0.25, b.maxZ - 0.25);
        if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
      }
      if (P2.pos.x <= b.minX || P2.pos.x >= b.maxX || P2.pos.z <= b.minZ || P2.pos.z >= b.maxZ) {
        P2.pos.x = U.clamp(P2.pos.x, b.minX + 0.25, b.maxX - 0.25);
        P2.pos.z = U.clamp(P2.pos.z, b.minZ + 0.25, b.maxZ - 0.25);
        if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
      }

      // Keep height stable on Rooftop
      P1.pos.y = ringCenter.y + 0.35;
      P2.pos.y = ringCenter.y + 0.35;

      // Update duel health bars
      var p1Stat = document.getElementById('mg-p1-stat');
      if (p1Stat) p1Stat.textContent = 'HP ' + Math.max(0, Math.round(P1.health)) + '%';
      var p2Stat = document.getElementById('mg-p2-stat');
      if (p2Stat) p2Stat.textContent = 'HP ' + Math.max(0, Math.round(P2.health)) + '%';

      // Check KO
      if (P1.health <= 0 || P1.downed) {
        p2Wins++;
        roundEnd('LUSI (P2)');
      } else if (P2.health <= 0 || P2.downed) {
        p1Wins++;
        roundEnd('JOHAN (P1)');
      }
    }
  }

  function finishGrandPrix(winner) {
    state = 'finished';
    var isP1 = winner === 'P1';
    var winnerName = isP1 ? 'JOHAN (P1)' : 'LUSI (P2)';
    var prize = 2500;

    GAME.addCash(prize);
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('mission');

    var titleEl = document.getElementById('mg-title');
    if (titleEl) {
      titleEl.innerHTML = '🏆 <b>' + winnerName + ' JUARA 1 GRAND PRIX!</b><br><span style="font-size:12px;color:#00e676;">Hadiah Kas Tim: +$' + prize + '</span>';
    }

    cleanCheckpointMeshes();
    setTimeout(function () {
      endMinigame();
    }, 6000);
  }

  function roundEnd(winnerName) {
    state = 'countdown';
    countdown = 3;
    if (GAME.audio && GAME.audio.ding) GAME.audio.ding();

    var titleEl = document.getElementById('mg-title');
    if (p1Wins >= 2 || p2Wins >= 2) {
      // Duel finished!
      state = 'finished';
      var champion = p1Wins >= 2 ? 'JOHAN (P1)' : 'LUSI (P2)';
      var prize = 2000;
      GAME.addCash(prize);
      if (titleEl) {
        titleEl.innerHTML = '👑 <b>' + champion + ' JUARA ROOFTOP SKY BRAWL!</b><br><span style="font-size:12px;color:#00e676;">Total Skor: ' + p1Wins + ' - ' + p2Wins + ' (+Rp ' + (prize * 1000).toLocaleString('id-ID') + ')</span>';
      }
      if (GAME.audio && GAME.audio.sting) GAME.audio.sting('mission');
      setTimeout(function () {
        endMinigame();
      }, 5500);
    } else {
      brawlRound++;
      if (titleEl) titleEl.textContent = '🥊 K.O.! ' + winnerName + ' MENANG RONDE! PERSIAPAN RONDE ' + brawlRound + '...';
      var P1 = GAME.player, P2 = GAME.coop.p2;
      P1.health = 100;
      P1.downed = false;
      P1.pos.set(ringCenter.x - 2.8, ringCenter.y + 0.35, ringCenter.z);
      P2.health = 100;
      P2.downed = false;
      P2.pos.set(ringCenter.x + 2.8, ringCenter.y + 0.35, ringCenter.z);
      GAME.coop.damageP2(-100, 'heal');
    }
  }

  function endMinigame() {
    state = 'idle';
    mode = null;
    timer = 0;
    cleanCheckpointMeshes();
    cleanRingMeshes();
    if (hudEl) hudEl.style.display = 'none';
    if (GAME.splitscreen) GAME.splitscreen.setSplitForce(false);
  }

  return {
    init: init,
    update: update,
    openMenu: openMenu,
    closeMenu: closeMenu,
    startGrandPrix: startGrandPrix,
    startBrawl: startBrawl,
    endMinigame: endMinigame,
    isRacing: function () { return mode === 'grandprix'; },
    isBrawling: function () { return mode === 'brawl'; },
    get mode() { return mode; },
    get state() { return state; }
  };
})();
