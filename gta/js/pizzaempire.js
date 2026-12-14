/**
 * ============================================================================
 * 🍕 HAP PIZZA EMPIRE SYSTEM — KERAJAAN BISNIS KULINER & BRANKAS UANG PASIF
 * ============================================================================
 * Features:
 * 1. 4 Outlet Cabang HAP Pizza (Sitirejo HQ, Sukun, Mendalanwangi, Bangkalan Madura)
 * 2. 3 Tier Upgrade per Outlet (Kios Mini -> Resto Kafe -> Mega Flagship)
 * 3. Central Cash Vault di Sitirejo HQ (Kumpulkan seluruh setoran kota sekaligus)
 * 4. 3D Floating Golden Pizza Slices & Neon Halos (Auto-collect till & animated particles)
 * 5. Armada Kurir Sekutu HAP Pizza (Patroli jalanan, membela Johan saat diserang musuh)
 * 6. Interactive Management Dashboard (Desktop & Mobile Touch compatible)
 * 7. Minimap Radar Blips dengan Pizza Slice Icon & Pulsing Golden Aura
 * ============================================================================
 */

GAME.pizzaEmpire = (function () {
  var OUTLETS = {
    sitirejo: {
      id: 'sitirejo',
      name: 'HAP PIZZA SITIREJO (KANTOR PUSAT)',
      district: 'Sitirejo (Base HAP Pizza)',
      pos: { x: -350.0, y: 0.2, z: -356.0 },
      isHQ: true,
      price: 0, // Kantor Pusat otomatis milik Johan
      baseDayRate: 450,
      tiers: [
        { tier: 1, name: 'Pangkalan Utama Klasik', mult: 1.0, maxDays: 3, upCost: 2500, desc: 'Dapur utama pertama HAP Pizza di Sitirejo Wagir.' },
        { tier: 2, name: 'Resto & Kafe Modern Sitirejo', mult: 2.4, maxDays: 5, upCost: 6500, desc: 'Kafe pizza 2 lantai dengan oven kayu bakar Italia.' },
        { tier: 3, name: 'Mega Flagship & Central Vault', mult: 5.5, maxDays: 7, upCost: 0, desc: 'Pusat komando waralaba terbesar dengan brankas baja tahan ledak.' }
      ]
    },
    suhat: {
      id: 'suhat',
      name: 'HAP PIZZA SUHAT (KAFE NONGKRONG & 24 JAM)',
      district: 'SUHAT (Soekarno-Hatta)',
      pos: { x: -180.0, y: 0.2, z: -220.0 },
      isHQ: false,
      price: 3500,
      baseDayRate: 650,
      tiers: [
        { tier: 1, name: 'Kedai Kopi & Pizza Suhat', mult: 1.0, maxDays: 3, upCost: 3200, desc: 'Kedai ruko favorit mahasiswa dekat monumen pesawat.' },
        { tier: 2, name: 'Kafe Hits & Delivery Center 24 Jam', mult: 2.3, maxDays: 5, upCost: 7800, desc: 'Pusat pesanan online ramai pesanan malam hari.' },
        { tier: 3, name: 'Mega Resto Kampus & Rooftop Lounge', mult: 5.0, maxDays: 7, upCost: 0, desc: 'Resto 3 lantai dengan pemandangan gemerlap jalan Suhat.' }
      ]
    },
    kayutangan: {
      id: 'kayutangan',
      name: 'HAP PIZZA KAYUTANGAN & BALAI KOTA',
      district: 'Kayutangan Heritage / Balai Kota',
      pos: { x: -60.0, y: 0.2, z: -10.0 },
      isHQ: false,
      price: 7500,
      baseDayRate: 1100,
      tiers: [
        { tier: 1, name: 'Bistro Klasik Kayutangan', mult: 1.0, maxDays: 3, upCost: 6000, desc: 'Restoran bergaya kolonial di trotoar heritage.' },
        { tier: 2, name: 'Grand Heritage Dining Lounge', mult: 2.5, maxDays: 5, upCost: 14000, desc: 'Tempat jamuan mewah para pejabat dan turis kota.' },
        { tier: 3, name: 'Balai Kota Palace of Pizza', mult: 5.4, maxDays: 7, upCost: 0, desc: 'Istana kuliner megah dengan arsitektur klasik Jawa-Eropa.' }
      ]
    },
    sukun: {
      id: 'sukun',
      name: 'HAP PIZZA SUKUN (HUB DISTRIBUSI & GROSIR)',
      district: 'Sukun (Malang)',
      pos: { x: -200.0, y: 0.2, z: 150.0 },
      isHQ: false,
      price: 4800,
      baseDayRate: 750,
      tiers: [
        { tier: 1, name: 'Kios Gerobak Sukun', mult: 1.0, maxDays: 3, upCost: 4000, desc: 'Kios kontainer ekspres melayani pekerja dan warga Sukun.' },
        { tier: 2, name: 'Hub Distribusi & Dapur Cepat', mult: 2.3, maxDays: 5, upCost: 9000, desc: 'Gudang bahan adonan dan armada pengantaran ekspres.' },
        { tier: 3, name: 'Pusat Logistik Raya Sukun', mult: 5.0, maxDays: 7, upCost: 0, desc: 'Pabrik adonan terintegrasi dengan suplai otomatis se-Malang.' }
      ]
    },
    kepanjen: {
      id: 'kepanjen',
      name: 'HAP PIZZA KEPANJEN & TUREN (SOUTHERN PALACE)',
      district: 'Kepanjen (Kab. Malang)',
      pos: { x: -80.0, y: 0.2, z: 320.0 },
      isHQ: false,
      price: 11000,
      baseDayRate: 1600,
      tiers: [
        { tier: 1, name: 'Pujasera Dekat Stadion', mult: 1.0, maxDays: 3, upCost: 9000, desc: 'Outlet ramai dikunjungi suporter dan warga kabupaten.' },
        { tier: 2, name: 'Resto Keluarga & Drive-Thru Jalur Selatan', mult: 2.5, maxDays: 5, upCost: 18000, desc: 'Resto transit ramai wisatawan menuju pantai selatan.' },
        { tier: 3, name: 'Regency Culinary Empire', mult: 5.5, maxDays: 7, upCost: 0, desc: 'Raksasa waralaba terbesar penguasa Kabupaten Malang.' }
      ]
    },
    madura: {
      id: 'madura',
      name: 'HAP PIZZA BANGKALAN (ROYALE PALACE)',
      district: 'Pulau Madura (Bangkalan)',
      pos: { x: 1042.0, y: 0.2, z: 120.0 },
      isHQ: false,
      price: 18000,
      baseDayRate: 2800,
      tiers: [
        { tier: 1, name: 'Cabang Penyeberangan Madura', mult: 1.0, maxDays: 3, upCost: 15000, desc: 'Ekspansi pertama HAP menyeberangi jembatan Suramadu.' },
        { tier: 2, name: 'Resto Mewah Emas Madura', mult: 2.6, maxDays: 5, upCost: 32000, desc: 'Outlet megah berlapis aksen emas di pusat pelabuhan.' },
        { tier: 3, name: 'Kerajaan Kuliner Madura', mult: 5.8, maxDays: 7, upCost: 0, desc: 'Monopoli kuliner pulau dengan omzet sultan tak terbatas.' }
      ]
    }
  };

  var sceneRef = null;
  var markersGroup = null;
  var markerMeshes = [];
  var vaultMesh = null;
  var modalEl = null;
  var isOpen = false;
  var promptHintEl = null;

  var activeCouriers = [];
  var courierSpawnTimer = 0;
  var courierCombatCheckTimer = 0;
  var escortShoutCooldown = 0;

  var navButtons = [];
  var navFocusIndex = 0;
  var padNavCooldown = 0;
  var padAWasPressed = false;

  function updateNavHighlight() {
    for (var i = 0; i < navButtons.length; i++) {
      var btn = navButtons[i];
      if (i === navFocusIndex) {
        btn.style.outline = '3px solid #ffd700';
        btn.style.boxShadow = '0 0 18px rgba(255,215,0,0.95)';
        btn.style.transform = 'scale(1.04)';
        try { btn.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
      } else {
        btn.style.outline = 'none';
        btn.style.boxShadow = '';
        btn.style.transform = 'scale(1)';
      }
    }
  }

  function stepNav(delta) {
    if (!navButtons || !navButtons.length) return;
    navFocusIndex = (navFocusIndex + delta + navButtons.length) % navButtons.length;
    updateNavHighlight();
    if (GAME.audio && GAME.audio.blip) GAME.audio.blip();
  }

  function key(code) {
    if (!isOpen) return false;
    if (code === 'Escape') { closeDashboard(); return true; }
    if (code === 'ArrowDown' || code === 'ArrowRight' || code === 'Tab') { stepNav(1); return true; }
    if (code === 'ArrowUp' || code === 'ArrowLeft') { stepNav(-1); return true; }
    if (code === 'Enter' || code === 'Space') {
      if (navButtons[navFocusIndex]) navButtons[navFocusIndex].click();
      return true;
    }
    return true; // absorb other keys while modal open
  }

  // ---------------------------------------------------------------------------
  // SAVE DATA MANAGEMENT
  // ---------------------------------------------------------------------------
  function getSaveData() {
    GAME.prefs = GAME.prefs || {};
    if (!GAME.prefs.pizzaEmpire) {
      GAME.prefs.pizzaEmpire = {
        outlets: {
          sitirejo: { owned: true, tier: 1, till: 350 },
          suhat: { owned: false, tier: 1, till: 0 },
          kayutangan: { owned: false, tier: 1, till: 0 },
          sukun: { owned: false, tier: 1, till: 0 },
          kepanjen: { owned: false, tier: 1, till: 0 },
          madura: { owned: false, tier: 1, till: 0 }
        },
        vault: 500,
        totalEarned: 850,
        escortActive: false
      };
    }
    var pe = GAME.prefs.pizzaEmpire;
    pe.outlets = pe.outlets || {};
    for (var id in OUTLETS) {
      if (!pe.outlets[id]) {
        pe.outlets[id] = { owned: id === 'sitirejo', tier: 1, till: id === 'sitirejo' ? 250 : 0 };
      }
    }
    // Ensure Sitirejo HQ is always owned
    if (pe.outlets.sitirejo) pe.outlets.sitirejo.owned = true;

    // Normalize any legacy inflated economy values
    if (pe.vault > 25000) pe.vault = Math.min(pe.vault, 3500);
    for (var k in pe.outlets) {
      if (pe.outlets[k] && pe.outlets[k].till > 15000) pe.outlets[k].till = 800;
    }

    return pe;
  }

  function saveEmpire() {
    if (GAME.save) GAME.save();
  }

  function getDailyIncome(outletId) {
    var def = OUTLETS[outletId];
    var data = getSaveData().outlets[outletId];
    if (!def || !data || !data.owned) return 0;
    var tIdx = Math.max(0, Math.min(def.tiers.length - 1, (data.tier || 1) - 1));
    return Math.round(def.baseDayRate * def.tiers[tIdx].mult);
  }

  function getTotalEmpireDailyIncome() {
    var sum = 0;
    for (var id in OUTLETS) {
      sum += getDailyIncome(id);
    }
    return sum;
  }

  // ---------------------------------------------------------------------------
  // 3D GEOMETRY BUILDERS (REALISTIC TRIANGULAR PIZZA SLICE)
  // ---------------------------------------------------------------------------
  function buildPizzaSliceGeometry() {
    var group = new THREE.Group();

    // 1. DOUGH CRUST BASE (Shape segitiga dengan lengkungan belakang tebal)
    var shape = new THREE.Shape();
    var tipX = 0, tipZ = 0.58;
    var leftX = -0.46, leftZ = -0.52;
    var rightX = 0.46, rightZ = -0.52;

    shape.moveTo(tipX, tipZ);
    shape.lineTo(leftX, leftZ);
    shape.quadraticCurveTo(0, leftZ - 0.12, rightX, rightZ);
    shape.lineTo(tipX, tipZ);

    var doughGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.10,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.025,
      bevelThickness: 0.025
    });
    doughGeo.rotateX(Math.PI / 2);

    var doughMat = new THREE.MeshStandardMaterial({
      color: 0xd9822b, // Roti panggang keemasan oven
      roughness: 0.82,
      metalness: 0.04
    });
    var doughMesh = new THREE.Mesh(doughGeo, doughMat);
    group.add(doughMesh);

    // 2. MELTED CHEESE TOPPING LAYER (Lapisan Keju Mozzarella Kuning Mengilap)
    var cheeseShape = new THREE.Shape();
    var cTipZ = 0.50;
    var cLeftX = -0.40, cLeftZ = -0.46;
    var cRightX = 0.40, cRightZ = -0.46;

    cheeseShape.moveTo(0, cTipZ);
    cheeseShape.lineTo(cLeftX, cLeftZ);
    cheeseShape.quadraticCurveTo(0, cLeftZ - 0.08, cRightX, cRightZ);
    cheeseShape.lineTo(0, cTipZ);

    var cheeseGeo = new THREE.ExtrudeGeometry(cheeseShape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.018,
      bevelThickness: 0.018
    });
    cheeseGeo.rotateX(Math.PI / 2);

    var cheeseMat = new THREE.MeshStandardMaterial({
      color: 0xffca28, // Kuning keju mozzarella leleh
      roughness: 0.32,
      metalness: 0.08
    });
    var cheeseMesh = new THREE.Mesh(cheeseGeo, cheeseMat);
    cheeseMesh.position.y = 0.09;
    group.add(cheeseMesh);

    // 3. PUFFY CRUST ROLL (Roti Pinggiran Tebal Mengembang di Belakang)
    var rimGeo = new THREE.CylinderGeometry(0.085, 0.085, 0.94, 12);
    var rimMat = new THREE.MeshStandardMaterial({
      color: 0xbf6516, // Crust cokelat matang oven
      roughness: 0.88
    });
    var rimMesh = new THREE.Mesh(rimGeo, rimMat);
    rimMesh.rotation.z = Math.PI / 2;
    rimMesh.position.set(0, 0.095, -0.55);
    group.add(rimMesh);

    // 4. ROUND PEPPERONI SLICES (Irisan Daging Pepperoni Merah Gurih)
    var pepGeo = new THREE.CylinderGeometry(0.082, 0.082, 0.022, 12);
    var pepMat = new THREE.MeshStandardMaterial({
      color: 0xb71c1c, // Merah daging pepperoni gurih
      roughness: 0.35,
      metalness: 0.15
    });

    var pepCoords = [
      { x: 0, z: 0.22 },
      { x: -0.15, z: -0.04 },
      { x: 0.16, z: -0.05 },
      { x: -0.21, z: -0.30 },
      { x: 0.20, z: -0.32 },
      { x: 0, z: -0.34 }
    ];

    pepCoords.forEach(function (c) {
      var pep = new THREE.Mesh(pepGeo, pepMat);
      pep.position.set(c.x, 0.126, c.z);
      group.add(pep);
    });

    // 5. OREGANO / HERB GREEN SPECKS (Bumbu Tabur Daun Hijau Herbal)
    var herbGeo = new THREE.BoxGeometry(0.028, 0.012, 0.028);
    var herbMat = new THREE.MeshBasicMaterial({ color: 0x2e7d32 });
    var herbCoords = [
      { x: 0.07, z: 0.12 },
      { x: -0.08, z: 0.06 },
      { x: -0.12, z: -0.18 },
      { x: 0.11, z: -0.19 },
      { x: -0.05, z: -0.40 },
      { x: 0.06, z: -0.42 }
    ];
    herbCoords.forEach(function (h) {
      var herb = new THREE.Mesh(herbGeo, herbMat);
      herb.position.set(h.x, 0.128, h.z);
      herb.rotation.y = Math.random() * Math.PI;
      group.add(herb);
    });

    // 6. GLOWING NEON GOLDEN HALO RING (Cincin Aura Emas di Bawah Pizza)
    var haloGeo = new THREE.RingGeometry(0.85, 1.10, 32);
    var haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd700,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85
    });
    var haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.rotation.x = Math.PI / 2;
    haloMesh.position.y = -0.42;
    group.add(haloMesh);
    group.userData.halo = haloMesh;

    // Sedikit kemiringan estetik
    group.rotation.x = 0.28;

    return group;
  }

  function buildVaultModel() {
    var group = new THREE.Group();

    // Heavy vault steel safe body
    var bodyGeo = new THREE.BoxGeometry(1.6, 2.1, 1.3);
    var bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1f242d,
      roughness: 0.25,
      metalness: 0.85
    });
    var body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 1.05;
    group.add(body);

    // Vault door frame (Gold trim)
    var trimGeo = new THREE.BoxGeometry(1.4, 1.9, 0.06);
    var trimMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.3,
      metalness: 0.7
    });
    var trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(0, 1.05, 0.66);
    group.add(trim);

    // Vault steering wheel handle
    var wheelGeo = new THREE.TorusGeometry(0.38, 0.05, 8, 20);
    var wheel = new THREE.Mesh(wheelGeo, trimMat);
    wheel.position.set(0, 1.05, 0.74);
    group.add(wheel);

    // Neon Pizza Emblem on Vault
    var emblemGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.04, 12);
    var emblemMat = new THREE.MeshBasicMaterial({ color: 0xff9800 });
    var emblem = new THREE.Mesh(emblemGeo, emblemMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 1.05, 0.77);
    group.add(emblem);

    return group;
  }

  // ---------------------------------------------------------------------------
  // INITIALIZATION & 3D WORLD SETUP
  // ---------------------------------------------------------------------------
  function init(scene) {
    sceneRef = scene || (window.GAME && window.GAME.scene);
    if (!sceneRef) return;

    markersGroup = new THREE.Group();
    markersGroup.name = 'pizza_empire_markers';
    markerMeshes = [];

    // Build outlet 3D markers
    for (var id in OUTLETS) {
      var def = OUTLETS[id];
      var marker = buildPizzaSliceGeometry();
      var gy = (GAME.city && GAME.city.surfaceY) ? GAME.city.surfaceY(def.pos.x, def.pos.z, def.pos.y) : def.pos.y;
      marker.position.set(def.pos.x, gy + 1.6, def.pos.z);
      marker.userData = { id: id, basePosY: gy + 1.6, def: def };
      markersGroup.add(marker);
      markerMeshes.push(marker);

      // Add ground pulsing ring
      var groundRing = new THREE.Mesh(
        new THREE.RingGeometry(1.4, 1.8, 24),
        new THREE.MeshBasicMaterial({ color: 0xff9800, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })
      );
      groundRing.rotation.x = Math.PI / 2;
      groundRing.position.set(def.pos.x, gy + 0.08, def.pos.z);
      markersGroup.add(groundRing);
      marker.userData.groundRing = groundRing;
    }

    // Build Sitirejo HQ Central Vault Model
    vaultMesh = buildVaultModel();
    var vPos = { x: -353.5, z: -359.5 };
    var vY = (GAME.city && GAME.city.surfaceY) ? GAME.city.surfaceY(vPos.x, vPos.z, 0.2) : 0.2;
    vaultMesh.position.set(vPos.x, vY, vPos.z);
    vaultMesh.rotation.y = 0;
    markersGroup.add(vaultMesh);

    sceneRef.add(markersGroup);

    createUIModal();
    createPromptHint();
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE MANAGEMENT DASHBOARD UI
  // ---------------------------------------------------------------------------
  function createUIModal() {
    if (document.getElementById('pizza-empire-modal')) return;

    modalEl = document.createElement('div');
    modalEl.id = 'pizza-empire-modal';
    modalEl.style.cssText =
      'position:fixed;inset:0;z-index:9998;display:none;align-items:center;justify-content:center;' +
      'background:rgba(8,4,14,0.85);backdrop-filter:blur(8px);font-family:sans-serif;padding:16px;box-sizing:border-box;';

    modalEl.innerHTML =
      '<div id="pem-card" style="width:min(760px,100%);max-height:92vh;background:linear-gradient(145deg,rgba(26,14,6,0.96),rgba(12,6,18,0.98));' +
      'border:2px solid #ff9800;border-radius:14px;box-shadow:0 0 35px rgba(255,152,0,0.45);display:flex;flex-direction:column;overflow:hidden;color:#fff;">' +
        // Modal Header
        '<div style="padding:16px 20px;border-bottom:1px solid rgba(255,152,0,0.3);display:flex;justify-content:space-between;align-items:center;background:rgba(255,152,0,0.08);">' +
          '<div>' +
            '<div style="font-size:18px;font-weight:900;color:#ffb300;letter-spacing:1px;display:flex;align-items:center;gap:8px;">' +
              '<span>🍕</span><span>KERAJAAN BISNIS HAP PIZZA (EMPIRE)</span>' +
            '</div>' +
            '<div style="font-size:11px;color:#cfd8dc;margin-top:2px;">Ekspansi Cabang Waralaba, Brankas Setoran Pasif & Pasukan Pengawal</div>' +
          '</div>' +
          '<button id="pem-close-btn" style="background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.3);color:#fff;border-radius:8px;' +
          'padding:6px 14px;font-size:12px;font-weight:bold;cursor:pointer;transition:all 0.2s;">✕ TUTUP</button>' +
        '</div>' +

        // Central Vault Strip
        '<div style="padding:14px 20px;background:rgba(255,215,0,0.12);border-bottom:1px dashed rgba(255,215,0,0.35);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
          '<div>' +
            '<div style="font-size:11px;font-weight:bold;color:#ffd700;text-transform:uppercase;letter-spacing:1px;">👑 BRANKAS PUSAT HAP PIZZA (SITIREJO HQ)</div>' +
            '<div style="font-size:22px;font-weight:900;color:#00e676;margin-top:2px;" id="pem-vault-cash">Rp 0</div>' +
            '<div style="font-size:11px;color:#bbb;">Total Omzet Semua Cabang: <b id="pem-total-rate" style="color:#ffe14f;">Rp 0 / hari</b></div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;">' +
            '<button id="pem-collect-all-btn" style="background:#00e676;border:none;color:#000;font-weight:900;padding:10px 18px;border-radius:8px;' +
            'cursor:pointer;font-size:12px;box-shadow:0 4px 14px rgba(0,230,118,0.4);">💰 AMBIL SEMUA UANG KAS</button>' +
            '<button id="pem-summon-escort-btn" style="background:rgba(255,152,0,0.2);border:1.5px solid #ff9800;color:#ffb300;font-weight:bold;padding:10px 14px;border-radius:8px;' +
            'cursor:pointer;font-size:12px;">🛵 PANGGIL KURIR PENGAWAL</button>' +
          '</div>' +
        '</div>' +

        // Outlets Grid List
        '<div id="pem-outlets-list" style="padding:16px 20px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px;max-height:55vh;">' +
        '</div>' +
      '</div>';

    document.body.appendChild(modalEl);

    // Bind Close Actions
    document.getElementById('pem-close-btn').addEventListener('click', closeDashboard);
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl) closeDashboard();
    });

    document.getElementById('pem-collect-all-btn').addEventListener('click', collectAllVault);
    document.getElementById('pem-summon-escort-btn').addEventListener('click', summonEscortCouriers);
  }

  function createPromptHint() {
    if (document.getElementById('pem-prompt-hint')) return;
    promptHintEl = document.createElement('div');
    promptHintEl.id = 'pem-prompt-hint';
    promptHintEl.style.cssText =
      'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);z-index:95;display:none;' +
      'background:rgba(20,10,4,0.92);border:2px solid #ff9800;border-radius:24px;padding:8px 20px;' +
      'color:#fff;font-family:sans-serif;font-size:12px;font-weight:bold;letter-spacing:0.5px;' +
      'box-shadow:0 4px 18px rgba(255,152,0,0.5);pointer-events:none;align-items:center;gap:8px;';
    promptHintEl.innerHTML = '🍕 <span id="pem-hint-text">Tekan <b>[E / ENTER / Y]</b> Kelola Kerajaan HAP Pizza</span>';
    document.body.appendChild(promptHintEl);
  }

  function openDashboard() {
    if (isOpen) return;
    isOpen = true;
    updateDashboardUI();
    if (modalEl) modalEl.style.display = 'flex';

    // Release pointer lock so mouse cursor is visible and freely clickable
    try {
      if (document.exitPointerLock) document.exitPointerLock();
    } catch (e) {}
    if (GAME.releasePointer) GAME.releasePointer();
    document.body.style.cursor = 'default';

    if (GAME.input && GAME.input.touch) GAME.input.touch.active = false;
  }

  function closeDashboard() {
    if (!isOpen) return;
    isOpen = false;
    if (modalEl) modalEl.style.display = 'none';

    // Regain pointer lock for 3D gameplay
    if (GAME.regainPointer) GAME.regainPointer();
    if (GAME.input && GAME.input.touch) GAME.input.touch.active = true;
  }

  function updateDashboardUI() {
    var save = getSaveData();
    var vaultCashEl = document.getElementById('pem-vault-cash');
    var totalRateEl = document.getElementById('pem-total-rate');
    var listEl = document.getElementById('pem-outlets-list');

    if (vaultCashEl) vaultCashEl.textContent = 'Rp ' + (save.vault || 0).toLocaleString('id-ID');
    if (totalRateEl) totalRateEl.textContent = 'Rp ' + getTotalEmpireDailyIncome().toLocaleString('id-ID') + ' / hari';

    navButtons = [];

    // Register top action buttons to gamepad/keyboard navigation
    var closeBtn = document.getElementById('pem-close-btn');
    var collectAllBtn = document.getElementById('pem-collect-all-btn');
    var summonEscortBtn = document.getElementById('pem-summon-escort-btn');

    if (collectAllBtn) navButtons.push(collectAllBtn);
    if (summonEscortBtn) navButtons.push(summonEscortBtn);
    if (closeBtn) navButtons.push(closeBtn);

    if (!listEl) return;
    listEl.innerHTML = '';

    for (var id in OUTLETS) {
      var def = OUTLETS[id];
      var oData = save.outlets[id] || { owned: false, tier: 1, till: 0 };
      var tIdx = Math.max(0, Math.min(def.tiers.length - 1, (oData.tier || 1) - 1));
      var tierObj = def.tiers[tIdx];
      var dailyIncome = getDailyIncome(id);
      var tillCash = Math.floor(oData.till || 0);

      var card = document.createElement('div');
      card.style.cssText =
        'background:rgba(255,255,255,0.04);border:1px solid ' + (oData.owned ? '#00e676' : 'rgba(255,152,0,0.3)') + ';' +
        'border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;';

      var statusTag = oData.owned
        ? '<span style="background:rgba(0,230,118,0.2);color:#00e676;border:1px solid #00e676;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:900;">MILIK JOHAN</span>'
        : '<span style="background:rgba(255,152,0,0.2);color:#ff9800;border:1px solid #ff9800;padding:2px 8px;border-radius:4px;font-size:10px;font-weight:900;">UNTUK DIJUAL</span>';

      card.innerHTML =
        '<div>' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:4px;">' +
            '<div style="font-weight:bold;font-size:13px;color:#ffe14f;">' + def.name + '</div>' +
            statusTag +
          '</div>' +
          '<div style="font-size:11px;color:#aaa;margin-bottom:6px;">📍 ' + def.district + '</div>' +
          '<div style="font-size:11px;color:#80deea;font-weight:bold;margin-bottom:2px;">⭐ ' + tierObj.name + ' (Tier ' + tierObj.tier + '/3)</div>' +
          '<div style="font-size:10px;color:#bbb;margin-bottom:8px;line-height:1.3;">' + tierObj.desc + '</div>' +
          '<div style="background:rgba(0,0,0,0.3);padding:6px 10px;border-radius:6px;font-size:11px;display:flex;justify-content:space-between;margin-bottom:8px;">' +
            '<span>Omzet: <b style="color:#ffe14f;">Rp ' + dailyIncome.toLocaleString('id-ID') + ' / hari</b></span>' +
            '<span>Kas Cabang: <b style="color:#00e676;">Rp ' + tillCash.toLocaleString('id-ID') + '</b></span>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;" id="pem-actions-' + id + '">' +
        '</div>';

      listEl.appendChild(card);

      var actionsBox = card.querySelector('#pem-actions-' + id);
      if (actionsBox) {
        if (!oData.owned) {
          var P = GAME.player;
          var pDist = P ? Math.hypot(P.pos.x - def.pos.x, P.pos.z - def.pos.z) : 999;
          var isAtLocation = pDist <= 8.5;

          if (isAtLocation) {
            // Berada langsung di lokasi fisik outlet -> Tombol Beli Aktif
            var buyBtn = document.createElement('button');
            buyBtn.style.cssText = 'flex:1;background:linear-gradient(135deg,#00e676,#00b248);border:none;color:#000;font-weight:900;padding:9px;border-radius:6px;cursor:pointer;font-size:11px;transition:all 0.15s;box-shadow:0 0 12px rgba(0,230,118,0.5);';
            buyBtn.textContent = 'BELI CABANG INI (Rp ' + def.price.toLocaleString('id-ID') + ')';
            (function (oid) {
              buyBtn.addEventListener('click', function () { buyOutlet(oid); });
            })(id);
            actionsBox.appendChild(buyBtn);
            navButtons.push(buyBtn);
          } else {
            // Berada di kantor pusat atau tempat lain -> Wajib survei lokasi fisik
            var gpsBtn = document.createElement('button');
            gpsBtn.style.cssText = 'flex:1;background:rgba(255,152,0,0.15);border:1px dashed #ff9800;color:#ffb74d;font-weight:bold;padding:8px;border-radius:6px;cursor:pointer;font-size:11px;transition:all 0.15s;';
            gpsBtn.textContent = '📍 DATANGI LOKASI UNTUK MEMBELI (' + Math.round(pDist) + 'm)';
            (function (oid, ox, oz, oname) {
              gpsBtn.addEventListener('click', function () {
                if (GAME.nav && GAME.nav.setDest) GAME.nav.setDest(ox, oz);
                closeDashboard();
                if (GAME.hud && GAME.hud.message) {
                  GAME.hud.message('Rute GPS dipasang ke ' + oname + '. Kunjungi langsung lokasi untuk membeli kavling!', 4.5);
                }
              });
            })(id, def.pos.x, def.pos.z, def.name);
            actionsBox.appendChild(gpsBtn);
            navButtons.push(gpsBtn);
          }
        } else {
          // Collect Till Button
          var collBtn = document.createElement('button');
          collBtn.style.cssText = 'flex:1;background:rgba(0,230,118,0.2);border:1px solid #00e676;color:#00e676;font-weight:bold;padding:7px;border-radius:6px;cursor:pointer;font-size:11px;transition:all 0.15s;';
          collBtn.textContent = 'AMBIL KAS (' + (tillCash > 0 ? 'Rp ' + tillCash.toLocaleString('id-ID') : 'KOSONG') + ')';
          collBtn.disabled = tillCash <= 0;
          (function (oid) {
            collBtn.addEventListener('click', function () { collectTill(oid); });
          })(id);
          actionsBox.appendChild(collBtn);
          navButtons.push(collBtn);

          // Upgrade Button (if not max tier)
          if (tIdx < def.tiers.length - 1) {
            var nextTier = def.tiers[tIdx + 1];
            var upBtn = document.createElement('button');
            upBtn.style.cssText = 'flex:1;background:rgba(255,215,0,0.2);border:1px solid #ffd700;color:#ffd700;font-weight:bold;padding:7px;border-radius:6px;cursor:pointer;font-size:11px;transition:all 0.15s;';
            upBtn.textContent = 'UPGRADE TIER ' + nextTier.tier + ' (Rp ' + tierObj.upCost.toLocaleString('id-ID') + ')';
            (function (oid, cost) {
              upBtn.addEventListener('click', function () { upgradeOutlet(oid, cost); });
            })(id, tierObj.upCost);
            actionsBox.appendChild(upBtn);
            navButtons.push(upBtn);
          }
        }
      }
    }

    // Attach mouse hover sync for all interactive buttons
    for (var bi = 0; bi < navButtons.length; bi++) {
      (function (idx) {
        navButtons[idx].addEventListener('mouseenter', function () {
          navFocusIndex = idx;
          updateNavHighlight();
        });
      })(bi);
    }

    if (navFocusIndex >= navButtons.length) navFocusIndex = 0;
    updateNavHighlight();
  }

  // ---------------------------------------------------------------------------
  // BUSINESS TRANSACTIONS
  // ---------------------------------------------------------------------------
  function buyOutlet(outletId) {
    var def = OUTLETS[outletId];
    var P = GAME.player;
    if (!def || !P) return;

    // Cek keberadaan fisik di lokasi cabang (harus berada di radius kavling)
    var dist = Math.hypot(P.pos.x - def.pos.x, P.pos.z - def.pos.z);
    if (dist > 8.5) {
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('Kamu harus datang langsung ke lokasi ' + def.name + ' untuk membelinya!', 4);
      }
      if (GAME.nav && GAME.nav.setDest) {
        GAME.nav.setDest(def.pos.x, def.pos.z);
      }
      if (isOpen) closeDashboard();
      return;
    }

    var cost = def.price || 0;
    if ((P.cash || 0) < cost) {
      if (GAME.hud && GAME.hud.message) GAME.hud.message('Uang kas tidak cukup untuk beli ' + def.name + ' (Butuh Rp ' + cost.toLocaleString('id-ID') + ')', 3.5);
      if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
      return;
    }

    GAME.addCash(-cost);
    var save = getSaveData();
    save.outlets[outletId].owned = true;
    save.outlets[outletId].tier = 1;
    save.outlets[outletId].till = 80;
    saveEmpire();

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🎉 SELAMAT! ' + def.name + ' RESMI DIBUKA & MILIK JOHAN!', 4.5);
    }
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
    if (GAME.haptics && GAME.haptics.win) GAME.haptics.win();

    if (isOpen) updateDashboardUI();
  }

  function upgradeOutlet(outletId, cost) {
    var def = OUTLETS[outletId];
    var P = GAME.player;
    if (!def || !P) return;

    if ((P.cash || 0) < cost) {
      if (GAME.hud && GAME.hud.message) GAME.hud.message('Uang kas tidak cukup! Butuh Rp ' + cost.toLocaleString('id-ID'), 3.5);
      if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
      return;
    }

    GAME.addCash(-cost);
    var save = getSaveData();
    save.outlets[outletId].tier = (save.outlets[outletId].tier || 1) + 1;
    saveEmpire();

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('⭐ UPGRADE SUKSES! ' + def.name + ' Naik ke Tier ' + save.outlets[outletId].tier + '!', 4);
    }
    if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();

    updateDashboardUI();
  }

  function collectTill(outletId) {
    var save = getSaveData();
    var oData = save.outlets[outletId];
    if (!oData || (oData.till || 0) <= 0) return;

    var cash = Math.floor(oData.till);
    oData.till = 0;
    save.totalEarned = (save.totalEarned || 0) + cash;
    GAME.addCash(cash);
    saveEmpire();

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('💰 Setoran ' + OUTLETS[outletId].name + ' Cair: +Rp ' + cash.toLocaleString('id-ID'), 3.5);
    }
    if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();

    updateDashboardUI();
  }

  function collectAllVault() {
    var save = getSaveData();
    var total = Math.floor(save.vault || 0);

    for (var id in save.outlets) {
      if (save.outlets[id].owned && save.outlets[id].till > 0) {
        total += Math.floor(save.outlets[id].till);
        save.outlets[id].till = 0;
      }
    }

    if (total <= 0) {
      if (GAME.hud && GAME.hud.message) GAME.hud.message('Brankas Pusat masih kosong. Tunggu omzet harian masuk!', 3);
      return;
    }

    save.vault = 0;
    save.totalEarned = (save.totalEarned || 0) + total;
    GAME.addCash(total);
    saveEmpire();

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('👑 TOTAL SETORAN KERAJAAN PIZZA CAIR: +Rp ' + total.toLocaleString('id-ID'), 4.5);
    }
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
    if (GAME.haptics && GAME.haptics.checkpoint) GAME.haptics.checkpoint();

    updateDashboardUI();
  }

  // ---------------------------------------------------------------------------
  // ALLIED HAP DELIVERY FLEET (BODYGUARD & ESCORT CONVOY)
  // ---------------------------------------------------------------------------
  function summonEscortCouriers() {
    var P = GAME.player;
    if (!P || !P.pos) return;

    // Remove existing couriers before summoning fresh squad
    if (GAME.vehicles && GAME.vehicles.removeCar) {
      for (var ci = 0; ci < activeCouriers.length; ci++) {
        var oldCar = activeCouriers[ci];
        if (oldCar && !oldCar.dead) GAME.vehicles.removeCar(oldCar);
      }
    }
    activeCouriers.length = 0;

    var head = (P.inCar && P.car) ? P.car.heading : (P.heading || 0);
    var fwdX = Math.sin(head), fwdZ = Math.cos(head);
    var rgtX = fwdZ, rgtZ = -fwdX;
    var px = (P.inCar && P.car) ? P.car.pos.x : P.pos.x;
    var pz = (P.inCar && P.car) ? P.car.pos.z : P.pos.z;

    if (GAME.vehicles && GAME.vehicles.spawnCar) {
      // Courier 1 (Left Wing - Gold HAP Bike)
      var c1 = GAME.vehicles.spawnCar('motorcycle', px - fwdX * 6 - rgtX * 3.5, pz - fwdZ * 6 - rgtZ * 3.5, head, {
        occupied: 'ai',
        mission: true,
        color: 0xff9800,
        ai: { mode: 'escort' }
      });
      // Courier 2 (Right Wing - Crimson HAP Bike)
      var c2 = GAME.vehicles.spawnCar('motorcycle', px - fwdX * 6 + rgtX * 3.5, pz - fwdZ * 6 + rgtZ * 3.5, head, {
        occupied: 'ai',
        mission: true,
        color: 0xff2f7a,
        ai: { mode: 'escort' }
      });

      var wings = [-1, 1];
      var newCouriers = [c1, c2];
      for (var k = 0; k < newCouriers.length; k++) {
        var c = newCouriers[k];
        if (c) {
          c.ai = { mode: 'escort' };
          c.wing = wings[k];
          c.isEscortCourier = true;
          c.unstickT = 0;
          c.reverseT = 0;
          c.aiSteer = 0;
          c.shootCooldown = 0.2 + Math.random() * 0.3;
          c.hp = 300;
          if (c.spec) {
            c.spec.maxSpeed = 38;
            c.spec.accel = 26;
            c.spec.turn = 4.2;
            c.spec.grip = 4.8;
          }
          activeCouriers.push(c);
        }
      }

      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🛵 Skuad Kurir HAP Pizza Merapat! Siap kawal perjalanan Bos Johan.', 4);
      }
      if (GAME.audio && GAME.audio.honk) GAME.audio.honk();
    }
    closeDashboard();
  }

  // ---------------------------------------------------------------------------
  // REAL-TIME TICK LOOP (ACCRUAL, ANIMATIONS & COMBAT DEFENSE)
  // ---------------------------------------------------------------------------
  var saveCooldown = 0;

  function update(dt) {
    if (!GAME.started) return;

    var save = getSaveData();
    var P = GAME.player;
    if (!P || !P.pos) return;

    // 1. Accrue daily trade revenue
    var daySeconds = GAME.DAY_SECONDS || 720;
    for (var id in OUTLETS) {
      var def = OUTLETS[id];
      var oData = save.outlets[id];
      if (oData && oData.owned) {
        var dailyRate = getDailyIncome(id);
        var tIdx = Math.max(0, Math.min(def.tiers.length - 1, (oData.tier || 1) - 1));
        var maxDays = def.tiers[tIdx].maxDays || 3;
        var maxTill = dailyRate * maxDays;

        // Local till gets 80%, Central Vault gets 20% royalty
        var incomeThisTick = (dailyRate * dt) / daySeconds;
        oData.till = Math.min(maxTill, (oData.till || 0) + incomeThisTick * 0.8);
        save.vault = (save.vault || 0) + incomeThisTick * 0.2;
      }
    }

    saveCooldown -= dt;
    if (saveCooldown <= 0) {
      saveCooldown = 25;
      saveEmpire();
    }

    // 2. Animate 3D Floating Pizzas & Vault Wheel
    var t = performance.now() * 0.002;
    for (var i = 0; i < markerMeshes.length; i++) {
      var m = markerMeshes[i];
      m.rotation.y = t * 1.5 + i;
      m.position.y = m.userData.basePosY + Math.sin(t * 2.5 + i) * 0.18;
      if (m.userData.halo) {
        m.userData.halo.rotation.z = -t * 1.2;
      }
      if (m.userData.groundRing) {
        var oD = save.outlets[m.userData.id];
        var isOwned = oD && oD.owned;
        var hasCash = isOwned && (oD.till || 0) > 0;
        // Hijau terang bila ada uang kas / dijual (For Sale), Emas bila milik Johan
        m.userData.groundRing.material.color.setHex(hasCash ? 0x00e676 : (isOwned ? 0xffb300 : 0x00e676));
        m.userData.groundRing.scale.setScalar(1.0 + Math.sin(t * 3.5 + i) * 0.08);
      }
    }

    // 3. Proximity Check (Auto-collect or Open Dashboard)
    var nearOutlet = null;
    var nearDist = 999;
    for (var oid in OUTLETS) {
      var oDef = OUTLETS[oid];
      var dist = Math.hypot(P.pos.x - oDef.pos.x, P.pos.z - oDef.pos.z);
      if (dist < 4.8 && dist < nearDist) {
        nearDist = dist;
        nearOutlet = oDef;
      }
    }

    // Also check Central Vault at Sitirejo
    var vDist = Math.hypot(P.pos.x - (-353.5), P.pos.z - (-359.5));
    var isNearVault = vDist < 3.8;

    if (nearOutlet || isNearVault) {
      if (promptHintEl) {
        promptHintEl.style.display = 'flex';
        var hintLabel = document.getElementById('pem-hint-text');
        if (hintLabel) {
          if (isNearVault) {
            hintLabel.innerHTML = 'Tekan <b>[E / Y]</b> Buka Brankas Pusat HAP Pizza (Rp ' + Math.floor(save.vault || 0).toLocaleString('id-ID') + ')';
          } else if (nearOutlet) {
            var isO = save.outlets[nearOutlet.id] && save.outlets[nearOutlet.id].owned;
            hintLabel.innerHTML = isO
              ? 'Tekan <b>[E / Y]</b> Kelola ' + nearOutlet.name
              : 'Tekan <b>[E / Y]</b> Beli Cabang ' + nearOutlet.name + ' (Rp ' + nearOutlet.price.toLocaleString('id-ID') + ')';
          }
        }
      }

      // Check input key (E / Enter / Gamepad Y)
      var openKey = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter') || GAME.keyPressed('KeyJ'))) ||
        (GAME.pad && GAME.pad.btnY) ||
        (GAME.input && GAME.input.touch && GAME.input.touch.job);

      if (openKey && !isOpen) {
        if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
        if (nearOutlet && !(save.outlets[nearOutlet.id] && save.outlets[nearOutlet.id].owned)) {
          // Beli langsung di lokasi fisik
          buyOutlet(nearOutlet.id);
        } else {
          openDashboard();
        }
      }
    } else {
      if (promptHintEl && promptHintEl.style.display !== 'none') {
        promptHintEl.style.display = 'none';
      }
    }

    // 4. Modal Navigation & Input while Dashboard is Open
    if (isOpen) {
      padNavCooldown -= dt;
      var pad = GAME.pad;
      if (pad && pad.on) {
        // Close on B / Y / Start
        if (pad.btnB || pad.btnY || (pad.sent && (pad.sent[9] || pad.sent[1]))) {
          closeDashboard();
          return;
        }

        // Action on A (Xbox) / Cross
        if (pad.btnA) {
          if (!padAWasPressed) {
            padAWasPressed = true;
            if (navButtons[navFocusIndex]) {
              navButtons[navFocusIndex].click();
              if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
            }
          }
        } else {
          padAWasPressed = false;
        }

        // Directional Navigation on D-Pad or Left Stick
        if (padNavCooldown <= 0) {
          if (pad.dpadDown || pad.ly > 0.4 || pad.dpadRight || pad.lx > 0.4) {
            stepNav(1);
            padNavCooldown = 0.22;
          } else if (pad.dpadUp || pad.ly < -0.4 || pad.dpadLeft || pad.lx < -0.4) {
            stepNav(-1);
            padNavCooldown = 0.22;
          }
        }
      }
    }

    // 5. Allied Courier Bodyguard Driving AI & Balanced Defensive Convoy
    escortShoutCooldown -= dt;
    if (activeCouriers.length > 0) {
      var isPlayerInCar = !!(P.inCar && P.car);
      var leaderPos = isPlayerInCar ? P.car.pos : P.pos;
      var leaderHead = isPlayerInCar ? P.car.heading : (P.heading || 0);
      var leaderSpeed = isPlayerInCar ? P.car.speed : (P.speed || 0);
      var fwdX = Math.sin(leaderHead), fwdZ = Math.cos(leaderHead);
      var rgtX = fwdZ, rgtZ = -fwdX;

      // Scan hostile threats within close defensive perimeter (24m)
      var threatTarget = null;
      var minThreatDist = 24;
      var wanted = (GAME.police && GAME.police.wanted) ? GAME.police.wanted : 0;

      // Only engage police vehicles if high wanted level (3+ stars) and actively closing in
      if (wanted >= 3 && GAME.world && GAME.world.cars) {
        var allCars = GAME.world.cars;
        for (var cIdx = 0; cIdx < allCars.length; cIdx++) {
          var wc = allCars[cIdx];
          if (!wc || wc.dead || !wc.isPolice) continue;
          var cd = Math.hypot(wc.pos.x - leaderPos.x, wc.pos.z - leaderPos.z);
          if (cd < minThreatDist) {
            minThreatDist = cd;
            threatTarget = wc;
          }
        }
      }

      // Check hostile peds who are actively attacking Johan or high-star chase cops
      if (GAME.world && GAME.world.peds) {
        var allPeds = GAME.world.peds;
        for (var pi = 0; pi < allPeds.length; pi++) {
          var wp = allPeds[pi];
          if (!wp || wp.dead || wp.gone) continue;
          // Guard only fires if target is attacking Johan, or high-wanted chase cop (3+ stars)
          var isAttacker = (wp.state === 'attack');
          var isChaseCop = (wanted >= 3 && wp.cop && wp.state === 'chase');
          if (isAttacker || isChaseCop) {
            var pd = Math.hypot(wp.pos.x - leaderPos.x, wp.pos.z - leaderPos.z);
            if (pd < minThreatDist) {
              minThreatDist = pd;
              threatTarget = wp;
            }
          }
        }
      }

      for (var ci = activeCouriers.length - 1; ci >= 0; ci--) {
        var cCar = activeCouriers[ci];

        // Courier is down if vehicle exploded, sunk, or rider was killed/knocked off (no riderMesh or not occupied)
        var riderDead = !cCar || cCar.dead || cCar.sinking || cCar.occupied !== 'ai' || !cCar.riderMesh;
        if (riderDead) {
          if (cCar) {
            cCar.ai = null;
            cCar.isEscortCourier = false;
            if (cCar.controls) {
              cCar.controls.throttle = 0;
              cCar.controls.steer = 0;
              cCar.controls.handbrake = true;
            }
            cCar.speed = 0;
          }
          activeCouriers.splice(ci, 1);
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('⚠️ Kurir Pengawal HAP Tumbang!', 3.0);
          }
          continue;
        }

        // Formation slot target:
        // Left wing (wing = -1): 3.6m to left, 5m behind Johan
        // Right wing (wing = 1): 3.6m to right, 5m behind Johan
        var sideDist = (cCar.wing || 1) * 3.6;
        var backDist = isPlayerInCar ? 6.0 : 4.2;
        var slotX = leaderPos.x - fwdX * backDist + rgtX * sideDist;
        var slotZ = leaderPos.z - fwdZ * backDist + rgtZ * sideDist;

        var toSlotX = slotX - cCar.pos.x, toSlotZ = slotZ - cCar.pos.z;
        var slotDist = Math.hypot(toSlotX, toSlotZ);
        var distToLeader = Math.hypot(leaderPos.x - cCar.pos.x, leaderPos.z - cCar.pos.z);

        // Catchup teleport if fallen drastically behind (> 80m)
        if (distToLeader > 80) {
          cCar.pos.x = slotX;
          cCar.pos.z = slotZ;
          cCar.pos.y = leaderPos.y + 0.2;
          cCar.heading = leaderHead;
          cCar.speed = leaderSpeed;
          cCar.unstickT = 0;
          cCar.reverseT = 0;
          continue;
        }

        // Unstick reverse logic when stuck against building / obstacle
        if (Math.abs(cCar.speed) < 1.0 && slotDist > 4.5) {
          cCar.unstickT = (cCar.unstickT || 0) + dt;
        } else {
          cCar.unstickT = 0;
        }
        if (cCar.unstickT > 1.2) {
          cCar.reverseT = 0.85;
          cCar.unstickT = 0;
        }

        cCar.controls = cCar.controls || { throttle: 0, steer: 0, handbrake: false };

        if (cCar.reverseT > 0) {
          cCar.reverseT -= dt;
          cCar.controls.throttle = -1.0;
          cCar.controls.steer = (cCar.wing > 0 ? 0.75 : -0.75);
          cCar.controls.handbrake = false;
        } else {
          // Steer towards formation slot
          var targetAngle = Math.atan2(toSlotX, toSlotZ);
          var dh = U.wrapPI(targetAngle - cCar.heading);
          var rawSteer = U.clamp(dh * 2.6, -1, 1);
          cCar.aiSteer = U.lerp(cCar.aiSteer || 0, rawSteer, Math.min(1, dt * 7.5));
          cCar.controls.steer = cCar.aiSteer;

          // Throttle calculation
          if (slotDist > 9.0 || leaderSpeed > 12.0) {
            cCar.controls.throttle = 1.0;
            cCar.controls.handbrake = false;
          } else if (slotDist > 2.8) {
            var targetSp = Math.max(leaderSpeed + 4.0, 10.0);
            cCar.controls.throttle = cCar.speed < targetSp ? 0.85 : 0.2;
            cCar.controls.handbrake = false;
          } else {
            // Reached near slot
            if (!isPlayerInCar && leaderSpeed < 0.8) {
              cCar.controls.throttle = cCar.speed > 0.8 ? -0.5 : 0;
              cCar.controls.handbrake = cCar.speed <= 0.8;
            } else {
              cCar.controls.throttle = cCar.speed > leaderSpeed ? -0.2 : 0.3;
              cCar.controls.handbrake = false;
            }
          }
        }

        // Controlled defensive fire against genuine attackers
        if (threatTarget) {
          cCar.shootCooldown = (cCar.shootCooldown || 0) - dt;
          if (cCar.shootCooldown <= 0) {
            cCar.burstCount = (cCar.burstCount || 0) + 1;
            if (cCar.burstCount < 3) {
              cCar.shootCooldown = 0.16; // rapid bullet within 3-round burst
            } else {
              cCar.burstCount = 0;
              cCar.shootCooldown = 1.6 + Math.random() * 0.8; // pause between bursts
            }

            if (GAME.combat && GAME.combat.npcShoot) {
              GAME.combat.npcShoot(cCar.pos.x, cCar.pos.y + 0.9, cCar.pos.z, 0.65, 10, cCar, threatTarget);
            }

            if (escortShoutCooldown <= 0) {
              escortShoutCooldown = 14;
              if (GAME.hud && GAME.hud.message) {
                GAME.hud.message('🛵 Kurir HAP: "Bos Johan diserang! Buka tembakan pertahanan!"', 3.0);
              }
              if (GAME.audio && GAME.audio.honk) GAME.audio.honk();
            }
          }
        } else {
          cCar.burstCount = 0;
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // MINIMAP & FULL MAP BLIP REGISTRY
  // ---------------------------------------------------------------------------
  function blips() {
    var save = getSaveData();
    var list = [];

    for (var id in OUTLETS) {
      var def = OUTLETS[id];
      var oData = save.outlets[id] || { owned: false, till: 0 };
      var isOwned = oData && oData.owned;
      var hasCash = isOwned && (oData.till || 0) > 200;
      var blipColor = !isOwned ? '#00e676' : (hasCash ? '#ffe14f' : '#ff9800');
      var blipLabel = !isOwned ? '$' : (hasCash ? '💰' : '🍕');
      var blipName = (!isOwned ? '[DIJUAL] ' : '') + def.name + (!isOwned ? ' (Rp ' + def.price.toLocaleString('id-ID') + ')' : '');

      list.push({
        id: 'pem_' + id,
        x: def.pos.x,
        z: def.pos.z,
        name: blipName,
        color: blipColor,
        label: blipLabel,
        special: true,
        home: true,
        owned: isOwned,
        hasCash: hasCash
      });
    }

    // Central Vault Marker at Sitirejo
    list.push({
      id: 'pem_vault',
      x: -353.5,
      z: -359.5,
      name: 'BRANKAS PUSAT HAP PIZZA (SITIREJO)',
      color: '#ffd700',
      label: '👑',
      special: true,
      home: true,
      hasCash: (save.vault || 0) > 1000
    });

    return list;
  }

  return {
    init: init,
    update: update,
    openDashboard: openDashboard,
    closeDashboard: closeDashboard,
    buyOutlet: buyOutlet,
    upgradeOutlet: upgradeOutlet,
    collectTill: collectTill,
    collectAllVault: collectAllVault,
    summonEscortCouriers: summonEscortCouriers,
    blips: blips,
    getDailyIncome: getDailyIncome,
    getTotalDailyIncome: getTotalEmpireDailyIncome,
    key: key,
    get OUTLETS() { return OUTLETS; },
    get isOpen() { return isOpen; }
  };
})();
