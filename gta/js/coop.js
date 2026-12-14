/**
 * HAP PIZZA - GTA Wagir City Local 2-Player Shared-Screen Co-Op Mode (GTA San Andreas Style)
 * Fitur Lengkap:
 * - Drop-in / Drop-out instan dengan tombol START (Button 9) Gamepad 2 atau Alt + 2
 * - Arah Stik Kiri Akurat (Normal, tidak terbalik)
 * - Mode Bidik / Ngeker (Aim Mode) dengan LT / Key U / Stik Kanan + Garis Laser Cyan
 * - Auto-Lock Target Aim Assist (Musuh/Polisi terdekat dalam 45 meter)
 * - P2 Bisa Mengemudi Mobil (P2 Nyetir, Johan jadi penumpang Drive-By 360°)
 * - Hit Detection P2 (Bisa tertembak, terkena ledakan, dan tertabrak kendaraan)
 * - Ganti Fokus Kamera via R3 (Tekan Stik Kanan / Key V): Shared -> P1 -> P2
 * - Sistem Revive / P3K Koma: Teman sekarat bisa ditolong dalam 20 detik
 * - Kontrol Ganda Gamepad 2 & Keyboard (Panah + K, L, I, U, O, P)
 */
GAME.coop = (function () {
  var scene = null;
  var active = false;
  var p2PadIndex = null;
  var lastStartPressed = false;
  var lastKey2Pressed = false;
  var lastKey3Pressed = false;
  var lastKey4Pressed = false;
  var lastR3Pressed = false;

  // Weapon definitions for P2
  var WEAPONS = {
    fist: { name: 'TINJU KOSONG', damage: 15, range: 2.2, rate: 0.35, melee: true },
    bat: { name: 'TONGKAT BASEBALL', damage: 28, range: 2.4, rate: 0.32, melee: true },
    pistol: { name: 'PISTOL 9MM', damage: 28, range: 60, rate: 0.28, ammo: 180 },
    smg: { name: 'SMG MICRO', damage: 20, range: 50, rate: 0.12, ammo: 300 },
    shotgun: { name: 'SHOTGUN PUMP', damage: 55, range: 25, rate: 0.75, ammo: 60 },
    rifle: { name: 'ASSAULT RIFLE', damage: 35, range: 75, rate: 0.14, ammo: 180 }
  };
  var WEAPON_CYCLE = ['fist', 'bat', 'pistol', 'smg', 'shotgun', 'rifle'];

  // P2 state (Lusi)
  var p2 = {
    pos: new THREE.Vector3(356, 0.5, 40),
    heading: 0,
    velY: 0,
    airborne: false,
    moveSpeed: 0,
    walkPhase: 0,
    health: 100,
    maxHealth: 100,
    armor: 100,
    maxArmor: 100,
    inCar: false,
    car: null,
    isDriver: false,
    carSeat: 'passenger', // 'driver', 'passenger', or 'bike_pillion'
    aiming: false,
    aimTarget: null,
    currentWeapon: 'pistol',
    weaponIndex: 1,
    cooldown: 0,
    punchT: 0,
    shootAnimT: 0,
    respawnTimer: 0,
    dead: false,
    downed: false,
    downTimer: 0,
    reviveProgress: 0,
    p1ReviveProgress: 0,
    group: null,
    mesh: null,
    nametag: null,
    weaponMesh: null,
    laserLine: null
  };

  var hudEl = null;
  var promptEl = null;

  function init(s) {
    scene = s || GAME.scene;
    createHUD();
  }

  function createHUD() {
    if (document.getElementById('coop-hud')) return;

    // P2 HUD panel (Underneath Player 1 HUD on the Top Right)
    hudEl = document.createElement('div');
    hudEl.id = 'coop-hud';
    hudEl.style.cssText =
      'position:fixed;top:170px;right:16px;z-index:90;display:none;background:rgba(12,8,24,0.92);' +
      'border:2px solid #00e5ff;border-radius:8px;padding:8px 14px;min-width:195px;color:#fff;' +
      'font-family:sans-serif;box-shadow:0 4px 18px rgba(0,229,255,0.35);pointer-events:auto;';
    hudEl.innerHTML =
      '<div style="font-size:12px;font-weight:900;color:#00e5ff;letter-spacing:1px;margin-bottom:4px;display:flex;justify-content:space-between;">' +
        '<span>🎮 [2P] LUSI</span><span id="coop-wep-name" style="color:#ffe14f;font-size:11px;">PISTOL</span>' +
      '</div>' +
      '<div style="background:#222;height:8px;border-radius:4px;overflow:hidden;margin-bottom:4px;"><div id="coop-hp-bar" style="background:#00e676;height:100%;width:100%;transition:width 0.2s;"></div></div>' +
      '<div style="background:#222;height:6px;border-radius:3px;overflow:hidden;margin-bottom:4px;"><div id="coop-arm-bar" style="background:#00b0ff;height:100%;width:100%;transition:width 0.2s;"></div></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#bbb;">' +
        '<span id="coop-role" style="color:#00e5ff;font-weight:bold;">ON FOOT</span>' +
        '<span>PELURU: <b id="coop-ammo" style="color:#fff;">180</b></span>' +
      '</div>' +
      '<div id="coop-ctrl-box" style="margin-top:6px;padding-top:4px;border-top:1px dashed rgba(255,255,255,0.2);display:flex;justify-content:space-between;align-items:center;font-size:10px;">' +
        '<span id="coop-ctrl-swap-btn" style="color:#80deea;cursor:pointer;display:flex;align-items:center;gap:4px;"><span id="coop-ctrl-label">⌨️ KB</span> <b style="color:#ffe14f;background:rgba(255,255,255,0.12);padding:1px 4px;border-radius:3px;">F3</b></span>' +
        '<span id="coop-duel-btn" style="color:#ff0055;background:rgba(255,0,85,0.18);border:1px solid rgba(255,0,85,0.4);padding:2px 6px;border-radius:4px;font-weight:bold;cursor:pointer;letter-spacing:0.5px;">🏆 DUEL [F4]</span>' +
      '</div>';
    document.body.appendChild(hudEl);

    var swapBtn = document.getElementById('coop-ctrl-swap-btn');
    if (swapBtn) {
      swapBtn.addEventListener('click', function (e) {
        e.preventDefault();
        swapGamepadP2();
      });
    }
    var duelBtn = document.getElementById('coop-duel-btn');
    if (duelBtn) {
      duelBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (GAME.minigames) GAME.minigames.openMenu();
      });
    }

    // Minimalist Corner Pill Badge (Hidden by default to keep mobile & screen UI clean)
    promptEl = document.createElement('div');
    promptEl.id = 'coop-prompt';
    promptEl.style.cssText = 'display:none !important;';
    promptEl.innerHTML = '🎮 <b style="color:#00e5ff;">2P LUSI:</b> <span style="color:#ffe14f;">F2</span>';
    promptEl.addEventListener('click', function (e) {
      e.preventDefault();
      if (active) despawnP2();
      else spawnP2();
    });
    document.body.appendChild(promptEl);
  }

  function spawnP2() {
    if (active) return;
    var P1 = GAME.player;
    if (!P1 || !P1.pos) return;

    p2.dead = false;
    p2.downed = false;
    p2.downTimer = 0;
    p2.reviveProgress = 0;
    p2.health = 100;
    p2.armor = 100;
    p2.inCar = false;
    p2.car = null;
    p2.isDriver = false;
    p2.heading = P1.heading;

    // Spawn 2.2m beside P1
    var rightX = Math.cos(P1.heading);
    var rightZ = -Math.sin(P1.heading);
    p2.pos.set(P1.pos.x + rightX * 2.2, P1.pos.y, P1.pos.z + rightZ * 2.2);

    if (!p2.group) {
      p2.group = new THREE.Group();
      try {
        p2.mesh = GAME.peds.buildPedMesh({
          look: {
            shirt: 0xeb3478, // Stylish coral/pink top (Lusi)
            pants: 0x243b60, // Blue jeans
            skin: 0xd8a070,
            hair: 'ponytail',
            hairCol: 0x331a10
          },
          privateMats: true
        });
        p2.group.add(p2.mesh);

        // Stylish sunglasses for Lusi
        var shades = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.08, 0.12),
          new THREE.MeshLambertMaterial({ color: 0x111115 })
        );
        shades.position.set(0, 1.68, 0.16);
        p2.group.add(shades);
      } catch (e) {
        p2.mesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.3), new THREE.MeshLambertMaterial({ color: 0xeb3478 }));
        p2.mesh.position.y = 0.9;
        p2.group.add(p2.mesh);
      }

      // Add 3D overhead nametag sprite
      updateNametag();

      // Add weapon mesh
      updateWeaponVisual();

      // Laser Line for Aiming
      var laserGeo = new THREE.BufferGeometry();
      var posArray = new Float32Array([0, 0, 0, 0, 0, 10]);
      laserGeo.setAttribute('position', new THREE.BufferAttribute(posArray, 3));
      p2.laserLine = new THREE.Line(
        laserGeo,
        new THREE.LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending })
      );
      p2.laserLine.visible = false;
      (scene || GAME.scene).add(p2.laserLine);

      (scene || GAME.scene).add(p2.group);
    }

    p2.group.visible = true;
    p2.group.position.copy(p2.pos);
    p2.group.rotation.y = p2.heading;

    active = true;
    if (hudEl) hudEl.style.display = 'block';
    if (promptEl) promptEl.style.display = 'none';

    if (GAME.audio) {
      if (GAME.audio.sting) GAME.audio.sting('win');
      if (GAME.audio.honk) GAME.audio.honk();
    }
    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🎮 LUSI BERGABUNG! (Mode Duet Johan & Lusi Aktif)', 5);
    }
  }

  function despawnP2() {
    if (!active) return;
    active = false;
    p2PadIndex = null;
    if (p2.inCar) exitCarP2();
    if (p2.group) p2.group.visible = false;
    if (p2.laserLine) p2.laserLine.visible = false;
    if (hudEl) hudEl.style.display = 'none';
    if (promptEl) promptEl.style.display = 'none';

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('👋 Lusi keluar. Kamera kembali ke Johan.', 3.5);
    }
  }

  function updateNametag() {
    if (p2.nametag && p2.group) {
      p2.group.remove(p2.nametag);
      if (p2.nametag.material && p2.nametag.material.map) p2.nametag.material.map.dispose();
      if (p2.nametag.material) p2.nametag.material.dispose();
      p2.nametag = null;
    }

    var canvas = document.createElement('canvas');
    canvas.width = 180; canvas.height = 48;
    var ctx = canvas.getContext('2d');
    var isDown = p2.downed;
    var isAim = p2.aiming;

    ctx.fillStyle = isDown ? 'rgba(40, 5, 10, 0.92)' : 'rgba(12, 5, 24, 0.85)';
    if (ctx.roundRect) ctx.roundRect(4, 4, 172, 40, 8); else ctx.fillRect(4, 4, 172, 40);
    ctx.fill();

    ctx.strokeStyle = isDown ? '#ff1744' : isAim ? '#ffe14f' : '#00e5ff';
    ctx.lineWidth = 3;
    if (ctx.roundRect) ctx.roundRect(4, 4, 172, 40, 8); else ctx.strokeRect(4, 4, 172, 40);
    ctx.stroke();

    ctx.font = 'bold 16px sans-serif';
    ctx.fillStyle = isDown ? '#ff5252' : isAim ? '#ffe14f' : '#00e5ff';
    ctx.textAlign = 'center';
    ctx.fillText(isDown ? '🆘 LUSI (SEKARAT)' : isAim ? '🎯 LUSI (BIDIK)' : '2P LUSI', 90, 29);

    var tex = new THREE.CanvasTexture(canvas);
    var mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    var sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 2.2, 0);
    sprite.scale.set(1.5, 0.42, 1);
    p2.nametag = sprite;
    p2.group.add(sprite);
  }

  function updateWeaponVisual() {
    if (p2.weaponMesh && p2.weaponMesh.parent) {
      p2.weaponMesh.parent.remove(p2.weaponMesh);
      p2.weaponMesh = null;
    }
    var j = p2.mesh && p2.mesh.userData && p2.mesh.userData.joints;
    if (!j || !j.armR) return;

    var w = p2.currentWeapon;
    if (w === 'fist') return;

    var g = new THREE.Group();
    var mat = new THREE.MeshLambertMaterial({ color: 0x1a1a24 });
    if (w === 'pistol') {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.24), mat);
      body.position.set(0, -0.32, 0.12);
      g.add(body);
    } else if (w === 'smg') {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.38), mat);
      body.position.set(0, -0.32, 0.16);
      var mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.08), mat);
      mag.position.set(0, -0.42, 0.12);
      g.add(body, mag);
    } else if (w === 'shotgun') {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 0.65), mat);
      body.position.set(0, -0.32, 0.24);
      var barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), new THREE.MeshLambertMaterial({ color: 0x37474f }));
      barrel.position.set(0, -0.28, 0.45);
      g.add(body, barrel);
    } else if (w === 'rifle') {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.75), mat);
      body.position.set(0, -0.32, 0.28);
      var barrel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.45), new THREE.MeshLambertMaterial({ color: 0x37474f }));
      barrel.position.set(0, -0.28, 0.65);
      g.add(body, barrel);
    } else if (w === 'bat') {
      var batMesh = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.8), new THREE.MeshLambertMaterial({ color: 0x8a6a3a }));
      batMesh.position.set(0, -0.28, 0.35);
      g.add(batMesh);
    }
    j.armR.add(g);
    p2.weaponMesh = g;
  }

  function giveWeaponP2(type, ammo) {
    if (!type) return;
    if (!WEAPONS[type]) {
      if (type === 'rifle' || type === 'sniper') type = 'rifle';
      else if (type === 'bat' || type === 'katana' || type === 'knife' || type === 'chainsaw') type = 'bat';
      else if (type === 'shotgun') type = 'shotgun';
      else if (type === 'smg') type = 'smg';
      else type = 'pistol';
    }
    if (WEAPONS[type]) {
      WEAPONS[type].ammo = (WEAPONS[type].ammo || 0) + (ammo || 30);
      p2.currentWeapon = type;
      p2.weaponIndex = WEAPON_CYCLE.indexOf(type);
      if (p2.weaponIndex === -1) p2.weaponIndex = 0;
      updateWeaponVisual();
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🔫 Lusi Memperoleh ' + WEAPONS[type].name + ' (+' + ammo + ' Peluru)', 2.0);
      }
    }
  }

  function enterCarP2(car, asDriver) {
    if (!car || car.dead) return;
    p2.inCar = true;
    p2.car = car;
    p2.isDriver = !!asDriver;

    if (asDriver) {
      car.driver = 'p2';
      car.occupied = 'player';
      if (car.ai) car.ai = null;
      p2.carSeat = 'driver';
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🚗 Lusi menyetir ' + (car.label || car.spec.label) + '! (Johan bisa masuk jadi penembak)', 3.5);
      }
    } else {
      p2.carSeat = car.spec && car.spec.bike ? 'bike_pillion' : 'passenger';
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message(car.spec && car.spec.bike ? '🏍 Lusi duduk boncengan di belakang!' : '🚗 Lusi masuk kursi penumpang (Drive-By aktif)!', 3.0);
      }
    }
    if (GAME.audio && GAME.audio.door) GAME.audio.door();
  }

  function exitCarP2() {
    if (!p2.inCar) return;
    var car = p2.car;
    p2.inCar = false;
    p2.car = null;
    if (p2.isDriver && car) {
      if (car.driver === 'p2') car.driver = null;
      car.controls = { throttle: 0, steer: 0, handbrake: true };
    }
    p2.isDriver = false;

    if (car) {
      var rightX = Math.cos(car.heading);
      var rightZ = -Math.sin(car.heading);
      p2.pos.set(car.pos.x + rightX * 2.2, car.pos.y, car.pos.z + rightZ * 2.2);
    }
    if (GAME.audio && GAME.audio.door) GAME.audio.door();
  }

  function recallP2() {
    if (!active || p2.dead || p2.downed) return;
    var P1 = GAME.player;
    if (!P1 || !P1.pos) return;

    if (P1.inCar && P1.car && !P1.car.dead) {
      if (!p2.inCar) {
        enterCarP2(P1.car, false);
      }
    } else {
      if (p2.inCar) exitCarP2();
      var sideX = Math.cos(P1.heading) * 1.8;
      var sideZ = -Math.sin(P1.heading) * 1.8;
      p2.pos.set(P1.pos.x + sideX, P1.pos.y, P1.pos.z + sideZ);
      p2.heading = P1.heading;
      p2.velY = 0;
      p2.airborne = false;
    }

    if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
    if (GAME.fx && GAME.fx.spawn) {
      GAME.fx.spawn(p2.pos.x, p2.pos.y + 0.9, p2.pos.z, { count: 12, color: 0x00e5ff, spread: 0.9, vy: 1.6, life: 0.45 });
    }
    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🚀 Lusi teleport kembali ke dekat Johan!', 2.2);
    }
  }

  function findLockTargetP2(range) {
    range = range || 45;
    var best = null, bestScore = -1e9;
    var peds = GAME.world.peds || [];
    for (var i = 0; i < peds.length; i++) {
      var pd = peds[i];
      if (pd.dead) continue;
      var dx = pd.pos.x - p2.pos.x, dz = pd.pos.z - p2.pos.z;
      var dist = Math.hypot(dx, dz);
      if (dist > range || dist < 0.3) continue;

      var fwdX = Math.sin(p2.heading), fwdZ = Math.cos(p2.heading);
      var dot = (dx * fwdX + dz * fwdZ) / dist;
      if (dot > 0.2) {
        var score = dot * 25 - dist;
        if (score > bestScore) {
          bestScore = score;
          best = pd;
        }
      }
    }
    return best;
  }

  function shootP2() {
    if (p2.dead || p2.downed) return;
    var wep = WEAPONS[p2.currentWeapon];
    if (!wep || wep.melee) {
      punchP2();
      return;
    }
    if (wep.ammo !== undefined && wep.ammo <= 0) {
      if (GAME.hud && GAME.hud.message) GAME.hud.message('[2P] Amunisi habis!', 1.5);
      return;
    }
    if (wep.ammo !== undefined) wep.ammo--;

    p2.shootAnimT = 0.24;
    var sx = p2.pos.x + Math.sin(p2.heading) * 0.8;
    var sz = p2.pos.z + Math.cos(p2.heading) * 0.8;
    var sy = p2.pos.y + 1.25;

    // Audio & Muzzle Flash
    if (GAME.audio && GAME.audio.gunshot) GAME.audio.gunshot(p2.currentWeapon, sx, sz);
    if (GAME.fx && GAME.fx.flash) GAME.fx.flash(sx, sy, sz, 1.2);
    if (GAME.fx && GAME.fx.spawn) {
      GAME.fx.spawn(sx, sy, sz, { count: 3, color: 0xffe14f, spread: 0.2, vy: 0.1, life: 0.12 });
    }

    var range = wep.range || 50;
    var target = p2.aimTarget || findLockTargetP2(range);
    var endX, endZ, endY = sy;

    if (target) {
      endX = target.pos.x;
      endZ = target.pos.z;
      endY = target.pos.y + 1.1;
      GAME.peds.damage(target, wep.damage, true);
      if (GAME.fx && GAME.fx.spawn) {
        GAME.fx.spawn(endX, endY, endZ, { count: 5, color: 0xcc1020, spread: 0.5, vy: 1.5, life: 0.4 });
      }
    } else {
      endX = sx + Math.sin(p2.heading) * range;
      endZ = sz + Math.cos(p2.heading) * range;
    }

    if (GAME.fx && GAME.fx.tracer) GAME.fx.tracer(sx, sy, sz, endX, endY, endZ);

    // Hit test against cars
    var cars = GAME.world.cars || [];
    for (var c = 0; c < cars.length; c++) {
      var cr = cars[c];
      if (cr.dead || cr === p2.car) continue;
      var cd2 = (cr.pos.x - sx) * (cr.pos.x - sx) + (cr.pos.z - sz) * (cr.pos.z - sz);
      if (cd2 < range * range) {
        var toCarX = cr.pos.x - sx, toCarZ = cr.pos.z - sz;
        var cdot = (toCarX * Math.sin(p2.heading) + toCarZ * Math.cos(p2.heading)) / Math.sqrt(cd2);
        if (cdot > 0.92) {
          GAME.vehicles.damageCar(cr, wep.damage, 'gun', true);
          if (GAME.fx && GAME.fx.spawn) GAME.fx.spawn(cr.pos.x, cr.pos.y + 0.8, cr.pos.z, { count: 4, color: 0xffe0a0, spread: 0.8, life: 0.25 });
          break;
        }
      }
    }
  }

  function punchP2() {
    if (p2.dead || p2.downed) return;
    p2.punchT = 0.28;
    if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
    var px = p2.pos.x + Math.sin(p2.heading) * 1.2;
    var pz = p2.pos.z + Math.cos(p2.heading) * 1.2;

    var peds = GAME.world.peds || [];
    for (var i = 0; i < peds.length; i++) {
      var pd = peds[i];
      if (pd.dead) continue;
      if (U.dist2(pd.pos.x, pd.pos.z, px, pz) < 2.5 * 2.5) {
        GAME.peds.damage(pd, 25, true);
        if (GAME.fx && GAME.fx.spawn) GAME.fx.spawn(px, p2.pos.y + 1.2, pz, { count: 5, color: 0xff2020, spread: 0.6, vy: 1.5, life: 0.3 });
        break;
      }
    }
  }

  function damageP2(amt, source) {
    if (!active || p2.dead || p2.downed) return;

    if (p2.armor > 0) {
      var abs = Math.min(p2.armor, amt * 0.7);
      p2.armor -= abs;
      amt -= abs;
    }
    p2.health -= amt;

    if (p2.health <= 0) {
      p2.health = 0;
      p2.downed = true;
      p2.downTimer = 20.0;
      p2.reviveProgress = 0;
      if (p2.inCar) exitCarP2();
      updateNametag();

      if (GAME.audio && GAME.audio.yelp) GAME.audio.yelp();
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🚑 [2P] LUSI KOMA / SEKARAT! Johan, dekati dan tahan [F] untuk menolong (20s)!', 4.5);
      }
    }
  }

  function swapGamepadP2() {
    var list = null;
    try { list = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { list = null; }
    var connectedPads = [];
    if (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].connected !== false) connectedPads.push({ pad: list[i], index: i });
      }
    }
    if (connectedPads.length === 1) {
      if (p2PadIndex === null) {
        p2PadIndex = connectedPads[0].index;
        if (GAME.hud && GAME.hud.message) GAME.hud.message('🎮 Gamepad dialihkan ke LUSI (P2). Johan pakai Keyboard (WASD)!', 3.0);
      } else {
        p2PadIndex = null;
        if (GAME.hud && GAME.hud.message) GAME.hud.message('🎮 Gamepad dikembalikan ke JOHAN (P1). Lusi pakai Keyboard (Panah & IJKL)!', 3.0);
      }
    }
  }

  function update(dt) {
    // 1. Poll Gamepads & Check Drop-In / Drop-Out
    var list = null;
    try { list = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e) { list = null; }

    var connectedPads = [];
    if (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].connected !== false) connectedPads.push({ pad: list[i], index: i });
      }
    }

    // START button (button 9) detection on connected gamepads
    var startDown = false;
    var startingPadIndex = null;
    if (connectedPads.length >= 2) {
      // 2 or more gamepads: Stik 1 = Johan, Stik 2 = Lusi
      var p2Gp = connectedPads[1].pad;
      if (p2Gp && p2Gp.buttons && p2Gp.buttons[9] && p2Gp.buttons[9].pressed) {
        startDown = true;
        startingPadIndex = connectedPads[1].index;
      }
    }

    // Keyboard shortcut: Alt + 2 or F2
    var altHeld = !!(GAME.key('AltLeft') || GAME.key('AltRight') || (GAME.keyHeld && (GAME.keyHeld('AltLeft') || GAME.keyHeld('AltRight'))));
    var key2Down = (altHeld && (!!GAME.key('Digit2') || !!GAME.key('Numpad2'))) || !!GAME.key('F2');

    // F3 shortcut: Swap gamepad between Johan and Lusi if 1 gamepad
    var key3Down = !!(GAME.key('F3') || (GAME.keyHeld && GAME.keyHeld('F3')));
    if (key3Down && !lastKey3Pressed && active) {
      swapGamepadP2();
    }
    lastKey3Pressed = key3Down;

    // F4 shortcut: Open 1v1 Minigames / Duel Menu
    var key4Down = !!(GAME.key('F4') || (GAME.keyHeld && GAME.keyHeld('F4')));
    if (key4Down && !lastKey4Pressed && active) {
      if (GAME.minigames) GAME.minigames.openMenu();
    }
    lastKey4Pressed = key4Down;

    if ((startDown && !lastStartPressed) || (key2Down && !lastKey2Pressed)) {
      if (!active) {
        // If 2 gamepads, P2 gets 2nd pad. If 1 gamepad, P2 starts on keyboard unless swapped
        p2PadIndex = (startingPadIndex !== null) ? startingPadIndex : (connectedPads.length >= 2 ? connectedPads[1].index : null);
        spawnP2();
      } else {
        despawnP2();
      }
    }
    lastStartPressed = startDown;
    lastKey2Pressed = key2Down;

    if (!active) return;

    var g = null;
    // P2 ONLY uses a gamepad if at least 2 gamepads are connected (Gamepad 2).
    // Gamepad 1 strictly belongs to Player 1 (Johan)!
    if (connectedPads.length >= 2) {
      g = connectedPads[1].pad;
    }

    // Check R3 (Right Stick Click / Button 11)
    if (g && g.buttons && g.buttons[11]) {
      lastR3Pressed = !!g.buttons[11].pressed;
    }

    // 2. Handle Downed / Revive State for Lusi
    var P1 = GAME.player;
    if (p2.downed) {
      p2.downTimer -= dt;

      // Bleed particles
      if (Math.random() < 0.25 && GAME.fx && GAME.fx.spawn) {
        GAME.fx.spawn(p2.pos.x, p2.pos.y + 0.3, p2.pos.z, { count: 2, color: 0xaa1020, spread: 0.3, life: 0.5 });
      }

      // Check if Johan (P1) is near and holding interact to revive Lusi!
      var dP1 = Math.hypot(p2.pos.x - P1.pos.x, p2.pos.z - P1.pos.z);
      if (dP1 < 2.4 && !P1.inCar) {
        var reviveKey = (GAME.key && (GAME.key('KeyF') || GAME.key('Enter'))) ||
                        (GAME.controls && GAME.controls.interact && GAME.controls.interact());
        if (reviveKey) {
          p2.reviveProgress += dt;
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🩹 MENOLONG LUSI... ' + Math.round((p2.reviveProgress / 1.2) * 100) + '%', 0.2);
          }
          if (p2.reviveProgress >= 1.2) {
            p2.downed = false;
            p2.health = 60;
            p2.armor = 40;
            p2.downTimer = 0;
            p2.reviveProgress = 0;
            updateNametag();
            if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
            if (GAME.hud && GAME.hud.message) {
              GAME.hud.message('💚 LUSI BERHASIL DISELAMATKAN OLEH JOHAN!', 3.5);
            }
          }
        } else {
          p2.reviveProgress = Math.max(0, p2.reviveProgress - dt * 0.5);
        }
      }

      // Pose crawling on ground
      var j = p2.mesh && p2.mesh.userData && p2.mesh.userData.joints;
      if (j) {
        if (j.torso) j.torso.rotation.x = -1.2;
        if (j.legL) j.legL.rotation.x = -1.5;
        if (j.legR) j.legR.rotation.x = -1.5;
      }

      if (p2.downTimer <= 0) {
        p2.downed = false;
        p2.dead = true;
        p2.respawnTimer = 3.5;
        updateNametag();
        if (GAME.audio && GAME.audio.sting) GAME.audio.sting('wasted');
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('💀 [2P] LUSI TUMBANG! Respawn dalam 3 detik...', 3.0);
        }
      }
      return;
    }

    // Handle Respawn if completely dead
    if (p2.dead) {
      p2.respawnTimer -= dt;
      if (p2.respawnTimer <= 0) {
        p2.dead = false;
        p2.health = 100;
        p2.armor = 100;
        p2.pos.set(P1.pos.x - 2, P1.pos.y, P1.pos.z - 2);
        updateNametag();
        if (GAME.hud && GAME.hud.message) GAME.hud.message('✨ [2P] LUSI KEMBALI KE PERMAINAN!', 3);
      }
      return;
    }

    // Handle Reviving Johan if Johan is downed
    if (P1.downed) {
      var dJohan = Math.hypot(p2.pos.x - P1.pos.x, p2.pos.z - P1.pos.z);
      if (dJohan < 2.4 && !p2.inCar) {
        // P2 presses button Y or Key O to revive Johan
        if (btnY || GAME.key('KeyO')) {
          p2.p1ReviveProgress = (p2.p1ReviveProgress || 0) + dt;
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🩹 LUSI MENOLONG JOHAN... ' + Math.round((p2.p1ReviveProgress / 1.2) * 100) + '%', 0.2);
          }
          if (p2.p1ReviveProgress >= 1.2) {
            P1.downed = false;
            P1.health = 60;
            P1.armor = 40;
            p2.p1ReviveProgress = 0;
            if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
            if (GAME.hud && GAME.hud.message) {
              GAME.hud.message('💚 JOHAN BERHASIL DISELAMATKAN OLEH LUSI!', 3.5);
            }
          }
        }
      }
    }

    p2.cooldown -= dt;
    if (p2.punchT > 0) p2.punchT -= dt;
    if (p2.shootAnimT > 0) p2.shootAnimT -= dt;

    // 3. Read Gamepad Axes & Buttons for P2
    var lx = 0, ly = 0, rx = 0, ry = 0;
    var btnA = false, btnB = false, btnX = false, btnY = false;
    var btnRT = false, btnLT = false;
    var dpadUp = false, dpadDown = false, dpadL = false, dpadR = false;
    var wantRecall = false;

    if (g) {
      var ax = g.axes || [], bt = g.buttons || [];
      lx = Math.abs(ax[0] || 0) > 0.16 ? ax[0] : 0;
      ly = Math.abs(ax[1] || 0) > 0.16 ? ax[1] : 0;
      rx = Math.abs(ax[2] || 0) > 0.16 ? ax[2] : (Math.abs(ax[4] || 0) > 0.16 ? ax[4] : 0);
      ry = Math.abs(ax[3] || 0) > 0.16 ? ax[3] : (Math.abs(ax[5] || 0) > 0.16 ? ax[5] : 0);
      btnA = !!(bt[0] && bt[0].pressed);
      btnB = !!(bt[1] && bt[1].pressed);
      btnX = !!(bt[2] && bt[2].pressed);
      btnY = !!(bt[3] && bt[3].pressed);
      var valP2LT = bt[6] ? (typeof bt[6].value === 'number' && bt[6].value > 0 ? bt[6].value : (bt[6].pressed ? 1 : 0)) : 0;
      var valP2RT = bt[7] ? (typeof bt[7].value === 'number' && bt[7].value > 0 ? bt[7].value : (bt[7].pressed ? 1 : 0)) : 0;
      if (valP2RT === 0 && bt[5] && bt[5].pressed) valP2RT = 1;
      if (valP2LT === 0 && bt[4] && bt[4].pressed) valP2LT = 1;
      btnLT = valP2LT > 0.25;
      btnRT = valP2RT > 0.25;
      dpadUp = !!(bt[12] && (bt[12].pressed || bt[12].value > 0.5));
      dpadDown = !!(bt[13] && (bt[13].pressed || bt[13].value > 0.5));
      dpadL = !!(bt[14] && (bt[14].pressed || bt[14].value > 0.5));
      dpadR = !!(bt[15] && (bt[15].pressed || bt[15].value > 0.5));
      if (bt[10] && bt[10].pressed) wantRecall = true; // L3 stick button
    }

    // Keyboard Fallback for P2
    if (GAME.key('ArrowLeft')) lx = -1;
    if (GAME.key('ArrowRight')) lx = 1;
    if (GAME.key('ArrowUp')) ly = -1;
    if (GAME.key('ArrowDown')) ly = 1;
    if (GAME.key('KeyK') || GAME.key('Numpad0')) btnB = true; // Punch / Melee
    if (GAME.key('KeyL') || GAME.key('Numpad1')) btnRT = true; // Shoot
    if (GAME.key('KeyI') || GAME.key('Numpad2') || GAME.key('ControlRight') || GAME.key('ShiftRight')) btnX = true; // Jump
    if (GAME.key('KeyU') || GAME.key('Numpad5')) btnLT = true; // Aim / Lock-on
    if (GAME.key('KeyO') || GAME.key('NumpadEnter')) btnY = true; // Enter / Exit Car & Revive
    if (GAME.key('KeyP') || GAME.key('NumpadPeriod')) btnA = true; // Sprint
    if (GAME.key('KeyT') || GAME.key('Numpad3')) wantRecall = true; // Recall / Teleport to Johan
    if (GAME.key('BracketLeft') || GAME.key('Numpad7')) dpadL = true; // Prev weapon
    if (GAME.key('BracketRight') || GAME.key('Numpad9')) dpadR = true; // Next weapon

    // P2 Quick Recall (Teleport to Johan)
    if (wantRecall && p2.cooldown <= 0) {
      recallP2();
      p2.cooldown = 0.5;
    }

    // D-Pad Radio Tuning for P2 (Up/Down)
    if ((dpadUp || dpadDown) && p2.cooldown <= 0) {
      if (p2.inCar && GAME.switchRadio) {
        GAME.switchRadio(dpadUp ? 1 : -1);
      }
      p2.cooldown = 0.25;
    }

    // D-Pad Weapon Cycle for P2 (Left/Right)
    if ((dpadL || dpadR) && p2.cooldown <= 0) {
      p2.weaponIndex = (p2.weaponIndex + (dpadR ? 1 : WEAPON_CYCLE.length - 1)) % WEAPON_CYCLE.length;
      p2.currentWeapon = WEAPON_CYCLE[p2.weaponIndex];
      updateWeaponVisual();
      if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🔫 Lusi: ' + WEAPONS[p2.currentWeapon].name, 1.5);
      }
      p2.cooldown = 0.25;
    }

    // 4. Movement, Aiming & Vehicle Logic
    var isSplit = !!(GAME.splitscreen && GAME.splitscreen.isSplit());
    var camYaw = isSplit ? GAME.splitscreen.getYaw() : (GAME.cam ? GAME.cam.yaw : p2.heading);

    // Check Traffic Collisions on Foot
    if (!p2.inCar) {
      var cars = GAME.world.cars || [];
      for (var ci = 0; ci < cars.length; ci++) {
        var cv = cars[ci];
        if (cv.dead || cv === P1.car) continue;
        var spd = Math.abs(cv.speed || 0);
        if (spd > 3.2) {
          var cdist = Math.hypot(p2.pos.x - cv.pos.x, p2.pos.z - cv.pos.z);
          if (cdist < 2.0 && Math.abs(p2.pos.y - cv.pos.y) < 1.8) {
            damageP2(Math.min(45, Math.round(spd * 1.5)), 'car');
            var pushAng = cv.heading;
            p2.pos.x += Math.sin(pushAng) * 2.8;
            p2.pos.z += Math.cos(pushAng) * 2.8;
            p2.velY = 4.2;
            p2.airborne = true;
            if (GAME.audio && GAME.audio.crash) GAME.audio.crash(0.5, p2.pos.x, p2.pos.z);
            break;
          }
        }
      }
    }

    if (p2.inCar) {
      var car = p2.car;
      if (!car || car.dead || !car.mesh) {
        exitCarP2();
      } else {
        if (p2.isDriver) {
          // --- P2 IS DRIVING THE CAR! ---
          var c = car.controls;
          var st = -lx;
          var th = 0;
          if (btnRT) th += 1;
          if (btnLT) th -= 1;
          if (ly < -0.2) th += -ly;
          if (ly > 0.2) th += -ly;
          c.throttle = U.clamp(th, -1, 1);
          c.steer = U.clamp(st, -1, 1);
          c.handbrake = btnA || btnX || btnRB;

          // Motorcycle Freestyle / Wheelie & Stoppie for P2
          if (car.spec.bike) {
            if (ly > 0.28 || btnLB) {
              car.stuntPitch = Math.max(-0.55, (car.stuntPitch || 0) - dt * 3.2);
            } else if (ly < -0.28 || btnRB) {
              car.stuntPitch = Math.min(0.45, (car.stuntPitch || 0) + dt * 3.2);
            } else {
              car.stuntPitch = (car.stuntPitch || 0) * Math.max(0, 1 - dt * 6);
            }
          }

          // Camera Look in Vehicle (Split-Screen)
          if (Math.hypot(rx, ry) > 0.12 && GAME.splitscreen && GAME.splitscreen.rotateP2Camera) {
            GAME.splitscreen.rotateP2Camera(rx * 3.6 * dt, -ry * 2.4 * dt);
          }

          var carYaw = car.heading;
          var fwdX = Math.sin(carYaw), fwdZ = Math.cos(carYaw);
          var rightX = Math.cos(carYaw), rightZ = -Math.sin(carYaw);

          if (car.spec.bike) {
            p2.pos.x = car.pos.x;
            p2.pos.z = car.pos.z;
            p2.pos.y = car.pos.y + 0.45;
          } else {
            var sideDist = (car.spec && car.spec.w ? car.spec.w * 0.28 : 0.55);
            p2.pos.x = car.pos.x - rightX * sideDist + fwdX * 0.1;
            p2.pos.z = car.pos.z - rightZ * sideDist + fwdZ * 0.1;
            p2.pos.y = car.pos.y + 0.22;
          }
          p2.heading = carYaw;

          if (btnB && p2.cooldown <= 0) {
            if (GAME.audio && GAME.audio.honk) GAME.audio.honk();
            p2.cooldown = 0.4;
          }

          if (btnY && p2.cooldown <= 0) {
            exitCarP2();
            p2.cooldown = 0.5;
          }
        } else {
          // --- P2 IS PASSENGER (DRIVE-BY SHOOTER) ---
          var carYaw = car.heading;
          var fwdX = Math.sin(carYaw), fwdZ = Math.cos(carYaw);
          var rightX = Math.cos(carYaw), rightZ = -Math.sin(carYaw);

          if (p2.carSeat === 'bike_pillion') {
            var backDist = (car.spec && car.spec.l ? car.spec.l * 0.28 : 0.6);
            p2.pos.x = car.pos.x - fwdX * backDist;
            p2.pos.z = car.pos.z - fwdZ * backDist;
            p2.pos.y = car.pos.y + 0.45;
            p2.heading = carYaw;
          } else {
            var sideDist = (car.spec && car.spec.w ? car.spec.w * 0.28 : 0.55);
            var fwdDist = (car.spec && car.spec.l ? car.spec.l * 0.05 : 0.1);
            p2.pos.x = car.pos.x + rightX * sideDist + fwdX * fwdDist;
            p2.pos.z = car.pos.z + rightZ * sideDist + fwdZ * fwdDist;
            p2.pos.y = car.pos.y + 0.22;
            p2.heading = carYaw;
          }

          var isAimingInCar = !!btnLT;
          p2.aiming = isAimingInCar;

          if (p2.aiming) {
            if (Math.hypot(rx, ry) > 0.2) {
              var aimWx = Math.sin(camYaw) * -ry - Math.cos(camYaw) * rx;
              var aimWz = Math.cos(camYaw) * -ry + Math.sin(camYaw) * rx;
              p2.heading = Math.atan2(aimWx, aimWz);
            }
          } else if (Math.hypot(rx, ry) > 0.12 && GAME.splitscreen && GAME.splitscreen.rotateP2Camera) {
            GAME.splitscreen.rotateP2Camera(rx * 3.6 * dt, -ry * 2.4 * dt);
          }

          // Laser Sight during Drive-By
          if (p2.laserLine) {
            if (p2.aiming && p2.currentWeapon !== 'fist') {
              p2.laserLine.visible = true;
              var lStart = new THREE.Vector3(
                p2.pos.x + Math.sin(p2.heading) * 0.5,
                p2.pos.y + 0.75,
                p2.pos.z + Math.cos(p2.heading) * 0.5
              );
              var lEnd = new THREE.Vector3(
                p2.pos.x + Math.sin(p2.heading) * 45,
                p2.pos.y + 0.75,
                p2.pos.z + Math.cos(p2.heading) * 45
              );
              var posAttr = p2.laserLine.geometry.attributes.position;
              posAttr.setXYZ(0, lStart.x, lStart.y, lStart.z);
              posAttr.setXYZ(1, lEnd.x, lEnd.y, lEnd.z);
              posAttr.needsUpdate = true;
            } else {
              p2.laserLine.visible = false;
            }
          }

          if (btnRT && p2.cooldown <= 0) {
            shootP2();
            p2.cooldown = WEAPONS[p2.currentWeapon].rate || 0.25;
          }

          if (btnY && p2.cooldown <= 0) {
            exitCarP2();
            p2.cooldown = 0.5;
          }
        }
      }
    } else if (p2.jetpackActive && GAME.jetpack && GAME.jetpack.isActiveP2()) {
      // Handled by GAME.jetpack
    } else {
      // --- ON FOOT ---
      var isAiming = !!btnLT;
      if (p2.aiming !== isAiming) {
        p2.aiming = isAiming;
        updateNametag();
      }

      var mag = Math.min(1, Math.hypot(lx, ly));

      if (mag > 0.05) {
        // ACCURATE RIGHT/LEFT PROJECTION (Matched with P1 player.js)
        var wx = Math.sin(camYaw) * -ly - Math.cos(camYaw) * lx;
        var wz = Math.cos(camYaw) * -ly + Math.sin(camYaw) * lx;
        var moveH = Math.atan2(wx, wz);

        if (!p2.aiming) {
          p2.heading = U.angleLerp(p2.heading, moveH, Math.min(1, dt * 12));
        }

        var speed = p2.aiming ? 2.2 : (btnA ? 9.2 : 4.4); // Aim strafe, sprint or walk
        p2.moveSpeed = speed;
        p2.pos.x += Math.sin(moveH) * speed * dt;
        p2.pos.z += Math.cos(moveH) * speed * dt;
      } else {
        p2.moveSpeed = 0;
      }

      // Right Stick Camera Look (When not aiming)
      if (!p2.aiming && Math.hypot(rx, ry) > 0.12) {
        if (GAME.splitscreen && GAME.splitscreen.rotateP2Camera) {
          GAME.splitscreen.rotateP2Camera(rx * 3.6 * dt, -ry * 2.4 * dt);
        }
      }

      // Aim stick override / Lock-on
      if (p2.aiming) {
        p2.aimTarget = findLockTargetP2(45);
        if (p2.aimTarget) {
          var tdx = p2.aimTarget.pos.x - p2.pos.x;
          var tdz = p2.aimTarget.pos.z - p2.pos.z;
          p2.heading = U.angleLerp(p2.heading, Math.atan2(tdx, tdz), Math.min(1, dt * 14));
        } else if (Math.hypot(rx, ry) > 0.25) {
          var aimWx = Math.sin(camYaw) * -ry - Math.cos(camYaw) * rx;
          var aimWz = Math.cos(camYaw) * -ry + Math.sin(camYaw) * rx;
          p2.heading = Math.atan2(aimWx, aimWz);
        }
      }

      // Update Laser Sight Mesh
      if (p2.laserLine) {
        if (p2.aiming && p2.currentWeapon !== 'fist') {
          p2.laserLine.visible = true;
          var lStart = new THREE.Vector3(p2.pos.x + Math.sin(p2.heading) * 0.6, p2.pos.y + 1.25, p2.pos.z + Math.cos(p2.heading) * 0.6);
          var lEnd = p2.aimTarget
            ? new THREE.Vector3(p2.aimTarget.pos.x, p2.aimTarget.pos.y + 1.1, p2.aimTarget.pos.z)
            : new THREE.Vector3(p2.pos.x + Math.sin(p2.heading) * 35, p2.pos.y + 1.25, p2.pos.z + Math.cos(p2.heading) * 35);

          var posAttr = p2.laserLine.geometry.attributes.position;
          posAttr.setXYZ(0, lStart.x, lStart.y, lStart.z);
          posAttr.setXYZ(1, lEnd.x, lEnd.y, lEnd.z);
          posAttr.needsUpdate = true;
        } else {
          p2.laserLine.visible = false;
        }
      }

      // Gravity, Ground & Mantle / Vault
      var gy = p2.interior ? 0 : (GAME.city ? GAME.city.surfaceY(p2.pos.x, p2.pos.z, p2.pos.y) : 0);
      if (p2.pos.y > gy + 0.06) {
        p2.velY -= 20.0 * dt;
        p2.pos.y += p2.velY * dt;
        p2.airborne = true;
        if (p2.pos.y <= gy) {
          p2.pos.y = gy;
          p2.velY = 0;
          p2.airborne = false;
        }
      } else {
        p2.pos.y = gy;
        p2.velY = 0;
        p2.airborne = false;
      }

      // Jump (Button X / Square / Key I / Numpad 2 / Right Shift / Ctrl)
      if (btnX && !p2.airborne && !p2.downed) {
        p2.velY = 7.4 + Math.min(p2.moveSpeed, 6) * 0.18;
        p2.pos.y = gy + 0.08;
        p2.airborne = true;
        if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
      }

      // Parkour / Mantle over low fences & bonnets
      if (p2.airborne && p2.moveSpeed > 2.0 && !p2.interior && GAME.city && GAME.city.surfaceY) {
        var fwdCheckX = p2.pos.x + Math.sin(p2.heading) * 0.75;
        var fwdCheckZ = p2.pos.z + Math.cos(p2.heading) * 0.75;
        var fwdY = GAME.city.surfaceY(fwdCheckX, fwdCheckZ, p2.pos.y + 0.5);
        if (fwdY > gy + 0.25 && fwdY < gy + 1.4 && p2.pos.y >= fwdY - 0.25) {
          p2.pos.x = fwdCheckX;
          p2.pos.z = fwdCheckZ;
          p2.pos.y = fwdY;
          p2.velY = 0;
          p2.airborne = false;
        }
      }

      // Enter Car Button (Button Y / Triangle / Key O)
      if (btnY && p2.cooldown <= 0) {
        p2.cooldown = 0.5;
        var cars = GAME.world.cars || [];
        var bestCar = null, bestDist = 5.2;
        for (var ci = 0; ci < cars.length; ci++) {
          var cv = cars[ci];
          if (cv.dead) continue;
          var cd = Math.hypot(p2.pos.x - cv.pos.x, p2.pos.z - cv.pos.z);
          if (cd < bestDist) {
            bestDist = cd;
            bestCar = cv;
          }
        }
        if (bestCar) {
          if (P1.inCar && P1.car === bestCar) {
            enterCarP2(bestCar, false); // Enter P1's car as passenger
          } else if (!bestCar.occupied) {
            enterCarP2(bestCar, true); // Enter empty car as driver!
          } else {
            enterCarP2(bestCar, true); // Jack car as driver!
          }
        }
      }

      // Melee Attack (Button B / Circle / Key K)
      if (btnB && p2.cooldown <= 0) {
        punchP2();
        p2.cooldown = 0.35;
      }

      // Shoot (Right Trigger / Key L)
      if (btnRT && p2.cooldown <= 0) {
        shootP2();
        p2.cooldown = WEAPONS[p2.currentWeapon].rate || 0.25;
      }
    }

    // 5. Update 3D Joints & Walk Animation
    if (p2.group) {
      p2.group.position.copy(p2.pos);
      p2.group.rotation.y = p2.heading;

      var j = p2.mesh && p2.mesh.userData && p2.mesh.userData.joints;
      if (j) {
        if (p2.inCar) {
          if (j.legL) j.legL.rotation.x = -Math.PI / 2;
          if (j.legR) j.legR.rotation.x = -Math.PI / 2;
          if (j.armL) j.armL.rotation.x = p2.isDriver ? -0.7 : -0.3;
          if (j.armR) j.armR.rotation.x = p2.shootAnimT > 0 ? -Math.PI / 2 : (p2.isDriver ? -0.7 : -0.3);
        } else if (p2.airborne) {
          // Dynamic Jump / Airborne Pose
          if (j.legL) j.legL.rotation.x = -0.65;
          if (j.legR) j.legR.rotation.x = 0.45;
          if (j.armL) j.armL.rotation.x = -0.5;
          if (j.armR) j.armR.rotation.x = p2.shootAnimT > 0 ? -Math.PI / 2 : 0.5;
        } else if (p2.aiming) {
          if (j.armR) j.armR.rotation.x = -Math.PI / 2;
          if (j.armL) j.armL.rotation.x = -Math.PI / 2.2;
          if (j.legL) j.legL.rotation.x = 0;
          if (j.legR) j.legR.rotation.x = 0;
        } else if (p2.moveSpeed > 0.5) {
          p2.walkPhase = (p2.walkPhase || 0) + p2.moveSpeed * dt * 2.2;
          var s = Math.sin(p2.walkPhase) * Math.min(1, p2.moveSpeed / 2.5) * 0.7;
          if (j.legL) j.legL.rotation.x = s;
          if (j.legR) j.legR.rotation.x = -s;
          if (j.armL) j.armL.rotation.x = -s * 0.7;
          if (j.armR) j.armR.rotation.x = p2.shootAnimT > 0 ? -Math.PI / 2 : s * 0.7;
        } else {
          if (j.legL) j.legL.rotation.x = 0;
          if (j.legR) j.legR.rotation.x = 0;
          if (j.armL) j.armL.rotation.x = 0;
          if (j.armR) j.armR.rotation.x = p2.shootAnimT > 0 ? -Math.PI / 2 : 0;
        }
      }
    }

    // 6. Update P2 HUD Bars
    if (hudEl) {
      var hpBar = document.getElementById('coop-hp-bar');
      var armBar = document.getElementById('coop-arm-bar');
      var wepName = document.getElementById('coop-wep-name');
      var ammoCount = document.getElementById('coop-ammo');
      var roleText = document.getElementById('coop-role');
      var ctrlLabel = document.getElementById('coop-ctrl-label');

      if (hpBar) hpBar.style.width = Math.max(0, p2.health) + '%';
      if (armBar) armBar.style.width = Math.max(0, p2.armor) + '%';
      if (wepName) wepName.textContent = p2.downed ? 'SEKARAT' : (p2.aiming ? 'BIDIK · ' : '') + WEAPONS[p2.currentWeapon].name;
      if (ammoCount) ammoCount.textContent = WEAPONS[p2.currentWeapon].ammo !== undefined ? WEAPONS[p2.currentWeapon].ammo : '∞';
      if (roleText) {
        var P1 = GAME.player;
        var sepToP1 = P1 && P1.pos ? Math.hypot(p2.pos.x - P1.pos.x, p2.pos.z - P1.pos.z) : 0;
        if (sepToP1 > 22 && !p2.inCar) {
          roleText.textContent = '🚀 [T] RECALL (' + Math.round(sepToP1) + 'm)';
          roleText.style.color = '#ffe14f';
        } else {
          roleText.textContent = p2.inCar ? (p2.isDriver ? '🏎 SOPIR' : '🎯 DRIVE-BY') : (p2.downed ? '🆘 KOMA' : '🏃 JALAN');
          roleText.style.color = p2.downed ? '#ff5252' : (p2.isDriver ? '#ffe14f' : '#00e5ff');
        }
      }
      if (ctrlLabel) {
        if (g) {
          ctrlLabel.textContent = '🎮 STIK ' + (p2PadIndex !== null ? (p2PadIndex + 1) : '2');
          ctrlLabel.style.color = '#00e5ff';
        } else {
          ctrlLabel.textContent = '⌨️ KEYBOARD (Panah/IJKL)';
          ctrlLabel.style.color = '#ffe14f';
        }
      }
    }
  }

  return {
    init: init,
    update: update,
    toggle: function () { if (active) despawnP2(); else spawnP2(); },
    spawnP2: spawnP2,
    despawnP2: despawnP2,
    enterCarP2: enterCarP2,
    exitCarP2: exitCarP2,
    damageP2: damageP2,
    recallP2: recallP2,
    giveWeaponP2: giveWeaponP2,
    swapGamepadP2: swapGamepadP2,
    isR3Pressed: function () { return lastR3Pressed; },
    get active() { return active; },
    get p2() { return p2; },
    get p2PadIndex() { return p2PadIndex; }
  };
})();
