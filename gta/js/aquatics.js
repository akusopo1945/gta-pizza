/**
 * HAP PIZZA - GTA VI AQUATICS (FISHING, 3D DIVING, SUNKEN SHIPWRECK & TREASURE)
 * - Complete GTA VI Style Aquatic System for Neon Mayhem
 * - 1. Pro Fishing Rod & Bobber System with Cast Charge, Wave Ripples, Bite Alerts & Tension Minigame.
 * - 2. Subsurface 3D Diving with Full Depth Swimming (Space to Ascend, C to Descend), Oxygen Bar & Drowning Hazard.
 * - 3. Massive 3D Sunken Galleon Shipwreck at Suramadu Strait with broken ribs, captain cabin, cannons & kelp.
 * - 4. Glowing Sunken Treasure Chests in deep seabed with cash & jewel loot.
 * - 5. Dynamic 3D Swimming Marine Life (Yellowfin, Reef Fish, Manta Rays, Sharks).
 * - 6. Pneumatic Speargun Weapon for underwater hunting and defense.
 * - 7. HAP Pizza Kitchen Synergy: Send fresh fish to boost outlet daily revenue +30%!
 */

GAME.aquatics = (function () {
  var sceneRef = null;
  var rootGroup = null;

  // ---------------------------------------------------------------------------
  // SPECIES REGISTRY & RARITY
  // ---------------------------------------------------------------------------
  var FISH_SPECIES = [
    { id: 'mujair', name: 'Ikan Mujair Wagir', rarity: 'Common', color: '#a0aab2', weight: [0.8, 2.2], price: 45, desc: 'Ikan air tawar khas saluran irigasi Wagir, gurih digoreng garing.' },
    { id: 'nila', name: 'Nila Merah Malang', rarity: 'Common', color: '#e57373', weight: [1.1, 2.8], price: 60, desc: 'Nila air tawar segar favorit warung lesehan kota Malang.' },
    { id: 'lele', name: 'Lele Babon Kepanjen', rarity: 'Uncommon', color: '#616161', weight: [2.5, 6.2], price: 95, desc: 'Lele raksasa sungai Brantas Kepanjen dengan kumis panjang dan tarikan bertenaga.' },
    { id: 'kerapu', name: 'Kerapu Cantang Madura', rarity: 'Uncommon', color: '#81c784', weight: [3.0, 7.5], price: 210, desc: 'Kerapu karang eksotis bernilai tinggi dari bebatuan karang Bangkalan.' },
    { id: 'kakap', name: 'Kakap Merah Suramadu', rarity: 'Rare', color: '#ff5252', weight: [4.5, 11.0], price: 520, desc: 'Ikan predator laut dalam di bawah tiang jembatan Suramadu. Daging tebal dan manis.' },
    { id: 'gabus', name: 'Gabus Monster Snakehead', rarity: 'Rare', color: '#795548', weight: [4.0, 9.8], price: 480, desc: 'Predator purba air tawar Malang selatan. Tenaga tarikan sangat liar!' },
    { id: 'pari', name: 'Pari Neon Selat Madura', rarity: 'Epic', color: '#00e5ff', weight: [8.0, 18.5], price: 1250, desc: 'Ikan pari langka dengan corak bioluminescent bercahaya di dasar selat.' },
    { id: 'tuna', name: 'Tuna Sirip Kuning Madura', rarity: 'Epic', color: '#ffd700', weight: [12.0, 26.0], price: 1600, desc: 'Perenang cepat samudra selat, bahan baku premium sushi dan pizza seafood.' },
    { id: 'hiu', name: 'Hiu Martil Monster Madura', rarity: 'Legendary', color: '#b388ff', weight: [35.0, 68.0], price: 5000, desc: 'Penguasa mistis laut dalam Madura! Tarikan super dahsyat pemburu kapal.' },
    { id: 'loot_wallet', name: 'Dompet Basah Kartel', rarity: 'Mystery Loot', color: '#ffd54f', weight: [0.5, 0.5], price: 350, isLoot: true, desc: 'Dompet kulit hanyut berlumut berisi uang tunai basah!' },
    { id: 'loot_chest', name: 'Peti Kayu Bajak Laut', rarity: 'Mystery Loot', color: '#ffb300', weight: [15.0, 15.0], price: 1800, isLoot: true, desc: 'Peti kayu tua berisi perhiasan emas dan koin kuno.' }
  ];

  // ---------------------------------------------------------------------------
  // STATE MANAGEMENT
  // ---------------------------------------------------------------------------
  // 1. Diving State
  var diving = {
    active: false,
    oxygen: 35.0,
    maxOxygen: 35.0,
    hasScuba: false,
    depth: 0,
    bubbleTimer: 0,
    drownTimer: 0,
    heartbeatAudio: null,
    ambientAudio: null,
    surfacePromptShown: false,
    camMode: 0, // 0 = 3rd Person Underwater Chase Cam, 1 = 1st Person Scuba Mask POV
    flashlight: null,
    flashlightTarget: null,
    breathSoundTimer: 0,
    lastR3: false
  };

  // 2. Fishing State
  var fishing = {
    active: false,
    state: 'idle', // 'idle', 'aiming', 'cast', 'waiting', 'bite', 'reeling', 'caught'
    castPower: 0,
    castDir: 1,
    bobberPos: { x: 0, y: 0, z: 0 },
    bobberVelY: 0,
    bobberMesh: null,
    lineMesh: null,
    rippleMesh: null,
    rodMesh: null,
    biteTimer: 0,
    strikeTimer: 0,
    fishDist: 0,
    fishMaxDist: 0,
    tension: 0,
    fishPullDir: 0,
    fishPullTimer: 0,
    targetSpecies: null,
    targetWeight: 0,
    caughtData: null
  };

  // 3. Sunken World Objects & Easter Eggs
  var shipwreckMesh = null;
  var treasureChests = [];
  var swimmingFish = [];
  var underwaterBubbles = [];
  var sharks = [];
  var ufoData = { pos: { x: 860.0, y: -14.2, z: -130.0 }, opened: false, mesh: null, ring: null, beam: null };
  var smugglerCaveData = {
    mouthPos: { x: 680.0, y: -8.5, z: 90.0 },
    bunkerPos: { x: 680.0, y: 1.5, z: 110.0 },
    poolExitPos: { x: 680.0, y: -7.0, z: 82.0 },
    lootOpened: false,
    mesh: null,
    bunkerMesh: null
  };

  // 4. UI Elements
  var aquaticHUD = null;
  var oxygenBarContainer = null;
  var oxygenBarFill = null;
  var fishingHUD = null;
  var tensionNeedle = null;
  var tensionBar = null;
  var fishDistLabel = null;
  var catchModalEl = null;
  var underwaterOverlay = null;
  var maskOverlay = null;
  var sharkDeathOverlay = null;
  var bloodVignette = null;
  var sharkWastedCard = null;

  // ---------------------------------------------------------------------------
  // INITIALIZATION
  // ---------------------------------------------------------------------------
  function init(scene) {
    sceneRef = scene || (window.GAME && window.GAME.scene);
    if (!sceneRef) return;

    rootGroup = new THREE.Group();
    rootGroup.name = 'aquatics_world';

    // 1. Build Sunken Galleon Shipwreck in Madura Strait (Deep channel)
    buildSunkenShipwreck(520.0, -11.5, -55.0);

    // 2. Build 3 Underwater Glowing Treasure Chests
    createTreasureChest(1, 524.5, -11.0, -58.0, 7500, 'Peti Kapten Galleon Suramadu');
    createTreasureChest(2, 720.0, -8.5, 135.0, 4800, 'Peti Karang Pesisir Madura');
    createTreasureChest(3, 290.0, -7.5, -175.0, 5600, 'Peti Jangkar Tua Selat');

    // 2b. Build Submerged UFO, Smuggler Cavern & Physical Walk-in Dive Container
    buildSubmergedUFO(860.0, -14.2, -130.0);
    buildSmugglerUnderwaterCave(680.0, -8.5, 90.0);
    buildPhysicalDiveContainer(472.0, 0.5, -22.0);

    // 3. Build Swimming Fish Schools & Apex Predator Sharks
    spawnSwimmingMarineLife();
    spawnPredatorSharks();

    // 3b. Underwater Flashlight Spotlight
    initUnderwaterFlashlight();

    // 4. Build Fishing Equipment 3D Meshes (Rod, Bobber, Line, Ripples)
    buildFishingMeshes();

    sceneRef.add(rootGroup);

    // 5. Create DOM Overlays & HUD Elements
    createDOMInterface();
  }

  // ---------------------------------------------------------------------------
  // 3D WORLD ASSETS: SUNKEN SHIPWRECK & TREASURE CHESTS
  // ---------------------------------------------------------------------------
  function buildSunkenShipwreck(x, y, z) {
    shipwreckMesh = new THREE.Group();
    shipwreckMesh.position.set(x, y, z);
    shipwreckMesh.rotation.y = 0.45;
    shipwreckMesh.rotation.z = 0.08; // tilted in the sea floor mud

    var woodMat = new THREE.MeshStandardMaterial({
      color: 0x241d17,
      roughness: 0.95,
      metalness: 0.1
    });

    var mossMat = new THREE.MeshStandardMaterial({
      color: 0x1c382b,
      roughness: 0.9,
      metalness: 0.05
    });

    var bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x7c5828,
      roughness: 0.4,
      metalness: 0.8
    });

    // Hull Keel & Bottom Plank
    var hullGeo = new THREE.BoxGeometry(26, 4.5, 7.8);
    var hull = new THREE.Mesh(hullGeo, woodMat);
    hull.position.set(0, 2.2, 0);
    shipwreckMesh.add(hull);

    // Broken Wooden Rib Frames (Ship Skeleton)
    for (var r = -11; r <= 11; r += 2.4) {
      var ribL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 0.45), woodMat);
      ribL.position.set(r, 4.0, -3.8);
      ribL.rotation.z = (Math.random() - 0.5) * 0.25;
      ribL.rotation.x = -0.3;
      shipwreckMesh.add(ribL);

      var ribR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.8, 0.45), woodMat);
      ribR.position.set(r, 4.0, 3.8);
      ribR.rotation.z = (Math.random() - 0.5) * 0.25;
      ribR.rotation.x = 0.3;
      shipwreckMesh.add(ribR);
    }

    // Captain's Cabin (Stern Shelter)
    var cabinGeo = new THREE.BoxGeometry(7.5, 4.2, 7.2);
    var cabin = new THREE.Mesh(cabinGeo, woodMat);
    cabin.position.set(-9.5, 4.3, 0);
    shipwreckMesh.add(cabin);

    // Cabin Doorway (Swimmable opening)
    var doorHole = new THREE.Mesh(new THREE.BoxGeometry(0.4, 2.6, 2.0), mossMat);
    doorHole.position.set(-5.6, 3.5, 0);
    shipwreckMesh.add(doorHole);

    // Fallen Main Mast (Lying diagonal across deck into mud)
    var mastGeo = new THREE.CylinderGeometry(0.32, 0.45, 18, 10);
    var mast = new THREE.Mesh(mastGeo, woodMat);
    mast.position.set(3, 3.5, 2.5);
    mast.rotation.z = 1.35;
    mast.rotation.y = 0.4;
    shipwreckMesh.add(mast);

    // 2 Bronze Cannons Half-Buried in Sand
    var cannonGeo = new THREE.CylinderGeometry(0.25, 0.38, 3.2, 10);
    var cannon1 = new THREE.Mesh(cannonGeo, bronzeMat);
    cannon1.position.set(2.5, 0.4, -4.5);
    cannon1.rotation.z = 1.4;
    cannon1.rotation.y = 0.6;
    shipwreckMesh.add(cannon1);

    var cannon2 = new THREE.Mesh(cannonGeo, bronzeMat);
    cannon2.position.set(-2.0, 0.4, 4.8);
    cannon2.rotation.z = 1.5;
    cannon2.rotation.y = -0.4;
    shipwreckMesh.add(cannon2);

    // Waving Kelp / Seaweed Beds around the Wreck
    for (var k = 0; k < 14; k++) {
      var kelpGeo = new THREE.BoxGeometry(0.12, 4.5 + Math.random() * 2, 0.45);
      var kelp = new THREE.Mesh(kelpGeo, mossMat);
      var kx = (Math.random() - 0.5) * 28;
      var kz = (Math.random() - 0.5) * 16;
      kelp.position.set(kx, 2.2, kz);
      kelp.userData = { baseY: 2.2, phase: Math.random() * Math.PI * 2 };
      shipwreckMesh.add(kelp);
    }

    rootGroup.add(shipwreckMesh);
  }

  function createTreasureChest(id, x, y, z, reward, label) {
    var chestGroup = new THREE.Group();
    chestGroup.position.set(x, y, z);

    var woodMat = new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.8 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85, roughness: 0.25 });

    // Chest Body
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.75, 0.8), woodMat);
    body.position.y = 0.38;
    chestGroup.add(body);

    // Chest Arched Lid
    var lid = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.2, 12, 1, false, 0, Math.PI), woodMat);
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.75;
    chestGroup.add(lid);

    // Gold Trim Bands
    var band1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.84), goldMat);
    band1.position.set(-0.35, 0.38, 0);
    chestGroup.add(band1);

    var band2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.78, 0.84), goldMat);
    band2.position.set(0.35, 0.38, 0);
    chestGroup.add(band2);

    // Glowing Golden Underwater Beacon Ring
    var beacon = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.1, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd700, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    beacon.rotation.x = Math.PI / 2;
    beacon.position.y = 0.05;
    chestGroup.add(beacon);

    rootGroup.add(chestGroup);

    treasureChests.push({
      id: id,
      pos: { x: x, y: y, z: z },
      reward: reward,
      label: label,
      mesh: chestGroup,
      beacon: beacon,
      opened: false
    });
  }

  function spawnSwimmingMarineLife() {
    swimmingFish = [];
    var fishColors = [0xffb300, 0x00e5ff, 0xff5252, 0x81c784, 0x90caf9];

    // Spawn 10 dynamic fish swimming in loops around the shipwreck
    for (var i = 0; i < 10; i++) {
      var fishG = new THREE.Group();
      var fColor = fishColors[i % fishColors.length];

      var fMat = new THREE.MeshStandardMaterial({
        color: fColor,
        roughness: 0.4,
        metalness: 0.3
      });

      // Fish Body
      var fBody = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 8), fMat);
      fBody.rotation.x = Math.PI / 2;
      fishG.add(fBody);

      // Tail Fin (Animated)
      var fTail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.35, 0.3), fMat);
      fTail.position.set(0, 0, -0.55);
      fishG.add(fTail);

      var radius = 12 + Math.random() * 22;
      var speed = 0.4 + Math.random() * 0.4;
      var depthY = -6.5 - Math.random() * 4.5;
      var center = { x: 520, z: -55 };

      fishG.position.set(center.x + radius, depthY, center.z);
      rootGroup.add(fishG);

      swimmingFish.push({
        group: fishG,
        tail: fTail,
        radius: radius,
        speed: speed,
        depthY: depthY,
        angle: (i / 10) * Math.PI * 2,
        center: center
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 3D EASTER EGGS: SUBMERGED ALIEN UFO & UNDERWATER SMUGGLER BUNKER
  // ---------------------------------------------------------------------------
  function buildSubmergedUFO(x, y, z) {
    var ufoGroup = new THREE.Group();
    ufoGroup.position.set(x, y, z);
    ufoGroup.rotation.z = 0.12;

    var discMat = new THREE.MeshStandardMaterial({
      color: 0x1c2833,
      metalness: 0.85,
      roughness: 0.2
    });

    // 1. Saucer Disk
    var saucer = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 9.2, 1.6, 24), discMat);
    saucer.position.y = 0.8;
    ufoGroup.add(saucer);

    // 2. Neon Plasma Ring
    var ring = new THREE.Mesh(
      new THREE.TorusGeometry(8.2, 0.22, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0x00ff88 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.8;
    ufoGroup.add(ring);
    ufoData.ring = ring;

    // 3. Cockpit Glass Dome
    var dome = new THREE.Mesh(
      new THREE.SphereGeometry(3.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: 0x00ff88,
        emissive: 0x00aa44,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.82
      })
    );
    dome.position.y = 1.55;
    ufoGroup.add(dome);

    // 4. Underside Plasma Tractor Cone
    var beam = new THREE.Mesh(
      new THREE.ConeGeometry(3.6, 6.0, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    beam.rotation.x = Math.PI;
    beam.position.y = -2.2;
    ufoGroup.add(beam);
    ufoData.beam = beam;

    // 5. Vertical Beacon Beam
    var beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 16, 8),
      new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.55 })
    );
    beacon.position.y = 7.5;
    ufoGroup.add(beacon);

    rootGroup.add(ufoGroup);
    ufoData.mesh = ufoGroup;
  }

  function buildSmugglerUnderwaterCave(x, y, z) {
    // 1. Underwater Cave Entrance Arch at (x, y, z)
    var caveGroup = new THREE.Group();
    caveGroup.position.set(x, y, z);

    var rockMat = new THREE.MeshStandardMaterial({
      color: 0x212121,
      roughness: 0.95,
      metalness: 0.05
    });

    var archL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.0, 2.5), rockMat);
    archL.position.set(-3.2, 2.5, 0);
    archL.rotation.z = 0.15;
    caveGroup.add(archL);

    var archR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 6.0, 2.5), rockMat);
    archR.position.set(3.2, 2.5, 0);
    archR.rotation.z = -0.15;
    caveGroup.add(archR);

    var archTop = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 2.8), rockMat);
    archTop.position.set(0, 5.2, 0);
    caveGroup.add(archTop);

    var portalRing = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 2.5, 16),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
    );
    portalRing.position.set(0, 2.5, 0.1);
    caveGroup.add(portalRing);

    for (var cl = -1; cl <= 1; cl += 2) {
      var lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
      lamp.position.set(cl * 2.8, 1.2, 0.4);
      caveGroup.add(lamp);
    }

    rootGroup.add(caveGroup);
    smugglerCaveData.mesh = caveGroup;

    // 2. The Dry Smuggler Bunker (Built inside cliff at 680, 1.5, 110)
    var bunkerG = new THREE.Group();
    bunkerG.position.set(smugglerCaveData.bunkerPos.x, smugglerCaveData.bunkerPos.y, smugglerCaveData.bunkerPos.z);

    var woodMat = new THREE.MeshStandardMaterial({ color: 0x4e342e, roughness: 0.8 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.85, roughness: 0.2 });

    var floorMain = new THREE.Mesh(new THREE.BoxGeometry(16, 0.4, 14), woodMat);
    floorMain.position.set(0, 0, 4);
    bunkerG.add(floorMain);

    var wallL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.0, 16), rockMat);
    wallL.position.set(-8.2, 2.8, 3);
    bunkerG.add(wallL);

    var wallR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 6.0, 16), rockMat);
    wallR.position.set(8.2, 2.8, 3);
    bunkerG.add(wallR);

    var wallBack = new THREE.Mesh(new THREE.BoxGeometry(17, 6.0, 0.8), rockMat);
    wallBack.position.set(0, 2.8, 11.2);
    bunkerG.add(wallBack);

    var roof = new THREE.Mesh(new THREE.BoxGeometry(17, 0.8, 16), rockMat);
    roof.position.set(0, 5.8, 3);
    bunkerG.add(roof);

    var poolRing = new THREE.Mesh(
      new THREE.RingGeometry(1.6, 2.4, 16),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide })
    );
    poolRing.rotation.x = Math.PI / 2;
    poolRing.position.set(0, 0.22, -6.0);
    bunkerG.add(poolRing);

    var chestBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.9), woodMat);
    chestBox.position.set(3.5, 0.6, 5.0);
    bunkerG.add(chestBox);

    var goldBars = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.5), goldMat);
    goldBars.position.set(3.5, 1.2, 5.0);
    bunkerG.add(goldBars);

    for (var tx = -5; tx <= 5; tx += 10) {
      var torch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 6), woodMat);
      torch.position.set(tx, 2.2, 9.5);
      bunkerG.add(torch);
      var flame = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff6d00 }));
      flame.position.set(tx, 2.7, 9.5);
      bunkerG.add(flame);
    }

    rootGroup.add(bunkerG);
    smugglerCaveData.bunkerMesh = bunkerG;

    // Solid floor for Smuggler Bunker (Napak & Tidak Tembus)
    var C = window.GAME && window.GAME.city;
    if (C && C.addSolid) {
      C.addSolid(smugglerCaveData.bunkerPos.x, smugglerCaveData.bunkerPos.z + 4.0, 16.0, 14.0, 1.5, 'building');
    }
  }

  // ---------------------------------------------------------------------------
  // PHYSICAL WALK-IN DIVE GEAR CONTAINER (KONTAINER ALAT OKSIGEN)
  // ---------------------------------------------------------------------------
  var diveContainerData = {
    pos: { x: 472.0, y: 0.5, z: -22.0 },
    mesh: null
  };

  function buildPhysicalDiveContainer(x, y, z) {
    var cGroup = new THREE.Group();
    cGroup.position.set(x, y, z);

    var containerMat = new THREE.MeshStandardMaterial({
      color: 0x00838f, // Marine teal shipping container
      metalness: 0.7,
      roughness: 0.35
    });

    var interiorMat = new THREE.MeshStandardMaterial({
      color: 0x263238,
      roughness: 0.8
    });

    var woodMat = new THREE.MeshStandardMaterial({
      color: 0x5d4037,
      roughness: 0.7
    });

    var o2Mat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00b0ff,
      emissiveIntensity: 0.6,
      metalness: 0.85
    });

    // 1. Solid Container Floor (Walkable & Napak)
    var floorMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.3, 10.0), woodMat);
    floorMesh.position.set(0, 0.15, 0);
    cGroup.add(floorMesh);

    // 2. Left Wall
    var wallL = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 10.0), containerMat);
    wallL.position.set(-2.05, 1.7, 0);
    cGroup.add(wallL);

    // 3. Right Wall
    var wallR = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 10.0), containerMat);
    wallR.position.set(2.05, 1.7, 0);
    cGroup.add(wallR);

    // 4. Back Wall
    var wallBack = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.2, 0.35), containerMat);
    wallBack.position.set(0, 1.7, -4.85);
    cGroup.add(wallBack);

    // 5. Roof
    var roofMesh = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 10.0), containerMat);
    roofMesh.position.set(0, 3.35, 0);
    cGroup.add(roofMesh);

    // 6. Front Doorway Pillars (leaves 2.4m wide walk-in opening in middle)
    var doorL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.2, 0.35), containerMat);
    doorL.position.set(-1.7, 1.7, 4.85);
    cGroup.add(doorL);

    var doorR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.2, 0.35), containerMat);
    doorR.position.set(1.7, 1.7, 4.85);
    cGroup.add(doorR);

    var doorTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 0.35), containerMat);
    doorTop.position.set(0, 3.0, 4.85);
    cGroup.add(doorTop);

    // 7. Interior Oxygen Tanks Rack (4 Glowing Scuba Cylinders)
    for (var i = -1.2; i <= 1.2; i += 0.8) {
      var tank = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.3, 10), o2Mat);
      tank.position.set(i, 1.4, -4.2);
      cGroup.add(tank);

      var valve = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.9 }));
      valve.position.set(i, 2.15, -4.2);
      cGroup.add(valve);
    }

    // Equipment Bench
    var bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, 0.9), interiorMat);
    bench.position.set(0, 0.45, -4.2);
    cGroup.add(bench);

    // Glowing Neon Beacon Ring on Floor
    var equipMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1.35, 16),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide })
    );
    equipMarker.rotation.x = Math.PI / 2;
    equipMarker.position.set(0, 0.32, -2.5);
    cGroup.add(equipMarker);

    // Overhead Sign
    var signBoard = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 0.15), new THREE.MeshStandardMaterial({ color: 0x00e5ff, roughness: 0.2 }));
    signBoard.position.set(0, 3.65, 4.9);
    cGroup.add(signBoard);

    rootGroup.add(cGroup);
    diveContainerData.mesh = cGroup;

    // 8. Connect Walkway Pier from Beach (x: 432) to Container Front (x: 472, z: -17.15)
    var walkwayGroup = new THREE.Group();
    var walkLen = x - 432;
    var walkMidX = (432 + x) / 2;
    var walkDeck = new THREE.Mesh(new THREE.BoxGeometry(walkLen, 0.25, 3.8), woodMat);
    walkDeck.position.set(walkMidX, 0.42, z + 4.85);
    walkwayGroup.add(walkDeck);

    // Wooden piles under pier
    for (var px = 435; px < x - 2; px += 7) {
      for (var pzOff = -1.6; pzOff <= 1.6; pzOff += 3.2) {
        var pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.5, 8), new THREE.MeshStandardMaterial({ color: 0x3e2723, roughness: 0.9 }));
        pile.position.set(px, -0.6, z + 4.85 + pzOff);
        walkwayGroup.add(pile);
      }
    }
    rootGroup.add(walkwayGroup);

    // Register 100% Solid Colliders & Walkable Decks with City (Napak, Kering & Tidak Tembus)
    var C = window.GAME && window.GAME.city;
    if (C) {
      if (C.addDeck) {
        // Container floor deck (prevents swimming inside container, groundY = 0.55)
        C.addDeck({ x: x, z: z, w: 4.8, len: 10.2, y0: 0.55, y1: 0.55, floor: false });
        // Walkway deck from beach to container (groundY = 0.55)
        C.addDeck({ x: walkMidX, z: z + 4.85, w: walkLen + 2.0, len: 3.8, y0: 0.55, y1: 0.55, floor: false });
      }
      if (C.addSolid) {
        // Solid Walking Floor ('building' tag ensures surfaceY catches it)
        C.addSolid(x, z, 4.4, 9.8, 0.55, 'building');
        // Walkway pier floor
        C.addSolid(walkMidX, z + 4.85, walkLen + 2.0, 3.8, 0.55, 'building');
        // Left Wall
        C.addSolid(x - 2.05, z, 0.4, 9.8, 3.4);
        // Right Wall
        C.addSolid(x + 2.05, z, 0.4, 9.8, 3.4);
        // Back Wall
        C.addSolid(x, z - 4.85, 4.4, 0.4, 3.4);
        // Front Doorposts
        C.addSolid(x - 1.7, z + 4.85, 1.0, 0.4, 3.4);
        C.addSolid(x + 1.7, z + 4.85, 1.0, 0.4, 3.4);
        // Roof
        C.addSolid(x, z, 4.4, 9.8, 3.6, 'building');
      }
    }
  }

  // ---------------------------------------------------------------------------
  // APEX PREDATOR SHARK SYSTEM
  // ---------------------------------------------------------------------------
  function spawnPredatorSharks() {
    sharks = [
      {
        id: 'shark_galleon',
        name: 'Hiu Megalodon Selat Madura',
        pos: { x: 570.0, y: -5.0, z: -110.0 },
        center: { x: 570.0, z: -110.0 },
        radius: 48.0,
        heading: 0,
        pitch: 0,
        speed: 3.8,
        state: 'patrol',
        stalkTimer: 0,
        cooldownTimer: 0,
        hbTimer: 0,
        tailPhase: 0,
        angle: 0,
        mesh: null,
        jaw: null,
        tail: null
      },
      {
        id: 'shark_trench',
        name: 'Hiu Monster Palung Madura',
        pos: { x: 820.0, y: -6.5, z: -80.0 },
        center: { x: 820.0, z: -80.0 },
        radius: 58.0,
        heading: Math.PI,
        pitch: 0,
        speed: 3.8,
        state: 'patrol',
        stalkTimer: 0,
        cooldownTimer: 0,
        hbTimer: 0,
        tailPhase: 0,
        angle: Math.PI,
        mesh: null,
        jaw: null,
        tail: null
      }
    ];

    for (var i = 0; i < sharks.length; i++) {
      var s = sharks[i];
      var m = createSharkMesh();
      m.position.set(s.pos.x, s.pos.y, s.pos.z);
      rootGroup.add(m);
      s.mesh = m;
      s.jaw = m.userData.jaw;
      s.tail = m.userData.tail;
      s.mouthAnchor = m.userData.mouthAnchor;
    }
  }

  function createSharkMesh() {
    var g = new THREE.Group();

    var darkSkinMat = new THREE.MeshStandardMaterial({
      color: 0x37474f,
      roughness: 0.35,
      metalness: 0.25
    });

    var whiteBellyMat = new THREE.MeshStandardMaterial({
      color: 0xeeeeee,
      roughness: 0.45
    });

    var mouthMat = new THREE.MeshBasicMaterial({ color: 0x7f0000 });
    var teethMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // 1. Torpedo Main Body
    var body = new THREE.Mesh(new THREE.ConeGeometry(0.85, 4.4, 12), darkSkinMat);
    body.rotation.x = Math.PI / 2;
    g.add(body);

    // 2. White Lower Belly
    var belly = new THREE.Mesh(new THREE.ConeGeometry(0.72, 3.8, 12), whiteBellyMat);
    belly.rotation.x = Math.PI / 2;
    belly.position.y = -0.16;
    g.add(belly);

    // 3. Snout & Upper Jaw (Tapered front)
    var snout = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.5, 10), darkSkinMat);
    snout.rotation.x = -Math.PI / 2;
    snout.position.set(0, 0.08, 2.4);
    g.add(snout);

    // 4. Pivoting Lower Jaw with Sharp Teeth
    var jawGroup = new THREE.Group();
    jawGroup.position.set(0, -0.32, 1.8);

    var jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.22, 1.2), darkSkinMat);
    jawMesh.position.set(0, 0, 0.4);
    jawGroup.add(jawMesh);

    var mouthInner = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 1.0), mouthMat);
    mouthInner.position.set(0, 0.1, 0.4);
    jawGroup.add(mouthInner);

    // Sharp Triangular Teeth along Jaw
    for (var t = -0.24; t <= 0.24; t += 0.12) {
      var tooth = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 4), teethMat);
      tooth.position.set(t, 0.2, 0.9);
      jawGroup.add(tooth);
    }
    g.add(jawGroup);

    // 5. Menacing Eyes
    for (var side = -1; side <= 1; side += 2) {
      var eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0x111111 }));
      eye.position.set(side * 0.52, 0.24, 2.1);
      g.add(eye);
    }

    // 6. Iconic Dorsal Fin (Cuts Water Surface!)
    var fin = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 4), darkSkinMat);
    fin.scale.set(0.12, 1.0, 1.25);
    fin.rotation.x = -0.4;
    fin.position.set(0, 1.15, -0.15);
    g.add(fin);

    // 7. Pectoral Fins (Left & Right)
    for (var s = -1; s <= 1; s += 2) {
      var pec = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.9, 4), darkSkinMat);
      pec.scale.set(1.3, 0.09, 0.7);
      pec.rotation.z = s * -0.6;
      pec.rotation.y = s * -0.25;
      pec.position.set(s * 1.05, -0.22, 0.6);
      g.add(pec);
    }

    // 8. Animated Caudal Tail Segment
    var tailGroup = new THREE.Group();
    tailGroup.position.set(0, 0, -2.1);

    var tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.95), darkSkinMat);
    tailFin.position.set(0, 0.25, -0.85);
    tailFin.rotation.x = -0.2;
    tailGroup.add(tailFin);

    g.add(tailGroup);

    // 9. Mouth Anchor (Rigid attachment point for clamped prey in cinematic)
    var mouthAnchor = new THREE.Object3D();
    mouthAnchor.position.set(0, -0.15, 2.3);
    g.add(mouthAnchor);

    g.userData = { jaw: jawGroup, tail: tailGroup, mouthAnchor: mouthAnchor };
    return g;
  }

  function buildFishingMeshes() {
    // 1. Bobber Mesh (Red and white float)
    var bGroup = new THREE.Group();
    var topMat = new THREE.MeshBasicMaterial({ color: 0xff1744 });
    var botMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    var top = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2), topMat);
    var bot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), botMat);
    bGroup.add(top);
    bGroup.add(bot);
    bGroup.visible = false;
    rootGroup.add(bGroup);
    fishing.bobberMesh = bGroup;

    // 2. Ripple Ring (Expands on wave)
    var ripGeo = new THREE.RingGeometry(0.1, 0.35, 16);
    var ripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.6 });
    var ripple = new THREE.Mesh(ripGeo, ripMat);
    ripple.rotation.x = Math.PI / 2;
    ripple.visible = false;
    rootGroup.add(ripple);
    fishing.rippleMesh = ripple;

    // 3. Line Geometry (Line between rod tip and bobber)
    var lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    var lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)]);
    var line = new THREE.Line(lineGeo, lineMat);
    line.visible = false;
    rootGroup.add(line);
    fishing.lineMesh = line;

    // 4. Fishing Rod 3D Mesh
    var rodGroup = new THREE.Group();
    var poleMat = new THREE.MeshStandardMaterial({ color: 0x1a237e, roughness: 0.3, metalness: 0.7 });
    var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.035, 2.4, 8), poleMat);
    pole.position.set(0, 1.1, 0.4);
    pole.rotation.x = 0.55;
    rodGroup.add(pole);

    // Reel Cylinder
    var reel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 0.8 }));
    reel.position.set(0.05, 0.35, 0.15);
    reel.rotation.z = Math.PI / 2;
    rodGroup.add(reel);

    rodGroup.visible = false;
    rootGroup.add(rodGroup);
    fishing.rodMesh = rodGroup;
  }

  // ---------------------------------------------------------------------------
  // DOM INTERFACES & HUD
  // ---------------------------------------------------------------------------
  function createDOMInterface() {
    if (document.getElementById('aquatics-hud-root')) return;

    aquaticHUD = document.createElement('div');
    aquaticHUD.id = 'aquatics-hud-root';
    aquaticHUD.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:90;font-family:sans-serif;';

    aquaticHUD.innerHTML =
      // Underwater Blue Caustic Overlay
      '<div id="aq-underwater-overlay" style="position:absolute;inset:0;background:radial-gradient(ellipse at center, rgba(0,60,110,0.35) 0%, rgba(2,18,38,0.78) 100%);display:none;pointer-events:none;transition:opacity 0.4s;"></div>' +

      // First Person Scuba Mask Overlay
      '<div id="aq-mask-overlay" style="position:absolute;inset:0;display:none;pointer-events:none;z-index:91;">' +
        '<svg viewBox="0 0 1920 1080" preserveAspectRatio="none" style="width:100%;height:100%;position:absolute;inset:0;">' +
          '<defs>' +
            '<mask id="scubaMaskCutout">' +
              '<rect width="100%" height="100%" fill="white"/>' +
              '<ellipse cx="580" cy="540" rx="460" ry="360" fill="black"/>' +
              '<ellipse cx="1340" cy="540" rx="460" ry="360" fill="black"/>' +
              '<rect x="840" y="420" width="240" height="240" rx="50" fill="black"/>' +
            '</mask>' +
            '<linearGradient id="lensSheen" x1="0%" y1="0%" x2="100%" y2="100%">' +
              '<stop offset="0%" stop-color="rgba(0, 229, 255, 0.16)"/>' +
              '<stop offset="50%" stop-color="rgba(255, 255, 255, 0.03)"/>' +
              '<stop offset="100%" stop-color="rgba(0, 150, 255, 0.12)"/>' +
            '</linearGradient>' +
          '</defs>' +
          '<rect width="100%" height="100%" fill="#0a1018" mask="url(#scubaMaskCutout)"/>' +
          '<ellipse cx="580" cy="540" rx="462" ry="362" fill="none" stroke="rgba(0, 229, 255, 0.45)" stroke-width="5"/>' +
          '<ellipse cx="1340" cy="540" rx="462" ry="362" fill="none" stroke="rgba(0, 229, 255, 0.45)" stroke-width="5"/>' +
          '<ellipse cx="580" cy="540" rx="458" ry="358" fill="url(#lensSheen)"/>' +
          '<ellipse cx="1340" cy="540" rx="458" ry="358" fill="url(#lensSheen)"/>' +
        '</svg>' +
        '<div style="position:absolute;top:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:18px;background:rgba(4,14,24,0.85);border:1.5px solid #00e5ff;border-radius:20px;padding:6px 20px;box-shadow:0 0 18px rgba(0,229,255,0.45);font-size:11px;font-weight:900;color:#00e5ff;letter-spacing:1px;">' +
          '<span>🤿 SCUBA MASK POV</span>' +
          '<span id="aq-hud-depth" style="color:#ffd54f;">KEDALAMAN: 0.0 M</span>' +
          '<span id="aq-hud-compass" style="color:#69f0ae;">KOMPAS: 000° UTARA</span>' +
          '<span style="color:#00e5ff;">SUHU: 26°C</span>' +
          '<span style="color:#ff9800;font-size:10px;background:rgba(255,152,0,0.15);padding:2px 8px;border-radius:10px;">[V / R3] GANTI KAMERA</span>' +
        '</div>' +
      '</div>' +

      // Oxygen / Breath Bar (Displays when submerged)
      '<div id="aq-oxygen-container" style="position:absolute;bottom:120px;left:50%;transform:translateX(-50%);width:260px;background:rgba(4,14,24,0.85);border:2px solid #00e5ff;border-radius:12px;padding:6px 12px;display:none;flex-direction:column;gap:4px;box-shadow:0 0 20px rgba(0,229,255,0.4);">' +
        '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:900;color:#00e5ff;letter-spacing:1px;">' +
          '<span>🤿 OKSIGEN SELAM (O2)</span>' +
          '<span id="aq-o2-text">100%</span>' +
        '</div>' +
        '<div style="width:100%;height:10px;background:rgba(0,0,0,0.6);border-radius:6px;overflow:hidden;border:1px solid rgba(0,229,255,0.4);">' +
          '<div id="aq-o2-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#00b0ff,#00e5ff);transition:width 0.1s;"></div>' +
        '</div>' +
      '</div>' +

      // Fishing Reel & Tension HUD
      '<div id="aq-fishing-hud" style="position:absolute;right:36px;bottom:140px;width:180px;background:rgba(18,10,24,0.88);border:2px solid #ffd700;border-radius:14px;padding:12px;display:none;flex-direction:column;align-items:center;gap:8px;box-shadow:0 0 25px rgba(255,215,0,0.45);">' +
        '<div style="font-size:12px;font-weight:900;color:#ffd700;letter-spacing:0.8px;">🎣 TEGANGAN TALI</div>' +
        // Tension Gauge Arc
        '<div style="position:relative;width:120px;height:65px;overflow:hidden;">' +
          '<div style="width:120px;height:120px;border-radius:50%;border:10px solid #2e7d32;border-top-color:#fbc02d;border-right-color:#d32f2f;box-sizing:border-box;"></div>' +
          '<div id="aq-tension-needle" style="position:absolute;bottom:0;left:60px;width:3px;height:48px;background:#fff;transform-origin:bottom center;transform:rotate(-70deg);transition:transform 0.05s;"></div>' +
        '</div>' +
        '<div style="font-size:11px;color:#bbb;">Jarak: <b id="aq-fish-dist" style="color:#00e676;">22 m</b></div>' +
        '<div style="font-size:10px;color:#ffd54f;text-align:center;line-height:1.2;">Tahan <b>[LMB / RT]</b> Gulung<br>Goyang Joran <b>[A / D]</b></div>' +
      '</div>' +

      // Cast Power Meter
      '<div id="aq-cast-meter" style="position:absolute;bottom:110px;left:50%;transform:translateX(-50%);width:260px;background:rgba(8,16,28,0.92);border:2px solid #ff9800;border-radius:12px;padding:8px 14px;display:none;flex-direction:column;gap:6px;box-shadow:0 0 20px rgba(255,152,0,0.5);">' +
        '<div style="font-size:11px;font-weight:900;color:#ffb74d;text-align:center;letter-spacing:0.5px;">🎣 LEMPAR UMPAN (SPASI / LMB / TOMBOL A)</div>' +
        '<div style="width:100%;height:12px;background:#1a1a1a;border-radius:6px;overflow:hidden;border:1px solid rgba(255,152,0,0.4);">' +
          '<div id="aq-cast-fill" style="width:0%;height:100%;background:linear-gradient(90deg,#ff9800,#ffeb3b);transition:width 0.05s;"></div>' +
        '</div>' +
        '<div style="font-size:10px;color:#bbb;text-align:center;">Batal: Tekan <b>[E / Escape / Tombol B]</b></div>' +
      '</div>' +

      // Floating Prompt Hint at Water Edge
      '<div id="aq-prompt-hint" style="position:fixed;bottom:90px;left:50%;transform:translateX(-50%);z-index:95;display:none;' +
        'background:rgba(8,18,32,0.92);border:2px solid #00e5ff;border-radius:24px;padding:8px 22px;' +
        'color:#fff;font-family:sans-serif;font-size:12px;font-weight:900;letter-spacing:0.5px;' +
        'box-shadow:0 4px 18px rgba(0,229,255,0.45);pointer-events:none;align-items:center;gap:8px;">' +
        '🎣 <span id="aq-prompt-text">Tekan <b>[E / Y]</b> Mulai Memancing (GTA VI Angler)</span>' +
      '</div>' +

      // Epic Megalodon Shark Death Overlay
      '<div id="aq-shark-death-overlay" style="position:fixed;inset:0;display:none;pointer-events:none;z-index:9995;overflow:hidden;font-family:sans-serif;">' +
        '<div id="aq-blood-vignette" style="position:absolute;inset:0;background:radial-gradient(circle at center, transparent 30%, rgba(183,28,28,0.88) 100%);opacity:0;transition:opacity 0.6s ease;"></div>' +
        '<div style="position:absolute;top:0;left:0;width:100%;height:100%;box-shadow:inset 0 0 120px rgba(183,28,28,0.9);pointer-events:none;"></div>' +
        '<div style="position:absolute;top:0;left:0;width:100%;height:68px;background:#05070c;border-bottom:2px solid #b71c1c;"></div>' +
        '<div style="position:absolute;bottom:0;left:0;width:100%;height:68px;background:#05070c;border-top:2px solid #b71c1c;"></div>' +
        '<div id="aq-shark-wasted-card" style="position:absolute;top:50%;left:50%;transform:translate(-50%, -50%) scale(0.85);opacity:0;transition:all 0.8s cubic-bezier(0.16,1,0.3,1);display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;">' +
          '<div style="font-size:38px;">🦈 🩸 💀</div>' +
          '<div style="font-size:32px;font-weight:900;color:#ff1744;letter-spacing:4px;text-transform:uppercase;text-shadow:0 0 25px rgba(255,23,68,0.85), 0 4px 12px #000;">' +
            'DIKUNYAH MEGALODON' +
          '</div>' +
          '<div style="font-size:14px;font-weight:bold;color:#ffd54f;letter-spacing:2px;text-transform:uppercase;">' +
            '[ W A S T E D ]' +
          '</div>' +
          '<div style="font-size:12px;color:#cfd8dc;max-width:440px;line-height:1.5;background:rgba(10,14,24,0.78);border:1px solid rgba(255,23,68,0.5);border-radius:10px;padding:8px 16px;box-shadow:0 8px 30px rgba(0,0,0,0.8);">' +
            'Selat Madura adalah wilayah predator purba. Tubuhmu ditelan hidup-hidup ke palung laut yang gelap.' +
          '</div>' +
        '</div>' +
      '</div>';

    document.body.appendChild(aquaticHUD);

    underwaterOverlay = document.getElementById('aq-underwater-overlay');
    maskOverlay = document.getElementById('aq-mask-overlay');
    oxygenBarContainer = document.getElementById('aq-oxygen-container');
    oxygenBarFill = document.getElementById('aq-o2-fill');
    fishingHUD = document.getElementById('aq-fishing-hud');
    tensionNeedle = document.getElementById('aq-tension-needle');
    fishDistLabel = document.getElementById('aq-fish-dist');
    sharkDeathOverlay = document.getElementById('aq-shark-death-overlay');
    bloodVignette = document.getElementById('aq-blood-vignette');
    sharkWastedCard = document.getElementById('aq-shark-wasted-card');

    // Create Catch Celebration Card Modal
    createCatchModal();
  }

  function createCatchModal() {
    if (document.getElementById('aq-catch-modal')) return;

    catchModalEl = document.createElement('div');
    catchModalEl.id = 'aq-catch-modal';
    catchModalEl.style.cssText =
      'position:fixed;inset:0;z-index:9999;display:none;align-items:center;justify-content:center;' +
      'background:rgba(2,10,20,0.82);backdrop-filter:blur(6px);font-family:sans-serif;padding:16px;box-sizing:border-box;';

    catchModalEl.innerHTML =
      '<div style="width:min(440px,94%);background:linear-gradient(145deg,rgba(16,28,44,0.98),rgba(8,16,28,0.99));border:2px solid #00e5ff;border-radius:16px;box-shadow:0 0 35px rgba(0,229,255,0.45);padding:24px;color:#fff;text-align:center;display:flex;flex-direction:column;gap:14px;">' +
        '<div style="font-size:24px;">🐟 ✨</div>' +
        '<div style="font-size:12px;font-weight:bold;color:#80deea;letter-spacing:1.5px;text-transform:uppercase;" id="aq-modal-rarity">TANGKAPAN LANGKA!</div>' +
        '<div style="font-size:22px;font-weight:900;color:#fff;margin-top:-6px;" id="aq-modal-title">Kakap Merah Suramadu</div>' +
        '<div style="font-size:14px;color:#ffd54f;font-weight:bold;" id="aq-modal-weight">Berat: 7.4 kg</div>' +
        '<div style="font-size:11px;color:#cfd8dc;line-height:1.4;background:rgba(0,0,0,0.35);padding:10px;border-radius:8px;" id="aq-modal-desc">Daging manis gurih berminyak khas selat Madura.</div>' +
        '<div style="font-size:16px;font-weight:900;color:#00e676;" id="aq-modal-price">Harga Pasar: Rp 520</div>' +
        '<div style="display:flex;gap:10px;margin-top:8px;">' +
          '<button id="aq-btn-sell" style="flex:1;background:#00e676;border:none;color:#000;font-weight:900;padding:10px;border-radius:8px;cursor:pointer;font-size:12px;">💰 JUAL TUNAI</button>' +
          '<button id="aq-btn-pizza" style="flex:1;background:#ff9800;border:none;color:#000;font-weight:900;padding:10px;border-radius:8px;cursor:pointer;font-size:12px;">🍕 SETOR HAP PIZZA (+30%)</button>' +
        '</div>' +
        '<button id="aq-btn-keep" style="background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.3);color:#fff;padding:8px;border-radius:8px;cursor:pointer;font-size:11px;">SIMPAN KE TAS</button>' +
      '</div>';

    document.body.appendChild(catchModalEl);

    document.getElementById('aq-btn-sell').addEventListener('click', sellCurrentFish);
    document.getElementById('aq-btn-pizza').addEventListener('click', sendFishToPizzaKitchen);
    document.getElementById('aq-btn-keep').addEventListener('click', closeCatchModal);
  }

  // ---------------------------------------------------------------------------
  // 3D SUBSURFACE DIVING SYSTEM
  // ---------------------------------------------------------------------------
  function isDiving() {
    return diving.active;
  }

  function getDiveCamMode() {
    return diving.camMode || 0;
  }

  function setDiveCamMode(mode) {
    diving.camMode = mode ? 1 : 0;
    var P = GAME.player;
    if (!maskOverlay) maskOverlay = document.getElementById('aq-mask-overlay');
    if (diving.camMode === 1) {
      if (maskOverlay) maskOverlay.style.display = 'block';
      if (P && P.mesh) P.mesh.visible = false;
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🤿 Kamera Selam: 1st Person (Kacamata Selam) · Tekan [V / R3 / POV] Ganti Mode', 2.5);
      }
    } else {
      if (maskOverlay) maskOverlay.style.display = 'none';
      if (P && P.mesh) P.mesh.visible = true;
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🤿 Kamera Selam: 3rd Person (Punggung Selam) · Tekan [V / R3 / POV] Ganti Mode', 2.5);
      }
    }
    if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
  }

  function toggleDiveCamMode() {
    setDiveCamMode(diving.camMode === 1 ? 0 : 1);
  }

  function getFloorY(x, z) {
    var C = GAME.city;
    if (C) {
      if (C.isOnSand && C.isOnSand(x, z)) return -2.2;
      if (!C.isOpenWater(x, z)) return Math.max(-22.0, C.groundY ? C.groundY(x, z) : -1.0);
    }
    return -22.0;
  }

  function initUnderwaterFlashlight() {
    if (diving.flashlight || !sceneRef) return;
    var fl = new THREE.SpotLight(0x80deea, 3.8, 52.0, Math.PI / 3.8, 0.45, 1.2);
    fl.visible = false;
    sceneRef.add(fl);
    diving.flashlight = fl;

    var targetObj = new THREE.Object3D();
    sceneRef.add(targetObj);
    fl.target = targetObj;
    diving.flashlightTarget = targetObj;
  }

  function startDiving() {
    var P = GAME.player;
    if (!P || P.inCar || diving.active) return;
    if (P.interior || (GAME.interiors && GAME.interiors.current) || P.pos.x < -1500) return;

    var C = GAME.city;
    var sea = C ? C.seaY(P.pos.x, P.pos.z) : -0.35;

    diving.active = true;
    diving.oxygen = diving.hasScuba ? 180.0 : 35.0;
    diving.maxOxygen = diving.oxygen;
    diving.drownTimer = 0;
    diving.diveGrace = 1.2;

    // Submerge player below surface breach threshold immediately
    P.pos.y = sea - 1.8;
    P.swimPitch = 0;

    if (oxygenBarContainer) oxygenBarContainer.style.display = 'flex';
    if (underwaterOverlay) underwaterOverlay.style.display = 'block';

    if (!maskOverlay) maskOverlay = document.getElementById('aq-mask-overlay');
    if (diving.camMode === 1) {
      if (maskOverlay) maskOverlay.style.display = 'block';
      if (P && P.mesh) P.mesh.visible = false;
    } else {
      if (maskOverlay) maskOverlay.style.display = 'none';
      if (P && P.mesh) P.mesh.visible = true;
    }

    if (!diving.flashlight) initUnderwaterFlashlight();
    if (diving.flashlight) diving.flashlight.visible = true;

    var promptEl = document.getElementById('aq-prompt-hint');
    if (promptEl) promptEl.style.display = 'none';

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🤿 Menyelam Bawah Air! [Space] Naik · [Shift] Selam Lebih Dalam · [V / R3 / POV] Kacamata Selam 1st Person.', 4.5);
    }
    if (GAME.audio && GAME.audio.splash) GAME.audio.splash();
  }

  function stopDiving() {
    if (!diving.active) return;
    diving.active = false;

    if (oxygenBarContainer) oxygenBarContainer.style.display = 'none';
    if (underwaterOverlay) underwaterOverlay.style.display = 'none';

    if (!maskOverlay) maskOverlay = document.getElementById('aq-mask-overlay');
    if (maskOverlay) maskOverlay.style.display = 'none';

    if (diving.flashlight) diving.flashlight.visible = false;

    var P = GAME.player;
    if (P) {
      if (P.mesh) {
        P.mesh.visible = true;
        P.mesh.rotation.x = 0;
        P.mesh.rotation.z = 0;
        if (P.mesh.userData && P.mesh.userData.joints && P.mesh.userData.joints.torso) {
          P.mesh.userData.joints.torso.rotation.set(0, 0, 0);
        }
      }
      P.swimPitch = 0;
      var C = GAME.city;
      var sea = C ? C.seaY(P.pos.x, P.pos.z) : -0.35;
      P.pos.y = sea - 0.7;
    }
  }

  function updateDiving(dt) {
    var P = GAME.player, C = GAME.city, T = GAME.input.touch;
    if (!P || !diving.active || sharkDeathState.active) return;

    // Toggle Camera Mode: KeyV, Gamepad R3
    var toggleCam = (GAME.keyPressed && GAME.keyPressed('KeyV')) ||
                    (GAME.pad && GAME.pad.r3 && !diving.lastR3);
    diving.lastR3 = !!(GAME.pad && GAME.pad.r3);
    if (toggleCam) {
      toggleDiveCamMode();
    }

    var sea = C ? C.seaY(P.pos.x, P.pos.z) : -0.35;
    // Accurate ocean floor depth: open ocean trenches reach -22.0m depth
    var floorY = getFloorY(P.pos.x, P.pos.z);

    // Update First-Person Scuba Mask POV HUD
    if (!maskOverlay) maskOverlay = document.getElementById('aq-mask-overlay');
    if (maskOverlay) {
      if (diving.camMode === 1) {
        maskOverlay.style.display = 'block';
        var depthM = Math.max(0, -(P.pos.y - sea)).toFixed(1);
        var depthEl = document.getElementById('aq-hud-depth');
        if (depthEl) depthEl.textContent = 'KEDALAMAN: ' + depthM + ' M';

        var deg = Math.round(((P.heading * 180 / Math.PI) % 360 + 360) % 360);
        var compassDir = 'UTARA';
        if (deg >= 23 && deg < 68) compassDir = 'TIMUR LAUT';
        else if (deg >= 68 && deg < 113) compassDir = 'TIMUR';
        else if (deg >= 113 && deg < 158) compassDir = 'TENGGARA';
        else if (deg >= 158 && deg < 203) compassDir = 'SELATAN';
        else if (deg >= 203 && deg < 248) compassDir = 'BARAT DAYA';
        else if (deg >= 248 && deg < 293) compassDir = 'BARAT';
        else if (deg >= 293 && deg < 338) compassDir = 'BARAT LAUT';
        var compEl = document.getElementById('aq-hud-compass');
        if (compEl) compEl.textContent = 'KOMPAS: ' + deg + '° ' + compassDir;
      } else {
        maskOverlay.style.display = 'none';
      }
    }

    // Toggle Player Mesh Visibility in 1st Person
    if (P.mesh) {
      P.mesh.visible = (diving.camMode !== 1);
    }

    // Update Underwater Flashlight / Headlamp
    if (diving.flashlight && GAME.cameraObj) {
      diving.flashlight.visible = true;
      diving.flashlight.position.copy(GAME.cameraObj.position);
      var fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(GAME.cameraObj.quaternion);
      diving.flashlightTarget.position.copy(GAME.cameraObj.position).addScaledVector(fwd, 18.0);
    }

    // Periodic Scuba Breathing Audio & Bubble Burst FX
    diving.breathSoundTimer = (diving.breathSoundTimer || 0) - dt;
    if (diving.breathSoundTimer <= 0) {
      diving.breathSoundTimer = 3.6 + Math.random() * 0.9;
      if (GAME.audio && GAME.audio.scubaBreath) {
        GAME.audio.scubaBreath();
      }
      if (GAME.fx && GAME.fx.spawn && GAME.cameraObj) {
        var bx = diving.camMode === 1 ? GAME.cameraObj.position.x : P.pos.x + Math.sin(P.heading) * 0.4;
        var by = diving.camMode === 1 ? GAME.cameraObj.position.y - 0.15 : P.pos.y + 0.5;
        var bz = diving.camMode === 1 ? GAME.cameraObj.position.z : P.pos.z + Math.cos(P.heading) * 0.4;
        GAME.fx.spawn(bx, by, bz, {
          count: 6,
          color: 0xe0f7fa,
          spread: 0.25,
          vy: 2.8,
          life: 1.1,
          grav: 0.12
        });
      }
    }

    // 1. Oxygen Depletion & Drowning
    diving.oxygen = Math.max(0, diving.oxygen - dt);
    var o2Pct = Math.floor((diving.oxygen / diving.maxOxygen) * 100);

    if (oxygenBarFill) oxygenBarFill.style.width = o2Pct + '%';
    var o2Label = document.getElementById('aq-o2-text');
    if (o2Label) o2Label.textContent = o2Pct + '%';

    if (diving.oxygen <= 0) {
      // Drowning damage
      diving.drownTimer += dt;
      if (diving.drownTimer >= 1.0) {
        diving.drownTimer = 0;
        if (GAME.playerDamage) GAME.playerDamage(14, 'drown');
        if (GAME.hud && GAME.hud.message) GAME.hud.message('⚠️ KEHABISAN NAPAS! Berenang naik ke permukaan [Space]!', 1.5);
      }
    }

    // 2. 3D Swimming Controls (Pitch, Yaw, Depth with Realistic Hydrodynamics)
    var mx = 0, mz = 0, my = 0;
    if (GAME.key('KeyW')) mz += 1;
    if (GAME.key('KeyS')) mz -= 1;
    if (GAME.key('KeyA')) mx -= 1;
    if (GAME.key('KeyD')) mx += 1;

    // Vertical climb/dive keys: Space = Up (Naik), Shift = Down (Menyelam)
    if (GAME.key('Space') || (GAME.pad && GAME.pad.btnA) || (T && T.diveUp)) my += 1.0; // Swim Up
    if (GAME.key('ShiftLeft') || GAME.key('ShiftRight') || GAME.key('KeyC') || GAME.key('ControlLeft') || (GAME.pad && (GAME.pad.btnB || GAME.pad.btnLT || (GAME.pad.lt > 0.3) || GAME.pad.dpadDown)) || (T && T.diveDown)) my -= 1.0; // Swim Down

    if (T && T.active) { mx += T.stickX; mz += -T.stickY; }
    if (GAME.pad && GAME.pad.on) { mx += GAME.pad.lx; mz += -GAME.pad.ly; }

    var mag = Math.min(1, U.len(mx, mz));
    // Viscous fluid inertia & acceleration
    P.diveSpeed = U.damp(P.diveSpeed || 0, mag * 5.8, 3.2, dt);

    var camYaw = (GAME.cam && GAME.cam.yaw) ? GAME.cam.yaw : 0;
    var camPitch = (GAME.cam && GAME.cam.pitch) ? GAME.cam.pitch : 0;
    var prevHeading = P.heading || 0;

    if (mag > 0.05) {
      var wx = Math.sin(camYaw) * mz - Math.cos(camYaw) * mx;
      var wz = Math.cos(camYaw) * mz + Math.sin(camYaw) * mx;
      P.moveH = Math.atan2(wx, wz);
      P.heading = U.angleLerp(P.heading, P.moveH, Math.min(1, dt * 5));
    }

    // Realistic 3D Pitch Steering: head-down tilt when diving, head-up tilt when climbing
    var targetPitch = 0;
    if (my < 0) {
      targetPitch = -0.74; // Nose down dive
    } else if (my > 0) {
      targetPitch = 0.74; // Nose up climb
    } else if (mag > 0.05) {
      targetPitch = camPitch * 0.88; // Follow camera sightline
    }
    P.swimPitch = U.damp(P.swimPitch || 0, targetPitch, 4.2, dt);

    // Natural banking roll when turning
    var turnRate = U.wrapPI(P.heading - prevHeading) / Math.max(0.001, dt);
    P.diveRoll = U.damp(P.diveRoll || 0, -U.clamp(turnRate * 0.3, -0.45, 0.45), 4.0, dt);

    // Move in 3D X/Z with fluid glide
    var moveFwd = P.diveSpeed;
    var nx = P.pos.x + Math.sin(P.heading) * moveFwd * dt;
    var nz = P.pos.z + Math.cos(P.heading) * moveFwd * dt;
    if (GAME.resolveCircle) {
      var rp = GAME.resolveCircle(nx, nz, 0.45, P.pos.y);
      nx = rp.x; nz = rp.z;
    }
    P.pos.x = nx;
    P.pos.z = nz;

    // Vertical depth adjustment: direct vertical stroke + streamlined body pitch
    var vertSpeed = (my * 3.8) + (moveFwd * Math.sin(P.swimPitch));
    P.pos.y = U.clamp(P.pos.y + vertSpeed * dt, floorY + 0.6, sea - 0.2);

    P.mesh.rotation.y = P.heading;
    P.mesh.rotation.x = P.swimPitch;
    P.mesh.rotation.z = P.diveRoll || 0;

    // Realistic Scuba Diver Limb Kinematics (sinusoidal flutter kick & undulation)
    if (P.mesh && P.mesh.userData && P.mesh.userData.joints) {
      var j = P.mesh.userData.joints;
      P.divePhase = ((P.divePhase || 0) + dt * (moveFwd > 0.5 ? 6.2 : 2.2)) % (Math.PI * 2);
      var kickL = Math.sin(P.divePhase) * 0.55;
      var kickR = Math.sin(P.divePhase + Math.PI) * 0.55;
      if (j.legL) j.legL.rotation.x = kickL;
      if (j.legR) j.legR.rotation.x = kickR;
      if (j.torso) j.torso.rotation.x = Math.sin(P.divePhase) * 0.08;
      if (j.armL) { j.armL.rotation.x = -0.48 + Math.sin(P.divePhase * 0.5) * 0.15; j.armL.rotation.z = -0.32; }
      if (j.armR) { j.armR.rotation.x = -0.48 - Math.sin(P.divePhase * 0.5) * 0.15; j.armR.rotation.z = 0.32; }
    }

    // 3. Surface Breach Check
    diving.diveGrace = Math.max(0, (diving.diveGrace || 0) - dt);
    if (diving.diveGrace <= 0 && ((P.pos.y >= sea - 0.45 && my > 0) || P.pos.y >= sea - 0.25)) {
      // Reached water surface -> take breath, refill O2
      stopDiving();
      if (GAME.audio && GAME.audio.splash) GAME.audio.splash();
      if (GAME.hud && GAME.hud.message) GAME.hud.message('🌤️ Berhasil ke permukaan laut! Napas terisi penuh.', 2.5);
      return;
    }

    // Shoreline auto-emerge check (only on actual sandy shore)
    if (C && C.isOnSand && C.isOnSand(P.pos.x, P.pos.z) && P.pos.y >= sea - 0.5) {
      stopDiving();
      return;
    }

    // 4. Underwater Bubble Emitters
    diving.bubbleTimer = (diving.bubbleTimer || 0) - dt;
    if (diving.bubbleTimer <= 0) {
      diving.bubbleTimer = 0.45 + Math.random() * 0.35;
      if (GAME.fx && GAME.fx.spawn) {
        GAME.fx.spawn(P.pos.x, P.pos.y + 0.8, P.pos.z, {
          count: 4,
          color: 0x80deea,
          spread: 0.3,
          vy: 2.2,
          life: 0.9,
          grav: 0.1
        });
      }
    }

    // 5. Check Sunken Treasure Chest Proximity
    checkTreasureInteraction(P.pos.x, P.pos.y, P.pos.z);
  }

  function checkTreasureInteraction(px, py, pz) {
    for (var i = 0; i < treasureChests.length; i++) {
      var chest = treasureChests[i];
      if (chest.opened) continue;

      var dist = Math.hypot(px - chest.pos.x, pz - chest.pos.z);
      var dy = Math.abs(py - chest.pos.y);

      if (dist < 2.5 && dy < 2.2) {
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('👑 ' + chest.label + ' — Tekan [E / Y] Buka Harta Karun!', 0.8);
        }

        var openKey = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter'))) ||
          (GAME.pad && GAME.pad.btnY) ||
          (GAME.input && GAME.input.touch && GAME.input.touch.job);

        if (openKey) {
          if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
          openTreasureChest(chest);
        }
        break;
      }
    }
  }

  function openTreasureChest(chest) {
    chest.opened = true;
    if (chest.beacon) chest.beacon.visible = false;

    // Tilt lid open
    chest.mesh.rotation.x = -0.6;

    var rewardCash = chest.reward;
    if (GAME.addCash) GAME.addCash(rewardCash);

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🎉 HARTA KARUN TERBUKA! +Rp ' + rewardCash.toLocaleString('id-ID') + ' & Kalung Berlian VOC!', 4.5);
    }
    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
    if (GAME.haptics && GAME.haptics.win) GAME.haptics.win();
  }

  // ---------------------------------------------------------------------------
  // EPIC MEGALODON SHARK DEATH CINEMATIC & FIRST BEACH DISCOVERY
  // ---------------------------------------------------------------------------
  var sharkDeathState = {
    active: false,
    timer: 0,
    duration: 12.8,
    shark: null,
    wastedShown: false,
    breachDone: false,
    heartbeatT: 0,
    rollAngle: 0,
    escapeTarget: new THREE.Vector3(),
    startPlayerPos: new THREE.Vector3(),
    startSharkPos: new THREE.Vector3(),
    camPos: new THREE.Vector3(),
    camLook: new THREE.Vector3(),
    targetCamPos: new THREE.Vector3(),
    targetCamLook: new THREE.Vector3()
  };

  function triggerSharkDeathCinematic(s) {
    if (sharkDeathState.active) return;
    var P = GAME.player;
    if (!P) return;

    if (!s) s = (sharks && sharks.length > 0) ? sharks[0] : null;
    if (!s) return;

    sharkDeathState.active = true;
    sharkDeathState.timer = 0;
    sharkDeathState.duration = 12.8;
    sharkDeathState.shark = s;
    sharkDeathState.wastedShown = false;
    sharkDeathState.breachDone = false;
    sharkDeathState.heartbeatT = 0;
    sharkDeathState.rollAngle = 0;

    // Cache initial coordinates
    sharkDeathState.startPlayerPos.copy(P.pos);
    sharkDeathState.startSharkPos.copy(s.pos);

    // Escape trajectory: MC swims desperately toward surface ripples & shallower water
    var sea = (GAME.city && GAME.city.seaY) ? GAME.city.seaY(P.pos.x, P.pos.z) : -0.35;
    sharkDeathState.escapeTarget.set(P.pos.x - 5.5, sea - 0.15, P.pos.z - 3.2);

    // Initial dramatic shark placement: lurking deep below MC
    s.state = 'cinematic';
    s.pos.set(P.pos.x + 2.5, P.pos.y - 7.5, P.pos.z + 3.5);
    s.heading = Math.atan2(P.pos.x - s.pos.x, P.pos.z - s.pos.z);
    s.pitch = 0.42;

    // Orient shark cleanly with Quaternion towards player
    var sDir = new THREE.Vector3().subVectors(P.pos, s.pos).normalize();
    var qDir = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), sDir);
    if (s.mesh) {
      s.mesh.position.copy(s.pos);
      s.mesh.quaternion.copy(qDir);
    }

    // Freeze regular player control & unequip scuba mask overlay for 3rd person cinematic
    P.state = 'dying';
    P.health = 0;
    diving.camMode = 0;
    if (maskOverlay) maskOverlay.style.display = 'none';
    if (P.mesh) {
      P.mesh.visible = true;
      P.mesh.rotation.set(0, 0, 0);
      P.mesh.quaternion.set(0, 0, 0, 1);
    }

    GAME.timeScale = 1.0;

    // Initialize camera continuous smoothing vectors
    if (GAME.cameraObj) {
      sharkDeathState.camPos.copy(GAME.cameraObj.position);
      var fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(GAME.cameraObj.quaternion);
      sharkDeathState.camLook.copy(GAME.cameraObj.position).addScaledVector(fwd, 6.0);
    } else {
      sharkDeathState.camPos.set(P.pos.x, P.pos.y + 1.5, P.pos.z + 4.0);
      sharkDeathState.camLook.copy(P.pos);
    }

    // Show cinematic letterbox overlay & subtle blood vignette
    if (!sharkDeathOverlay) sharkDeathOverlay = document.getElementById('aq-shark-death-overlay');
    if (!bloodVignette) bloodVignette = document.getElementById('aq-blood-vignette');
    if (!sharkWastedCard) sharkWastedCard = document.getElementById('aq-shark-wasted-card');

    if (sharkDeathOverlay) sharkDeathOverlay.style.display = 'block';
    if (bloodVignette) bloodVignette.style.opacity = '0.2';
    if (sharkWastedCard) {
      sharkWastedCard.style.opacity = '0';
      sharkWastedCard.style.transform = 'translate(-50%, -50%) scale(0.85)';
    }

    if (GAME.audio && GAME.audio.sharkHeartbeat) {
      GAME.audio.sharkHeartbeat(0.42);
    }
  }

  function updateSharkDeathCinematic(dt) {
    if (!sharkDeathState.active) return;
    var P = GAME.player;
    var s = sharkDeathState.shark;
    if (!P || !s) { finishSharkDeathCinematic(); return; }

    var currentScale = GAME.timeScale || 1.0;
    var unscaledDt = dt / Math.max(0.01, currentScale);
    sharkDeathState.timer += unscaledDt;
    var t = sharkDeathState.timer;

    var idealCamPos = sharkDeathState.targetCamPos;
    var idealCamLook = sharkDeathState.targetCamLook;

    // Reusable vectors
    var vForward = new THREE.Vector3(0, 0, 1);
    var vUp = new THREE.Vector3(0, 1, 0);

    // =========================================================================
    // ACT 1: FRANTIC ESCAPE & LOOK-BACK (0.0s - 3.8s)
    // =========================================================================
    if (t < 3.8) {
      GAME.timeScale = U.lerp(1.0, 0.75, t / 3.8);

      // Accelerated ominous heartbeat audio
      sharkDeathState.heartbeatT += unscaledDt;
      var hbRate = U.clamp(0.42 - (t / 3.8) * 0.22, 0.18, 0.42);
      if (sharkDeathState.heartbeatT >= hbRate) {
        sharkDeathState.heartbeatT = 0;
        if (GAME.audio && GAME.audio.sharkHeartbeat) GAME.audio.sharkHeartbeat(hbRate);
      }

      // Vignette pulse with heartbeat
      if (bloodVignette) {
        bloodVignette.style.opacity = '' + (0.16 + 0.14 * Math.sin(t * 8.5));
      }

      // MC smoothly swims along bezier-like curve to escapeTarget
      var pT = U.smoothstep(t, 0.0, 3.8);
      P.pos.lerpVectors(sharkDeathState.startPlayerPos, sharkDeathState.escapeTarget, pT);
      var swimDir = new THREE.Vector3().subVectors(sharkDeathState.escapeTarget, P.pos);
      if (swimDir.lengthSq() > 0.01) {
        P.heading = Math.atan2(swimDir.x, swimDir.z);
      }
      P.swimPitch = -0.30;

      // Realistic swim kinematics: flutter kicks & strokes
      if (P.mesh && P.mesh.userData && P.mesh.userData.joints) {
        var j = P.mesh.userData.joints;
        var kickFreq = 16.0 - pT * 4.0;
        if (j.legL) j.legL.rotation.x = Math.sin(t * kickFreq) * 0.72;
        if (j.legR) j.legR.rotation.x = -Math.sin(t * kickFreq) * 0.72;
        if (j.armL) { j.armL.rotation.x = -0.65 + Math.sin(t * kickFreq * 0.5) * 0.38; j.armL.rotation.z = -0.25; }
        if (j.armR) { j.armR.rotation.x = -0.65 - Math.sin(t * kickFreq * 0.5) * 0.38; j.armR.rotation.z = 0.25; }

        // MC looks back in terror between t=1.2s and t=2.8s
        if (t >= 1.2 && t <= 2.8) {
          var lookT = Math.sin((t - 1.2) / 1.6 * Math.PI);
          if (j.head) { j.head.rotation.y = lookT * 1.25; j.head.rotation.x = -lookT * 0.4; }
          if (j.torso) j.torso.rotation.y = lookT * 0.42;
        } else {
          if (j.head) j.head.rotation.set(0, 0, 0);
          if (j.torso) j.torso.rotation.set(0, 0, 0);
        }
      }
      if (P.mesh) {
        P.mesh.position.copy(P.pos);
        var qYaw = new THREE.Quaternion().setFromAxisAngle(vUp, P.heading);
        var qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), P.swimPitch);
        P.mesh.quaternion.copy(qYaw).multiply(qPitch);
      }

      // Bubble trails from frantic kicks
      if (Math.random() < 0.45 && GAME.fx && GAME.fx.spawn) {
        GAME.fx.spawn(P.pos.x, P.pos.y, P.pos.z, { count: 3, vy: 0.6, life: 1.2, spread: 0.4 });
      }

      // Shark stalks and rises menacingly from deep below
      s.pos.x = U.damp(s.pos.x, P.pos.x + 0.6, 2.5, unscaledDt);
      s.pos.z = U.damp(s.pos.z, P.pos.z + 1.0, 2.5, unscaledDt);
      s.pos.y = U.damp(s.pos.y, P.pos.y - 4.6, 2.2, unscaledDt);

      var sAimDir = new THREE.Vector3().subVectors(P.pos, s.pos).normalize();
      var qSharkAim = new THREE.Quaternion().setFromUnitVectors(vForward, sAimDir);
      if (s.mesh) {
        s.mesh.position.copy(s.pos);
        s.mesh.quaternion.slerp(qSharkAim, Math.min(1.0, unscaledDt * 5.0));
      }
      if (s.tail) s.tail.rotation.y = Math.sin(t * 14.0) * 0.52;
      if (s.jaw) s.jaw.rotation.x = 0.22 + Math.sin(t * 5.0) * 0.12;

      // Continuous Crane Camera Orbit: smoothly sweeps from behind MC to front-profile
      var camArc = (t / 3.8); // 0 -> 1
      var camOrbitAngle = P.heading + Math.PI + camArc * (Math.PI * 0.72);
      var camDist = U.lerp(3.8, 2.8, camArc);
      var camHeight = U.lerp(-0.25, 0.2, camArc);
      idealCamPos.set(
        P.pos.x + Math.sin(camOrbitAngle) * camDist,
        P.pos.y + camHeight,
        P.pos.z + Math.cos(camOrbitAngle) * camDist
      );
      idealCamLook.set(P.pos.x, P.pos.y + 0.15, P.pos.z);
    }

    // =========================================================================
    // ACT 2: FALSE HOPE & VERTICAL JAWS BREACH (3.8s - 7.2s)
    // =========================================================================
    else if (t < 7.2) {
      // Extreme Bullet-time Slow Motion
      GAME.timeScale = 0.20;

      // Camera swoops smoothly to low angle looking UP through MC toward the sunlit water surface
      var lowAngleT = U.smoothstep(t, 3.8, 5.0);
      var camTargetY = P.pos.y - U.lerp(1.5, 3.4, lowAngleT);
      idealCamPos.set(P.pos.x + 0.35, camTargetY, P.pos.z + 1.15);
      idealCamLook.set(P.pos.x, P.pos.y + 0.3, P.pos.z);

      if (t < 5.6) {
        // MC reaches water ripples; hand reaches toward the open air
        P.pos.copy(sharkDeathState.escapeTarget);
        var reachT = U.smoothstep(t, 3.8, 5.2);
        if (P.mesh && P.mesh.userData && P.mesh.userData.joints) {
          var j = P.mesh.userData.joints;
          if (j.armR) { j.armR.rotation.x = U.lerp(-0.65, -2.75, reachT); j.armR.rotation.z = reachT * 0.35; }
          if (j.armL) { j.armL.rotation.x = U.lerp(-0.65, -1.15, reachT); j.armL.rotation.z = -reachT * 0.25; }
          if (j.legL) j.legL.rotation.x = Math.sin(t * 5.0) * 0.22;
          if (j.legR) j.legR.rotation.x = -Math.sin(t * 5.0) * 0.22;
          if (j.head) j.head.rotation.x = -reachT * 0.6; // head looking up at sky
        }
        if (P.mesh) {
          P.mesh.position.copy(P.pos);
          P.mesh.quaternion.setFromAxisAngle(vUp, P.heading);
        }

        // Shark surges vertically up with jaws gaping wide
        s.pos.x = U.damp(s.pos.x, P.pos.x, 8.0, unscaledDt);
        s.pos.z = U.damp(s.pos.z, P.pos.z, 8.0, unscaledDt);
        s.pos.y += unscaledDt * 6.2;

        var jawOpenT = U.smoothstep(t, 4.0, 5.4);
        if (s.jaw) s.jaw.rotation.x = jawOpenT * 0.92; // jaws wide open!
        if (s.tail) s.tail.rotation.y = Math.sin(t * 24.0) * 0.65;

        // Quaternion pointing straight up without Gimbal Lock
        var qStraightUp = new THREE.Quaternion().setFromUnitVectors(vForward, vUp);
        if (s.mesh) {
          s.mesh.position.copy(s.pos);
          s.mesh.quaternion.slerp(qStraightUp, Math.min(1.0, unscaledDt * 7.5));
        }
      } else {
        // Impact chomp & clamp at t >= 5.6s
        if (!sharkDeathState.breachDone) {
          sharkDeathState.breachDone = true;
          if (s.jaw) s.jaw.rotation.x = 0.05; // SNAP shut!
          if (GAME.audio) {
            if (GAME.audio.sharkBite) GAME.audio.sharkBite();
            if (GAME.audio.sting) GAME.audio.sting('fail');
          }
          if (GAME.cam) GAME.cam.shake = 2.4;
          // Volumetric blood burst & cavitation bubbles
          if (GAME.fx && GAME.fx.spawn) {
            GAME.fx.spawn(P.pos.x, P.pos.y, P.pos.z, {
              count: 75,
              color: 0x8a0303,
              vy: 0.55,
              life: 3.8,
              spread: 2.5
            });
            // Cavitation white bubble ring
            GAME.fx.spawn(P.pos.x, P.pos.y, P.pos.z, {
              count: 24,
              vy: 0.75,
              life: 1.5,
              spread: 1.8
            });
          }
          if (bloodVignette) bloodVignette.style.opacity = '1.0';
        }

        // Shark clamps MC in jaws and pitches smoothly toward dive
        s.pos.y = U.clamp(s.pos.y - unscaledDt * 1.6, -12.0, -0.2);
        if (s.jaw) s.jaw.rotation.x = 0.28 + Math.sin(t * 24.0) * 0.15;
        if (s.tail) s.tail.rotation.y = Math.sin(t * 26.0) * 0.65;

        // Transition from vertical breach to forward dive
        var pitchDownT = U.smoothstep(t, 5.6, 7.2);
        var diveDir = new THREE.Vector3(Math.sin(s.heading) * 0.8, -0.6, Math.cos(s.heading) * 0.8).normalize();
        var qDive = new THREE.Quaternion().setFromUnitVectors(vForward, diveDir);
        if (s.mesh) {
          s.mesh.position.copy(s.pos);
          s.mesh.quaternion.slerp(qDive, Math.min(1.0, unscaledDt * 4.5));
        }

        // MOUTH ANCHOR RIGID LOCKING: lock MC directly to shark's mouth in world space
        if (s.mouthAnchor) {
          s.mesh.updateMatrixWorld(true);
          var mouthPos = new THREE.Vector3();
          var mouthQuat = new THREE.Quaternion();
          s.mouthAnchor.getWorldPosition(mouthPos);
          s.mouthAnchor.getWorldQuaternion(mouthQuat);

          P.pos.copy(mouthPos);
          if (P.mesh) {
            P.mesh.position.copy(mouthPos);
            // Orient player across jaws (ragdoll in predator's grip)
            P.mesh.quaternion.copy(mouthQuat);
            var qRagdoll = new THREE.Quaternion().setFromAxisAngle(vUp, Math.PI * 0.45);
            P.mesh.quaternion.multiply(qRagdoll);
          }
        }

        // Limp ragdoll joint kinematics
        if (P.mesh && P.mesh.userData && P.mesh.userData.joints) {
          var j = P.mesh.userData.joints;
          var dragWiggle = Math.sin(t * 18.0) * 0.12;
          if (j.armL) j.armL.rotation.set(0.85 + dragWiggle, 0.2, 0.4);
          if (j.armR) j.armR.rotation.set(0.95 - dragWiggle, -0.2, -0.35);
          if (j.legL) j.legL.rotation.set(0.45 + dragWiggle * 1.4, 0.1, 0.2);
          if (j.legR) j.legR.rotation.set(0.65 - dragWiggle * 1.4, -0.1, -0.15);
          if (j.head) j.head.rotation.set(0.45, 0.2, 0);
          if (j.torso) j.torso.rotation.set(0.18, 0, 0);
        }
      }
    }

    // =========================================================================
    // ACT 3: VIOLENT DEATH ROLL & CRIMSON OCEAN (7.2s - 10.2s)
    // =========================================================================
    else if (t < 10.2) {
      GAME.timeScale = 0.40;

      // Pure barrel roll along shark's spine (Z-axis quaternion multiplication)
      sharkDeathState.rollAngle += unscaledDt * 10.5;

      var diveAngle = Math.PI * 0.32; // ~58 deg down into deep ocean
      var diveDir = new THREE.Vector3(
        Math.sin(s.heading) * Math.cos(diveAngle),
        -Math.sin(diveAngle),
        Math.cos(s.heading) * Math.cos(diveAngle)
      ).normalize();

      var qBaseDive = new THREE.Quaternion().setFromUnitVectors(vForward, diveDir);
      var qRoll = new THREE.Quaternion().setFromAxisAngle(vForward, sharkDeathState.rollAngle);
      var qSharkCombined = new THREE.Quaternion().copy(qBaseDive).multiply(qRoll);

      s.pos.y = U.clamp(s.pos.y - unscaledDt * 3.4, -20.0, -0.5);
      s.pos.x += Math.sin(sharkDeathState.rollAngle * 0.4) * unscaledDt * 1.8;
      s.pos.z += Math.cos(sharkDeathState.rollAngle * 0.4) * unscaledDt * 1.8;

      if (s.mesh) {
        s.mesh.position.copy(s.pos);
        s.mesh.quaternion.copy(qSharkCombined);
      }
      if (s.tail) s.tail.rotation.y = Math.sin(t * 28.0) * 0.72;
      if (s.jaw) s.jaw.rotation.x = 0.26 + Math.sin(t * 20.0) * 0.12;

      // MOUTH ANCHOR RIGID LOCKING: player rolls with shark in 100% rigid sync!
      if (s.mouthAnchor) {
        s.mesh.updateMatrixWorld(true);
        var mouthPos = new THREE.Vector3();
        var mouthQuat = new THREE.Quaternion();
        s.mouthAnchor.getWorldPosition(mouthPos);
        s.mouthAnchor.getWorldQuaternion(mouthQuat);

        P.pos.copy(mouthPos);
        if (P.mesh) {
          P.mesh.position.copy(mouthPos);
          P.mesh.quaternion.copy(mouthQuat);
          var qRagdoll = new THREE.Quaternion().setFromAxisAngle(vUp, Math.PI * 0.45);
          P.mesh.quaternion.multiply(qRagdoll);
        }
      }

      // Limp ragdoll reaction to high-speed death roll drag
      if (P.mesh && P.mesh.userData && P.mesh.userData.joints) {
        var j = P.mesh.userData.joints;
        var rollDrag = Math.sin(sharkDeathState.rollAngle) * 0.25;
        if (j.armL) j.armL.rotation.set(0.9 + rollDrag, 0.3, 0.45);
        if (j.armR) j.armR.rotation.set(1.0 - rollDrag, -0.3, -0.4);
        if (j.legL) j.legL.rotation.set(0.5 + rollDrag, 0.1, 0.2);
        if (j.legR) j.legR.rotation.set(0.7 - rollDrag, -0.1, -0.2);
      }

      // Continuous billowing clouds of red blood
      if (Math.random() < 0.55 && GAME.fx && GAME.fx.spawn) {
        GAME.fx.spawn(P.pos.x, P.pos.y, P.pos.z, {
          count: 20,
          color: 0x8a0303,
          vy: 0.35,
          life: 2.8,
          spread: 1.6
        });
      }

      // Smooth Tumbling Orbit Camera tracking the spiral death roll
      var camOrbitAngle = (t - 7.2) * 1.15;
      idealCamPos.set(
        s.pos.x + Math.sin(camOrbitAngle) * 4.4,
        s.pos.y + 0.95,
        s.pos.z + Math.cos(camOrbitAngle) * 4.4
      );
      idealCamLook.copy(s.pos);
    }

    // =========================================================================
    // ACT 4: DESCENT INTO ABYSS & CINEMATIC WASTED (10.2s - 12.8s)
    // =========================================================================
    else {
      GAME.timeScale = 0.32;

      // Shark carries player down into the dark abyss trench
      s.pos.y = U.clamp(s.pos.y - unscaledDt * 1.8, -24.0, -1.0);
      var diveDir = new THREE.Vector3(Math.sin(s.heading) * 0.6, -0.8, Math.cos(s.heading) * 0.6).normalize();
      var qDive = new THREE.Quaternion().setFromUnitVectors(vForward, diveDir);

      if (s.mesh) {
        s.mesh.position.copy(s.pos);
        s.mesh.quaternion.slerp(qDive, Math.min(1.0, unscaledDt * 3.0));
      }
      if (s.tail) s.tail.rotation.y = Math.sin(t * 8.0) * 0.25;
      if (s.jaw) s.jaw.rotation.x = 0.15;

      // Maintain mouth anchor lock into the deep
      if (s.mouthAnchor) {
        s.mesh.updateMatrixWorld(true);
        var mouthPos = new THREE.Vector3();
        var mouthQuat = new THREE.Quaternion();
        s.mouthAnchor.getWorldPosition(mouthPos);
        s.mouthAnchor.getWorldQuaternion(mouthQuat);

        P.pos.copy(mouthPos);
        if (P.mesh) {
          P.mesh.position.copy(mouthPos);
          P.mesh.quaternion.copy(mouthQuat);
          var qRagdoll = new THREE.Quaternion().setFromAxisAngle(vUp, Math.PI * 0.45);
          P.mesh.quaternion.multiply(qRagdoll);
        }
      }

      // Static wide abyss shot: camera stays at -6.2m depth looking down into the deep trench
      idealCamPos.set(s.pos.x + 2.2, Math.max(s.pos.y + 4.2, -6.5), s.pos.z + 3.0);
      idealCamLook.copy(s.pos);

      // Show GTA VI Wasted title card at t >= 10.4s
      if (t >= 10.4 && !sharkDeathState.wastedShown) {
        sharkDeathState.wastedShown = true;
        if (sharkWastedCard) {
          sharkWastedCard.style.opacity = '1';
          sharkWastedCard.style.transform = 'translate(-50%, -50%) scale(1.0)';
        }
      }

      // Sequence completion
      if (t >= sharkDeathState.duration) {
        finishSharkDeathCinematic();
        return;
      }
    }

    // =========================================================================
    // CONTINUOUS DAMPED CAMERA FILTER (ZERO HARD SNAPS / ZERO POPPING)
    // =========================================================================
    if (GAME.cameraObj) {
      var camDamp = (t < 3.8) ? 5.2 : (t < 7.2) ? 6.5 : 4.5;
      sharkDeathState.camPos.lerp(idealCamPos, Math.min(1.0, unscaledDt * camDamp));
      sharkDeathState.camLook.lerp(idealCamLook, Math.min(1.0, unscaledDt * (camDamp + 1.8)));

      GAME.cameraObj.position.copy(sharkDeathState.camPos);
      GAME.cameraObj.lookAt(sharkDeathState.camLook);
    }
  }

  function finishSharkDeathCinematic() {
    sharkDeathState.active = false;
    GAME.timeScale = 1.0;

    if (bloodVignette) bloodVignette.style.opacity = '0';
    if (sharkWastedCard) {
      sharkWastedCard.style.opacity = '0';
      sharkWastedCard.style.transform = 'translate(-50%, -50%) scale(0.85)';
    }
    if (sharkDeathOverlay) sharkDeathOverlay.style.display = 'none';

    stopDiving();

    // Reset player joints & quaternions
    var P = GAME.player;
    if (P) {
      if (P.mesh && P.mesh.userData && P.mesh.userData.joints) {
        var j = P.mesh.userData.joints;
        if (j.head) j.head.rotation.set(0, 0, 0);
        if (j.torso) j.torso.rotation.set(0, 0, 0);
        if (j.armL) j.armL.rotation.set(0, 0, 0);
        if (j.armR) j.armR.rotation.set(0, 0, 0);
        if (j.legL) j.legL.rotation.set(0, 0, 0);
        if (j.legR) j.legR.rotation.set(0, 0, 0);
      }
      P.state = 'alive';
      P.health = 100;
      P.armor = 0;
      P.pos.set(435.0, 0.6, -145.0); // Safe on dock planks
      P.heading = 0;
      if (P.mesh) {
        P.mesh.visible = true;
        P.mesh.quaternion.set(0, 0, 0, 1);
        P.mesh.rotation.set(0, 0, 0);
      }
    }

    // Reset shark state to patrol
    if (sharkDeathState.shark) {
      var sh = sharkDeathState.shark;
      sh.state = 'patrol';
      sh.speed = 3.8;
      sh.pos.set(sh.center.x, -5.0, sh.center.z);
      if (sh.mesh) {
        sh.mesh.quaternion.set(0, 0, 0, 1);
        sh.mesh.rotation.set(0, 0, 0);
      }
    }

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🏥 Pos Medis Marina: Kamu diselamatkan Tim SAR dari predator purba Selat Madura.', 5.0);
    }
  }

  function checkBeachDiscoveryTrigger() {
    var P = GAME.player, C = GAME.city;
    if (!P || P.state !== 'alive' || P.inCar || (P.exitGraceT || 0) > 0 || (GAME.cinematics && GAME.cinematics.isPlaying())) return;

    // Check if on eastern beach sands (X: 374 to 445, |Z| < 320)
    var onBeach = (P.pos.x >= 374 && P.pos.x <= 445 && Math.abs(P.pos.z) < 320);
    if (onBeach && C && C.isOnSand && C.isOnSand(P.pos.x, P.pos.z)) {
      try {
        if (!localStorage.getItem('hap_beach_cine_done')) {
          localStorage.setItem('hap_beach_cine_done', '1');
          if (GAME.cinematics && GAME.cinematics.play) {
            GAME.cinematics.play('beach_discovery', function () {
              if (GAME.hud && GAME.hud.pager) {
                GAME.hud.pager('LOLA', 'Kamu sudah sampai di pesisir Selat Madura! Kamu bisa berenang, sewa jetski di dermaga, memancing ikan [E], atau pasang tabung oksigen di kontainer untuk menyelam [Shift].', 8.0);
              }
              if (GAME.hud && GAME.hud.message) {
                GAME.hud.message('🌊 Pesisir Selat Madura Terbuka! Berenang, Memancing [E], Perahu [F], & Menyelam [Shift].', 5.0);
              }
            });
          }
        }
      } catch (e) {}
    }
  }

  function replayBeachDiscovery() {
    try { localStorage.removeItem('hap_beach_cine_done'); } catch (e) {}
    if (GAME.cinematics && GAME.cinematics.play) {
      GAME.cinematics.play('beach_discovery');
    }
  }

  // ---------------------------------------------------------------------------
  // SHARK AI LOGIC & EASTER EGG INTERACTIONS
  // ---------------------------------------------------------------------------
  function updateSharks(dt) {
    if (sharkDeathState.active) {
      updateSharkDeathCinematic(dt);
      return;
    }

    var P = GAME.player, C = GAME.city;
    if (!P) return;

    var sea = C ? C.seaY(P.pos.x, P.pos.z) : -0.35;
    var inWater = (P.swimming || diving.active) && !P.inCar;

    for (var i = 0; i < sharks.length; i++) {
      var s = sharks[i];
      if (!s.mesh) continue;

      // Tail oscillation
      s.tailPhase = (s.tailPhase || 0) + dt * (s.state === 'strike' ? 14 : s.state === 'stalk' ? 8 : 4.5);
      if (s.tail) s.tail.rotation.y = Math.sin(s.tailPhase) * (s.state === 'strike' ? 0.55 : 0.35);

      var pDist = inWater ? Math.hypot(P.pos.x - s.pos.x, P.pos.z - s.pos.z) : 999;
      var pDist3D = inWater ? Math.hypot(pDist, P.pos.y - s.pos.y) : 999;

      // Check player melee attack on shark (Self Defense)
      if (inWater && pDist3D < 3.2 && (P.punchT > 0 || (GAME.combat && GAME.combat.isShooting && GAME.combat.isShooting()))) {
        if (s.state === 'strike' || s.state === 'stalk') {
          s.state = 'cooldown';
          s.cooldownTimer = 11.0;
          if (s.jaw) s.jaw.rotation.x = 0;
          if (GAME.fx && GAME.fx.spawn) {
            GAME.fx.spawn(s.pos.x, s.pos.y, s.pos.z, { count: 14, color: 0x8a0303, vy: 0.4, life: 1.0, spread: 0.6 });
          }
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🗡️ SERANGAN HIU BERHASIL DIHALAU! Hiu terluka dan menjauh!', 3.0);
          }
        }
      }

      if (s.state === 'patrol') {
        // Cruise around territory center
        s.angle = (s.angle || 0) + (s.speed / s.radius) * dt;
        var tx = s.center.x + Math.sin(s.angle) * s.radius;
        var tz = s.center.z + Math.cos(s.angle) * s.radius;
        var ty = -5.0;

        var dx = tx - s.pos.x, dz = tz - s.pos.z;
        s.heading = U.angleLerp(s.heading, Math.atan2(dx, dz), Math.min(1, dt * 3));
        s.pitch = U.damp(s.pitch, 0, 3, dt);

        s.pos.x += Math.sin(s.heading) * s.speed * dt;
        s.pos.z += Math.cos(s.heading) * s.speed * dt;
        s.pos.y = U.damp(s.pos.y, ty, 2, dt);

        if (s.jaw) s.jaw.rotation.x = 0.05;

        // Detect player
        if (inWater && pDist < 60.0) {
          s.state = 'stalk';
          s.stalkTimer = 5.5;
          s.hbTimer = 0;
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('⚠️ PREDATOR LAUT TERDETEKSI! Hiu ganas mencium gerakanmu di air!', 3.5);
          }
        }
      } else if (s.state === 'stalk') {
        if (!inWater || pDist > 75.0) {
          s.state = 'patrol';
          continue;
        }

        s.stalkTimer -= dt;
        s.speed = 6.2;

        // Circle around player at closing radius (22m -> 14m)
        var targetDist = Math.max(14.0, 16.0 + s.stalkTimer * 1.5);
        var toPX = P.pos.x - s.pos.x, toPZ = P.pos.z - s.pos.z;
        var curAngle = Math.atan2(toPX, toPZ);
        var circleAngle = curAngle + Math.PI / 2 + 0.35;

        var targetX = P.pos.x + Math.sin(circleAngle) * targetDist;
        var targetZ = P.pos.z + Math.cos(circleAngle) * targetDist;
        var targetY = Math.min(sea - 0.75, P.pos.y + 0.2);

        var cdx = targetX - s.pos.x, cdz = targetZ - s.pos.z;
        s.heading = U.angleLerp(s.heading, Math.atan2(cdx, cdz), Math.min(1, dt * 4));
        s.pitch = U.damp(s.pitch, (targetY - s.pos.y) * 0.15, 3, dt);

        s.pos.x += Math.sin(s.heading) * s.speed * dt;
        s.pos.z += Math.cos(s.heading) * s.speed * dt;
        s.pos.y = U.damp(s.pos.y, targetY, 2.5, dt);

        // Water surface ripples when dorsal fin breaches
        if (s.pos.y >= sea - 1.05 && GAME.fx && GAME.fx.spawn) {
          GAME.fx.spawn(s.pos.x, sea + 0.02, s.pos.z, { count: 2, color: 0xffffff, vy: 0.15, life: 0.45, spread: 0.25 });
        }

        // Heartbeat sound
        s.hbTimer = (s.hbTimer || 0) - dt;
        if (s.hbTimer <= 0) {
          s.hbTimer = Math.max(0.25, pDist / 45.0);
          if (GAME.audio && GAME.audio.sharkHeartbeat) GAME.audio.sharkHeartbeat(s.hbTimer);
        }

        if (s.jaw) s.jaw.rotation.x = 0.2;

        if (s.stalkTimer <= 0 || pDist < 12.0) {
          s.state = 'strike';
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🚨 HIU MENERKAM LANGSUNG! SEGERA HINDARI ATAU TUSUK!', 2.5);
          }
        }
      } else if (s.state === 'strike') {
        if (!inWater) {
          s.state = 'patrol';
          continue;
        }

        s.speed = 14.5;
        // Charge directly at player 3D
        var sdx = P.pos.x - s.pos.x;
        var sdz = P.pos.z - s.pos.z;
        var sdy = P.pos.y - s.pos.y;
        var distH = Math.hypot(sdx, sdz);

        s.heading = U.angleLerp(s.heading, Math.atan2(sdx, sdz), Math.min(1, dt * 7));
        s.pitch = U.damp(s.pitch, Math.atan2(sdy, Math.max(1, distH)), 5, dt);

        s.pos.x += Math.sin(s.heading) * s.speed * dt;
        s.pos.z += Math.cos(s.heading) * s.speed * dt;
        s.pos.y = U.clamp(s.pos.y + s.speed * Math.sin(s.pitch) * dt, -14.0, sea - 0.2);

        // Open jaw wide
        if (s.jaw) s.jaw.rotation.x = 0.58;

        var isFatal = (P.health <= 70 && !GAME.godMode);
        if (isFatal && pDist3D < 5.2) {
          triggerSharkDeathCinematic(s);
          return;
        }

        // Chomp attack on collision
        if (pDist3D < 2.3) {
          if (s.jaw) s.jaw.rotation.x = 0;
          if (GAME.audio && GAME.audio.sharkBite) GAME.audio.sharkBite();

          // Blood burst in water
          if (GAME.fx && GAME.fx.spawn) {
            GAME.fx.spawn(P.pos.x, P.pos.y, P.pos.z, {
              count: 36,
              color: 0x8a0303,
              vy: 0.45,
              life: 2.2,
              spread: 1.6
            });
          }

          var isFatal = (P.health <= 70 && !GAME.godMode);
          if (isFatal) {
            triggerSharkDeathCinematic(s);
            return;
          }

          // Damage player (survived initial strike)
          if (GAME.playerDamage) GAME.playerDamage(70, 'shark');
          if (GAME.cam) GAME.cam.shake = 0.95;

          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🩸 DITERKAM HIU LAUT! (-70 HP) Cepat berenang ke tempat aman!', 3.5);
          }

          s.state = 'cooldown';
          s.cooldownTimer = 9.0;
        }
      } else if (s.state === 'cooldown') {
        // Disengage and retreat deep
        s.speed = 9.0;
        s.cooldownTimer -= dt;

        var awayX = s.pos.x - (P.pos.x - s.pos.x);
        var awayZ = s.pos.z - (P.pos.z - s.pos.z);
        s.heading = U.angleLerp(s.heading, Math.atan2(awayX - s.pos.x, awayZ - s.pos.z), Math.min(1, dt * 3));
        s.pitch = U.damp(s.pitch, -0.2, 3, dt);

        s.pos.x += Math.sin(s.heading) * s.speed * dt;
        s.pos.z += Math.cos(s.heading) * s.speed * dt;
        s.pos.y = U.damp(s.pos.y, -9.0, 2, dt);

        if (s.jaw) s.jaw.rotation.x = 0.05;

        if (s.cooldownTimer <= 0) {
          s.state = 'patrol';
        }
      }

      // Update Mesh
      s.mesh.position.set(s.pos.x, s.pos.y, s.pos.z);
      s.mesh.rotation.y = s.heading;
      s.mesh.rotation.x = s.pitch;
    }
  }

  function updateEasterEggInteractions(dt) {
    var P = GAME.player;
    if (!P) return;

    // 1. UFO Flying Saucer Rotation & Interaction
    if (ufoData && ufoData.mesh) {
      if (ufoData.ring) ufoData.ring.rotation.z += dt * 1.6;
      ufoData.mesh.rotation.y += dt * 0.12;

      var uDist = Math.hypot(P.pos.x - ufoData.pos.x, P.pos.z - ufoData.pos.z);
      var uDy = Math.abs(P.pos.y - ufoData.pos.y);

      if (uDist < 4.8 && uDy < 4.0 && !ufoData.opened) {
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('🛸 BANGKAI PIRING TERBANG ALIEN — Tekan [E / Y] Hack Teknologi Alien VOC-X!', 0.8);
        }

        var openUFO = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter'))) ||
          (GAME.pad && GAME.pad.btnY) ||
          (GAME.input && GAME.input.touch && GAME.input.touch.job);

        if (openUFO) {
          ufoData.opened = true;
          if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
          if (GAME.addCash) GAME.addCash(15000);
          diving.hasScuba = true;
          diving.oxygen = 180.0;
          diving.maxOxygen = 180.0;
          P.armor = 100;
          if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🎉 TEKNOLOGI ALIEN DIAKSES! +Rp 15.000 · Tabung Scuba Titanium (O2 180s) · Full Armor!', 5.0);
          }
        }
      }
    }

    // 2. Smuggler Underwater Cave & Underground Bunker
    if (smugglerCaveData && !P.inCar && (P.exitGraceT || 0) <= 0) {
      // 2a. Enter Cave Mouth underwater -> Teleport into Dry Bunker
      var cDist = Math.hypot(P.pos.x - smugglerCaveData.mouthPos.x, P.pos.z - smugglerCaveData.mouthPos.z);
      var cDy = Math.abs(P.pos.y - smugglerCaveData.mouthPos.y);

      if (cDist < 4.2 && cDy < 4.0) {
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('💀 GUA PENYELUNDUP BAWAH LAUT — Tekan [E / Y] Masuk Bunker Rahasia!', 0.8);
        }

        var enterCave = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter'))) ||
          (GAME.pad && GAME.pad.btnY) ||
          (GAME.input && GAME.input.touch && GAME.input.touch.job);

        if (enterCave) {
          if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
          P.pos.set(smugglerCaveData.bunkerPos.x, smugglerCaveData.bunkerPos.y, smugglerCaveData.bunkerPos.z);
          P.heading = 0;
          stopDiving();
          if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🏴‍☠️ Memasuki Bunker Kering Penyelundup Bawah Tanah Madura!', 4.0);
          }
        }
      }

      // 2b. Inside Bunker: Loot Chest
      var bDist = Math.hypot(P.pos.x - (smugglerCaveData.bunkerPos.x + 3.5), P.pos.z - (smugglerCaveData.bunkerPos.z + 5.0));
      if (bDist < 2.5 && !smugglerCaveData.lootOpened) {
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('💰 KOPER PENYELUNDUP — Tekan [E / Y] Ambil Emas & Rebreather!', 0.8);
        }

        var lootCave = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter'))) ||
          (GAME.pad && GAME.pad.btnY) ||
          (GAME.input && GAME.input.touch && GAME.input.touch.job);

        if (lootCave) {
          smugglerCaveData.lootOpened = true;
          if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
          if (GAME.addCash) GAME.addCash(12500);
          diving.hasScuba = true;
          diving.oxygen = 180.0;
          diving.maxOxygen = 180.0;
          P.armor = 100;
          if (GAME.audio && GAME.audio.cashTick) GAME.audio.cashTick();
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🎉 JARAHAN PENYELUNDUP DIAMBIL! +Rp 12.500 & Rebreather Scuba Aktif!', 4.5);
          }
        }
      }

      // 2c. Exit Bunker Pool -> Teleport back into open sea
      var exitPoolDist = Math.hypot(P.pos.x - smugglerCaveData.bunkerPos.x, P.pos.z - (smugglerCaveData.bunkerPos.z - 6.0));
      if (exitPoolDist < 3.2 && P.pos.y < smugglerCaveData.bunkerPos.y + 1.0) {
        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('🌊 KOLAM SELAM — Tekan [E / Y] Menyelam Keluar ke Laut Lepas!', 0.8);
        }

        var exitBunker = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter'))) ||
          (GAME.pad && GAME.pad.btnY) ||
          (GAME.input && GAME.input.touch && GAME.input.touch.job);

        if (exitBunker) {
          if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
          P.pos.set(smugglerCaveData.poolExitPos.x, smugglerCaveData.poolExitPos.y, smugglerCaveData.poolExitPos.z);
          startDiving();
          if (GAME.audio && GAME.audio.splash) GAME.audio.splash();
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('🌊 Kembali menyelam ke laut lepas Madura!', 3.0);
          }
        }
      }
    }

    // 3. Walk-in Dive Gear Container (Kontainer Alat Selam & Tabung Oksigen)
    if (diveContainerData) {
      var contDist = Math.hypot(P.pos.x - 472.0, P.pos.z - (-24.5));
      if (contDist < 3.2 && P.pos.y > 0.0 && P.pos.y < 3.5) {
        if (GAME.hud && GAME.hud.message) {
          if (!diving.hasScuba || diving.oxygen < diving.maxOxygen - 5.0) {
            GAME.hud.message('🤿 RAK TABUNG OKSIGEN — Tekan [E / Y] Pasang Peralatan Scuba Lengkap!', 0.8);
          } else {
            GAME.hud.message('🤿 Scuba Aktif (O2 180s)! Tekan [Shift / SELAM] di Laut untuk Menyelam.', 0.8);
          }
        }

        var equipGear = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('Enter'))) ||
          (GAME.pad && GAME.pad.btnY) ||
          (GAME.input && GAME.input.touch && GAME.input.touch.job);

        if (equipGear) {
          if (GAME.input && GAME.input.touch) GAME.input.touch.job = false;
          diving.hasScuba = true;
          diving.oxygen = 180.0;
          diving.maxOxygen = 180.0;
          if (P.armor < 100) P.armor = 100;
          if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
          if (GAME.hud && GAME.hud.message) {
            GAME.hud.message('✅ PERALATAN SELAM LENGKAP! Tabung O2 Titanium (180 Detik) & Wet Suit Siap!', 4.0);
          }
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // GTA VI FISHING SYSTEM
  // ---------------------------------------------------------------------------
  function isFishing() {
    return fishing.active;
  }

  function isNearWaterEdge() {
    var P = GAME.player, C = GAME.city;
    if (!P || !P.pos) return false;
    if (P.interior || (GAME.interiors && GAME.interiors.current) || P.pos.x < -1500) return false;

    // Boat check
    if (P.inCar) {
      return (P.car && P.car.spec && P.car.spec.boat) ? { hit: true, onBoat: true } : false;
    }
    if (P.swimming) return false;

    // Sample points in front of player
    var head = P.heading || 0;
    var fwdX = Math.sin(head), fwdZ = Math.cos(head);
    var distances = [1.8, 3.2, 4.6];

    for (var i = 0; i < distances.length; i++) {
      var tx = P.pos.x + fwdX * distances[i];
      var tz = P.pos.z + fwdZ * distances[i];
      if (C) {
        var sea = C.seaY ? C.seaY(tx, tz) : -0.35;
        var ground = C.groundY ? C.groundY(tx, tz) : -10;
        var hasWater = (C.isOpenWater && C.isOpenWater(tx, tz)) || (ground < sea - 0.2) || (C.isInWater && C.isInWater(tx, tz, sea));
        if (hasWater) {
          return { hit: true, targetX: tx, targetZ: tz, seaY: sea };
        }
      }
    }
    return false;
  }

  function startFishing() {
    var P = GAME.player;
    if (!P || (P.inCar && (!P.car || !P.car.spec || !P.car.spec.boat)) || fishing.active) return;
    if (P.interior || (GAME.interiors && GAME.interiors.current) || P.pos.x < -1500) return;

    fishing.active = true;
    fishing.state = 'aiming';
    fishing.castPower = 0.2;
    fishing.castDir = 1;
    fishing.tension = 20;

    // Hide prompt hint
    var promptEl = document.getElementById('aq-prompt-hint');
    if (promptEl) promptEl.style.display = 'none';

    if (fishing.rodMesh) fishing.rodMesh.visible = true;

    var castMeter = document.getElementById('aq-cast-meter');
    if (castMeter) castMeter.style.display = 'flex';

    if (GAME.hud && GAME.hud.message) {
      GAME.hud.message('🎣 Joran Siap! Tekan [Spasi / LMB / Tombol A] untuk Lempar Umpan. Batal: [E / B]', 3.5);
    }
    if (GAME.audio && GAME.audio.pickup) GAME.audio.pickup();
  }

  function stopFishing() {
    fishing.active = false;
    fishing.state = 'idle';

    if (fishing.rodMesh) fishing.rodMesh.visible = false;
    if (fishing.bobberMesh) fishing.bobberMesh.visible = false;
    if (fishing.lineMesh) fishing.lineMesh.visible = false;
    if (fishing.rippleMesh) fishing.rippleMesh.visible = false;

    var castMeter = document.getElementById('aq-cast-meter');
    if (castMeter) castMeter.style.display = 'none';
    if (fishingHUD) fishingHUD.style.display = 'none';
  }

  function updateFishing(dt) {
    var P = GAME.player, C = GAME.city;
    if (!P || !fishing.active) return;
    if (P.interior || (GAME.interiors && GAME.interiors.current) || P.pos.x < -1500 || P.swimming) {
      stopFishing();
      return;
    }

    // Freeze player walking on foot while fishing
    if (!P.inCar) {
      P.moveSpeed = 0;
    }

    var head = P.heading || 0;
    var fwdX = Math.sin(head), fwdZ = Math.cos(head);
    var rgtX = fwdZ, rgtZ = -fwdX;

    // Sync Fishing Rod Position to Player Right Hand
    if (fishing.rodMesh) {
      fishing.rodMesh.position.set(P.pos.x + fwdX * 0.38 + rgtX * 0.22, P.pos.y + 0.88, P.pos.z + fwdZ * 0.38 + rgtZ * 0.22);
      fishing.rodMesh.rotation.y = head;
      fishing.rodMesh.rotation.x = (fishing.state === 'aiming' || fishing.state === 'reeling') ? 0.35 : 0.65;
    }

    // 1. AIMING & CASTING POWER CHARGE
    if (fishing.state === 'aiming') {
      // Cancel check
      var cancelAim = (GAME.keyPressed && (GAME.keyPressed('Escape') || GAME.keyPressed('KeyE') || GAME.keyPressed('KeyX'))) ||
        (GAME.pad && (GAME.pad.btnB || GAME.pad.btnY));
      if (cancelAim) {
        stopFishing();
        return;
      }

      // Smooth oscillation of power bar
      fishing.castPower += dt * 1.8 * fishing.castDir;
      if (fishing.castPower >= 1.0) { fishing.castPower = 1.0; fishing.castDir = -1; }
      if (fishing.castPower <= 0.15) { fishing.castPower = 0.15; fishing.castDir = 1; }

      var castFill = document.getElementById('aq-cast-fill');
      if (castFill) castFill.style.width = Math.floor(fishing.castPower * 100) + '%';

      // Robust Cast Trigger: Keyboard (Space / Enter / F / E), Mouse (LMB), Gamepad (btnA / btnRT / rt > 0.4)
      var castTriggered = (GAME.keyPressed && (GAME.keyPressed('Space') || GAME.keyPressed('Enter') || GAME.keyPressed('KeyF') || GAME.keyPressed('KeyE'))) ||
        (GAME.input && GAME.input.lmbPressed) ||
        (GAME.pad && (GAME.pad.btnA || GAME.pad.btnRT || GAME.pad.rt > 0.4));

      if (castTriggered) {
        castBobber();
      }
      return;
    }

    // 2. WAITING FOR BITE
    if (fishing.state === 'waiting') {
      // Cancel anytime
      var cancelWait = (GAME.keyPressed && (GAME.keyPressed('Escape') || GAME.keyPressed('KeyE') || GAME.keyPressed('KeyF') || GAME.keyPressed('KeyX'))) ||
        (GAME.pad && (GAME.pad.btnB || GAME.pad.btnY));
      if (cancelWait) {
        if (GAME.hud && GAME.hud.message) GAME.hud.message('Joran ditarik kembali.', 2.0);
        stopFishing();
        return;
      }

      fishing.biteTimer -= dt;

      // Bobber floating ripple animation
      var sea = C ? C.seaY(fishing.bobberPos.x, fishing.bobberPos.z) : -0.35;
      var waveT = performance.now() * 0.003;
      fishing.bobberPos.y = sea + Math.sin(waveT * 4) * 0.08;

      if (fishing.bobberMesh) fishing.bobberMesh.position.set(fishing.bobberPos.x, fishing.bobberPos.y, fishing.bobberPos.z);
      if (fishing.rippleMesh) {
        fishing.rippleMesh.position.set(fishing.bobberPos.x, sea + 0.02, fishing.bobberPos.z);
        fishing.rippleMesh.scale.setScalar(1.0 + Math.sin(waveT * 5) * 0.2);
      }

      // Update Fishing Line from Rod Tip to Bobber
      updateFishingLine();

      if (fishing.biteTimer <= 0) {
        // A Fish Strikes!
        fishing.state = 'bite';
        fishing.strikeTimer = 2.4; // generous 2.4s window
        pickTargetFish();

        if (GAME.hud && GAME.hud.message) {
          GAME.hud.message('🚨 STRIKE!! Ikan Menyambar! Tekan [Spasi / LMB / Tombol A] Sekarang!', 2.2);
        }
        if (GAME.audio && GAME.audio.splash) GAME.audio.splash();
        if (GAME.haptics && GAME.haptics.blast) GAME.haptics.blast(0.7);

        // Bobber plunges under water
        fishing.bobberPos.y = sea - 0.38;
      }
      return;
    }

    // 3. BITE STRIKE WINDOW
    if (fishing.state === 'bite') {
      fishing.strikeTimer -= dt;
      var sea = C ? C.seaY(fishing.bobberPos.x, fishing.bobberPos.z) : -0.35;
      fishing.bobberPos.y = sea - 0.35 + Math.sin(performance.now() * 0.025) * 0.14;
      if (fishing.bobberMesh) fishing.bobberMesh.position.set(fishing.bobberPos.x, fishing.bobberPos.y, fishing.bobberPos.z);
      updateFishingLine();

      var doStrike = (GAME.keyPressed && (GAME.keyPressed('Space') || GAME.keyPressed('Enter') || GAME.keyPressed('KeyF') || GAME.keyPressed('KeyE'))) ||
        (GAME.input && (GAME.input.lmbPressed || GAME.input.lmb)) ||
        (GAME.pad && (GAME.pad.btnA || GAME.pad.btnRT || GAME.pad.rt > 0.3));

      if (doStrike) {
        // Strike Success -> Begin Reeling Minigame!
        beginReelingMinigame();
        return;
      }

      if (fishing.strikeTimer <= 0) {
        // Fish Escaped
        if (GAME.hud && GAME.hud.message) GAME.hud.message('💨 Umpan lepas! Ikan kabur...', 2.5);
        stopFishing();
      }
      return;
    }

    // 4. REELING TENSION MINIGAME
    if (fishing.state === 'reeling') {
      var sea = C ? C.seaY(fishing.bobberPos.x, fishing.bobberPos.z) : -0.35;

      // Cancel / cut line
      var cancelReel = (GAME.keyPressed && (GAME.keyPressed('Escape') || GAME.keyPressed('KeyE') || GAME.keyPressed('KeyX'))) ||
        (GAME.pad && (GAME.pad.btnB || GAME.pad.btnY));
      if (cancelReel) {
        if (GAME.hud && GAME.hud.message) GAME.hud.message('Tali diputus!', 2.0);
        stopFishing();
        return;
      }

      // Fish fights and shifts direction
      fishing.fishPullTimer -= dt;
      if (fishing.fishPullTimer <= 0) {
        fishing.fishPullTimer = 1.2 + Math.random() * 1.5;
        fishing.fishPullDir = Math.random() < 0.5 ? -1 : 1;
      }

      // Check player reeling input:
      // Keyboard/Mouse: LMB held, Space held, KeyF held, or Enter held
      // Gamepad: btnA held, btnRT held, or rt > 0.2
      var isReeling = (GAME.input && GAME.input.lmb) ||
        (GAME.key && (GAME.key('Space') || GAME.key('KeyF') || GAME.key('Enter'))) ||
        (GAME.pad && (GAME.pad.btnA || GAME.pad.btnRT || GAME.pad.rt > 0.2));

      // Rod counter-pull:
      // Left: KeyA, ArrowLeft, LeftStick Left, Dpad Left
      // Right: KeyD, ArrowRight, LeftStick Right, Dpad Right
      var rodPull = 0;
      if ((GAME.key && (GAME.key('KeyA') || GAME.key('ArrowLeft'))) ||
          (GAME.pad && (GAME.pad.lx < -0.25 || GAME.pad.dpadLeft))) rodPull = -1;
      if ((GAME.key && (GAME.key('KeyD') || GAME.key('ArrowRight'))) ||
          (GAME.pad && (GAME.pad.lx > 0.25 || GAME.pad.dpadRight))) rodPull = 1;

      // Tension Physics
      if (isReeling) {
        // Pulling fish closer
        fishing.fishDist = Math.max(0, fishing.fishDist - dt * 6.5);
        fishing.tension += dt * 36.0;
      } else {
        // Relaxing line
        fishing.tension = Math.max(0, fishing.tension - dt * 32.0);
      }

      // Stabilize tension if player pulls rod opposite to fish
      if (rodPull !== 0 && rodPull === -fishing.fishPullDir) {
        fishing.tension = Math.max(0, fishing.tension - dt * 24.0);
      }

      // Tension Needle UI
      var tAngle = -70 + (fishing.tension / 100) * 140; // -70deg to +70deg
      if (tensionNeedle) {
        tensionNeedle.style.transform = 'rotate(' + tAngle + 'deg)';
        tensionNeedle.style.background = fishing.tension > 85 ? '#ff1744' : '#ffffff';
      }
      if (fishDistLabel) fishDistLabel.textContent = Math.ceil(fishing.fishDist) + ' m';

      // Move bobber closer to player
      var toPlayerX = P.pos.x - fishing.bobberPos.x;
      var toPlayerZ = P.pos.z - fishing.bobberPos.z;
      var curDist = Math.hypot(toPlayerX, toPlayerZ);
      if (curDist > 1.0) {
        fishing.bobberPos.x += (toPlayerX / curDist) * dt * 4.8;
        fishing.bobberPos.z += (toPlayerZ / curDist) * dt * 4.8;
        fishing.bobberPos.y = sea + Math.sin(performance.now() * 0.015) * 0.15;
      }

      if (fishing.bobberMesh) fishing.bobberMesh.position.set(fishing.bobberPos.x, fishing.bobberPos.y, fishing.bobberPos.z);
      updateFishingLine();

      // Line Snap Condition (only if red tension held for > 2.0s)
      if (fishing.tension >= 95.0) {
        fishing.snapTimer = (fishing.snapTimer || 0) + dt;
        if (fishing.snapTimer > 2.0) {
          if (GAME.hud && GAME.hud.message) GAME.hud.message('💥 TALI PANCING PUTUS! Tarikan terlalu keras!', 3.0);
          if (GAME.audio && GAME.audio.punch) GAME.audio.punch();
          stopFishing();
          return;
        }
      } else {
        fishing.snapTimer = 0;
      }

      // Catch Success Condition
      if (fishing.fishDist <= 0.6) {
        catchSuccess();
      }
    }
  }

  function castBobber() {
    var P = GAME.player;
    var head = P.heading || 0;
    var fwdX = Math.sin(head), fwdZ = Math.cos(head);

    var dist = 8.0 + fishing.castPower * 16.0; // 8m to 24m cast
    fishing.bobberPos.x = P.pos.x + fwdX * dist;
    fishing.bobberPos.z = P.pos.z + fwdZ * dist;

    var C = GAME.city;
    var sea = C ? C.seaY(fishing.bobberPos.x, fishing.bobberPos.z) : -0.35;
    fishing.bobberPos.y = sea;

    fishing.state = 'waiting';
    fishing.biteTimer = 2.8 + Math.random() * 3.8;

    var castMeter = document.getElementById('aq-cast-meter');
    if (castMeter) castMeter.style.display = 'none';

    if (fishing.bobberMesh) {
      fishing.bobberMesh.position.set(fishing.bobberPos.x, fishing.bobberPos.y, fishing.bobberPos.z);
      fishing.bobberMesh.visible = true;
    }
    if (fishing.rippleMesh) fishing.rippleMesh.visible = true;
    if (fishing.lineMesh) fishing.lineMesh.visible = true;

    if (GAME.audio && GAME.audio.splash) GAME.audio.splash();
  }

  function pickTargetFish() {
    var r = Math.random();
    var species = FISH_SPECIES[0];
    if (r < 0.28) species = FISH_SPECIES[0]; // Mujair
    else if (r < 0.52) species = FISH_SPECIES[1]; // Nila
    else if (r < 0.70) species = FISH_SPECIES[2]; // Lele
    else if (r < 0.82) species = FISH_SPECIES[3]; // Kerapu
    else if (r < 0.90) species = FISH_SPECIES[4]; // Kakap
    else if (r < 0.95) species = FISH_SPECIES[6]; // Pari
    else if (r < 0.98) species = FISH_SPECIES[7]; // Tuna
    else species = FISH_SPECIES[8]; // Hiu Martil Legendary!

    fishing.targetSpecies = species;
    var minW = species.weight[0], maxW = species.weight[1];
    fishing.targetWeight = Number((minW + Math.random() * (maxW - minW)).toFixed(1));
  }

  function beginReelingMinigame() {
    fishing.state = 'reeling';
    fishing.fishDist = 16.0 + fishing.castPower * 8.0;
    fishing.fishMaxDist = fishing.fishDist;
    fishing.tension = 25.0;
    fishing.fishPullDir = 1;
    fishing.fishPullTimer = 1.5;
    fishing.snapTimer = 0;

    if (fishingHUD) fishingHUD.style.display = 'flex';
  }

  function updateFishingLine() {
    var P = GAME.player;
    if (!fishing.lineMesh || !fishing.rodMesh || !P) return;

    var head = P.heading || 0;
    var fwdX = Math.sin(head), fwdZ = Math.cos(head);
    var tipX = P.pos.x + fwdX * 0.9;
    var tipY = P.pos.y + 2.1;
    var tipZ = P.pos.z + fwdZ * 0.9;

    var posAttr = fishing.lineMesh.geometry.attributes.position;
    if (posAttr) {
      posAttr.setXYZ(0, tipX, tipY, tipZ);
      posAttr.setXYZ(1, fishing.bobberPos.x, fishing.bobberPos.y, fishing.bobberPos.z);
      posAttr.needsUpdate = true;
    }
  }

  function catchSuccess() {
    fishing.state = 'caught';
    if (fishingHUD) fishingHUD.style.display = 'none';

    var sp = fishing.targetSpecies || FISH_SPECIES[0];
    var wt = fishing.targetWeight || 2.5;
    var finalPrice = Math.floor(sp.price * (wt / sp.weight[0]));

    fishing.caughtData = {
      species: sp,
      weight: wt,
      price: finalPrice
    };

    // Open Catch Celebration Modal
    var modalRarity = document.getElementById('aq-modal-rarity');
    var modalTitle = document.getElementById('aq-modal-title');
    var modalWeight = document.getElementById('aq-modal-weight');
    var modalDesc = document.getElementById('aq-modal-desc');
    var modalPrice = document.getElementById('aq-modal-price');

    if (modalRarity) modalRarity.textContent = sp.rarity + ' CATCH!';
    if (modalTitle) modalTitle.textContent = sp.name;
    if (modalWeight) modalWeight.textContent = 'Berat: ' + wt + ' kg';
    if (modalDesc) modalDesc.textContent = sp.desc;
    if (modalPrice) modalPrice.textContent = 'Nilai Jual: Rp ' + finalPrice.toLocaleString('id-ID');

    if (catchModalEl) {
      catchModalEl.style.display = 'flex';

      // Release pointer lock so mouse is free to click buttons
      try {
        if (document.exitPointerLock) document.exitPointerLock();
      } catch (e) {}
      if (GAME.releasePointer) GAME.releasePointer();
      document.body.style.cursor = 'default';
    }

    if (GAME.audio && GAME.audio.sting) GAME.audio.sting('win');
    if (GAME.haptics && GAME.haptics.win) GAME.haptics.win();
  }

  function sellCurrentFish() {
    if (fishing.caughtData) {
      var cash = fishing.caughtData.price;
      if (GAME.addCash) GAME.addCash(cash);
      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('💰 Terjual! +Rp ' + cash.toLocaleString('id-ID'), 3.0);
      }
    }
    closeCatchModal();
  }

  function sendFishToPizzaKitchen() {
    if (fishing.caughtData && GAME.pizzaEmpire) {
      var sp = fishing.caughtData.species;
      var bonus = Math.floor(fishing.caughtData.price * 1.5);
      if (GAME.addCash) GAME.addCash(bonus);

      if (GAME.hud && GAME.hud.message) {
        GAME.hud.message('🍕 Disetor ke Dapur HAP Pizza! Menu Baru: Pizza ' + sp.name + ' (+Rp ' + bonus.toLocaleString('id-ID') + ')', 4.5);
      }
    }
    closeCatchModal();
  }

  function closeCatchModal() {
    if (catchModalEl) catchModalEl.style.display = 'none';

    // Regain pointer lock for 3D camera
    if (GAME.regainPointer) GAME.regainPointer();

    stopFishing();
  }

  // ---------------------------------------------------------------------------
  // MAIN TICK UPDATE LOOP
  // ---------------------------------------------------------------------------
  function update(dt) {
    if (!GAME.started) return;

    // 0. Update Shark Death Cinematic if active
    if (sharkDeathState.active) {
      updateSharkDeathCinematic(dt);
      return;
    }

    // 0b. Check First Time Beach Discovery Cutscene Trigger
    checkBeachDiscoveryTrigger();

    // 1. Update Subsurface 3D Diving
    if (diving.active) {
      updateDiving(dt);
    }

    // 2. Catch Celebration Modal Gamepad / Keyboard Shortcuts
    if (catchModalEl && catchModalEl.style.display === 'flex') {
      var sellKey = (GAME.keyPressed && (GAME.keyPressed('Enter') || GAME.keyPressed('Digit1') || GAME.keyPressed('Space'))) ||
        (GAME.pad && GAME.pad.btnA);
      var pizzaKey = (GAME.keyPressed && (GAME.keyPressed('Digit2') || GAME.keyPressed('KeyP'))) ||
        (GAME.pad && GAME.pad.btnX);
      var keepKey = (GAME.keyPressed && (GAME.keyPressed('Escape') || GAME.keyPressed('Digit3') || GAME.keyPressed('KeyB'))) ||
        (GAME.pad && (GAME.pad.btnB || GAME.pad.btnY));

      if (sellKey) { sellCurrentFish(); return; }
      if (pizzaKey) { sendFishToPizzaKitchen(); return; }
      if (keepKey) { closeCatchModal(); return; }
      return;
    }

    // 3. Update Fishing Minigame
    if (fishing.active) {
      updateFishing(dt);
    } else {
      // Check Proximity to Water Edge for Fishing Prompt
      checkWaterEdgePrompt();
    }

    // 4. Animate Swimming Marine Life
    var t = performance.now() * 0.001;
    for (var i = 0; i < swimmingFish.length; i++) {
      var f = swimmingFish[i];
      f.angle += f.speed * dt;
      f.group.position.x = f.center.x + Math.sin(f.angle) * f.radius;
      f.group.position.z = f.center.z + Math.cos(f.angle) * f.radius;
      f.group.rotation.y = f.angle + Math.PI / 2;

      // Tail oscillation
      if (f.tail) f.tail.rotation.y = Math.sin(t * 14 + i) * 0.38;
    }

    // 5. Check Dive Key Activation while Surface Swimming (Shift / C / Touch DIVE / Gamepad B/LT)
    var P = GAME.player;
    if (P && P.swimming && !diving.active && !P.inCar) {
      var diveKey = (GAME.key && (GAME.key('ShiftLeft') || GAME.key('ShiftRight') || GAME.key('KeyC') || GAME.key('ControlLeft'))) ||
        (GAME.pad && (GAME.pad.btnB || GAME.pad.btnLT || (GAME.pad.lt > 0.3) || GAME.pad.dpadDown)) ||
        (GAME.input && GAME.input.touch && GAME.input.touch.dive);

      if (diveKey) {
        startDiving();
      }
    }

    // 6. Update Apex Predator Sharks AI
    updateSharks(dt);

    // 7. Update Underwater Easter Eggs (Alien UFO & Smuggler Bunker)
    updateEasterEggInteractions(dt);
  }

  function checkWaterEdgePrompt() {
    var P = GAME.player;
    var promptEl = document.getElementById('aq-prompt-hint');
    var promptText = document.getElementById('aq-prompt-text');

    if (!P || P.interior || (GAME.interiors && GAME.interiors.current) || P.pos.x < -1500) {
      if (promptEl && promptEl.style.display !== 'none') promptEl.style.display = 'none';
      return;
    }

    // Surface Swimming -> Diving Prompt Hint
    if (P.swimming && !diving.active && !P.inCar) {
      if (promptEl && promptEl.style.display !== 'flex') {
        promptEl.style.display = 'flex';
      }
      if (promptText) {
        promptText.innerHTML = GAME.isTouch
          ? 'Tekan tombol <b>🤿 DIVE</b> untuk Menyelam Bawah Air'
          : 'Tekan <b>[Shift]</b> Menyelam Bawah Air · <b>[Space]</b> Naik Permukaan';
      }
      return;
    }

    if (P.swimming || fishing.active || (P.inCar && (!P.car || !P.car.spec || !P.car.spec.boat))) {
      if (promptEl && promptEl.style.display !== 'none') promptEl.style.display = 'none';
      return;
    }

    var waterSpot = isNearWaterEdge();
    if (waterSpot) {
      if (promptEl && promptEl.style.display !== 'flex') {
        promptEl.style.display = 'flex';
      }
      if (promptText) {
        promptText.innerHTML = waterSpot.onBoat
          ? 'Tekan <b>[E / Y]</b> Mulai Mancing dari Perahu'
          : 'Tekan <b>[E / Y]</b> Mulai Memancing (GTA VI Angler)';
      }

      var fishKey = (GAME.keyPressed && (GAME.keyPressed('KeyE') || GAME.keyPressed('KeyF') || GAME.keyPressed('KeyJ'))) ||
        (GAME.pad && (GAME.pad.btnY || GAME.pad.btnX));

      if (fishKey) {
        startFishing();
      }
    } else {
      if (promptEl && promptEl.style.display !== 'none') {
        promptEl.style.display = 'none';
      }
    }
  }

  // ---------------------------------------------------------------------------
  // MAP BLIP REGISTRY
  // ---------------------------------------------------------------------------
  function blips() {
    var list = [
      {
        id: 'aq_dive_hub',
        x: 472.0,
        z: -22.0,
        name: 'KONTAINER ALAT SELAM & TABUNG OKSIGEN (DERMAGA TIMUR)',
        color: '#00e5ff',
        label: '🤿',
        special: true
      },
      {
        id: 'aq_shipwreck',
        x: 520.0,
        z: -55.0,
        name: 'BANGKAI KAPAL KARAM GALLEON VOC (SELAT MADURA)',
        color: '#00e5ff',
        label: '⚓',
        special: true
      },
      {
        id: 'aq_reef_madura',
        x: 720.0,
        z: 135.0,
        name: 'TERUMBU KARANG & HARTA KARUN MADURA',
        color: '#ffd700',
        label: '🤿',
        special: true
      },
      {
        id: 'aq_reef_malang',
        x: 290.0,
        z: -175.0,
        name: 'PALUNG JANGKAR TUA SURAMADU',
        color: '#ffd700',
        label: '🤿',
        special: true
      },
      {
        id: 'aq_ufo',
        x: 860.0,
        z: -130.0,
        name: 'BANGKAI PIRING TERBANG UFO TENGGELAM (ALIEN VOC-X)',
        color: '#00e676',
        label: '🛸',
        special: true
      },
      {
        id: 'aq_cave',
        x: 680.0,
        z: 90.0,
        name: 'GUA & BUNKER PENYELUNDUP BAWAH LAUT',
        color: '#ff9800',
        label: '💀',
        special: true
      }
    ];

    // Dynamic Shark Radar Blips during Stalk / Strike
    for (var s = 0; s < sharks.length; s++) {
      var sh = sharks[s];
      if (sh.state === 'stalk' || sh.state === 'strike') {
        list.push({
          id: 'aq_' + sh.id,
          x: sh.pos.x,
          z: sh.pos.z,
          name: '⚠️ ' + sh.name.toUpperCase(),
          color: '#ff1744',
          label: '🦈',
          special: true
        });
      }
    }

    return list;
  }

  return {
    init: init,
    update: update,
    isDiving: isDiving,
    startDiving: startDiving,
    stopDiving: stopDiving,
    updateDiving: updateDiving,
    getDiveCamMode: getDiveCamMode,
    setDiveCamMode: setDiveCamMode,
    toggleDiveCamMode: toggleDiveCamMode,
    getFloorY: getFloorY,
    isFishing: isFishing,
    startFishing: startFishing,
    stopFishing: stopFishing,
    blips: blips,
    replayBeachDiscovery: replayBeachDiscovery,
    triggerSharkDeathCinematic: triggerSharkDeathCinematic,
    isSharkDeathActive: function () { return sharkDeathState.active; }
  };
})();
