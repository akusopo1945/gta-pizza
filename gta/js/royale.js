/* ==========================================================================
   WAGIR ROYALE — Battle Royale Mode (GTA x PUBG)
   Kawasan Khusus & Terisolasi, Tanpa NPC, Super Ringan, 100% Bebas Story
   Lengkap: Lobby Matchmaking 3D, Terjun Bebas (Skydiving), Parasut Gliding,
   Altimeter/Speedometer HUD, Blue Gas Zone, Loot Senjata & Armor!
   ========================================================================== */

(function () {
  'use strict';

  var active = false;
  var state = 'idle'; // 'idle' | 'lobby' | 'skydive' | 'parachute' | 'combat' | 'ended'
  var stateT = 0;
  var currentMapId = 'containers';

  // Zone (The Blue Circle) Gas Mechanics
  var zone = {
    cx: 140, cz: -320,
    targetCx: 140, targetCz: -320,
    radius: 160,
    minRadius: 15,
    shrinkRate: 2.8,
    phase: 1,
    phaseTimer: 35,
    mesh: null,
    wallMat: null
  };

  // Loot Caches scattered in arena
  var lootList = [];
  var lootGroup = null;

  // Arena Boundaries & Props
  var arenaGroup = null;
  var alivePlayersCount = 10;
  var killsCount = 0;

  // Lobby state
  var lobbyUI = null;
  var lobbyTimer = 15;
  var lobbyInterval = null;
  var lobbyPlayers = [];
  var orbitAngle = 0;

  // Skydiving & Parachute Drop State
  var skydiveVy = -25; // m/s descent
  var skydiveSpeed = 26; // m/s forward
  var skydiveHUD = null;
  var isAutoDeploying = false;

  // =============================================================
  // 1. MAP REGISTRY (Modular Architecture untuk Pilihan Map)
  // =============================================================
  var ROYALE_MAPS = {
    containers: {
      id: 'containers',
      name: 'Dermaga Kontainer Taktis (Puerto Wagir)',
      badge: 'CQB & VERTICAL COMBAT',
      desc: 'Labirin tumpukan kontainer kargo 3 lantai, menara sniper sudut, lorong sempit pertempuran jarak dekat.',
      center: { x: 140, y: 0.8, z: -320 },
      dropAltitude: 95,
      initRadius: 160,
      build: buildContainerArena
    },
    madura: {
      id: 'madura',
      name: 'Pulau Seberang Madura (Mirador & Tebing)',
      badge: 'LONG RANGE & SNIPER',
      desc: 'Area perbukitan pantai berbatu, mercusuar tinggi, gardu pandang, barikade militer terbuka.',
      center: { x: 450, y: 12.0, z: 240 },
      dropAltitude: 105,
      initRadius: 190,
      build: buildMaduraArena
    },
    lemahduwur: {
      id: 'lemahduwur',
      name: 'Zona Perang Lemahduwur (Plaza Pesisir)',
      badge: 'URBAN WARFARE',
      desc: 'Plaza monumen pizza raksasa, barikade rongsokan mobil, pertahanan pasir pantai & ruko pesisir.',
      center: { x: 368, y: 1.5, z: 46 },
      dropAltitude: 95,
      initRadius: 150,
      build: buildLemahduwurArena
    }
  };

  // -------------------------------------------------------------
  // Builder Map 1: Dermaga Kontainer Taktis
  // -------------------------------------------------------------
  function buildContainerArena(scene) {
    if (arenaGroup) scene.remove(arenaGroup);
    arenaGroup = new THREE.Group();

    var cx = 140, cz = -320;
    var colors = [0xd32f2f, 0x1976d2, 0x388e3c, 0xfbc02d, 0x7b1fa2, 0xe64a19, 0x455a64];
    var boxGeo = new THREE.BoxGeometry(2.8, 2.9, 7.2);
    var crateGeo = new THREE.BoxGeometry(1.6, 1.4, 1.6);
    var crateMat = new THREE.MeshLambertMaterial({ color: 0x8d6e63 });

    var rng = 12345;
    function pseudoRnd() { rng = (rng * 9301 + 49297) % 233280; return rng / 233280; }

    for (var ix = -8; ix <= 8; ix++) {
      for (var iz = -8; iz <= 8; iz++) {
        if (Math.abs(ix) <= 1 && Math.abs(iz) <= 1) continue;
        var r = pseudoRnd();
        if (r > 0.42) {
          var px = cx + ix * 14 + (pseudoRnd() - 0.5) * 4;
          var pz = cz + iz * 14 + (pseudoRnd() - 0.5) * 4;
          var stackHeight = pseudoRnd() > 0.65 ? 3 : (pseudoRnd() > 0.35 ? 2 : 1);
          var rotY = pseudoRnd() > 0.5 ? 0 : Math.PI / 2;

          for (var h = 0; h < stackHeight; h++) {
            var col = colors[Math.floor(pseudoRnd() * colors.length)];
            var cMat = new THREE.MeshLambertMaterial({ color: col });
            var cMesh = new THREE.Mesh(boxGeo, cMat);
            cMesh.position.set(px, 1.45 + h * 2.9, pz);
            cMesh.rotation.y = rotY;
            arenaGroup.add(cMesh);

            if (GAME.city && GAME.city.addSolid) {
              GAME.city.addSolid(px, pz, rotY ? 7.2 : 2.8, rotY ? 2.8 : 7.2, 2.9 * stackHeight);
            }
          }
          if (pseudoRnd() > 0.6) {
            var cr = new THREE.Mesh(crateGeo, crateMat);
            cr.position.set(px + 3, 0.7, pz);
            arenaGroup.add(cr);
          }
        }
      }
    }

    // 4 Menara Sudut
    var towerMat = new THREE.MeshLambertMaterial({ color: 0x37474f });
    var corners = [[cx - 90, cz - 90], [cx + 90, cz - 90], [cx - 90, cz + 90], [cx + 90, cz + 90]];
    corners.forEach(function (cor) {
      var tower = new THREE.Mesh(new THREE.BoxGeometry(6, 16, 6), towerMat);
      tower.position.set(cor[0], 8, cor[1]);
      arenaGroup.add(tower);
      if (GAME.city && GAME.city.addSolid) GAME.city.addSolid(cor[0], cor[1], 6, 6, 16);
    });

    scene.add(arenaGroup);
  }

  // -------------------------------------------------------------
  // Builder Map 2: Pulau Seberang Madura
  // -------------------------------------------------------------
  function buildMaduraArena(scene) {
    if (arenaGroup) scene.remove(arenaGroup);
    arenaGroup = new THREE.Group();

    var cx = 450, cz = 240;
    var barGeo = new THREE.BoxGeometry(4.0, 1.2, 0.8);
    var barMat = new THREE.MeshLambertMaterial({ color: 0x546e7a });
    var sandbagGeo = new THREE.BoxGeometry(2.5, 0.9, 1.2);
    var sandbagMat = new THREE.MeshLambertMaterial({ color: 0xbcaaa4 });

    for (var i = 0; i < 24; i++) {
      var ang = (i / 24) * Math.PI * 2;
      var rad = 30 + (i % 3) * 25;
      var bx = cx + Math.cos(ang) * rad;
      var bz = cz + Math.sin(ang) * rad;
      var by = (GAME.city ? GAME.city.surfaceY(bx, bz, 30) : 10) + 0.6;

      var bar = new THREE.Mesh(i % 2 === 0 ? barGeo : sandbagGeo, i % 2 === 0 ? barMat : sandbagMat);
      bar.position.set(bx, by, bz);
      bar.rotation.y = ang + Math.PI / 2;
      arenaGroup.add(bar);
      if (GAME.city && GAME.city.addSolid) GAME.city.addSolid(bx, bz, 2.5, 2.5, 1.2);
    }

    scene.add(arenaGroup);
  }

  // -------------------------------------------------------------
  // Builder Map 3: Zona Perang Lemahduwur
  // -------------------------------------------------------------
  function buildLemahduwurArena(scene) {
    if (arenaGroup) scene.remove(arenaGroup);
    arenaGroup = new THREE.Group();

    var cx = 368, cz = 46;
    var wallGeo = new THREE.BoxGeometry(5.0, 1.4, 0.6);
    var wallMat = new THREE.MeshLambertMaterial({ color: 0x78909c });

    for (var i = 0; i < 18; i++) {
      var ang = (i / 18) * Math.PI * 2;
      var rad = 25 + (i % 4) * 20;
      var wx = cx + Math.cos(ang) * rad;
      var wz = cz + Math.sin(ang) * rad;
      var wy = (GAME.city ? GAME.city.surfaceY(wx, wz, 10) : 1.5) + 0.7;

      var wMesh = new THREE.Mesh(wallGeo, wallMat);
      wMesh.position.set(wx, wy, wz);
      wMesh.rotation.y = ang;
      arenaGroup.add(wMesh);
      if (GAME.city && GAME.city.addSolid) GAME.city.addSolid(wx, wz, 3, 3, 1.5);
    }

    scene.add(arenaGroup);
  }

  // =============================================================
  // 2. BLUE ZONE (Gas Radiasi)
  // =============================================================
  function initZoneMesh(scene) {
    if (zone.mesh) scene.remove(zone.mesh);

    var cylGeo = new THREE.CylinderGeometry(zone.radius, zone.radius, 140, 48, 1, true);
    zone.wallMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    zone.mesh = new THREE.Mesh(cylGeo, zone.wallMat);
    zone.mesh.position.set(zone.cx, 70, zone.cz);
    scene.add(zone.mesh);
  }

  function updateZone(dt) {
    if (state !== 'combat') return;

    zone.phaseTimer -= dt;
    if (zone.phaseTimer <= 0) {
      zone.phase++;
      zone.radius = Math.max(zone.minRadius, zone.radius * 0.68);
      var angle = Math.random() * Math.PI * 2;
      var dist = Math.random() * (zone.radius * 0.35);
      zone.targetCx += Math.cos(angle) * dist;
      zone.targetCz += Math.sin(angle) * dist;
      zone.phaseTimer = 35;

      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('⚠️ ZONA GAS RADIASI MENCIUT! Segera masuk ke dalam lingkaran aman!', 4.0);
      }
      if (GAME.audio && GAME.audio.sting) GAME.audio.sting('fail');
    }

    if (zone.mesh) {
      var map = ROYALE_MAPS[currentMapId];
      var scale = zone.radius / map.initRadius;
      zone.mesh.scale.set(scale, 1, scale);
      zone.cx += (zone.targetCx - zone.cx) * dt * 0.2;
      zone.cz += (zone.targetCz - zone.cz) * dt * 0.2;
      zone.mesh.position.x = zone.cx;
      zone.mesh.position.z = zone.cz;

      var pulse = 0.25 + 0.12 * Math.sin(Date.now() * 0.006);
      zone.wallMat.opacity = pulse;
      zone.wallMat.color.setHex(zone.phaseTimer < 10 ? 0xff1744 : 0x00e5ff);
    }

    var P = GAME.player;
    if (P && P.state === 'alive') {
      var distToCenter = Math.hypot(P.pos.x - zone.cx, P.pos.z - zone.cz);
      if (distToCenter > zone.radius) {
        P.gasHurtCd = (P.gasHurtCd || 0) - dt;
        if (P.gasHurtCd <= 0) {
          P.gasHurtCd = 0.9;
          var dmg = 6 + zone.phase * 3;
          if (GAME.playerDamage) {
            GAME.playerDamage(dmg, 'poison');
          } else {
            P.health = Math.max(0, (P.health || 100) - dmg);
          }
          if (GAME.hud && GAME.hud.damageFlash) GAME.hud.damageFlash();
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('☣️ TERKENA GAS RADIASI! (-' + dmg + ' HP)', 1.0);
          }
        }
      }
    }
  }

  // =============================================================
  // 3. LOOT CRATES & WEAPONS
  // =============================================================
  var LOOT_TYPES = [
    { id: 'shotgun', label: 'SHOTGUN POMPA', icon: '💥', weapon: 'shotgun', ammo: 24 },
    { id: 'smg', label: 'SMG OTOMATIS', icon: '🔫', weapon: 'smg', ammo: 120 },
    { id: 'rifle', label: 'SENAPAN SERBU (AK-RIFLE)', icon: '⚡', weapon: 'rifle', ammo: 150 },
    { id: 'sniper', label: 'SENAPAN SNIPER', icon: '🎯', weapon: 'sniper', ammo: 20 },
    { id: 'rocket', label: 'PELUNCUR ROKET (RPG)', icon: '🚀', weapon: 'rocket', ammo: 6 },
    { id: 'grenade', label: '3x GRANAT LEDAK', icon: '💣', weapon: 'grenade', ammo: 3 },
    { id: 'katana', label: 'PEDANG KATANA TAJAM', icon: '⚔️', weapon: 'katana', ammo: 1 },
    { id: 'armor', label: 'ROMPI BAJA MILITER (FULL ARMOR)', icon: '🛡️', isArmor: true },
    { id: 'medkit', label: 'KOTAK PIZZA MEDKIT (FULL HP)', icon: '🍕', isMedkit: true }
  ];

  function spawnLootCrates(scene) {
    if (lootGroup) scene.remove(lootGroup);
    lootGroup = new THREE.Group();
    lootList = [];

    var map = ROYALE_MAPS[currentMapId];
    var cx = map.center.x, cz = map.center.z;
    var crateGeo = new THREE.BoxGeometry(0.85, 0.65, 0.85);

    for (var i = 0; i < 30; i++) {
      var angle = Math.random() * Math.PI * 2;
      var dist = Math.random() * (zone.radius * 0.82);
      var lx = cx + Math.cos(angle) * dist;
      var lz = cz + Math.sin(angle) * dist;
      var ly = (GAME.city ? GAME.city.surfaceY(lx, lz, 30) : 1) + 0.38;

      var type = LOOT_TYPES[Math.floor(Math.random() * LOOT_TYPES.length)];
      var color = type.isMedkit ? 0xff3366 : type.isArmor ? 0x00e676 : 0xffd700;
      var mat = new THREE.MeshLambertMaterial({ color: color });
      var mesh = new THREE.Mesh(crateGeo, mat);
      mesh.position.set(lx, ly, lz);

      lootGroup.add(mesh);
      lootList.push({
        x: lx, y: ly, z: lz,
        type: type,
        mesh: mesh,
        taken: false
      });
    }

    scene.add(lootGroup);
  }

  function updateLoot(dt) {
    var P = GAME.player;
    if (!P || P.state !== 'alive') return;

    for (var i = 0; i < lootList.length; i++) {
      var item = lootList[i];
      if (item.taken) continue;

      item.mesh.rotation.y += dt * 2.2;
      item.mesh.position.y = item.y + Math.sin(Date.now() * 0.005 + i) * 0.12;

      var d = Math.hypot(P.pos.x - item.x, P.pos.z - item.z);
      if (d < 1.9) {
        item.taken = true;
        item.mesh.visible = false;
        applyLoot(item.type);
      }
    }
  }

  function applyLoot(type) {
    var P = GAME.player;
    if (type.isMedkit) {
      P.health = 100;
      if (GAME.hud && GAME.hud.message) GAME.hud.message('🍕 Mengonsumsi Medkit Pizza: Darah Pulih 100%!', 2.5);
    } else if (type.isArmor) {
      P.armor = 100;
      if (GAME.hud && GAME.hud.message) GAME.hud.message('🛡️ Memakai Rompi Baja: Armor 100%!', 2.5);
    } else if (type.weapon) {
      if (GAME.combat && GAME.combat.giveWeapon) {
        GAME.combat.giveWeapon(type.weapon, type.ammo);
        if (GAME.combat.selectWeapon) GAME.combat.selectWeapon(type.weapon);
      }
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message(type.icon + ' Mengambil ' + type.label + ' (+ ' + type.ammo + ' Peluru)', 2.5);
      }
    }
    if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
  }

  // =============================================================
  // 3.5 3D COMBAT GLADIATOR BOTS (AI BATTLE ROYALE)
  // =============================================================
  var royaleBots = [];
  var BOT_NAMES = [
    'Budi Wagir',
    'Slamet Lemahduwur',
    'Cak Joko',
    'Riko Sukun',
    'Dani Pedas',
    'Bagus Sniper',
    'Anto Shotgun',
    'Mbah Bejo',
    'Yanto Kargo'
  ];

  function createBotNametag(name, hp) {
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 72;
    var ctx = canvas.getContext('2d');

    renderBotNametag(ctx, name, hp);

    var tex = new THREE.CanvasTexture(canvas);
    var mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    var sprite = new THREE.Sprite(mat);
    sprite.position.y = 2.15;
    sprite.scale.set(2.4, 0.68, 1);
    return { sprite: sprite, canvas: canvas, ctx: ctx, tex: tex };
  }

  function renderBotNametag(ctx, name, hp) {
    ctx.clearRect(0, 0, 256, 72);

    // Background card
    ctx.fillStyle = 'rgba(12, 5, 24, 0.85)';
    if (ctx.roundRect) ctx.roundRect(8, 6, 240, 60, 6); else ctx.fillRect(8, 6, 240, 60);
    ctx.fill();
    ctx.strokeStyle = '#ff3d71';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bot badge & Name
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = '#ffd700';
    ctx.textAlign = 'center';
    ctx.fillText('🤖 ' + name + ' [BOT]', 128, 30);

    // HP Bar
    var hpRatio = Math.max(0, Math.min(1, hp / 100));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(28, 42, 200, 10);

    ctx.fillStyle = hpRatio > 0.5 ? '#00e676' : hpRatio > 0.25 ? '#ffd700' : '#ff1744';
    ctx.fillRect(28, 42, 200 * hpRatio, 10);
  }

  function attachBotWeapon(botGroup, pedMesh, weaponName) {
    var joints = pedMesh && pedMesh.userData && pedMesh.userData.joints;
    if (!joints || !joints.armR) return;

    var g = new THREE.Group();
    var darkMat = new THREE.MeshLambertMaterial({ color: 0x1a1a20 });
    if (weaponName === 'carbine' || weaponName === 'shotgun' || weaponName === 'sniper' || weaponName === 'rifle') {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.1), darkMat);
      body.position.set(0, -0.46, 0.08);
      g.add(body);
      var stock = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.12), new THREE.MeshLambertMaterial({ color: 0x5a3c22 }));
      stock.position.set(0, -0.16, 0.02);
      g.add(stock);
    } else {
      var pistol = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.13), darkMat);
      pistol.position.set(0, -0.44, 0.05);
      g.add(pistol);
    }
    joints.armR.add(g);
    botGroup.userData.weaponMesh = g;
  }

  function spawnDropCrate(x, z) {
    if (!GAME.scene || !lootGroup) return;
    var y = (GAME.city ? GAME.city.surfaceY(x, z, 30) : 1) + 0.38;
    var crateGeo = new THREE.BoxGeometry(0.85, 0.65, 0.85);
    var dropType = Math.random() > 0.4 ? LOOT_TYPES[8] : LOOT_TYPES[Math.floor(Math.random() * 4)];
    var color = dropType.isMedkit ? 0xff3366 : 0xffd700;
    var mat = new THREE.MeshLambertMaterial({ color: color });
    var mesh = new THREE.Mesh(crateGeo, mat);
    mesh.position.set(x, y, z);
    lootGroup.add(mesh);
    lootList.push({
      x: x, y: y, z: z,
      type: dropType,
      mesh: mesh,
      taken: false
    });
  }

  function spawnRoyaleBots(scene, map) {
    royaleBots.forEach(function (b) {
      if (b.group && scene) scene.remove(b.group);
    });
    royaleBots = [];

    var weapons = ['carbine', 'shotgun', 'pistol', 'sniper', 'smg', 'rifle'];
    var shirts = [0x2e7d32, 0xc62828, 0x1565c0, 0xef6c00, 0x455a64, 0x6a1b9a, 0x37474f, 0xad1457];
    var botCount = Math.min(BOT_NAMES.length, 8);

    for (var i = 0; i < botCount; i++) {
      var angle = (i / botCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
      var dist = 18 + Math.random() * (map.initRadius * 0.48);
      var bx = map.center.x + Math.cos(angle) * dist;
      var bz = map.center.z + Math.sin(angle) * dist;
      var by = GAME.city ? GAME.city.surfaceY(bx, bz, 30) : 1;

      var botGroup = new THREE.Group();
      botGroup.position.set(bx, by, bz);

      var name = BOT_NAMES[i % BOT_NAMES.length];
      var weapon = weapons[i % weapons.length];
      var shirt = shirts[i % shirts.length];

      var pedMesh = null;
      try {
        if (GAME.peds && GAME.peds.buildPedMesh) {
          pedMesh = GAME.peds.buildPedMesh({
            look: {
              shirt: shirt,
              pants: 0x1a1a24,
              skin: 0xd8a070,
              hair: 'crew',
              hairCol: 0x221111
            },
            privateMats: true
          });
        }
      } catch (e) {}

      if (!pedMesh) {
        pedMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.8, 0.3), new THREE.MeshLambertMaterial({ color: shirt }));
        pedMesh.position.y = 0.9;
      }

      botGroup.add(pedMesh);
      attachBotWeapon(botGroup, pedMesh, weapon);

      var nametagInfo = createBotNametag(name, 100);
      botGroup.add(nametagInfo.sprite);

      var bot = {
        id: 'bot_' + i,
        name: name,
        pos: { x: bx, y: by, z: bz },
        heading: Math.random() * Math.PI * 2,
        speed: 4.2 + Math.random() * 0.8,
        hp: 100,
        maxHp: 100,
        weapon: weapon,
        cooldown: 0.8 + Math.random() * 1.5,
        targetChangeT: Math.random() * 3,
        walkCycle: Math.random() * 10,
        group: botGroup,
        pedMesh: pedMesh,
        nametagSprite: nametagInfo.sprite,
        nametagInfo: nametagInfo,
        dead: false,
        deathT: 0
      };

      scene.add(botGroup);
      royaleBots.push(bot);
    }
  }

  function rayCircle(ox, oz, dx, dz, cx, cz, r) {
    var mx = ox - cx, mz = oz - cz;
    var b = mx * dx + mz * dz;
    var c = mx * mx + mz * mz - r * r;
    if (c > 0 && b > 0) return -1;
    var disc = b * b - c;
    if (disc < 0) return -1;
    var t = -b - Math.sqrt(disc);
    return t < 0 ? 0 : t;
  }

  function checkBulletHit(ox, oz, dirX, dirZ, maxDist) {
    var bestT = maxDist, hitBot = null;
    for (var i = 0; i < royaleBots.length; i++) {
      var b = royaleBots[i];
      if (b.dead) continue;
      var t = rayCircle(ox, oz, dirX, dirZ, b.pos.x, b.pos.z, 1.3);
      if (t >= 0 && t < bestT) {
        bestT = t;
        hitBot = b;
      }
    }
    return hitBot ? { bot: hitBot, t: bestT } : null;
  }

  function findNearestBot(px, pz, maxDist) {
    var nearest = null, minDist = maxDist || 2.5;
    for (var i = 0; i < royaleBots.length; i++) {
      var b = royaleBots[i];
      if (b.dead) continue;
      var d = Math.hypot(b.pos.x - px, b.pos.z - pz);
      if (d < minDist) {
        minDist = d;
        nearest = b;
      }
    }
    return nearest;
  }

  function damageBot(bot, amt, killer) {
    if (!bot || bot.dead) return;
    bot.hp -= amt;
    if (bot.hp < 0) bot.hp = 0;

    renderBotNametag(bot.nametagInfo.ctx, bot.name, bot.hp);
    bot.nametagInfo.tex.needsUpdate = true;

    if (GAME.fx && GAME.fx.spawn) {
      GAME.fx.spawn(bot.pos.x, bot.pos.y + 1.1, bot.pos.z, { count: 5, color: 0xcc1111, spread: 1.2, life: 0.35 });
    }

    var P = GAME.player;
    if (killer === 'player' && P) {
      bot.heading = Math.atan2(P.pos.x - bot.pos.x, P.pos.z - bot.pos.z);
    }

    if (bot.hp <= 0) {
      bot.dead = true;
      bot.group.rotation.x = -Math.PI / 2;
      bot.group.position.y -= 0.65;
      if (bot.nametagSprite) bot.nametagSprite.visible = false;

      spawnDropCrate(bot.pos.x, bot.pos.z);

      alivePlayersCount = Math.max(1, alivePlayersCount - 1);
      updateRoyaleHud();

      if (killer === 'player') {
        killsCount++;
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('🎯 Kamu mengeliminasi ' + bot.name + '! (Tersisa: ' + alivePlayersCount + ')', 3.5);
        }
        if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
      } else {
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('💀 ' + killer + ' mengeliminasi ' + bot.name + ' (Tersisa: ' + alivePlayersCount + ')', 2.5);
        }
      }

      if (alivePlayersCount === 1 && P && P.state === 'alive') {
        showVictoryScreen();
      }
    }
  }

  function updateBots(dt) {
    var P = GAME.player;
    var playerAlive = P && P.state === 'alive';

    for (var i = 0; i < royaleBots.length; i++) {
      var bot = royaleBots[i];
      if (bot.dead) {
        bot.deathT += dt;
        if (bot.deathT > 6.0 && bot.group.parent) {
          bot.group.parent.remove(bot.group);
        }
        continue;
      }

      // 1. Gas Zone Avoidance & Damage
      var distToZoneCenter = Math.hypot(bot.pos.x - zone.cx, bot.pos.z - zone.cz);
      var inGas = distToZoneCenter > zone.radius;
      if (inGas) {
        damageBot(bot, 10 * dt, 'Gas Radiasi');
        if (bot.dead) continue;
      }

      // 2. Target Selection (Player or rival bot)
      var target = null;
      var targetDist = 999;

      if (playerAlive) {
        var dp = Math.hypot(P.pos.x - bot.pos.x, P.pos.z - bot.pos.z);
        if (dp < 34) {
          target = P;
          targetDist = dp;
        }
      }

      // If player not near, find nearest rival bot
      if (!target) {
        for (var j = 0; j < royaleBots.length; j++) {
          if (i === j) continue;
          var other = royaleBots[j];
          if (other.dead) continue;
          var db = Math.hypot(other.pos.x - bot.pos.x, other.pos.z - bot.pos.z);
          if (db < 28 && db < targetDist) {
            target = other;
            targetDist = db;
          }
        }
      }

      // 3. Movement AI
      if (inGas || distToZoneCenter > zone.radius * 0.72) {
        // Flee gas towards zone center
        var safeAngle = Math.atan2(zone.cx - bot.pos.x, zone.cz - bot.pos.z);
        bot.heading = safeAngle;
        bot.pos.x += Math.sin(bot.heading) * bot.speed * dt;
        bot.pos.z += Math.cos(bot.heading) * bot.speed * dt;
        bot.walkCycle += dt * 8;
      } else if (target) {
        // Turn towards target
        var tx = target === P ? P.pos.x : target.pos.x;
        var tz = target === P ? P.pos.z : target.pos.z;
        var aimAngle = Math.atan2(tx - bot.pos.x, tz - bot.pos.z);
        bot.heading = aimAngle;

        if (targetDist > 12) {
          // Approach
          bot.pos.x += Math.sin(bot.heading) * (bot.speed * 0.85) * dt;
          bot.pos.z += Math.cos(bot.heading) * (bot.speed * 0.85) * dt;
          bot.walkCycle += dt * 7;
        } else {
          // Strafe in combat
          var strafeSpd = Math.sin(Date.now() * 0.003 + i) * 1.5;
          bot.pos.x += Math.cos(bot.heading) * strafeSpd * dt;
          bot.pos.z -= Math.sin(bot.heading) * strafeSpd * dt;
          bot.walkCycle += dt * 4;
        }
      } else {
        // Roaming
        bot.targetChangeT -= dt;
        if (bot.targetChangeT <= 0) {
          bot.targetChangeT = 3 + Math.random() * 4;
          bot.heading += (Math.random() - 0.5) * 1.8;
        }
        bot.pos.x += Math.sin(bot.heading) * (bot.speed * 0.6) * dt;
        bot.pos.z += Math.cos(bot.heading) * (bot.speed * 0.6) * dt;
        bot.walkCycle += dt * 5;
      }

      // 4. Ground Clamping & Obstacle Collision
      if (GAME.resolveCircle) GAME.resolveCircle(bot.pos.x, bot.pos.z, 0.45, bot.pos.y, bot.pos);
      var gy = GAME.city ? GAME.city.surfaceY(bot.pos.x, bot.pos.z, bot.pos.y) : 1;
      bot.pos.y = gy;
      bot.group.position.set(bot.pos.x, bot.pos.y, bot.pos.z);
      bot.group.rotation.y = bot.heading;

      // 5. Joint Animations
      var joints = bot.pedMesh && bot.pedMesh.userData && bot.pedMesh.userData.joints;
      if (joints) {
        joints.legL.rotation.x = Math.sin(bot.walkCycle) * 0.55;
        joints.legR.rotation.x = -Math.sin(bot.walkCycle) * 0.55;
        joints.armL.rotation.x = -Math.sin(bot.walkCycle) * 0.45;
        if (target && targetDist < 30) {
          joints.armR.rotation.x = -1.50; // Aiming weapon
        } else {
          joints.armR.rotation.x = Math.sin(bot.walkCycle) * 0.45;
        }
      }

      // 6. Combat Shooting
      if (target && targetDist < 30) {
        bot.cooldown -= dt;
        if (bot.cooldown <= 0) {
          bot.cooldown = 1.3 + Math.random() * 1.2;
          var tx2 = target === P ? P.pos.x : target.pos.x;
          var ty2 = target === P ? P.pos.y : target.pos.y;
          var tz2 = target === P ? P.pos.z : target.pos.z;

          // Sound & Visuals
          if (GAME.audio && GAME.audio.gunshot) GAME.audio.gunshot(bot.weapon, bot.pos.x, bot.pos.z);
          if (GAME.fx && GAME.fx.tracer) GAME.fx.tracer(bot.pos.x, bot.pos.y + 1.2, bot.pos.z, tx2, ty2 + 1.1, tz2);
          if (GAME.fx && GAME.fx.flash) GAME.fx.flash(bot.pos.x, bot.pos.y + 1.2, bot.pos.z, 0.5);

          // Hit resolution
          if (target === P) {
            if (Math.random() < 0.32) {
              var dmg = (bot.weapon === 'sniper' ? 32 : (bot.weapon === 'shotgun' ? 24 : 14));
              if (GAME.playerDamage) GAME.playerDamage(dmg, 'bullet', bot.pos.x, bot.pos.z);
              if (GAME.fx && GAME.fx.spawn) GAME.fx.spawn(P.pos.x, P.pos.y + 1.0, P.pos.z, { count: 5, color: 0xcc1111, spread: 1.2 });
              if (P.health <= 0) showEliminatedScreen(bot.name);
            }
          } else {
            if (Math.random() < 0.45) {
              var botDmg = 20 + Math.floor(Math.random() * 15);
              damageBot(target, botDmg, bot.name);
            }
          }
        }
      }
    }
  }

  // =============================================================
  // 4. LOBBY MATCHMAKING SCREEN & CINEMATIC 3D CHARACTER VIEW
  // =============================================================
  function createLobbyUI() {
    if (document.getElementById('royale-lobby-screen')) return;
    var el = document.createElement('div');
    el.id = 'royale-lobby-screen';
    el.style.cssText = 'position:fixed; inset:0; z-index:70; display:none; flex-direction:column; align-items:center; justify-content:space-between;' +
      'background:linear-gradient(to bottom, rgba(16,10,34,0.78) 0%, rgba(6,3,14,0.3) 50%, rgba(6,3,14,0.85) 100%); color:#fff; font-family:"Segoe UI", sans-serif; padding:24px 20px; box-sizing:border-box; pointer-events:none;';

    var html = '' +
      // TOP BAR
      '<div style="text-align:center; pointer-events:auto;">' +
      '  <div style="font-size:12px; font-weight:900; letter-spacing:4px; color:#00e5ff; margin-bottom:4px;">TACTICAL MULTIPLAYER ARENA</div>' +
      '  <div style="font-size:32px; font-weight:900; letter-spacing:2px; color:#ff1744; text-shadow:0 0 20px rgba(255,23,68,0.8);">⚔️ WAGIR ROYALE — LOBBY ROOM</div>' +
      '  <div style="font-size:13px; color:#cfd8dc;">Pilih arena pertempuran, kumpulkan pemain, dan bersiap terjun! <span style="color:#00e5ff;">(🎮 D-Pad / ← → : Ganti Map | [A] / Enter: Start | [B] / Esc: Keluar)</span></div>' +
      '</div>' +

      // MAP SELECTOR CARDS (FLOATING)
      '<div style="width:100%; max-width:860px; pointer-events:auto;">' +
      '  <div style="font-size:12px; font-weight:800; color:#ffd700; letter-spacing:1px; margin-bottom:8px; text-shadow:0 2px 4px #000;">PILIHAN ARENA MAP:</div>' +
      '  <div id="rl-map-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(250px, 1fr)); gap:12px;"></div>' +
      '</div>' +

      // BOTTOM BAR: PLAYERS & ACTION BUTTONS
      '<div style="width:100%; max-width:860px; pointer-events:auto; display:flex; flex-direction:column; gap:12px;">' +
      '  <div style="background:rgba(0,0,0,0.65); border:1px solid rgba(0,229,255,0.35); border-radius:8px; padding:10px 16px; backdrop-filter:blur(6px);">' +
      '    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
      '      <div style="font-size:13px; font-weight:800; color:#00e5ff;">👤 DAFTAR PEMAIN DI ROOM:</div>' +
      '      <div id="rl-timer-badge" style="font-size:13px; font-weight:900; color:#ffd700; background:rgba(255,215,0,0.15); border:1px solid #ffd700; border-radius:4px; padding:2px 8px;">⏱️ AUTO-START: 15s</div>' +
      '    </div>' +
      '    <div id="rl-player-list" style="display:flex; flex-wrap:wrap; gap:8px; min-height:36px;"></div>' +
      '  </div>' +

      '  <div style="display:flex; gap:16px; align-items:center; justify-content:center;">' +
      '    <button id="btn-rl-start" style="background:linear-gradient(135deg, #00e676, #00b0ff); border:none; border-radius:6px; color:#000; font-size:16px; font-weight:900; letter-spacing:1px; padding:12px 38px; cursor:pointer; box-shadow:0 0 25px rgba(0,230,118,0.6);">🚀 TERJUN SEKARANG (START MATCH) [Enter / A]</button>' +
      '    <button id="btn-rl-exit" style="background:rgba(255,255,255,0.12); border:1px solid rgba(255,255,255,0.3); border-radius:6px; color:#fff; font-size:14px; font-weight:800; padding:12px 24px; cursor:pointer;">❌ KELUAR [Esc / B]</button>' +
      '  </div>' +
      '</div>';

    el.innerHTML = html;
    document.body.appendChild(el);
    lobbyUI = el;

    document.getElementById('btn-rl-start').addEventListener('click', function () {
      if (GAME.enterFullscreen) GAME.enterFullscreen(true);
      launchMatch();
    });

    document.getElementById('btn-rl-exit').addEventListener('click', function () {
      exitRoyaleToMainMenu();
    });
  }

  function renderLobbyMaps() {
    var grid = document.getElementById('rl-map-grid');
    if (!grid) return;
    grid.innerHTML = '';

    Object.keys(ROYALE_MAPS).forEach(function (key) {
      var m = ROYALE_MAPS[key];
      var isSel = (key === currentMapId);
      var card = document.createElement('div');
      card.style.cssText = 'background:' + (isSel ? 'rgba(0, 229, 255, 0.25)' : 'rgba(10,5,24,0.65)') + ';' +
        'border:2px solid ' + (isSel ? '#00e5ff' : 'rgba(255,255,255,0.2)') + '; border-radius:8px; padding:12px; cursor:pointer;' +
        'transition:all 0.2s ease; box-shadow:' + (isSel ? '0 0 20px rgba(0,229,255,0.6)' : 'none') + '; backdrop-filter:blur(6px);';

      card.innerHTML = '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">' +
        '  <div style="font-weight:900; font-size:15px; color:' + (isSel ? '#00e5ff' : '#fff') + ';">' + m.name + '</div>' +
        '  <div style="font-size:10px; font-weight:900; color:#ffd700; background:rgba(255,215,0,0.15); padding:2px 6px; border-radius:4px;">' + m.badge + '</div>' +
        '</div>' +
        '<div style="font-size:12px; color:#b0bec5; line-height:1.4;">' + m.desc + '</div>';

      card.addEventListener('click', function () {
        currentMapId = key;
        renderLobbyMaps();
        if (GAME.scene && ROYALE_MAPS[key].build) ROYALE_MAPS[key].build(GAME.scene);
        syncPlayerToLobby();
        if (GAME.multiplayer && GAME.multiplayer.sendRoyaleMap) {
          GAME.multiplayer.sendRoyaleMap(key);
        }
      });
      grid.appendChild(card);
    });
  }

  function cycleMap(dir) {
    var keys = Object.keys(ROYALE_MAPS);
    if (!keys.length) return;
    var idx = keys.indexOf(currentMapId);
    if (idx === -1) idx = 0;
    idx = (idx + dir + keys.length) % keys.length;
    currentMapId = keys[idx];
    renderLobbyMaps();
    if (GAME.scene && ROYALE_MAPS[currentMapId].build) ROYALE_MAPS[currentMapId].build(GAME.scene);
    syncPlayerToLobby();
    if (GAME.multiplayer && GAME.multiplayer.sendRoyaleMap) {
      GAME.multiplayer.sendRoyaleMap(currentMapId);
    }
    if (GAME.haptics && GAME.haptics.knock) GAME.haptics.knock(0.3);
  }

  window.addEventListener('keydown', function (e) {
    if (!active || state !== 'lobby') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      cycleMap(-1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      cycleMap(1);
    } else if (e.code === 'Enter' || e.code === 'Space') {
      if (GAME.enterFullscreen) GAME.enterFullscreen(true);
      launchMatch();
    } else if (e.code === 'Escape') {
      exitRoyaleToMainMenu();
    }
  });

  function renderLobbyPlayers() {
    var list = document.getElementById('rl-player-list');
    if (!list) return;
    list.innerHTML = '';

    var myName = localStorage.getItem('hap_gta_name') || 'Kurir HAP';
    var all = [{ name: myName + ' [KAMU]', host: true }];
    lobbyPlayers.forEach(function (p) {
      all.push({ name: p.name || 'Pemain Online', host: false });
    });

    all.forEach(function (p) {
      var badge = document.createElement('div');
      badge.style.cssText = 'background:rgba(255,255,255,0.12); border:1px solid ' + (p.host ? '#00e676' : '#00e5ff') + ';' +
        'border-radius:4px; padding:4px 10px; font-size:12px; font-weight:800; color:' + (p.host ? '#00e676' : '#fff') + ';';
      badge.textContent = (p.host ? '👑 ' : '🪖 ') + p.name;
      list.appendChild(badge);
    });
  }

  function syncPlayerToLobby() {
    var map = ROYALE_MAPS[currentMapId];
    var P = GAME.player;
    if (P && P.mesh && map) {
      P.mesh.visible = true;
      var gy = (GAME.city ? GAME.city.surfaceY(map.center.x, map.center.z) : map.center.y) || 1;
      P.pos.set(map.center.x, gy, map.center.z);
      P.mesh.position.set(P.pos.x, P.pos.y, P.pos.z);
      P.mesh.rotation.set(0, 0, 0);
      var j = P.mesh.userData.joints;
      if (j) {
        j.armL.rotation.set(0, 0, 0);
        j.armR.rotation.set(0, 0, 0);
        j.legL.rotation.set(0, 0, 0);
        j.legR.rotation.set(0, 0, 0);
      }
    }
  }

  function updateLobbyCam(dt) {
    orbitAngle += dt * 0.28;
    var map = ROYALE_MAPS[currentMapId];
    if (!map || !GAME.cameraObj) return;

    var P = GAME.player;
    if (P && P.mesh) {
      P.mesh.visible = true;
      var gy = (GAME.city ? GAME.city.surfaceY(map.center.x, map.center.z) : map.center.y) || 1;
      P.pos.set(map.center.x, gy, map.center.z);
      P.mesh.position.set(P.pos.x, P.pos.y, P.pos.z);
      P.mesh.rotation.set(0, orbitAngle + Math.PI * 0.85, 0);

      var dist = 3.6;
      var camX = P.pos.x + Math.sin(orbitAngle) * dist;
      var camZ = P.pos.z + Math.cos(orbitAngle) * dist;
      var camY = P.pos.y + 1.55;

      GAME.cameraObj.position.set(camX, camY, camZ);
      GAME.cameraObj.lookAt(P.pos.x, P.pos.y + 1.15, P.pos.z);
    }
  }

  function purgeAmbientWorld() {
    if (GAME.world) {
      if (GAME.world.peds) {
        for (var pi = GAME.world.peds.length - 1; pi >= 0; pi--) {
          var p = GAME.world.peds[pi];
          if (p && p.mesh && GAME.scene) GAME.scene.remove(p.mesh);
        }
        GAME.world.peds.length = 0;
      }
      if (GAME.world.cars) {
        for (var ci = GAME.world.cars.length - 1; ci >= 0; ci--) {
          var c = GAME.world.cars[ci];
          if (c && (!GAME.player || c !== GAME.player.car)) {
            if (c.mesh && GAME.scene) GAME.scene.remove(c.mesh);
            GAME.world.cars.splice(ci, 1);
          }
        }
      }
    }
    if (GAME.police && GAME.police.clearWanted) {
      GAME.police.clearWanted();
    }
    if (GAME.hud && GAME.hud.wantedChanged) {
      GAME.hud.wantedChanged(0);
    }
    var wsEl = document.getElementById('wanted-stars');
    if (wsEl) wsEl.style.display = 'none';
  }

  function openLobby() {
    active = true;
    if (GAME.enterFullscreen) GAME.enterFullscreen(true);
    purgeAmbientWorld();
    createLobbyUI();
    state = 'lobby';
    lobbyUI.style.display = 'flex';
    renderLobbyMaps();
    renderLobbyPlayers();

    if (GAME.releasePointer) GAME.releasePointer();

    if (GAME.scene && ROYALE_MAPS[currentMapId]) {
      ROYALE_MAPS[currentMapId].build(GAME.scene);
    }
    syncPlayerToLobby();

    if (GAME.multiplayer && GAME.multiplayer.sendRoyaleJoin) {
      GAME.multiplayer.sendRoyaleJoin();
    }

    // Auto-Start Timer
    lobbyTimer = 15;
    if (lobbyInterval) clearInterval(lobbyInterval);
    lobbyInterval = setInterval(function () {
      lobbyTimer--;
      var badge = document.getElementById('rl-timer-badge');
      if (badge) badge.textContent = '⏱️ AUTO-START: ' + lobbyTimer + 's';
      if (lobbyTimer <= 0) {
        clearInterval(lobbyInterval);
        launchMatch();
      }
    }, 1000);
  }

  function closeLobby() {
    if (lobbyInterval) clearInterval(lobbyInterval);
    if (lobbyUI) lobbyUI.style.display = 'none';
  }

  function launchMatch() {
    if (GAME.enterFullscreen) GAME.enterFullscreen(true);
    closeLobby();
    purgeAmbientWorld();
    if (GAME.multiplayer && GAME.multiplayer.sendRoyaleStart) {
      GAME.multiplayer.sendRoyaleStart(currentMapId);
    }
    startRoyale(currentMapId);
  }

  // =============================================================
  // 5. SKYDIVING (FREEFALL BELLY-TO-EARTH) & PARACHUTE GLIDE
  // =============================================================
  function createSkydiveHUD() {
    if (document.getElementById('skydive-hud-overlay')) return;
    var el = document.createElement('div');
    el.id = 'skydive-hud-overlay';
    el.style.cssText = 'position:fixed; inset:0; pointer-events:none; z-index:55; display:none; font-family:"Segoe UI", sans-serif;';

    el.innerHTML = '' +
      // Top Center Banner
      '<div id="sd-top-banner" style="position:absolute; top:24px; left:50%; transform:translateX(-50%); background:rgba(10,5,20,0.85); border:2px solid #00e5ff; border-radius:8px; padding:10px 28px; text-align:center; box-shadow:0 0 25px rgba(0,229,255,0.4);">' +
      '  <div style="font-size:12px; font-weight:900; letter-spacing:3px; color:#ffd700;">WAGIR AIR COMMAND</div>' +
      '  <div id="sd-title" style="font-size:22px; font-weight:900; color:#fff; letter-spacing:1px; text-shadow:0 0 10px #00e5ff;">🦅 TERJUN BEBAS KE ARENA!</div>' +
      '</div>' +

      // Right Altimeter Bar
      '<div style="position:absolute; right:32px; top:50%; transform:translateY(-50%); width:65px; height:320px; background:rgba(0,0,0,0.6); border:2px solid #00e5ff; border-radius:8px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; padding:10px 0; box-shadow:0 0 15px rgba(0,229,255,0.3);">' +
      '  <div style="font-size:10px; font-weight:900; color:#00e5ff;">ALT (M)</div>' +
      '  <div style="width:10px; flex:1; background:linear-gradient(to top, #ff1744 0%, #ffd700 30%, #00e676 60%, #00e5ff 100%); border-radius:4px; margin:8px 0; position:relative;">' +
      '    <div id="sd-alt-needle" style="position:absolute; left:-18px; width:46px; height:4px; background:#fff; box-shadow:0 0 8px #fff; border-radius:2px; top:0%;"></div>' +
      '  </div>' +
      '  <div id="sd-alt-num" style="font-size:15px; font-weight:900; color:#ffd700;">95m</div>' +
      '</div>' +

      // Bottom Speedometer & Action Prompt
      '<div style="position:absolute; bottom:40px; left:50%; transform:translateX(-50%); display:flex; flex-direction:column; align-items:center; gap:10px;">' +
      '  <div id="sd-speed-num" style="font-size:16px; font-weight:900; color:#00e5ff; background:rgba(0,0,0,0.65); border:1px solid #00e5ff; border-radius:20px; padding:4px 18px; box-shadow:0 0 10px rgba(0,229,255,0.3);">⚡ SPEED: 210 KM/H</div>' +
      '  <button id="btn-sd-open-chute" style="pointer-events:auto; background:linear-gradient(135deg, #ff1744, #ff5252); border:2px solid #fff; border-radius:30px; color:#fff; font-size:18px; font-weight:900; letter-spacing:2px; padding:12px 36px; cursor:pointer; box-shadow:0 0 25px rgba(255,23,68,0.8); animation:pulse 1.2s infinite;">[SPACE / KLIK] BUKA PARASUT</button>' +
      '</div>';

    document.body.appendChild(el);
    skydiveHUD = el;

    document.getElementById('btn-sd-open-chute').addEventListener('click', function (e) {
      e.stopPropagation();
      e.preventDefault();
      deployParachute();
    });
  }

  function deployParachute() {
    if (state !== 'skydive') return;
    state = 'parachute';

    var P = GAME.player;
    if (P) {
      P.skydiving = false;
      P.parachuting = true;
      P.mesh.rotation.set(0, P.heading, 0);
      if (GAME.aircraft && GAME.aircraft.startParachute) {
        GAME.aircraft.startParachute(P.pos.x, P.pos.y, P.pos.z, P.heading);
      }
    }

    var btn = document.getElementById('btn-sd-open-chute');
    if (btn) btn.style.display = 'none';

    var title = document.getElementById('sd-title');
    if (title) title.textContent = '🪂 PARASUT TERBUKA — KENDALIKAN WASD KE SASARAN';

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🪂 Parasut terbuka! Arahkan ke atap/tanha dengan WASD!', 3.5);
    }
  }

  function updateSkydive(dt) {
    var P = GAME.player;
    if (!P || !P.mesh) return;

    var map = ROYALE_MAPS[currentMapId];
    var gy = GAME.city ? GAME.city.surfaceY(P.pos.x, P.pos.z, P.pos.y) : 1;

    P.mesh.visible = true;

    // -----------------------------------------------------------
    // STATE: SKYDIVE (Freefall Belly-to-Earth Menukik)
    // -----------------------------------------------------------
    if (state === 'skydive') {
      var diving = GAME.key('KeyW');
      var flaring = GAME.key('KeyS');
      var bankL = GAME.key('KeyA');
      var bankR = GAME.key('KeyD');

      if (GAME.input.mouseDX) {
        P.heading -= GAME.input.mouseDX * 0.0035;
        GAME.input.mouseDX = 0;
      }
      if (bankL) P.heading += dt * 1.8;
      if (bankR) P.heading -= dt * 1.8;

      var targetVy = diving ? -36 : (flaring ? -18 : -25);
      var targetSpeed = diving ? 34 : (flaring ? 14 : 24);
      skydiveVy += (targetVy - skydiveVy) * dt * 4.0;
      skydiveSpeed += (targetSpeed - skydiveSpeed) * dt * 4.0;

      P.pos.y += skydiveVy * dt;
      P.pos.x += Math.sin(P.heading) * skydiveSpeed * dt;
      P.pos.z += Math.cos(P.heading) * skydiveSpeed * dt;

      P.mesh.position.set(P.pos.x, P.pos.y, P.pos.z);
      var pitchLean = diving ? -1.35 : (flaring ? -0.75 : -1.05);
      var rollLean = bankL ? 0.35 : (bankR ? -0.35 : 0);
      P.mesh.rotation.set(pitchLean, P.heading, rollLean);

      var j = P.mesh.userData.joints;
      if (j) {
        j.armL.rotation.set(-1.4, 0, -1.2);
        j.armR.rotation.set(-1.4, 0, 1.2);
        j.legL.rotation.set(-1.2, 0, -0.4);
        j.legR.rotation.set(-1.2, 0, 0.4);
        j.torso.rotation.set(0, 0, 0);
      }

      // Camera third-person setting
      if (GAME.cam) {
        GAME.cam.yaw = P.heading;
        GAME.cam.pitch = 0.32;
        GAME.cam.dist = 5.2;
      }

      if (GAME.keyPressed('Space') || GAME.keyPressed('KeyF') || GAME.keyPressed('ShiftLeft')) {
        deployParachute();
      }

      var altFromGround = P.pos.y - gy;
      if (altFromGround <= 42 && !isAutoDeploying) {
        isAutoDeploying = true;
        deployParachute();
      }

      updateSkydiveHUD(altFromGround, Math.abs(skydiveVy) * 3.6);
      return;
    }

    // -----------------------------------------------------------
    // STATE: PARACHUTE (Gliding Down to Ground)
    // -----------------------------------------------------------
    if (state === 'parachute') {
      var alt = P.pos.y - gy;
      updateSkydiveHUD(alt, 18);

      if (!P.parachuting || alt <= 0.2) {
        onPlayerTouchdown();
      }
    }
  }

  function updateSkydiveHUD(alt, speedKmH) {
    var altNeedle = document.getElementById('sd-alt-needle');
    var altNum = document.getElementById('sd-alt-num');
    var spdNum = document.getElementById('sd-speed-num');

    var map = ROYALE_MAPS[currentMapId];
    var maxAlt = (map && map.dropAltitude) ? map.dropAltitude : 95;
    var pct = Math.max(0, Math.min(100, (1 - (alt / maxAlt)) * 100));

    if (altNeedle) altNeedle.style.top = pct + '%';
    if (altNum) altNum.textContent = Math.max(0, Math.round(alt)) + 'm';
    if (spdNum) spdNum.textContent = '⚡ SPEED: ' + Math.round(speedKmH) + ' KM/H';
  }

  function onPlayerTouchdown() {
    state = 'combat';
    if (skydiveHUD) skydiveHUD.style.display = 'none';

    var P = GAME.player;
    if (P) {
      P.parachuting = false;
      var gy = GAME.city ? GAME.city.surfaceY(P.pos.x, P.pos.z, P.pos.y) : 1;
      P.pos.y = gy;
      P.velY = 0;
      P.mesh.rotation.set(0, P.heading, 0);
      var j = P.mesh.userData.joints;
      if (j) {
        j.armL.rotation.set(0, 0, 0);
        j.armR.rotation.set(0, 0, 0);
        j.legL.rotation.set(0, 0, 0);
        j.legR.rotation.set(0, 0, 0);
      }
    }

    createRoyaleHud();
    if (GAME.haptics && GAME.haptics.chuteLand) GAME.haptics.chuteLand();
    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🔥 TOUCHDOWN! Cari senjata di kotak loot & amankan diri dari zona gas!', 5.0);
    }
  }

  // =============================================================
  // 6. ROYALE COMBAT HUD & VICTORY SCREEN
  // =============================================================
  var royaleHud = null;
  function createRoyaleHud() {
    if (document.getElementById('royale-hud-overlay')) return;
    var div = document.createElement('div');
    div.id = 'royale-hud-overlay';
    div.style.cssText = 'position:fixed; top:16px; left:50%; transform:translateX(-50%); z-index:45; display:flex; gap:16px;' +
      'background:rgba(12, 6, 24, 0.88); border:2px solid #00e5ff; border-radius:10px; padding:8px 20px;' +
      'box-shadow:0 0 20px rgba(0, 229, 255, 0.4); font-family:"Segoe UI", sans-serif; pointer-events:none;';

    div.innerHTML = '<div style="color:#00e5ff; font-weight:900; font-size:16px; letter-spacing:1px;" id="rh-alive">👤 HIDUP: 10</div>' +
      '<div style="color:#ff1744; font-weight:900; font-size:16px; letter-spacing:1px;" id="rh-kills">💀 ELIMINASI: 0</div>' +
      '<div style="color:#ffd700; font-weight:900; font-size:16px; letter-spacing:1px;" id="rh-zone">☣️ ZONA: 35s</div>';

    document.body.appendChild(div);
    royaleHud = div;
  }

  function updateRoyaleHud() {
    if (!royaleHud) return;
    var alEl = document.getElementById('rh-alive');
    var klEl = document.getElementById('rh-kills');
    var znEl = document.getElementById('rh-zone');
    if (alEl) alEl.textContent = '👤 HIDUP: ' + alivePlayersCount;
    if (klEl) klEl.textContent = '💀 ELIMINASI: ' + killsCount;
    if (znEl) znEl.textContent = '☣️ FASE ' + zone.phase + ': ' + Math.ceil(Math.max(0, zone.phaseTimer)) + 's';
  }

  function cleanRoyaleMatch() {
    var vic = document.getElementById('royale-victory-overlay');
    if (vic) vic.remove();
    var elim = document.getElementById('royale-eliminated-overlay');
    if (elim) elim.remove();
    var hud = document.getElementById('royale-hud-overlay');
    if (hud) hud.remove();
    var sd = document.getElementById('skydive-hud-overlay');
    if (sd) sd.remove();
    royaleHud = null;
    skydiveHUD = null;

    if (GAME.scene) {
      if (arenaGroup) { GAME.scene.remove(arenaGroup); arenaGroup = null; }
      if (lootGroup) { GAME.scene.remove(lootGroup); lootGroup = null; }
      if (zone.mesh) { GAME.scene.remove(zone.mesh); zone.mesh = null; }
      royaleBots.forEach(function (bot) {
        if (bot.group && GAME.scene) GAME.scene.remove(bot.group);
      });
    }
    royaleBots = [];
    lootList = [];
  }

  function exitRoyaleToMainMenu() {
    cleanRoyaleMatch();
    closeLobby();
    active = false;
    state = 'idle';
    document.body.classList.remove('mode-royale');

    var P = GAME.player;
    if (P) {
      P.state = 'alive';
      P.health = 100;
      P.armor = 0;
      P.currentWeapon = 'fist';
      P.parachuting = false;
      if (P.mesh) {
        P.mesh.visible = true;
        P.mesh.rotation.set(0, 0, 0);
      }
    }

    if (GAME.settings) {
      GAME.settings.maxTraffic = 18;
      GAME.settings.maxPeds = 20;
    }
    if (GAME.police) {
      GAME.police.disabled = false;
      GAME.police.clearWanted();
    }

    if (GAME.hud && GAME.hud.showTitle) {
      GAME.hud.showTitle();
    } else {
      location.href = location.pathname;
    }
  }

  function showVictoryScreen() {
    if (state === 'ended') return;
    state = 'ended';
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');

    var prev = document.getElementById('royale-victory-overlay');
    if (prev) prev.remove();

    var o = document.createElement('div');
    o.id = 'royale-victory-overlay';
    o.style.cssText = 'position:fixed; inset:0; z-index:100; display:flex; flex-direction:column; align-items:center; justify-content:center;' +
      'background:rgba(8, 4, 18, 0.94); color:#fff; font-family:"Segoe UI", sans-serif; text-align:center; padding:20px;';

    o.innerHTML = '<div style="font-size:18px; font-weight:900; letter-spacing:4px; color:#ffd700; margin-bottom:8px;">🏆 #1 / 10</div>' +
      '<div style="font-size:38px; font-weight:900; letter-spacing:2px; color:#ff3d71; text-shadow:0 0 25px rgba(255,61,113,0.8); margin-bottom:12px;">WINNER WINNER HAP PIZZA DINNER!</div>' +
      '<div style="font-size:18px; color:#00e5ff; margin-bottom:24px;">JUARA BERTAHAN WAGIR ROYALE! Total Eliminasi: ' + killsCount + '</div>' +
      '<div style="display:flex; gap:16px;">' +
      '  <button id="btn-royale-again" style="background:#00e676; border:none; border-radius:6px; color:#000; font-size:16px; font-weight:900; padding:12px 28px; cursor:pointer; letter-spacing:1px; box-shadow:0 0 15px rgba(0,230,118,0.6);">🔁 MAIN LAGI</button>' +
      '  <button id="btn-royale-return" style="background:#ff3d71; border:none; border-radius:6px; color:#fff; font-size:16px; font-weight:900; padding:12px 28px; cursor:pointer; letter-spacing:1px; box-shadow:0 0 15px rgba(255,61,113,0.6);">🏠 KEMBALI KE MENU</button>' +
      '</div>';

    document.body.appendChild(o);
    document.getElementById('btn-royale-again').addEventListener('click', function () {
      cleanRoyaleMatch();
      startRoyale(currentMapId);
    });
    document.getElementById('btn-royale-return').addEventListener('click', function () {
      exitRoyaleToMainMenu();
    });
  }

  function showEliminatedScreen(cause) {
    if (state === 'ended') return;
    state = 'ended';
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('fail');

    var prev = document.getElementById('royale-eliminated-overlay');
    if (prev) prev.remove();

    var o = document.createElement('div');
    o.id = 'royale-eliminated-overlay';
    o.style.cssText = 'position:fixed; inset:0; z-index:100; display:flex; flex-direction:column; align-items:center; justify-content:center;' +
      'background:rgba(12, 4, 8, 0.95); color:#fff; font-family:"Segoe UI", sans-serif; text-align:center; padding:20px;';

    var rank = alivePlayersCount > 0 ? alivePlayersCount : 1;
    var killer = cause || 'Musuh Wagir';

    o.innerHTML = '<div style="font-size:18px; font-weight:900; letter-spacing:4px; color:#ff1744; margin-bottom:8px;">☠️ TERELIMINASI</div>' +
      '<div style="font-size:36px; font-weight:900; letter-spacing:2px; color:#fff; text-shadow:0 0 25px rgba(255,23,68,0.8); margin-bottom:12px;">PERINGKAT #' + rank + '</div>' +
      '<div style="font-size:16px; color:#b0bec5; margin-bottom:8px;">Penyebab: <span style="color:#ff5252; font-weight:bold;">' + killer + '</span></div>' +
      '<div style="font-size:18px; color:#00e5ff; margin-bottom:24px;">Total Eliminasi Kamu: ' + killsCount + '</div>' +
      '<div style="display:flex; gap:16px;">' +
      '  <button id="btn-elim-again" style="background:#00e676; border:none; border-radius:6px; color:#000; font-size:16px; font-weight:900; padding:12px 28px; cursor:pointer; letter-spacing:1px; box-shadow:0 0 15px rgba(0,230,118,0.6);">🔁 MAIN LAGI</button>' +
      '  <button id="btn-elim-return" style="background:#ff3d71; border:none; border-radius:6px; color:#fff; font-size:16px; font-weight:900; padding:12px 28px; cursor:pointer; letter-spacing:1px; box-shadow:0 0 15px rgba(255,61,113,0.6);">🏠 KEMBALI KE MENU</button>' +
      '</div>';

    document.body.appendChild(o);
    document.getElementById('btn-elim-again').addEventListener('click', function () {
      cleanRoyaleMatch();
      startRoyale(currentMapId);
    });
    document.getElementById('btn-elim-return').addEventListener('click', function () {
      exitRoyaleToMainMenu();
    });
  }

  // =============================================================
  // 7. START MATCH / INITIALIZATION
  // =============================================================
  function startRoyale(mapId) {
    cleanRoyaleMatch();
    active = true;
    currentMapId = mapId || 'containers';
    var map = ROYALE_MAPS[currentMapId];

    // Reset Gas Zone
    zone.cx = map.center.x;
    zone.cz = map.center.z;
    zone.targetCx = map.center.x;
    zone.targetCz = map.center.z;
    zone.radius = map.initRadius;
    zone.phase = 1;
    zone.phaseTimer = 35;

    // 1. Isolasi Total dari Story Mode
    purgeAmbientWorld();
    if (GAME.settings) {
      GAME.settings.maxTraffic = 0;
      GAME.settings.maxPeds = 0;
      GAME.settings.maxParked = 0;
      GAME.settings.maxBoats = 0;
    }
    if (GAME.police) {
      GAME.police.clearWanted();
      GAME.police.disabled = true;
    }
    if (GAME.missions && GAME.missions.active && GAME.missions.abandon) {
      try { GAME.missions.abandon(); } catch (e) {}
    }

    // 2. Bangun Arena, Visual Gas, Loot Caches & 3D Combat Bots
    if (GAME.scene) {
      map.build(GAME.scene);
      initZoneMesh(GAME.scene);
      spawnLootCrates(GAME.scene);
      spawnRoyaleBots(GAME.scene, map);
    }

    // 3. Setup Pemain di Ketinggian Terjun
    var P = GAME.player;
    if (P) {
      P.health = 100;
      P.armor = 0;
      P.currentWeapon = 'fist';
      P.inCar = false;
      P.mesh.visible = true;
      P.heading = Math.random() * Math.PI * 2;

      // Drop di ketinggian map
      var alt = map.dropAltitude || 95;
      var sx = map.center.x + (Math.random() - 0.5) * 35;
      var sz = map.center.z + (Math.random() - 0.5) * 35;
      P.pos.set(sx, alt, sz);
      P.mesh.position.set(P.pos.x, P.pos.y, P.pos.z);
      P.mesh.rotation.set(-1.05, P.heading, 0);

      if (GAME.cam) {
        GAME.cam.yaw = P.heading;
        GAME.cam.pitch = 0.32;
        GAME.cam.dist = 5.2;
      }
    }

    // 4. Buka Skydive HUD & Masuk Fase Terjun
    createSkydiveHUD();
    if (skydiveHUD) skydiveHUD.style.display = 'block';
    var btn = document.getElementById('btn-sd-open-chute');
    if (btn) btn.style.display = 'block';

    state = 'skydive';
    skydiveVy = -25;
    skydiveSpeed = 26;
    isAutoDeploying = false;
    killsCount = 0;
    alivePlayersCount = royaleBots.length + 1;

    if (GAME.regainPointer) GAME.regainPointer();
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
  }

  // =============================================================
  // 8. MAIN UPDATE TICK
  // =============================================================
  function update(dt) {
    if (!active || state === 'idle' || state === 'ended') return;

    if (state === 'lobby') {
      updateLobbyCam(dt);
      return;
    }

    if (state === 'skydive') {
      return; // Handled synchronously inside player.js with updateCamera
    }

    if (state === 'parachute') {
      var P = GAME.player;
      if (P) {
        var gy = GAME.city ? GAME.city.surfaceY(P.pos.x, P.pos.z, P.pos.y) : 1;
        var alt = P.pos.y - gy;
        updateSkydiveHUD(alt, 18);
        if (!P.parachuting || alt <= 0.2) {
          onPlayerTouchdown();
        }
      }
      return;
    }

    if (state === 'combat') {
      updateZone(dt);
      updateLoot(dt);
      updateBots(dt);
      updateRoyaleHud();

      if (GAME.player && GAME.player.state !== 'alive' && state !== 'ended') {
        showEliminatedScreen('Gugur di Medan Perang');
      }
    }
  }

  // =============================================================
  // 9. GLOBAL EXPORT
  // =============================================================
  window.GAME = window.GAME || {};
  GAME.royale = {
    isActive: function () { return active; },
    get active() { return active; },
    get state() { return state; },
    get currentMapId() { return currentMapId; },
    openLobby: openLobby,
    closeLobby: closeLobby,
    start: startRoyale,
    update: update,
    updateLobbyCam: updateLobbyCam,
    updateSkydive: updateSkydive,
    deployParachute: deployParachute,
    checkBulletHit: checkBulletHit,
    damageBot: damageBot,
    findNearestBot: findNearestBot,
    onPlayerEliminated: showEliminatedScreen,
    exitToMainMenu: exitRoyaleToMainMenu,
    cleanMatch: cleanRoyaleMatch,
    setLobbyPlayers: function (players) {
      lobbyPlayers = players || [];
      renderLobbyPlayers();
    },
    setMapFromRemote: function (mapId) {
      if (ROYALE_MAPS[mapId]) {
        currentMapId = mapId;
        renderLobbyMaps();
        if (GAME.scene && ROYALE_MAPS[mapId].build) ROYALE_MAPS[mapId].build(GAME.scene);
        syncPlayerToLobby();
      }
    },
    registerKill: function () {
      killsCount++;
      if (alivePlayersCount > 1) alivePlayersCount--;
      if (alivePlayersCount === 1) showVictoryScreen();
    }
  };

})();
