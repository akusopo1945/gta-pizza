// mysteries.js — Complex multi-stage GTA VI-style mysteries with lethal failure traps,
// interactive 6-digit Signal Decoder UI, Curse of 1928 Hot/Cold Relic Hunt,
// UFO Observatory 3-Crystal Alignment Ritual, Investigation Journal, and letterbox cutscenes.
// Plain ES5 module attached to GAME.mysteries.
GAME.mysteries = (function () {
  'use strict';

  var inited = false;
  var eerieCtx = null;

  // World 3D objects
  var ufoGrp = null, ufoBeam = null, ufoLaser = null, ufoLights = [], ufoPos = { x: 1020, z: -90 }, ufoBaseY = 20;
  var ufoBeacons = []; // 3 crystal alignment pylons on Observatory terrace
  var ghostGrp = null, ghostMats = [], relicObjs = [];
  var phantomGrp = null, phantomAng = 0;
  var dishGrp = null, dishBeacon = null, dishRings = [], dishPos = { x: 1180, z: -140 };
  var relayObjs = []; // 3 hidden radio relays on Pulau Madura
  var krakenGrp = null;

  // Cinematic letterbox cutscene state
  var cut = null, cutOverlay = null, cutTitle = null, cutSub = null;

  // Live HUD tracker & frost vignette & modals
  var trackerEl = null, trackerText = null, frostEl = null;
  var decoderEl = null, decoderInput = '', decoderTries = 0, decoderTimer = 0, decoderOpen = false, decoderIv = null;
  var decoderBtns = [], decoderFocus = 0;
  var journalEl = null, journalScrollEl = null, journalOpen = false;
  var modalPadRaf = 0, modalPadLast = 0, modalPadGrace = 0, padMoveCd = 0;
  var padPrev = { a: false, b: false, x: false, y: false };

  // Active high-stakes puzzle states
  var curse = { active: false, step: 0, timer: 0, fails: 0 }; // Noni 1928: step 0..3 (3 = return to Noni)
  var ufoRitual = { active: false, step: 0, timer: 0, laserT: 0 }; // 0..3: MERAH -> EMAS -> CYAN
  var ufoCD = 0, ghostCD = 0, phantomCD = 0, dishCD = 0, krakenCD = 0, hintCD = 0;
  var relayPromptCD = 0;

  var DEFS = [
    {
      id: 'numbers_madura',
      name: 'STASIUN SINYAL ANGKA MADURA',
      area: 'Pulau Madura (Mercusuar + 3 Relay)',
      reward: 3000,
      complex: true,
      lethal: 'Salah kode 2x atau waktu dekoder habis = Panel Meledak (MATI!)',
      clue: 'Dekati menara berkedip merah dekat Mercusuar Madura, lalu retas 3 Menara Relay (Kontainer, Marina, Teluk Cove) untuk memecahkan kode 6-digit di Panel Dekoder. Awas: salah kode 2x = MATI!'
    },
    {
      id: 'noni_kayutangan',
      name: 'KUTUKAN NONI BELANDA 1928',
      area: 'Malang Raya (Kayutangan & Sitirejo)',
      reward: 2500,
      complex: true,
      lethal: 'Salah urutan relik 2x, waktu habis, atau fajar tiba = Kutukan Mematikan (MATI!)',
      clue: 'Temui sosok putih-biru tengah malam di koridor Kayutangan (-95, -50). Ikuti 3 teka-teki Relik 1928 SECARA BERURUTAN memakai detektor suhu sebelum fajar, lalu kembali padanya!'
    },
    {
      id: 'ufo_madura',
      name: 'RITUAL UFO OBSERVATORIUM MADURA',
      area: 'Pulau Madura (Teras Observatorium Bukit)',
      reward: 5000,
      complex: true,
      lethal: 'Salah urutan warna kristal atau timer 45 detik habis = Laser Plasma Alien (MATI!)',
      clue: 'Naik ke teras Observatorium Puncak Madura saat malam/hujan. Aktifkan 3 Kristal Penyelaras dalam 45 detik sesuai teka-teki spektrum: Darah Senja -> Emas Puncak -> Langit Biru!'
    },
    {
      id: 'phantom_car',
      name: 'MOBIL HANTU PANDANLANDUNG',
      area: 'Malang Selatan (Pandanlandung)',
      reward: 750,
      complex: false,
      lethal: 'Aman (misteri jelajah malam)',
      clue: 'Sopir malam sering melihat sedan hitam berlampu merah tanpa pengemudi melaju pelan di jalanan sepi Pandanlandung barat daya.'
    },
    {
      id: 'monster_selat',
      name: 'MONSTER LAUT SELAT MADURA',
      area: 'Perairan Jembatan Suramadu',
      reward: 1200,
      complex: false,
      lethal: 'Aman (misteri jelajah perairan)',
      clue: 'Saat senja/malam/kabut di dekat tiang Jembatan Suramadu, punggung makhluk raksasa bermata kuning muncul memecah ombak. Sewa Jetski di pantai untuk mendekat!'
    }
  ];

  // Saved progress helpers
  function mem() {
    GAME.prefs = GAME.prefs || {};
    if (!GAME.prefs.mysteries || typeof GAME.prefs.mysteries !== 'object') GAME.prefs.mysteries = {};
    return GAME.prefs.mysteries;
  }
  function isFound(id) { return !!mem()[id]; }
  function foundCount() {
    var m = mem(), n = 0;
    for (var i = 0; i < DEFS.length; i++) if (m[DEFS[i].id]) n++;
    return n;
  }
  function hackedRelays() {
    var m = mem();
    if (!m._relays || typeof m._relays !== 'object') m._relays = {};
    return m._relays;
  }
  function relayCount() {
    var r = hackedRelays(), n = 0;
    if (r.container) n++;
    if (r.marina) n++;
    if (r.cove) n++;
    return n;
  }

  // Procedural eerie / alarm / laser / sci-fi Web Audio SFX
  function playMysterySfx(kind) {
    if (GAME.audio && GAME.audio.muted) return;
    if (!eerieCtx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) try { eerieCtx = new AC(); } catch (e) {}
    }
    if (!eerieCtx) return;
    if (eerieCtx.state === 'suspended') { try { eerieCtx.resume(); } catch (e) {} }
    var t = eerieCtx.currentTime;
    function osc(f0, f1, dur, vol, type, delay) {
      var o = eerieCtx.createOscillator(), g = eerieCtx.createGain();
      o.type = type || 'sine';
      var st = t + (delay || 0);
      o.frequency.setValueAtTime(Math.max(20, f0), st);
      if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), st + dur);
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(vol || 0.1, st + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
      o.connect(g); g.connect(eerieCtx.destination);
      o.start(st); o.stop(st + dur + 0.05);
    }
    if (kind === 'ufo') {
      osc(220, 660, 2.2, 0.11, 'sine', 0);
      osc(226, 672, 2.2, 0.09, 'triangle', 0.05);
      osc(90, 140, 2.6, 0.12, 'sawtooth', 0);
    } else if (kind === 'ghost') {
      osc(580, 310, 2.4, 0.08, 'sine', 0);
      osc(587, 295, 2.4, 0.06, 'sine', 0.15);
    } else if (kind === 'radio') {
      [880, 660, 990, 520, 880, 1180].forEach(function (f, i) { osc(f, f, 0.16, 0.07, 'square', i * 0.22); });
    } else if (kind === 'chime') {
      osc(523, 784, 0.35, 0.10, 'triangle', 0);
      osc(784, 1046, 0.45, 0.09, 'sine', 0.18);
    } else if (kind === 'shock') {
      osc(160, 45, 0.55, 0.16, 'sawtooth', 0);
      osc(840, 220, 0.4, 0.12, 'square', 0.04);
    } else if (kind === 'laser') {
      osc(1280, 75, 0.9, 0.18, 'sawtooth', 0);
      osc(90, 32, 1.1, 0.18, 'square', 0.05);
    } else if (kind === 'curse_kill') {
      osc(690, 110, 1.4, 0.16, 'sawtooth', 0);
      osc(340, 55, 1.5, 0.16, 'triangle', 0.08);
    } else if (kind === 'roar') {
      osc(92, 36, 1.8, 0.16, 'sawtooth', 0);
      osc(64, 28, 1.8, 0.14, 'triangle', 0.1);
    }
  }

  // Lethal puzzle failure handler — bypasses armor so failure is truly deadly!
  function lethalTrap(reasonMsg, sfxKind, fxColor) {
    closeDecoder();
    curse.active = false; curse.step = 0; curse.timer = 0; curse.fails = 0;
    ufoRitual.active = false; ufoRitual.step = 0; ufoRitual.timer = 0;
    if (frostEl) frostEl.style.opacity = '0';
    playMysterySfx(sfxKind || 'shock');
    var P = GAME.player;
    if (P && P.pos && GAME.fx && GAME.fx.spawn) {
      GAME.fx.spawn(P.pos.x, P.pos.y + 1.0, P.pos.z, { count: 28, color: fxColor || 0xff2244, spread: 4.5, vy: 5.5, life: 1.2 });
    }
    GAME.cameraShake = Math.max(GAME.cameraShake || 0, 1.35);
    if (GAME.hud && GAME.hud.message) GAME.hud.message(reasonMsg, 5.5);
    if (P && P.state === 'alive') {
      P.armor = 0;
      if (GAME.playerDamage) GAME.playerDamage(999, 'fall');
    }
  }

  function rewardMystery(id, customMsg) {
    var def = DEFS.filter(function (d) { return d.id === id; })[0];
    if (!def) return;
    var first = !isFound(id);
    mem()[id] = true;
    var amt = first ? def.reward : Math.round(def.reward * 0.25);
    GAME.addCash(amt);
    if (GAME.save) GAME.save();
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
    var fm = GAME.fmtRp ? GAME.fmtRp(amt) : ('Rp ' + amt + 'K');
    GAME.hud.message((customMsg || ('✨ MISTERI TERUNGKAP: ' + def.name)) + ' · +' + fm + ' (' + foundCount() + '/' + DEFS.length + ' Misteri)', 6.0);
  }

  // ---------- UI: Letterbox Cutscene, Active Puzzle Tracker, Frost Vignette ----------
  function ensureUI() {
    if (!cutOverlay) {
      var el = document.createElement('div');
      el.id = 'mystery-cutscene';
      el.style.cssText = 'position:fixed;inset:0;z-index:4800;display:none;pointer-events:none;flex-direction:column;justify-content:space-between;';
      el.innerHTML =
        '<div style="height:11vh;background:rgba(3,4,10,.94);border-bottom:1px solid rgba(56,232,255,.35);display:flex;align-items:center;justify-content:center;font-family:ui-monospace,monospace;font-size:12px;letter-spacing:3px;color:#38e8ff" id="mys-title"></div>' +
        '<div style="min-height:13vh;background:rgba(3,4,10,.94);border-top:1px solid rgba(255,79,168,.35);display:flex;align-items:center;justify-content:center;padding:12px 24px;text-align:center;font-size:15px;font-weight:700;color:#f8fafc;text-shadow:0 2px 10px #000" id="mys-sub"></div>';
      document.body.appendChild(el);
      cutOverlay = el;
      cutTitle = document.getElementById('mys-title');
      cutSub = document.getElementById('mys-sub');
    }
    if (!frostEl) {
      frostEl = document.createElement('div');
      frostEl.id = 'mystery-frost';
      frostEl.style.cssText = 'position:fixed;inset:0;z-index:2100;pointer-events:none;opacity:0;transition:opacity 0.4s;box-shadow:inset 0 0 95px rgba(56,189,248,0.68),inset 0 0 180px rgba(30,58,138,0.55);';
      document.body.appendChild(frostEl);
    }
    if (!trackerEl) {
      trackerEl = document.createElement('div');
      trackerEl.id = 'mystery-tracker';
      trackerEl.style.cssText = 'position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:3200;display:none;background:rgba(7,10,20,0.9);border:1px solid rgba(56,232,255,0.55);border-radius:10px;padding:8px 14px;font-family:ui-monospace,monospace;font-size:12px;color:#e2e8f0;box-shadow:0 8px 24px rgba(0,0,0,0.6);align-items:center;gap:10px;max-width:92vw;';
      trackerEl.innerHTML = '<span id="mys-trk-txt"></span><button id="mys-trk-btn" style="background:#38e8ff;color:#050814;border:none;border-radius:6px;padding:4px 9px;font-weight:800;font-size:11px;cursor:pointer;white-space:nowrap;">📓 JURNAL</button>';
      document.body.appendChild(trackerEl);
      trackerText = document.getElementById('mys-trk-txt');
      document.getElementById('mys-trk-btn').onclick = function () { openJournal(); };
    }
  }

  function startCutscene(opts) {
    ensureUI();
    cut = {
      t: 0, dur: opts.dur || 4.8,
      camPos: opts.camPos, lookAt: opts.lookAt,
      lines: opts.lines || [],
      onTick: opts.onTick || null,
      onDone: opts.onDone || null
    };
    cutTitle.textContent = opts.title || 'MISTERI TERUNGKAP';
    cutSub.textContent = cut.lines.length ? cut.lines[0] : '';
    cutOverlay.style.display = 'flex';
  }

  // ---------- UI: Interactive 6-Digit Signal Decoder Modal (Pulau Madura) ----------
  function ensureDecoderUI() {
    if (decoderEl) return;
    var el = document.createElement('div');
    el.id = 'mystery-decoder';
    el.style.cssText = 'position:fixed;inset:0;z-index:5200;display:none;background:rgba(4,6,14,0.88);backdrop-filter:blur(6px);align-items:center;justify-content:center;font-family:ui-monospace,monospace;color:#e2e8f0;';
    el.innerHTML =
      '<div style="width:min(440px,94vw);background:linear-gradient(160deg,#0c1224,#140c26);border:2px solid #ff2244;border-radius:16px;padding:20px;box-shadow:0 20px 60px rgba(0,0,0,0.85);">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '    <span style="color:#ff4fa8;font-weight:900;letter-spacing:2px;font-size:12px;">📡 DEKODER SINYAL MADURA</span>' +
      '    <span id="dec-timer" style="color:#ffaa2b;font-weight:900;font-size:13px;">⏱ 45s</span>' +
      '  </div>' +
      '  <div id="dec-riddle" style="background:rgba(0,0,0,0.45);border-left:3px solid #38e8ff;padding:10px 12px;border-radius:6px;font-size:12px;line-height:1.5;margin-bottom:12px;color:#cbd5e1;"></div>' +
      '  <div id="dec-slots" style="display:flex;gap:8px;justify-content:center;margin-bottom:10px;"></div>' +
      '  <div id="dec-warn" style="text-align:center;font-size:11px;min-height:18px;color:#fbbf24;margin-bottom:10px;">⚠️ TEGANGAN TINGGI: Salah 2x atau waktu habis = PANEL MELEDAK (MATI!)</div>' +
      '  <div id="dec-pad" style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px;"></div>' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px;">' +
      '    <span style="font-size:10px;color:#94a3b8;">🎮 D-Pad/Stick: Pilih · [A]: Tekan · [X]: Hapus · [Y]: Eksekusi · [B]: Batal</span>' +
      '    <button id="dec-close" style="padding:7px 12px;border:1px solid #475569;background:transparent;color:#94a3b8;border-radius:8px;font-weight:700;font-size:11px;cursor:pointer;">BATAL [B]</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(el);
    decoderEl = el;
    var pad = document.getElementById('dec-pad');
    decoderBtns = [];
    var gridDefs = [
      { lbl: '1', act: '1' }, { lbl: '2', act: '2' }, { lbl: '3', act: '3' },
      { lbl: '4', act: '4' }, { lbl: '5', act: '5' }, { lbl: '6', act: '6' },
      { lbl: '7', act: '7' }, { lbl: '8', act: '8' }, { lbl: '9', act: '9' },
      { lbl: '⌫ HAPUS', act: 'del' }, { lbl: '0', act: '0' }, { lbl: '⚡ EKSEKUSI', act: 'ok' }
    ];
    gridDefs.forEach(function (gd, idx) {
      var b = document.createElement('button');
      b.textContent = gd.lbl;
      var isOk = gd.act === 'ok', isDel = gd.act === 'del';
      b.style.cssText = 'padding:12px 6px;font-size:' + (isOk || isDel ? '12px' : '17px') + ';font-weight:900;border-radius:8px;cursor:pointer;transition:transform 0.08s,box-shadow 0.08s;' +
        (isOk ? 'border:2px solid #38e8ff;background:linear-gradient(90deg,#ff4fa8,#38e8ff);color:#04060e;' : isDel ? 'border:2px solid #475569;background:#1e293b;color:#f8fafc;' : 'border:2px solid rgba(56,232,255,0.28);background:rgba(15,23,42,0.92);color:#38e8ff;');
      b.onclick = function () { decoderFocus = idx; updateDecoderHighlight(); triggerDecoderBtn(gd.act); };
      pad.appendChild(b);
      decoderBtns.push({ el: b, act: gd.act, isOk: isOk, isDel: isDel });
    });
    document.getElementById('dec-close').onclick = closeDecoder;
    window.addEventListener('keydown', function (ev) {
      if (!decoderOpen) return;
      var fromPad = !!(GAME.controls && GAME.controls.usingPad && GAME.controls.usingPad());
      if (ev.key >= '0' && ev.key <= '9') { ev.preventDefault(); pushDecoderDigit(ev.key); }
      else if (ev.key === 'Backspace') { ev.preventDefault(); triggerDecoderBtn('del'); }
      else if (ev.key === 'ArrowLeft' && !fromPad) { ev.preventDefault(); moveDecoderFocus(-1, 0); }
      else if (ev.key === 'ArrowRight' && !fromPad) { ev.preventDefault(); moveDecoderFocus(1, 0); }
      else if (ev.key === 'ArrowUp' && !fromPad) { ev.preventDefault(); moveDecoderFocus(0, -1); }
      else if (ev.key === 'ArrowDown' && !fromPad) { ev.preventDefault(); moveDecoderFocus(0, 1); }
      else if (ev.key === 'Enter' && !fromPad) { ev.preventDefault(); submitDecoder(); }
      else if (ev.key === 'Escape' && !fromPad) { ev.preventDefault(); closeDecoder(); }
    });
  }

  function updateDecoderHighlight() {
    for (var i = 0; i < decoderBtns.length; i++) {
      var it = decoderBtns[i], active = (i === decoderFocus);
      it.el.style.transform = active ? 'scale(1.06)' : 'scale(1)';
      it.el.style.boxShadow = active ? '0 0 0 3px #ffe14f, 0 0 18px rgba(255,225,79,0.65)' : 'none';
      it.el.style.borderColor = active ? '#ffe14f' : (it.isOk ? '#38e8ff' : it.isDel ? '#475569' : 'rgba(56,232,255,0.28)');
    }
  }

  function moveDecoderFocus(dx, dy) {
    var col = (decoderFocus % 3 + dx + 3) % 3;
    var row = (Math.floor(decoderFocus / 3) + dy + 4) % 4;
    decoderFocus = row * 3 + col;
    updateDecoderHighlight();
  }

  function triggerDecoderBtn(act) {
    if (act === 'del') { decoderInput = decoderInput.slice(0, -1); renderDecoderSlots(); }
    else if (act === 'ok') { submitDecoder(); }
    else { pushDecoderDigit(act); }
  }

  function startModalPadLoop() {
    modalPadGrace = 0.24;
    padMoveCd = 0;
    var gp = GAME.pad || {};
    padPrev = { a: !!gp.btnA, b: !!gp.btnB, x: !!gp.btnX, y: !!gp.btnY };
    modalPadLast = performance.now();
    if (modalPadRaf) cancelAnimationFrame(modalPadRaf);
    function step(now) {
      if (!decoderOpen && !journalOpen) { modalPadRaf = 0; return; }
      modalPadRaf = requestAnimationFrame(step);
      var dt = Math.min(0.1, (now - modalPadLast) / 1000);
      modalPadLast = now;
      var p = GAME.pad;
      if (!p || !p.on) return;
      var a = !!p.btnA, b = !!p.btnB, x = !!p.btnX, y = !!p.btnY;
      var ja = a && !padPrev.a, jb = b && !padPrev.b, jx = x && !padPrev.x, jy = y && !padPrev.y;
      padPrev.a = a; padPrev.b = b; padPrev.x = x; padPrev.y = y;
      if (modalPadGrace > 0) { modalPadGrace -= dt; return; }
      if (decoderOpen) {
        padMoveCd = Math.max(0, padMoveCd - dt);
        var mx = (p.dpadRight ? 1 : 0) - (p.dpadLeft ? 1 : 0) + (Math.abs(p.lx || 0) > 0.45 ? Math.sign(p.lx) : 0);
        var my = (p.dpadDown ? 1 : 0) - (p.dpadUp ? 1 : 0) + (Math.abs(p.ly || 0) > 0.45 ? Math.sign(p.ly) : 0);
        if (padMoveCd <= 0 && (mx !== 0 || my !== 0)) {
          moveDecoderFocus(mx > 0 ? 1 : mx < 0 ? -1 : 0, my > 0 ? 1 : my < 0 ? -1 : 0);
          padMoveCd = 0.17;
        }
        if (ja && decoderBtns[decoderFocus]) triggerDecoderBtn(decoderBtns[decoderFocus].act);
        else if (jx) triggerDecoderBtn('del');
        else if (jy) submitDecoder();
        else if (jb) closeDecoder();
      } else if (journalOpen) {
        var sy = (p.dpadDown ? 1 : 0) - (p.dpadUp ? 1 : 0) + (Math.abs(p.ly || 0) > 0.2 ? p.ly : 0) + (Math.abs(p.ry || 0) > 0.2 ? p.ry : 0);
        if (journalScrollEl && Math.abs(sy) > 0.1) journalScrollEl.scrollTop += sy * 520 * dt;
        if (jb || ja) closeJournal();
      }
    }
    modalPadRaf = requestAnimationFrame(step);
  }

  function renderDecoderSlots() {
    var box = document.getElementById('dec-slots');
    if (!box) return;
    var html = '';
    for (var i = 0; i < 6; i++) {
      var ch = decoderInput[i] || '_';
      html += '<div style="width:44px;height:48px;display:flex;align-items:center;justify-content:center;font-size:22px;font-weight:900;border-radius:8px;background:#050814;border:2px solid ' + (decoderInput[i] ? '#38e8ff' : '#334155') + ';color:#8dffd8;">' + ch + '</div>';
    }
    box.innerHTML = html;
  }

  function pushDecoderDigit(d) {
    if (decoderInput.length >= 6) return;
    decoderInput += d;
    playMysterySfx('chime');
    renderDecoderSlots();
  }

  function openDecoder() {
    ensureDecoderUI();
    decoderOpen = true;
    decoderInput = '';
    decoderTries = 0;
    decoderTimer = 45;
    GAME.shopOpen = true;
    var r = hackedRelays();
    var c1 = r.container ? '06' : '??';
    var c2 = r.marina ? '19' : '??';
    var c3 = r.cove ? '86' : '??';
    document.getElementById('dec-riddle').innerHTML =
      '<b style="color:#38e8ff;">TEKA-TEKI KRIPTOGRAFI STASIUN:</b><br>' +
      'Susun 6 digit dengan urutan: <b>[MARINA] &rarr; [KONTAINER] &rarr; [TELUK COVE]</b>.<br>' +
      '<span style="color:#94a3b8;">Data Relay Terkumpul: Kontainer=<b>' + c1 + '</b> · Marina=<b>' + c2 + '</b> · Teluk Cove=<b>' + c3 + '</b></span>';
    document.getElementById('dec-warn').textContent = '⚠️ TEGANGAN TINGGI: Salah 2x atau waktu habis = PANEL MELEDAK (MATI!)';
    document.getElementById('dec-warn').style.color = '#fbbf24';
    decoderFocus = 0;
    renderDecoderSlots();
    updateDecoderHighlight();
    decoderEl.style.display = 'flex';
    startModalPadLoop();
    if (decoderIv) clearInterval(decoderIv);
    decoderIv = setInterval(function () {
      if (!decoderOpen) { clearInterval(decoderIv); decoderIv = null; return; }
      decoderTimer -= 0.25;
      var te = document.getElementById('dec-timer');
      if (te) {
        te.textContent = '⏱ ' + Math.max(0, Math.ceil(decoderTimer)) + 's';
        te.style.color = decoderTimer < 12 ? '#ff4d6a' : '#ffaa2b';
      }
      if (decoderTimer <= 0) {
        clearInterval(decoderIv); decoderIv = null;
        lethalTrap('💥 WAKTU DEKODER HABIS! Panel Tegangan Tinggi Madura meledak!', 'shock', 0xffaa2b);
      }
    }, 250);
  }

  function closeDecoder() {
    if (decoderIv) { clearInterval(decoderIv); decoderIv = null; }
    if (!decoderOpen) return;
    decoderOpen = false;
    if (decoderEl) decoderEl.style.display = 'none';
    GAME.shopOpen = false;
    dishCD = GAME.time + 4;
  }

  function submitDecoder() {
    if (!decoderOpen) return;
    // Correct order per riddle: MARINA (19) -> KONTAINER (06) -> COVE (86) => 190686
    if (decoderInput === '190686') {
      closeDecoder();
      dishCD = GAME.time + 120;
      playMysterySfx('radio');
      startCutscene({
        dur: 5.0,
        title: '📡 MISTERI PULAU MADURA · KODE 19-06-86 TERPECAHKAN',
        camPos: [dishPos.x + 15, dishGrp.position.y + 8, dishPos.z + 15],
        lookAt: [dishPos.x, dishGrp.position.y + 9, dishPos.z],
        lines: [
          'KODE 19-06-86 DITERIMA! Enkripsi Stasiun Sinyal Angka Pulau Madura runtuh...',
          'TRANSMISI TERAKHIR: "PROTOKOL LANGIT TERBUKA — ANOMALI AKTIF DI TERAS OBSERVATORIUM MADURA!"'
        ],
        onDone: function () {
          rewardMystery('numbers_madura', '📡 Stasiun Sinyal Angka Madura berhasil diretas');
        }
      });
      return;
    }
    decoderTries++;
    decoderInput = '';
    renderDecoderSlots();
    if (decoderTries >= 2) {
      lethalTrap('💥 KODE SALAH 2x! Panel Sinyal Madura meledak menyengat Johan hingga tewas!', 'shock', 0x38e8ff);
      return;
    }
    playMysterySfx('shock');
    GAME.cameraShake = Math.max(GAME.cameraShake || 0, 0.7);
    if (GAME.playerDamage) GAME.playerDamage(45, 'explosion');
    var w = document.getElementById('dec-warn');
    if (w) {
      w.textContent = '⚡ KESALAHAN 1/2 (-45 HP)! SATU SALAH LAGI PANEL MELEDAK & KAMU MATI!';
      w.style.color = '#ff4d6a';
    }
  }

  // ---------- UI: Jurnal Investigasi Misteri ----------
  function ensureJournalUI() {
    if (journalEl) return;
    var el = document.createElement('div');
    el.id = 'mystery-journal';
    el.style.cssText = 'position:fixed;inset:0;z-index:5200;display:none;background:rgba(4,6,14,0.88);backdrop-filter:blur(6px);align-items:center;justify-content:center;font-family:Inter,"Segoe UI",sans-serif;color:#f1f5f9;';
    el.innerHTML =
      '<div id="jrn-scroll" style="width:min(640px,94vw);max-height:86vh;overflow-y:auto;background:linear-gradient(160deg,#0b1020,#160d28);border:1px solid rgba(56,232,255,0.45);border-radius:16px;padding:22px;box-shadow:0 24px 64px rgba(0,0,0,0.85);">' +
      '  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(255,255,255,0.12);padding-bottom:12px;margin-bottom:14px;">' +
      '    <div><div style="font-size:11px;letter-spacing:3px;color:#38e8ff;font-weight:800;">ARSIP RAHASIA MALANG &amp; MADURA · 🎮 STICK: SCROLL · [B]: TUTUP</div><div style="font-size:20px;font-weight:900;">📓 JURNAL INVESTIGASI MISTERI (<span id="jrn-cnt">0/5</span>)</div></div>' +
      '    <button id="jrn-close" style="background:#ff4fa8;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:800;cursor:pointer;">TUTUP [B]</button>' +
      '  </div>' +
      '  <div id="jrn-body" style="display:flex;flex-direction:column;gap:10px;"></div>' +
      '</div>';
    document.body.appendChild(el);
    journalEl = el;
    journalScrollEl = document.getElementById('jrn-scroll');
    document.getElementById('jrn-close').onclick = closeJournal;
    window.addEventListener('keydown', function (ev) {
      if (journalOpen && ev.key === 'Escape') { ev.preventDefault(); closeJournal(); }
    });
  }

  function openJournal() {
    ensureJournalUI();
    journalOpen = true;
    GAME.shopOpen = true;
    document.getElementById('jrn-cnt').textContent = foundCount() + '/' + DEFS.length;
    var r = hackedRelays();
    var body = document.getElementById('jrn-body');
    var html = '';
    for (var i = 0; i < DEFS.length; i++) {
      var d = DEFS[i], done = isFound(d.id);
      var extra = '';
      if (d.id === 'numbers_madura') {
        extra = '<div style="margin-top:6px;font-size:12px;color:#38e8ff;">Relay Madura: Kontainer [' + (r.container ? '06 ✓' : 'Belum') + '] · Marina [' + (r.marina ? '19 ✓' : 'Belum') + '] · Teluk Cove [' + (r.cove ? '86 ✓' : 'Belum') + ']</div>';
      } else if (d.id === 'noni_kayutangan') {
        extra = '<div style="margin-top:6px;font-size:12px;color:#93c5fd;">' +
          'Teka-teki Urutan Relik 1928:<br>' +
          'I. Ambang pintu musik neon malam di Kayutangan ' + (curse.step > 0 ? '✓' : '') + '<br>' +
          'II. Tempat warga begadang kopi hitam di Kayutangan ' + (curse.step > 1 ? '✓' : '') + '<br>' +
          'III. Bawah monumen kebanggaan dekat oven Sitirejo ' + (curse.step > 2 ? '✓' : '') +
          '</div>';
      } else if (d.id === 'ufo_madura') {
        extra = '<div style="margin-top:6px;font-size:12px;color:#4ade80;">Prasasti Teras Observatorium: "Dari Darah Senja (MERAH) &rarr; Emas Puncak (EMAS) &rarr; Langit Biru (CYAN) dalam 45 detik."</div>';
      }
      html +=
        '<div style="background:rgba(255,255,255,0.04);border:1px solid ' + (done ? 'rgba(74,222,128,0.5)' : (d.complex ? 'rgba(255,79,168,0.4)' : 'rgba(255,255,255,0.1)')) + ';border-radius:10px;padding:12px;">' +
        '  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">' +
        '    <b style="font-size:14px;color:' + (done ? '#4ade80' : '#f8fafc') + ';">' + (done ? '✅ ' : (d.complex ? '🧩 ' : '🔍 ')) + d.name + '</b>' +
        '    <span style="font-size:11px;padding:2px 8px;border-radius:99px;background:rgba(56,232,255,0.15);color:#38e8ff;">' + (GAME.fmtRp ? GAME.fmtRp(d.reward) : ('Rp ' + d.reward + 'K')) + '</span>' +
        '  </div>' +
        '  <div style="font-size:11px;color:#94a3b8;margin-top:2px;">📍 ' + d.area + '</div>' +
        '  <div style="font-size:12px;color:#e2e8f0;margin-top:6px;line-height:1.45;">' + d.clue + '</div>' +
        extra +
        '  <div style="margin-top:6px;font-size:11px;color:' + (d.complex ? '#fb7185' : '#94a3b8') + ';">☠️ Risiko: ' + d.lethal + '</div>' +
        '</div>';
    }
    body.innerHTML = html;
    journalEl.style.display = 'flex';
    if (journalScrollEl) journalScrollEl.scrollTop = 0;
    startModalPadLoop();
  }

  function closeJournal() {
    if (!journalOpen) return;
    journalOpen = false;
    if (journalEl) journalEl.style.display = 'none';
    GAME.shopOpen = false;
  }

  // ---------- 3D WORLD BUILDERS ----------
  function buildUFO() {
    ufoGrp = new THREE.Group();
    var discMat = new THREE.MeshPhongMaterial({ color: 0x2a3345, emissive: 0x0f2a2a, shininess: 120 });
    var disc = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 7.5, 1.5, 20), discMat);
    var dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.1, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.72 })
    );
    dome.position.y = 0.65;
    ufoGrp.add(disc); ufoGrp.add(dome);
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      var lm = new THREE.MeshBasicMaterial({ color: i % 2 ? 0x4ade80 : 0x38e8ff });
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), lm);
      bulb.position.set(Math.cos(a) * 6.4, -0.35, Math.sin(a) * 6.4);
      ufoGrp.add(bulb);
      ufoLights.push(lm);
    }
    if (GAME.city && GAME.city.islaRifle) {
      ufoPos.x = GAME.city.islaRifle.x;
      ufoPos.z = GAME.city.islaRifle.z;
      ufoBaseY = GAME.city.islaRifle.y - 1.1;
    } else if (GAME.city && GAME.city.islaPois && GAME.city.islaPois.observatory) {
      ufoPos.x = GAME.city.islaPois.observatory.x;
      ufoPos.z = GAME.city.islaPois.observatory.z;
      ufoBaseY = (GAME.city.groundY ? GAME.city.groundY(ufoPos.x, ufoPos.z, 60) : 18);
    }
    ufoBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 5.6, 34, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    ufoBeam.position.y = -17.5;
    ufoGrp.add(ufoBeam);

    // Lethal red alien plasma beam (fires when ritual fails!)
    ufoLaser = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 2.2, 36, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff1e2d, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
    );
    ufoLaser.position.y = -18;
    ufoLaser.visible = false;
    ufoGrp.add(ufoLaser);

    ufoGrp.position.set(ufoPos.x, ufoBaseY + 34, ufoPos.z);
    ufoGrp.visible = false;
    GAME.scene.add(ufoGrp);

    // 3 Crystal Alignment Pylons on open Observatory terrace:
    // Spatial trap: Left=MERAH (order 0), Center=CYAN (order 2!), Right=EMAS (order 1!)
    // Walking blindly left->right hits CYAN second -> LETHAL ALIEN LASER!
    var bSpecs = [
      { order: 0, label: 'MERAH', hex: 0xff2a55, dx: -13, dz: 0 },
      { order: 2, label: 'CYAN',  hex: 0x38e8ff, dx: 0,   dz: 2.2 },
      { order: 1, label: 'EMAS',  hex: 0xffd166, dx: 13,  dz: 0 }
    ];
    for (var bi = 0; bi < bSpecs.length; bi++) {
      var bs = bSpecs[bi];
      var grp = new THREE.Group();
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 0.4, 8), new THREE.MeshLambertMaterial({ color: 0x1e293b }));
      base.position.y = 0.2;
      var crysMat = new THREE.MeshBasicMaterial({ color: bs.hex });
      var crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), crysMat);
      crys.position.y = 1.45;
      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.9, 1.35, 20),
        new THREE.MeshBasicMaterial({ color: bs.hex, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.08;
      grp.add(base); grp.add(crys); grp.add(ring);
      grp.position.set(ufoPos.x + bs.dx, ufoBaseY, ufoPos.z + bs.dz);
      grp.visible = false;
      GAME.scene.add(grp);
      ufoBeacons.push({ order: bs.order, label: bs.label, hex: bs.hex, x: ufoPos.x + bs.dx, z: ufoPos.z + bs.dz, y: ufoBaseY, grp: grp, crys: crys, ring: ring, lit: false, armed: true });
    }
  }

  function buildGhostAndRelics() {
    ghostGrp = new THREE.Group();
    var gm = new THREE.MeshBasicMaterial({ color: 0xdbeafe, transparent: true, opacity: 0.55, depthWrite: false });
    var dress = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 10), gm);
    dress.position.y = 0.75;
    var head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), gm);
    head.position.y = 1.62;
    var aura = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 1.05, 20),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false })
    );
    aura.rotation.x = -Math.PI / 2; aura.position.y = 0.08;
    ghostGrp.add(dress); ghostGrp.add(head); ghostGrp.add(aura);
    ghostMats.push(gm, aura.material);
    ghostGrp.position.set(-95, 0.2, -50);
    ghostGrp.visible = false;
    GAME.scene.add(ghostGrp);

    // 3 Chronological Relics of 1928 across Malang Raya (must collect in order 0 -> 1 -> 2!)
    var rSpecs = [
      { idx: 0, name: 'Locket Emas 1928', x: -124, z: -40.5, col: 0xfde047 },
      { idx: 1, name: 'Surat Kolonial 1928', x: -24, z: -39.5, col: 0x93c5fd },
      { idx: 2, name: 'Jam Saku Retak 1928', x: 370, z: 62, col: 0xf472b6 }
    ];
    for (var ri = 0; ri < rSpecs.length; ri++) {
      var rs = rSpecs[ri];
      var g = new THREE.Group();
      var orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), new THREE.MeshBasicMaterial({ color: rs.col }));
      orb.position.y = 0.9;
      var rg = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 1.05, 18),
        new THREE.MeshBasicMaterial({ color: rs.col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
      );
      rg.rotation.x = -Math.PI / 2; rg.position.y = 0.08;
      g.add(orb); g.add(rg);
      var gy = (GAME.city && GAME.city.groundY) ? GAME.city.groundY(rs.x, rs.z) : 0.1;
      g.position.set(rs.x, gy, rs.z);
      g.visible = false;
      GAME.scene.add(g);
      relicObjs.push({ idx: rs.idx, name: rs.name, x: rs.x, z: rs.z, grp: g, orb: orb, armed: true });
    }
  }

  function buildPhantomCar() {
    phantomGrp = new THREE.Group();
    var body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.62, 4.5), new THREE.MeshLambertMaterial({ color: 0x0b0b12 }));
    body.position.y = 0.55;
    var cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 2.2), new THREE.MeshLambertMaterial({ color: 0x161622 }));
    cab.position.set(0, 1.05, -0.15);
    var hlMat = new THREE.MeshBasicMaterial({ color: 0xff1e2d });
    var hlL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), hlMat); hlL.position.set(-0.65, 0.58, 2.28);
    var hlR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.1), hlMat); hlR.position.set(0.65, 0.58, 2.28);
    var under = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 4.8), new THREE.MeshBasicMaterial({ color: 0x9333ea, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }));
    under.rotation.x = -Math.PI / 2; under.position.y = 0.08;
    phantomGrp.add(body); phantomGrp.add(cab); phantomGrp.add(hlL); phantomGrp.add(hlR); phantomGrp.add(under);
    phantomGrp.position.set(-340, 0.18, 260);
    phantomGrp.visible = false;
    GAME.scene.add(phantomGrp);
  }

  function buildMaduraDishAndRelays() {
    var IP = GAME.city && GAME.city.islaPois;
    if (IP && IP.lighthouse) {
      dishPos.x = IP.lighthouse.x - 18;
      dishPos.z = IP.lighthouse.z + 14;
    }
    var gy = (GAME.city && GAME.city.groundY) ? GAME.city.groundY(dishPos.x, dishPos.z, 20) : 0.2;
    dishGrp = new THREE.Group();
    var mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 8.5, 8), new THREE.MeshLambertMaterial({ color: 0x334155 }));
    mast.position.y = 4.25;
    var dish = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.1, 14, 1, true), new THREE.MeshLambertMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide }));
    dish.position.set(0, 7.6, 0); dish.rotation.x = -0.6;
    dishBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2244 }));
    dishBeacon.position.y = 9.0;
    var termRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xffaa2b, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false })
    );
    termRing.rotation.x = -Math.PI / 2; termRing.position.y = 0.14;
    dishGrp.add(mast); dishGrp.add(dish); dishGrp.add(dishBeacon); dishGrp.add(termRing);
    for (var r = 0; r < 3; r++) {
      var rm = new THREE.Mesh(
        new THREE.RingGeometry(1.2, 1.55, 24),
        new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })
      );
      rm.rotation.x = -Math.PI / 2;
      rm.position.y = 8.5;
      dishGrp.add(rm);
      dishRings.push({ mesh: rm, phase: r * 0.33 });
    }
    dishGrp.position.set(dishPos.x, Math.max(0.2, gy), dishPos.z);
    GAME.scene.add(dishGrp);

    // 3 Hidden Relay Towers across Pulau Madura
    var relayDefs = [
      { key: 'container', label: 'PELABUHAN KONTAINER', code: '06', p: IP && IP.container ? { x: IP.container.x + 26, z: IP.container.z - 22 } : { x: 850, z: -20 } },
      { key: 'marina',    label: 'MARINA MADURA',       code: '19', p: IP && IP.marina    ? { x: IP.marina.x - 20, z: IP.marina.z - 18 } : { x: 780, z: 220 } },
      { key: 'cove',      label: 'TELUK COVE MADURA',   code: '86', p: IP && IP.cove      ? { x: IP.cove.x - 24, z: IP.cove.z + 14 } : { x: 1320, z: 35 } }
    ];
    for (var i = 0; i < relayDefs.length; i++) {
      var rd = relayDefs[i];
      var ry = (GAME.city && GAME.city.groundY) ? GAME.city.groundY(rd.p.x, rd.p.z, 30) : 0.4;
      var rg = new THREE.Group();
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 5.2, 8), new THREE.MeshLambertMaterial({ color: 0x475569 }));
      pole.position.y = 2.6;
      var tipMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
      var tip = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), tipMat);
      tip.position.y = 5.4;
      var pad = new THREE.Mesh(
        new THREE.RingGeometry(1.1, 1.6, 20),
        new THREE.MeshBasicMaterial({ color: 0x38e8ff, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false })
      );
      pad.rotation.x = -Math.PI / 2; pad.position.y = 0.12;
      rg.add(pole); rg.add(tip); rg.add(pad);
      rg.position.set(rd.p.x, Math.max(0.2, ry), rd.p.z);
      GAME.scene.add(rg);
      relayObjs.push({ key: rd.key, label: rd.label, code: rd.code, x: rd.p.x, z: rd.p.z, grp: rg, tipMat: tipMat, padMat: pad.material });
    }
  }

  function buildKraken() {
    krakenGrp = new THREE.Group();
    var skin = new THREE.MeshLambertMaterial({ color: 0x0f2529 });
    for (var k = 0; k < 3; k++) {
      var hump = new THREE.Mesh(new THREE.SphereGeometry(2.4 - k * 0.35, 10, 8), skin);
      hump.scale.set(0.85, 0.75, 1.6);
      hump.position.set(0, 0.3, -4.5 + k * 4.5);
      krakenGrp.add(hump);
      var fin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.2, 5), skin);
      fin.position.set(0, 2.0 - k * 0.2, -4.5 + k * 4.5);
      krakenGrp.add(fin);
    }
    var eyeMat = new THREE.MeshBasicMaterial({ color: 0xffe14f });
    var eL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), eyeMat); eL.position.set(-0.75, 1.35, 5.8);
    var eR = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), eyeMat); eR.position.set(0.75, 1.35, 5.8);
    krakenGrp.add(eL); krakenGrp.add(eR);
    krakenGrp.position.set(495, -4, 132);
    krakenGrp.visible = false;
    GAME.scene.add(krakenGrp);
  }

  function init() {
    if (inited || !GAME.scene) return;
    inited = true;
    ensureUI();
    buildUFO();
    buildGhostAndRelics();
    buildPhantomCar();
    buildMaduraDishAndRelays();
    buildKraken();
  }

  function updateTrackerHUD(msg) {
    if (!trackerEl || !trackerText) return;
    if (msg) {
      trackerText.innerHTML = msg;
      trackerEl.style.display = 'flex';
    } else {
      trackerEl.style.display = 'none';
    }
  }

  function update(dt) {
    if (!inited || !GAME.started) return;
    var t = GAME.time, P = GAME.player;
    var df = typeof GAME.timeOfDay === 'number' ? GAME.timeOfDay : 0.5;
    var rain = GAME.weather ? GAME.weather.rain : 0;
    var mist = GAME.weather ? GAME.weather.mist : 0;
    var isNight = df < 0.36;

    // Decoder countdown runs even while modal pauses gameplay
    if (decoderOpen) {
      decoderTimer -= dt;
      var te = document.getElementById('dec-timer');
      if (te) {
        te.textContent = '⏱ ' + Math.max(0, Math.ceil(decoderTimer)) + 's';
        te.style.color = decoderTimer < 12 ? '#ff4d6a' : '#ffaa2b';
      }
      if (decoderTimer <= 0) {
        lethalTrap('💥 WAKTU DEKODER HABIS! Panel Tegangan Tinggi Madura meledak!', 'shock', 0xffaa2b);
      }
      return;
    }

    // Active letterbox cutscene override
    if (cut) {
      cut.t += dt;
      if (GAME.cameraObj) {
        GAME.cameraObj.position.set(cut.camPos[0], cut.camPos[1], cut.camPos[2]);
        GAME.cameraObj.lookAt(cut.lookAt[0], cut.lookAt[1], cut.lookAt[2]);
      }
      if (cut.lines.length > 1 && cutSub) {
        var li = Math.min(cut.lines.length - 1, Math.floor((cut.t / cut.dur) * cut.lines.length));
        cutSub.textContent = cut.lines[li];
      }
      if (cut.onTick) cut.onTick(cut.t, dt);
      if (cut.t >= cut.dur) {
        var doneFn = cut.onDone;
        cut = null;
        if (cutOverlay) cutOverlay.style.display = 'none';
        if (doneFn) doneFn();
      }
      return;
    }

    // Reset active curses/rituals cleanly on death
    if (!P || P.state !== 'alive') {
      if (curse.active) { curse.active = false; curse.step = 0; if (frostEl) frostEl.style.opacity = '0'; }
      if (ufoRitual.active) { ufoRitual.active = false; ufoRitual.step = 0; }
      updateTrackerHUD('');
      return;
    }

    // Fade alien plasma laser visual if recently fired
    if (ufoRitual.laserT > 0) {
      ufoRitual.laserT -= dt;
      if (ufoLaser) ufoLaser.visible = ufoRitual.laserT > 0;
    }

    if (P.interior) { updateTrackerHUD(''); return; }
    var F = GAME.focus();
    var activeHudMsg = '';

    // =========================================================================
    // 1. COMPLEX PUZZLE: UFO OBSERVATORIUM PULAU MADURA (3-Crystal Ritual, Lethal!)
    // =========================================================================
    if (ufoGrp) {
      var islaReadyUfo = !GAME.isla || GAME.isla.isOpen();
      var ufoOn = islaReadyUfo && (isNight || rain > 0.25) && t >= ufoCD;
      ufoGrp.visible = ufoOn;
      for (var bi = 0; bi < ufoBeacons.length; bi++) {
        var bc = ufoBeacons[bi];
        bc.grp.visible = ufoOn;
        if (ufoOn) {
          bc.crys.rotation.y += dt * (bc.lit ? 4.5 : 1.4);
          bc.crys.position.y = 1.45 + Math.sin(t * 2.5 + bi) * 0.18;
          bc.ring.material.opacity = bc.lit ? 0.95 : (0.45 + 0.25 * Math.sin(t * 3 + bi));
        }
      }
      if (ufoOn) {
        ufoGrp.rotation.y += dt * 1.1;
        ufoGrp.position.y = ufoBaseY + 33 + Math.sin(t * 1.6) * 1.6;
        if (ufoBeam) ufoBeam.material.opacity = (ufoRitual.step >= 3 ? 0.42 : 0.14) + 0.08 * Math.sin(t * 5);

        var du = Math.hypot(F.x - ufoPos.x, F.z - ufoPos.z);
        if (du < 36 && !ufoRitual.active) {
          GAME.hud.setPoiHint('🛸 PRASASTI UFO: Sentuh 3 Kristal dalam 45s — Urutan: DARAH SENJA (MERAH) → EMAS → LANGIT (CYAN). Salah = MATI!');
        }

        // Check interaction with each of the 3 crystal pylons
        if (du < 30 && !P.inCar && Math.abs(P.pos.y - ufoBaseY) < 4.5) {
          for (var bj = 0; bj < ufoBeacons.length; bj++) {
            var b = ufoBeacons[bj];
            var db = Math.hypot(P.pos.x - b.x, P.pos.z - b.z);
            if (db > 2.8) b.armed = true;
            if (b.armed && db < 1.85 && !b.lit) {
              b.armed = false;
              if (b.order === ufoRitual.step) {
                if (!ufoRitual.active) { ufoRitual.active = true; ufoRitual.timer = 45; }
                b.lit = true;
                ufoRitual.step++;
                playMysterySfx('chime');
                GAME.hud.message('💎 Kristal ' + b.label + ' terselaraskan (' + ufoRitual.step + '/3)!', 2.8);
                if (ufoRitual.step >= 3) {
                  // ALL 3 CRYSTALS ALIGNED -> ABDUCTION CUTSCENE + REWARD!
                  ufoRitual.active = false;
                  ufoRitual.step = 0;
                  for (var bk = 0; bk < ufoBeacons.length; bk++) ufoBeacons[bk].lit = false;
                  ufoCD = t + 120;
                  playMysterySfx('ufo');
                  var startY = P.pos.y;
                  startCutscene({
                    dur: 5.0,
                    title: '🛸 RITUAL OBSERVATORIUM MADURA · PERISAI UFO TERBUKA',
                    camPos: [ufoPos.x + 18, ufoBaseY + 12, ufoPos.z - 18],
                    lookAt: [ufoPos.x, ufoBaseY + 14, ufoPos.z],
                    lines: [
                      'Ketiga kristal bersinar serentak! Perisai UFO terbuka dan sinar hijau menyedot Johan ke langit!',
                      'TRANSMISI ALIEN: "UJI KECERDASAN LULUS... SUBJEK #06 JOHAN LAYAK MENERIMA HADIAH KOSMIK."'
                    ],
                    onTick: function (ct) {
                      P.pos.y = startY + Math.sin(Math.min(1, ct / 5.0) * Math.PI) * 8.0;
                      if (P.mesh) P.mesh.position.y = P.pos.y;
                      if (ufoGrp) ufoGrp.rotation.y += 0.09;
                    },
                    onDone: function () {
                      P.pos.y = startY;
                      if (P.mesh) P.mesh.position.y = startY;
                      P.health = 100; P.armor = 100;
                      rewardMystery('ufo_madura', '🛸 Ritual UFO Puncak Madura terpecahkan (+Full HP & Armor)');
                    }
                  });
                  return;
                }
              } else {
                // WRONG CRYSTAL ORDER -> LETHAL ALIEN PLASMA LASER!
                for (var br = 0; br < ufoBeacons.length; br++) ufoBeacons[br].lit = false;
                ufoRitual.laserT = 1.4;
                if (ufoLaser) ufoLaser.visible = true;
                lethalTrap('☢️ URUTAN KRISTAL SALAH (' + b.label + ')! UFO menembakkan Laser Plasma Mematikan!', 'laser', 0xff1e2d);
                return;
              }
            }
          }
        }

        if (ufoRitual.active) {
          ufoRitual.timer -= dt;
          activeHudMsg = '🛸 <b>RITUAL UFO:</b> ' + ufoRitual.step + '/3 Kristal · ⏱ <b style="color:#ff4d6a;">' + Math.ceil(ufoRitual.timer) + 's</b> (Salah/Habis = MATI!)';
          if (ufoRitual.timer <= 0) {
            for (var bt = 0; bt < ufoBeacons.length; bt++) ufoBeacons[bt].lit = false;
            ufoRitual.laserT = 1.4;
            if (ufoLaser) ufoLaser.visible = true;
            lethalTrap('☢️ WAKTU RITUAL UFO HABIS! Sinar plasma alien memanggang teras Observatorium!', 'laser', 0xff1e2d);
            return;
          }
        }
      }
    }

    // =========================================================================
    // 2. COMPLEX PUZZLE: KUTUKAN NONI BELANDA KAYUTANGAN 1928 (3 Relics, Hot/Cold, Lethal!)
    // =========================================================================
    if (ghostGrp) {
      var ghostOn = (df < 0.34 || curse.active) && t >= ghostCD;
      ghostGrp.visible = ghostOn;
      if (ghostOn) {
        ghostGrp.position.y = 0.25 + Math.sin(t * 2.2) * 0.14;
        ghostMats[0].opacity = 0.42 + 0.2 * Math.sin(t * 3.5);
        var dg = Math.hypot(F.x - (-95), F.z - (-50));

        // Start Curse Ritual on first contact
        if (!curse.active && dg < 9.5 && !P.inCar) {
          curse.active = true;
          curse.step = 0;
          curse.timer = 210; // 3.5 minutes
          curse.fails = 0;
          for (var r0 = 0; r0 < relicObjs.length; r0++) relicObjs[r0].armed = true;
          playMysterySfx('ghost');
          startCutscene({
            dur: 4.6,
            title: '👻 KUTUKAN KAYUTANGAN 1928 · PERJANJIAN ARWAH',
            camPos: [-87, 2.2, -44],
            lookAt: [-95, 1.3, -50],
            lines: [
              'Udara mendadak membeku... Noni 1928 mengikat nyawamu dalam kutukan malam!',
              'NONI 1928: "Temukan 3 Relikku BERURUTAN (I→II→III) sebelum fajar & kembali ke sini, atau nyawamu jadi milikku!"'
            ],
            onDone: function () {
              GAME.hud.message('👻 KUTUKAN 1928 AKTIF! Cek Jurnal untuk 3 teka-teki Relik — ikuti Detektor Suhu & jangan salah urutan!', 6.0);
            }
          });
          return;
        }

        // Complete Curse Ritual when returning with all 3 relics
        if (curse.active && curse.step >= 3 && dg < 10.0) {
          curse.active = false;
          curse.step = 0;
          if (frostEl) frostEl.style.opacity = '0';
          ghostCD = t + 120;
          playMysterySfx('ghost');
          startCutscene({
            dur: 4.5,
            title: '👻 KUTUKAN 1928 TERANGKAT · ARSIP KAYUTANGAN',
            camPos: [-87, 2.2, -44],
            lookAt: [-95, 1.3, -50],
            lines: [
              'Ketiga relik bercahaya lembut — kutukan dingin di sekeliling Kayutangan mencair.',
              'NONI 1928: "Terima kasih, nak... Ambillah peti koin antik ini dan Jimat 1928 sebagai penjagamu."'
            ],
            onTick: function (ct) {
              if (ghostMats[0]) ghostMats[0].opacity = Math.max(0, 0.7 * (1 - ct / 4.5));
            },
            onDone: function () {
              ghostGrp.visible = false;
              rewardMystery('noni_kayutangan', '👻 Kutukan Noni 1928 berhasil dipecahkan (+Jimat 1928)');
            }
          });
          return;
        }
      }

      // Active Curse Timer, Dawn Fail Check, Hot/Cold Detector & 3 Relics
      for (var ri = 0; ri < relicObjs.length; ri++) {
        var ro = relicObjs[ri];
        var showRelic = curse.active && ri >= curse.step;
        ro.grp.visible = showRelic;
        if (showRelic) {
          ro.orb.rotation.y += dt * 2.2;
          ro.orb.position.y = 0.9 + Math.sin(t * 3 + ri) * 0.16;
          var dr = Math.hypot(F.x - ro.x, F.z - ro.z);
          if (dr > 3.5) ro.armed = true;
          if (ro.armed && dr < 2.3) {
            ro.armed = false;
            if (ri === curse.step) {
              curse.step++;
              playMysterySfx('chime');
              GAME.hud.message('✨ ' + ro.name + ' ditemukan (' + curse.step + '/3)! ' + (curse.step >= 3 ? 'Segera kembali ke Noni di Kayutangan!' : 'Cari relik urutan berikutnya!'), 4.5);
            } else {
              curse.fails++;
              if (curse.fails >= 2) {
                lethalTrap('💀 SALAH URUTAN RELIK 2x! Amarah Noni 1928 merenggut nyawamu!', 'curse_kill', 0x60a5fa);
                return;
              }
              playMysterySfx('shock');
              GAME.cameraShake = Math.max(GAME.cameraShake || 0, 0.8);
              if (GAME.playerDamage) GAME.playerDamage(50, 'explosion');
              GAME.hud.message('🥶 SALAH URUTAN RELIK (-50 HP)! Baca urutan I→II→III di Jurnal — 1 salah lagi MATI!', 5.0);
            }
          }
        }
      }

      if (curse.active) {
        curse.timer -= dt;
        if (frostEl) frostEl.style.opacity = String(0.45 + 0.2 * Math.sin(t * 2.5));
        var targetX = curse.step < 3 ? relicObjs[curse.step].x : -95;
        var targetZ = curse.step < 3 ? relicObjs[curse.step].z : -50;
        var distT = Math.hypot(F.x - targetX, F.z - targetZ);
        var tempLabel = distT < 25 ? '<b style="color:#38e8ff;">🥶 MEMBEKU (Sangat Dekat!)</b>'
          : distT < 70 ? '<b style="color:#60a5fa;">❄️ DINGIN (Mendekat)</b>'
          : distT < 170 ? '<b style="color:#cbd5e1;">🌬️ SEJUK</b>'
          : '<b style="color:#fbbf24;">🔥 HANGAT (Jauh)</b>';
        var stepStr = curse.step < 3 ? ('Relik ' + (curse.step + 1) + '/3 · ' + tempLabel) : '<b style="color:#4ade80;">KEMBALI KE NONI KAYUTANGAN!</b>';
        activeHudMsg = '👻 <b>KUTUKAN 1928:</b> ' + stepStr + ' · ⏱ ' + Math.ceil(curse.timer) + 's';

        if (curse.timer <= 0 || df > 0.58) {
          lethalTrap(df > 0.58 ? '💀 FAJAR TIBA SEBELUM KUTUKAN SELESAI! Arwah 1928 menarik nyawamu!' : '💀 WAKTU KUTUKAN 1928 HABIS! Johan tewas membeku!', 'curse_kill', 0x93c5fd);
          return;
        }
      } else if (frostEl) {
        frostEl.style.opacity = '0';
      }
    }

    // =========================================================================
    // 3. COMPLEX PUZZLE: STASIUN SINYAL ANGKA MADURA (3 Relays + 6-Digit Lethal Decoder!)
    // =========================================================================
    if (dishGrp) {
      var islaReady = !GAME.isla || GAME.isla.isOpen();
      dishGrp.visible = islaReady;
      var hacked = hackedRelays();
      for (var rli = 0; rli < relayObjs.length; rli++) {
        var rl = relayObjs[rli];
        rl.grp.visible = islaReady;
        if (islaReady) {
          var isDoneR = !!hacked[rl.key];
          rl.tipMat.color.setHex(isDoneR ? 0x4ade80 : ((Math.floor(t * 3 + rli) % 2) ? 0x38e8ff : 0xff2244));
          rl.padMat.color.setHex(isDoneR ? 0x4ade80 : 0x38e8ff);
          var drl = Math.hypot(F.x - rl.x, F.z - rl.z);
          if (drl < 16 && !isDoneR) GAME.hud.setPoiHint('📡 RELAY SINYAL MADURA (' + rl.label + ') — dekati lingkaran biru untuk retas kode!');
          if (drl < 2.8 && !isDoneR) {
            hacked[rl.key] = true;
            if (GAME.save) GAME.save();
            playMysterySfx('radio');
            GAME.hud.message('📡 RELAY ' + rl.label + ' DIRETAS! Digit Kode = [' + rl.code + '] (' + relayCount() + '/3 Relay). Cek Jurnal!', 5.5);
          }
        }
      }

      if (islaReady) {
        if (dishBeacon) dishBeacon.visible = (Math.floor(t * 3) % 2) === 0;
        for (var r = 0; r < dishRings.length; r++) {
          var dr = dishRings[r], cy = ((t * 0.55 + dr.phase) % 1);
          dr.mesh.position.y = 8.2 + cy * 14;
          dr.mesh.scale.setScalar(1 + cy * 3.5);
          dr.mesh.material.opacity = (1 - cy) * 0.55;
        }
        var dd = Math.hypot(F.x - dishPos.x, F.z - dishPos.z);
        if (dd < 24 && t >= dishCD) {
          var rc = relayCount();
          GAME.hud.setPoiHint(rc < 3
            ? '📡 STASIUN ANGKA MADURA (' + rc + '/3 Relay diretas) — Injak lingkaran kuning untuk buka Panel Dekoder (Awas: salah 2x = MATI!)'
            : '📡 SEMUA 3 RELAY TERKUMPUL! Injak lingkaran kuning di kaki menara untuk pecahkan Panel Dekoder!');
        }
        if (dd < 3.0 && t >= dishCD && !P.inCar) {
          openDecoder();
          return;
        }
      }
    }

    // =========================================================================
    // 4. CLASSIC EXPLORATION: MOBIL HANTU PANDANLANDUNG (-340, 260)
    // =========================================================================
    if (phantomGrp) {
      var phOn = isNight && t >= phantomCD;
      phantomGrp.visible = phOn;
      if (phOn) {
        phantomAng += dt * 0.42;
        var px = -340 + Math.cos(phantomAng) * 26;
        var pz = 260 + Math.sin(phantomAng) * 26;
        phantomGrp.position.set(px, 0.18, pz);
        phantomGrp.rotation.y = -phantomAng;
        var dp = Math.hypot(F.x - px, F.z - pz);
        if (dp < 28 && dp > 7 && Math.floor(t * 2) % 9 === 0) GAME.hud.setPoiHint('🚗 Mobil hitam tanpa sopir berlampu merah melaju sendiri di dekatmu...');
        if (dp < 6.0) {
          phantomCD = t + 90;
          phantomGrp.visible = false;
          playMysterySfx('ghost');
          GAME.cameraShake = Math.max(GAME.cameraShake || 0, 0.35);
          rewardMystery('phantom_car', '🚗 Mobil Hantu Pandanlandung lenyap jadi asap ungu meninggalkan peti tunai');
        }
      }
    }

    // =========================================================================
    // 5. CLASSIC EXPLORATION: MONSTER LAUT SELAT MADURA (495, 132)
    // =========================================================================
    if (krakenGrp) {
      var krOn = (df < 0.48 || mist > 0.15) && t >= krakenCD;
      krakenGrp.visible = krOn;
      if (krOn) {
        var surf = Math.sin(t * 0.55);
        krakenGrp.position.y = -2.2 + Math.max(0, surf) * 2.5;
        krakenGrp.position.z = 132 + Math.sin(t * 0.35) * 18;
        krakenGrp.rotation.y = Math.cos(t * 0.35) * 0.35;
        var dk = Math.hypot(F.x - krakenGrp.position.x, F.z - krakenGrp.position.z);
        if (dk < 65 && surf > 0.3) GAME.hud.setPoiHint('🐉 Bayangan raksasa bermata kuning muncul di perairan Jembatan Suramadu!');
        if (dk < 28 && surf > 0.2) {
          krakenCD = t + 90;
          playMysterySfx('roar');
          GAME.cameraShake = Math.max(GAME.cameraShake || 0, 0.3);
          rewardMystery('monster_selat', '🐉 Monster Laut Selat Madura berhasil ditemui! Konten viral kota');
        }
      }
    }

    updateTrackerHUD(activeHudMsg);
  }

  function getClue() {
    var unseen = DEFS.filter(function (d) { return !isFound(d.id); });
    if (!unseen.length) {
      return 'Legenda sejati! Semua 5 Misteri Malang Raya & Pulau Madura sudah kamu pecahkan semua!';
    }
    var pick = unseen[Math.floor(Math.random() * unseen.length)];
    return '[' + pick.area + '] ' + pick.clue + ' (' + foundCount() + '/' + DEFS.length + ' misteri)';
  }

  return {
    init: init,
    update: update,
    getClue: getClue,
    openJournal: openJournal,
    closeJournal: closeJournal,
    openDecoder: openDecoder,
    get found() { return foundCount(); },
    get total() { return DEFS.length; },
    get activeCutscene() { return !!cut; },
    get curseActive() { return curse.active; },
    get relayCount() { return relayCount(); }
  };
})();
