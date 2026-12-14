/**
 * HAP PIZZA - GTA Wagir City Multiplayer Client (Tahap 2: PvP & Co-Op Nebeng)
 * Fitur:
 * - Real-time WebSocket sync (20Hz)
 * - Linear Interpolation (Lerp) gerakan halus
 * - PvP Gunshot Raycast & Damage sync
 * - Kill Feed & Wasted Screen
 * - Car-to-Car Ramming & Crash physics
 * - Synchronized Horn & Pizza Chime (Telolet)
 * - Co-Op Nebeng / Boncengan Penumpang di Mobil/Motor Pemain Lain (Tekan E)
 * - Overhead Nametag & Floating Chat/Horn Bubbles
 */
GAME.multiplayer = (function () {
  var ws = null;
  var scene = null;
  var connected = false;
  var connecting = false;
  var myId = null;
  var myName = localStorage.getItem('hap_gta_name') || ('Kurir HAP #' + Math.floor(100 + Math.random() * 900));
  var remotePlayers = new Map(); // id -> RemotePlayer
  var lastSendT = 0;
  var SEND_INTERVAL = 0.05; // 20Hz
  var reconnectT = 0;
  var chatUI = null;
  var chatInput = null;
  var isChatting = false;
  var passengerOf = null; // id of remote driver if local player is riding passenger

  function RemotePlayer(id, data) {
    this.id = id;
    this.name = data.name || 'Kurir';
    this.x = data.x || 356;
    this.y = data.y || 1.7;
    this.z = data.z || 40;
    this.vx = data.vx || 0;
    this.vz = data.vz || 0;
    this.heading = data.heading || 0;
    this.targetX = this.x;
    this.targetY = this.y;
    this.targetZ = this.z;
    this.targetHeading = this.heading;
    this.inCar = !!data.inCar;
    this.car = data.car || null;
    this.anim = data.anim || 'idle';
    this.weapon = data.weapon || 'fist';
    this.hp = data.hp || 100;
    this.walkCycle = 0;
    this.bubbleText = '';
    this.bubbleT = 0;
    this.shootAnimT = 0;

    // 3D Visual Group
    this.group = new THREE.Group();
    this.pedMesh = null;
    this.carMesh = null;
    this.carType = null;
    this.nametag = null;
    this.currentWeaponMesh = null;
    this.currentWeaponName = null;

    this.initVisuals();
    if (this.weapon && this.weapon !== 'fist') {
      this.updateWeaponVisual(this.weapon);
    }
    scene.add(this.group);
  }

  RemotePlayer.prototype.triggerShootAnim = function () {
    this.shootAnimT = 0.22;
  };

  RemotePlayer.prototype.updateWeaponVisual = function (weaponName) {
    weaponName = weaponName || 'fist';
    if (this.currentWeaponName === weaponName && this.currentWeaponMesh) return;
    this.currentWeaponName = weaponName;

    var j = this.pedMesh && this.pedMesh.userData && this.pedMesh.userData.joints;
    if (!j || !j.armR) return;

    if (this.currentWeaponMesh) {
      j.armR.remove(this.currentWeaponMesh);
      this.currentWeaponMesh = null;
    }

    if (weaponName === 'fist') return;

    var g = new THREE.Group();
    var darkMat = sharedLambert(0x1a1a20);
    if (weaponName === 'carbine' || weaponName === 'shotgun' || weaponName === 'sniper') {
      var body = new THREE.Mesh(sharedBoxGeo(0.08, 0.72, 0.1), darkMat);
      body.position.set(0, -0.46, 0.08);
      g.add(body);
      var stock = new THREE.Mesh(sharedBoxGeo(0.07, 0.22, 0.12), sharedLambert(0x5a3c22));
      stock.position.set(0, -0.16, 0.02);
      g.add(stock);
    } else {
      var pistol = new THREE.Mesh(sharedBoxGeo(0.07, 0.26, 0.13), darkMat);
      pistol.position.set(0, -0.44, 0.05);
      g.add(pistol);
    }
    j.armR.add(g);
    this.currentWeaponMesh = g;
  };

  RemotePlayer.prototype.initVisuals = function () {
    try {
      this.pedMesh = buildPedMesh({
        look: {
          shirt: 0x8b1e2f, // Maroon HAP Pizza uniform
          pants: 0x1a1a24,
          skin: 0xd8a070,
          hair: 'short',
          hairCol: 0x221111
        },
        privateMats: true
      });
      this.group.add(this.pedMesh);
    } catch (e) {
      this.pedMesh = new THREE.Mesh(sharedBoxGeo(0.5, 1.8, 0.3), sharedLambert(0x8b1e2f));
      this.pedMesh.position.y = 0.9;
      this.group.add(this.pedMesh);
    }

    this.updateNametag();
  };

  RemotePlayer.prototype.showBubble = function (text, duration) {
    this.bubbleText = text;
    this.bubbleT = duration || 3.5;
    this.updateNametag();
  };

  RemotePlayer.prototype.updateNametag = function () {
    if (this.nametag) {
      this.group.remove(this.nametag);
      if (this.nametag.material && this.nametag.material.map) this.nametag.material.map.dispose();
      if (this.nametag.material) this.nametag.material.dispose();
      this.nametag = null;
    }

    var canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 72;
    var ctx = canvas.getContext('2d');

    // Draw speech/honk bubble or typing indicator
    if (this.bubbleText && this.bubbleT > 0) {
      ctx.fillStyle = '#ffe08a';
      if (ctx.roundRect) ctx.roundRect(10, 2, 236, 26, 6); else ctx.fillRect(10, 2, 236, 26);
      ctx.fill();
      ctx.font = 'bold 13px "Segoe UI", sans-serif';
      ctx.fillStyle = '#140800';
      ctx.textAlign = 'center';
      ctx.fillText(this.bubbleText, 128, 19);
    } else if (this.typing) {
      ctx.fillStyle = 'rgba(255, 79, 176, 0.9)';
      if (ctx.roundRect) ctx.roundRect(50, 4, 156, 23, 6); else ctx.fillRect(50, 4, 156, 23);
      ctx.fill();
      ctx.font = 'bold 12px "Segoe UI", sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      var dots = '.'.repeat((Math.floor(Date.now() / 350) % 3) + 1);
      ctx.fillText('💬 sedang mengetik' + dots, 128, 20);
    }

    // Background badge for name & HP
    ctx.fillStyle = 'rgba(12, 5, 24, 0.82)';
    if (ctx.roundRect) ctx.roundRect(8, 30, 240, 38, 6); else ctx.fillRect(8, 30, 240, 38);
    ctx.fill();
    ctx.strokeStyle = '#ffd700'; ctx.lineWidth = 2; ctx.stroke();

    // Player Nickname
    ctx.font = 'bold 16px "Segoe UI", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(this.name, 128, 48);

    // Mini Health Bar
    var hpRatio = Math.max(0, Math.min(1, this.hp / 100));
    ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.fillRect(28, 54, 200, 6);
    ctx.fillStyle = hpRatio > 0.5 ? '#00e676' : hpRatio > 0.25 ? '#ffb300' : '#ff1744';
    ctx.fillRect(28, 54, 200 * hpRatio, 6);

    var texture = new THREE.CanvasTexture(canvas);
    var mat = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true });
    this.nametag = new THREE.Sprite(mat);
    this.nametag.scale.set(3.4, 0.95, 1);
    this.nametag.position.y = this.inCar ? 2.5 : 2.2;
    this.group.add(this.nametag);
  };

  RemotePlayer.prototype.updateVehicleMesh = function () {
    if (!this.inCar || !this.car) {
      if (this.carMesh) {
        this.group.remove(this.carMesh);
        this.carMesh = null;
        this.carType = null;
      }
      if (this.pedMesh) this.pedMesh.visible = true;
      if (this.nametag) this.nametag.position.y = 2.2;
      return;
    }

    var type = this.car.type || 'sedan';
    var col = this.car.color || 0x8b1e2f;

    if (!this.carMesh || this.carType !== type) {
      if (this.carMesh) this.group.remove(this.carMesh);
      try {
        this.carMesh = buildCarMesh(type, col);
        this.carType = type;
        this.group.add(this.carMesh);
      } catch (e) {
        console.warn('[MP] Vehicle build fallback:', e);
      }
    }

    if (this.pedMesh) this.pedMesh.visible = false;
    if (this.nametag) this.nametag.position.y = 2.5;
  };

  RemotePlayer.prototype.update = function (dt) {
    // 1. Dead Reckoning extrapolation (ultra-smooth zero latency feel)
    if (Math.abs(this.vx) > 0.05 || Math.abs(this.vz) > 0.05) {
      this.targetX += this.vx * dt;
      this.targetZ += this.vz * dt;
    }

    // 2. Adaptive Lerp (prevents rubberbanding, smooth glide)
    var distTarget = Math.hypot(this.targetX - this.x, this.targetZ - this.z);
    var lerpFactor = distTarget > 4 ? 1 : Math.min(1, dt * 14);
    this.x += (this.targetX - this.x) * lerpFactor;
    this.y += (this.targetY - this.y) * lerpFactor;
    this.z += (this.targetZ - this.z) * lerpFactor;

    var diff = (this.targetHeading - this.heading + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    this.heading += diff * Math.min(1, dt * 16);

    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.heading;

    // Handle floating speech/honk bubble timer
    if (this.bubbleT > 0) {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) {
        this.bubbleText = '';
        this.updateNametag();
      }
    }

    if (this.shootAnimT > 0) {
      this.shootAnimT -= dt;
    }

    // 3. Realistic Joint Animations (Walking, Running, Aiming, Recoil)
    var j = this.pedMesh && this.pedMesh.userData && this.pedMesh.userData.joints;
    if (!this.inCar && j) {
      var isMoving = distTarget > 0.02 || Math.hypot(this.vx, this.vz) > 0.2;
      if (isMoving) {
        var spd = (this.anim === 'run') ? 14 : 9;
        this.walkCycle += dt * spd;
        var swing = Math.sin(this.walkCycle) * (this.anim === 'run' ? 0.72 : 0.42);
        if (j.legL) j.legL.rotation.x = swing;
        if (j.legR) j.legR.rotation.x = -swing;
        if (this.shootAnimT <= 0 && this.anim !== 'aim' && this.anim !== 'shoot') {
          if (j.armL) j.armL.rotation.x = -swing * 0.7;
          if (j.armR) j.armR.rotation.x = swing * 0.7;
        }
      } else {
        if (j.legL) j.legL.rotation.x *= 0.8;
        if (j.legR) j.legR.rotation.x *= 0.8;
        if (this.shootAnimT <= 0 && this.anim !== 'aim' && this.anim !== 'shoot') {
          if (j.armL) j.armL.rotation.x *= 0.8;
          if (j.armR) j.armR.rotation.x *= 0.8;
        }
      }

      // Aiming / Shooting pose
      if (this.shootAnimT > 0) {
        if (j.armR) {
          j.armR.rotation.x = -1.62; // recoil kick
          j.armR.rotation.y = 0.15;
        }
        if (j.armL) {
          j.armL.rotation.x = -1.25;
          j.armL.rotation.y = -0.3;
        }
      } else if (this.anim === 'aim' || this.anim === 'shoot') {
        if (j.armR) {
          j.armR.rotation.x = -1.5;
          j.armR.rotation.y = 0.15;
        }
        if (j.armL) {
          j.armL.rotation.x = -1.2;
          j.armL.rotation.y = -0.3;
        }
      } else {
        if (j.armR) j.armR.rotation.y *= 0.8;
        if (j.armL) j.armL.rotation.y *= 0.8;
      }
    }
  };

  RemotePlayer.prototype.destroy = function () {
    if (this.group && scene) scene.remove(this.group);
  };

  function init(sc) {
    scene = sc;
    createChatUI();
    connect();
  }

  function getWsUrl() {
    var proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    return proto + '//' + location.host + '/api/gta-ws';
  }

  function connect() {
    if (connected || connecting) return;
    connecting = true;
    var url = getWsUrl();
    try {
      ws = new WebSocket(url);
    } catch (e) {
      connecting = false;
      return;
    }

    ws.onopen = function () {
      connected = true;
      connecting = false;
      reconnectT = 0;
      ws.send(JSON.stringify({ type: 'name', name: myName }));
      GAME.hud.message('🟢 MULTIPLAYER TERHUBUNG (PvP & Nebeng Aktif)', 4);
    };

    ws.onmessage = function (ev) {
      try {
        var msg = JSON.parse(ev.data);
        handleMessage(msg);
      } catch (err) {}
    };

    ws.onclose = function () {
      connected = false;
      connecting = false;
      cleanupRemotePlayers();
    };

    ws.onerror = function () {
      connected = false;
      connecting = false;
    };
  }

  function cleanupRemotePlayers() {
    remotePlayers.forEach(function (rp) { rp.destroy(); });
    remotePlayers.clear();
  }

  function handleMessage(msg) {
    if (msg.type === 'welcome') {
      myId = msg.id;
      if (msg.name) myName = msg.name;
      if (typeof msg.dayPhase === 'number' && GAME.timeMode === 'auto') {
        GAME.dayPhase = msg.dayPhase;
        if (GAME.applyTimeOfDay) GAME.applyTimeOfDay(0.5 - 0.5 * Math.cos(GAME.dayPhase * Math.PI * 2));
      }
      if (Array.isArray(msg.players)) {
        msg.players.forEach(function (p) {
          if (p.id !== myId && !remotePlayers.has(p.id)) {
            remotePlayers.set(p.id, new RemotePlayer(p.id, p));
          }
        });
      }
    } else if (msg.type === 'sync') {
      if (typeof msg.dayPhase === 'number' && GAME.timeMode === 'auto') {
        // Smoothly synchronize world time to server
        var diff = Math.abs(GAME.dayPhase - msg.dayPhase);
        if (diff > 0.05) GAME.dayPhase = msg.dayPhase;
        else GAME.dayPhase += (msg.dayPhase - GAME.dayPhase) * 0.1;
        if (GAME.applyTimeOfDay) GAME.applyTimeOfDay(0.5 - 0.5 * Math.cos(GAME.dayPhase * Math.PI * 2));
      }
      if (Array.isArray(msg.players)) {
        var seen = new Set();
        msg.players.forEach(function (p) {
          if (p.id === myId) return;
          seen.add(p.id);
          var rp = remotePlayers.get(p.id);
          if (!rp) {
            rp = new RemotePlayer(p.id, p);
            remotePlayers.set(p.id, rp);
          }
          rp.targetX = p.x;
          rp.targetY = p.y;
          rp.targetZ = p.z;
          rp.vx = typeof p.vx === 'number' ? p.vx : 0;
          rp.vz = typeof p.vz === 'number' ? p.vz : 0;
          rp.targetHeading = p.heading;
          rp.anim = p.anim;
          if (p.weapon) {
            rp.updateWeaponVisual(p.weapon);
          }
          if (rp.hp !== p.hp) {
            rp.hp = p.hp || 100;
            rp.updateNametag();
          }
          if (rp.typing !== !!p.typing) {
            rp.typing = !!p.typing;
            rp.updateNametag();
          }
          if (rp.inCar !== !!p.inCar || (p.car && (!rp.car || rp.car.type !== p.car.type))) {
            rp.inCar = !!p.inCar;
            rp.car = p.car;
            rp.updateVehicleMesh();
          }
        });
        remotePlayers.forEach(function (rp, pid) {
          if (!seen.has(pid)) {
            rp.destroy();
            remotePlayers.delete(pid);
          }
        });
      }
    } else if (msg.type === 'player_join') {
      if (msg.player && msg.player.id !== myId && !remotePlayers.has(msg.player.id)) {
        remotePlayers.set(msg.player.id, new RemotePlayer(msg.player.id, msg.player));
        GAME.hud.message('👋 ' + msg.player.name + ' bergabung ke Wagir!', 3.5);
      }
    } else if (msg.type === 'player_leave') {
      var left = remotePlayers.get(msg.id);
      if (left) {
        GAME.hud.message('🚪 ' + left.name + ' keluar dari kota', 3);
        left.destroy();
        remotePlayers.delete(msg.id);
      }
    } else if (msg.type === 'name_change') {
      var p = remotePlayers.get(msg.id);
      if (p) {
        p.name = msg.name;
        p.updateNametag();
      }
    } else if (msg.type === 'chat') {
      GAME.hud.message('💬 [' + msg.name + ']: ' + msg.text, 5);
      var sender = remotePlayers.get(msg.id);
      if (sender) sender.showBubble(msg.text, 4);
      if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
    } else if (msg.type === 'shoot') {
      // 1. 3D Spatial gunshot audio (audible to all nearby players)
      if (GAME.audio && GAME.audio.gunshot) {
        GAME.audio.gunshot(msg.weapon || 'pistol', msg.x, msg.z);
      }

      // 2. Muzzle flash at shooter's gun
      if (GAME.fx && GAME.fx.flash) {
        var fxX = msg.x + Math.sin(msg.yaw) * 0.7;
        var fxZ = msg.z + Math.cos(msg.yaw) * 0.7;
        GAME.fx.flash(fxX, msg.y + 1.2, fxZ, 0.8);
      }

      // 3. Bullet tracer in 3D world
      var range = 75;
      if (msg.weapon === 'shotgun') range = 35;
      else if (msg.weapon === 'sniper') range = 180;
      var endX = msg.x + Math.sin(msg.yaw) * range;
      var endZ = msg.z + Math.cos(msg.yaw) * range;
      if (GAME.fx && GAME.fx.tracer) {
        GAME.fx.tracer(msg.x, msg.y + 1.2, msg.z, endX, msg.y + 1.2, endZ);
      }

      // 4. Bullet Whiz sound if bullet flies near local player
      var P = GAME.player;
      if (P && P.pos) {
        var dShooter = Math.hypot(P.pos.x - msg.x, P.pos.z - msg.z);
        if (dShooter < range && dShooter > 1.5) {
          var bdx = Math.sin(msg.yaw), bdz = Math.cos(msg.yaw);
          var bpx = P.pos.x - msg.x, bpz = P.pos.z - msg.z;
          var dot = bpx * bdx + bpz * bdz;
          if (dot > 0 && dot < range) {
            var perpD = Math.hypot(bpx - bdx * dot, bpz - bdz * dot);
            if (perpD < 5.0) {
              if (GAME.audio && GAME.audio.whoosh) GAME.audio.whoosh(0.12);
            }
          }
        }
      }

      // 5. Visual weapon recoil on remote shooter mesh
      var shooter = remotePlayers.get(msg.id);
      if (shooter) {
        shooter.triggerShootAnim();
      }
    } else if (msg.type === 'royale_lobby_sync') {
      if (GAME.royale && GAME.royale.setLobbyPlayers) {
        GAME.royale.setLobbyPlayers(msg.players);
      }
    } else if (msg.type === 'royale_map_changed') {
      if (GAME.royale && GAME.royale.setMapFromRemote) {
        GAME.royale.setMapFromRemote(msg.mapId);
      }
    } else if (msg.type === 'royale_launch_match') {
      if (GAME.royale && GAME.royale.start) {
        GAME.royale.closeLobby();
        GAME.royale.start(msg.mapId);
      }
    } else if (msg.type === 'royale_player_killed') {
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('💀 [' + msg.killerName + '] mengeliminasi [' + msg.victimName + ']!', 3.0);
      }
      if (GAME.royale && GAME.royale.registerKill) {
        GAME.royale.registerKill();
      }
    } else if (msg.type === 'take_damage') {
      // PvP Gunshot Hit
      var P = GAME.player;
      if (P && P.state === 'alive') {
        // Safezone shield check: if player just respawned, ignore damage
        if (P.spawnShieldT > 0) {
          if (GAME.hud && GAME.hud.message) GAME.hud.message('🛡️ Serangan ditangkis pelindung kebal respawn!', 1.5);
          return;
        }
        var dmg = Math.round(msg.damage || 25);
        if (GAME.audio && GAME.audio.thud) GAME.audio.thud('bat');
        if (GAME.hud && GAME.hud.hitFrom) GAME.hud.hitFrom(msg.attackerX || 0, msg.attackerZ || 0);
        if (GAME.fx && GAME.fx.spawn) {
          GAME.fx.spawn(P.pos.x, P.pos.y + 1.0, P.pos.z, { count: 8, color: 0xcc1111, spread: 1.5, life: 0.35 });
        }
        if (GAME.cam) {
          GAME.cam.pitch += (Math.random() - 0.5) * 0.05;
          GAME.cam.yaw += (Math.random() - 0.5) * 0.05;
        }
        if (GAME.haptics && GAME.haptics.hit) GAME.haptics.hit();

        if (GAME.playerDamage) {
          GAME.playerDamage(dmg, 'shot', msg.attackerX, msg.attackerZ);
        } else {
          P.health = Math.max(0, (P.health !== undefined ? P.health : 100) - dmg);
          if (GAME.hud && GAME.hud.damageFlash) GAME.hud.damageFlash();
          if (P.health <= 0 && GAME.playerWasted) GAME.playerWasted('shot');
        }
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('💥 Ditembak oleh ' + (msg.attackerName || 'Pemain') + '! (-' + dmg + ' HP)', 2.5);
        }
        if (P.health <= 0) {
          if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'kill', victimName: myName, weapon: msg.weapon || 'pistol' }));
          }
          var sub = document.querySelector('#wasted-screen .big-sub');
          if (sub) sub.textContent = 'DIHABISI OLEH ' + (msg.attackerName || 'PEMAIN').toUpperCase();
        }
      }
    } else if (msg.type === 'kill_feed') {
      // Kill Feed announcement
      GAME.hud.message('💀 ' + msg.killerName + ' menghabisi ' + msg.victimName + '!', 4.5);
      if (GAME.audio && GAME.audio.sting) GAME.audio.sting('fail');
    } else if (msg.type === 'horn') {
      // Synchronized Horn & Chime
      var honker = remotePlayers.get(msg.id);
      if (msg.isTruck) {
        if (GAME.audio && GAME.audio.chime) GAME.audio.chime(msg.x, msg.z);
        if (honker) honker.showBubble('🍕 TELOLET HAP!', 2.5);
      } else {
        if (GAME.audio && GAME.audio.horn) GAME.audio.horn(msg.x, msg.z, msg.low);
        if (honker) honker.showBubble('📢 PIP-PIP!', 1.8);
      }
    } else if (msg.type === 'take_car_damage') {
      // Rammed by other car
      var P = GAME.player;
      if (P && P.inCar && P.car) {
        GAME.vehicles.damageCar(P.car, (msg.impact || 10) * 1.5, 'car');
        GAME.audio.crash(0.65, P.car.pos.x, P.car.pos.z);
        GAME.fx.spawn(P.car.pos.x, P.car.pos.y + 0.5, P.car.pos.z, { count: 8, color: 0xffd700, spread: 2 });
      }
    } else if (msg.type === 'passenger_update') {
      if (msg.action === 'mount') {
        GAME.hud.message('👥 ' + msg.passengerName + ' nebeng bareng ' + (msg.driverId === myId ? 'Kamu!' : 'pemain lain'), 3.5);
      }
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

  // Gunshot hit detection against remote players
  function checkBulletHit(ox, oz, dirX, dirZ, maxDist) {
    var bestT = maxDist, hitPlayer = null;
    remotePlayers.forEach(function (rp) {
      var r = rp.inCar ? 2.5 : 1.25;
      var t = rayCircle(ox, oz, dirX, dirZ, rp.x, rp.z, r);
      if (t >= 0 && t < bestT) {
        bestT = t;
        hitPlayer = rp;
      }
    });
    return hitPlayer ? { player: hitPlayer, t: bestT } : null;
  }

  function hitPlayer(targetId, damage, weapon) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({
        type: 'damage',
        targetId: targetId,
        damage: Math.round(damage || 20),
        weapon: weapon || 'pistol'
      }));
    }
  }

  function onHorn(car, isTruck) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({
      type: 'horn',
      low: !!(car.spec && car.spec.l > 5),
      isTruck: !!isTruck
    }));
  }

  function update(dt) {
    if (!connected) {
      reconnectT += dt;
      if (reconnectT > 5) {
        reconnectT = 0;
        connect();
      }
      return;
    }

    var P = GAME.player;

    // 1. Co-Op Nebeng (Passenger Ride-Along)
    if (P && P.state === 'alive') {
      if (passengerOf) {
        var driver = remotePlayers.get(passengerOf);
        if (driver && driver.inCar) {
          // Latch local player to driver's vehicle passenger seat
          var seatOffset = 0.65;
          var px = driver.x + Math.cos(driver.heading) * seatOffset;
          var pz = driver.z - Math.sin(driver.heading) * seatOffset;
          P.pos.set(px, driver.y + 0.1, pz);
          P.heading = driver.heading;
          if (P.vel) P.vel.set(0, 0, 0);
          GAME.hud.setPoiHint('NEBENG: ' + driver.name + ' · Tekan F untuk turun');

          // Dismount key (F or Enter)
          if (GAME.keyPressed('KeyF') || GAME.keyPressed('Enter')) {
            passengerOf = null;
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'passenger_dismount' }));
            }
            P.pos.x += Math.cos(driver.heading + Math.PI / 2) * 1.6;
            GAME.hud.setPoiHint('');
            GAME.hud.message('Kamu turun dari mobil ' + driver.name, 2.5);
          }
        } else {
          passengerOf = null;
          GAME.hud.setPoiHint('');
        }
      } else if (!P.inCar) {
        // Check if close to any remote driver to mount as passenger
        var nearestDriver = null, minD = 2.8;
        remotePlayers.forEach(function (rp) {
          if (rp.inCar) {
            var d = Math.hypot(rp.x - P.pos.x, rp.z - P.pos.z);
            if (d < minD) { minD = d; nearestDriver = rp; }
          }
        });

        if (nearestDriver) {
          GAME.hud.setPoiHint('Tekan E untuk nebeng ' + nearestDriver.name);
          if (GAME.keyPressed('KeyE')) {
            passengerOf = nearestDriver.id;
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'passenger_mount', driverId: nearestDriver.id }));
            }
            GAME.hud.message('🚗 Kamu sekarang nebeng bareng ' + nearestDriver.name + '!', 3);
          }
        }
      }
    }

    // 2. Car-to-Car Ramming & Crash Damage Physics
    if (P && P.inCar && P.car) {
      var myCar = P.car;
      remotePlayers.forEach(function (rp) {
        if (rp.inCar) {
          var cd = Math.hypot(myCar.pos.x - rp.x, myCar.pos.z - rp.z);
          var thresh = (myCar.radius || 2.2) + 1.8;
          if (cd < thresh) {
            var spd = Math.abs(myCar.speed || 0);
            if (spd > 4 && (!myCar.mpHitCd || myCar.mpHitCd <= 0)) {
              myCar.mpHitCd = 0.45;
              myCar.speed *= 0.55;
              GAME.audio.crash(Math.min(1, spd / 15), myCar.pos.x, myCar.pos.z);
              GAME.fx.spawn(myCar.pos.x, myCar.pos.y + 0.5, myCar.pos.z, { count: 8, color: 0xffd700, spread: 2 });
              GAME.vehicles.damageCar(myCar, spd * 1.5, 'car');
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ type: 'car_ram', targetId: rp.id, impact: Math.round(spd) }));
              }
            }
          }
        }
      });
      if (myCar.mpHitCd > 0) myCar.mpHitCd -= dt;
    }

    // 3. Send Local State to Server (20Hz)
    lastSendT += dt;
    if (lastSendT >= SEND_INTERVAL) {
      lastSendT = 0;
      sendLocalState();
    }

    // 4. Interpolate and Update All Remote Players
    remotePlayers.forEach(function (rp) {
      rp.update(dt);
    });
  }

  function sendLocalState() {
    var P = GAME.player;
    if (!P || P.state !== 'alive' || !ws || ws.readyState !== WebSocket.OPEN) return;

    var inCar = !!(P.inCar && P.car);
    var pos = inCar ? P.car.pos : P.pos;
    var heading = inCar ? P.car.heading : P.heading;
    var vx = 0, vz = 0;
    if (inCar && P.car) {
      var spd = P.car.speed || 0;
      vx = Math.sin(heading) * spd;
      vz = Math.cos(heading) * spd;
    } else if (P.vel) {
      vx = P.vel.x || 0;
      vz = P.vel.z || 0;
    }

    var carData = inCar ? {
      type: P.car.type,
      color: P.car.color,
      speed: Math.round((P.car.speed || 0) * 10) / 10
    } : null;

    var anim = P.shotT > 0 ? 'shoot' : P.aiming ? 'aim' : P.running ? 'run' : (P.vel && Math.hypot(P.vel.x, P.vel.z) > 0.5 ? 'walk' : 'idle');
    var curW = P.currentWeapon || 'fist';

    ws.send(JSON.stringify({
      type: 'state',
      x: Math.round(pos.x * 100) / 100,
      y: Math.round(pos.y * 100) / 100,
      z: Math.round(pos.z * 100) / 100,
      vx: Math.round(vx * 10) / 10,
      vz: Math.round(vz * 10) / 10,
      heading: Math.round(heading * 100) / 100,
      anim: anim,
      weapon: curW,
      inCar: inCar,
      car: carData,
      passengerOf: passengerOf,
      hp: Math.round(P.health !== undefined ? P.health : (P.hp || 100)),
      typing: !!isChatting
    }));
  }

  function sendShoot(weapon, ox, oy, oz, yaw) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({
      type: 'shoot',
      weapon: weapon || 'pistol',
      x: Math.round(ox * 10) / 10,
      y: Math.round(oy * 10) / 10,
      z: Math.round(oz * 10) / 10,
      yaw: Math.round(yaw * 100) / 100
    }));
  }

  function sendChat(text) {
    text = String(text || '').trim();
    if (!text) return;
    if (text.startsWith('/name ')) {
      setName(text.slice(6).trim());
      return;
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'chat', text: text }));
    }
  }

  function setName(name) {
    name = String(name || '').trim().slice(0, 18);
    if (!name) return;
    myName = name;
    localStorage.setItem('hap_gta_name', name);
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'name', name: name }));
    }
    GAME.hud.message('Nama diubah: ' + name, 3);
  }

  function createChatUI() {
    if (document.getElementById('gta-chat-overlay')) return;
    var box = document.createElement('div');
    box.id = 'gta-chat-overlay';
    box.style.cssText = 'position:fixed; bottom:20px; left:20px; z-index:45; display:none; background:rgba(12,6,26,0.88); border:1px solid #ff7fd0; border-radius:8px; padding:8px 12px; box-shadow:0 0 15px rgba(255,105,200,0.3); font-family:sans-serif; width:min(380px,85vw);';

    box.innerHTML = '<div style="font-size:11px; font-weight:800; color:#ffd700; margin-bottom:5px; letter-spacing:1px;">💬 CHAT WAGIR MULTIPLAYER (ENTER kirim, ESC tutup)</div>' +
      '<div style="display:flex; gap:6px;">' +
      '<input type="text" id="gta-chat-input" placeholder="Ketik pesan..." maxlength="90" style="flex:1; background:rgba(0,0,0,0.6); border:1px solid rgba(255,255,255,0.2); border-radius:4px; padding:6px 10px; color:#fff; font-size:14px; outline:none;">' +
      '<button id="gta-chat-send" style="background:#ff4fb0; border:none; border-radius:4px; color:#fff; font-weight:800; padding:6px 12px; cursor:pointer;">KIRIM</button>' +
      '</div>';

    document.body.appendChild(box);
    chatUI = box;
    chatInput = document.getElementById('gta-chat-input');

    document.getElementById('gta-chat-send').addEventListener('click', function () {
      submitChat();
    });

    chatInput.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        submitChat();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeChat();
      }
    });

    chatInput.addEventListener('keyup', function (e) {
      e.stopPropagation();
    });

    chatInput.addEventListener('keypress', function (e) {
      e.stopPropagation();
    });

    window.addEventListener('keydown', function (e) {
      if (e.code === 'KeyT' && !isChatting && !GAME.paused && GAME.started) {
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
        e.preventDefault();
        openChat();
      }
    });
  }

  function openChat() {
    if (!chatUI) return;
    isChatting = true;
    GAME.chatOpen = true;
    chatUI.style.display = 'block';
    chatInput.value = '';
    // Release any currently held movement keys so player stops immediately
    if (GAME.input) {
      GAME.input.keys = {};
      GAME.input.pressed = {};
    }
    setTimeout(function () { chatInput.focus(); }, 50);
  }

  function closeChat() {
    if (!chatUI) return;
    isChatting = false;
    GAME.chatOpen = false;
    chatUI.style.display = 'none';
    chatInput.blur();
    if (GAME.input) {
      GAME.input.keys = {};
      GAME.input.pressed = {};
    }
  }

  function submitChat() {
    if (!chatInput) return;
    var txt = chatInput.value;
    closeChat();
    if (txt) sendChat(txt);
  }

  function getOnlineCount() {
    return remotePlayers.size + (connected ? 1 : 0);
  }

  function getPlayerList() {
    var list = [];
    if (connected) list.push({ id: myId || 'me', name: myName + ' (Kamu)', me: true, dist: 0 });
    var P = GAME.player;
    var px = P ? P.pos.x : 356, pz = P ? P.pos.z : 40;
    remotePlayers.forEach(function (rp) {
      var d = Math.round(Math.hypot(rp.x - px, rp.z - pz));
      list.push({ id: rp.id, name: rp.name, me: false, dist: d, inCar: rp.inCar });
    });
    return list;
  }

  function drawBlips(drawFn) {
    if (!connected || remotePlayers.size === 0) return;
    remotePlayers.forEach(function (rp) {
      drawFn(rp.x, rp.z, '#00e676', 5);
    });
  }

  return {
    init: init,
    update: update,
    connect: connect,
    sendChat: sendChat,
    setName: setName,
    openChat: openChat,
    drawBlips: drawBlips,
    checkBulletHit: checkBulletHit,
    hitPlayer: hitPlayer,
    sendShoot: sendShoot,
    onHorn: onHorn,
    sendRoyaleJoin: function () {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'royale_join_lobby' }));
    },
    sendRoyaleMap: function (mapId) {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'royale_select_map', mapId: mapId }));
    },
    sendRoyaleStart: function (mapId) {
      if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'royale_start_game', mapId: mapId }));
    },
    get isConnected() { return connected; },
    get onlineCount() { return getOnlineCount(); },
    get myName() { return myName; },
    getPlayerList: getPlayerList
  };
})();
