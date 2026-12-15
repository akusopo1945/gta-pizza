GAME.hud = (function () {
  // the line a route is drawn in, on the big map and on the radar: a fifth
  // heavier than it was, so it can be followed at a glance rather than found
  var ROUTE_W = 3.0, RADAR_ROUTE_W = 2.9;
  var el = {}, api = {};
  var lastClock = -1;
  // what the per-tick readouts last wrote, so a tick that changes nothing
  // builds no strings and touches no styles
  var lastHealthW = -1, lastArmorW = -1, lastAirPct = -2, lastAirCol = '', lastAirTxt = '', vehicleLine;
  var lastPoiHint = null;
  var shownCash = 0, targetCash = 0;
  var countT = 0, zoneT = 0, lastZone = '';
  var radioT = 0;
  // the star count as the HUD last drew it, so wantedChanged can tell going up
  // from coming down — nothing that calls it passes the level you were on
  var wantedShown = 0, wantedStatusNow = 'clear';
  var mapBuffer = null, MAP_S = 0.5, MAP_OX = 520, MAP_OY = 560;
  var MAP_W = 1020, MAP_H = 560;   // world -520..1520 by -560..560, at 0.5 px/m
  var dmgFlash = null;
  var PICKUP_BLIP = {
    pistol: '#eef0ff', smg: '#ffe14f', shotgun: '#ff8a3d',
    health: '#ff4d6a', armor: '#4a6cff', rifle: '#8dffd8',
    bat: '#ffd24a', knife: '#ffd24a', katana: '#ffd24a', chainsaw: '#ffd24a', grenade: '#ff8a3d', molotov: '#ff8a3d', sniper: '#8dffd8', rocket: '#ff6fb8'
  };

  function $(id) { return document.getElementById(id); }

  function init() {
    ['minimap', 'clock', 'cash', 'wanted-stars', 'health-fill', 'armor-fill', 'weapon-line', 'radio-popup', 'zone-popup',
      'msg-line', 'count-big', 'poi-hint', 'mission-hud', 'mission-title', 'mission-obj', 'mission-timer', 'title-screen', 'pause-screen',
      'wasted-screen', 'busted-screen', 'fade-layer', 'crt-layer', 'press-enter', 'title-best', 'pause-controls',
      'controls-bar', 'map-screen', 'bigmap', 'map-clear', 'map-close', 'pager', 'pager-face', 'pager-from', 'pager-text', 'enter-hint']
      .forEach(function (id) { el[id] = $(id); });
    var stars = '';
    for (var i = 0; i < 6; i++) stars += '<span>★</span>';
    el['wanted-stars'].innerHTML = stars;
    paintKeyHelp();

    dmgFlash = document.createElement('div');
    dmgFlash.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:22;background:radial-gradient(ellipse at center, transparent 55%, rgba(255,30,60,.45) 100%);opacity:0;transition:opacity .35s;';
    document.body.appendChild(dmgFlash);

    buildMapBuffer();
    targetCash = shownCash = GAME.player.cash;
    updateCashText();
    // The trophy shelf, in plain words: how many marked missions have a
    // personal best on file, out of how many exist — "Best runs saved: 7"
    // answered a question nobody asked. While the channel is still closed,
    // the same count doubles as the road to the island, so say that too.
    var bests = GAME.bests || {};
    var defs = (GAME.missions && GAME.missions.DEFS) || [];
    var beaten = 0;
    for (var di = 0; di < defs.length; di++) if (bests[defs[di].id] !== undefined) beaten++;
    var saveInfoText = 'Uang: Rp ' + Math.floor(GAME.player.cash).toLocaleString('id-ID') +
      (beaten ? ' · ' + beaten + ' Misi Selesai' : ' · Misi Delivery Siap') + ' · Motor Kurir HAP Siap';
    var elSaveInfo = $('title-save-info');
    if (elSaveInfo) elSaveInfo.textContent = saveInfoText;

    var titleMenuIdx = 0;
    var titleButtons = [
      $('press-enter'),
      $('btn-start-royale'),
      $('btn-menu-settings'),
      $('btn-menu-controls')
    ].filter(Boolean);

    function updateTitleMenuSel(idx) {
      if (!titleButtons.length) return;
      titleMenuIdx = (idx + titleButtons.length) % titleButtons.length;
      for (var i = 0; i < titleButtons.length; i++) {
        titleButtons[i].classList.toggle('menu-sel', i === titleMenuIdx);
      }
      if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
    }

    // Story Mode Start
    if ($('press-enter')) {
      var pe = $('press-enter');
      var triggerStory = function (e) {
        if (e) { e.stopPropagation(); if (e.type === 'touchend') e.preventDefault(); }
        if (GAME.enterFullscreen) GAME.enterFullscreen(true);
        if (GAME.lockLandscape) GAME.lockLandscape();
        if (GAME.handleResize) {
          GAME.handleResize();
          [50, 150, 300, 600, 1000].forEach(function (ms) { setTimeout(GAME.handleResize, ms); });
        }
        GAME.startGame();
      };
      pe.addEventListener('click', triggerStory);
      pe.addEventListener('touchend', triggerStory);
    }

    // Royale Mode Start
    var btnRoyale = $('btn-start-royale');
    if (btnRoyale) {
      ['click', 'touchend'].forEach(function (ev) {
        btnRoyale.addEventListener(ev, function (e) {
          e.stopPropagation();
          if (e.type === 'touchend') e.preventDefault();
          if (GAME.enterFullscreen) GAME.enterFullscreen(true);
          if (GAME.lockLandscape) GAME.lockLandscape();
          if (GAME.handleResize) {
            GAME.handleResize();
            [50, 150, 300, 600, 1000].forEach(function (ms) { setTimeout(GAME.handleResize, ms); });
          }
          if (!GAME.started) GAME.startGame(true);
          if (GAME.royale && GAME.royale.openLobby) {
            GAME.royale.openLobby();
          }
        });
      });
    }

    // Modals in Main Menu
    function openTitleModal(name) {
      var modal = $(name === 'settings' ? 'title-modal-settings' : 'title-modal-controls');
      if (modal) modal.classList.add('open');
      refreshSettingsLabels();
      if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
    }
    function closeTitleModals() {
      var m1 = $('title-modal-settings'), m2 = $('title-modal-controls');
      if (m1) m1.classList.remove('open');
      if (m2) m2.classList.remove('open');
      if (GAME.audio && GAME.audio.click) GAME.audio.click();
    }

    if ($('btn-menu-settings')) $('btn-menu-settings').addEventListener('click', function (e) { e.stopPropagation(); openTitleModal('settings'); });
    if ($('btn-menu-controls')) $('btn-menu-controls').addEventListener('click', function (e) { e.stopPropagation(); openTitleModal('controls'); });
    if ($('tmodal-settings-close')) $('tmodal-settings-close').addEventListener('click', closeTitleModals);
    if ($('tmodal-settings-back')) $('tmodal-settings-back').addEventListener('click', closeTitleModals);
    if ($('tmodal-controls-close')) $('tmodal-controls-close').addEventListener('click', closeTitleModals);
    if ($('tmodal-controls-back')) $('tmodal-controls-back').addEventListener('click', closeTitleModals);

    // Settings inside Title Modal
    function refreshSettingsLabels() {
      var gfxBtn = $('topt-gfx');
      if (gfxBtn) {
        var mapGfx = { high: 'TINGGI (Ultra)', medium: 'SEDANG (Seimbang)', low: 'RENDAH (Hemat Baterai)' };
        gfxBtn.textContent = mapGfx[GAME.quality] || (GAME.quality ? GAME.quality.toUpperCase() : 'TINGGI (Ultra)');
      }
      var joyBtn = $('topt-joy');
      if (joyBtn && GAME.touch) {
        joyBtn.textContent = GAME.touch.floatingStick ? 'DINAMIS (Ikuti Sentuhan)' : 'STATIS (Pojok Layar)';
      }
      var postBtn = $('topt-post');
      if (postBtn) {
        var mapPost = { off: 'MATI (Asli)', fx: 'HALUS', cinematic: 'SINEMATIK' };
        postBtn.textContent = mapPost[(GAME.post && GAME.post.mode) || 'off'] || 'MATI (Asli)';
      }
      var shakeBtn = $('topt-shake');
      if (shakeBtn) {
        shakeBtn.textContent = GAME.prefs && GAME.prefs.noShake ? 'NONAKTIF' : 'AKTIF';
      }
      var audioBtn = $('topt-audio');
      if (audioBtn) {
        // GAME.muted never existed: the switch lives on GAME.audio, so this
        // label read undefined and said AKTIF while the game was silent.
        audioBtn.textContent = (GAME.audio && GAME.audio.muted) ? 'BUNGKAM' : 'AKTIF';
      }
    }
    refreshSettingsLabels();

    if ($('topt-gfx')) {
      $('topt-gfx').addEventListener('click', function (e) {
        e.stopPropagation();
        var order = ['high', 'medium', 'low'];
        var cur = GAME.quality || 'high';
        var nextQ = order[(order.indexOf(cur) + 1) % order.length];
        if (GAME.setQuality) GAME.setQuality(nextQ);
        refreshSettingsLabels();
        if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
      });
    }
    if ($('topt-post')) {
      $('topt-post').addEventListener('click', function (e) {
        e.stopPropagation();
        if (GAME.post && GAME.post.cycle) GAME.post.cycle();
        GAME.prefs = GAME.prefs || {};
        GAME.prefs.post = GAME.post ? GAME.post.mode : 'off';
        GAME.prefs.postTouched = true;
        if (GAME.save) GAME.save();
        refreshSettingsLabels();
        if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
      });
    }
    if ($('topt-joy')) {
      $('topt-joy').addEventListener('click', function (e) {
        e.stopPropagation();
        if (GAME.touch && GAME.touch.setFloatingStick) {
          GAME.touch.setFloatingStick(!GAME.touch.floatingStick);
        }
        refreshSettingsLabels();
        if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
      });
    }
    if ($('topt-shake')) {
      $('topt-shake').addEventListener('click', function (e) {
        e.stopPropagation();
        GAME.prefs = GAME.prefs || {};
        GAME.prefs.noShake = !GAME.prefs.noShake;
        if (GAME.save) GAME.save();
        refreshSettingsLabels();
        if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
      });
    }
    if ($('topt-audio')) {
      $('topt-audio').addEventListener('click', function (e) {
        e.stopPropagation();
        if (GAME.hud && GAME.hud.toggleMute) GAME.hud.toggleMute();
        refreshSettingsLabels();
        if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
      });
    }

    // Title menu keyboard & gamepad navigation helper
    api.titleMenuKey = function (code) {
      var m1 = $('title-modal-settings'), m2 = $('title-modal-controls');
      var modalOpen = (m1 && m1.classList.contains('open')) || (m2 && m2.classList.contains('open'));
      if (modalOpen) {
        if (code === 'Escape' || code === 'KeyB') {
          closeTitleModals();
          return true;
        }
        return true;
      }
      if (code === 'ArrowUp' || code === 'KeyW') {
        updateTitleMenuSel(titleMenuIdx - 1);
        return true;
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        updateTitleMenuSel(titleMenuIdx + 1);
        return true;
      }
      if (code === 'Enter' || code === 'Space') {
        if (titleButtons[titleMenuIdx]) titleButtons[titleMenuIdx].click();
        return true;
      }
      return false;
    };

    // the in-game dialog's buttons; clicks must not fall through to whatever
    // screen is underneath (the pause screen resumes on any tap)
    ['click', 'touchend'].forEach(function (ev) {
      $('game-modal').addEventListener(ev, function (e) { e.stopPropagation(); e.preventDefault(); });
      $('game-modal-ok').addEventListener(ev, function (e) { e.stopPropagation(); e.preventDefault(); closeDialog(true); });
      $('game-modal-cancel').addEventListener(ev, function (e) { e.stopPropagation(); e.preventDefault(); closeDialog(false); });
    });

    // pause: RESUME, Esc, or a click or tap on the empty screen around the
    // menu carries on. Only the empty part: a press that just missed a button
    // (within a finger's width of one, which covers every gap between them)
    // does nothing, and neither does a drag that scrolled a short screen.
    var NEAR_MISS = 16;
    function offTheButtons(x, y) {
      var bs = el['pause-screen'].querySelectorAll('.mbtn');
      for (var i = 0; i < bs.length; i++) {
        var r = bs[i].getBoundingClientRect();
        if (!r.width) continue;   // hidden (ABANDON with nothing running)
        if (x > r.left - NEAR_MISS && x < r.right + NEAR_MISS && y > r.top - NEAR_MISS && y < r.bottom + NEAR_MISS) return false;
      }
      return true;
    }
    function pauseBackground(e, x, y) {
      var ps = el['pause-screen'];
      if (!GAME.paused || e.target.closest('a, input')) return false;
      if (x >= ps.getBoundingClientRect().left + ps.clientWidth) return false;   // its scrollbar
      // the card is somewhere to read, not empty screen
      var pr = $('pause-panel').getBoundingClientRect();
      if (x >= pr.left && x <= pr.right && y >= pr.top && y <= pr.bottom) return false;
      return offTheButtons(x, y);
    }
    el['pause-screen'].addEventListener('click', function (e) {
      if (pauseBackground(e, e.clientX, e.clientY)) GAME.togglePause();
    });
    var pauseTouch = null;
    el['pause-screen'].addEventListener('touchstart', function (e) {
      var t = e.changedTouches[0];
      pauseTouch = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
    }, { passive: true });
    el['pause-screen'].addEventListener('touchend', function (e) {
      var t = e.changedTouches[0], s = pauseTouch;
      pauseTouch = null;
      if (!s || Math.abs(t.clientX - s.x) > 10 || Math.abs(t.clientY - s.y) > 10) return;
      if (!pauseBackground(e, t.clientX, t.clientY)) return;
      // no synthetic click after it, to land on whatever is under the menu
      e.preventDefault();
      GAME.togglePause();
    });
    function pauseBtn(id, fn) {
      var b = $(id);
      ['click', 'touchend'].forEach(function (ev) {
        b.addEventListener(ev, function (e) { e.stopPropagation(); e.preventDefault(); fn(); });
      });
    }
    // the sections: a tap opens one in the card
    var ptabs = el['pause-screen'].querySelectorAll('.ptab[data-panel]');
    for (var pt = 0; pt < ptabs.length; pt++) (function (t) {
      pauseBtn(t.id, function () { showPausePanel(t.getAttribute('data-panel')); pauseZone = 'tabs'; paintPauseSel(); });
    })(ptabs[pt]);
    pauseBtn('pause-resume', function () { if (GAME.paused) GAME.togglePause(); });
    pauseBtn('pause-map', function () { if (GAME.paused) GAME.togglePause(); api.toggleMap(true); });
    // Lola, called up (lola.js): the way a touchscreen reaches her
    pauseBtn('pause-lola', function () { if (GAME.lola) GAME.lola.open(); });
    // the cheat box (cheats.js): codes typed in
    pauseBtn('pause-cheats', function () { if (GAME.cheats) GAME.cheats.open(); });
    // walking away from a run, for the pad and the touchscreen as much as
    // anybody (X on a keyboard): shown only with one going, and asks once
    var abandonSure = false;
    function paintAbandon() {
      // (a stranger's favour walks away the same way: strangers.js)
      var b = $('pause-abandon'), a = GAME.missions && (GAME.missions.active || (GAME.strangers && GAME.strangers.activeJob) || (GAME.heist && GAME.heist.activeJob));
      b.style.display = a ? '' : 'none';
      if (!a) return;
      var what = a.def.job ? 'CLOCK OFF' : 'ABANDON MISSION';
      b.textContent = abandonSure ? '✖ ' + what + ' — SURE?' : '✖ ' + what;
      b.classList.toggle('danger', abandonSure);
    }
    api.paintAbandon = function (reset) { if (reset) abandonSure = false; paintAbandon(); };
    // Lola's first-time tips (lola.js), off for anybody who knows the town
    function paintTips() { $('pause-tips').textContent = (GAME.lola && !GAME.lola.tips) ? '💬 LOLA\'S TIPS: OFF' : '💬 LOLA\'S TIPS: ON'; }
    pauseBtn('pause-tips', function () { if (GAME.lola) GAME.lola.setTips(!GAME.lola.tips); paintTips(); });
    paintTips();
    pauseBtn('pause-abandon', function () {
      if (!GAME.missions || !(GAME.missions.active || (GAME.strangers && GAME.strangers.busy) || (GAME.heist && GAME.heist.busy))) return;
      if (!abandonSure) { abandonSure = true; paintAbandon(); return; }
      abandonSure = false;
      if (GAME.paused) GAME.togglePause();
      GAME.missions.abandon();
    });
    // Mute is one switch however you reach it — the button here or M — and it
    // is remembered like the others. M used to flip the sound behind this
    // label's back (it still said SOUND) and nothing kept it past a reload.
    function paintMute() { $('pause-mute').textContent = GAME.audio.muted ? '🔇 MUTED' : '🔊 SOUND'; }
    api.toggleMute = function () {
      var m = GAME.audio.toggleMute();
      if (GAME.prefs) { GAME.prefs.muted = m; GAME.save(); }
      paintMute();
      return m;
    };
    pauseBtn('pause-mute', function () { api.toggleMute(); });
    // music and effects are separate taps: kill the radio and keep the crashes,
    // or the other way round. The choice is remembered.
    function paintAudioBtns() {
      $('pause-music').textContent = GAME.audio.musicOn ? '🎵 MUSIC: ON' : '🎵 MUSIC: OFF';
      $('pause-sfx').textContent = GAME.audio.sfxOn ? '💥 SFX: ON' : '💥 SFX: OFF';
    }
    pauseBtn('pause-music', function () {
      GAME.audio.setMusicOn(!GAME.audio.musicOn);
      if (GAME.prefs) { GAME.prefs.musicOff = !GAME.audio.musicOn; GAME.save(); }
      paintAudioBtns();
    });
    pauseBtn('pause-sfx', function () {
      GAME.audio.setSfxOn(!GAME.audio.sfxOn);
      if (GAME.prefs) { GAME.prefs.sfxOff = !GAME.audio.sfxOn; GAME.save(); }
      paintAudioBtns();
    });
    if (GAME.prefs) {
      if (GAME.prefs.musicOff) GAME.audio.setMusicOn(false);
      if (GAME.prefs.sfxOff) GAME.audio.setSfxOn(false);
      if (GAME.prefs.muted && !GAME.audio.muted) GAME.audio.toggleMute();
    }
    paintAudioBtns();
    paintMute();
    // Rumble sits with the other outputs and is remembered the same way. The
    // button only appears where a buzz could actually happen: a phone with the
    // API. Desktop Chrome has navigator.vibrate and no motor to run it, and a
    // switch for something that cannot occur is worse than no switch.
    function paintHapticBtn() {
      $('pause-haptic').textContent = GAME.haptics.on ? '📳 RUMBLE: ON' : '📳 RUMBLE: OFF';
    }
    if (GAME.isTouch && GAME.haptics.available) {
      pauseBtn('pause-haptic', function () {
        GAME.haptics.setOn(!GAME.haptics.on);
        // switching it on and feeling nothing reads as a promise rather than
        // as a thing that happened, so show what was just switched on
        if (GAME.haptics.on) GAME.haptics.demo();
        if (GAME.prefs) { GAME.prefs.rumbleOff = !GAME.haptics.on; GAME.save(); }
        paintHapticBtn();
      });
      if (GAME.prefs && GAME.prefs.rumbleOff) GAME.haptics.setOn(false);
      paintHapticBtn();
    } else {
      $('pause-haptic').style.display = 'none';
    }
    // How much the city fights with itself. A cycle rather than a slider,
    // because the other settings here are all buttons and a five-stop range
    // reads fine as one. It is on every platform: unlike rumble there is
    // nothing device-specific about wanting a quieter street.
    function paintChaosBtn() {
      $('pause-chaos').textContent = '🌆 CITY: ' + GAME.chaos.name;
    }
    pauseBtn('pause-chaos', function () {
      GAME.chaos.cycle();
      if (GAME.prefs) { GAME.prefs.chaos = GAME.chaos.level; GAME.save(); }
      paintChaosBtn();
      GAME.hud.message('City set to ' + GAME.chaos.name + '.', 2);
    });
    if (GAME.prefs && GAME.prefs.chaos !== undefined) GAME.chaos.set(GAME.prefs.chaos);
    paintChaosBtn();

    // Handedness, remembered like the rest. touch.init() runs before the save
    // is read, so the stored choice can only be applied from here — the same
    // reason the rumble switch above reads its pref at this point.
    function paintLeftyBtn() {
      $('pause-lefty').textContent = GAME.touch.lefty ? '🎮 CONTROLS: LEFT' : '🎮 CONTROLS: RIGHT';
    }
    function paintJoystickBtn() {
      var btn = $('pause-joystick-mode');
      if (!btn) return;
      var floating = GAME.touch && GAME.touch.floatingStick;
      btn.textContent = floating ? '🕹️ JOYSTICK: FLOATING DINAMIS' : '🕹️ JOYSTICK: STATIS TETAP';
    }
    function paintPadRumbleBtn() {
      var btn = $('pause-pad-rumble');
      if (!btn) return;
      var on = GAME.haptics && GAME.haptics.padRumble;
      btn.textContent = on ? '🎮 GETARAN GAMEPAD: NYALA' : '🎮 GETARAN GAMEPAD: MATI';
    }
    if (GAME.isTouch) {
      pauseBtn('pause-lefty', function () {
        GAME.touch.setLefty(!GAME.touch.lefty);
        if (GAME.prefs) { GAME.prefs.lefty = GAME.touch.lefty; GAME.save(); }
        paintLeftyBtn();
      });
      if (GAME.prefs && GAME.prefs.lefty) GAME.touch.setLefty(true);
      paintLeftyBtn();

      pauseBtn('pause-joystick-mode', function () {
        if (GAME.touch && GAME.touch.setFloatingStick) {
          GAME.touch.setFloatingStick(!GAME.touch.floatingStick);
        }
        paintJoystickBtn();
      });
      paintJoystickBtn();
    } else {
      $('pause-lefty').style.display = 'none';
      var jb = $('pause-joystick-mode');
      if (jb) jb.style.display = 'none';
    }

    pauseBtn('pause-pad-rumble', function () {
      if (GAME.haptics && GAME.haptics.setPadRumble) {
        GAME.haptics.setPadRumble(!GAME.haptics.padRumble);
      }
      paintPadRumbleBtn();
    });
    paintPadRumbleBtn();
    pauseBtn('pause-crt', function () { GAME.hud.toggleCRT(); });
    pauseBtn('pause-keys', function () { GAME.controls.show(true); });
    // the bar of controls along the bottom, which only H could hide — out of
    // reach of a controller (touch screens never show it)
    function paintHintBar() {
      var b = $('pause-hintbar');
      if (!b) return;
      b.style.display = GAME.isTouch ? 'none' : '';
      b.textContent = GAME.prefs && GAME.prefs.hideCtl ? '💡 HINT BAR: OFF' : '💡 HINT BAR: ON';
    }
    pauseBtn('pause-hintbar', function () { api.toggleControlsBar(); });
    // Full screen from the pause screen, which is the only way a controller
    // can ask for it: every button on a pad already has a job, and the one
    // left over (the Xbox / PS / Home button) is taken by the system before
    // a page sees it. A browser goes full screen only for a gesture, and not
    // every one counts a controller's press as one; where it does not, the
    // request would just be refused, so it waits for the next click, key or
    // tap and says so.
    pauseBtn('pause-fs', function () {
      var ua = navigator.userActivation;
      if (!GAME.fullscreenEl() && GAME.canFullscreen && GAME.controls && GAME.controls.usingPad() && ua && !ua.isActive) {
        GAME.fullscreenOnNextGesture();
        GAME.hud.message('Browser butuh ketukan atau tombol untuk layar penuh — sentuh layar sekali lagi.', 5);
        return;
      }
      GAME.toggleFullscreen();
    });
    api.paintHintBar = paintHintBar;
    paintHintBar();
    // camera shake, for anyone it makes ill (remembered like the rest)
    function paintShakeBtn() { $('pause-shake').textContent = GAME.prefs && GAME.prefs.noShake ? '🎥 SHAKE: OFF' : '🎥 SHAKE: ON'; }
    pauseBtn('pause-shake', function () {
      GAME.prefs = GAME.prefs || {};
      GAME.prefs.noShake = !GAME.prefs.noShake;
      GAME.save();
      paintShakeBtn();
    });
    paintShakeBtn();
    // graphics: resolution, draw distance and crowd, in three steps (main.js)
    function paintGfxBtn() {
      var mapLabels = { high: 'TINGGI (Maksimal)', medium: 'SEDANG (Optimal)', low: 'RENDAH (Ringan/Anti-Lag)' };
      $('pause-gfx').textContent = '🖥 GRAFIK: ' + (mapLabels[GAME.quality] || GAME.quality.toUpperCase());
    }
    pauseBtn('pause-gfx', function () {
      var order = ['high', 'medium', 'low'];
      var nextQ = order[(order.indexOf(GAME.quality) + 1) % order.length];
      GAME.setQuality(nextQ);
      paintGfxBtn();
      GAME.hud.message('🖥 Pengaturan Grafik: ' + (nextQ === 'low' ? 'RENDAH (Hemat Baterai & Anti Lag)' : nextQ === 'medium' ? 'SEDANG (Seimbang)' : 'TINGGI (Ultra Visual)'), 2.5);
    });
    if (GAME.prefs && GAME.prefs.quality) GAME.setQuality(GAME.prefs.quality, true);
    // Frame finishing starts off. Older saves carry 'fx' because that used
    // to be the desktop default even though the player never chose it; move
    // those to plain rendering once. A later click is remembered explicitly.
    if (GAME.post) {
      var wantPost = GAME.prefs && GAME.prefs.post;
      if (wantPost === 'fx' && GAME.prefs && !GAME.prefs.postTouched) {
        wantPost = 'off';
        GAME.prefs.post = 'off';
        if (GAME.save) GAME.save();
      }
      GAME.post.setMode(wantPost || 'off');
    }
    paintGfxBtn();
    pauseBtn('pause-day', function () { api.refreshTimeBtn(GAME.cycleTimeMode()); });
    function paintWeatherBtn() { $('pause-weather').textContent = '🌧 WEATHER: ' + GAME.weather.mode.toUpperCase(); }
    pauseBtn('pause-weather', function () { GAME.weather.cycle(); paintWeatherBtn(); });
    if (GAME.prefs && GAME.prefs.weather) GAME.weather.setMode(GAME.prefs.weather, true);
    paintWeatherBtn();
    api.refreshTimeBtn(GAME.timeMode);
    // the save travels: export downloads a file, import reads one back and
    // reloads into the imported life
    pauseBtn('pause-export', function () {
      var blob = new Blob([GAME.exportSave()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'neon-mayhem-save.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      GAME.track('save-exported');
    });
    pauseBtn('pause-import', function () {
      // an import is an overwrite: make sure the player knows the life they
      // are living right now is about to be replaced, and offer the way out
      dialog({
        title: 'IMPORT SAVE',
        body: 'Importing REPLACES your current progress — cash, property, garage, your look, everything.\nWant to keep this life? Cancel and use EXPORT SAVE first.',
        ok: 'IMPORT & OVERWRITE', danger: true,
        onOk: function () {
          // a phone picks the file on a page with no city behind it (main.js
          // importScreen): the picker sends the tab to the background, where
          // a game this size is what Android reclaims first
          if (GAME.isTouch) { GAME.save(); location.hash = 'import'; location.reload(); return; }
          $('save-file').click();
        }
      });
    });
    pauseBtn('pause-reset', function () {
      // a reset is the import warning with no way back — so it points at the
      // way out first, then asks once more before burning it all down
      dialog({
        title: 'RESET PROGRESS',
        body: 'This erases EVERYTHING — cash, missions, stunt jumps, property, garage, your look, your photos. There is no undo.\nWant a backup? Cancel and use EXPORT SAVE first.',
        ok: 'ERASE EVERYTHING', danger: true,
        onOk: function () {
          dialog({
            title: 'LAST CHANCE',
            body: 'Wipe the save and the photo album, and start Costa Rosa from nothing?',
            ok: 'WIPE THE SAVE', danger: true,
            onOk: function () {
              GAME.track('progress-reset');
              // (the game's keys only: the origin is shared with other pages)
              try { (GAME.SAVE_KEYS || ['neonMayhemSave', 'nm_chaos']).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) { }
              // ...and the photo album with it, before the page goes
              if (GAME.photo && GAME.photo.wipe) GAME.photo.wipe(function () { location.reload(); });
              else location.reload();
            }
          });
        }
      });
    });
    $('save-file').addEventListener('change', function () {
      var f = this.files && this.files[0];
      this.value = '';
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        var r = GAME.importSave(String(rd.result));
        if (r.ok) { GAME.track('save-imported'); location.reload(); }
        else dialog({ title: 'IMPORT FAILED', body: r.why, ok: 'OK', cancel: false });
      };
      rd.onerror = function () { dialog({ title: 'IMPORT FAILED', body: 'Could not read that file.', ok: 'OK', cancel: false }); };
      rd.readAsText(f);
    });
    pauseBtn('pause-exit', function () { location.reload(); });
    // death screens: tap to skip the wait
    ['wasted-screen', 'busted-screen'].forEach(function (id) {
      ['click', 'touchend'].forEach(function (ev) {
        el[id].addEventListener(ev, function () { GAME.skipScreen = true; });
      });
    });
    // corner fullscreen button
    var fsb = $('fs-btn');
    ['click', 'touchend'].forEach(function (ev) {
      fsb.addEventListener(ev, function (e) { e.stopPropagation(); e.preventDefault(); GAME.toggleFullscreen(); });
    });
    api.refreshFsBtn();
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
      document.addEventListener(ev, function () { api.refreshFsBtn(); });
    });

    el['bigmap'].addEventListener('click', onMapClick);
    // the wheel zooms about the pointer, a drag pans (and is then not a
    // click), two fingers pinch
    el['bigmap'].addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = el.bigmap.getBoundingClientRect();
      zoomMapAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.35 : 1 / 1.35);
    }, { passive: false });
    var mapPtrs = {}, mapMoved = 0, pinchD = 0;
    el['bigmap'].addEventListener('pointerdown', function (e) {
      mapPtrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      mapMoved = 0; pinchD = 0; mapDragged = false;
    });
    el['bigmap'].addEventListener('pointermove', function (e) {
      var p = mapPtrs[e.pointerId];
      if (!p) return;
      var ids = Object.keys(mapPtrs);
      if (ids.length >= 2) {
        p.x = e.clientX; p.y = e.clientY;
        var a = mapPtrs[ids[0]], b = mapPtrs[ids[1]];
        var d = Math.hypot(a.x - b.x, a.y - b.y), r = el.bigmap.getBoundingClientRect();
        if (pinchD > 0 && d > 0) zoomMapAt((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, d / pinchD);
        pinchD = d; mapDragged = true;
        return;
      }
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      mapMoved += Math.abs(dx) + Math.abs(dy);
      if (mapMoved > 6 && mapZoom > 1) { mapDragged = true; mapPanX -= dx; mapPanY -= dy; drawBigMap(); }
    });
    el['bigmap'].addEventListener('pointermove', function (e) {
      if (Object.keys(mapPtrs).length) { hideMapTip(); return; }
      var r = el.bigmap.getBoundingClientRect();
      mapHover = { x: e.clientX - r.left, y: e.clientY - r.top };
      updateMapTip();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      el['bigmap'].addEventListener(ev, function (e) {
        delete mapPtrs[e.pointerId]; pinchD = 0;
        if (ev === 'pointerleave') { mapHover = null; hideMapTip(); }
      });
    });
    ['click', 'touchend'].forEach(function (ev) {
      $('map-zin').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); api.mapZoom(1.5); });
      $('map-zout').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); api.mapZoom(1 / 1.5); });
      if ($('map-toggle-labels')) $('map-toggle-labels').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); toggleMapLabels(); });
      if ($('map-toggle-legend')) $('map-toggle-legend').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); toggleMapLegend(); });
      if ($('map-center')) $('map-center').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); mapCenter(); });
      $('map-clear').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); GAME.nav.clear(); drawBigMap(); });
      $('map-close').addEventListener(ev, function (e) { e.preventDefault(); e.stopPropagation(); api.toggleMap(false); });
    });
    el['bigmap'].width = el['bigmap'].height = 0;
    // like the pause screen: a click on the dark around the map closes it
    ['click', 'touchend'].forEach(function (ev) {
      el['map-screen'].addEventListener(ev, function (e) {
        if (e.target === el['map-screen']) { e.preventDefault(); api.toggleMap(false); }
      });
    });

    // legend entries behave like a mixer's solo buttons: tap one to show ONLY
    // that marker family, tap again to show all. The choice persists.
    mapSolo = (GAME.prefs && GAME.prefs.mapSolo) || null;
    if (mapSolo === 'icecream') mapSolo = 'shops';   // (a save from when the depot had its own row)
    refreshLegend();
  }

  // ---------- toggleable legend ----------
  var HOSPITAL_HEX = '#f2f4f8', DEST_HEX = '#c6ff3d', DEPOT_HEX = '#ffe9b0';
  var LEGEND = [
    ['#ffd700', '⭐ Misi Utama (Lola)', 'main'],
    ['#00e676', '🟢 Pemain Lain (Online)', 'multiplayer'],
    ['#ff8a3d', '🏁 Balapan Liar', 'race'], ['#38e8ff', '🛵 Delivery Pizza', 'courier'],
    ['#ff4fa3', '💀 Rusuh Rampage', 'rampage'], ['#ff3b3b', '🎯 Buronan Takedown', 'takedown'],
    ['#26c6da', '❓ Warga Wagir', 'stranger'], ['#ffb300', '🏦 Heist Brankas', 'heist'],
    ['#c86bff', 'S — Bengkel Cat', 'respray'], [HOSPITAL_HEX, 'H — Rumah Sakit', 'hospital'], ['#5aa0ff', 'P — Kantor Polisi', 'police'],
    ['#8de0ff', '✈ Bandara · Ⓗ Helipad · ⚓ Dermaga', 'airport'],
    ['#8de8b0', '$ Toko & Properti', 'shops'],
    ['#5dff9e', '⌂ Safehouse Rumah', 'home'],
    [DEST_HEX, 'Tujuan Rute', 'dest'], ['#ffe14f', 'Objektif Aktif', 'objective']
  ];
  // Tap-to-SOLO, like muting a mixing desk: tap a legend and everything ELSE
  // is struck — only that category (plus navigation) stays on the map. Tap it
  // again (or tap another) to release/switch. Your destination and the active
  // objective are never filtered: a route you just plotted must always show.
  var mapSolo = null;
  var NAV_ALWAYS = { dest: 1, objective: 1 };
  function catVis(k) { return !!NAV_ALWAYS[k] || !mapSolo || mapSolo === k; }
  // Which helipads are shown, and whether any are. BOTH surfaces call this —
  // the big map and the radar — rather than each repeating the rule, so they
  // cannot drift apart and a check standing on it cannot pass while either
  // one disagrees. A pad is treated exactly like the airport it shares a
  // legend row with: same family, same filter, same blip.
  // (refilled, not rebuilt: the radar asks twenty times a second, and every
  // caller reads the list straight away and keeps none of it; written by
  // index and cut to length, since emptying it would drop its storage)
  var padBuf = [];
  function shownHelipads() {
    var n = 0;
    if (catVis('airport')) {
      if (GAME.city.helipad) padBuf[n++] = GAME.city.helipad;
      if (GAME.city.roofHelipad) padBuf[n++] = GAME.city.roofHelipad;
    }
    padBuf.length = n;
    return padBuf;
  }
  function pickupCat(t) { return t === 'health' ? 'health' : t === 'armor' ? 'armor' : 'weapon'; }
  function toggleCat(k) {
    if (NAV_ALWAYS[k]) return;            // navigation rows are labels, not filters
    mapSolo = mapSolo === k ? null : k;
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.mapSolo = mapSolo;
    GAME.save();
    refreshLegend();
    if (GAME.mapOpen) drawBigMap();
  }
  // The arrows (a pad's D-pad) step the solo through the families, then
  // back to all of them: the legend answered only a click or a tap.
  function stepSolo(dir) {
    var fams = LEGEND.filter(function (e) { return !NAV_ALWAYS[e[2]]; }).map(function (e) { return e[2]; });
    var i = (mapSolo ? fams.indexOf(mapSolo) : -1) + dir;
    if (i < -1) i = fams.length - 1;
    if (i >= fams.length) i = -1;
    mapSolo = i < 0 ? null : fams[i];
    GAME.prefs = GAME.prefs || {};
    GAME.prefs.mapSolo = mapSolo;
    GAME.save();
    refreshLegend();
    if (GAME.mapOpen) drawBigMap();
  }
  function refreshLegend() {
    var box = $('map-legend');
    box.innerHTML = LEGEND.map(function (e) {
      return '<span class="lgd' + (!catVis(e[2]) ? ' off' : '') + (mapSolo === e[2] ? ' sel' : '') + '" data-k="' + e[2] + '">' +
        '<i style="background:' + e[0] + '"></i>' + e[1] + '</span>';
    }).join('');
    for (var i = 0; i < box.children.length; i++) {
      // taps don't reliably become clicks in this app (same reason the pause
      // screen and fs button bind both); touchend's preventDefault also stops
      // the browser double-firing a synthetic click after it
      ['click', 'touchend'].forEach(function (ev) {
        box.children[i].addEventListener(ev, function (e) {
          e.preventDefault();
          e.stopPropagation();
          toggleCat(this.getAttribute('data-k'));
        });
      });
    }
  }

  // ---------- full-screen map ----------
  // It zooms now (wheel, pinch, the +/- buttons or keys) and pans by drag;
  // the pan is in canvas pixels at the current zoom, held inside the map.
  var mapScale = 1, mapZoom = 1, mapPanX = 0, mapPanY = 0, MAP_ZOOM_MAX = 5;
  var mapShowLabels = (function () { try { return localStorage.getItem('hap_map_labels') !== '0'; } catch (e) { return true; } })();
  var mapShowLegend = (function () { try { return localStorage.getItem('hap_map_legend') !== '0'; } catch (e) { return true; } })();
  var mapHover = null, mapHotspots = [];
  function maduraLocked() { return !!(GAME.isla && GAME.isla.isOpen && !GAME.isla.isOpen()); }
  function hideMapTip() {
    var tip = $('map-tip');
    if (tip) tip.style.display = 'none';
  }
  function updateMapTip() {
    var tip = $('map-tip');
    if (!tip || !GAME.mapOpen || !mapHotspots.length) { hideMapTip(); return; }
    var tx = null, ty = null;
    if (mapCur) {
      tx = (mapCur.x + MAP_OX) * MAP_S * mapScale - mapPanX;
      ty = (mapCur.z + MAP_OY) * MAP_S * mapScale - mapPanY;
    } else if (mapHover) {
      tx = mapHover.x; ty = mapHover.y;
    }
    if (tx === null) { hideMapTip(); return; }
    var best = null, bestD2 = 28 * 28;
    for (var i = 0; i < mapHotspots.length; i++) {
      var h = mapHotspots[i];
      var dx = h.x - tx, dy = h.y - ty, d2 = dx * dx + dy * dy;
      if (d2 < bestD2) { bestD2 = d2; best = h; }
    }
    if (!best) { hideMapTip(); return; }
    var pf = GAME.focus();
    var dist = Math.round(Math.hypot(best.wx - pf.x, best.wz - pf.z));
    tip.querySelector('.mt-name').textContent = best.name;
    tip.querySelector('.mt-sub').textContent = dist + ' m · ' + (onPad() ? '[A] set rute' : 'Klik set rute');
    tip.style.left = U.clamp(best.x, 90, (el.bigmap.width || window.innerWidth) - 90) + 'px';
    tip.style.top = Math.max(76, best.y) + 'px';
    tip.style.display = 'block';
  }
  function syncMapUI() {
    var padOn = onPad();
    var bl = $('map-toggle-labels');
    if (bl) {
      bl.classList.toggle('on', mapShowLabels);
      bl.innerHTML = (mapShowLabels ? 'LABEL: ON' : 'LABEL: OFF') + ' <kbd>' + (padOn ? 'Y' : 'L') + '</kbd>';
    }
    var bg = $('map-toggle-legend');
    if (bg) {
      bg.classList.toggle('on', mapShowLegend);
      bg.innerHTML = 'FILTER <kbd>' + (padOn ? 'D↑' : 'K') + '</kbd>';
    }
    var bc = $('map-center');
    if (bc) bc.innerHTML = 'PUSAT <kbd>' + (padOn ? 'L3' : 'V') + '</kbd>';
    var bcl = $('map-close');
    if (bcl) bcl.innerHTML = 'TUTUP <kbd>' + (padOn ? 'B' : 'Esc') + '</kbd>';
    var bcr = $('map-clear');
    if (bcr) bcr.innerHTML = 'HAPUS RUTE <kbd>' + (padOn ? 'X' : 'C') + '</kbd>';
    var dr = $('map-drawer');
    if (dr) dr.classList.toggle('collapsed', !mapShowLegend);
    var zv = $('map-zval');
    if (zv) zv.textContent = mapZoom.toFixed(1) + 'x';
    var gps = $('map-gps');
    if (gps) {
      var pf = GAME.focus();
      var tgt = GAME.nav.dest || (GAME.missions && GAME.missions.getObjectivePoint && (function () {
        var o = GAME.missions.getObjectivePoint();
        return o ? { x: o[0], z: o[1] } : null;
      })());
      if (tgt) {
        gps.style.display = 'inline-block';
        gps.textContent = 'GPS · ' + Math.round(Math.hypot(tgt.x - pf.x, tgt.z - pf.z)) + 'm';
      } else {
        gps.style.display = 'none';
      }
    }
    var meta = $('map-meta');
    if (meta && GAME.city) {
      var pf2 = GAME.focus();
      var dn = GAME.city.districtName ? GAME.city.districtName(pf2.x, pf2.z) : 'MALANG RAYA';
      meta.textContent = (dn || 'MALANG RAYA').toUpperCase() + ' · POS ' + Math.round(pf2.x) + ', ' + Math.round(pf2.z);
    }
  }
  function toggleMapLabels() {
    mapShowLabels = !mapShowLabels;
    try { localStorage.setItem('hap_map_labels', mapShowLabels ? '1' : '0'); } catch (e) {}
    syncMapUI();
    if (GAME.mapOpen) drawBigMap();
  }
  function toggleMapLegend() {
    mapShowLegend = !mapShowLegend;
    try { localStorage.setItem('hap_map_legend', mapShowLegend ? '1' : '0'); } catch (e) {}
    syncMapUI();
  }
  function mapCenter() {
    if (!GAME.mapOpen) return;
    mapCentreOnYou = true;
    if (mapCur) { var f = GAME.focus(); mapCur.x = f.x; mapCur.z = f.z; }
    drawBigMap();
  }
  // The map is a pause screen: GAME.frame stops while it is open, so every
  // pulse drawn from GAME.time froze solid. Wall-clock time keeps the rings
  // breathing on the map even though the world behind them is stopped.
  var uiT0 = (window.performance && performance.now) ? performance.now() : Date.now();
  function uiT() { return (((window.performance && performance.now) ? performance.now() : Date.now()) - uiT0) / 1000; }
  var mapDragged = false, mapCentreOnYou = false;
  // A cursor for a pad, in world metres. The map was a mouse screen — click
  // to route, wheel to zoom — and a controller could open it and close it
  // and nothing in between. The left stick moves this; A routes to it.
  var mapCur = null;
  // where each district's name is written on the big map
  var DISTRICT_LABELS = [
    ['SITIREJO (HAP PIZZA)', 262, -230],
    ['SUKUN', -100, -150],
    ['MENDALANWANGI', -330, 330],
    ['WAGIR', 40, 330],
    ['PANDANLANDUNG', -340, -320]
  ];
  // Isla Verde's districts, named on the map the way Costa Rosa's are. They
  // were only ever named on the HUD as you drove through; the map left the
  // island blank. Found once by sampling the island's land and labelling the
  // middle of each district's ground (the sample nearest its centre, so a
  // curved district is never named out at sea).
  var islaLabels = null;
  function islaDistrictLabels() {
    if (islaLabels) return islaLabels;
    var I = GAME.isla, B = GAME.city.isla && GAME.city.isla.bounds;
    if (!I || !I.districtName || !B) return [];
    islaLabels = [];
    var acc = {}, order = [];
    for (var x = B.cx - B.rx * 1.2; x <= B.cx + B.rx * 1.2; x += 12) {
      for (var z = B.cz - B.rz * 1.2; z <= B.cz + B.rz * 1.2; z += 12) {
        if (!I.contains(x, z) || GAME.city.isInWater(x, z)) continue;
        var n = I.districtName(x, z);
        if (!acc[n]) { acc[n] = { x: 0, z: 0, n: 0, pts: [] }; order.push(n); }
        acc[n].x += x; acc[n].z += z; acc[n].n++; acc[n].pts.push(x, z);
      }
    }
    order.forEach(function (n) {
      var a = acc[n], cx = a.x / a.n, cz = a.z / a.n, bx = cx, bz = cz, bd = 1e18;
      for (var i = 0; i < a.pts.length; i += 2) {
        var d = U.dist2(a.pts[i], a.pts[i + 1], cx, cz);
        if (d < bd) { bd = d; bx = a.pts[i]; bz = a.pts[i + 1]; }
      }
      islaLabels.push([n.toUpperCase(), bx, bz]);
    });
    return islaLabels;
  }
  function clampMapPan(cv) {
    var mw = MAP_W * mapScale, mh = MAP_H * mapScale;
    mapPanX = mw <= cv.width ? -(cv.width - mw) / 2 : U.clamp(mapPanX, 0, mw - cv.width);
    mapPanY = mh <= cv.height ? -(cv.height - mh) / 2 : U.clamp(mapPanY, 0, mh - cv.height);
  }
  // zoom by `f` keeping the map point under canvas pixel (cx, cy) where it is
  function zoomMapAt(cx, cy, f) {
    var z1 = U.clamp(mapZoom * f, 1, MAP_ZOOM_MAX);
    if (z1 === mapZoom) return;
    var k = z1 / mapZoom;
    mapPanX = (cx + mapPanX) * k - cx;
    mapPanY = (cy + mapPanY) * k - cy;
    mapZoom = z1;
    drawBigMap();
  }
  // The map is a pause screen: the sim loop stops while it is open, so the
  // rings, the pulse and the objective beacon had nothing to move them.
  // A small loop of its own keeps the map alive without waking the world.
  var mapLoopId = 0, mapLoopLast = 0;
  function startMapLoop() {
    if (mapLoopId) return;
    var step = function (now) {
      mapLoopId = requestAnimationFrame(step);
      if (!GAME.mapOpen) { mapLoopId = 0; return; }
      if (now - mapLoopLast < 66) return;   // ~15 fps is plenty for a pulse
      mapLoopLast = now;
      drawBigMap();
    };
    mapLoopId = requestAnimationFrame(step);
  }
  function stopMapLoop() {
    if (!mapLoopId) return;
    cancelAnimationFrame(mapLoopId);
    mapLoopId = 0;
  }
  function drawBigMap() {
    var cv = el.bigmap;
    var frame = $('map-frame');
    cv.width = (frame && frame.clientWidth) ? frame.clientWidth : Math.floor(window.innerWidth * 0.9);
    cv.height = (frame && frame.clientHeight) ? frame.clientHeight : Math.floor(window.innerHeight * 0.88);
    var g = cv.getContext('2d');
    var fitScale = Math.min(cv.width / MAP_W, cv.height / MAP_H) * 0.94;
    g.fillStyle = '#090d1a';
    g.fillRect(0, 0, cv.width, cv.height);
    // subtle tactical grid over ocean backdrop
    g.strokeStyle = 'rgba(56,232,255,.045)';
    g.lineWidth = 1;
    for (var gx = 0; gx < cv.width; gx += 64) { g.beginPath(); g.moveTo(gx, 0); g.lineTo(gx, cv.height); g.stroke(); }
    for (var gy = 0; gy < cv.height; gy += 64) { g.beginPath(); g.moveTo(0, gy); g.lineTo(cv.width, gy); g.stroke(); }
    mapScale = fitScale * mapZoom;
    mapHotspots = [];
    if (mapCentreOnYou) {
      // opened zoomed in: start on wherever you are, not where you last looked
      mapCentreOnYou = false;
      var you = GAME.focus();
      mapPanX = (you.x + MAP_OX) * MAP_S * mapScale - cv.width / 2;
      mapPanY = (you.z + MAP_OY) * MAP_S * mapScale - cv.height / 2;
    }
    clampMapPan(cv);
    g.drawImage(mapBuffer, -mapPanX, -mapPanY, MAP_W * mapScale, MAP_H * mapScale);
    function w2mx(x) { return (x + MAP_OX) * MAP_S * mapScale - mapPanX; }
    function w2my(z) { return (z + MAP_OY) * MAP_S * mapScale - mapPanY; }
    // a name, outlined so it reads over streets and water alike
    function label(text, x, y, color, px, align) {
      if (!mapShowLabels) return;
      g.font = '800 ' + px + 'px "Segoe UI", Arial, sans-serif';
      g.textAlign = align || 'left'; g.textBaseline = 'middle';
      g.lineWidth = 3; g.strokeStyle = 'rgba(8,4,18,.85)';
      g.strokeText(text, x, y);
      g.fillStyle = color;
      g.fillText(text, x, y);
    }
    // the districts, faint and large, under everything else
    var dpx = Math.round(U.clamp(11 * Math.sqrt(mapZoom) * cv.width / 900, 9, 22));
    var dls = maduraLocked() ? DISTRICT_LABELS : DISTRICT_LABELS.concat(islaDistrictLabels());
    if (mapShowLabels) {
      for (var dl = 0; dl < dls.length; dl++) {
        var D = dls[dl];
        label(D[0], w2mx(D[1]), w2my(D[2]), 'rgba(207,230,255,.42)', dpx, 'center');
      }
    }
    // route + destination
    var P = GAME.player;
    var PF = GAME.focus();
    var px = PF.x;
    var pz = PF.z;
    if (GAME.nav.dest && catVis('dest')) {
      // an empty path is "no route" (a destination the streets can't reach,
      // e.g. the island while the bridges are closed) — stroking through it
      // drew one confident straight line across the water. Marker only.
      if (GAME.nav.path.length) {
        g.strokeStyle = 'rgba(141,255,216,.95)';
        g.lineWidth = ROUTE_W;
        g.beginPath();
        g.moveTo(w2mx(px), w2my(pz));
        GAME.nav.path.forEach(function (n) { g.lineTo(w2mx(n.x), w2my(n.z)); });
        g.lineTo(w2mx(GAME.nav.dest.x), w2my(GAME.nav.dest.z));
        g.stroke();
      }
      g.fillStyle = DEST_HEX;
      g.beginPath();
      g.arc(w2mx(GAME.nav.dest.x), w2my(GAME.nav.dest.z), 6, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
    }
    // a crime scene stays on the map after the stars go away: return to it
    // and the file reopens (police.js checkHotScenes)
    if (catVis('police') && GAME.police && GAME.police.hotScenes.length) {
      var hot = GAME.police.hotScenes;
      for (var hi = 0; hi < hot.length; hi++) {
        var age = GAME.time - hot[hi].t;
        g.strokeStyle = 'rgba(255,96,60,' + U.clamp(0.85 - age / 240, 0.15, 0.85).toFixed(2) + ')';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(w2mx(hot[hi].x), w2my(hot[hi].z), 11 * mapZoom * (1 + 0.12 * Math.sin(uiT() * 4 + hi)), 0, Math.PI * 2);
        g.stroke();
      }
    }
    // active mission route
    var mroute = catVis('objective') ? GAME.missions.getRoutePoints() : null;
    var mobj2 = GAME.missions.getObjectivePoint();
    if (mobj2) {
      // the forward objective gets its own pulse even when the route line
      // is suppressed (at sea, on a job with no path, off the island grid)
      var op = 6 + 2 * Math.sin(uiT() * 5);
      g.strokeStyle = 'rgba(255,225,79,.9)'; g.lineWidth = 2;
      g.beginPath(); g.arc(w2mx(mobj2[0]), w2my(mobj2[1]), op, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ffe14f';
      g.beginPath(); g.arc(w2mx(mobj2[0]), w2my(mobj2[1]), 4.2, 0, Math.PI * 2); g.fill();
    }
    if (mroute && mroute.length) {
      g.strokeStyle = 'rgba(255,138,61,.95)';
      g.lineWidth = ROUTE_W;
      g.beginPath();
      g.moveTo(w2mx(px), w2my(pz));
      for (var mr = 0; mr < mroute.length; mr++) g.lineTo(w2mx(mroute[mr][0]), w2my(mroute[mr][1]));
      g.stroke();
    }
    // mission / respray blips: a mission you have beaten is a ring with a
    // tick in it, one still to do a solid dot; each named once there is room
    var mb = GAME.missions.getBlips();
    var named = mapShowLabels && (mapZoom >= 1.5 || cv.width >= 700);
    // The active job starts on a business's doorstep, so the business label
    // and the mission label end up on the same line of pixels. When they
    // collide, the business keeps its badge (so you still find the place)
    // but gives up its name — the job is what the player is reading.
    var jobX = null, jobZ = null;
    for (var mj = 0; mj < mb.length; mj++) {
      if (mb[mj].kind === 'main' && (mb[mj].state || 'open') === 'next') {
        jobX = mb[mj].x; jobZ = mb[mj].z; break;
      }
    }
    function nameBlocked(bx2, bz2) {
      if (jobX === null) return false;
      var dx = bx2 - jobX, dz = bz2 - jobZ;
      return dx * dx + dz * dz < 26 * 26;
    }
    for (var i = 0; i < mb.length; i++) {
      if (mb[i].kind && !catVis(mb[i].kind)) continue;
      var bx = w2mx(mb[i].x), by = w2my(mb[i].z);
      if (mb[i].name) mapHotspots.push({ x: bx, y: by, name: mb[i].name, wx: mb[i].x, wz: mb[i].z });
      if (mb[i].kind === 'main') {
        var st = mb[i].state || (mb[i].done ? 'done' : 'open');
        var isNext = st === 'next';
        var rad = mb[i].size || 9;
        var ringCol = st === 'locked' ? '#a08a52' : st === 'done' ? '#7f8fa8' : '#ffd700';
        if (isNext) {
          // The one job you can actually walk into right now. It has to beat
          // every shop badge on the street for attention, so it gets a glow,
          // a wide pulse and a filled core.
          var pulse = rad + 3 + 3 * Math.sin(uiT() * 4);
          g.save();
          g.shadowColor = '#ffd700'; g.shadowBlur = 18;
          g.strokeStyle = 'rgba(255,215,0,.95)'; g.lineWidth = 3.2;
          g.beginPath(); g.arc(bx, by, pulse, 0, Math.PI * 2); g.stroke();
          g.shadowBlur = 9;
          g.strokeStyle = 'rgba(255,240,140,.55)'; g.lineWidth = 1.4;
          g.beginPath(); g.arc(bx, by, pulse + 5, 0, Math.PI * 2); g.stroke();
          g.restore();
          g.fillStyle = '#fff275';
          g.beginPath(); g.arc(bx, by, rad * 0.72, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#b77900'; g.lineWidth = 1.4;
          g.beginPath(); g.arc(bx, by, rad * 0.72, 0, Math.PI * 2); g.stroke();
        } else {
          if (st === 'locked' && g.setLineDash) g.setLineDash([3, 3]);
          // a faint halo so a locked ring still reads as a ring, not as one of
          // the many small POI dots it sits among
          g.save();
          g.strokeStyle = 'rgba(160,138,82,.28)'; g.lineWidth = 5;
          g.beginPath(); g.arc(bx, by, rad, 0, Math.PI * 2); g.stroke();
          g.restore();
          g.strokeStyle = ringCol; g.lineWidth = 2.2;
          g.beginPath(); g.arc(bx, by, rad, 0, Math.PI * 2); g.stroke();
          if (g.setLineDash) g.setLineDash([]);
          g.fillStyle = st === 'locked' ? 'rgba(96,76,32,.92)'
            : st === 'done' ? 'rgba(12,8,22,.9)' : '#d8b24a';
          g.beginPath(); g.arc(bx, by, rad * 0.58, 0, Math.PI * 2); g.fill();
          if (st === 'done') {
            g.strokeStyle = '#9fb0c8'; g.lineWidth = 1.6;
            g.beginPath(); g.moveTo(bx - 2.4, by + 0.2); g.lineTo(bx - 0.6, by + 2); g.lineTo(bx + 2.6, by - 2.2); g.stroke();
          } else if (st === 'locked') {
            // a small padlock shackle, drawn rather than an emoji so it reads at 11 px
            g.strokeStyle = '#e6cd8e'; g.lineWidth = 1.5;
            g.beginPath(); g.arc(bx, by - 1.3, 1.9, Math.PI, 0); g.stroke();
            g.strokeRect(bx - 2.3, by - 1.3, 4.6, 3.8);
          }
        }
      } else {
        g.beginPath();
        g.arc(bx, by, 5, 0, Math.PI * 2);
        if (mb[i].done) {
          g.fillStyle = 'rgba(12,8,22,.9)'; g.fill();
          g.strokeStyle = mb[i].color; g.lineWidth = 2; g.stroke();
          g.beginPath(); g.moveTo(bx - 2.4, by + 0.2); g.lineTo(bx - 0.6, by + 2); g.lineTo(bx + 2.6, by - 2.2);
          g.lineWidth = 1.6; g.stroke();
        } else {
          g.fillStyle = mb[i].color; g.fill();
          if (mb[i].name) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.2; g.stroke(); }
        }
      }
      var mState = mb[i].kind === 'main' ? (mb[i].state || 'open') : null;
      // The main mission's name is drawn in the last pass, above the shop
      // labels — a mission starts where a business stands, so a label beside
      // the ring would sit right on top of that business's own name.
      if (mb[i].kind === 'main') continue;
      if (named && mb[i].name) {
        var textCol = mb[i].done ? 'rgba(207,230,255,.6)' : mb[i].color;
        label(mb[i].name, bx + 8, by, textCol, 10);
      }
    }
    // labelled POI badges
    function badge(x, z, color, letter, name) {
      var bx0 = w2mx(x), by0 = w2my(z);
      if (name) mapHotspots.push({ x: bx0, y: by0, name: name, wx: x, wz: z });
      g.fillStyle = color;
      g.beginPath();
      g.arc(bx0, by0, 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = '#0c0816';
      g.font = 'bold 11px Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(letter, w2mx(x), w2my(z) + 0.5);
    }
    if (catVis('multiplayer') && GAME.multiplayer) {
      GAME.multiplayer.drawBlips(function (x, z) {
        badge(x, z, '#00e676', 'P');
      });
    }
    // Local Co-op Player 2 Marker
    if (GAME.coop && GAME.coop.active && GAME.coop.p2) {
      badge(GAME.coop.p2.pos.x, GAME.coop.p2.pos.z, '#00e5ff', '2');
    }
    // HAP Pizza Empire Outlets Blips
    if (GAME.pizzaEmpire && GAME.pizzaEmpire.blips) {
      GAME.pizzaEmpire.blips().forEach(function (pb) {
        var px = w2mx(pb.x), py = w2my(pb.z);
        g.fillStyle = pb.color;
        g.beginPath(); g.arc(px, py, 11, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.2; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 11px Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(pb.label || '🍕', px, py + 1);
        // An outlet right under the active job keeps its badge but drops its
        // name — the job's own label is what the player is reading there.
        if (pb.name) mapHotspots.push({ x: px, y: py, name: pb.name, wx: pb.x, wz: pb.z });
        if (!nameBlocked(pb.x, pb.z)) label(pb.name, px + 14, py, pb.color, 11);
      });
    }
    // Custom Interactive Venues (Outlet Sitirejo, Kayutangan Night Club, Warkop 24H, Retro Arcade)
    if (catVis('shops') && (GAME.beachLife || GAME.volleyball)) {
      var beachBlips = (GAME.beachLife && GAME.beachLife.blips ? GAME.beachLife.blips() : []).concat(GAME.volleyball && GAME.volleyball.blips ? GAME.volleyball.blips() : []);
      beachBlips.forEach(function (bb) {
        var bx2 = w2mx(bb.x), by2 = w2my(bb.z);
        g.fillStyle = bb.color;
        g.beginPath(); g.arc(bx2, by2, 10, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.0; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 11px Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(bb.label, bx2, by2 + 0.5);
        if (bb.name) mapHotspots.push({ x: bx2, y: by2, name: bb.name, wx: bb.x, wz: bb.z });
        if (!nameBlocked(bb.x, bb.z)) label(bb.name, bx2 + 14, by2, bb.color, 10.5);
      });
    }
    if (catVis('shops') && GAME.interiors && GAME.interiors.venueBlips) {
      GAME.interiors.venueBlips().forEach(function (vb) {
        var vx = w2mx(vb.x), vy = w2my(vb.z);
        g.fillStyle = vb.color;
        g.beginPath(); g.arc(vx, vy, 10, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.0; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 11px Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(vb.label, vx, vy + 0.5);
        if (vb.name) mapHotspots.push({ x: vx, y: vy, name: vb.name, wx: vb.x, wz: vb.z });
        if (!nameBlocked(vb.x, vb.z)) label(vb.name, vx + 14, vy, vb.color, 10.5);
      });
    }
    // Aquatics (Shipwreck & Sunken Treasure Reefs)
    if (GAME.aquatics && GAME.aquatics.blips) {
      GAME.aquatics.blips().forEach(function (ab) {
        var ax = w2mx(ab.x), ay = w2my(ab.z);
        g.fillStyle = ab.color;
        g.beginPath(); g.arc(ax, ay, 10, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.0; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 10px Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(ab.label || '⚓', ax, ay + 1);
        if (ab.name) mapHotspots.push({ x: ax, y: ay, name: ab.name, wx: ab.x, wz: ab.z });
        label(ab.name, ax + 14, ay, ab.color, 10);
      });
    }
    // (street pickups are hidden from map/radar in classic GTA style)
    if (catVis('hospital')) GAME.city.pois.hospitals.forEach(function (hp) { badge(hp.x, hp.z, HOSPITAL_HEX, 'H', '🏥 RUMAH SAKIT'); });
    if (catVis('police')) GAME.city.pois.stations.forEach(function (st) { badge(st.x, st.z, '#5aa0ff', 'P', '🚓 KANTOR POLISI'); });
    if (catVis('respray')) GAME.city.pois.resprays.forEach(function (r) { badge(r.door.x, r.door.z, '#c86bff', 'S', '🔧 BENGKEL CAT & REPAIR'); });
    if (GAME.shops) GAME.shops.blips().forEach(function (s) {
      if (!catVis(s.home ? 'home' : 'shops')) return;
      if (s.special) {
        var sx = w2mx(s.x), sy = w2my(s.z);
        g.fillStyle = s.color;
        g.beginPath(); g.arc(sx, sy, 10, 0, Math.PI * 2); g.fill();
        g.strokeStyle = '#ffffff'; g.lineWidth = 2.4; g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 11px Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(s.label, sx, sy);
        if (s.name) mapHotspots.push({ x: sx, y: sy, name: s.name, wx: s.x, wz: s.z });
        if (!nameBlocked(s.x, s.z)) label(s.name, sx + 14, sy, s.color, 11);
        return;
      }
      if (!s.home) { badge(s.x, s.z, s.color, s.label, s.name || 'TOKO'); return; }
      // property you OWN is a landmark, not a shop dot: a ringed disc with a
      // drawn house (fonts can't be trusted with ⌂) — the legend does the
      // talking, the way a map should
      var hx = w2mx(s.x), hy = w2my(s.z);
      mapHotspots.push({ x: hx, y: hy, name: '🏠 ' + (s.name || 'SAFEHOUSE'), wx: s.x, wz: s.z });
      g.fillStyle = s.color;
      g.beginPath(); g.arc(hx, hy, 11, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 2.2; g.stroke();
      g.fillStyle = '#0c2418';
      g.beginPath();                        // roof
      g.moveTo(hx - 6, hy - 0.5); g.lineTo(hx, hy - 6); g.lineTo(hx + 6, hy - 0.5);
      g.closePath(); g.fill();
      g.fillRect(hx - 4, hy - 0.5, 8, 5.5); // walls
      g.fillStyle = s.color;
      g.fillRect(hx - 1.2, hy + 1.4, 2.4, 3.6); // door
    });
    if (catVis('airport')) badge(GAME.city.airport.apron.x, GAME.city.airport.apron.z, '#8de0ff', '✈', '✈️ BANDARA MALANG');
    // the security van on its rounds (streetlife.js), while it is about
    if (GAME.streetlife) GAME.streetlife.blips().forEach(function (b) { if (b.ring) { var evNames = { brawl:'⚡ KERIBUTAN JALANAN', performer:'🎶 STREET PERFORMER', courier:'🍕 KURIR TERJATUH', roadblock:'🚓 RAZIA POLISI', drop:'📦 DROP PAKET MISTERIUS', van:'🚐 VAN BRANKAS' }; badge(b.x, b.z, b.color, '$', evNames[GAME.streetlife.now] || '⚡ EVENT JALANAN'); } });
    if (catVis('shops') && GAME.city.islaPois) badge(GAME.city.islaPois.factory.x, GAME.city.islaPois.factory.z, DEPOT_HEX, '☀', '🏭 PABRIK ISLA MADURA');
    // helipads: a ringed cyan disc with an H, one per pad. Both of them —
    // the Alta Verde summit across the channel, and the one on the downtown
    // tower here, which is where the mainland's only helicopter stands.
    shownHelipads().forEach(function (hpb) {
      var hxp = w2mx(hpb.x), hyp = w2my(hpb.z);
      mapHotspots.push({ x: hxp, y: hyp, name: hpb.name || '🚁 HELIPAD', wx: hpb.x, wz: hpb.z });
      g.fillStyle = '#8de0ff';
      g.beginPath(); g.arc(hxp, hyp, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = '#0c0816'; g.lineWidth = 2;
      g.beginPath();
      g.moveTo(hxp - 3, hyp - 3.5); g.lineTo(hxp - 3, hyp + 3.5);
      g.moveTo(hxp + 3, hyp - 3.5); g.lineTo(hxp + 3, hyp + 3.5);
      g.moveTo(hxp - 3, hyp); g.lineTo(hxp + 3, hyp);
      g.stroke();
    });
    // boat moorings: the same disc with an anchor drawn on it (a font's ⚓
    // cannot be counted on in a canvas) — shown with the airfield and pads,
    // the other places to find something that is not a car
    if (catVis('airport')) (GAME.city.moorings || []).forEach(function (mo) {
      // (the island's are drawn while its bridges are shut too, dimmed: they
      // are there, just not yet to be had)
      var shut = mo.isla && GAME.isla && !GAME.isla.isOpen();
      g.globalAlpha = shut ? 0.4 : 1;
      var ax = w2mx(mo.x), ay = w2my(mo.z);
      mapHotspots.push({ x: ax, y: ay, name: '⚓ DERMAGA PERAHU' + (mo.isla ? ' (MADURA)' : ''), wx: mo.x, wz: mo.z });
      g.fillStyle = '#8de0ff';
      g.beginPath(); g.arc(ax, ay, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = '#0c0816'; g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(ax, ay - 4.5); g.lineTo(ax, ay + 4);
      g.moveTo(ax - 3, ay - 2); g.lineTo(ax + 3, ay - 2);
      g.moveTo(ax - 4, ay + 1); g.quadraticCurveTo(ax - 3.5, ay + 4.5, ax, ay + 4.5);
      g.quadraticCurveTo(ax + 3.5, ay + 4.5, ax + 4, ay + 1);
      g.stroke();
      g.globalAlpha = 1;
    });
    // Main jobs get a last pass above shops, businesses and their labels.
    // They were drawn early and got painted over; the chain then looked as
    // if half its rings had gone missing at city zoom.
    if (catVis('objective') && mb) {
      for (var mi = 0; mi < mb.length; mi++) {
        if (mb[mi].kind !== 'main') continue;
        var mst = mb[mi].state || 'open';
        if (mst !== 'next') continue;
        var mx = w2mx(mb[mi].x), my = w2my(mb[mi].z);
        // The act badge sits on top of the ring so the player can read which
        // chapter of Lola's story the marker belongs to at a glance.
        g.save();
        g.font = '800 10px "Segoe UI", Arial, sans-serif';
        g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 3; g.strokeStyle = 'rgba(8,4,18,.9)';
        g.strokeText('A' + (mb[mi].act || '?'), mx, my);
        g.fillStyle = '#3a2a00';
        g.fillText('A' + (mb[mi].act || '?'), mx, my);
        g.restore();
        // and its name, above the ring: the shop this mission starts from
        // has a label of its own along the same line, so the name gets a
        // dark plate of its own and sits clear of the ring. The ring can be
        // on the very edge of the map, so the name slides inwards rather
        // than running off the canvas.
        var mName = mb[mi].name || '';
        if (mName) mapHotspots.push({ x: mx, y: my, name: mName, wx: mb[mi].x, wz: mb[mi].z });
        if (!mapShowLabels || !mName) continue;
        g.font = '800 11px "Segoe UI", Arial, sans-serif';
        var mW = g.measureText(mName).width;
        var lx = mx - mW / 2;
        if (lx < 4) lx = 4;
        else if (lx + mW > cv.width - 4) lx = cv.width - 4 - mW;
        g.textAlign = 'left'; g.textBaseline = 'bottom';
        var lty = my - 21;
        if (lty < 13) lty = my + 27;      // near the top edge: drop below
        g.fillStyle = 'rgba(10,6,20,.78)';
        g.fillRect(lx - 4, lty - 12, mW + 8, 14);
        g.lineWidth = 3.5; g.strokeStyle = 'rgba(8,4,18,.92)';
        g.strokeText(mName, lx, lty);
        g.fillStyle = '#ffe14f';
        g.fillText(mName, lx, lty);
      }
    }
    // player arrow
    var h = P.inCar && P.car ? P.car.heading : P.heading;
    g.save();
    g.translate(w2mx(px), w2my(pz));
    g.rotate(-h);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#ff4fa3'; g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, 8); g.lineTo(6, -7); g.lineTo(0, -3); g.lineTo(-6, -7);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
    // GTA V/VI Fog of War: hide unexplored Pulau Madura (Isla Verde) until Suramadu Bridge opens
    if (maduraLocked()) {
      mapHotspots = mapHotspots.filter(function (h) { return h.wx <= 535; });
      var fogStart = w2mx(512), fogSolid = w2mx(578);
      if (fogStart < cv.width) {
        g.save();
        var fGrad = g.createLinearGradient(fogStart, 0, fogSolid, 0);
        fGrad.addColorStop(0, 'rgba(7,10,20,0)');
        fGrad.addColorStop(0.55, 'rgba(7,10,20,0.92)');
        fGrad.addColorStop(1, 'rgba(7,10,20,1)');
        g.fillStyle = fGrad;
        g.fillRect(Math.max(0, fogStart), 0, cv.width - Math.max(0, fogStart), cv.height);
        // Subtle diagonal classified-zone hatching over uncharted Madura
        var hx0 = Math.max(0, fogSolid);
        if (hx0 < cv.width) {
          g.beginPath();
          g.rect(hx0, 0, cv.width - hx0, cv.height);
          g.clip();
          g.strokeStyle = 'rgba(56,232,255,0.045)';
          g.lineWidth = 1;
          for (var hd = -cv.height; hd < cv.width; hd += 22) {
            g.beginPath();
            g.moveTo(hx0 + hd, 0);
            g.lineTo(hx0 + hd + cv.height, cv.height);
            g.stroke();
          }
        }
        g.restore();
        // Centered uncharted-zone lock badge inside visible fog area
        var lockX = U.clamp(w2mx(1020), Math.max(fogSolid + 90, cv.width * 0.62), cv.width - 135);
        var lockY = U.clamp(w2my(0), 115, cv.height - 115);
        if (lockX > fogStart + 40 && lockX < cv.width - 40) {
          var up = (GAME.isla && GAME.isla.unlockProgress) ? GAME.isla.unlockProgress() : { done: 0, need: 4 };
          g.save();
          g.fillStyle = 'rgba(11,14,28,0.88)';
          g.strokeStyle = 'rgba(255,79,168,0.55)';
          g.lineWidth = 1.5;
          var bw = 236, bh = 86;
          g.beginPath();
          g.rect(lockX - bw / 2, lockY - bh / 2, bw, bh);
          g.fill(); g.stroke();
          g.textAlign = 'center'; g.textBaseline = 'middle';
          g.font = '800 13px "Segoe UI", Arial, sans-serif';
          g.fillStyle = '#ff7eb6';
          g.fillText('🔒 WILAYAH BELUM TERJAMAH', lockX, lockY - 21);
          g.font = '700 11px "Segoe UI", Arial, sans-serif';
          g.fillStyle = '#cbd5e1';
          g.fillText('PULAU MADURA · SURAMADU DITUTUP', lockX, lockY + 1);
          g.font = '700 11px ui-monospace, Menlo, monospace';
          g.fillStyle = '#38e8ff';
          g.fillText('Selesaikan ' + up.done + '/' + up.need + ' misi untuk membuka', lockX, lockY + 23);
          g.restore();
        }
      }
    }
    // the pad's cursor: a ring and a cross, over everything but the rose
    if (mapCur) {
      var qx = w2mx(mapCur.x), qy = w2my(mapCur.z);
      g.strokeStyle = 'rgba(8,4,18,.9)'; g.lineWidth = 4;
      g.beginPath(); g.arc(qx, qy, 11, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#8dffd8'; g.lineWidth = 2;
      g.beginPath(); g.arc(qx, qy, 11, 0, Math.PI * 2);
      g.moveTo(qx - 18, qy); g.lineTo(qx - 5, qy); g.moveTo(qx + 5, qy); g.lineTo(qx + 18, qy);
      g.moveTo(qx, qy - 18); g.lineTo(qx, qy - 5); g.moveTo(qx, qy + 5); g.lineTo(qx, qy + 18);
      g.stroke();
    }
    // compass rose — the big map is drawn north-up, and now it says so
    var rcx = cv.width - 48, rcy = cv.height - 54, RR = 24;
    g.fillStyle = 'rgba(8,4,18,.78)';
    g.beginPath(); g.arc(rcx, rcy, RR + 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,105,180,.8)'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(rcx, rcy, RR + 8, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ff5f8f';                 // the needle's north half
    g.beginPath(); g.moveTo(rcx, rcy - RR + 10); g.lineTo(rcx - 4.5, rcy); g.lineTo(rcx + 4.5, rcy);
    g.closePath(); g.fill();
    g.fillStyle = 'rgba(230,240,255,.4)';    // and its tail
    g.beginPath(); g.moveTo(rcx, rcy + RR - 10); g.lineTo(rcx - 4.5, rcy); g.lineTo(rcx + 4.5, rcy);
    g.closePath(); g.fill();
    g.font = '800 11px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#9df3ff';
    g.fillText('N', rcx, rcy - RR + 2);
    g.fillStyle = 'rgba(207,230,255,.75)';
    g.fillText('E', rcx + RR - 2, rcy);
    g.fillText('S', rcx, rcy + RR - 1);
    g.fillText('W', rcx - RR + 2, rcy);
    syncMapUI();
    updateMapTip();
  }

  function onMapClick(e) {
    if (mapDragged) { mapDragged = false; return; }   // that was a pan, not a pick
    var rect = el.bigmap.getBoundingClientRect();
    var cx = e.clientX - rect.left, cy = e.clientY - rect.top;
    pickMapAt((cx + mapPanX) / mapScale / MAP_S - MAP_OX, (cy + mapPanY) / mapScale / MAP_S - MAP_OY);
  }
  // the pad's stick on the open map: the cursor moves at a steady speed on
  // screen whatever the zoom, and pushes a zoomed map along at its edges
  function mapPad(dt, lx, ly) {
    if (!GAME.mapOpen || (!lx && !ly)) return;
    if (!mapCur) { var f = GAME.focus(); mapCur = { x: f.x, z: f.z }; }
    var cv = el.bigmap, step = 360 * dt / (mapScale * MAP_S);   // metres this frame at full tilt
    mapCur.x = U.clamp(mapCur.x + lx * step, -MAP_OX, MAP_W / MAP_S - MAP_OX);
    mapCur.z = U.clamp(mapCur.z + ly * step, -MAP_OY, MAP_H / MAP_S - MAP_OY);
    var cx = (mapCur.x + MAP_OX) * MAP_S * mapScale - mapPanX, cy = (mapCur.z + MAP_OY) * MAP_S * mapScale - mapPanY, M = 28;
    if (cx < M) mapPanX -= M - cx; else if (cx > cv.width - M) mapPanX += cx - (cv.width - M);
    if (cy < M) mapPanY -= M - cy; else if (cy > cv.height - M) mapPanY += cy - (cv.height - M);
    drawBigMap();
  }
  function mapPick() {
    if (!GAME.mapOpen || !mapCur) return false;
    pickMapAt(mapCur.x, mapCur.z);
    return true;
  }
  function mapHint() {
    var h = $('map-hint');
    if (!h) return;
    if (h.getAttribute('data-keys') === null) h.setAttribute('data-keys', h.innerHTML);
    h.innerHTML = GAME.controls && GAME.controls.usingPad()
      ? '<b>Stick</b> geser &nbsp;·&nbsp; <b>A</b> rute &nbsp;·&nbsp; <b>X</b> hapus &nbsp;·&nbsp; <b>Y</b> hide/show label &nbsp;·&nbsp; <b>D-pad ↑</b> hide/show filter &nbsp;·&nbsp; <b>D-pad ← →</b> solo &nbsp;·&nbsp; <b>LB/RB</b> zoom &nbsp;·&nbsp; <b>L3</b> pusat &nbsp;·&nbsp; <b>B</b> tutup'
      : h.getAttribute('data-keys');
  }
  function pickMapAt(wx, wz) {
    if (maduraLocked() && wx > 535) {
      GAME.hud.message('🔒 Wilayah Madura belum terjamah — selesaikan misi untuk membuka Jembatan Suramadu!', 3.2);
      return;
    }
    wx = U.clamp(wx, -495, 1500);
    wz = U.clamp(wz, -540, 540);
    // no charting a course into open sea: a click on the water walks the pin
    // to the nearest road instead (a bridge deck is a fine destination as-is)
    if (GAME.city.isInWater(wx, wz)) {
      var rp = GAME.city.nearestRoadPoint(wx, wz);
      if (GAME.city.isInWater(rp.x, rp.z)) return;   // nothing honest to aim at
      wx = rp.x; wz = rp.z;
    }
    GAME.nav.setDest(wx, wz);
    drawBigMap();
  }

  // ---------- controls hint bar ----------
  var ctlMode = '';
  // the key help on the title and pause screens, in whatever the keys are
  // bound to now (controls.js)
  function K(code) { return GAME.controls ? GAME.controls.label(code) : code; }
  function onPad() { return !!(GAME.controls && GAME.controls.usingPad && GAME.controls.usingPad()); }
  function titleText() {
    var lbl = $('title-main-label');
    var prompt = GAME.isTouch ? 'SENTUH UNTUK MULAI' : onPad() ? 'TEKAN [A] UNTUK MULAI' : 'TEKAN ENTER UNTUK MULAI';
    if (lbl) {
      lbl.textContent = 'STORY MODE (' + prompt + ')';
    } else if (el['press-enter']) {
      el['press-enter'].textContent = '🛵 ' + prompt;
    }
  }
  api.titleText = titleText;
  // the same help for a controller, while one is what you are playing with
  var PAD_HELP = '<b>Left stick</b> move / steer &nbsp;·&nbsp; <b>Right stick</b> camera &nbsp;·&nbsp; <b>LT</b> aim lock-on &nbsp;·&nbsp; <b>RT</b> fire ' +
    '(in a vehicle <b>RT / LT</b> are throttle and brake)<br>' +
    '<b>LB / RB</b> cycle target · drive-by · plane roll &nbsp;·&nbsp; <b>A</b> jump · climb / handbrake &nbsp;·&nbsp; <b>Y</b> enter / exit car &nbsp;·&nbsp; <b>B</b> sprint<br>' +
    '<b>D-pad ↓</b> weapons &nbsp;·&nbsp; <b>D-pad ← / →</b> radio &nbsp;·&nbsp; <b>R3</b> horn / siren &nbsp;·&nbsp; <b>X</b> job &nbsp;·&nbsp; <b>D-pad ↑</b> retry &nbsp;·&nbsp; ' +
    '<b>L3</b> photo &nbsp;·&nbsp; <b>BACK</b> map &nbsp;·&nbsp; <b>START</b> pause — Lola, abandon, sound, full screen, the cheats and the rest are there';
  var PAD_BAR = {
    car: '<b>RT / LT</b> drive · <b>stick</b> steer · <b>A</b> handbrake · <b>R3</b> NOS / horn · <b>LB / RB</b> drive-by · <b>Y</b> exit · <b>D-pad ← →</b> radio · <b>BACK</b> map',
    foot: '<b>stick</b> move · <b>B</b> sprint · <b>A</b> jump · <b>LT</b> aim · <b>RT</b> fire · <b>D-pad ↓</b> weapons · <b>Y</b> enter car · <b>BACK</b> map',
    heli: '<b>RT</b> up · <b>LT</b> down · <b>stick</b> forward / yaw · <b>Y</b> exit / bail out · <b>BACK</b> map',
    plane: '<b>RT / LT</b> throttle · <b>stick</b> pitch / turn · <b>A</b> climb · <b>B</b> dive · <b>LB / RB</b> barrel roll · <b>Y</b> bail out',
    chute: '<b>stick</b> steer your descent · glide down to land',
    swim: '<b>stick</b> swim · <b>B</b> faster stroke · climb out at a beach, pier or low edge · <b>Y</b> board a boat · <b>BACK</b> map',
    boat: '<b>RT / LT</b> throttle · <b>stick</b> steer · <b>A</b> slide · <b>Y</b> step off · <b>R3</b> horn · <b>D-pad ← →</b> radio · <b>BACK</b> map'
  };
  // ...and for thumbs: a phone's title screen used to list WASD and the mouse
  var TOUCH_HELP = '<b>Left thumb</b> move / steer &nbsp;·&nbsp; <b>Drag the right side</b> look around<br>' +
    '<b>RUN · JUMP · AIM · FIRE</b> on foot &nbsp;·&nbsp; <b>ENTER</b> get in &nbsp;·&nbsp; <b>GAS / BRAKE</b> drive<br>' +
    '<b>Tap the radar</b> map &nbsp;·&nbsp; <b>❚❚</b> pause — Lola, the cheats, settings and the rest';
  function paintKeyHelp() {
    if (GAME.isTouch) {
      var tc = document.getElementById('controls-card');
      if (tc) tc.innerHTML = TOUCH_HELP;
      if (el['pause-controls']) el['pause-controls'].innerHTML = TOUCH_HELP;
      return;
    }
    if (onPad()) {
      var pc = document.getElementById('controls-card');
      if (pc) pc.innerHTML = PAD_HELP;
      if (el['pause-controls']) el['pause-controls'].innerHTML = PAD_HELP;
      return;
    }
    var h = '<b>' + K('KeyW') + K('KeyA') + K('KeyS') + K('KeyD') + '</b> move / drive &nbsp;·&nbsp; <b>Mouse</b> camera &nbsp;·&nbsp; <b>RMB / ' + K('Tab') + '</b> aim lock-on &nbsp;·&nbsp; <b>LMB</b> fire<br>' +
      '<b>' + K('KeyQ') + ' / ' + K('KeyE') + '</b> cycle target · drive-by · plane roll &nbsp;·&nbsp; <b>' + K('Space') + '</b> jump · climb / handbrake &nbsp;·&nbsp; <b>' + K('KeyF') + '</b> enter / exit car &nbsp;·&nbsp; <b>' + K('ShiftLeft') + '</b> sprint &nbsp;·&nbsp; <b>' + K('AltLeft') + '</b> freestyle bike<br>' +
      '<b>1–9</b> weapons &nbsp;·&nbsp; <b>' + K('Comma') + ' / ' + K('Period') + '</b> radio &nbsp;·&nbsp; <b>' + K('KeyG') + '</b> horn / siren &nbsp;·&nbsp; <b>' + K('KeyJ') + '</b> job &nbsp;·&nbsp; <b>' + K('KeyX') + '</b> abandon mission &nbsp;·&nbsp; <b>' + K('KeyC') + '</b> photo · <b>' + K('KeyV') + '</b> see it &nbsp;·&nbsp; <b>' + K('KeyL') + '</b> Lola &nbsp;·&nbsp; <b>' + K('KeyP') + '</b> map &nbsp;·&nbsp; <b>' + K('Backquote') + '</b> cheats &nbsp;·&nbsp; <b>' + K('KeyM') + '</b> mute &nbsp;·&nbsp; <b>' + K('KeyH') + '</b> hide help &nbsp;·&nbsp; <b>Esc</b> pause';
    var card = document.getElementById('controls-card');
    if (card) card.innerHTML = h;
    if (el['pause-controls']) el['pause-controls'].innerHTML = h;
  }
  function refreshControlsBar() {
    if (GAME.isTouch) { el['controls-bar'].style.display = 'none'; return; }
    var hidden = GAME.prefs && GAME.prefs.hideCtl;
    if (!GAME.started || hidden) { el['controls-bar'].style.display = 'none'; ctlMode = ''; return; }
    var mode = GAME.player.parachuting ? 'chute'
      : (GAME.player.inCar && GAME.player.car && GAME.player.car.spec.plane) ? 'plane'
        : (GAME.player.inCar && GAME.player.car && GAME.player.car.spec.heli) ? 'heli'
          : (GAME.player.inCar && GAME.player.car && GAME.player.car.spec.boat) ? 'boat'
            : GAME.player.inCar ? 'car' : GAME.player.swimming ? 'swim' : 'foot';
    if (mode === ctlMode && el['controls-bar'].style.display === 'block') return;
    ctlMode = mode;
    var wasd = K('KeyW') + K('KeyA') + K('KeyS') + K('KeyD');
    var txt = {
      car: '<b>' + wasd + '</b> drive · <b>' + K('AltLeft') + '</b> freestyle stunt · <b>' + K('Space') + '</b> handbrake · <b>Shift / N / R3</b> NOS · <b>' + K('KeyQ') + '/' + K('KeyE') + '</b> drive-by · <b>' + K('KeyF') + '</b> exit · <b>' + K('KeyG') + '</b> horn · <b>' + K('Comma') + '/' + K('Period') + '</b> radio · <b>' + K('KeyP') + '</b> map · <b>' + K('Backquote') + '</b> cheats · <b>' + K('KeyH') + '</b> hide',
      foot: '<b>' + wasd + '</b> move · <b>' + K('ShiftLeft') + '</b> sprint · <b>' + K('Space') + '</b> jump · <b>RMB</b> aim · <b>LMB</b> fire · <b>1-9</b> · <b>' + K('KeyZ') + '</b> (hold) weapons · <b>' + K('KeyF') + '</b> enter car · <b>' + K('KeyP') + '</b> map · <b>' + K('Backquote') + '</b> cheats · <b>' + K('KeyH') + '</b> hide',
      heli: '<b>' + K('Space') + '</b> up · <b>' + K('ShiftLeft') + '</b> down · <b>' + K('KeyW') + '/' + K('KeyS') + '</b> forward · <b>' + K('KeyA') + '/' + K('KeyD') + '</b> yaw · <b>' + K('KeyF') + '</b> exit / bail out · <b>' + K('KeyP') + '</b> map',
      plane: '<b>' + K('KeyW') + '/' + K('KeyS') + '</b> throttle · <b>' + K('Space') + '</b> climb · <b>' + K('ShiftLeft') + '</b> dive · <b>' + K('KeyA') + '/' + K('KeyD') + '</b> turn · <b>' + K('KeyQ') + '/' + K('KeyE') + '</b> barrel roll · <b>' + K('KeyF') + '</b> bail out',
      chute: '<b>' + wasd + '</b> steer your descent · glide down to land',
      swim: '<b>' + wasd + '</b> swim · <b>' + K('ShiftLeft') + '</b> faster stroke · climb out at a beach, pier or low edge · <b>' + K('KeyF') + '</b> board a boat · <b>' + K('KeyP') + '</b> map',
      boat: '<b>' + K('KeyW') + '/' + K('KeyS') + '</b> throttle · <b>' + K('KeyA') + '/' + K('KeyD') + '</b> steer · <b>' + K('Space') + '</b> slide · <b>' + K('KeyF') + '</b> step off · <b>' + K('KeyG') + '</b> horn · <b>' + K('Comma') + '/' + K('Period') + '</b> radio · <b>' + K('KeyP') + '</b> map'
    };
    el['controls-bar'].innerHTML = onPad() ? PAD_BAR[mode] : txt[mode];
    el['controls-bar'].style.display = 'block';
  }

  function buildMapBuffer() {
    mapBuffer = document.createElement('canvas');
    mapBuffer.width = MAP_W; mapBuffer.height = MAP_H;
    var g = mapBuffer.getContext('2d');
    function mx(x) { return (x + MAP_OX) * MAP_S; }
    function my(z) { return (z + MAP_OY) * MAP_S; }
    // island: water everywhere, then scan-fill the landmass with a sand rim
    var c = GAME.city;
    g.fillStyle = '#16305a';
    g.fillRect(0, 0, MAP_W, MAP_H);
    // every landmass draws the same way, so a second island needs no second
    // branch here — it is land if some island contains it
    function isLand(x, z) { return !!c.islandAt(x, z); }
    var CELL = 8;
    for (var wx = -520; wx < 1520; wx += CELL) {
      for (var wz = -560; wz < 560; wz += CELL) {
        var cxm = wx + CELL / 2, czm = wz + CELL / 2;
        if (!isLand(cxm, czm)) continue;
        var rim = !isLand(cxm + CELL, czm) || !isLand(cxm - CELL, czm) || !isLand(cxm, czm + CELL) || !isLand(cxm, czm - CELL);
        // relief shading, so the hills read on the map as well as underfoot
        var gy = rim ? 0 : c.groundY(cxm, czm);
        g.fillStyle = rim ? '#8a7a58' : gy > 2
          ? 'rgb(' + Math.round(20 + gy * 1.5) + ',' + Math.round(16 + gy * 2.2) + ',' + Math.round(32 + gy * 0.8) + ')'
          : '#141020';
        g.fillRect(mx(wx), my(wz), CELL * MAP_S + 0.5, CELL * MAP_S + 0.5);
      }
    }
    // east beach band
    g.fillStyle = '#3a3350';
    g.beginPath();
    g.moveTo(mx(368), my(-500));
    for (var z = -500; z <= 500; z += 25) g.lineTo(mx(GAME.city.shoreline(z) - 4), my(z));
    g.lineTo(mx(368), my(500));
    g.closePath();
    g.fill();
    // roads
    g.strokeStyle = '#4a4462';
    g.lineWidth = 5 * MAP_S * 2.4;
    var R = GAME.city.R;
    for (var i = 0; i < R.length; i++) {
      g.beginPath(); g.moveTo(mx(R[i]), my(-480)); g.lineTo(mx(R[i]), my(480)); g.stroke();
      g.beginPath(); g.moveTo(mx(-480), my(R[i])); g.lineTo(mx(350), my(R[i])); g.stroke();
    }
    g.strokeStyle = '#5a5478';
    g.beginPath(); g.moveTo(mx(350), my(-480)); g.lineTo(mx(350), my(480)); g.stroke();
    // Isla Verde: its roads are polylines, so they draw as polylines
    if (GAME.city.isla) {
      var IS = GAME.city.isla;
      g.lineCap = 'round'; g.lineJoin = 'round';
      g.strokeStyle = '#4a4462';
      IS.net.forEach(function (seg) {
        g.lineWidth = Math.max(2, seg.w * MAP_S * 2.0);
        g.beginPath();
        for (var k = 0; k < seg.pts.length; k++) {
          var pt = seg.pts[k];
          if (k) g.lineTo(mx(pt[0]), my(pt[1])); else g.moveTo(mx(pt[0]), my(pt[1]));
        }
        g.stroke();
      });
      // the bridges, in the same pink they are lit in
      g.strokeStyle = '#b8548a'; g.lineWidth = 5;
      IS.spans.forEach(function (sp) {
        g.beginPath();
        for (var k2 = 0; k2 < sp.pts.length; k2++) {
          var q = sp.pts[k2];
          if (k2) g.lineTo(mx(q[0]), my(q[1])); else g.moveTo(mx(q[0]), my(q[1]));
        }
        g.stroke();
      });
      g.lineCap = 'butt'; g.lineJoin = 'miter';
    }
    // piers
    g.strokeStyle = '#6a5a48'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(mx(360), my(250)); g.lineTo(mx(505), my(250)); g.stroke();
    g.beginPath(); g.moveTo(mx(360), my(-180)); g.lineTo(mx(470), my(-180)); g.stroke();
    // airport: fenced apron, a runway strip with a dashed centreline
    var A = GAME.city.airport;
    g.fillStyle = 'rgba(60,66,84,0.55)';
    g.fillRect(mx(A.fx0), my(A.fz0), (A.fx1 - A.fx0) * MAP_S, (A.fz1 - A.fz0) * MAP_S);
    g.strokeStyle = '#7a808e'; g.lineWidth = 1;
    g.strokeRect(mx(A.fx0), my(A.fz0), (A.fx1 - A.fx0) * MAP_S, (A.fz1 - A.fz0) * MAP_S);
    g.fillStyle = '#2a2c34';
    g.fillRect(mx(A.minX), my(A.cz - 13), (A.maxX - A.minX) * MAP_S, 26 * MAP_S);
    g.strokeStyle = '#d8c46a'; g.lineWidth = 1; g.setLineDash([4, 4]);
    g.beginPath(); g.moveTo(mx(A.minX + 8), my(A.cz)); g.lineTo(mx(A.maxX - 8), my(A.cz)); g.stroke();
    g.setLineDash([]);
    // No marker is baked in here — not a POI square, and not the helipad ring
    // that used to be. The big map draws them live as legend-filterable
    // badges; anything burned into this image sits underneath that pass,
    // where the legend's solo/strike can never reach it. The pad ring was the
    // last one left, and it showed: solo any other family and every badge on
    // the map went out except that one, which sat there through all of it.
    // the landmasses name themselves, written on the sea below each one
    g.font = 'italic 700 17px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(150,200,240,0.85)';
    g.fillText('ISLA JAVA', mx(-70), my(542));
    if (GAME.city.isla) {
      // just under the island's own southernmost point, wherever that is
      var southZ = -1e9, cxIsla = 0, n = 0;
      for (var la = 0; la < Math.PI * 2; la += 0.05) {
        var q = GAME.city.isla.ringPt(la, 1);
        southZ = Math.max(southZ, q[1]); cxIsla += q[0]; n++;
      }
      g.fillText('ISLA MADURA', mx(cxIsla / n), my(Math.min(southZ + 26, 545)));
    }
  }

  // Where a home you own goes on the radar: a ringed dot on its real
  // position while it is on the radar, and nothing once it is not. It used
  // to become an arrow pinned to the rim pointing home from anywhere on the
  // map — a yellow triangle that never left the radar, however far out you
  // were. The big map still shows every home. Kept out of the drawing code
  // so the decision can be tested without a canvas.
  //
  // The rim is 90 — the canvas is 180 square, drawn from its centre — and the
  // ring needs room, so a home counts as on the radar inside 80.
  var RADAR_RIM = 80;
  function homeMarker(dx, dz, zoom) {
    var rx = dx * MAP_S, rz = dz * MAP_S;
    var rr = Math.sqrt(rx * rx + rz * rz);
    if (rr <= RADAR_RIM / zoom) return { mode: 'dot', x: rx, z: rz, dist: rr };
    return { mode: 'off', dist: rr };
  }

  // The radar's two stamps. They were closures made afresh inside every draw,
  // twenty draws a second; they read the draw's context, centre and zoom from
  // here instead, set at the top of drawMinimap.
  var mmG = null, mmPx = 0, mmPz = 0, mmZoom = 1;
  function blip(x, z, color, size) {
    var g = mmG;
    g.fillStyle = color;
    g.beginPath();
    g.arc((x - mmPx) * MAP_S, (z - mmPz) * MAP_S, size, 0, Math.PI * 2);
    g.fill();
  }
  // Something worth going after (the security van: streetlife.js): a dot in
  // a red ring, pulsing, and held to the rim while it is further off than
  // the radar reaches, so it says which way to go.
  function ringBlip(x, z, color) {
    var g = mmG, lx = (x - mmPx) * MAP_S, lz = (z - mmPz) * MAP_S;
    var rim = 80 / mmZoom, l = Math.sqrt(lx * lx + lz * lz);
    if (l > rim) { lx *= rim / l; lz *= rim / l; }
    g.fillStyle = color;
    g.beginPath(); g.arc(lx, lz, 4.2 / mmZoom, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff3b3b'; g.lineWidth = 1.8 / mmZoom;
    g.beginPath(); g.arc(lx, lz, (6.4 + 1.2 * Math.sin(uiT() * 5)) / mmZoom, 0, Math.PI * 2); g.stroke();
  }
  function mainBlip(x, z, state) {
    var g = mmG, lx = (x - mmPx) * MAP_S, lz = (z - mmPz) * MAP_S;
    var rim = 80 / mmZoom, l = Math.sqrt(lx * lx + lz * lz);
    if (l > rim) { lx *= rim / l; lz *= rim / l; }
    var st = state || 'open';
    var next = st === 'next', locked = st === 'locked', done = st === 'done';
    var col = locked ? '#a08a52' : done ? '#7f8fa8' : '#ffd700';
    if (next) {
      // the one job you can walk into right now: it glows on the radar too,
      // otherwise the player has to open the map to find out where to go
      g.save();
      g.shadowColor = '#ffd700'; g.shadowBlur = 12 / mmZoom;
      g.strokeStyle = col; g.lineWidth = 3 / mmZoom;
      g.beginPath();
      g.arc(lx, lz, (8.6 + 2.4 * Math.sin(uiT() * 6)) / mmZoom, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    } else {
      if (locked && g.setLineDash) g.setLineDash([3 / mmZoom, 3 / mmZoom]);
      g.strokeStyle = col; g.lineWidth = 1.8 / mmZoom;
      g.beginPath(); g.arc(lx, lz, 6.4 / mmZoom, 0, Math.PI * 2); g.stroke();
      if (g.setLineDash) g.setLineDash([]);
    }
    g.fillStyle = next ? '#fff275' : locked ? 'rgba(20,15,6,.85)' : done ? 'rgba(12,8,22,.9)' : '#d8b24a';
    g.beginPath(); g.arc(lx, lz, 4.3 / mmZoom, 0, Math.PI * 2); g.fill();
    g.strokeStyle = col; g.lineWidth = 0.9 / mmZoom;
    g.beginPath(); g.arc(lx, lz, 4.3 / mmZoom, 0, Math.PI * 2); g.stroke();
  }
  // airport + helipad landmarks: a ringed cyan blip so they stand out on the radar
  function landmark(x, z) {
    var g = mmG, lx = (x - mmPx) * MAP_S, lz = (z - mmPz) * MAP_S;
    g.fillStyle = '#8de0ff';
    g.beginPath(); g.arc(lx, lz, 3.4 / mmZoom, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.2 / mmZoom;
    g.beginPath(); g.arc(lx, lz, 5.6 / mmZoom, 0, Math.PI * 2); g.stroke();
  }
  function drawMinimap() {
    var cv = el.minimap, g = cv.getContext('2d');
    var P = GAME.player;
    // (GAME.focus: the car when driving — and the front door from a room)
    var F = GAME.focus();
    var px = F.x;
    var pz = F.z;
    var h = P.inCar && P.car ? P.car.heading : P.heading;
    g.clearRect(0, 0, 180, 180);
    var zoom = P.inCar ? 0.62 : 0.85;
    mmG = g; mmPx = px; mmPz = pz; mmZoom = zoom;
    g.save();
    g.translate(90, 90);
    // heading-up radar: rotate so the player's forward direction points up
    g.rotate(h - Math.PI);
    g.scale(zoom, zoom);
    g.drawImage(mapBuffer, -(px + MAP_OX) * MAP_S, -(pz + MAP_OY) * MAP_S);
    if (maduraLocked()) {
      var mx0 = (520 - px) * MAP_S, mx1 = (575 - px) * MAP_S;
      var mg = g.createLinearGradient(mx0, 0, mx1, 0);
      mg.addColorStop(0, 'rgba(7,10,20,0)');
      mg.addColorStop(1, 'rgba(7,10,20,1)');
      g.fillStyle = mg;
      g.fillRect(mx0, -(pz + MAP_OY) * MAP_S, 600, MAP_H);
    }
    // blips (drawn in the rotated frame so they track the map)
    // a lost tape close by glints on the radar (only then: tapes.js)
    if (GAME.tapes) {
      var tn = GAME.tapes.nearby(px, pz);
      for (var tg = 0; tg < tn.length; tg++) blip(tn[tg].x, tn[tg].z, '#ffd0ea', 2.2 / zoom);
    }
    // Local Co-op Player 2 Radar Blip
    if (GAME.coop && GAME.coop.active && GAME.coop.p2) {
      blip(GAME.coop.p2.pos.x, GAME.coop.p2.pos.z, '#00e5ff', 4.8 / zoom);
    }
    // HAP Pizza Empire Outlets Radar Blips
    if (GAME.pizzaEmpire && GAME.pizzaEmpire.blips) {
      var pBlips = GAME.pizzaEmpire.blips();
      for (var pbi = 0; pbi < pBlips.length; pbi++) {
        var pb = pBlips[pbi];
        var g2 = mmG, lx = (pb.x - mmPx) * MAP_S, lz = (pb.z - mmPz) * MAP_S;
        var rim = 80 / mmZoom, l = Math.sqrt(lx * lx + lz * lz);
        if (l > rim) { lx *= rim / l; lz *= rim / l; }
        g2.strokeStyle = pb.color; g2.lineWidth = 2.2 / mmZoom;
        g2.beginPath(); g2.arc(lx, lz, (7.0 + 1.4 * Math.sin(uiT() * 4 + pbi)) / mmZoom, 0, Math.PI * 2); g2.stroke();
        g2.fillStyle = '#ffffff';
        g2.beginPath(); g2.arc(lx, lz, 4.0 / mmZoom, 0, Math.PI * 2); g2.fill();
        g2.fillStyle = pb.color;
        g2.beginPath(); g2.arc(lx, lz, 2.6 / mmZoom, 0, Math.PI * 2); g2.fill();
      }
    }
    // Aquatics Radar Blips (Shipwreck & Sunken Reefs)
    if (GAME.aquatics && GAME.aquatics.blips) {
      var aBlips = GAME.aquatics.blips();
      for (var abi = 0; abi < aBlips.length; abi++) {
        var ab = aBlips[abi];
        var g3 = mmG, alx = (ab.x - mmPx) * MAP_S, alz = (ab.z - mmPz) * MAP_S;
        var arim = 80 / mmZoom, al = Math.sqrt(alx * alx + alz * alz);
        if (al > arim) { alx *= arim / al; alz *= arim / al; }
        g3.strokeStyle = ab.color; g3.lineWidth = 2.0 / mmZoom;
        g3.beginPath(); g3.arc(alx, alz, (6.0 + 1.2 * Math.sin(uiT() * 3 + abi)) / mmZoom, 0, Math.PI * 2); g3.stroke();
        g3.fillStyle = '#00e5ff';
        g3.beginPath(); g3.arc(alx, alz, 3.2 / mmZoom, 0, Math.PI * 2); g3.fill();
      }
    }
    // nearby shops and property, so the doormats are findable from the radar.
    // Homes you own wear a white ring, shown whenever they are on the radar.
    if (GAME.shops) {
      var sb = GAME.shops.blips();
      for (var sbi = 0; sbi < sb.length; sbi++) {
        var sbp = sb[sbi];
        if (!catVis(sbp.home ? 'home' : 'shops')) continue;
        if (sbp.special) {
          var g2 = mmG, lx = (sbp.x - mmPx) * MAP_S, lz = (sbp.z - mmPz) * MAP_S;
          var rim = 80 / mmZoom, l = Math.sqrt(lx * lx + lz * lz);
          if (l > rim) { lx *= rim / l; lz *= rim / l; }
          g2.strokeStyle = sbp.color; g2.lineWidth = 2.0 / mmZoom;
          g2.beginPath(); g2.arc(lx, lz, (6.2 + 1.2 * Math.sin(uiT() * 5 + sbi)) / mmZoom, 0, Math.PI * 2); g2.stroke();
          g2.fillStyle = '#ffffff';
          g2.beginPath(); g2.arc(lx, lz, 3.6 / mmZoom, 0, Math.PI * 2); g2.fill();
          g2.fillStyle = sbp.color;
          g2.beginPath(); g2.arc(lx, lz, 2.4 / mmZoom, 0, Math.PI * 2); g2.fill();
          continue;
        }
        if (!sbp.home && U.dist2(sbp.x, sbp.z, px, pz) > 170 * 170) continue;
        if (sbp.home) {
          var hm = homeMarker(sbp.x - px, sbp.z - pz, zoom);
          if (hm.mode === 'dot') {
            g.fillStyle = sbp.color;
            g.beginPath(); g.arc(hm.x, hm.z, 4.4 / zoom, 0, Math.PI * 2); g.fill();
            g.strokeStyle = '#ffffff'; g.lineWidth = 1.6 / zoom; g.stroke();
          }
        } else {
          blip(sbp.x, sbp.z, sbp.color, 3.2 / zoom);
        }
      }
    }
    // active mission route (race checkpoints / current delivery stop)
    var mroute = catVis('objective') ? GAME.missions.getRoutePoints() : null;
    var mobj = GAME.missions.getObjectivePoint();
    if (mobj) {
      var mobjR = 6 + 1.8 * Math.sin(uiT() * 5);
      g.strokeStyle = 'rgba(255,225,79,.9)'; g.lineWidth = 1.8 / zoom;
      var moX = (mobj[0] - px) * MAP_S, moZ = (mobj[1] - pz) * MAP_S;
      var moRim = 80 / zoom, moL = Math.sqrt(moX * moX + moZ * moZ);
      if (moL > moRim) { moX *= moRim / moL; moZ *= moRim / moL; }
      g.beginPath(); g.arc(moX, moZ, mobjR / zoom, 0, Math.PI * 2); g.stroke();
      blip(mobj[0], mobj[1], '#ffe14f', 4.5 / zoom);
    }
    if (mroute && mroute.length) {
      g.strokeStyle = 'rgba(255,138,61,.95)';
      g.lineWidth = RADAR_ROUTE_W / zoom;
      g.beginPath();
      g.moveTo(0, 0);
      for (var mr = 0; mr < mroute.length; mr++) g.lineTo((mroute[mr][0] - px) * MAP_S, (mroute[mr][1] - pz) * MAP_S);
      g.stroke();
    }
    // nav route — same rule as the big map: an empty path strokes nothing,
    // the destination blip alone tells the story
    if (GAME.nav.dest && catVis('dest')) {
      if (GAME.nav.path.length) {
        g.strokeStyle = 'rgba(141,255,216,.95)';
        g.lineWidth = RADAR_ROUTE_W / zoom;
        g.beginPath();
        g.moveTo(0, 0);
        var path = GAME.nav.path;
        for (var np = 0; np < path.length; np++) g.lineTo((path[np].x - px) * MAP_S, (path[np].z - pz) * MAP_S);
        g.lineTo((GAME.nav.dest.x - px) * MAP_S, (GAME.nav.dest.z - pz) * MAP_S);
        g.stroke();
      }
      blip(GAME.nav.dest.x, GAME.nav.dest.z, DEST_HEX, 4.5 / zoom);
    }
    var mb = GAME.missions.getBlips();
    for (var i = 0; i < mb.length; i++) {
      if (mb[i].kind && !catVis(mb[i].kind)) continue;
      if (mb[i].kind === 'main') mainBlip(mb[i].x, mb[i].z, mb[i].state);
      else blip(mb[i].x, mb[i].z, mb[i].color, mb[i].size);
    }
    // whatever is going on in the street near you (streetlife.js)
    var sb = GAME.streetlife ? GAME.streetlife.blips() : [];
    for (var si = 0; si < sb.length; si++) {
      if (sb[si].ring) ringBlip(sb[si].x, sb[si].z, sb[si].color);
      else blip(sb[si].x, sb[si].z, sb[si].color, sb[si].size);
    }
    // and the strangers with a favour to ask (strangers.js)
    var kb = GAME.strangers ? GAME.strangers.blips() : [];
    for (var ki = 0; ki < kb.length; ki++) blip(kb[ki].x, kb[ki].z, kb[ki].color, kb[ki].size);
    // and the export crane on the harbour (export.js)
    var xb = GAME.exporter && GAME.exporter.blip();
    if (xb) blip(xb.x, xb.z, xb.color, 3.4 / zoom);
    // and both sides' people on the corners near you (gangs.js)
    var gb = GAME.gangs ? GAME.gangs.blips() : [];
    for (var gi = 0; gi < gb.length; gi++) blip(gb[gi].x, gb[gi].z, gb[gi].color, gb[gi].size / zoom);
    // and where Lola's big score goes next (heist.js)
    var hb = GAME.heist ? GAME.heist.blips() : [];
    for (var hi = 0; hi < hb.length; hi++) blip(hb[hi].x, hb[hi].z, hb[hi].color, hb[hi].size);
    // POI dots, live and legend-aware (they used to be baked into the base
    // image, where the legend couldn't touch them)
    var pois = GAME.city.pois, pi;
    if (catVis('hospital')) for (pi = 0; pi < pois.hospitals.length; pi++) blip(pois.hospitals[pi].x, pois.hospitals[pi].z, HOSPITAL_HEX, 3);
    if (catVis('police')) for (pi = 0; pi < pois.stations.length; pi++) blip(pois.stations[pi].x, pois.stations[pi].z, '#5aa0ff', 3);
    if (catVis('police') && GAME.police && GAME.police.hotScenes.length) {
      var hotR = GAME.police.hotScenes, rimR = 80 / zoom, hx, hz, hl;
      for (var hr = 0; hr < hotR.length; hr++) {
        hx = (hotR[hr].x - px) * MAP_S; hz = (hotR[hr].z - pz) * MAP_S;
        hl = Math.sqrt(hx * hx + hz * hz);
        if (hl > rimR) { hx *= rimR / hl; hz *= rimR / hl; }
        g.strokeStyle = 'rgba(255,100,60,' + U.clamp(0.9 - (GAME.time - hotR[hr].t) / 200, 0.2, 0.9).toFixed(2) + ')';
        g.lineWidth = 1.8 / zoom;
        g.beginPath();
        g.arc(hx, hz, (5 + 1.4 * Math.sin(uiT() * 5 + hr)) / zoom, 0, Math.PI * 2);
        g.stroke();
      }
    }
    if (catVis('respray')) for (pi = 0; pi < pois.resprays.length; pi++) blip(pois.resprays[pi].door.x, pois.resprays[pi].door.z, '#c86bff', 3);
    if (catVis('airport')) landmark(GAME.city.airport.apron.x, GAME.city.airport.apron.z);
    var pads = shownHelipads();
    for (pi = 0; pi < pads.length; pi++) landmark(pads[pi].x, pads[pi].z);
    if (catVis('shops') && GAME.city.islaPois) landmark(GAME.city.islaPois.factory.x, GAME.city.islaPois.factory.z);
    if (catVis('multiplayer') && GAME.multiplayer) {
      GAME.multiplayer.drawBlips(function (x, z, col, sz) {
        blip(x, z, col, sz / zoom);
      });
    }
    var cars = GAME.world.cars;
    for (var c = 0; c < cars.length; c++) {
      var pc = cars[c];
      // only actively-pursuing cruisers show as blips (not idle/parked ones)
      if (pc.isPolice && !pc.dead && pc.ai && (pc.ai.mode === 'chase' || pc.ai.mode === 'roadblock')) blip(pc.pos.x, pc.pos.z, '#5aa0ff', 3);
      // the car a job has sent after you (missions.js: Rico's men)
      else if (pc.heavy && !pc.dead) blip(pc.pos.x, pc.pos.z, '#ff3b3b', 3);
    }
    var peds = GAME.world.peds;
    for (var pd = 0; pd < peds.length; pd++) {
      if (peds[pd].isCop && !peds[pd].dead) blip(peds[pd].pos.x, peds[pd].pos.z, '#5aa0ff', 2);
      else if (peds[pd].missionFoe && !peds[pd].dead) blip(peds[pd].pos.x, peds[pd].pos.z, '#ff3b3b', 2);
    }
    g.restore();
    // player arrow: fixed, always pointing up (the radar rotates beneath it)
    g.save();
    g.translate(90, 90);
    g.fillStyle = '#ffffff';
    g.strokeStyle = '#ff4fa3';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -8); g.lineTo(6, 6); g.lineTo(0, 2); g.lineTo(-6, 6);
    g.closePath(); g.fill(); g.stroke();
    g.restore();
    // the radar is heading-up, so north moves — ride an N badge around the
    // rim so there is always a sense of direction at a glance
    var nx2 = 90 - 74 * Math.sin(h), ny2 = 90 + 74 * Math.cos(h);
    g.fillStyle = 'rgba(8,4,18,.85)';
    g.beginPath(); g.arc(nx2, ny2, 8, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,105,180,.8)'; g.lineWidth = 1.2;
    g.beginPath(); g.arc(nx2, ny2, 8, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffd9f2';
    g.font = '800 10px "Segoe UI", Arial, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('N', nx2, ny2 + 0.5);
  }

  function updateCashText() {
    el.cash.textContent = GAME.fmtRp ? GAME.fmtRp(shownCash) : ('Rp ' + Math.floor(shownCash) + 'K');
  }

  function update(dt) {
    if (!mapBuffer) return;
    stepPager(dt);
    GAME.nav.update(dt);
    if (GAME.frame % 3 === 0) drawMinimap();
    if (GAME.frame % 10 === 0) { refreshControlsBar(); api.refreshFsBtn(); }
    // cash tick-up
    if (shownCash !== targetCash) {
      var diff = targetCash - shownCash;
      var step = Math.max(1, Math.abs(diff) * dt * 4);
      shownCash += Math.sign(diff) * Math.min(Math.abs(diff), step);
      if (Math.abs(targetCash - shownCash) < 1) shownCash = targetCash;
      else if (GAME.frame % 4 === 0) GAME.audio.cashTick();
      updateCashText();
    }
    var P = GAME.player;
    // The town clock: dayPhase 0 is midnight, 0.5 is noon, 24 hours around
    // the wheel — pinned day or night freezes it with the sun. The 150 s day
    // makes a raw minute hand a blur (9.6 game-minutes a second), so it
    // reads in ten-minute steps, ticking about once a real second.
    var cm = Math.floor(GAME.dayPhase * 144) * 10 % 1440;
    if (cm !== lastClock) {
      lastClock = cm;
      el.clock.textContent = (cm < 600 ? '0' : '') + Math.floor(cm / 60) + ':' + (cm % 60 === 0 ? '00' : cm % 60);
    }
    var hw = U.clamp(P.health, 0, 100), aw = U.clamp(P.armor, 0, 100);
    if (hw !== lastHealthW) { lastHealthW = hw; el['health-fill'].style.width = hw + '%'; }
    if (aw !== lastArmorW) { lastArmorW = aw; el['armor-fill'].style.width = aw + '%'; }
    // aircraft wear their condition on the HUD: their damage is otherwise
    // invisible until the explosion, and "wasted out of nowhere" was just a
    // dying airframe nobody could see
    if (vehicleLine === undefined) vehicleLine = document.getElementById('vehicle-line');
    var vl = vehicleLine;
    if (vl) {
      var av = P.inCar && P.car && (P.car.spec.heli || P.car.spec.plane) ? P.car : null;
      var nosCar = (!av && P.inCar && P.car && P.car.nos) ? P.car : null;
      var acol = '', atext = '';
      if (av) {
        var af = U.clamp(av.hp / av.spec.hp, 0, 1);
        var apct = Math.round(af * 100);
        acol = af > 0.6 ? '#8dffd8' : af > 0.3 ? '#ffd24a' : '#ff5d7a';
        atext = 'AIRFRAME ' + apct + '%';
      } else if (nosCar) {
        var nFuel = Math.round(nosCar.nosTank !== undefined ? nosCar.nosTank : 100);
        acol = nosCar.nosActive ? '#00e5ff' : (nFuel > 25 ? '#8dffd8' : '#ff9800');
        atext = 'NOS ' + nFuel + '%' + (nosCar.nosActive ? ' 🔥 BURST' : ' [R3/SHIFT]');
      }
      if (atext !== lastAirTxt || acol !== lastAirCol) {
        lastAirTxt = atext; lastAirCol = acol;
        if (av || nosCar) {
          vl.textContent = atext;
          vl.style.color = acol;
          vl.style.display = 'block';
          vl.style.textShadow = nosCar && nosCar.nosActive ? '0 0 10px #00e5ff' : '0 0 8px rgba(0,0,0,.7)';
        } else vl.style.display = 'none';
      }
    }
    stepMessages(dt);
    stepLockHint();
    if (hitT > 0) { hitT -= dt; if (hitT <= 0) $('hit-dir').style.opacity = 0; }
    var P0 = GAME.player, low = P0.state === 'alive' && P0.health > 0 && P0.health < LOW_HEALTH;
    if (low !== lowShown) { lowShown = low; lowT = 0; $('low-health').style.display = low ? 'block' : 'none'; }
    if (low) {
      // ten seconds of pulse, then it fades; a fresh hit lights it again
      if (P0.health < lowHp) lowT = 0;
      lowT += dt;
      var spent = lowT > LOW_PULSE;
      if (spent !== lowSpent) { lowSpent = spent; $('low-health').classList.toggle('spent', spent); }
    } else if (lowSpent) { lowSpent = false; $('low-health').classList.remove('spent'); }
    lowHp = P0.health;
    stepTips(dt);
    if (countT > 0) { countT -= dt; if (countT <= 0) el['count-big'].style.opacity = 0; }
    if (radioT > 0) { radioT -= dt; if (radioT <= 0) el['radio-popup'].style.opacity = 0; }
    zoneT -= dt;
    if (zoneT <= 0) {
      zoneT = 2;
      var zf = GAME.focus();
      var zn = GAME.city.districtName(zf.x, zf.z);
      if (zn !== lastZone) {
        lastZone = zn;
        el['zone-popup'].textContent = zn;
        placeZone();
        el['zone-popup'].style.opacity = 1;
        setTimeout(function () { el['zone-popup'].style.opacity = 0; }, 2600);
      }
    }
  }

  // The district name shares the top centre with a running mission's title
  // and objective, and was drawn straight over them: it goes underneath while
  // one is up (and moves when one starts or ends under it).
  function placeZone() {
    var mh = el['mission-hud'];
    el['zone-popup'].style.top = mh.style.display === 'block' ? (mh.offsetTop + mh.offsetHeight + 6) + 'px' : '';
  }

  // ---------- the pause screen: a menu down the left, a card beside it ----------
  // The menu's entries either do something (RESUME, MAP, LOLA, PHOTOS) or
  // open a section in the card (STATS, SETTINGS, GAME). On the keys, up and
  // down walk the menu, right (or Enter) goes into an open card, and left
  // comes back out; in the card the arrows walk its buttons. Esc resumes.
  var pauseSel = 0, pauseZone = 'tabs', pausePanel = 'pp-stats';
  function visible(list) {
    var out = [];
    for (var i = 0; i < list.length; i++) if (list[i].offsetParent !== null) out.push(list[i]);
    return out;
  }
  function pauseButtons() {
    return visible(pauseZone === 'tabs' ? el['pause-screen'].querySelectorAll('.ptab')
      : $(pausePanel).querySelectorAll('.mbtn'));
  }
  function showPausePanel(id) {
    pausePanel = id;
    var ps = el['pause-screen'].querySelectorAll('.ppanel');
    for (var i = 0; i < ps.length; i++) ps[i].classList.toggle('on', ps[i].id === id);
    var ts = el['pause-screen'].querySelectorAll('.ptab');
    for (var j = 0; j < ts.length; j++) ts[j].classList.toggle('open', ts[j].getAttribute('data-panel') === id);
    if (id === 'pp-missions') paintPauseMissions();
    else if (id === 'pp-stats') paintPauseStats();
    else if (id === 'pp-multiplayer') paintPauseMultiplayer();
  }
  function paintPauseSel() {
    var all = el['pause-screen'].querySelectorAll('.mbtn');
    for (var k = 0; k < all.length; k++) all[k].classList.remove('kfocus');
    var bs = pauseButtons();
    if (!bs.length) return;
    pauseSel = (pauseSel % bs.length + bs.length) % bs.length;
    bs[pauseSel].classList.add('kfocus');
    if (pauseZone === 'panel' && bs[pauseSel].scrollIntoView) bs[pauseSel].scrollIntoView({ block: 'nearest' });
  }
  function pauseRowStep(bs, cur, dir) {
    var r0 = bs[cur].getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    var best = cur, bd = 1e9;
    for (var i = 0; i < bs.length; i++) {
      var r = bs[i].getBoundingClientRect(), y = r.top + r.height / 2;
      if ((y - cy) * dir <= 4) continue;
      var d = Math.abs(y - cy) * 3 + Math.abs(r.left + r.width / 2 - cx);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }
  function pressPause(b) {
    b.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    if (GAME.paused) paintPauseSel();   // a toggle relabels; keep the light on it
  }
  function enterPanel() {
    pauseZone = 'panel'; pauseSel = 0;
    if (!pauseButtons().length) pauseZone = 'tabs';
    paintPauseSel();
  }
  function pauseKey(code) {
    var bs = pauseButtons();
    if (!bs.length) return false;
    var cur = (pauseSel % bs.length + bs.length) % bs.length, b = bs[cur];
    if (pauseZone === 'tabs') {
      if (code === 'ArrowDown' || code === 'Tab') pauseSel = cur + 1;
      else if (code === 'ArrowUp') pauseSel = cur - 1;
      else if (code === 'ArrowRight' || code === 'Enter' || code === 'Space') {
        var panel = b.getAttribute('data-panel');
        if (panel) { showPausePanel(panel); enterPanel(); return true; }
        if (code === 'ArrowRight') return true;   // RESUME is not a door
        pressPause(b);
        return true;
      } else return false;
      paintPauseSel();
      // walking onto a section opens it, as a tap would
      var nb = pauseButtons()[pauseSel], np = nb && nb.getAttribute('data-panel');
      if (np) showPausePanel(np);
      return true;
    }
    if (code === 'ArrowRight' || code === 'Tab') pauseSel = cur + 1;
    else if (code === 'ArrowLeft') {
      if (cur === 0) {
        // back out to the menu, on the section you came from
        pauseZone = 'tabs';
        var ts = pauseButtons();
        for (var i = 0; i < ts.length; i++) if (ts[i].getAttribute('data-panel') === pausePanel) pauseSel = i;
      } else pauseSel = cur - 1;
    }
    else if (code === 'ArrowDown') pauseSel = pauseRowStep(bs, cur, 1);
    else if (code === 'ArrowUp') pauseSel = pauseRowStep(bs, cur, -1);
    else if (code === 'Enter' || code === 'Space') { pressPause(b); return true; }
    else return false;
    paintPauseSel();
    return true;
  }
  // what you have done, as the STATS card shows it
  function paintPauseStats() {
    var box = $('pause-stats');
    if (!box) return;
    var rows = [], isOpen = !GAME.isla || GAME.isla.isOpen();
    rows.push(['UANG', 'Rp ' + Math.floor(GAME.player.cash).toLocaleString('id-ID'), 'gold']);
    var done = 0;
    if (GAME.missions) {
      var defs = GAME.missions.DEFS, bests = GAME.bests || {};
      for (var mi = 0; mi < defs.length; mi++) if (bests[defs[mi].id] !== undefined) done++;
      rows.push(['MISSIONS', done + ' / ' + defs.length + (done >= defs.length ? ' ✓' : '')]);
    }
    if (GAME.strangers && GAME.strangers.total) rows.push(['STRANGERS', GAME.strangers.done + ' / ' + GAME.strangers.total]);
    if (GAME.stunts) {
      var ST = GAME.stunts;
      rows.push(['STUNT JUMPS', ST.found + ' / ' + ST.total + (ST.complete ? ' ✓' : '')]);
      if (isOpen && ST.islaTotal) rows.push(['ISLA JUMPS', ST.islaFound + ' / ' + ST.islaTotal + (ST.islaComplete ? ' ✓' : '')]);
    }
    if (GAME.tapes && GAME.tapes.total) rows.push(['LOST TAPES', GAME.tapes.found + ' / ' + GAME.tapes.total]);
    var homes = (GAME.prefs && GAME.prefs.safehouses) || [];
    rows.push(['PLACES OWNED', String(homes.length)]);
    box.innerHTML = rows.map(function (r) {
      return '<span class="k">' + r[0] + '</span><span class="v' + (r[2] ? ' ' + r[2] : '') + '">' + r[1] + '</span>';
    }).join('');
    // what the mission count is FOR while the bridges are still shut
    var pm = $('pause-missions');
    if (pm) pm.textContent = !GAME.missions ? '' : isOpen ? (done >= GAME.missions.DEFS.length ? 'Every mission done.' : '')
      : Math.min(done, 4) + ' / 4 misi untuk membuka Jembatan Suramadu ke Isla Madura.';
    var sj = $('pause-stunts');
    if (sj) sj.textContent = GAME.stunts && GAME.stunts.complete ? 'Every stunt jump found.' : '';
  }

  function paintPauseMissions() {
    var box = $('pause-missions-content');
    if (!box) return;
    var bests = GAME.bests || {};
    var defs = (GAME.missions && GAME.missions.DEFS) || [];
    var isOpen = !GAME.isla || GAME.isla.isOpen();
    var prog = GAME.isla ? GAME.isla.unlockProgress() : { done: 0, need: 4 };

    var html = '<div class="pmiss-wrap">';

    // 1. SURAMADU BRIDGE STATUS
    html += '<div class="pmiss-status-banner ' + (isOpen ? 'unlocked' : 'locked') + '">';
    if (isOpen) {
      html += '<span class="pmiss-icon">🌉</span> <div><strong>JEMBATAN SURAMADU DIBUKA</strong><br><small>Akses ke Pulau Madura bebas dijelajahi!</small></div>';
    } else {
      var sisa = prog.need - prog.done;
      html += '<span class="pmiss-icon">🔒</span> <div><strong>JEMBATAN SURAMADU DITUTUP POLISI</strong><br><small>Selesaikan ' + sisa + ' misi delivery di Malang untuk membuka gerbang ke Madura (' + prog.done + '/' + prog.need + ').</small></div>';
    }
    html += '</div>';

    // 2. CERITA UTAMA (ACT 1, ACT 2, ACT 3)
    html += '<div class="pmiss-section"><h4 class="pmiss-h4">👑 MISI CERITA UTAMA (HAP vs SINDIKAT SALAZAR)</h4>';
    var acts = [
      { num: 1, title: 'BABAK 1: KEKUASAAN WAGIR & SITIREJO', desc: 'Bangun reputasi kurir HAP Pizza & bersihkan pembuat pizza tiruan.' },
      { num: 2, title: 'BABAK 2: PERANG SINDIKAT RICO SALAZAR', desc: 'Rebut gudang Sukun, habisi penagih utang, & rebut buku kas Salazar.' },
      { num: 3, title: 'BABAK 3: PENYERBUAN PULAU MADURA', desc: 'Hancurkan markas persembunyian Madura & habisi bos Rico Salazar.' }
    ];

    acts.forEach(function (act) {
      var actDefs = defs.filter(function (d) { return d.isMain && d.act === act.num; });
      var actDone = actDefs.filter(function (d) { return bests[d.id] !== undefined; }).length;
      var actComplete = actDone >= actDefs.length && actDefs.length > 0;
      var actLocked = (act.num === 3 && !isOpen);

      html += '<div class="pmiss-act-card ' + (actComplete ? 'done' : (actLocked ? 'locked' : 'active')) + '">';
      html += '<div class="pmiss-act-hdr"><span>' + act.title + '</span><span class="pmiss-count">' + (actComplete ? 'SELESAI ✓' : (actLocked ? 'TERKUNCI 🔒' : actDone + ' / ' + actDefs.length)) + '</span></div>';
      html += '<div class="pmiss-act-desc">' + act.desc + '</div>';
      html += '<div class="pmiss-list">';
      actDefs.forEach(function (d) {
        var isDone = bests[d.id] !== undefined;
        var isAvail = (GAME.missions && GAME.missions.defAvailable) ? GAME.missions.defAvailable(d) : (!d.isla || isOpen);
        var statusBadge = isDone ? '<span class="pbadge done">✓ SELESAI</span>' : (isAvail ? '<span class="pbadge ready">⚡ TERSEDIA</span>' : '<span class="pbadge locked">🔒 TERKUNCI</span>');
        html += '<div class="pmiss-item ' + (isDone ? 'item-done' : '') + '">';
        html += '<span class="pmiss-star">★</span> <span class="pmiss-name">' + d.name + '</span> ' + statusBadge;
        html += '</div>';
      });
      html += '</div></div>';
    });
    html += '</div>';

    // 3. MISI SAMPINGAN (SIDE ACTIVITIES)
    html += '<div class="pmiss-section"><h4 class="pmiss-h4">🎯 AKTIVITAS & MISI SAMPINGAN</h4>';
    var sides = [
      { icon: '🏁', label: 'Balapan Liar Jalanan', type: 'race' },
      { icon: '🛵', label: 'Pengantaran Pizza Ekstra', type: 'courier' },
      { icon: '💀', label: 'Rusuh Rampage Jalanan', type: 'rampage' }
    ];
    html += '<div class="pmiss-grid">';
    sides.forEach(function (s) {
      var sDefs = defs.filter(function (d) { return !d.isMain && d.type === s.type; });
      var sDone = sDefs.filter(function (d) { return bests[d.id] !== undefined; }).length;
      html += '<div class="pmiss-stat-card"><span class="ps-icon">' + s.icon + '</span><span class="ps-label">' + s.label + '</span><strong class="ps-val">' + sDone + ' / ' + sDefs.length + '</strong></div>';
    });
    // Strangers
    var stDone = (GAME.strangers && GAME.strangers.found) || 0;
    var stTot = (GAME.strangers && GAME.strangers.total) || 12;
    html += '<div class="pmiss-stat-card"><span class="ps-icon">❓</span><span class="ps-label">Misi Warga Wagir</span><strong class="ps-val">' + stDone + ' / ' + stTot + '</strong></div>';
    // Golden Pizza Box
    var tpDone = (GAME.tapes && GAME.tapes.found) || 0;
    var tpTot = (GAME.tapes && GAME.tapes.total) || 30;
    html += '<div class="pmiss-stat-card"><span class="ps-icon">🍕</span><span class="ps-label">Kotak Pizza Emas</span><strong class="ps-val">' + tpDone + ' / ' + tpTot + '</strong></div>';
    // Heist
    var hDone = (GAME.heist && GAME.heist.complete) ? 'SELESAI ✓' : 'TERSEDIA';
    html += '<div class="pmiss-stat-card"><span class="ps-icon">🏦</span><span class="ps-label">Bobol Brankas Benny</span><strong class="ps-val">' + hDone + '</strong></div>';
    html += '</div></div>';

    html += '</div>';
    box.innerHTML = html;
  }

  function paintPauseMultiplayer() {
    var box = $('pause-multiplayer-content');
    if (!box || !GAME.multiplayer) return;
    var mp = GAME.multiplayer;
    var isConn = mp.isConnected;
    var list = mp.getPlayerList();

    var html = '<div class="pmp-wrap">';

    // 1. Status header
    html += '<div class="pmp-status ' + (isConn ? 'online' : 'offline') + '">';
    html += '<div><strong>STATUS SERVER: ' + (isConn ? '🟢 TERHUBUNG (WSS ONLINE)' : '🔴 TERPUTUS') + '</strong><br>';
    html += '<small>' + (isConn ? list.length + ' Kurir aktif di Wagir City' : 'Menghubungkan ulang...') + '</small></div>';
    html += '<button class="mbtn" id="btn-mp-chat" style="padding:4px 10px; font-size:11px;">💬 BUKA CHAT (T)</button>';
    html += '</div>';

    // 2. Nickname form
    html += '<div class="pmp-name-box" style="margin-top:10px; display:flex; align-items:center; gap:8px;">';
    html += '<span style="color:#ffe08a; font-weight:800; font-size:12px;">NAMA ANDA:</span> ';
    html += '<input type="text" id="inp-mp-name" value="' + mp.myName + '" maxlength="18" style="background:#0c0818; border:1px solid #ff7fd0; border-radius:4px; color:#fff; padding:4px 8px; font-size:12px; width:160px;"> ';
    html += '<button class="mbtn" id="btn-mp-setname" style="padding:4px 10px; font-size:11px;">SIMPAN</button>';
    html += '</div>';

    // 3. Player list
    html += '<h4 style="color:#ff9fdc; margin:14px 0 6px; font-size:12px; letter-spacing:2px;">DAFTAR PEMAIN ONLINE (' + list.length + ')</h4>';
    html += '<div class="pmp-list" style="display:flex; flex-direction:column; gap:6px; max-height:220px; overflow-y:auto;">';
    list.forEach(function (p) {
      html += '<div class="pmp-item ' + (p.me ? 'is-me' : '') + '" style="display:flex; justify-content:space-between; align-items:center; background:rgba(255,255,255,0.05); padding:6px 10px; border-radius:4px; font-size:12px;">';
      html += '<span><span class="pmp-dot" style="margin-right:6px;">' + (p.me ? '⭐' : '🟢') + '</span><strong style="color:#fff;">' + p.name + '</strong></span>';
      html += '<span style="color:#8dffd8; font-size:11px;">' + (p.me ? 'Posisi Anda' : p.dist + 'm dari Anda ' + (p.inCar ? '🚗' : '🚶')) + '</span>';
      html += '</div>';
    });
    html += '</div></div>';

    box.innerHTML = html;

    var btnName = $('btn-mp-setname');
    if (btnName) {
      btnName.onclick = function () {
        var val = $('inp-mp-name').value;
        if (val) mp.setName(val);
        paintPauseMultiplayer();
      };
    }
    var btnChat = $('btn-mp-chat');
    if (btnChat) {
      btnChat.onclick = function () {
        if (GAME.paused) GAME.togglePause();
        mp.openChat();
      };
    }
  }

  // ---------- what is hurting you ----------
  // Damage was a red flash of the whole screen, with no way to tell which
  // way to look. Now an arc turns toward whoever did it and fades over a
  // second; and below a quarter of your health the screen's edges pulse
  // until you patch up.
  var hitT = 0, lowShown = false, LOW_HEALTH = 25;
  var lowT = 0, lowHp = 100, lowSpent = false, LOW_PULSE = 10;
  function hitFrom(x, z) {
    var h = $('hit-dir');
    if (!h || !isFinite(x) || !isFinite(z)) return;
    var f = GAME.focus(), dx = x - f.x, dz = z - f.z, d = Math.sqrt(dx * dx + dz * dz);
    if (d < 0.5) return;
    var yaw = GAME.cam.yaw;
    var right = dx * -Math.cos(yaw) + dz * Math.sin(yaw), ahead = dx * Math.sin(yaw) + dz * Math.cos(yaw);
    h.style.transform = 'translate(-50%,-50%) rotate(' + Math.atan2(right, ahead).toFixed(3) + 'rad)';
    h.style.opacity = 1;
    hitT = 1;
  }

  // ---------- the first minute ----------
  // The mouse needed a click nobody mentioned, at the start and again after
  // every pause resumed from the keyboard (Esc carries no gesture the lock
  // can use). Say so whenever it is missing.
  var lockHintOn = false;
  function lockHint(on) {
    if (on === lockHintOn) return;
    lockHintOn = on;
    var h = $('lock-hint');
    if (h) h.style.display = on ? 'block' : 'none';
  }
  function stepLockHint() {
    lockHint(!!GAME.started && !GAME.isTouch && !GAME.input.pointerLocked && GAME.player.state === 'alive');
  }
  // Two tips, once per save, for someone who has not done anything yet: what
  // the coloured rings are, and what four of them open. The welcome line was
  // the only guidance there was.
  var tipT = 0, TIPS = [
    { at: 7, text: function () {
      return 'The coloured rings are missions — races, deliveries, rampages and takedowns. Stop in one to start it. ' +
        (GAME.isTouch ? 'Tap the radar for the map.' : 'P opens the map.');
    } },
    { at: 17, text: function () {
      return GAME.isla && !GAME.isla.isOpen() ? 'Selesaikan 4 misi untuk membuka Jembatan Suramadu ke Isla Madura.' : '';
    } }
  ];
  function stepTips(dt) {
    var pr = GAME.prefs || {};
    if (pr.tipsSeen || !GAME.started) return;
    // Lola's welcome (guide.js) covers both, in her own words and her order
    if (pr.guide) { pr.tipsSeen = true; return; }
    // a save with missions in it already knows all this
    for (var k in (GAME.bests || {})) { GAME.prefs = pr; pr.tipsSeen = true; return; }
    var before = tipT;
    tipT += dt;
    for (var i = 0; i < TIPS.length; i++) {
      if (before < TIPS[i].at && tipT >= TIPS[i].at) {
        var t = TIPS[i].text();
        if (t) api.message(t, 6);
      }
    }
    if (tipT >= TIPS[TIPS.length - 1].at) {
      GAME.prefs = pr;
      pr.tipsSeen = true;
      GAME.save();
    }
  }

  // ---------- the message feed ----------
  // One line used to carry everything, and each message wiped the one before
  // it: "MISSION FAILED" was gone the moment the radio named a station. Now a
  // short stack, newest at the bottom, each line on its own clock; the same
  // message again just restarts the newest one's.
  var MSG_MAX = 3, msgs = [];
  function pushMessage(text, dur) {
    var top = msgs[msgs.length - 1];
    if (top && !top.fading && top.el.textContent === text) { top.t = dur; return; }
    var line = document.createElement('div');
    line.className = 'msg';
    line.textContent = text;
    el['msg-line'].appendChild(line);
    msgs.push({ el: line, t: dur, fading: false });
    while (msgs.length > MSG_MAX) msgs.shift().el.remove();
    for (var i = 0; i < msgs.length; i++) msgs[i].el.classList.toggle('old', i < msgs.length - 1);
  }
  // The pager: who the work is from, and what they have to say about it — a
  // card of its own up in the corner, so a line of story never shoves a
  // MISSION PASSED out of the message stack. One page at a time; the rest
  // wait their turn.
  var pages = [], pageT = 0, paging = false, gapT = 0;
  function nextPage() {
    var p = pages.shift();
    if (!p || !el.pager) { paging = false; if (el.pager) el.pager.classList.remove('on'); return; }
    paging = true;
    pageT = p.dur;
    el['pager-from'].textContent = '📟 ' + p.from;
    el['pager-text'].textContent = p.text;
    // and who it is from, by their face (cast.js)
    var id = GAME.cast && GAME.cast.idFor(p.from);
    if (el['pager-face']) el['pager-face'].innerHTML = id ? GAME.cast.portrait(id) : '';
    // under the radar on a phone, where it moves up into this corner
    el.pager.style.top = GAME.isTouch ? '152px' : '';
    el.pager.classList.add('on');
    if (GAME.audio.pagerBeep) GAME.audio.pagerBeep();
  }
  function pager(from, text, dur) {
    pages.push({ from: from, text: String(text), dur: dur || Math.max(5, Math.min(10, String(text).length * 0.065)) });
    if (!paging && gapT <= 0) nextPage();
  }
  function stepPager(dt) {
    if (paging) {
      pageT -= dt;
      if (pageT <= 0) { el.pager.classList.remove('on'); paging = false; gapT = 0.45; }
      return;
    }
    if (gapT > 0) gapT -= dt;
    if (pages.length && gapT <= 0) nextPage();
  }
  function stepMessages(dt) {
    for (var i = msgs.length - 1; i >= 0; i--) {
      var m = msgs[i];
      m.t -= dt;
      if (m.t <= 0 && !m.fading) { m.fading = true; m.el.classList.add('out'); }
      if (m.t <= -0.35) { m.el.remove(); msgs.splice(i, 1); }
    }
  }

  // ---------- in-game dialog (the game never throws browser popups) ----------
  var dlgOnOk = null;
  function dialog(opts) {
    dlgOnOk = opts.onOk || null;
    $('game-modal-title').textContent = opts.title || '';
    $('game-modal-body').textContent = opts.body || '';
    var ok = $('game-modal-ok'), cancel = $('game-modal-cancel');
    ok.textContent = opts.ok || 'CONFIRM';
    ok.className = 'mbtn' + (opts.danger ? ' danger' : '');
    cancel.style.display = opts.cancel === false ? 'none' : '';
    $('game-modal').style.display = 'flex';
  }
  function closeDialog(confirmed) {
    $('game-modal').style.display = 'none';
    var fn = confirmed ? dlgOnOk : null;
    dlgOnOk = null;
    if (fn) fn();
  }

  Object.assign(api, {
    init: init,
    update: update,
    dialog: dialog,
    dialogOpen: function () { return !!$('game-modal') && $('game-modal').style.display === 'flex'; },
    dialogKey: function (code) {
      if (code === 'Enter' || code === 'KeyE') closeDialog(true);
      else if (code === 'Escape') closeDialog(false);
    },
    toggleMapLabels: toggleMapLabels,
    toggleMapLegend: toggleMapLegend,
    mapCenter: mapCenter,
    toggleMap: function (force) {
      if (!GAME.started) return;
      var open = force !== undefined ? force : !GAME.mapOpen;
      GAME.mapOpen = open;
      el['map-screen'].style.display = open ? 'flex' : 'none';
      // the sim loop halts while the map is open; syncOverlayMusic below
      // silences every voice the halted tick would otherwise leave held
      if (open) {
        mapCentreOnYou = mapZoom > 1;
        // on a pad the cursor starts on you; with a mouse there is none
        var you = GAME.focus();
        mapCur = GAME.controls && GAME.controls.usingPad() ? { x: you.x, z: you.z } : null;
        mapHint();
        drawBigMap();
        startMapLoop();
      } else {
        stopMapLoop();
        mapCur = null;
        mapHover = null;
        hideMapTip();
        el.bigmap.width = el.bigmap.height = 0;
        if (!GAME.paused) GAME.audio.resume(); // don't leave the context suspended
      }
      // the map is a mouse screen: hand the cursor back without touching
      // fullscreen (Esc would drop both, which is why we never make the
      // player reach for it)
      if (open) GAME.releasePointer();
      else GAME.regainPointer();
      if (GAME.syncOverlayMusic) GAME.syncOverlayMusic();
      api.refreshFsBtn();
    },
    mapClear: function () { GAME.nav.clear(); if (GAME.mapOpen) drawBigMap(); },
    pauseKey: pauseKey,
    // the help cards alone (touch.js, on a switch between thumbs and keys)
    keyHelp: paintKeyHelp,
    // after a rebind: the bar and both help cards say the new keys
    keysChanged: function () {
      ctlMode = ''; refreshControlsBar(); paintKeyHelp();
      if (api.paintHintBar) api.paintHintBar();
      if (!GAME.started && el['press-enter'] && !el['press-enter'].classList.contains('loading')) titleText();
      if (GAME.mapOpen) {
        mapHint();
        // a mouse back in hand: the pad's cursor goes
        if (mapCur && !(GAME.controls && GAME.controls.usingPad())) { mapCur = null; drawBigMap(); }
      }
    },
    lockHint: lockHint,
    hitFrom: hitFrom,
    // +/- (keys and buttons): about the middle of the map
    mapZoom: function (f) {
      if (!GAME.mapOpen) return;
      if (mapCur) zoomMapAt((mapCur.x + MAP_OX) * MAP_S * mapScale - mapPanX, (mapCur.z + MAP_OY) * MAP_S * mapScale - mapPanY, f);
      else zoomMapAt(el.bigmap.width / 2, el.bigmap.height / 2, f);
    },
    mapPad: mapPad,
    mapPick: mapPick,
    mapSoloStep: stepSolo,
    get mapSolo() { return mapSolo; },
    get mapCursor() { return mapCur ? { x: mapCur.x, z: mapCur.z } : null; },
    get mapZoomLevel() { return mapZoom; },
    redrawMap: function () { if (GAME.mapOpen) drawBigMap(); },
    toggleControlsBar: function () {
      GAME.prefs = GAME.prefs || {};
      GAME.prefs.hideCtl = !GAME.prefs.hideCtl;
      GAME.save();
      ctlMode = '';
      refreshControlsBar();
      if (api.paintHintBar) api.paintHintBar();
      return !GAME.prefs.hideCtl;
    },
    cashChanged: function () { targetCash = GAME.player.cash; },
    wantedChanged: function (n) {
      // Both police.js paths already funnel through here, so this is the one
      // place that sees every change — but neither of them passes the level
      // you were ON, and the direction is the whole message. Keep it here.
      var rising = n > wantedShown;
      if (rising) GAME.haptics.wantedUp(n);
      // the first star, and the first time it is three: what they mean
      if (rising && GAME.lola && GAME.started) GAME.lola.first(n >= 3 ? 'stars3' : 'star');
      else if (n === 0 && wantedShown > 0) GAME.haptics.wantedClear();
      wantedShown = n;
      // Police.js calls wantedStatus() every frame, but a star can arrive on
      // the same tick as the crime. Ask for the state now instead of painting
      // one stale frame of clear gold.
      if (n === 0) wantedStatusNow = 'clear';
      else if (GAME.police && GAME.police.status) wantedStatusNow = GAME.police.status;
      paintWantedStatus();
    },
    setWeapon: function (name, ammo, iconSvg) {
      if (!el['weapon-line']) return; // may fire before the HUD is wired up
      el['weapon-line'].textContent = name + (ammo === '' ? '' : '  ·  ' + ammo);
      // and what it looks like, beside it (arsenal.js draws them)
      var wi = $('weapon-icon');
      if (wi && iconSvg !== undefined && wi.getAttribute('data-w') !== name) { wi.innerHTML = iconSvg; wi.setAttribute('data-w', name); }
    },
    message: function (text, dur) { pushMessage(String(text), dur || 2.5); },
    // Letterbox for a moment that plays itself (the glass lift): black bars
    // in, the HUD and the thumbs out, and a tap anywhere to skip it.
    cine: function (on, onSkip, opts) {
      document.body.classList.toggle('cine', !!on);
      var c = $('cine'), sk = $('cine-skip'), ph = $('cine-photo');
      // a ride (the lift, the wheel) keeps the camera: a button of its own on
      // the bars, since the thumbs are put away and a tap anywhere else skips
      var photo = !!(on && opts && opts.photo);
      if (sk) sk.textContent = (photo && !GAME.isTouch ? 'C · PHOTO     ' : '') + (GAME.isTouch ? 'TAP TO SKIP' : 'SPACE OR CLICK TO SKIP');
      if (ph) {
        ph.style.display = photo ? 'block' : 'none';
        ph.onpointerdown = photo ? function (e) { e.preventDefault(); e.stopPropagation(); if (GAME.photo) GAME.photo.snap(); } : null;
      }
      if (c) c.onpointerdown = on && onSkip ? function (e) { e.preventDefault(); onSkip(); } : null;
    },
    pager: pager,
    enterHint: function (text) {
      var e = el['enter-hint'];
      if (!e) return;
      if (text) e.textContent = text;
      e.style.opacity = text ? 1 : 0;
    },
    get pagerText() { return paging && el['pager-text'] ? el['pager-text'].textContent : ''; },
    get pagerFrom() { return paging && el['pager-from'] ? el['pager-from'].textContent : ''; },
    get pagerFace() { return paging && el['pager-face'] ? el['pager-face'].innerHTML : ''; },
    // the huge centre numeral for mission countdowns. Callers repeat it every
    // frame while the count runs; it lets go of the screen on its own once
    // they stop (which is how "GO!" gets its moment and then clears itself)
    bigCount: function (text) {
      var e = el['count-big'];
      text = String(text);
      if (e.textContent !== text) e.textContent = text;
      e.style.opacity = 1;
      countT = 0.8;
    },
    radioPopup: function (name) {
      el['radio-popup'].textContent = '♪ ' + name;
      // where it is on the dial and what it plays, and its jingle (dj.js)
      if (GAME.dj) GAME.dj.tuned(name);
      el['radio-popup'].style.opacity = 1;
      radioT = 2.6;
    },
    damageFlash: function () {
      GAME.haptics.hurt();
      dmgFlash.style.opacity = 1;
      setTimeout(function () { dmgFlash.style.opacity = 0; }, 120);
    },
    missionStart: function (title, obj, isMain, badgeText) {
      el['mission-hud'].style.display = 'block';
      if (isMain === undefined) {
        var act = GAME.missions && GAME.missions.active;
        isMain = !!(act && act.def && act.def.isMain);
      }
      var mb = document.getElementById('mission-badge');
      if (mb) {
        mb.style.display = 'inline-block';
        if (badgeText) {
          mb.className = isMain ? 'badge-main' : 'badge-side';
          mb.textContent = badgeText;
          el['mission-hud'].className = 'panel ' + (isMain ? 'is-main' : 'is-side');
        } else if (isMain) {
          mb.className = 'badge-main';
          mb.textContent = '★ MISI UTAMA ★';
          el['mission-hud'].className = 'panel is-main';
        } else {
          mb.className = 'badge-side';
          mb.textContent = 'MISI SAMPINGAN';
          el['mission-hud'].className = 'panel is-side';
        }
      }
      el['mission-title'].textContent = title;
      el['mission-obj'].textContent = obj;
      el['mission-timer'].textContent = '';
      placeZone();
    },
    missionObjective: function (obj) { el['mission-obj'].textContent = obj; },
    missionTimer: function (t, countdown) {
      // (null: no clock on this one any more)
      if (t === null) { el['mission-timer'].textContent = ''; return; }
      var s = Math.max(0, t);
      var mm = Math.floor(s / 60), ss = Math.floor(s % 60);
      el['mission-timer'].textContent = mm + ':' + (ss < 10 ? '0' : '') + ss;
      el['mission-timer'].style.color = countdown && s < 12 ? '#ff5d7a' : '#8dffd8';
    },
    missionEnd: function () {
      el['mission-hud'].style.display = 'none';
      var mb = document.getElementById('mission-badge');
      if (mb) mb.style.display = 'none';
      placeZone();
    },
    // the corner fullscreen control — available everywhere (menus, portrait
    // overlay and in-game) and hidden only once you're actually fullscreen.
    refreshFsBtn: function () {
      var e = $('fs-btn');
      if (!e) return;
      // always on hand until you're actually fullscreen (or playing from the
      // home screen, which is), then it's redundant
      e.style.display = (GAME.fullscreenEl && GAME.fullscreenEl()) || (GAME.isStandalone && GAME.isStandalone()) ? 'none' : 'flex';
      // and the pause screen's switch, which says which it is (a home-screen
      // app is full screen already, and has no use for it)
      var pf = $('pause-fs');
      if (pf) {
        pf.style.display = GAME.isStandalone && GAME.isStandalone() ? 'none' : '';
        pf.textContent = GAME.fullscreenEl && GAME.fullscreenEl() ? '⛶ FULL SCREEN: ON' : '⛶ FULL SCREEN: OFF';
      }
    },
    // AUTO runs the day/night cycle; DAY / NIGHT pin it
    refreshTimeBtn: function (mode) {
      var e = $('pause-day');
      if (!e) return;
      e.textContent = mode === 'day' ? '☀ TIME: DAY' : mode === 'night' ? '🌙 TIME: NIGHT' : '🕓 TIME: AUTO';
    },
    // names the POI you're near ('' hides it)
    setPoiHint: function (text) {
      var e = el['poi-hint'];
      if (!e) return;
      // asked every tick, and nearly always with what it already shows
      if (text === lastPoiHint) return;
      lastPoiHint = text;
      if (text) { e.textContent = text; e.style.opacity = 1; }
      else e.style.opacity = 0;
    },
    showBig: function (kind, sub) {
      var scr = el[kind + '-screen'];
      scr.style.display = 'flex';
      scr.querySelector('.big-sub').textContent = sub || '';
      var hint = scr.querySelector('.big-hint');
      if (hint) hint.textContent = GAME.isTouch ? 'TAP TO CONTINUE' : 'PRESS ' + K('KeyR') + ' TO CONTINUE';
    },
    hideBig: function () {
      el['wasted-screen'].style.display = 'none';
      el['busted-screen'].style.display = 'none';
    },
    fade: function (cb) {
      el['fade-layer'].style.opacity = 1;
      setTimeout(function () {
        try { cb && cb(); } finally {
          setTimeout(function () { el['fade-layer'].style.opacity = 0; }, 150);
        }
      }, 550);
    },
    // the raw dimmer, for rituals that keep their own time (mission starts
    // count the blackout in game ticks, so pausing pauses it)
    fadeSet: function (v) { el['fade-layer'].style.opacity = v; },
    titleReady: function () {
      var pe = el['press-enter'];
      pe.classList.remove('loading');
      titleText();
    },
    hideTitle: function () {
      el['title-screen'].style.display = 'none';
      document.getElementById('hud').style.display = 'block';
      api.refreshFsBtn();
      if (GAME.handleResize) {
        GAME.handleResize();
        [50, 150, 300, 600].forEach(function (ms) { setTimeout(GAME.handleResize, ms); });
      }
    },
    showTitle: function () {
      el['title-screen'].style.display = 'flex';
      document.getElementById('hud').style.display = 'none';
      api.refreshFsBtn();
      GAME.started = false;
      if (GAME.releasePointer) GAME.releasePointer();
      if (GAME.audio && GAME.audio.titleMusic) GAME.audio.titleMusic(true);
      if (GAME.handleResize) {
        GAME.handleResize();
        [50, 150, 300, 600].forEach(function (ms) { setTimeout(GAME.handleResize, ms); });
      }
    },
    setPaused: function (p) {
      el['pause-screen'].style.display = p ? 'flex' : 'none';
      if (api.paintAbandon) api.paintAbandon(true);
      if (p) { pauseZone = 'tabs'; pauseSel = 0; showPausePanel('pp-stats'); paintPauseSel(); }
      // a phone has no Esc and no arrow keys to mention (and a touchscreen
      // laptop can go back to its mouse between pauses)
      var ph = $('pause-hint');
      if (p && ph) {
        if (ph.__mouse === undefined) ph.__mouse = ph.innerHTML;
        if (GAME.isTouch) ph.textContent = 'Tap RESUME, or anywhere off the menu, to carry on';
        else ph.innerHTML = ph.__mouse;
      }
      paintPauseStats();
      paintPauseMissions();
      var pl = $('pause-place');
      if (pl && p) { var zf = GAME.focus(); pl.textContent = (GAME.city.districtName(zf.x, zf.z) || '').toUpperCase(); }
      api.refreshFsBtn();
    },
    toggleCRT: function () {
      var on = el['crt-layer'].style.display !== 'block';
      el['crt-layer'].style.display = on ? 'block' : 'none';
      return on;
    },
    // headless hook: where a home you own lands on the radar, and as what
    testHomeMarker: homeMarker,
    testIslaLabels: islaDistrictLabels,
    testHelipads: shownHelipads,
    testToggleCat: toggleCat,
    // How much marker-cyan the BAKED base image carries around a world point.
    // The base is painted once and sits underneath the live pass, so whatever
    // is burned into it is beyond the legend's reach — which is the whole
    // reason markers are not drawn here.
    testBaseInk: function (wx, wz, r) {
      if (!mapBuffer) return -1;
      var bx = Math.round((wx + MAP_OX) * MAP_S), by = Math.round((wz + MAP_OY) * MAP_S);
      var d = mapBuffer.getContext('2d').getImageData(bx - r, by - r, r * 2, r * 2).data, n = 0;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i] > 100 && d[i] < 180 && d[i + 1] > 190 && d[i + 2] > 220) n++;
      }
      return n;
    }
  });
  // GTA 6's star states: outlined white = responding, white = searching,
  // red = they have eyes on you. Count and colour are separate channels so
  // a pursuit that loses sight goes quiet without dropping a star first.
  function paintWantedStatus() {
    var box = el['wanted-stars'];
    if (!box) return;
    var spans = box.children, i;
    for (i = 0; i < spans.length; i++) {
      spans[i].className = i < wantedShown ? 'lit ' + (wantedStatusNow === 'clear' ? '' : wantedStatusNow) : '';
    }
  }
  api.wantedStatus = function (status) {
    if (status === wantedStatusNow) return false;
    wantedStatusNow = status || 'clear';
    paintWantedStatus();
    return true;
  };
  return api;
})();

// destination routing along the road graph
GAME.nav = (function () {
  var dest = null, path = [], recompT = 0;

  // Dijkstra over edge length along the road-node graph; [{x,z}...] start->goal.
  // Hop-count BFS minimized the wrong thing once the island joined: its lane
  // links run ~34 m against the mainland's ~100 m blocks, so "fewest edges"
  // biased routes onto fewer-but-longer mainland legs. Metres win now. The
  // graph is a few hundred nodes, so the heapless closest-first scan is
  // comfortably inside budget.
  //
  // The search's working state lives in typed arrays, one slot per road node
  // (a node's id is its index), reused by every call and told apart by a
  // generation stamp. A route is asked for every second along a race line,
  // every 1.5 s by the map and every 2.5 s by each rival, and each ask used
  // to build three maps and an open list afresh, then splice the open list
  // once per node it settled.
  var pDist = null, pPrev = null, pSeen = null, pDone = null, pGen = 0, pOpen = [];
  function roadPath(x0, z0, x1, z1) {
    var start = GAME.city.nearestNode(x0, z0);
    var goal = GAME.city.nearestNode(x1, z1);
    if (!start || !goal) return [];
    // a closed bridge doesn't route: while the gates are down the spans are
    // off the graph, so a cross-channel destination degrades to a stub at
    // the far end instead of a confident line through the police barrier
    var gated = GAME.isla && !GAME.isla.isOpen();
    var nodes = GAME.city.nodes;
    if (!pDist || pDist.length < nodes.length) {
      pDist = new Float64Array(nodes.length); pPrev = new Int32Array(nodes.length);
      pSeen = new Uint32Array(nodes.length); pDone = new Uint32Array(nodes.length); pGen = 0;
    }
    // (the open list is sized by a count of its own, never by its length:
    // truncating a JS array to nothing drops its storage, and it would be
    // grown again on every call)
    var g = ++pGen, open = pOpen, on = 0;
    open[on++] = start;
    pSeen[start.id] = g; pDist[start.id] = 0; pPrev[start.id] = -1;
    while (on) {
      var bi = 0;
      for (var i = 1; i < on; i++) if (pDist[open[i].id] < pDist[open[bi].id]) bi = i;
      var n = open[bi];
      // taken out in place, keeping the rest in order (as splice did), so
      // among equally short routes the same one wins as before
      for (var k = bi; k < on - 1; k++) open[k] = open[k + 1];
      on--;
      var nk = n.id;
      if (pDone[nk] === g) continue;
      pDone[nk] = g;
      if (n === goal) break;
      var nbs = GAME.city.neighbors(n);
      for (var j = 0; j < nbs.length; j++) {
        var b = nbs[j];
        if (gated && b.span) continue;
        var bk = b.id;
        if (pDone[bk] === g) continue;
        var d = pDist[nk] + U.dist(n.x, n.z, b.x, b.z);
        if (pSeen[bk] !== g || d < pDist[bk]) {
          pSeen[bk] = g; pDist[bk] = d; pPrev[bk] = nk;
          open[on++] = b;
        }
      }
    }
    // an unreached goal is no route at all: the degraded walk-back used to
    // hand back a single far-end stub, and the map drew the player-to-stub
    // connector as a confident schematic line straight across the water
    if (pSeen[goal.id] !== g) return [];
    var out = [], cur = goal.id;
    while (cur >= 0) { out.push({ x: nodes[cur].x, z: nodes[cur].z }); cur = pPrev[cur]; }
    out.reverse();
    // The search runs junction to junction, and the junction nearest a place
    // is as often past it as short of it: the line ran on by the destination
    // to the next corner and came back for it, a U-turn at the lights nobody
    // makes. The same at the start, back to the corner behind you first.
    // A place that lies along the last block is reached on it; a start that
    // lies along the first block sets off on it.
    if (out.length >= 2 && along(out[out.length - 1], out[out.length - 2], x1, z1)) out.pop();
    if (out.length >= 2 && along(out[0], out[1], x0, z0)) out.shift();
    // down to one corner, with you and the place on the same street the same
    // side of it: nothing to turn at, straight there
    if (out.length === 1) {
      var n0 = out[0], ax = x0 - n0.x, az = z0 - n0.z, bx = x1 - n0.x, bz = z1 - n0.z;
      var la = Math.sqrt(ax * ax + az * az), lb = Math.sqrt(bx * bx + bz * bz);
      if (la > 1 && lb > 1 && (ax * bx + az * bz) / (la * lb) > 0.8) out[0] = { x: x1, z: z1 };
    }
    return out;
  }
  // p lies along the block from corner n toward corner a: between them, and
  // on (or by) that road rather than a street over
  function along(n, a, px, pz) {
    var sx = a.x - n.x, sz = a.z - n.z, l2 = sx * sx + sz * sz;
    if (l2 < 1) return false;
    var t = ((px - n.x) * sx + (pz - n.z) * sz) / l2;
    if (t <= 0 || t > 1) return false;
    var ox = px - (n.x + sx * t), oz = pz - (n.z + sz * t);
    return ox * ox + oz * oz < 18 * 18;
  }

  function computePath() {
    if (!dest) { path = []; return; }
    var PF = GAME.focus();
    var px = PF.x;
    var pz = PF.z;
    // route to the road nearest the destination, then a short hop off the road,
    // so the drawn line stays on the streets instead of cutting through blocks
    var rp = GAME.city.nearestRoadPoint(dest.x, dest.z);
    dest.rx = rp.x; dest.rz = rp.z;
    path = roadPath(px, pz, rp.x, rp.z);
    // no route, no line — the destination marker alone tells the story
    if (path.length) path.push({ x: rp.x, z: rp.z });
  }

  return {
    get dest() { return dest; },
    get path() { return path; },
    roadPath: roadPath,
    setDest: function (x, z) {
      dest = { x: x, z: z };
      computePath();
      GAME.hud.message('Tujuan ditandai — ikuti rute jalan.', 2);
    },
    clear: function () { dest = null; path = []; },
    update: function (dt) {
      if (!dest) return;
      recompT -= dt;
      if (recompT <= 0) { recompT = 1.5; computePath(); }
      var P = GAME.player;
      var PF = GAME.focus();
      var px = PF.x;
      var pz = PF.z;
      // Arrived means near, not on top of. A map click often lands mid-block,
      // somewhere no road passes — so pulling up on the kerb beside it counts,
      // and a car counts from further out than a person walking the last bit.
      var R2 = P.inCar ? 26 * 26 : 12 * 12;
      var dNow = U.dist2(px, pz, dest.x, dest.z);
      var dRoad = dest.rx !== undefined ? U.dist2(px, pz, dest.rx, dest.rz) : 1e18;
      if (dNow < R2 || (dRoad < R2 && dNow < 55 * 55)) {
        dest = null; path = [];
        GAME.hud.message('Kamu telah tiba di tujuan.', 2.5);
        GAME.audio.pickup();
        GAME.haptics.checkpoint();
      }
    }
  };
})();
