// volleyball.js — Arcade Mechanical 1v1 Beach Volleyball (1P vs AI Lusi / 2P Local 2-Gamepad)
// Full gamepad button utilization: Stick (Move+Aim), A (Pass/Set), Y (Jump/Block), X (Smash/Meteor/Lob),
// B (Dive), RT (Sprint+Stamina), LB/RB (Spin Curve), LT (Jump Serve Bar & Air Feint Dink).
// Plain ES5 module attached to GAME.volleyball.
GAME.volleyball = (function () {
  'use strict';

  var COURT = { x: 388, z: 184, hw: 4.3, hl: 6.5, netH: 2.63, netBot: 1.85, floorY: 0.16 };
  var RING_POS = { x: 381.8, z: 184 };

  var inited = false, active = false, menuOpen = false;
  var state = 'idle'; // 'idle' | 'intro' | 'serve' | 'play' | 'point' | 'over'
  var introT = 0, matchWinner = -1, slowMo = false;
  var mode = 'ai';    // 'ai' | '2p'
  var aiDiff = 'normal'; // 'normal' | 'pro'
  var targetPts = 7;

  // Match score & timers
  var score = [0, 0];
  var server = 0; // 0 = Johan (North, z < 184), 1 = Lusi (South, z > 184)
  var rally = 0, pointT = 0, cheerT = 0, hitStop = 0;
  var lastTouchSide = -1, touches = [0, 0];

  // 3D objects
  var courtRing = null, ballMesh = null, shadowMesh = null, landRing = null, landInner = null, dropLine = null, aimRing = null;
  var trailMeshes = [], trailPts = [];
  var p2Mesh = null;
  var vfxParts = [];

  // Ball physics
  var ball = { x: 388, y: 2.2, z: 180, vx: 0, vy: 0, vz: 0, spin: 0, meteor: false, superServe: false, hitCd: 0 };

  // Players state [0 = Johan (North), 1 = Lusi (South)]
  var pl = [null, null];
  function makePl(side) {
    return {
      side: side,
      x: COURT.x, y: 0.12, z: COURT.z + (side === 0 ? -3.4 : 3.4),
      vx: 0, vy: 0, vz: 0,
      heading: side === 0 ? 0 : Math.PI,
      stamina: 100, power: 0,
      diveT: 0, diveCd: 0, recovT: 0,
      swingT: 0, serveCharge: 0, chargingServe: false,
      prevA: false, prevB: false, prevX: false, prevY: false, prevLT: false,
      aiThinkT: 0, aiAimX: 0, aiErrX: 0, aiErrZ: 0, aiReactT: 0, aiLastTouch: -1
    };
  }

  // UI elements
  var menuEl = null, hudEl = null, menuFocus = 0, menuBtns = [];
  var padMenuLast = 0, padMenuRaf = 0, padMenuGrace = 0, padMenuCd = 0;
  var padMenuPrev = { a: false, b: false };
  var ringArmed = true, audioCtx = null;
  var savedP1 = null, savedWeapon = 'fist';

  function playSfx(kind) {
    if (GAME.audio && GAME.audio.muted) return;
    if (!audioCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) try { audioCtx = new AC(); } catch (e) {}
    }
    if (!audioCtx) return;
    if (audioCtx.state === 'suspended') { try { audioCtx.resume(); } catch (e) {} }
    var t = audioCtx.currentTime;
    function osc(f0, f1, dur, vol, type, delay) {
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = type || 'sine';
      var st = t + (delay || 0);
      o.frequency.setValueAtTime(Math.max(20, f0), st);
      if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), st + dur);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(vol || 0.12, st + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      o.connect(g); g.connect(audioCtx.destination);
      o.start(st); o.stop(st + dur + 0.04);
    }
    if (kind === 'hit') { osc(240, 105, 0.11, 0.15, 'triangle', 0); }
    else if (kind === 'perfect') { osc(520, 920, 0.20, 0.13, 'sine', 0); osc(280, 120, 0.14, 0.13, 'triangle', 0); }
    else if (kind === 'spike') { osc(165, 38, 0.30, 0.22, 'sawtooth', 0); osc(480, 72, 0.22, 0.18, 'square', 0); osc(95, 28, 0.28, 0.20, 'triangle', 0.02); }
    else if (kind === 'block') { osc(360, 82, 0.22, 0.20, 'square', 0); osc(140, 50, 0.18, 0.16, 'sawtooth', 0); }
    else if (kind === 'whistle') { osc(2450, 2620, 0.22, 0.08, 'sine', 0); osc(2580, 2400, 0.26, 0.08, 'sine', 0.24); }
    else if (kind === 'cheer') { osc(330, 440, 0.32, 0.09, 'triangle', 0); osc(440, 660, 0.38, 0.09, 'triangle', 0.10); osc(554, 880, 0.36, 0.08, 'sine', 0.18); }
    else if (kind === 'fault') { osc(210, 140, 0.3, 0.12, 'sawtooth', 0); }
  }

  function spawnFx(x, y, z, color, count) {
    if (GAME.fx && GAME.fx.spawn) {
      GAME.fx.spawn(x, y, z, { count: count || 8, color: color || 0xfef08a, spread: 2.2, vy: 2.8, life: 0.45 });
    }
  }

  function init() {
    if (inited || !GAME.scene) return;
    inited = true;

    // Court entry ring on sand
    courtRing = new THREE.Mesh(
      new THREE.RingGeometry(1.0, 1.5, 24),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false })
    );
    courtRing.rotation.x = -Math.PI / 2;
    courtRing.position.set(RING_POS.x, 0.16, RING_POS.z);
    GAME.scene.add(courtRing);

    // Interactive Match Ball + Ground Shadow + Precision Landing Target
    ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.27, 14, 10),
      new THREE.MeshPhongMaterial({ color: 0xfff8dc, emissive: 0x221100, shininess: 40 })
    );
    ballMesh.visible = false;
    GAME.scene.add(ballMesh);

    shadowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.35, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.42, depthWrite: false })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.visible = false;
    GAME.scene.add(shadowMesh);

    landRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.98, 24),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false })
    );
    landRing.rotation.x = -Math.PI / 2;
    landRing.visible = false;
    GAME.scene.add(landRing);

    landInner = new THREE.Mesh(
      new THREE.RingGeometry(0.22, 0.36, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe14f, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false })
    );
    landInner.rotation.x = -Math.PI / 2;
    landInner.visible = false;
    GAME.scene.add(landInner);

    dropLine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 1, 6),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.45, depthWrite: false })
    );
    dropLine.visible = false;
    GAME.scene.add(dropLine);

    aimRing = new THREE.Mesh(
      new THREE.RingGeometry(0.38, 0.54, 18),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, side: THREE.DoubleSide, transparent: true, opacity: 0.72, depthWrite: false })
    );
    aimRing.rotation.x = -Math.PI / 2;
    aimRing.visible = false;
    GAME.scene.add(aimRing);

    // 14-node pre-allocated ball ribbon trail (curve / meteor / serve VFX)
    var trGeo = new THREE.SphereGeometry(0.20, 8, 6);
    for (var ti = 0; ti < 14; ti++) {
      var tm = new THREE.Mesh(trGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0, depthWrite: false }));
      tm.visible = false;
      GAME.scene.add(tm);
      trailMeshes.push(tm);
    }

    createUI();
  }

  function createUI() {
    // 1. Setup Menu Modal (100% Gamepad + Mouse/Keyboard)
    menuEl = document.createElement('div');
    menuEl.id = 'vb-menu';
    menuEl.style.cssText = 'position:fixed;inset:0;z-index:5300;display:none;background:rgba(4,8,18,0.88);backdrop-filter:blur(6px);align-items:center;justify-content:center;font-family:Inter,"Segoe UI",sans-serif;color:#f8fafc;';
    menuEl.innerHTML =
      '<div id="vb-menu-card" style="width:min(610px,95vw);max-height:88vh;overflow-y:auto;background:linear-gradient(160deg,#0c1528,#1c102e);border:2px solid #38e8ff;border-radius:18px;padding:20px;box-shadow:0 24px 64px rgba(0,0,0,0.88);">' +
      '  <div style="text-align:center;margin-bottom:12px;">' +
      '    <div style="font-size:11px;letter-spacing:3px;color:#ff4fa8;font-weight:800;">PANTAI SELAT MADURA · ARCADE MEKANIKAL</div>' +
      '    <div style="font-size:23px;font-weight:900;color:#fff;margin-top:2px;">🏐 VOLI PANTAI VICE-MALANG</div>' +
      '  </div>' +
      '  <div id="vb-opts" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;"></div>' +
      '  <div style="background:rgba(0,0,0,0.45);border-left:3px solid #ffe14f;padding:10px 12px;border-radius:8px;font-size:11px;line-height:1.58;color:#cbd5e1;margin-bottom:10px;">' +
      '    <div style="color:#ffe14f;font-weight:900;margin-bottom:4px;">📖 PANDUAN JURUS &amp; KONTROL STIK PS (P1 &amp; P2):</div>' +
      '    • <b>⚡ Super Jump Serve:</b> Tahan <b>[L2]</b> saat servis &rarr; lepas pas jarum di <b>Zona Hijau</b>.<br>' +
      '    • <b>✨ Perfect Pass (+25% Power):</b> Berdiri di ring target hijau &rarr; tekan <b>[✕]</b>.<br>' +
      '    • <b>🔥 Power Meteor Spike:</b> Isi Bar Power 100% &rarr; lompat <b>[△]</b> &rarr; di udara tekan <b>[□]</b> + arah <b>Stick Kiri</b>.<br>' +
      '    • <b>🪶 Air Feint Dink (Tipuan):</b> Lompat <b>[△]</b> &rarr; di udara tahan <b>[L2] + [□]</b> (jatuh pelan di depan net).<br>' +
      '    • <b>🌀 Banana Spin Curve:</b> Tahan <b>[L1]</b> (kiri) / <b>[R1]</b> (kanan) sambil memukul atau servis.<br>' +
      '    • <b>🧱 Monster Block:</b> Lompat <b>[△]</b> dekat net saat lawan smash &nbsp;|&nbsp; <b>🤸 Dive:</b> <b>[○]</b> &nbsp;|&nbsp; <b>Sprint:</b> <b>[R2]</b>.' +
      '  </div>' +
      '  <div style="text-align:center;font-size:11px;color:#94a3b8;">🎮 D-Pad/Stick: Pilih · [✕]: Tekan · [○]: Tutup · [Share/Esc]: Keluar Match</div>' +
      '</div>';
    document.body.appendChild(menuEl);

    // 2. TV Broadcast Scoreboard & Stamina/Power HUD
    hudEl = document.createElement('div');
    hudEl.id = 'vb-hud';
    hudEl.style.cssText = 'position:fixed;inset:0;z-index:4600;display:none;pointer-events:none;font-family:Inter,"Segoe UI",sans-serif;color:#fff;';
    hudEl.innerHTML =
      // Top TV Broadcast Scoreboard
      '<div style="position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;background:rgba(6,10,22,0.92);border:2px solid rgba(56,232,255,0.6);border-radius:14px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,0.75);">' +
      '  <div style="padding:8px 16px;background:rgba(56,232,255,0.16);text-align:left;min-width:128px;">' +
      '    <div style="font-size:11px;font-weight:800;color:#38e8ff;letter-spacing:1px;">JOHAN (P1)</div>' +
      '    <div style="display:flex;gap:6px;margin-top:4px;align-items:center;">' +
      '      <div style="width:52px;height:5px;background:#1e293b;border-radius:3px;overflow:hidden;"><div id="vb-stam0" style="height:100%;width:100%;background:#4ade80;"></div></div>' +
      '      <div style="width:52px;height:5px;background:#1e293b;border-radius:3px;overflow:hidden;"><div id="vb-pow0" style="height:100%;width:0%;background:#ffe14f;"></div></div>' +
      '    </div>' +
      '  </div>' +
      '  <div style="padding:6px 18px;text-align:center;">' +
      '    <div id="vb-score" style="font-size:28px;font-weight:900;letter-spacing:3px;line-height:1;">0 - 0</div>' +
      '    <div id="vb-meta" style="font-size:10px;color:#fbbf24;font-weight:800;letter-spacing:1.5px;margin-top:3px;">TARGET 7 · RALLY 0</div>' +
      '  </div>' +
      '  <div style="padding:8px 16px;background:rgba(255,79,168,0.16);text-align:right;min-width:128px;">' +
      '    <div id="vb-p2name" style="font-size:11px;font-weight:800;color:#ff4fa8;letter-spacing:1px;">LUSI (AI)</div>' +
      '    <div style="display:flex;gap:6px;margin-top:4px;align-items:center;justify-content:flex-end;">' +
      '      <div style="width:52px;height:5px;background:#1e293b;border-radius:3px;overflow:hidden;"><div id="vb-pow1" style="height:100%;width:0%;background:#ffe14f;"></div></div>' +
      '      <div style="width:52px;height:5px;background:#1e293b;border-radius:3px;overflow:hidden;"><div id="vb-stam1" style="height:100%;width:100%;background:#4ade80;"></div></div>' +
      '    </div>' +
      '  </div>' +
      '</div>' +
      // Center Callout Banner (POINT! / METEOR SPIKE! / BLOCK!)
      '<div id="vb-banner" style="position:absolute;top:110px;left:50%;transform:translateX(-50%);font-size:24px;font-weight:900;letter-spacing:2px;text-shadow:0 4px 18px #000;color:#ffe14f;opacity:0;transition:opacity 0.2s;"></div>' +
      // Serve Timing Gauge
      '<div id="vb-serve-wrap" style="position:absolute;bottom:84px;left:50%;transform:translateX(-50%);display:none;background:rgba(6,10,22,0.92);border:1px solid #38e8ff;border-radius:10px;padding:8px 14px;width:280px;text-align:center;">' +
      '  <div style="font-size:11px;font-weight:800;color:#e2e8f0;margin-bottom:5px;">⚡ JUMP SERVE GAUGE — Lepas di Zona Hijau!</div>' +
      '  <div style="position:relative;height:14px;border-radius:7px;overflow:hidden;background:linear-gradient(90deg,#334155 0%,#38bdf8 48%,#22c55e 65%,#22c55e 82%,#ef4444 85%,#ef4444 100%);">' +
      '    <div id="vb-serve-fill" style="position:absolute;top:0;bottom:0;left:0;width:4px;background:#fff;box-shadow:0 0 8px #fff;"></div>' +
      '  </div>' +
      '</div>' +
      // Bottom Controls Strip (PS Controller Labels)
      '<div style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);background:rgba(6,10,22,0.85);border:1px solid rgba(255,255,255,0.16);border-radius:10px;padding:6px 14px;font-size:11px;color:#cbd5e1;white-space:nowrap;">' +
      '  [✕] Pass · [△] Lompat/Block · [□] Smash/Lob · [○] Dive · [R2] Sprint · [L1/R1] Curve · [L2] Power Serve / Feint ([L2]+[□]) · [Share/Esc] Keluar' +
      '</div>';
    document.body.appendChild(hudEl);
  }

  function renderMenuOpts() {
    var box = document.getElementById('vb-opts');
    if (!box) return;
    menuBtns = [];
    var items = [
      { lbl: '🤖 MODE: ' + (mode === 'ai' ? '1P SOLO vs AI LUSI (' + aiDiff.toUpperCase() + ')' : '2P LOKAL (JOHAN vs LUSI — 2 GAMEPAD)'), act: 'mode' },
      { lbl: '🏆 TARGET SKOR: ' + targetPts + ' POIN (Hadiah ' + (targetPts === 11 ? 'Rp 1 Jt' : 'Rp 500K') + ')', act: 'pts' },
      { lbl: '🔥 MULAI PERTANDINGAN VOLI PANTAI', act: 'start', primary: true },
      { lbl: '❌ TUTUP', act: 'close' }
    ];
    box.innerHTML = '';
    items.forEach(function (it, idx) {
      var b = document.createElement('button');
      b.textContent = it.lbl;
      b.style.cssText = 'padding:12px 14px;border-radius:10px;font-size:13px;font-weight:900;cursor:pointer;text-align:left;transition:transform 0.08s;' +
        (it.primary ? 'background:linear-gradient(90deg,#ff4fa8,#38e8ff);color:#040814;border:2px solid #fff;text-align:center;' : 'background:rgba(15,23,42,0.92);color:#e2e8f0;border:2px solid rgba(56,232,255,0.3);');
      b.onclick = function () { menuFocus = idx; updateMenuHighlight(); execMenu(it.act); };
      box.appendChild(b);
      menuBtns.push({ el: b, act: it.act, primary: !!it.primary });
    });
    updateMenuHighlight();
  }

  function updateMenuHighlight() {
    for (var i = 0; i < menuBtns.length; i++) {
      var it = menuBtns[i], on = i === menuFocus;
      it.el.style.transform = on ? 'scale(1.03)' : 'scale(1)';
      it.el.style.boxShadow = on ? '0 0 0 3px #ffe14f' : 'none';
      it.el.style.borderColor = on ? '#ffe14f' : (it.primary ? '#fff' : 'rgba(56,232,255,0.3)');
    }
  }

  function execMenu(act) {
    if (act === 'mode') {
      if (mode === 'ai' && aiDiff === 'normal') aiDiff = 'pro';
      else if (mode === 'ai' && aiDiff === 'pro') mode = '2p';
      else { mode = 'ai'; aiDiff = 'normal'; }
      renderMenuOpts();
    } else if (act === 'pts') {
      targetPts = targetPts === 7 ? 11 : 7;
      renderMenuOpts();
    } else if (act === 'start') {
      closeMenu();
      startMatch(mode, targetPts, aiDiff);
    } else if (act === 'close') {
      closeMenu();
    }
  }

  function openMenu() {
    if (active || menuOpen) return;
    if (!inited) init();
    menuOpen = true;
    GAME.shopOpen = true;
    menuFocus = 0;
    renderMenuOpts();
    menuEl.style.display = 'flex';
    startMenuPadLoop();
  }

  function closeMenu() {
    if (!menuOpen) return;
    menuOpen = false;
    if (menuEl) menuEl.style.display = 'none';
    GAME.shopOpen = false;
    ringArmed = false;
    if (padMenuRaf) { cancelAnimationFrame(padMenuRaf); padMenuRaf = 0; }
  }

  function startMenuPadLoop() {
    padMenuGrace = 0.24;
    padMenuCd = 0;
    var gp = GAME.pad || {};
    padMenuPrev = { a: !!gp.btnA, b: !!gp.btnB };
    padMenuLast = performance.now();
    if (padMenuRaf) cancelAnimationFrame(padMenuRaf);
    function step(now) {
      if (!menuOpen) { padMenuRaf = 0; return; }
      padMenuRaf = requestAnimationFrame(step);
      var dt = Math.min(0.1, (now - padMenuLast) / 1000);
      padMenuLast = now;
      var p = GAME.pad;
      if (!p || !p.on) return;
      var a = !!p.btnA, b = !!p.btnB;
      var ja = a && !padMenuPrev.a, jb = b && !padMenuPrev.b;
      padMenuPrev.a = a; padMenuPrev.b = b;
      if (padMenuGrace > 0) { padMenuGrace -= dt; return; }
      padMenuCd = Math.max(0, padMenuCd - dt);
      var dy = (p.dpadDown ? 1 : 0) - (p.dpadUp ? 1 : 0) + (Math.abs(p.ly || 0) > 0.45 ? Math.sign(p.ly) : 0);
      if (padMenuCd <= 0 && dy !== 0) {
        menuFocus = (menuFocus + (dy > 0 ? 1 : -1) + menuBtns.length) % menuBtns.length;
        updateMenuHighlight();
        padMenuCd = 0.18;
      }
      if (ja && menuBtns[menuFocus]) execMenu(menuBtns[menuFocus].act);
      else if (jb) closeMenu();
    }
    padMenuRaf = requestAnimationFrame(step);
  }

  // ---------- MATCH LIFECYCLE ----------
  function ensureP2Mesh() {
    if (p2Mesh) return;
    if (GAME.coop && GAME.coop.p2 && GAME.coop.p2.mesh) {
      p2Mesh = GAME.coop.p2.mesh;
      return;
    }
    if (GAME.peds && GAME.peds.buildPedMesh) {
      p2Mesh = GAME.peds.buildPedMesh({ look: { shirt: 0xff4fa8, pants: 0x1e293b, skin: 0xd8a888, hair: 'bob', hairCol: 0x1a1210 } });
      GAME.scene.add(p2Mesh);
    }
  }

  function startMatch(m, pts, diff) {
    if (!inited) init();
    mode = m || 'ai';
    targetPts = pts || 7;
    aiDiff = diff || 'normal';
    active = true;
    score = [0, 0];
    server = 0;
    rally = 0;
    hitStop = 0;
    pl[0] = makePl(0);
    pl[1] = makePl(1);

    var P = GAME.player;
    if (P.inCar && GAME.exitCar) GAME.exitCar(true);
    savedP1 = { x: P.pos.x, y: P.pos.y, z: P.pos.z, h: P.heading };
    savedWeapon = P.currentWeapon || 'fist';
    P.currentWeapon = 'fist';
    if (GAME.combat && GAME.combat.refreshWeaponHud) GAME.combat.refreshWeaponHud();
    if (GAME.input) { GAME.input.lmb = false; GAME.input.lmbPressed = false; GAME.input.rmb = false; }
    if (GAME.clearPressed) GAME.clearPressed();
    if (P.mesh) P.mesh.visible = true;

    ensureP2Mesh();
    if (p2Mesh) p2Mesh.visible = true;

    document.getElementById('vb-p2name').textContent = mode === '2p' ? 'LUSI (P2)' : ('LUSI AI (' + aiDiff.toUpperCase() + ')');
    hudEl.style.display = 'block';
    ballMesh.visible = true;
    shadowMesh.visible = true;
    landRing.visible = true;
    landInner.visible = true;
    if (dropLine) dropLine.visible = true;

    state = 'intro';
    introT = 0;
    matchWinner = -1;
    slowMo = false;
    updateScoreHUD();
    showBanner('🏐 VICE-MALANG BEACH CUP · SIAP TANDING!', '#38e8ff');
  }

  function endMatch(aborted) {
    if (!active) return;
    active = false;
    state = 'idle';
    hudEl.style.display = 'none';
    document.getElementById('vb-serve-wrap').style.display = 'none';
    ballMesh.visible = false;
    shadowMesh.visible = false;
    landRing.visible = false;
    landInner.visible = false;
    if (dropLine) dropLine.visible = false;
    if (aimRing) aimRing.visible = false;
    trailPts.length = 0;
    for (var ti = 0; ti < trailMeshes.length; ti++) trailMeshes[ti].visible = false;

    var P = GAME.player;
    if (savedP1 && P) {
      P.pos.set(RING_POS.x - 1.5, GAME.city.groundY(RING_POS.x - 1.5, RING_POS.z), RING_POS.z);
      P.heading = 0;
      P.currentWeapon = savedWeapon || 'fist';
      if (GAME.combat && GAME.combat.refreshWeaponHud) GAME.combat.refreshWeaponHud();
      if (P.mesh) { P.mesh.position.copy(P.pos); P.mesh.rotation.set(0, 0, 0); }
    }
    if (GAME.input) { GAME.input.lmb = false; GAME.input.lmbPressed = false; GAME.input.rmb = false; }
    GAME.suppressPadUntil = performance.now() + 600;
    if (GAME.clearPressed) GAME.clearPressed();
    if (p2Mesh && !(GAME.coop && GAME.coop.active)) p2Mesh.visible = false;
    ringArmed = false;

    if (aborted && GAME.hud && GAME.hud.message) {
      GAME.hud.message('🏐 Pertandingan Voli Pantai dihentikan.', 2.5);
    }
  }

  function showBanner(txt, col) {
    var el = document.getElementById('vb-banner');
    if (!el) return;
    el.textContent = txt;
    el.style.color = col || '#ffe14f';
    el.style.opacity = '1';
    setTimeout(function () { if (el) el.style.opacity = '0'; }, 1350);
  }

  function updateScoreHUD() {
    var sc = document.getElementById('vb-score');
    var mt = document.getElementById('vb-meta');
    if (sc) sc.textContent = score[0] + ' - ' + score[1];
    var deuce = score[0] >= targetPts - 1 && score[1] >= targetPts - 1;
    var tag = deuce ? (score[0] === score[1] ? 'DEUCE!' : 'ADVANTAGE!') : ('TARGET ' + targetPts);
    if (mt) mt.textContent = tag + ' · RALLY ' + rally;
  }

  function resetServe(srv) {
    server = srv;
    state = 'serve';
    rally = 0;
    touches = [0, 0];
    lastTouchSide = -1;
    for (var i = 0; i < 2; i++) {
      var p = pl[i];
      p.x = COURT.x;
      p.z = COURT.z + (i === 0 ? -4.2 : 4.2);
      p.y = 0.12; p.vx = p.vy = p.vz = 0;
      p.diveT = 0; p.recovT = 0; p.chargingServe = false; p.serveCharge = 0;
    }
    var sp = pl[server];
    ball.x = sp.x; ball.y = 1.45; ball.z = sp.z + (server === 0 ? 0.5 : -0.5);
    ball.vx = ball.vy = ball.vz = ball.spin = 0;
    trailPts.length = 0;
    for (var ti = 0; ti < trailMeshes.length; ti++) trailMeshes[ti].visible = false;
    ball.meteor = false; ball.superServe = false; ball.hitCd = 0;
    updateScoreHUD();
    showBanner((server === 0 ? 'SERVIS JOHAN' : 'SERVIS LUSI'), '#38e8ff');
  }

  // ---------- INPUT ADAPTERS (P1 & P2 GAMEPAD + KEYBOARD) ----------
  function readInput(idx) {
    if (idx === 0) {
      var gp = GAME.pad;
      var lx = (gp && gp.on ? gp.lx : 0) || 0;
      var ly = (gp && gp.on ? gp.ly : 0) || 0;
      if (gp && gp.on) {
        if (gp.dpadLeft) lx = -1; if (gp.dpadRight) lx = 1;
        if (gp.dpadUp) ly = -1; if (gp.dpadDown) ly = 1;
      }
      if (GAME.key('KeyA')) lx -= 1; if (GAME.key('KeyD')) lx += 1;
      if (GAME.key('KeyW')) ly -= 1; if (GAME.key('KeyS')) ly += 1;
      var T = GAME.input && GAME.input.touch;
      if (T && T.active) { lx += T.stickX; ly += T.stickY; }
      return {
        lx: U.clamp(lx, -1, 1), ly: U.clamp(ly, -1, 1),
        a: !!((gp && gp.on && gp.btnA) || GAME.key('Space') || (T && T.jump)),
        y: !!((gp && gp.on && gp.btnY) || GAME.key('KeyE')),
        x: !!((gp && gp.on && gp.btnX) || GAME.key('KeyF') || (T && T.shoot)),
        b: !!((gp && gp.on && gp.btnB) || GAME.key('KeyC')),
        rt: !!((gp && gp.on && (gp.btnRT || gp.rt > 0.35)) || GAME.key('ShiftLeft')),
        lb: !!((gp && gp.on && gp.btnLB) || GAME.key('KeyQ')),
        rb: !!((gp && gp.on && gp.btnRB) || GAME.key('KeyR')),
        lt: !!((gp && gp.on && (gp.btnLT || gp.lt > 0.35)) || GAME.key('Tab') || GAME.key('KeyV'))
      };
    }
    // P2 Gamepad (index 1) + Keyboard Fallback
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    var g2 = null, found = 0;
    for (var i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) {
        if (found === 1) { g2 = pads[i]; break; }
        found++;
      }
    }
    var lx2 = 0, ly2 = 0, a2 = false, b2 = false, x2 = false, y2 = false, rt2 = false, lb2 = false, rb2 = false, lt2 = false;
    if (g2) {
      var ax = g2.axes || [], bt = g2.buttons || [];
      lx2 = Math.abs(ax[0] || 0) > 0.16 ? ax[0] : 0;
      ly2 = Math.abs(ax[1] || 0) > 0.16 ? ax[1] : 0;
      if (bt[14] && bt[14].pressed) lx2 = -1; if (bt[15] && bt[15].pressed) lx2 = 1;
      if (bt[12] && bt[12].pressed) ly2 = -1; if (bt[13] && bt[13].pressed) ly2 = 1;
      a2 = !!(bt[0] && bt[0].pressed);
      b2 = !!(bt[1] && bt[1].pressed);
      x2 = !!(bt[2] && bt[2].pressed);
      y2 = !!(bt[3] && bt[3].pressed);
      lb2 = !!(bt[4] && bt[4].pressed);
      rb2 = !!(bt[5] && bt[5].pressed);
      lt2 = !!(bt[6] && (bt[6].pressed || bt[6].value > 0.35));
      rt2 = !!(bt[7] && (bt[7].pressed || bt[7].value > 0.35));
    }
    if (GAME.key('ArrowLeft')) lx2 = -1; if (GAME.key('ArrowRight')) lx2 = 1;
    if (GAME.key('ArrowUp')) ly2 = -1; if (GAME.key('ArrowDown')) ly2 = 1;
    if (GAME.key('KeyK') || GAME.key('Numpad0')) a2 = true;
    if (GAME.key('KeyI') || GAME.key('Numpad2')) y2 = true;
    if (GAME.key('KeyJ') || GAME.key('Numpad1')) x2 = true;
    if (GAME.key('KeyL') || GAME.key('Numpad3')) b2 = true;
    if (GAME.key('ShiftRight')) rt2 = true;
    if (GAME.key('KeyU')) lb2 = true;
    if (GAME.key('KeyO')) rb2 = true;
    if (GAME.key('NumpadEnter')) lt2 = true;
    return { lx: U.clamp(lx2, -1, 1), ly: U.clamp(ly2, -1, 1), a: a2, b: b2, x: x2, y: y2, rt: rt2, lb: lb2, rb: rb2, lt: lt2 };
  }

  // ---------- AI BRAIN FOR LUSI ----------
  function computeAI(dt) {
    var ai = pl[1], opp = pl[0];
    var pro = aiDiff === 'pro';
    var out = { lx: 0, ly: 0, a: false, b: false, x: false, y: false, rt: false, lb: false, rb: false, lt: false };
    if (state === 'serve' && server === 1) {
      ai.aiThinkT += dt;
      if (ai.aiThinkT < 0.7) return out;
      if (pro && ai.aiThinkT < 1.25) { out.lt = true; return out; }
      out.a = true;
      out.lx = (opp.x > COURT.x ? -0.7 : 0.7);
      ai.aiThinkT = 0;
      return out;
    }
    var pred = predictLanding();
    var ballComing = ball.vz > 0.5 || pred.z > COURT.z;
    if (ai.aiLastTouch !== rally) {
      ai.aiLastTouch = rally;
      ai.aiReactT = pro ? 0.05 : 0.58;
      ai.aiErrX = pro ? 0 : (Math.random() - 0.5) * 4.4;
      ai.aiErrZ = pro ? 0 : (Math.random() - 0.5) * 3.6;
    }
    if (ai.aiReactT > 0) ai.aiReactT -= dt;
    var tx = (ballComing && ai.aiReactT <= 0) ? (pred.x + ai.aiErrX) : COURT.x;
    var tz = (ballComing && ai.aiReactT <= 0) ? U.clamp(pred.z + ai.aiErrZ, COURT.z + 1.0, COURT.z + COURT.hl - 0.3) : COURT.z + 3.5;
    var dx = tx - ai.x, dz = tz - ai.z;
    var dist = Math.hypot(dx, dz);
    ai.aiTarget = { x: tx, z: tz, dist: dist };
    if (pro && dist > 2.6 && ai.stamina > 20) out.rt = true;

    var db = Math.hypot(ball.x - ai.x, ball.z - ai.z);
    if (pro && ballComing && dist > 2.6 && db < 3.4 && ball.y < 1.35 && ai.diveCd <= 0 && ai.stamina > 30) {
      out.b = true;
    }
    if (pro && ballComing && db < 2.1 && ball.y > 1.85 && ball.y < 3.3 && ai.y <= 0.16) {
      out.y = true;
    }
    if (pro && ai.y > 0.65 && db < 1.85 && Math.abs(ball.y - (ai.y + 1.4)) < 1.25) {
      out.x = true;
      out.lx = opp.x > COURT.x ? -0.8 : 0.8;
      if (Math.random() < 0.4) out.rb = true;
    } else if (db < (pro ? 1.75 : 1.25) && ball.y < 2.2 && ball.vy < 1.0) {
      out.a = true;
    }
    return out;
  }

  // ---------- BALL LANDING PREDICTION ----------
  function predictLanding() {
    var x = ball.x, y = ball.y, z = ball.z, vx = ball.vx, vy = ball.vy, vz = ball.vz;
    var dt = 0.04;
    for (var i = 0; i < 45; i++) {
      vy -= 14.5 * dt;
      vx += ball.spin * dt;
      x += vx * dt; y += vy * dt; z += vz * dt;
      if (y <= 0.27) break;
    }
    return { x: x, z: z, t: i * dt };
  }

  // ---------- HIT & LAUNCH BALL ----------
  function launchBall(p, inp, kind) {
    var targetZ = p.side === 0 ? (COURT.z + 3.4 + inp.ly * 2.3) : (COURT.z - 3.4 + inp.ly * 2.3);
    // Broadcast cam is on -X side looking +X: screen-left = -Z, screen-right = +Z, up = +X (far), down = -X (near)
    var aimX = COURT.x - inp.ly * 3.1;
    var aimZ = p.side === 0 ? (COURT.z + 3.6 + (inp.lx * 1.4)) : (COURT.z - 3.6 - (inp.lx * 1.4));
    aimX = U.clamp(aimX, COURT.x - COURT.hw + 0.5, COURT.x + COURT.hw - 0.5);
    aimZ = p.side === 0 ? U.clamp(aimZ, COURT.z + 1.0, COURT.z + COURT.hl - 0.35)
                        : U.clamp(aimZ, COURT.z - COURT.hl + 0.35, COURT.z - 1.0);

    var spin = (inp.lb ? -3.4 : 0) + (inp.rb ? 3.4 : 0);
    ball.spin = spin;
    ball.meteor = false;
    ball.superServe = false;
    ball.hitCd = 0.22;
    p.swingT = 0.28;

    var flightT = 1.05;
    if (kind === 'set') {
      // Soft high set to center/front of own side or over net if 3rd touch
      if (touches[p.side] >= 2) {
        flightT = 1.15;
      } else {
        aimX = U.clamp(p.x + (COURT.x - p.x) * 0.4, COURT.x - 3.2, COURT.x + 3.2);
        aimZ = COURT.z + (p.side === 0 ? -1.4 : 1.4);
        flightT = 1.15;
      }
      playSfx('hit');
    } else if (kind === 'perfect_pass') {
      p.power = Math.min(100, p.power + 25);
      showBanner('✨ PERFECT PASS! +25% POWER', '#4ade80');
      playSfx('perfect');
      flightT = 1.02;
    } else if (kind === 'lob') {
      aimZ = p.side === 0 ? (COURT.z + COURT.hl - 0.7) : (COURT.z - COURT.hl + 0.7);
      flightT = 1.45;
      playSfx('hit');
    } else if (kind === 'feint') {
      // Soft drop right behind net!
      aimZ = COURT.z + (p.side === 0 ? 1.15 : -1.15);
      flightT = 0.72;
      playSfx('hit');
      showBanner('🪶 FEINT DINK!', '#38e8ff');
    } else if (kind === 'smash') {
      if (p.power >= 100) {
        p.power = 0;
        ball.meteor = true;
        if (p.side === 0) {
          GAME.prefs = GAME.prefs || {};
          if (!GAME.prefs.vbStats) GAME.prefs.vbStats = { wins: 0, losses: 0, meteors: 0 };
          GAME.prefs.vbStats.meteors = (GAME.prefs.vbStats.meteors || 0) + 1;
        }
        flightT = 0.44;
        hitStop = 0.085;
        GAME.cameraShake = 0.55;
        playSfx('spike');
        spawnFx(ball.x, ball.y, ball.z, 0xff4fa8, 16);
        showBanner('🔥 POWER METEOR SPIKE!!', '#ff4fa8');
      } else {
        p.power = Math.min(100, p.power + 18);
        flightT = 0.62;
        GAME.cameraShake = 0.24;
        playSfx('spike');
        spawnFx(ball.x, ball.y, ball.z, 0xffe14f, 10);
      }
    } else if (kind === 'block') {
      aimZ = p.side === 0 ? (COURT.z + 2.2) : (COURT.z - 2.2);
      flightT = 0.52;
      p.power = Math.min(100, p.power + 30);
      hitStop = 0.06;
      GAME.cameraShake = 0.35;
      playSfx('block');
      spawnFx(ball.x, ball.y, ball.z, 0x38e8ff, 12);
      showBanner('🧱 MONSTER BLOCK!', '#38e8ff');
    } else if (kind === 'dive') {
      flightT = 1.25;
      playSfx('hit');
      showBanner('🤸 DIVE SAVE!', '#fbbf24');
    } else if (kind === 'super_serve') {
      ball.superServe = true;
      flightT = 0.54;
      playSfx('spike');
      spawnFx(ball.x, ball.y, ball.z, 0x4ade80, 12);
      showBanner('⚡ SUPER JUMP SERVE!', '#4ade80');
    } else if (kind === 'fault_serve') {
      aimZ = p.side === 0 ? (COURT.z + COURT.hl + 1.8) : (COURT.z - COURT.hl - 1.8);
      flightT = 0.85;
      playSfx('fault');
      showBanner('⚠️ SERVIS TERLALU KERAS (OUT!)', '#ff4d6a');
    }

    // Ensure net-crossing shots compute a true parabolic arc clearing the net tape
    if ((ball.z - COURT.z) * (aimZ - COURT.z) < 0) {
      var uNet = Math.abs(COURT.z - ball.z) / Math.max(0.1, Math.abs(aimZ - ball.z));
      if (uNet > 0.05 && uNet < 0.95) {
        var reqY = (kind === 'smash' || kind === 'block') ? (COURT.netH + 0.10) : (COURT.netH + 0.30);
        var baseNetY = ball.y * (1 - uNet) + 0.27 * uNet;
        var needDrop = reqY - baseNetY;
        if (needDrop > 0) {
          var minT = Math.sqrt(needDrop / (0.5 * 14.5 * uNet * (1 - uNet)));
          if (flightT < minT) flightT = minT;
        }
      }
    }

    ball.vx = (aimX - ball.x - 0.5 * spin * flightT * flightT) / flightT;
    ball.vz = (aimZ - ball.z) / flightT;
    ball.vy = (0.27 - ball.y + 0.5 * 14.5 * flightT * flightT) / flightT;

    if (lastTouchSide !== p.side) {
      touches[p.side] = 1;
      touches[1 - p.side] = 0;
      lastTouchSide = p.side;
      rally++;
      // Rally >= 4 boosts both sides' power meter!
      if (rally >= 4) {
        pl[0].power = Math.min(100, pl[0].power + 10);
        pl[1].power = Math.min(100, pl[1].power + 10);
      }
      updateScoreHUD();
    } else {
      touches[p.side]++;
    }
  }

  // ---------- STEP PLAYER PHYSICS & ACTIONS ----------
  function stepPlayer(p, inp, dt) {
    p.diveCd = Math.max(0, p.diveCd - dt);
    p.recovT = Math.max(0, p.recovT - dt);
    p.swingT = Math.max(0, p.swingT - dt);

    var ja = inp.a && !p.prevA, jb = inp.b && !p.prevB, jx = inp.x && !p.prevX, jy = inp.y && !p.prevY;
    p.prevA = inp.a; p.prevB = inp.b; p.prevX = inp.x; p.prevY = inp.y;

    // Stamina management (RT Sprint)
    var sprinting = inp.rt && p.stamina > 2 && p.diveT <= 0 && p.recovT <= 0;
    if (sprinting) p.stamina = Math.max(0, p.stamina - 34 * dt);
    else p.stamina = Math.min(100, p.stamina + 22 * dt);

    // Dive lunge
    if (jb && p.diveT <= 0 && p.diveCd <= 0 && p.recovT <= 0 && p.y <= 0.16 && p.stamina >= 18 && state === 'play') {
      p.stamina -= 18;
      p.diveT = 0.28;
      p.diveCd = 1.2;
      p.recovT = 0.45;
      var dx = ball.x - p.x, dz = ball.z - p.z, dl = Math.hypot(dx, dz) || 1;
      p.vx = (dx / dl) * 11.5;
      p.vz = (dz / dl) * 11.5;
      spawnFx(p.x, 0.2, p.z, 0xfde68a, 7);
    }

    if (p.diveT > 0) {
      p.diveT -= dt;
      p.x += p.vx * dt; p.z += p.vz * dt;
    } else if (p.recovT <= 0) {
      // Broadcast camera sits on -X looking +X:
      // Stick Right (+lx) -> +Z (South), Stick Up (-ly) -> +X (East/Ocean)
      var aiNerf = (p.side === 1 && mode === 'ai' && aiDiff !== 'pro') ? 0.50 : 1.0;
      var spd = (sprinting ? 8.2 : 5.4) * aiNerf;
      if (p.side === 1 && mode === 'ai' && p.aiTarget) {
        var adx = p.aiTarget.x - p.x, adz = p.aiTarget.z - p.z, ad = Math.hypot(adx, adz);
        if (ad > 0.15) {
          p.vx = (adx / ad) * spd;
          p.vz = (adz / ad) * spd;
          p.x += p.vx * dt; p.z += p.vz * dt;
        } else { p.vx = p.vz = 0; }
      } else {
        var wx = -inp.ly, wz = inp.lx;
        var mag = Math.hypot(wx, wz);
        if (mag > 0.08) {
          p.vx = (wx / Math.max(1, mag)) * spd;
          p.vz = (wz / Math.max(1, mag)) * spd;
          p.x += p.vx * dt; p.z += p.vz * dt;
        } else { p.vx = p.vz = 0; }
      }
    }

    // Clamp to own court half + small run-off border
    p.x = U.clamp(p.x, COURT.x - COURT.hw - 1.4, COURT.x + COURT.hw + 1.4);
    if (p.side === 0) p.z = U.clamp(p.z, COURT.z - COURT.hl - 1.4, COURT.z - 0.55);
    else p.z = U.clamp(p.z, COURT.z + 0.55, COURT.z + COURT.hl + 1.4);

    // Manual Jump [Y]
    if (jy && p.y <= 0.16 && p.diveT <= 0 && p.recovT <= 0) {
      p.vy = 6.9;
      p.y = 0.17;
    }
    if (p.y > 0.12 || p.vy !== 0) {
      p.vy -= 17.5 * dt;
      p.y += p.vy * dt;
      if (p.y <= 0.12) { p.y = 0.12; p.vy = 0; }
    }

    p.heading = p.side === 0 ? 0 : Math.PI;

    // Serve phase handling
    if (state === 'serve' && p.side === server) {
      ball.x = p.x; ball.y = p.y + 1.35; ball.z = p.z + (p.side === 0 ? 0.45 : -0.45);
      if (inp.lt) {
        p.chargingServe = true;
        p.serveCharge = (p.serveCharge + dt * 1.15) % 1.05;
        if (p.side === 0 || mode === '2p') {
          var sw = document.getElementById('vb-serve-wrap');
          var sf = document.getElementById('vb-serve-fill');
          if (sw && sf) { sw.style.display = 'block'; sf.style.left = Math.round(p.serveCharge * 100) + '%'; }
        }
      } else if (p.chargingServe) {
        p.chargingServe = false;
        document.getElementById('vb-serve-wrap').style.display = 'none';
        state = 'play';
        if (p.serveCharge >= 0.84) launchBall(p, inp, 'fault_serve');
        else if (p.serveCharge >= 0.62) launchBall(p, inp, 'super_serve');
        else launchBall(p, inp, 'pass');
        return;
      } else if (ja || jx) {
        state = 'play';
        launchBall(p, inp, 'pass');
        return;
      }
      return;
    }

    // Play phase ball hit detection
    if (state === 'play' && ball.hitCd <= 0) {
      var distXZ = Math.hypot(ball.x - p.x, ball.z - p.z);
      var nearNet = Math.abs(p.z - COURT.z) < 1.6;
      var isNormalAI = (p.side === 1 && mode === 'ai' && aiDiff !== 'pro');
      var reach = isNormalAI ? 1.28 : (p.diveT > 0 ? 2.35 : (nearNet && p.y > 0.6 ? 2.05 : 1.95));
      var dy = Math.abs(ball.y - (p.y + 1.25));
      if (distXZ < reach && dy < 1.85) {
        if (p.diveT > 0) {
          launchBall(p, inp, 'dive');
        } else if (p.y > 0.55 && (jx || ja || jy)) {
          if (inp.lt && jx) launchBall(p, inp, 'feint');
          else if (nearNet && jy && lastTouchSide !== p.side) launchBall(p, inp, 'block');
          else launchBall(p, inp, 'smash');
        } else if (jx) {
          launchBall(p, inp, 'lob');
        } else if (ja) {
          var perf = distXZ < 0.85 && Math.abs(ball.y - 1.35) < 0.75;
          launchBall(p, inp, perf ? 'perfect_pass' : 'set');
        }
      }
    }
  }

  function scorePoint(winner, reason) {
    if (state !== 'play') return;
    state = 'point';
    pointT = 1.65;
    cheerT = 1.6;
    score[winner]++;
    updateScoreHUD();
    playSfx('whistle');
    playSfx('cheer');
    showBanner((winner === 0 ? 'POIN JOHAN! ' : 'POIN LUSI! ') + (reason || ''), winner === 0 ? '#38e8ff' : '#ff4fa8');
  }

  function checkMatchWin() {
    var win = -1;
    if (score[0] >= targetPts && score[0] - score[1] >= 2) win = 0;
    else if (score[1] >= targetPts && score[1] - score[0] >= 2) win = 1;
    if (win < 0) return false;

    state = 'over';
    matchWinner = win;
    slowMo = false;
    pointT = 3.4;
    cheerT = 3.4;
    GAME.prefs = GAME.prefs || {};
    if (!GAME.prefs.vbStats) GAME.prefs.vbStats = { wins: 0, losses: 0, meteors: 0 };
    if (win === 0) {
      GAME.prefs.vbStats.wins = (GAME.prefs.vbStats.wins || 0) + 1;
      var prize = targetPts === 11 ? 1000 : 500;
      if (GAME.addCash) GAME.addCash(prize);
      if (GAME.save) GAME.save();
      var fp = GAME.fmtRp ? GAME.fmtRp(prize) : ('Rp ' + prize + 'K');
      showBanner('🏆 JOHAN MENANG! +' + fp, '#4ade80');
      if (GAME.hud && GAME.hud.message) GAME.hud.message('🏆 JUARA VOLI PANTAI VICE-MALANG! Hadiah +' + fp, 5.0);
    } else {
      GAME.prefs.vbStats.losses = (GAME.prefs.vbStats.losses || 0) + 1;
      if (GAME.save) GAME.save();
      showBanner(mode === '2p' ? '🏆 LUSI (P2) MENANG!' : '🏆 AI LUSI MENANG!', '#ff4fa8');
    }
    return true;
  }

  function poseAvatar(mesh, p) {
    if (!mesh) return;
    mesh.position.set(p.x, p.y, p.z);
    mesh.rotation.y = p.heading;
    mesh.rotation.x = p.diveT > 0 ? (p.side === 0 ? 1.15 : -1.15) : 0;
    var j = mesh.userData && mesh.userData.joints;
    if (!j) return;
    var spd = Math.hypot(p.vx, p.vz);
    var sw = spd > 0.4 ? Math.sin(GAME.time * 12) * 0.55 : 0;
    j.legL.rotation.x = p.y > 0.25 ? -0.45 : sw;
    j.legR.rotation.x = p.y > 0.25 ? -0.25 : -sw;
    if (p.swingT > 0) {
      j.armL.rotation.x = -2.3; j.armR.rotation.x = -2.5;
    } else if (p.y > 0.25) {
      j.armL.rotation.x = -2.2; j.armR.rotation.x = -2.2;
    } else {
      j.armL.rotation.x = -0.3 - sw * 0.6;
      j.armR.rotation.x = -0.3 + sw * 0.6;
    }
  }

  function update(dt) {
    if (!inited || !GAME.started) return;

    // 1. Court entry ring interaction when walking on beach
    if (!active && !menuOpen && courtRing) {
      courtRing.material.opacity = 0.52 + 0.28 * Math.sin(GAME.time * 3.4);
      var P = GAME.player;
      if (P && P.state === 'alive' && !P.inCar && !P.interior) {
        var d2 = U.dist2(P.pos.x, P.pos.z, RING_POS.x, RING_POS.z);
        if (d2 > 2.6 * 2.6) ringArmed = true;
        if (d2 < 16) GAME.hud.setPoiHint('🏐 LAPANGAN VOLI PANTAI — Injak ring biru untuk tanding 1v1 / 2P Gamepad!');
        if (ringArmed && d2 < 1.65 * 1.65 && !GAME.paused && !GAME.shopOpen) {
          ringArmed = false;
          openMenu();
          return;
        }
      }
      return;
    }

    if (!active) return;

    // Exit match via Escape / Gamepad Back (bt[8])
    if (GAME.keyPressed && GAME.keyPressed('Escape')) { endMatch(true); return; }
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    if (pads[0] && pads[0].buttons && pads[0].buttons[8] && pads[0].buttons[8].pressed) { endMatch(true); return; }

    if (hitStop > 0) { hitStop -= dt; return; }
    if (cheerT > 0) cheerT = Math.max(0, cheerT - dt);

    // Opening Drone & Face-Off Intro Cutscene (3.4s, skippable with X / Space)
    if (state === 'intro') {
      introT += dt;
      var skipIn = readInput(0);
      if (introT > 0.45 && (skipIn.a || skipIn.x || (GAME.keyPressed && GAME.keyPressed('Space')))) introT = 3.4;
      poseAvatar(GAME.player && GAME.player.mesh, pl[0]);
      poseAvatar(p2Mesh, pl[1]);
      if (GAME.cameraObj) {
        if (introT < 1.7) {
          var k1 = introT / 1.7;
          GAME.cameraObj.position.set(U.lerp(408, 391, k1), U.lerp(11.5, 3.6, k1), U.lerp(170, 184, k1));
          GAME.cameraObj.lookAt(COURT.x, 1.4, COURT.z);
        } else {
          var k2 = (introT - 1.7) / 1.7;
          GAME.cameraObj.position.set(U.lerp(382.5, 374.0, k2), U.lerp(1.85, 5.2, k2), U.lerp(184.6, 184, k2));
          GAME.cameraObj.lookAt(COURT.x, 1.45, COURT.z);
        }
      }
      if (introT >= 3.4) {
        playSfx('whistle');
        resetServe(0);
      }
      return;
    }

    // Detect dramatic Match-Point Slow-Motion Final Shot
    var prCheck = state === 'play' ? predictLanding() : null;
    var isMP0 = score[0] >= targetPts - 1 && score[0] >= score[1];
    var isMP1 = score[1] >= targetPts - 1 && score[1] >= score[0];
    slowMo = false;
    if (state === 'play' && prCheck && prCheck.t < 0.55) {
      if ((isMP0 && prCheck.z > COURT.z + 0.3 && Math.hypot(prCheck.x - pl[1].x, prCheck.z - pl[1].z) > 1.8) ||
          (isMP1 && prCheck.z < COURT.z - 0.3 && Math.hypot(prCheck.x - pl[0].x, prCheck.z - pl[0].z) > 1.8)) {
        slowMo = true;
      }
    }
    var simDt = slowMo ? dt * 0.28 : dt;

    // Update players
    var in0 = readInput(0);
    var in1 = mode === '2p' ? readInput(1) : computeAI(simDt);
    if (state !== 'over') {
      stepPlayer(pl[0], in0, simDt);
      stepPlayer(pl[1], in1, simDt);
    }

    // Update ball physics during play
    if (state === 'play') {
      var dtOld = dt;
      dt = simDt;
      ball.hitCd = Math.max(0, ball.hitCd - dt);
      var prevZ = ball.z;
      ball.vy -= 14.5 * dt;
      ball.vx += ball.spin * dt;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      ball.z += ball.vz * dt;

      if (ball.meteor && Math.random() < dt * 28) spawnFx(ball.x, ball.y, ball.z, 0xff4fa8, 2);

      // Net collision & under-net foul check
      if ((prevZ < COURT.z && ball.z >= COURT.z) || (prevZ > COURT.z && ball.z <= COURT.z)) {
        var frac = Math.abs(COURT.z - prevZ) / Math.max(0.0001, Math.abs(ball.z - prevZ));
        var yAtNet = ball.y - ball.vy * dt * (1 - frac);
        var crossSide = prevZ < COURT.z ? 0 : 1;
        if (yAtNet < COURT.netBot) {
          ball.z = prevZ < COURT.z ? COURT.z - 0.18 : COURT.z + 0.18;
          ball.vx = 0; ball.vy = 0; ball.vz = 0;
          playSfx('fault');
          scorePoint(1 - crossSide, 'FOUL BAWAH NET!');
          return;
        } else if (yAtNet < COURT.netH) {
          ball.vz *= -0.45;
          ball.vx *= 0.48;
          ball.z = prevZ < COURT.z ? COURT.z - 0.18 : COURT.z + 0.18;
          playSfx('hit');
          showBanner('💥 KENA NET!', '#fbbf24');
        }
      }

      // Ground bounce -> IN or OUT!
      if (ball.y <= 0.27) {
        ball.y = 0.27;
        spawnFx(ball.x, 0.2, ball.z, 0xfde68a, 8);
        var inX = Math.abs(ball.x - COURT.x) <= COURT.hw + 0.2;
        var inZ = Math.abs(ball.z - COURT.z) <= COURT.hl + 0.2;
        if (inX && inZ) {
          var landedSide = ball.z < COURT.z ? 0 : 1;
          scorePoint(1 - landedSide, 'IN!');
        } else {
          // Out of bounds -> point to opponent of whoever touched last
          var faultSide = lastTouchSide >= 0 ? lastTouchSide : server;
          scorePoint(1 - faultSide, 'OUT!');
        }
      }

      // > 3 touches fault
      if (lastTouchSide >= 0 && touches[lastTouchSide] > 3) {
        scorePoint(1 - lastTouchSide, '3x SENTUHAN!');
      }
      dt = dtOld;
    } else if (state === 'point') {
      pointT -= dt;
      if (pointT <= 0) {
        if (!checkMatchWin()) resetServe(server === 0 ? 1 : 0);
      }
    } else if (state === 'over') {
      pointT -= dt;
      var winP = pl[matchWinner >= 0 ? matchWinner : 0];
      var loseP = pl[matchWinner === 0 ? 1 : 0];
      winP.y = 0.12 + Math.abs(Math.sin(GAME.time * 7.5)) * 0.65;
      winP.swingT = 0.2;
      loseP.y = 0.12; loseP.swingT = 0;
      if (Math.random() < dt * 16) spawnFx(winP.x, winP.y + 2.2, winP.z, Math.random() < 0.5 ? 0xffe14f : 0xff4fa8, 3);
      if (pointT <= 0) endMatch(false);
    }

    // Sync 3D visuals
    ballMesh.position.set(ball.x, ball.y, ball.z);
    ballMesh.rotation.x += dt * 6;
    ballMesh.rotation.z += dt * (ball.spin || 2);
    ballMesh.material.emissive.setHex(ball.meteor ? 0xff2266 : ball.superServe ? 0x22c55e : 0x221100);
    shadowMesh.position.set(ball.x, 0.08, ball.z);

    var pr = predictLanding();
    landRing.position.set(pr.x, COURT.floorY + 0.04, pr.z);
    landInner.position.set(pr.x, COURT.floorY + 0.05, pr.z);
    var sc = U.clamp(1 - pr.t * 0.65, 0.25, 1.0);
    landInner.scale.setScalar(sc);
    var inHitWin = ball.y <= 2.4 && ball.y >= 0.65;
    landRing.material.color.setHex(inHitWin ? 0x4ade80 : 0x38e8ff);
    landRing.visible = state === 'play';
    landInner.visible = state === 'play';
    if (dropLine) {
      var hDrop = Math.max(0.1, ball.y - COURT.floorY);
      dropLine.scale.set(1, hDrop, 1);
      dropLine.position.set(ball.x, COURT.floorY + hDrop * 0.5, ball.z);
      dropLine.material.color.setHex(ball.meteor ? 0xff4fa8 : (inHitWin ? 0x4ade80 : 0x38e8ff));
      dropLine.visible = state === 'play';
    }

    // Update Aim Crosshair on opponent's court so Johan can aim smashes & serves precisely
    if (aimRing) {
      var showAim = (state === 'play' || (state === 'serve' && server === 0));
      aimRing.visible = showAim;
      if (showAim) {
        var axT = U.clamp(COURT.x - in0.ly * 3.1, COURT.x - COURT.hw + 0.5, COURT.x + COURT.hw - 0.5);
        var azT = U.clamp(COURT.z + 3.6 + in0.lx * 1.4, COURT.z + 1.0, COURT.z + COURT.hl - 0.35);
        aimRing.position.set(axT, COURT.floorY + 0.045, azT);
        aimRing.material.color.setHex(pl[0].power >= 100 ? 0xff4fa8 : (in0.lb || in0.rb ? 0xc084fc : 0xffe14f));
      }
    }

    // Update 14-node curved ribbon trail behind ball
    if (state === 'play') {
      trailPts.unshift({ x: ball.x, y: ball.y, z: ball.z });
      if (trailPts.length > trailMeshes.length) trailPts.pop();
      var trCol = ball.meteor ? 0xff4fa8 : Math.abs(ball.spin) > 0.5 ? 0xc084fc : ball.superServe ? 0x4ade80 : 0xfef08a;
      var trBaseOp = ball.meteor ? 0.78 : (Math.abs(ball.spin) > 0.5 || ball.superServe) ? 0.62 : 0.25;
      for (var ti = 0; ti < trailMeshes.length; ti++) {
        var tm = trailMeshes[ti], pt = trailPts[ti];
        if (pt) {
          var f = 1 - ti / trailMeshes.length;
          tm.visible = true;
          tm.position.set(pt.x, pt.y, pt.z);
          tm.scale.setScalar((ball.meteor ? 1.35 : 0.95) * f);
          tm.material.color.setHex(trCol);
          tm.material.opacity = trBaseOp * f * f;
        } else { tm.visible = false; }
      }
    } else {
      for (var tj = 0; tj < trailMeshes.length; tj++) trailMeshes[tj].visible = false;
    }

    // Sync Johan & Lusi avatars
    var P = GAME.player;
    if (P && P.mesh) {
      P.pos.set(pl[0].x, pl[0].y, pl[0].z);
      poseAvatar(P.mesh, pl[0]);
    }
    poseAvatar(p2Mesh, pl[1]);

    // Update Stamina & Power Bars
    document.getElementById('vb-stam0').style.width = Math.round(pl[0].stamina) + '%';
    document.getElementById('vb-pow0').style.width = Math.round(pl[0].power) + '%';
    document.getElementById('vb-stam1').style.width = Math.round(pl[1].stamina) + '%';
    document.getElementById('vb-pow1').style.width = Math.round(pl[1].power) + '%';

    // TV Broadcast Camera (west beach side looking east toward Selat Madura & Suramadu Bridge)
    if (GAME.cameraObj) {
      if (state === 'over' && matchWinner >= 0) {
        var wp = pl[matchWinner];
        var ang = GAME.time * 0.9;
        GAME.cameraObj.position.set(wp.x + Math.cos(ang) * 4.5, 2.35, wp.z + Math.sin(ang) * 4.5);
        GAME.cameraObj.lookAt(wp.x, 1.35, wp.z);
      } else if (slowMo) {
        GAME.cameraObj.position.set(U.lerp(371.0, ball.x - 4.2, 0.55), U.lerp(6.9, Math.max(1.8, ball.y + 1.4), 0.55), U.lerp(COURT.z, ball.z, 0.55));
        GAME.cameraObj.lookAt(ball.x, Math.max(0.4, ball.y), ball.z);
      } else {
        var lookZ = U.lerp(COURT.z, ball.z, 0.30);
        GAME.cameraObj.position.set(371.0, 6.9, U.lerp(COURT.z, ball.z, 0.20));
        GAME.cameraObj.lookAt(COURT.x + 1.5, 1.35, lookZ);
      }
    }
  }

  function blips() {
    return [{ id: 'volleyball', name: 'VOLI PANTAI VICE-MALANG (1P/2P)', label: '🏐', color: '#38e8ff', x: RING_POS.x, z: RING_POS.z }];
  }

  return {
    init: init,
    update: update,
    openMenu: openMenu,
    closeMenu: closeMenu,
    startMatch: startMatch,
    endMatch: endMatch,
    blips: blips,
    get active() { return active; },
    get cheering() { return cheerT > 0; },
    get mode() { return mode; },
    get score() { return score.slice(); }
  };
})();
